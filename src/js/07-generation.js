NP.module('generation',function(NP,ET,ACC){
const mReglagesJoueur=NP.m.reglagesJoueur;
const mDNiveaux=NP.m.dNiveaux;
const mDRecettes=NP.m.dRecettes;
const mDEspeces=NP.m.dEspeces;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.roughBorder=roughBorder;ACC.massif=massif;ACC.rankFill=rankFill;ACC.placeBlobs=placeBlobs;ACC.placeLakes=placeLakes;ACC.separateWater=separateWater;ACC.placeShip=placeShip;
Object.assign(NP.m.generation,{noise,fbm,logPush,say,sayMore,caBlob,connectedAll,nearChasm,heap,connect,tidyChasms,roughBorderOnce,enJeu,genPlanet,niveau,newGame,nouvellePartie,deployerForeuse,eboulis,genRemet,niveauSuivant,saveBest,buildBest,bestToggle,buildDisc,openDisc,closeDisc,openBest,bestHaut,closeBest,durcir,coutForage,fuelGaranti,hideOre});
const mBase=NP.m.base,mFaune=NP.m.faune,mVaisseau=NP.m.vaisseau,mReglages=NP.m.reglages,mCavernes=NP.m.cavernes,mAstroport=NP.m.astroport,mInventaire=NP.m.inventaire,mMachines=NP.m.machines,mObjets=NP.m.objets,mBatiments=NP.m.batiments,mPalette=NP.m.palette,mTuilesEditables=NP.m.tuilesEditables,mVisionDeplacementForage=NP.m.visionDeplacementForage,mHistoire=NP.m.histoire,mHacks=NP.m.hacks,mRendu=NP.m.rendu,mIntro=NP.m.intro,mTuiles=NP.m.tuiles,mGroupes=NP.m.groupes;
/* ---------- Génération ---------- */
function noise(scale){const gw=Math.ceil(ET.W/scale)+2,g=Array.from({length:gw*(Math.ceil(ET.H/scale)+2)},Math.random);
  return (x,y)=>{const gx=x/scale,gy=y/scale,x0=Math.floor(gx),y0=Math.floor(gy),tx=gx-x0,ty=gy-y0,sx=tx*tx*(3-2*tx),
    sy=ty*ty*(3-2*ty),v=(i,j)=>g[j*gw+i];
    return (v(x0,y0)*(1-sx)+v(x0+1,y0)*sx)*(1-sy)+(v(x0,y0+1)*(1-sx)+v(x0+1,y0+1)*sx)*sy;};}
function fbm(g){g=g||1;const a=noise(Math.max(3,Math.round(mBase.SZ(14,4)*g))),b=noise(Math.max(2,Math.round(mBase.SZ(6,3)*g)));
  return (x,y)=>a(x,y)*.7+b(x,y)*.3;}
ET.G=undefined,ET.vis=new Uint8Array(ET.W*ET.H),ET.liqFrame=0,ET.started=false,ET.drilling=false;

function logPush(m,c){ET.G.log=ET.G.log||[];const last=ET.G.log[ET.G.log.length-1];
  if(last&&last.m===m&&last.t===ET.G.turn)return;
  if(last&&last.m===m){last.n=(last.n||1)+1;last.t=ET.G.turn;}else ET.G.log.push({m,c:c||'',t:ET.G.turn});
  if(ET.G.log.length>200)ET.G.log.shift();}   // le journal du bas défile : on garde les 200 derniers messages
function say(m,c){ET.G.msg={m,c:c||''};if(ET.MUET)return;logPush(m,c);}
function sayMore(m,c){if(ET.MUET)return say(m,c);ET.G.msg=ET.G.msg?{m:ET.G.msg.m+' '+m,c:c||ET.G.msg.c}:{m,c:c||''};logPush(m,c);}
// machines, antennes et terminaux barrent le pas (mais pas la vue)
const blocks=v=>v===mBase.ROCK||v===mBase.MOUNT||v===mBase.HARD||v===mBase.CHASM||v===mBase.SHIP||v===mBase.WALL||v===mBase.PILLAR||v===mBase.LOCK||v===mBase.SECRET||v>=mBase.MACHINE;
// Diagonales comme dans Brogue : un pas (ou un coup) en diagonale est impossible si l'une des deux cases voisines
// orthogonales est une paroi (rocher, montagne, coque du vaisseau) — on ne coupe pas les coins. Vaut pour tout le monde.
const wallish=v=>v===mBase.ROCK||v===mBase.MOUNT||v===mBase.SHIP||v===mBase.WALL||v===mBase.PILLAR||v===mBase.LOCK||v===mBase.SECRET||v===mBase.VITRE;
const diagOk=(x,y,dx,dy,t)=>{t=t||ET.G.t;return !(dx&&dy)||(!wallish(t[mBase.idx(x+dx,y)])&&!wallish(t[mBase.idx(x,y+dy)]));};
const sc=f=>{const a=new Float32Array(ET.W*ET.H);for(let y=0;y<ET.H;y++)for(let x=0;x<ET.W;x++)a[mBase.idx(x,y)]=f(x,y);return a;};
function rankFill(t,score,n,val){const c=[];for(let i=0;i<ET.W*ET.H;i++)if(t[i]===mBase.GROUND)c.push(i);
  c.sort((a,b)=>score[b]-score[a]);const take=c.slice(0,Math.max(0,Math.min(n,c.length)));for(const i of take)t[i]=val;return take.length;}

// Automate cellulaire (règle B5678/S45678, comme les lacs de Brogue) : renvoie le plus gros blob
function caBlob(w,h,fill,iters){
  let g=new Uint8Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)g[y*w+x]=Math.random()<fill?1:0;
  for(let it=0;it<iters;it++){const n=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let c=0;for(const[dx,dy]of mBase.DIRS){const a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<w&&b<h)c+=g[b*w+a];}
      n[y*w+x]=g[y*w+x]?(c>=4?1:0):(c>=5?1:0);}
    g=n;}
  const lab=new Uint8Array(w*h);let best=[];
  for(let i=0;i<w*h;i++){if(!g[i]||lab[i])continue;const q=[i];lab[i]=1;
    for(let k=0;k<q.length;k++){const c=q[k],x=c%w,y=(c/w)|0;for(let d=0;d<4;d++){const a=x+mBase.DIRS[d][0],b=y+mBase.DIRS[d][1];
      if(a<0||b<0||a>=w||b>=h)continue;const j=b*w+a;if(g[j]&&!lab[j]){lab[j]=1;q.push(j);}}}
    if(q.length>best.length)best=q;}
  return best.map(c=>[c%w,(c/w)|0]);
}
// Toutes les cases franchissables sont-elles reliées ?
function connectedAll(t){let s0=-1,tot=0;for(let i=0;i<ET.W*ET.H;i++)if(!blocks(t[i])){tot++;if(s0<0)s0=i;}
  if(s0<0)return true;const seen=new Uint8Array(ET.W*ET.H),q=[s0];seen[s0]=1;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const[dx,dy]of mBase.DIRS){const a=x+dx,b=y+dy;if(a<0||b<0||a>=ET.W||b>=ET.H)continue;
    const j=mBase.idx(a,b);if(!seen[j]&&!blocks(t[j])&&diagOk(x,y,dx,dy,t)){seen[j]=1;q.push(j);}}}
  return q.length===tot;}
// Pose des blobs un par un ; avec check, un blob qui coupe la carte est refusé
// aff, K (21 novembre 2026, « regroupement ») : parmi K emplacements tirés, on garde celui où le champ d'affinité du terrain est le plus
// fort ; les taches d'un même terrain se rassemblent alors en régions (une chaîne, une prairie) au lieu de s'éparpiller.
const meilleurePlace=(w,h,aff,K,x0,y0)=>{let bx=mBase.rnd(x0,Math.max(x0,ET.W-w-x0)),by=mBase.rnd(y0,Math.max(y0,ET.H-h-y0));if(!aff||K<2)return [bx,by];
  let bv=aff(bx+w/2,by+h/2)+Math.random()*.2;
    for(let k=1;k<K;k++){const x=mBase.rnd(x0,Math.max(x0,ET.W-w-x0)),y=mBase.rnd(y0,Math.max(y0,ET.H-h-y0)),v=aff(x+w/2,y+h/2)+Math.random()*.2;
    if(v>bv){bv=v;bx=x;by=y;}}return [bx,by];};
function placeBlobs(t,target,val,size,fill,iters,check,aff,K){
  let count=0,tries=0;
  while(count<target&&tries<300){tries++;
    const [w,h]=size(count/Math.max(1,target)),cells=caBlob(w,h,fill,iters);if(cells.length<4)continue;
    const [ox,oy]=meilleurePlace(w,h,aff,tries<150?K:1,1,1),ch=[];
    for(const [x,y] of cells){const i=mBase.idx(ox+x,oy+y);if(t[i]===mBase.GROUND){ch.push(i);t[i]=val;}}
    if(!ch.length)continue;
    if(check&&!connectedAll(t)){for(const i of ch)t[i]=mBase.GROUND;continue;}
    count+=ch.length;}
  return count;}
// Lacs à la Brogue : cœur d'eau profonde + couronne de 2 cases de liquide peu profond
// Lacs à la Brogue, tenus à distance des gouffres (marge de GAP cases de terre ferme)
const GAP=2;
function nearChasm(t){const n=new Uint8Array(ET.W*ET.H);
  for(let i=0;i<ET.W*ET.H;i++){if(t[i]!==mBase.CHASM&&t[i]!==mBase.BRIDGE)continue;const x=i%ET.W,y=(i/ET.W)|0;
    for(let dy=-GAP;dy<=GAP;dy++)for(let dx=-GAP;dx<=GAP;dx++){const a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<ET.W&&b<ET.H)n[mBase.idx(a,b)]=1;}}
  return n;}
/* Un lac : une forme tirée à l'automate, puis une rive propre à ce lac (15 novembre 2026).
   Avant, tout lac était pareil : un cœur d'eau profonde entouré d'une couronne de deux cases d'eau peu profonde, et l'eau
   profonde ne touchait jamais la terre. Maintenant chaque lac tire son caractère, et la largeur de sa rive ondule autour de lui
   (bruit) : une plage d'un côté, un bord franc de l'autre.
     - « étang » (1 sur 5)   : pas une goutte d'eau profonde ;
     - « à-pic » (1 sur 5)   : que de l'eau profonde, qui descend d'un coup depuis la rive ;
     - sinon                 : rive de largeur moyenne tirée entre 0,4 et 3,6 cases, ondulée de ×0,3 à ×1,9 autour du lac.
   La profondeur se lit à la distance au rivage (en cases, diagonales comprises) : profond là où elle dépasse la largeur de rive. */
function placeLakes(t,target,gs,aff,K){gs=gs||1;
  const near=nearChasm(t),ok=i=>t[i]===mBase.GROUND&&!near[i],rive=noise(mBase.SZ(8,3));
  let count=0,tries=0;
  while(count<target&&tries<600){tries++;
    const p=count/Math.max(1,target),w=Math.min(ET.W-6,Math.max(10,Math.round((26-p*10)*ET.F*gs))),
      h=Math.min(ET.H-6,Math.max(6,Math.round((13-p*5)*ET.F*gs))),cells=caBlob(w,h,.55,5);if(cells.length<6)continue;
    const [ox,oy]=meilleurePlace(w,h,aff,tries<300?K:1,2,2);
    // un lac qui empiète trop sur la marge d'un gouffre est refusé, pour garder des rives naturelles
    let hit=0;for(const [x,y] of cells)if(near[mBase.idx(ox+x,oy+y)])hit++;
    if(tries<450&&hit>cells.length*.15)continue;
    const lac=[],dans=new Set();
    for(const [x,y] of cells){const i=mBase.idx(ox+x,oy+y);if(ok(i)){lac.push(i);dans.add(i);}}
    if(lac.length<6)continue;
    for(const i of lac)t[i]=mBase.LIQ;
    count+=lac.length;
    const r=Math.random(),large=r<.2?1e9:r<.4?0:.4+Math.random()*3.2;   // étang · à-pic · rive ordinaire
    if(large>=1e9)continue;                                            // étang : tout reste peu profond
    // distance au rivage : 1 au bord du lac, puis de proche en proche (8 directions)
    const d=new Map();let bord=[];
    for(const i of lac){const x=i%ET.W,y=(i/ET.W)|0;   // l'eau d'un lac déjà posé ne fait pas rivage : deux lacs qui se touchent n'en font qu'un
      if(mBase.DIRS.some(([dx,dy])=>{const j=mBase.idx(x+dx,y+dy);return !dans.has(j)&&!mFaune.isWater(t[j]);})){d.set(i,1);bord.push(i);}}
    for(let k=0;k<bord.length;k++){const c=bord[k],x=c%ET.W,y=(c/ET.W)|0;
      for(const [dx,dy] of mBase.DIRS){const j=mBase.idx(x+dx,y+dy);if(dans.has(j)&&!d.has(j)){d.set(j,d.get(c)+1);bord.push(j);}}}
    // aucun rivage atteint : pleine eau, donc profond
    for(const i of lac){const x=i%ET.W,y=(i/ET.W)|0;if((d.has(i)?d.get(i):1e9)>large*(.3+rive(x,y)*1.6))t[i]=mBase.DEEP;}
  }
}
// Sécurité finale : aucune case d'eau au contact d'un gouffre ou d'un pont
function separateWater(t){const near=nearChasm(t);for(let i=0;i<ET.W*ET.H;i++)if((t[i]===mBase.LIQ||t[i]===mBase.DEEP)&&near[i])t[i]=mBase.GROUND;}
// Petit tas binaire pour Dijkstra
function heap(){const a=[];return{push(v,p){a.push([p,v]);let i=a.length-1;while(i>0){const j=(i-1)>>1;if(a[j][0]<=a[i][0])break;
  [a[i],a[j]]=[a[j],a[i]];i=j;}},
  pop(){const top=a[0],last=a.pop();if(a.length){a[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<a.length&&a[l][0]<a[m][0])m=l;
    if(r<a.length&&a[r][0]<a[m][0])m=r;if(m===i)break;[a[i],a[m]]=[a[m],a[i]];i=m;}}return top;},get size(){return a.length;}};}
// Relie toutes les zones : ponts au-dessus des gouffres, cols dans la montagne, rochers dégagés
function connect(t){
  for(let guard=0;guard<60;guard++){
    const lab=new Int32Array(ET.W*ET.H).fill(-1),regs=[];
    for(let i=0;i<ET.W*ET.H;i++){if(blocks(t[i])||lab[i]>=0)continue;const id=regs.length,q=[i];lab[i]=id;
      for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const[dx,dy]of mBase.DIRS){const a=x+dx,b=y+dy;
        if(a<0||b<0||a>=ET.W||b>=ET.H)continue;const j=mBase.idx(a,b);if(lab[j]<0&&!blocks(t[j])&&diagOk(x,y,dx,dy,t)){lab[j]=id;q.push(j);}}}
      regs.push(q);}
    if(regs.length<=1)return;
    let main=0;regs.forEach((r,i)=>{if(r.length>regs[main].length)main=i;});
    // petites poches isolées : comblées par des rochers
    let other=-1;for(let i=0;i<regs.length;i++){if(i===main)continue;
      if(regs[i].length<5){for(const c of regs[i])if(t[c]!==mBase.DEEP&&t[c]!==mBase.LIQ)t[c]=mBase.ROCK;else t[c]=mBase.ROCK;}else if(other<0)other=i;}
    if(other<0)continue;
    const dist=new Float64Array(ET.W*ET.H).fill(Infinity),prev=new Int32Array(ET.W*ET.H).fill(-1),hp=heap();
    for(const c of regs[main]){dist[c]=0;hp.push(c,0);}
    let hit=-1;
    while(hp.size){const [d,c]=hp.pop();if(d>dist[c])continue;if(lab[c]===other){hit=c;break;}
      const x=c%ET.W,y=(c/ET.W)|0;
      for(let k=0;k<4;k++){const a=x+mBase.DIRS[k][0],b=y+mBase.DIRS[k][1];if(a<1||b<1||a>=ET.W-1||b>=ET.H-1)continue;const j=mBase.idx(a,b),v=t[j];
        if(v===mBase.SHIP||v===mBase.WALL||v===mBase.PILLAR)continue;const cost=v===mBase.CHASM?3:v===mBase.ROCK?2:v===mBase.MOUNT?7:1;const nd=d+cost;
          if(nd<dist[j]){dist[j]=nd;prev[j]=c;hp.push(j,nd);}}}
    for(let c=hit;c>=0;c=prev[c]){const v=t[c];if(v===mBase.CHASM)t[c]=mBase.BRIDGE;else if(v===mBase.ROCK||v===mBase.MOUNT)t[c]=mBase.GROUND;}
  }
}
// Gouffres : jamais de petit trou (moins de CHASM_MIN cases reliées par les côtés), jamais deux gouffres reliés seulement par un coin.
// On ne fait que combler (gouffre -> sol) : la carte ne peut que gagner en passages, la connexion reste garantie.
const CHASM_MIN=4;
function tidyChasms(t){
  for(let pass=0;pass<20;pass++){let ch=false;
    // contact par un coin seulement : on comble une des deux cases
    for(let y=1;y<ET.H-1;y++)for(let x=1;x<ET.W-1;x++){if(t[mBase.idx(x,y)]!==mBase.CHASM)continue;
      for(const dy of [-1,1]){const x2=x+1,y2=y+dy;if(t[mBase.idx(x,y)]!==mBase.CHASM||x2>=ET.W-1||y2<1||y2>=ET.H-1)continue;
        if(t[mBase.idx(x2,y2)]===mBase.CHASM&&t[mBase.idx(x2,y)]!==mBase.CHASM&&t[mBase.idx(x,y2)]!==mBase.CHASM){const [rx,ry]=Math.random()<.5?[x,y]:[x2,y2];
          t[mBase.idx(rx,ry)]=mBase.GROUND;ch=true;}}}
    // petits trous : comblés
    const seen=new Uint8Array(ET.W*ET.H);
    for(let i=0;i<ET.W*ET.H;i++){if(t[i]!==mBase.CHASM||seen[i])continue;const q=[i];seen[i]=1;
      for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(let d=0;d<4;d++){const a=x+mBase.DIRS[d][0],b=y+mBase.DIRS[d][1];
        if(a<0||b<0||a>=ET.W||b>=ET.H)continue;const j=mBase.idx(a,b);if(!seen[j]&&t[j]===mBase.CHASM){seen[j]=1;q.push(j);}}}
      if(q.length<CHASM_MIN){for(const c of q)t[c]=mBase.GROUND;ch=true;}}
    // ponts qui ne franchissent plus rien : redeviennent du sol
    for(let i=0;i<ET.W*ET.H;i++){if(t[i]!==mBase.BRIDGE)continue;const x=i%ET.W,y=(i/ET.W)|0;
      if(![0,1,2,3].some(d=>{const a=x+mBase.DIRS[d][0],b=y+mBase.DIRS[d][1];return a>=0&&b>=0&&a<ET.W&&b<ET.H&&t[mBase.idx(a,b)]===mBase.CHASM;})){t[i]=mBase.GROUND;ch=true;}}
    if(!ch)break;}}
// Pose le vaisseau sur une zone dégagée (marge d'une case autour) ; à défaut, sur la zone la moins encombrée, puis relie tout
// La zone dégagée est un OVALE centré sur le vaisseau (21 novembre 2026 ; un rectangle avant), qui déborde de sa coque d'une case au moins.
const SHIP_OVALE=(()=>{const l=[],a=mVaisseau.SGW/2+2.4,b=mVaisseau.SGH/2+2.4,cx=(mVaisseau.SGW-1)/2,cy=(mVaisseau.SGH-1)/2;for(let y=-3;y<mVaisseau.SGH+3;y++)for(let x=-3;x<mVaisseau.SGW+3;x++){const dx=(x-cx)/a,dy=(y-cy)/b;let dans=dx*dx+dy*dy<=1;
    // jamais moins d'une case de marge autour de la coque
    if(!dans)for(let v=-1;v<=1&&!dans;v++)for(let u=-1;u<=1;u++){const r=mVaisseau.SHIP_GRID[y+v];if(r&&r[x+u]&&r[x+u]!=='.'){dans=true;break;}}
    if(dans)l.push([x,y]);}return l;})();
function placeShip(t,ou){const ok=v=>v===mBase.GROUND||v===mBase.GRASS||v===mBase.FLAT||v===mBase.RUBBLE||v===mBase.ROCK;let bx=4,by=4,bb=1e9;
  // ou : zone d'atterrissage imposée, relâchée si elle ne donne rien
  for(let k=0;k<800&&bb>0;k++){const x0=mBase.rnd(4,ET.W-mVaisseau.SGW-5),y0=mBase.rnd(4,ET.H-mVaisseau.SGH-5);let bad=0;if(ou&&k<600&&!ou(x0+mVaisseau.SGW/2,y0+mVaisseau.SGH/2))continue;
    for(const [dx,dy] of SHIP_OVALE)if(!ok(t[mBase.idx(x0+dx,y0+dy)]))bad++;
    if(bad<bb){bb=bad;bx=x0;by=y0;}}
  for(const [dx,dy] of SHIP_OVALE)t[mBase.idx(bx+dx,by+dy)]=mBase.GROUND;
  for(let cy=0;cy<mVaisseau.SGH;cy++)for(let cx=0;cx<mVaisseau.SGW;cx++){const c=mVaisseau.SHIP_GRID[cy][cx];if(c==='.')continue;
    t[mBase.idx(bx+cx,by+cy)]=(c==='I'||c==='D')?mBase.DECK:mBase.SHIP;}
  if(bb>0)connect(t);
  tidyChasms(t);
  return {x:bx,y:by};}
// Bord de carte irrégulier : une bande de montagne d'épaisseur variable (1 à 10 cases, environ 3 en moyenne, caps et baies ; 20 % de surface au plus)
// suit les quatre côtés, puis un passage d'automate cellulaire casse les angles droits. La rangée extérieure reste indestructible.
function roughBorder(t){for(let k=0;k<8;k++){t.fill(mBase.GROUND);roughBorderOnce(t);let m=0;for(let i=0;i<ET.W*ET.H;i++)if(t[i]===mBase.MOUNT)m++;
  if(m<=ET.W*ET.H*.19)return;}}
function roughBorderOnce(t){const n1=noise(mBase.SZ(7,3)),n2=noise(mBase.SZ(3,2)),band=new Uint8Array(ET.W*ET.H);
  for(let y=0;y<ET.H;y++)for(let x=0;x<ET.W;x++){const d=Math.min(x,y,ET.W-1-x,ET.H-1-y),v=n1(x,y)*.75+n2(x,y)*.25,th=.5+Math.pow(v,2.2)*10;
    if(d<th){t[mBase.idx(x,y)]=mBase.MOUNT;}if(d<15)band[mBase.idx(x,y)]=1;}
  for(let it=0;it<2;it++){const nt=t.slice();
    for(let y=1;y<ET.H-1;y++)for(let x=1;x<ET.W-1;x++){const i=mBase.idx(x,y);if(!band[i])continue;let c=0;
      for(const[dx,dy]of mBase.DIRS)if(t[mBase.idx(x+dx,y+dy)]===mBase.MOUNT)c++;
      nt[i]=t[i]===mBase.MOUNT?(c>=4?mBase.MOUNT:mBase.GROUND):(c>=5?mBase.MOUNT:mBase.GROUND);}
    for(let i=0;i<ET.W*ET.H;i++)if(band[i])t[i]=nt[i];}
  for(let y=0;y<ET.H;y++)for(let x=0;x<ET.W;x++)if(x===0||y===0||x===ET.W-1||y===ET.H-1)t[mBase.idx(x,y)]=mBase.MOUNT;}
/* Plan de zones (20 novembre 2026, formes ajoutées le même jour). Le massif prend UN CÔTÉ de la carte ou UN COIN ; sa lisière serpente (bruit à grande échelle, plus un grain fin). On classe les cases par
   « profondeur » depuis le massif et l'on garde en extérieur la part demandée par la recette : la part est comptée sur les cases
   libres, bord de carte déduit, pour que la zone extérieure, sa bordure comprise, tienne dans la fourchette.
   f(x,y) donne cette profondeur sans le bruit, de 0 au cœur du massif à 1 au plus loin : ZINFO la garde pour poser le vaisseau
   dans la partie de l'extérieur la plus éloignée du massif, quelle que soit la forme. */
ET.ZONE=null,ET.ZINFO=null,ET.ZESSAI=0;
const FORMES=['cote','coin'];
function massif(t,ext,forme){const N=ET.W*ET.H,n1=noise(mBase.SZ(9,4)),n2=noise(mBase.SZ(3,2)),val=new Float32Array(N),sol=[];
  if(!FORMES.includes(forme))forme=FORMES[mBase.rnd(0,FORMES.length-1)];
  let f,g,L;
  // a : coin étiré en largeur ou en hauteur
  if(forme==='coin'){const cx=Math.random()<.5?0:ET.W-1,cy=Math.random()<.5?0:ET.H-1,a=.75+Math.random()*.5;
    L=Math.max(ET.W,ET.H);f=(x,y)=>Math.min(1,Math.hypot((x-cx)/ET.W*a,(y-cy)/ET.H/a)/1.414);g=(x,y)=>(n1(x,y)-.5)*.3;}
  else{const hor=Math.random()<(ET.W>=ET.H?.8:.2),inv=Math.random()<.5;L=hor?ET.W:ET.H;
    f=(x,y)=>{const d=hor?x:y;return (inv?L-1-d:d)/L;};g=(x,y)=>(n1(hor?y:x,2)-.5)*.3;}
  for(let y=0;y<ET.H;y++)for(let x=0;x<ET.W;x++){const i=mBase.idx(x,y);val[i]=f(x,y)+g(x,y)+(n2(x,y)-.5)*3/L;if(t[i]===mBase.GROUND)sol.push(i);}
  sol.sort((a,b)=>val[b]-val[a]);
  const garde=Math.min(sol.length-Math.round(N*.22),Math.round(sol.length*(ext[0]+Math.random()*(ext[1]-ext[0])))),
    cut=val[sol[Math.max(0,garde-1)]],z=new Uint8Array(N);
  for(let i=0;i<N;i++)if(val[i]<cut){z[i]=1;t[i]=mBase.MOUNT;}
  ET.ZINFO={f,cut,forme};return z;}
/* Taille de la carte en jeu (28 novembre 2026) : chaque niveau a la sienne (NIVEAUX[n].taille, 00-base). TAILLE_JEU la porte
   pendant une génération lancée par le jeu (nouvelle partie, REGEN, descente, boutons Niv) ; sinon (GÉNÉRER LA CARTE, outils
   d'essai, banc) c'est le curseur du menu Monde, GEN.taille. */
ET.TAILLE_JEU=0;
const tailleNiv=n=>(mDNiveaux.NIVEAUX[mBase.nivBorne(n)]||{}).taille||ET.GEN.taille;
function enJeu(f,niv){ET.TAILLE_JEU=tailleNiv(niv??mBase.NIV_RECETTE(ET.GEN.recette));try{return f();}finally{ET.TAILLE_JEU=0;}}
function genPlanet(){
  mBase.setSize(ET.TAILLE_JEU||ET.GEN.taille);ET.vis=new Uint8Array(ET.W*ET.H);
  const N=ET.W*ET.H,rec=mDRecettes.RECETTES[ET.GEN.recette]||mDRecettes.RECETTES.classique;let Nt=N;
    const P=k=>Math.round(Nt*ET.GEN[k]/100),fill=ET.GEN.remplissage/100,it=ET.GEN.iterations;
  for(let attempt=0;attempt<30;attempt++){
    const relax=attempt>=15,last=attempt===29;
    const t=new Array(N).fill(mBase.GROUND);
    ACC.roughBorder(t);   // bord de carte irrégulier, en roche
    // curseur « Part d'extérieur » : le centre, ± 10 points ; le massif s'épaissit si le complexe n'a pas tenu (ZESSAI)Nt=N;
    {const c=ET.GEN.zExt/100-Math.max(0,ET.ZESSAI-2)*.06;
      ET.ZONE=rec.cavernes?mCavernes.cavernes(t):rec.zones?ACC.massif(t,[Math.max(.25,c-.1),Math.min(.9,c+.1)],ET.GEN.zForme):null;}
    if(ET.ZONE){Nt=0;for(let i=0;i<N;i++)if(t[i]===mBase.GROUND)Nt++;}   // les pourcentages du relief valent pour la zone extérieure
    // cavernes : le sol a son propre relief, plus doux (curseurs de la recette)
    const mode=ET.GEN.methode,mt=rec.cavernes?Math.round(Nt*(ET.GEN.cvMont??4)/100):P('montagne'),
      ct=rec.cavernes?Math.round(Nt*(ET.GEN.cvGouf??3)/100):P('gouffre');
    /* Grain et regroupement (21 novembre 2026) : « grain » règle la taille des taches de relief (50 : la taille d'avant ; 0 : émietté ;
       100 : massif), « regroupe » le nombre d'emplacements essayés pour chaque tache (0 : éparpillé comme avant). Chaque terrain a son
       propre champ d'affinité, à grande échelle : ses taches se rassemblent là où il est fort. */
    const gs=Math.pow(2,((ET.GEN.grain??50)-50)/40),KR=1+Math.round((ET.GEN.regroupe??0)/100*9),affN=()=>noise(Math.max(8,Math.round(ET.W/3.2))),
      aM=affN(),aC=affN(),aE=affN(),aH=affN();
    const bx=v=>Math.max(3,Math.min(ET.W-6,Math.round(v*gs))),by=v=>Math.max(3,Math.min(ET.H-6,Math.round(v*gs)));
    const mSize=p=>[bx(mBase.rnd(mBase.SZ(14,4),mBase.SZ(30,6))-Math.round(p*8*ET.F)),by(mBase.rnd(mBase.SZ(9,3),mBase.SZ(18,5))-Math.round(p*4*ET.F))],
      cSize=()=>[bx(mBase.rnd(mBase.SZ(8,3),mBase.SZ(18,5))),by(mBase.rnd(mBase.SZ(5,3),mBase.SZ(10,4)))];
    const cz=noise(mBase.SZ(11,4)),cm=fbm(),crev=sc((x,y)=>-Math.abs(cz(x,y)-.5)-(cm(x,y)<.45?1:0));
    if(mode==='bruit'){ACC.rankFill(t,sc(fbm(gs)),mt,mBase.MOUNT);ACC.rankFill(t,crev,ct,mBase.CHASM);}
    else if(mode==='automate'){const a=ACC.placeBlobs(t,mt,mBase.MOUNT,mSize,fill,it,true,aM,KR);if(a<mt)ACC.rankFill(t,sc(fbm(gs)),mt-a,mBase.MOUNT);
      const b=ACC.placeBlobs(t,ct,mBase.CHASM,cSize,fill,it,false,aC,KR);if(b<ct)ACC.rankFill(t,crev,ct-b,mBase.CHASM);}
    else{const n=ACC.rankFill(t,sc(fbm()),Math.round(mt/2),mBase.MOUNT),a=ACC.placeBlobs(t,mt-n,mBase.MOUNT,mSize,fill,it,true,aM,KR);
      if(n+a<mt)ACC.rankFill(t,sc(fbm()),mt-n-a,mBase.MOUNT);
      const c=ACC.rankFill(t,crev,Math.round(ct/2),mBase.CHASM),b=ACC.placeBlobs(t,ct-c,mBase.CHASM,cSize,fill,it,false,aC,KR);
        if(c+b<ct)ACC.rankFill(t,crev,ct-c-b,mBase.CHASM);}
    ACC.placeLakes(t,P('eau'),gs,aE,KR);
    const gC=ACC.placeBlobs(t,P('herbe'),mBase.GRASS,()=>[bx(mBase.rnd(mBase.SZ(10,4),mBase.SZ(22,6))),by(mBase.rnd(mBase.SZ(6,3),mBase.SZ(13,4)))],.5,4,false,aH,KR);
      if(gC<P('herbe'))ACC.rankFill(t,sc(fbm()),P('herbe')-gC,mBase.GRASS);
    // Herbes hautes / basses (15 novembre 2026) : plus de coupure nette moitié-moitié. Trois couches s'additionnent : de grandes zones
    // (qui donnent parfois une forte majorité de hautes ou de basses), des bosquets et des touffes de 2 à 6 cases, et un grain case par case.
    // Les grandes zones sont écrasées vers le milieu (mises au carré) : le plus souvent c'est le mélange qui l'emporte.
    // La part d'herbes hautes varie d'une carte à l'autre, de 35 à 65 %.
    {const gros=noise(mBase.SZ(15,5)),moyen=noise(mBase.SZ(6,3)),touffe=noise(mBase.SZ(3,2)),gc=[],gn=new Float32Array(N);
      for(let i=0;i<N;i++)if(t[i]===mBase.GRASS)gc.push(i);
      for(const i of gc){const x=i%ET.W,y=(i/ET.W)|0,g=gros(x,y)*2-1;
        gn[i]=Math.sign(g)*g*g*1.5+(moyen(x,y)*2-1)*.45+(touffe(x,y)*2-1)*.6+(Math.random()*2-1)*.35;}
      gc.sort((a,b)=>gn[a]-gn[b]);for(const i of gc.slice(0,Math.round(gc.length*(.35+Math.random()*.3))))t[i]=mBase.FLAT;}
    for(let i=0;i<N;i++)if(t[i]===mBase.GROUND&&Math.random()<(rec.cavernes?(ET.GEN.cvRoc??2)/100:.035))t[i]=mBase.ROCK;
    tidyChasms(t);connect(t);tidyChasms(t);ACC.separateWater(t);
    // on atterrit loin du massif
    let sx,sy;
    const ship=(ET.SANS_VAISSEAU||rec.sansVaisseau)?null:ACC.placeShip(t,ET.ZONE&&((x,y)=>ET.ZINFO.f(x,y)>ET.ZINFO.cut+(1-ET.ZINFO.cut)*.4));
    if(ship){sx=ship.x+2;sy=ship.y+2;}
    else{let ok=false;                                             // niveaux suivants : arrivée par le puits, sur un carré de sol dégagé
      // le puits débouche toujours au sec
      for(let k=0;k<4000&&!ok;k++){sx=mBase.rnd(4,ET.W-5);sy=mBase.rnd(4,ET.H-5);ok=true;
        for(let dy=-1;dy<=1&&ok;dy++)for(let dx=-1;dx<=1;dx++){const v=t[mBase.idx(sx+dx,sy+dy)];
        if(!mFaune.canWalk(v,true)||mFaune.isWater(v)||(rec.cavernes&&ET.ZONE[mBase.idx(sx+dx,sy+dy)])){ok=false;break;}}}
      // herbes comprises : le puits les a couchées (sans cela, un biome très herbu ne trouvait pas de place et la génération traînait)
      if(ok)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)t[mBase.idx(sx+dx,sy+dy)]=mBase.GROUND;
      if(!ok){if(!last)continue;sx=ET.W>>1;sy=ET.H>>1;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)t[mBase.idx(sx+dx,sy+dy)]=mBase.GROUND;}}
    const st=mBase.idx(sx,sy);   // la foreuse démarre au fond du couloir (case du haut), mèche vers la porte
    const d=new Int32Array(N).fill(-1),q=[st];d[st]=0;
    for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const[dx,dy]of mBase.DIRS){const n=mBase.idx(x+dx,y+dy);
      if(d[n]>=0||blocks(t[n])||!diagOk(x,y,dx,dy,t))continue;d[n]=d[c]+1;q.push(n);}}
    let cand=q.filter(c=>t[c]===mBase.GROUND&&d[c]>(relax?mBase.SZ(6,3):mBase.SZ(14,5)));
    if(last&&cand.length<mBase.NSITES)cand=q.filter(c=>c!==st&&t[c]!==mBase.DEEP);
    // site unique : dans le tiers le plus éloigné de l'arrivée, il faut traverser la carte
    cand.sort((a,b)=>d[b]-d[a]);cand=cand.slice(0,Math.max(1,Math.ceil(cand.length/3)));
    const sites=[],gap=relax?mBase.SZ(10,4):mBase.SZ(20,6);
    for(let k=0;k<800&&sites.length<mBase.NSITES;k++){const c=cand[Math.floor(Math.random()*cand.length)];if(c==null)break;const x=c%ET.W,y=(c/ET.W)|0;
      if(sites.some(s=>Math.abs(s.x-x)+Math.abs(s.y-y)<(last?4:gap)))continue;sites.push({x,y});}
    if(sites.length<mBase.NSITES&&!last)continue;
    ET.G={t,recette:ET.ZONE?ET.GEN.recette:'classique',seen:new Array(N).fill(0),px:sx,py:sy,turn:0,dist:0,over:null,msg:null,ship,face:'d',
      st:{detec:3,vie:100,vieMax:100,energie:100,energieMax:100,repar:0,power:10,pas:0,degats:0,capteur:10,cout:mDNiveaux.REGLES.FORAGE_ENERGIE,pre:100,def:10,crit:5,
        fuel:mDNiveaux.REGLES.FUEL_MAX,fuelMax:mDNiveaux.REGLES.FUEL_MAX},
      sites:sites.map((s,i)=>({x:s.x,y:s.y,depth:10,id:mBase.LETTERS[i],seen:false,known:false}))};
    return;
  }
}
/* ---------- Le niveau (16 novembre 2026) ----------
   Un seul niveau, toujours celui de l'atterrissage : le vaisseau, un site de forage, et le relief et la faune réglés
   dans le menu Monde. La descente en 5 niveaux, ses six biomes, ses archétypes de monde, son budget de menace par
   niveau et les cartes d'essai ont été retirés ce jour-là, à la demande de l'utilisateur : le jeu se règle maintenant
   entièrement depuis le menu Monde, et REGEN tire une nouvelle carte avec les mêmes réglages. */
// pvDe / dmgDe : points de vie et dégâts d'une espèce tels que le jeu les lit : ceux du Bestiaire, à tous les niveaux. Aucune règle
// cachée ne les modifie (29 novembre 2026, décision du joueur : « Un monstre est pareil au niveau 1 ou au niveau 10 ») ; la difficulté
// d'un niveau vient de son budget de menace, de ses groupes et de ses espèces.
// dégâts d'une créature : tirés à chaque coup entre dmin et dmax (16 novembre 2026 ; une valeur fixe avant)
const pvDe=sp=>sp.pv,dmgDe=sp=>sp.dmin+Math.floor(Math.random()*(Math.max(sp.dmin,sp.dmax)-sp.dmin+1)),
  dmgTxt=sp=>sp.dmin===sp.dmax?''+sp.dmin:sp.dmin+'-'+sp.dmax;
/* Module de puissance appliqué par la foreuse à un ennemi (29 novembre 2026) : o.pow modules, chacun +25 % de vie maximale et
   +25 % de dégâts (cumul additif). Aucune créature ne ramasse d'objet : o.pow ne vient que de là. */
const POW_ENNEMI=.25,powFact=o=>1+POW_ENNEMI*(o&&o.pow||0),pvMax=(o,sp)=>Math.round(pvDe(sp)*powFact(o));
// Gisements pour une carte de taille 2 ; les autres tailles en proportion de leur surface.
const GISEMENTS={metal:3,mat:1};
// Génère la carte à partir des réglages en cours du menu Monde (relief, taille, faune), avec le vaisseau.
// la carte telle qu'elle est, pour qu'une brique ratée reparte d'avant elle (briquesJoue, 00-base)
const carteePhoto=()=>{try{return structuredClone(ET.G);}catch(e){return null;}},carteRemet=p=>{if(p)ET.G=structuredClone(p);};
function niveau(refait){ET.drilling=false;
  // structures bâties (07b), avant la roche dure et les métaux. Recette à complexe enfoui : si le complexe n'a pas tenu dans le
  // massif, on retire une carte entière (dix fois au plus) plutôt que de le poser en terrain ouvert.
  const cv=!!(mDRecettes.RECETTES[ET.GEN.recette]||{}).cavernes;let mieux=null;
  for(let k=0;k<10;k++){ET.ZESSAI=k;genPlanet();ET.G.w=ET.W;ET.G.h=ET.H;ACC.batiments();
    // cavernes : la carte est mesurée ; trop loin de ce qui est demandé, elle est refaite (six au plus) et la meilleure est gardée
    if(cv){const e=mCavernes.cvBilan();if(!mieux||e<mieux.e)mieux={e,G:ET.G,ZONE:ET.ZONE,ZINFO:ET.ZINFO,SECT:ET.SECT,CVT:ET.CVT,BD:ET.BATI_DER};if(e<=1.6||k>=5)break;continue;}
    if(ET.G.batis.length||!ET.ZONE||!(mReglages.ENFOUI()||ET.GEN.structure>0))break;}
  if(mieux&&mieux.G!==ET.G){ET.G=mieux.G;ET.ZONE=mieux.ZONE;ET.ZINFO=mieux.ZINFO;ET.SECT=mieux.SECT;ET.CVT=mieux.CVT;ET.BATI_DER=mieux.BD;}
  // surcouche du niveau, premier temps : ses briques de terrain (au niveau 1 : fosses d'atterrissage et épaves, 07h)
  ET.G.briques=mBase.briquesJoue(ET.NIV_GEN,'terrain',carteePhoto,carteRemet);
  {const o=cv&&typeof document!=='undefined'&&document.getElementById('genObt');if(o)o.textContent=mReglages.obtenuTxt();}
  // les deux archétypes, un par un, pour la Carte de la colonne
  // « monde · bâti », les deux archétypes, affiché dans le Statut et à l'arrivée
  ET.G.amb=mReglages.ambDouble();ET.G.archM=mReglages.ambMNom(ET.GEN.ambM)||'Personnalisé';ET.G.archB=mReglages.ambNom(ET.GEN.recette,ET.GEN.amb)||'Personnalisé';
  durcir();   // la roche dure avant les métaux : ils n'y apparaissent jamais
  {const a=ET.W*ET.H/(48*32);ET.G.eff={};ET.G.fum={};hideOre(mDNiveaux.REGLES.FUEL_GISEMENTS,Math.max(1,Math.round(GISEMENTS.mat*a)));}   // métal : 4 par carte (fuel, 28 novembre 2026)
  ET.G.sonar=1;   // sonar à émettre (voir sonarStart, 10-rendu) : il part 10 à 30 tours après l’arrivée (22 novembre 2026 ; avant 10 à 20)
  ET.G.items={};ET.G.tracks={};ET.G.lastDir=null;ET.G.beasts=[];ET.G.blood={};ET.G.fv=2;ET.G.ver=mBase.SAUVE_VERSION;
  ET.G.inv=mInventaire.invTest();ET.G.log=[];
  ET.G.st.matiere=ET.G.st.matiere||0;ET.G.sonarAt=(ET.G.turn||0)+10+Math.floor(Math.random()*21);
  if(typeof mBase.baseFinir==='function'&&(mDRecettes.RECETTES[ET.GEN.recette]||{}).base)mBase.baseFinir();
  const PLANS_POSES_M=ET.PLANS_POSES={};
  mMachines.machines();
  ET.PLANS_POSES=PLANS_POSES_M;mObjets.butinExplo();   // butin des pièces secrètes, des culs-de-sac et des coins reculés (22 novembre 2026)
  // surcouche du niveau, second temps : ses briques de mobilier (au niveau 1 : butin des épaves, enregistreurs des épaves scellées)
  ET.G.briques.push(...mBase.briquesJoue(ET.NIV_GEN,'mobilier',carteePhoto,carteRemet));
  ACC.terminauxFin();   // deux terminaux au moins, leurs actions locales, le réduit à cloison au besoin (07i)
  fuelGaranti();   // carte sans assez de roche pour les gisements : le fuel manquant est posé en cellules (29 novembre 2026)
  // garde-fou : un site inatteignable, la carte est refaite (trois fois au plus)
  if(ET.G.sites[0]&&mMachines.accesSite()<0&&(refait||0)<3)return niveau((refait||0)+1);
  mFaune.spawnGroupes();mBatiments.mdlRemplit();   // butin et ennemis des emplacements de modules (07b)
  ET.lastAct='move';mPalette.palBiome(null);mTuilesEditables.buildTiles();mVisionDeplacementForage.turnStealth();mVisionDeplacementForage.computeFOV();}
/* Le niveau d'une carte générée depuis le menu (REGEN, GÉNÉRER LA CARTE) est celui de sa recette (22 novembre 2026 ; avant,
   toujours 1) : une carte « cavernes » est un niveau 2, une « base » un niveau 3, et prend la faune (fenêtre LIFE) et les
   artefacts de ce niveau. La descente reprend de là. */
function newGame(){if(typeof mHistoire.uniteApplique==='function')mHistoire.uniteApplique();   // numéro d'unité en service (14l : +1 après une destruction)
  mPalette.palNiveauRaz();ET.SANS_VAISSEAU=false;ET.NIV_GEN=mBase.NIV_RECETTE(ET.GEN.recette);niveau();ET.G.niv=ET.NIV_GEN;   // G n'existe qu'une fois la carte générée
  ET.G.st.matiere=mDNiveaux.REGLES.MATIERE_DEPART;   // de quoi tirer dix fois (un tir brûle 1 Matière)
  // niveau 1 de l'Astroport : atterrissage en jargon machine, partie notée au registre du port (14l)
  if(ET.G.ship&&mBase.mecaActive('recit-astroport'))mHistoire.n1Debut();
  else if(ET.G.ship)say('Atterrissage confirmé. Un site de forage signalé par l’orbiteur. '+ET.NOM_FOREUSE+' est dans la soute ; la porte est à l’arrière.','info');
  else if(ET.G.arrivee==='base')say(`Niveau ${ET.G.niv} : ${ET.NOM_FOREUSE} a traversé le plafond d’une salle, dans une base enfouie. Un site de forage est signalé plus loin.`,'info');
  // arrivée par un puits
  else say(`Niveau ${ET.G.niv} : ${ET.NOM_FOREUSE} a débouché dans un réseau de cavernes. Un site de forage plus bas est signalé.`,'info');
  ET.G.st.nivMax=ET.G.niv;if(typeof mHacks.heritageRecoit==='function')mHacks.heritageRecoit();}   // hacks hérités de l'unité précédente (14g)
// Nouvelle partie lancée par le joueur : la cinématique d'arrivée se rejoue (21 novembre 2026)
function nouvellePartie(){enJeu(newGame);ET.started=true;mBase.$('overlay').hidden=true;ACC.render();mIntro.playIntro();}
/* Foreuse détruite → « Déployer une nouvelle foreuse » (22 novembre 2026) : on repart toujours du niveau 1 (recette
   « atterrissage », avec le vaisseau), quelle que soit la recette affichée dans le menu Monde, et la cinématique d'arrivée
   se rejoue. La foreuse est neuve : rien n'est gardé de la précédente. Le menu Monde du joueur est remis en place après. */
// point d'accroche : le banc de combat y met sa propre relance (ACC.deployer)
ACC.deployer=()=>deployerForeuse();
function deployerForeuse(){const sauve=JSON.parse(JSON.stringify(ET.GEN));mReglages.recRange();mReglages.recPrend(mBase.RECETTE_NIV(1));
  ET.GEN.recette='atterrissage';mReglages.mondeTire(1);enJeu(newGame,1);genRemet(sauve);ET.started=true;mBase.$('overlay').hidden=true;ACC.render();mIntro.playIntro();}
/* Niveau suivant (21 novembre 2026) : pas de vaisseau, on arrive par le puits. Le niveau 2 (et les suivants, tant qu'ils n'ont
   pas leur recette) est généré avec la recette « cavernes » et les réglages que le joueur lui a donnés dans le menu Monde,
   quelle que soit la recette affichée ; la case « Réglages au hasard » les tire d'abord, comme pour REGEN. Le menu Monde du
   joueur est remis en place aussitôt après. Avant : tous les réglages étaient tirés au hasard, sur la recette du menu.
   La foreuse garde tout ce qu'elle avait : vie, énergie, inventaire et matière en réserve. */
/* Éboulis d'arrivée (21 novembre 2026) : la foreuse a percé le plafond, des débris de roche sont éparpillés autour d'elle.
   Des gravats (praticables), serrés au pied de la foreuse et de plus en plus rares jusqu'à 5 cases, et un à trois rochers
   posés seulement là où leurs huit voisines sont libres : ils ne peuvent donc fermer aucun passage. Rien sur l'eau, les
   gouffres, les bâtiments, un objet, une clé ou une créature. */
function eboulis(){
  const t=ET.G.t,R=5,dansBase=ET.G.arrivee==='base',sol=v=>v===mBase.GROUND||v===mBase.GRASS||v===mBase.FLAT||(dansBase&&v===mBase.FLOOR),libre=(x,y)=>{const i=mBase.idx(x,y);
    if(dansBase&&((ET.G.soc&&ET.G.soc[i]!=null)||(ET.G.lz&&ET.G.lz[i])||B_PORTE(i)))return false;
    return !(ET.G.items&&ET.G.items[i]&&ET.G.items[i].length)&&!(ET.G.cles&&ET.G.cles[i])&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)&&!ET.G.sites.some(s=>s.x===x&&s.y===y);};
  for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const x=ET.G.px+dx,y=ET.G.py+dy,d=Math.hypot(dx,dy);
    if((!dx&&!dy)||d>R+.5||x<1||y<1||x>=ET.W-1||y>=ET.H-1)continue;
    if(sol(t[mBase.idx(x,y)])&&libre(x,y)&&Math.random()<.85*Math.pow(1-d/(R+1),1.6))t[mBase.idx(x,y)]=mBase.RUBBLE;}
  for(let k=0,n=mBase.rnd(1,3),e=0;k<n&&e<60;e++){const a=Math.random()*6.283,d=1.6+Math.random()*2.4,x=ET.G.px+Math.round(Math.cos(a)*d),
    y=ET.G.py+Math.round(Math.sin(a)*d);
    if(x<2||y<2||x>=ET.W-2||y>=ET.H-2||Math.max(Math.abs(x-ET.G.px),Math.abs(y-ET.G.py))<2)continue;const v=t[mBase.idx(x,y)];
    if(!(sol(v)||v===mBase.RUBBLE)||!libre(x,y)||mBase.DIRS.some(([dx,dy])=>!mFaune.canWalk(t[mBase.idx(x+dx,y+dy)],true)||mFaune.isWater(t[mBase.idx(x+dx,y+dy)])))continue;
    t[mBase.idx(x,y)]=mBase.ROCK;k++;}
  mVisionDeplacementForage.computeFOV();}
// remet le menu Monde tel qu'il était avant un tirage provisoire (les réglages d'une autre recette ne doivent pas y traîner)
function genRemet(sauve){for(const k in ET.GEN)if(!(k in sauve))delete ET.GEN[k];Object.assign(ET.GEN,sauve);mReglages.saveGen();mReglages.buildGen();}
function niveauSuivant(hasard){   // hasard : un archétype monde et un archétype bâti tirés au hasard (Lab → Niv2, Niv3)
  // la génération tire les plans d'après ce que la foreuse sait déjà
  const sauve=JSON.parse(JSON.stringify(ET.GEN)),inv=ET.G.inv,st=ET.G.st,tour=ET.G.turn,dist=ET.G.dist,niv=(ET.G.niv||1)+1;ET.SAV_GARDE=st.savoir||null;
  // sans hasard : les réglages en cours du menu Monde pour cette recette
  mPalette.palNiveauSuivant();mReglages.recRange();mReglages.recPrend(mBase.RECETTE_NIV(niv));if(hasard)mReglages.hasardReglages();else mReglages.mondeTire(niv);ET.SANS_VAISSEAU=true;ET.NIV_GEN=niv;
  enJeu(niveau,niv);   // genPlanet refait l'objet G : tout ce que la foreuse garde est remis en place juste après
  ET.SANS_VAISSEAU=false;genRemet(sauve);
  ET.G.inv=inv;ET.G.st=st;ET.G.niv=niv;ET.G.turn=tour;ET.G.dist=dist;ET.G.over=null;ET.drilling=false;ET.SAV_GARDE=null;
  // le délai du sonar (10 à 30 battements) part de l'arrivée : niveau() l'a compté depuis 0, avant qu'on remette le compteur de tours (22
  // novembre 2026 : il partait tout de suite)
  ET.G.sonarAt=tour+(ET.G.sonarAt||0);
  eboulis();
  say(ET.G.arrivee==='base'?`Niveau ${ET.G.niv}${ET.G.amb?' — '+ET.G.amb:''}. ${ET.NOM_FOREUSE} a traversé le plafond d’une salle : il est dans une base enfouie. Un site de forage est signalé plus loin.`:`Niveau ${ET.G.niv}${ET.G.amb?' — '+ET.G.amb:''}. ${ET.NOM_FOREUSE} a percé le plafond et s'est écrasée plus bas. Un nouveau site de forage est signalé.`,'info');
  mFaune.fuelDescente();   // chaque descente rend du fuel (28 novembre 2026)
  if(typeof mHacks.hacksArrivee==='function')mHacks.hacksArrivee();}   // emplacements de hack aux niveaux 3, 6, 9 (14g)
// devant un passage : pas de débris
const B_PORTE=i=>!!(ET.BATI_DER&&ET.BATI_DER.B.porte[i])||mBatiments.D4.some(([dx,dy])=>{const v=ET.G.t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)];return v===mBase.DOOR||v===mBase.LOCK;});

/* ---------- Bestiaire : édition des statistiques ---------- */
/* Durées à la place de la Vitesse (25 novembre 2026) : « Pas » et « Coup » en unités de temps, sur les paliers
   50 / 75 / 100 / 150 / 200 — plus petit, plus rapide (voir l'horloge dans 09 et 08-faune). */
const BFIELDS=[['dpas','Pas',25,400],['dcoup','Coup',100,400],['pv','PV',1,200],['dmin','Dégâts min',0,100],['dmax','Dégâts max',0,100],['pre','Précision',0,250],
  ['def','Défense',0,150],['crit','Crit %',0,100]];
const BEST_LIST=()=>[{key:'puce',o:mDEspeces.SPECIES[0],ic:'an0r',
  role:'Suit à distance et recule ; attaque dès qu’un coup est tenté, par vous ou contre vous'},
  ...mDEspeces.BEASTS.map((o,i)=>({key:o.bk||o.key,o,ic:'bz'+i+'r',role:o.role}))];
const BEST_DEF={};BEST_LIST().forEach(e=>{BEST_DEF[e.key]={};BFIELDS.forEach(([f])=>BEST_DEF[e.key][f]=e.o[f]);});
/* Coup 100 au moins (28 novembre 2026, demande du joueur : le double coup ne marchait pas) : aucune créature ne frappe plus
   vite qu'un battement ; celles qui frappent plus lentement (Broyeur, Artilleur) gardent leur durée. Les durées enregistrées
   (navigateur, base de l'artefact, Lab) sont ramenées à COUP_MIN au plus bas. */
const COUP_MIN=100;
const coupBorne=()=>BEST_LIST().forEach(e=>{if(!(e.o.dcoup>=COUP_MIN))e.o.dcoup=COUP_MIN;});
/* Bestiaire enregistré (versionné depuis le 29 novembre 2026, 00r-reglages-joueur.js) : {val : les stats du joueur, code : celles du
   code au moment de l'enregistrement}. Une stat que le joueur a changée tient tant que le code ne l'a pas changée depuis ; il n'y a
   plus de date à avancer (BEST_CODE_LE) après un changement de stats dans le code. */
const bestPose=b=>{if(b)BEST_LIST().forEach(e=>{if(b[e.key])BFIELDS.forEach(([f])=>{const v=b[e.key][f];if(typeof v==='number'&&isFinite(v))e.o[f]=v;});});};
/* Conversion depuis la version 0 (réglages sans numéro) : l'ancienne clé de la Puce ; un bestiaire enregistré avant le 28 novembre
   2026 à 2 h 15 TU était déjà recopié dans le code, il est abandonné (c'était le rôle de BEST_CODE_LE) ; un plus récent est tenu pour
   réglé par-dessus le code d'aujourd'hui. Les marqueurs « np-best-le » et « np-mig » (passage aux durées) disparaissent. */
mReglagesJoueur.reglConv('best',0,(b,c)=>{mGroupes.clePuce(b);const le=c.local?+c.marque('np-best-le')||0:c.le||0;
  if(c.local){c.oublie('np-best-le');c.oublie('np-mig');}
  return b&&typeof b==='object'&&le>=Date.parse('2026-11-28T02:15:00Z')?{val:b,code:mReglagesJoueur.reglCopie(BEST_DEF)}:null;});
// un enregistrement remplace le précédent en entier : retour aux valeurs du code, puis ce que le joueur a changé
function bestRecoit(r){if(r&&r.val){bestPose(BEST_DEF);bestPose(mReglagesJoueur.reglFusion(r.val,r.code,BEST_DEF));}coupBorne();}
try{bestRecoit(mReglagesJoueur.reglLocal('best','np-best'));}catch(e){}
coupBorne();
const bestEtat=()=>{const o={};BEST_LIST().forEach(e=>{o[e.key]={};BFIELDS.forEach(([f])=>o[e.key][f]=e.o[f]);});return o;};
function saveBest(){mReglagesJoueur.reglEcrit('best','np-best',{val:bestEtat(),code:BEST_DEF});mBase.touchLocal();}
/* Fenêtre Bestiaire (refaite le 19 novembre 2026) : à droite la liste des espèces en colonne ; à gauche, jusqu'à quatre
   espèces choisies, côte à côte dans un tableau — une ligne par statistique — pour les modifier et les comparer.
   Un clic dans la liste ajoute ou retire une espèce ; la cinquième choisie remplace la plus ancienne. */
ET.BEST_SEL=null;
function buildBest(){const L=BEST_LIST();
  if(!ET.BEST_SEL)ET.BEST_SEL=L.slice(0,4).map(e=>e.key);ET.BEST_SEL=ET.BEST_SEL.filter(k=>L.some(e=>e.key===k));
  const S=ET.BEST_SEL.map(k=>L.find(e=>e.key===k));
  mBase.$('bestSide').innerHTML=L.map(e=>{const n=ET.BEST_SEL.indexOf(e.key);return `<button class="bli${n>=0?' sel':''}" data-k="${e.key}" aria-pressed="${n>=0}"><img src="${ET.ICON[e.ic]||''}" alt=""><b>${e.o.n}</b><span>${n>=0?n+1:''}</span></button>`;}).join('');
  mBase.$('bestList').innerHTML=!S.length?'<p class="mnote">Choisissez jusqu’à quatre espèces dans la liste.</p>':`<table class="btab"><thead><tr><th></th>${S.map(e=>`<th scope="col"><img src="${ET.ICON[e.ic]||''}" alt=""><b>${e.o.n}</b><button class="gx" data-x="${e.key}" aria-label="Retirer ${e.o.n} de la comparaison" title="Retirer">×</button></th>`).join('')}</tr></thead>
    <tbody>${BFIELDS.map(([f,l,mn,mx])=>`<tr><th scope="row">${l}</th>${S.map(e=>`<td><input type="number" id="bf-${e.key}-${f}" data-k="${e.key}" data-f="${f}" min="${mn}" max="${mx}" step="1" value="${e.o[f]}" aria-label="${l} : ${e.o.n}"></td>`).join('')}</tr>`).join('')}
    <tr class="brole"><th scope="row">Rôle</th>${S.map(e=>`<td>${e.role}</td>`).join('')}</tr></tbody></table>`;}
function bestToggle(k){const i=ET.BEST_SEL.indexOf(k);if(i>=0)ET.BEST_SEL.splice(i,1);else{ET.BEST_SEL.push(k);
  if(ET.BEST_SEL.length>4)ET.BEST_SEL.shift();}buildBest();}
mBase.$('bestSide').addEventListener('click',e=>{const b=e.target.closest('.bli');if(!b)return;bestToggle(b.dataset.k);const n=mBase.$('bestSide').querySelector(`.bli[data-k="${b.dataset.k}"]`);if(n)n.focus();});
mBase.$('bestList').addEventListener('click',e=>{const b=e.target.closest('button[data-x]');if(b)bestToggle(b.dataset.x);});
/* ---------- Discrétion : base modifiable et liste des modificateurs (13 novembre 2026) ---------- */
function buildDisc(){
  const b=ET.STEALTH_BASE,c=(a,f,w,r)=>mVisionDeplacementForage.stealthCalc(b,a,f,w,r),now=ET.G.stealth||ET.STEALTH_BASE;
  const rows=[
    ['Marcher','—',c('move',0,0)],
    ['Briser une paroi',`× ${String(mVisionDeplacementForage.DIG_MULT).replace('.',',')} · le bruit s’entend aussi hors de vue`,c('dig',0,0)],
    ['Attendre sur place','÷ 2',c('wait',0,0)],
    ['Herbes basses (couvert)','÷ 2',c('move',1,0)],
    ['Parois adjacentes',`− 1 par 2 parois (max − ${mVisionDeplacementForage.WALL_MAX})`,`${c('move',0,1)} · ${c('move',0,3)} · ${c('move',0,8)} <small>(2, 4, 8 parois)</small>`],
    ['Courir',`+ ${mVisionDeplacementForage.SPRINT_NOISE}, après tout le reste`,c('move',0,0,1)]];
  // mise en page large et basse (15 novembre 2026) : la base et l'état en une ligne, les modificateurs à gauche, les règles à droite
  mBase.$('discList').innerHTML=`<div class="dtop"><label for="bf-stealth">Base<input type="number" id="bf-stealth" min="2" max="30" step="1" value="${b}"></label>
      <span>En ce moment : <b>${now}</b> case${now>1?'s':''}</span><span class="dhint">Rayon commun à tous les ennemis · mémorisé · touche V pour l’afficher</span></div>
    <div class="dcols"><div><h3>Modificateurs</h3><table class="dtab dmod"><thead><tr><th>Situation</th><th>Effet</th><th>Portée (base ${b})</th></tr></thead><tbody>`
    +rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')+`</tbody></table></div>
    <div class="dregles"><h3>Règles</h3>
      <div><span>Dans ce rayon et en vue, chance par tour d’être remarqué</span><b>${Math.round(mVisionDeplacementForage.NOTICE*100)} %</b></div>
      <div><span>Un ennemi en chasse vous garde en vue jusqu’à</span><b>× ${mVisionDeplacementForage.HUNT_MULT} la portée</b></div>
      <div><span>Au-delà, chance par tour qu’il perde votre trace</span><b>${Math.round(mVisionDeplacementForage.LOSE_TRACK*100)} %</b></div>
      <div><span>Portée minimale</span><b>${mVisionDeplacementForage.STEALTH_MIN}</b></div>
      <div><span>Arrondis</span><b>au supérieur</b></div>
      <div><span>Ordre</span><b>base, briser, attendre, herbes, parois, course</b></div></div></div>`;
}
function openDisc(){buildDisc();mBase.$('discretion').hidden=false;mBase.$('discClose').focus();}
function closeDisc(){mBase.$('discretion').hidden=true;mBase.$('discBtn').focus();ACC.render();}
function openBest(){buildBest();mBase.$('bestiary').hidden=false;bestHaut();mBase.$('bestClose').focus();}
function bestHaut(){}
function closeBest(){mBase.$('bestiary').hidden=true;mBase.$('bestBtn').focus();ACC.render();}

// Éclats de métal : ORE_PCT % des cases de montagne (hors rangée extérieure indestructible) en contiennent ; brisée, la roche les laisse
// tomber au sol ; la foreuse qui passe dessus les ramasse et regagne des points de vie selon la densité.
// G.ore[i] = 'roche1|2|3' (dans la paroi) ou 'sol1|2|3' (tombés) ; 1 petits, 2 moyens, 3 gros (ORE_MIX : part de chaque densité)
const ORE_PCT=10,ORE_PV=[0,30,40,50],   // gisements rares mais gros depuis le 13 novembre 2026 (avant : 10, 15, 20)
      ORE_MIX=[0,.5,.3,.2],ORE_NOM=['','petits','moyens','gros'];
// Matière (13 novembre 2026) : second métal, couleur accent, même code précédé de « m » ('mroche2', 'msol2'). Ramassée, elle remplit la réserve G.st.matiere.
const oreLv=v=>+String(v).slice(-1)||3,oreSol=v=>/^m?sol/.test(String(v)),oreMat=v=>String(v)[0]==='m',oreTile=(v,sol)=>{const l=oreLv(v);
  return ET.TL[(oreMat(v)?'mat':'ore')+(sol?'Sol':'')+(l===3?'':l)];};
// nMetal gisements d'éclats de métal et nMat de Matière, tirés parmi les cases de montagne (dans la limite des places)
/* Roche dure (16 novembre 2026) : plus on s'enfonce dans un massif, plus la montagne devient dure.
   La profondeur d'une case est sa distance au premier terrain qui n'est pas de la montagne (4 directions) ;
   la chance de durcir monte avec elle, de sorte qu'un massif garde une écorce tendre et un cœur impénétrable.
   La rangée extérieure de la carte est en roche dure (21 novembre 2026). */
const DURCIR=[0,0,0,.3,.65,.9,1];   // rien sous deux cases de profondeur : les massifs gardent une écorce tendre
function durcir(){const t=ET.G.t,d=new Int16Array(ET.W*ET.H).fill(-1),q=[];
  for(let i=0;i<ET.W*ET.H;i++)if(t[i]!==mBase.MOUNT){d[i]=0;q.push(i);}
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;
    for(let n=0;n<4;n++){const a=x+mBase.DIRS[n][0],b=y+mBase.DIRS[n][1];if(a<0||b<0||a>=ET.W||b>=ET.H)continue;const j=mBase.idx(a,b);
      if(d[j]<0){d[j]=d[c]+1;q.push(j);}}}
  for(let i=0;i<ET.W*ET.H;i++){const x=i%ET.W,y=(i/ET.W)|0;if(x<1||y<1||x>=ET.W-1||y>=ET.H-1){t[i]=mBase.HARD;continue;}
    if(t[i]!==mBase.MOUNT)continue;if(Math.random()<DURCIR[Math.min(d[i],DURCIR.length-1)])t[i]=mBase.HARD;}}
/* Coût en forages pour atteindre chaque case (26 novembre 2026), depuis la zone où la foreuse arrive : entrer dans
   une case praticable ne coûte rien, percer une roche ou une montagne coûte 1. La roche dure, les murs, les piliers,
   les vitres, les gouffres et les machines ne se percent pas. Les cases laissées à −1 demandent plus de max forages,
   ou sont inatteignables. Sert à ne pas enfermer un gisement (voir hideOre). */
function coutForage(max){const N=ET.W*ET.H,d=new Int32Array(N).fill(-1),
    dur=v=>v===mBase.ROCK||v===mBase.MOUNT,
    libre=v=>!(dur(v)||v===mBase.HARD||v===mBase.WALL||v===mBase.PILLAR||v===mBase.VITRE||v===mBase.CHASM||v>=mBase.MACHINE);
  let dep=-1;
  if(ET.G.px!=null&&ET.G.py!=null&&ET.G.px>=0&&ET.G.py>=0){const i=mBase.idx(ET.G.px,ET.G.py);if(libre(ET.G.t[i])||dur(ET.G.t[i]))dep=i;}
  if(dep<0)for(let i=0;i<N&&dep<0;i++)if(libre(ET.G.t[i]))dep=i;
  if(dep<0)return d;
  d[dep]=0;let front=[dep];
  for(let k=0;k<=max&&front.length;k++){
    const q=front.slice();                                   // à coût k : on s'étend librement sur le praticable
    for(let p=0;p<q.length;p++){const c=q[p],x=c%ET.W,y=(c/ET.W)|0;
      for(const [dx,dy] of mBatiments.D4){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=ET.W||ny>=ET.H)continue;
        const j=mBase.idx(nx,ny);if(d[j]>=0)continue;if(!libre(ET.G.t[j]))continue;d[j]=k;q.push(j);}}
    const suiv=[];                                            // puis on perce une couche : coût k+1
    if(k<max)for(const c of q)for(const [dx,dy] of mBatiments.D4){const nx=c%ET.W+dx,ny=((c/ET.W)|0)+dy;
      if(nx<0||ny<0||nx>=ET.W||ny>=ET.H)continue;const j=mBase.idx(nx,ny);
      if(d[j]>=0||!dur(ET.G.t[j]))continue;d[j]=k+1;suiv.push(j);}
    front=suiv;}
  return d;}
/* Fuel garanti (29 novembre 2026, demande de l'utilisateur) : le fuel baisse en permanence, donc chaque carte doit en offrir.
   Quand la roche tendre manque pour cacher les REGLES.FUEL_GISEMENTS gisements de métal (carte presque sans montagne), chaque
   gisement manquant est remplacé par une cellule de fuel posée au sol, sur une case qu'on atteint à pied depuis l'arrivée, loin
   d'elle et loin des autres cellules. Rend le nombre de cellules posées. */
function fuelGaranti(){const manque=mDNiveaux.REGLES.FUEL_GISEMENTS-Object.values(ET.G.ore||{}).filter(o=>!oreMat(o)).length;
  if(manque<=0||!ET.G.items)return 0;
  const d=coutForage(0),l=[];
  for(let i=0;i<ET.W*ET.H;i++){const x=i%ET.W,y=(i/ET.W)|0;
    if(d[i]===0&&mFaune.canWalk(ET.G.t[i],true)&&x>1&&y>1&&x<ET.W-2&&y<ET.H-2&&!(ET.G.items[i]&&ET.G.items[i].length)&&!(ET.G.cles&&ET.G.cles[i])
      &&!(x===ET.G.px&&y===ET.G.py)&&!(ET.G.sites||[]).some(s=>s.x===x&&s.y===y)&&!(ET.G.lz&&ET.G.lz[i]))l.push(i);}
  for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]];}
  const loin=(i,pts,r)=>pts.every(([x,y])=>Math.hypot(i%ET.W-x,((i/ET.W)|0)-y)>=r),pose=[];
  for(const r of [12,6,0]){for(const i of l){if(pose.length>=manque)break;
      if(pose.includes(i)||!loin(i,[[ET.G.px,ET.G.py],...pose.map(c=>[c%ET.W,(c/ET.W)|0])],r))continue;pose.push(i);}
    if(pose.length>=manque)break;}
  for(const i of pose)(ET.G.items[i]=ET.G.items[i]||[]).push('fuel');
  return pose.length;}
const ORE_DIGS=6;   // un gisement ne doit jamais demander plus de six cases à percer pour être atteint
function hideOre(nMetal=3,nMat=1){ET.G.ore={};const lib=[];
  /* Un gisement doit rester atteignable : pas plus de ORE_DIGS cases à percer depuis la zone de départ (26 novembre
     2026, demande de l'utilisateur). Avant, on ne regardait que ses 8 voisines (« pas plus de 3 roches dures »), ce
     qui laissait passer des gisements enfermés un peu plus loin par la roche dure. L'ancien test reste en second
     filtre : il écarte en plus les gisements collés à la roche dure, pénibles à dégager. */
  const cout=coutForage(ORE_DIGS);
  const dures=i=>{let n=0;for(const [dx,dy] of mBase.DIRS)if(ET.G.t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]===mBase.HARD)n++;return n;},tous=[];
  for(let i=0;i<ET.W*ET.H;i++){const x=i%ET.W,y=(i/ET.W)|0;
    if(ET.G.t[i]===mBase.MOUNT&&x>0&&y>0&&x<ET.W-1&&y<ET.H-1&&cout[i]>=0){tous.push(i);if(dures(i)<=3)lib.push(i);}}
  if(lib.length<nMetal+nMat)lib.splice(0,lib.length,...tous);   // carte sans roche tendre assez dégagée : on reprend tout, faute de mieux
  for(let i=lib.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[lib[i],lib[j]]=[lib[j],lib[i]];}
  lib.slice(0,nMetal+nMat).forEach((i,k)=>{const r=Math.random();ET.G.ore[i]=(k<nMetal?'':'m')+'roche'+(r<ORE_MIX[1]?1:r<ORE_MIX[1]+ORE_MIX[2]?2:3);});}
return {noise,fbm,logPush,say,sayMore,blocks,wallish,diagOk,sc,caBlob,connectedAll,meilleurePlace,GAP,nearChasm,heap,connect,CHASM_MIN,tidyChasms,SHIP_OVALE,roughBorderOnce,FORMES,tailleNiv,enJeu,genPlanet,pvDe,dmgDe,dmgTxt,POW_ENNEMI,powFact,pvMax,GISEMENTS,niveau,newGame,nouvellePartie,deployerForeuse,eboulis,genRemet,niveauSuivant,B_PORTE,BFIELDS,BEST_LIST,BEST_DEF,COUP_MIN,coupBorne,bestRecoit,bestEtat,saveBest,buildBest,bestToggle,buildDisc,openDisc,closeDisc,openBest,bestHaut,closeBest,ORE_PCT,ORE_PV,ORE_MIX,ORE_NOM,oreLv,oreSol,oreMat,oreTile,DURCIR,durcir,coutForage,fuelGaranti,ORE_DIGS,hideOre};
});
