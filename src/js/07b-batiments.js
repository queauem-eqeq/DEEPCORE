NP.module('batiments',function(NP,ET,ACC){
const mDRecettes=NP.m.dRecettes;
const mDEspeces=NP.m.dEspeces;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.batiments=batiments;
Object.assign(NP.m.batiments,{batiTuile,formePiece,mdlPrepare,mdlTirage,accretion,distBati,boucles,amenager,entrees,cibles_cav,mdlMachines,mdlRemplit,boucher,siteAuFond,verrous,petites,secrets,chercheSecrets});
const mBase=NP.m.base,mMachines=NP.m.machines,mVisionDeplacementForage=NP.m.visionDeplacementForage,mGeneration=NP.m.generation,mModules=NP.m.modules,mFaune=NP.m.faune,mReglages=NP.m.reglages,mTunnels=NP.m.tunnels,mCavernes=NP.m.cavernes,mArtefacts=NP.m.artefacts,mGroupes=NP.m.groupes,mTuiles=NP.m.tuiles,mObjets=NP.m.objets,mSons=NP.m.sons,mSouris=NP.m.souris,mRendu=NP.m.rendu;
const mTerminaux=NP.m.terminaux;
/* ---------- Bâtiments ----------
   18 novembre 2026 : les tuiles (mur, sol, porte, pilier). 19 novembre 2026 : le générateur, par accrétion (idée de Brogue,
   code écrit ici) — on pose une pièce, puis on en colle d'autres contre ses murs, une porte à chaque jonction. Voir
   docs/conception.md, « Bâtiments ». Réglage : GEN.structure (menu MONDE), part de la carte occupée par les structures. */
// dessin d'une case bâtie ; put(tuile, opacité) vient du rendu de la partie ou de celui de l'intro
function batiTuile(t,x,y,put){
  if(t===mBase.LOCK){put(ET.TL.floor,.5);put(ET.TL.lock,1);return;}
  if(t===mBase.WALL||t===mBase.SECRET){const b=y<ET.H-1?ET.G.t[mBase.idx(x,y+1)]:mBase.WALL,base=(b===mBase.WALL||b===mBase.SECRET)?'wall':'wallFace';
    /* Ce qui se cache dans le mur (26 novembre 2026) : **jamais d'alpha**. Soit on ne le voit pas, parce qu'il n'est
       pas repéré, et le mur est un mur ; soit on le voit, et c'est une tuile **composée dans le mur** (murComposites,
       05-tuiles-editables), dessinée en une seule fois. Superposer deux tuiles les rendait toutes deux translucides
       dans le brouillard — chaque couche y est dessinée à l'opacité du brouillard — et la niche se lisait au travers. */
    const i=mBase.idx(x,y),nc=ET.G.niche&&ET.G.niche[i];
    const sur=nc===1?'niche':nc===2?'nicheOuverte':null;
    put(sur?ET.TL[base+'_'+sur]:ET.TL[base],.95);return;}
  put(ET.TL.floor,.5);
  if(t===mBase.PILLAR)put(ET.TL.pillar,.95);
  else if(t===mBase.VITRE)put(ET.TL.vitre,.95);
  else if(t===mBase.MACHINE)put(ET.TL['mach'+((ET.G.art&&ET.G.art[mBase.idx(x,y)])||0)],1);
  else if(t===mBase.ANTENNA)put(ET.G.art&&(ET.G.art[mBase.idx(x,y)]===1||ET.G.art[mBase.idx(x,y)]===2)?ET.TL.antenneOn:ET.TL.antenne,1);
  // un terminal dont toutes les options ont servi passe en couleur monde (chantier Terminaux, 30 novembre 2026)
  else if(t===mBase.TERMINAL)put(ET.TL.terminalUse&&mTerminaux.termEpuise(mBase.idx(x,y))?ET.TL.terminalUse:ET.TL.terminal,1);
  else if(t===mBase.FLOOR){if(ET.G.soc&&ET.G.soc[mBase.idx(x,y)]!=null)put(ET.TL.socle,1);}
  else if(mMachines.machTuile(t))mMachines.machTuileRendu(t,x,y,put);
  else if(t===mBase.DOOR){const cote=y>0&&y<ET.H-1&&ET.G.t[mBase.idx(x,y-1)]===mBase.WALL&&ET.G.t[mBase.idx(x,y+1)]===mBase.WALL;   // porte percée dans un mur vertical
    put(mVisionDeplacementForage.porteOuverte(x,y)?(cote?ET.TL.doorOpenV:ET.TL.doorOpen):ET.TL.door,1);}
}
// 20 novembre 2026 : plus de pièce de moins de 3 cases de large (rectangles d'au moins 4 × 4, halls de 3 ou 4 de large,
// branches des L et des croix d'au moins 3) — l'utilisateur trouvait certaines pièces trop étroites. Les cavernes restent irrégulières.
const STYLES={
  avant:{n:'avant-poste',rw:[4,6],rh:[4,5],cor:.25,pil:.1,gou:.12,cav:0,bou:26},
  hangar:{n:'hangar',rw:[6,12],rh:[5,9],cor:.15,pil:.7,gou:.25,cav:0,bou:18},
  forage:{n:'complexe de forage',rw:[4,9],rh:[4,7],cor:.45,pil:.25,gou:.5,cav:.05,bou:12},
  ruine:{n:'ruine',rw:[4,10],rh:[4,8],cor:.2,pil:.15,gou:.35,cav:.6,bou:16}};
const D4=[[1,0],[-1,0],[0,1],[0,-1]];
// une forme de pièce : liste de cases [x,y] (origine quelconque) et son genre
function formePiece(st){
  const w=mBase.rnd(st.rw[0],st.rw[1]),h=mBase.rnd(st.rh[0],st.rh[1]),r=Math.random(),c=[];
  const rect=(x0,y0,a,b)=>{for(let y=y0;y<y0+b;y++)for(let x=x0;x<x0+a;x++)if(!c.some(q=>q[0]===x&&q[1]===y))c.push([x,y]);};
  if(r<st.cav&&w>=5&&h>=4){const b=mGeneration.caBlob(w+2,h+2,.58,4);if(b.length>=12)return {c:b,g:'caverne'};}
  if(r<st.cav+.14&&w>=6&&h>=6){const cw=mBase.rnd(2,w-3),ch=mBase.rnd(2,h-3),coin=mBase.rnd(0,3);rect(0,0,w,h);   // L : un rectangle amputé d'un coin
    return {c:c.filter(([x,y])=>!((coin&1?x>=w-cw:x<cw)&&(coin&2?y>=h-ch:y<ch))),g:'L'};}
  if(r<st.cav+.26&&w>=5&&h>=5){const a=mBase.rnd(1,Math.max(1,Math.floor((h-3)/2))),b=mBase.rnd(1,Math.max(1,Math.floor((w-3)/2)));rect(0,a,w,h-2*a);
    rect(b,0,w-2*b,h);return {c,g:'croix'};}
  if(r<st.cav+.38&&w>=5&&h>=5){const cx=(w-1)/2,cy=(h-1)/2;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(((x-cx)/(w/2))**2+((y-cy)/(h/2))**2<=1.05)c.push([x,y]);return {c,g:'ronde'};}
  if(r<st.cav+.48){const l=mBase.rnd(8,14),e=mBase.rnd(3,4);Math.random()<.5?rect(0,0,l,e):rect(0,0,e,l);return {c,g:'hall'};}
  rect(0,0,w,h);return {c,g:'rect'};
}
/* Modules dessinés à la main (Lab → Modules, 14f) posés comme des pièces du complexe (24 novembre 2026, niveau 1 seulement).
   Un module devient une pièce de genre « module » : ses cases autres que le mur sont « possédées » (own) et gardent leur
   terrain (B.sol) ; ses murs sont figés (B.fixe, 1 = mur, 2 = mur vitré : personne ne les perce ni ne les possède). Ses ENTRÉES sont les seuls endroits
   où une autre pièce peut s'y coller : une entrée posée sur une porte du bord, ou dans une brèche du mur, EST le passage ;
   posée sur un sol du bord sans mur de part et d'autre, la porte est créée juste dehors. Une entrée qui ne sert pas est murée. Le premier module tiré remplace la première pièce du complexe ; les suivants se collent
   aux pièces déjà posées par une de leurs entrées. Un module qui ne trouve pas sa place est abandonné : la carte en reçoit moins. */
const MDL_SOL={V:mBase.VITRE,C:mBase.CHASM,B:mBase.BRIDGE,'.':mBase.GROUND,R:mBase.ROCK,M:mBase.MOUNT,H:mBase.HARD,E:mBase.LIQ,P:mBase.DEEP,G:mBase.GRASS,F:mBase.FLAT,S:mBase.FLOOR,D:mBase.DOOR,O:mBase.PILLAR,
  K:mBase.SHIP,U:mBase.RUBBLE,A:mBase.ANTENNA};   // K coque d'épave, U gravats, A antenne (Astroport, 28 novembre 2026)
// une variante prête à poser : cases possédées [x,y,terrain], murs [x,y], entrées {x,y,dx,dy,porte}, emplacements [x,y,genre]
function mdlPrepare(v,nom){const own=[],mur=[],ent=[],marq=[],hors=(x,y)=>x<0||y<0||x>=v.w||y>=v.h||v.t[y][x]==='?',
    plein=(x,y)=>hors(x,y)||v.t[y][x]==='X'||v.t[y][x]==='V';
  for(let y=0;y<v.h;y++)for(let x=0;x<v.w;x++){const ch=v.t[y][x],m=v.m[y][x];if(ch==='?')continue;
    if(ch==='X'||ch==='V'){mur.push([x,y,ch==='V'?2:1]);continue;}   // 2 : mur vitré
    if(m==='x'){
      // sur une porte, ou dans une brèche du mur (un mur de chaque côté) : la case EST le passage, dehors d'un côté, dedans de l'autre
      const estMur=(a,b)=>!hors(a,b)&&(v.t[b][a]==='X'||v.t[b][a]==='V'),
        d=D4.find(([dx,dy])=>hors(x+dx,y+dy)&&!plein(x-dx,y-dy)&&(ch==='D'||(estMur(x+dy,y+dx)&&estMur(x-dy,y-dx))));
      if(d){ent.push({x,y,dx:d[0],dy:d[1],porte:true,v:ch==='D'?mBase.DOOR:mBase.FLOOR});mur.push([x,y]);continue;}
      for(const [dx,dy] of D4)if(hors(x+dx,y+dy))ent.push({x,y,dx,dy,porte:false});}
    own.push([x,y,MDL_SOL[ch]]);if(m==='m'||m==='b'||m==='e')marq.push([x,y,m]);}
  return {nom,w:v.w,h:v.h,own,mur,ent,marq};}
// les modules tirés pour une carte de cette recette, sans remise ; seuls comptent ceux qui ont une entrée utilisable
/* Modules par niveau (chantier Lab → Modules, 29 novembre 2026) : le niveau de la carte est celui qu'on génère si la recette est la
   sienne ; une carte d'essai d'une autre recette (menu Monde) prend le niveau de cette recette ; « classique » n'en a aucun. */
function mdlNivCarte(){const n=ET.NIV_GEN||1;if(mBase.RECETTE_NIV(n)===ET.GEN.recette)return n;return mBase.NIVS.find(k=>mBase.RECETTE_NIV(k)===ET.GEN.recette)||0;}
function mdlTirage(niv){if(typeof ET.MODULES==='undefined'||typeof mModules.mdlVariantes!=='function'||!niv)return [];const n=(ET.MODULES_NB&&ET.MODULES_NB[niv])|0;
  if(n<=0)return [];const pool=ET.MODULES.filter(o=>!o.ext&&o.niv&&o.niv[niv]&&mdlPrepare(o,o.nom).ent.length&&mdlPrepare(o,o.nom).own.length),out=[];
  // Astroport (28 novembre 2026) : un module du thème (sas, magasin, quai de tri) est toujours du tirage, au niveau où il est affecté
  {const th=pool.filter(o=>/^astro-/.test(o.id));if(th.length)out.push(pool.splice(pool.indexOf(th[mBase.rnd(0,th.length-1)]),1)[0]);}
  while(out.length<n&&pool.length)out.push(pool.splice(mBase.rnd(0,pool.length-1),1)[0]);
  return out.map(o=>mModules.mdlVariantes(o).map(v=>mdlPrepare(v,o.nom)));}
// Une structure dans le lot [lx0..lx1] × [ly0..ly1] ; écrit dans own (numéro de pièce + 1), porte, pied (emprise : sols et murs).
function accretion(B,lot,cible,st,dep){   // dep (cavernes) : cadre où tirer la première pièce, le lot étant toute la carte
  const {own,porte,pied,interdit}=B,fixe=B.fixe,file=B.aPoser||[],[lx0,ly0,lx1,ly1]=lot,pieces=[],base=B.pieces.length;
  const dans=(x,y)=>x>=lx0&&y>=ly0&&x<=lx1&&y<=ly1,
    vide=(x,y)=>{const i=mBase.idx(x,y);return dans(x,y)&&!interdit[i]&&!own[i]&&!porte[i]&&!(fixe&&fixe[i]);};
  let emprise=0;
  const pose=(cells,g)=>{const id=base+pieces.length+1,p={id,g,c:[]};
    for(const [x,y] of cells){const i=mBase.idx(x,y);own[i]=id;p.c.push(i);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=mBase.idx(x+dx,y+dy);if(!pied[j]){pied[j]=1;emprise++;}}}
    pieces.push(p);B.pieces.push(p);return p;};
  const tient=(cells,sauf)=>cells.every(([x,y])=>{if(!vide(x,y))return false;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const a=x+dx,b=y+dy,j=mBase.idx(a,b);
      if(a<1||b<1||a>=ET.W-1||b>=ET.H-1||interdit[j]||own[j]||(porte[j]&&j!==sauf))return false;}return true;});
  // modules : mTient dit si la variante P tient à (ox, oy), mPose la pose (util : l'entrée par laquelle elle vient d'être reliée)
  const mTient=(P,ox,oy,sauf)=>P.mur.every(([x,y])=>vide(x+ox,y+oy))&&tient(P.own.map(([x,y])=>[x+ox,y+oy]),sauf);
  const mPose=(P,ox,oy,util)=>{const id=base+pieces.length+1,p={id,g:'module',c:[],mod:{nom:P.nom,ent:[],marq:[]}};
    const empr=(x,y)=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=mBase.idx(x+dx,y+dy);if(!pied[j]){pied[j]=1;emprise++;}}};
    for(const [x,y,v] of P.own){const i=mBase.idx(x+ox,y+oy);own[i]=id;B.sol[i]=v;p.c.push(i);empr(x+ox,y+oy);}
    for(const [x,y,g] of P.mur){fixe[mBase.idx(x+ox,y+oy)]=g||1;empr(x+ox,y+oy);}
    for(const e of P.ent){const ci=mBase.idx(e.x+ox+(e.porte?0:e.dx),e.y+oy+(e.porte?0:e.dy));if(e.porte)B.sol[ci]=e.v;
      p.mod.ent.push({ci,dx:e.dx,dy:e.dy,porte:e.porte,pris:e===util});}
    for(const [x,y,k] of P.marq)p.mod.marq.push([mBase.idx(x+ox,y+oy),k]);
    pieces.push(p);B.pieces.push(p);return p;};
  // le premier module tiré tient lieu de première pièce ; s'il ne tient nulle part, il est abandonné
  if(file.length){const vs=file.shift();
    for(let k=0;k<300&&!pieces.length;k++){const P=vs[mBase.rnd(0,vs.length-1)],ox=dep?mBase.rnd(dep[0],dep[2]):mBase.rnd(lx0+1,Math.max(lx0+1,lx1-P.w-1)),
      oy=dep?mBase.rnd(dep[1],dep[3]):mBase.rnd(ly0+1,Math.max(ly0+1,ly1-P.h-1));
      if(mTient(P,ox,oy,-1))mPose(P,ox,oy,null);}}
  // première pièce, vers le milieu du lot
  for(let k=0;k<200&&!pieces.length;k++){const f=formePiece(st),ox=dep?mBase.rnd(dep[0],dep[2]):mBase.rnd(lx0+1,Math.max(lx0+1,lx1-12)),
    oy=dep?mBase.rnd(dep[1],dep[3]):mBase.rnd(ly0+1,Math.max(ly0+1,ly1-9)),cells=f.c.map(([x,y])=>[x+ox,y+oy]);
    if(tient(cells,-1))pose(cells,f.g);}
  if(!pieces.length)return null;
  // st.np (cavernes) : nombre de pièces visé, la surface peut déborder d'un tiers pour l'atteindre
  const maxP=st.np||(!st.libre&&ET.GEN.sPieces>0?ET.GEN.sPieces:1e9),plaf=st.np?cible*1.35:cible;let nP=1;
  for(let k=0,kmax=Math.max(800,cible*(st.np?16:8));k<kmax&&emprise<plaf&&nP<maxP;k++){
    const p=pieces[mBase.rnd(0,pieces.length-1)];let dx,dy,cx,cy,ci,eM=null;
    // on ne sort d'un module que par une de ses entrées encore libres
    if(p.mod){const l=p.mod.ent.filter(e=>!e.pris);if(!l.length)continue;eM=l[mBase.rnd(0,l.length-1)];ci=eM.ci;cx=ci%ET.W;
      cy=(ci/ET.W)|0;dx=eM.dx;dy=eM.dy;}
    else{const fi=p.c[mBase.rnd(0,p.c.length-1)];[dx,dy]=D4[mBase.rnd(0,3)];cx=fi%ET.W+dx;cy=((fi/ET.W)|0)+dy;ci=mBase.idx(cx,cy);}
    // la porte veut un mur de chaque côté (la porte d'un module a déjà les siens)
    if(!(eM&&eM.porte)&&(!vide(cx,cy)||!vide(cx+dy,cy+dx)||!vide(cx-dy,cy-dx)))continue;
    // un module attend : une fois sur deux on essaie de le coller ici, par une de ses entrées tournée vers nous
    if(file.length){B.mEss=(B.mEss||0)+1;if(B.mEss>400){file.shift();B.mEss=0;continue;}
      if(Math.random()<.5){const cand=[];for(const P of file[0])for(const e of P.ent)if(e.dx===-dx&&e.dy===-dy)cand.push([P,e]);
        if(!cand.length)continue;const [P,e]=cand[mBase.rnd(0,cand.length-1)],L=Math.random()<.4?mBase.rnd(2,5):0,k=e.porte&&!L?0:L+1,
          ox=cx+dx*k-e.x,oy=cy+dy*k-e.y,cou=[];
        for(let j=1;j<=L;j++)cou.push([cx+dx*j,cy+dy*j]);
        const pris=new Set(cou.map(([x,y])=>mBase.idx(x,y)));
        if(P.own.some(([x,y])=>pris.has(mBase.idx(x+ox,y+oy)))||P.mur.some(([x,y])=>pris.has(mBase.idx(x+ox,y+oy))&&!(e.porte&&x===e.x&&y===e.y)))continue;
        if((L&&!tient(cou,ci))||!mTient(P,ox,oy,ci))continue;
        porte[ci]=1;if(!pied[ci]){pied[ci]=1;emprise++;}
        if(L)pose(cou,'couloir');mPose(P,ox,oy,e);if(e.porte)porte[mBase.idx(e.x+ox,e.y+oy)]=1;
        if(eM)eM.pris=true;file.shift();B.mEss=0;nP++;continue;}}
    const f=formePiece(st),bord=f.c.filter(([x,y])=>!f.c.some(q=>q[0]===x-dx&&q[1]===y-dy)),[ex,ey]=bord[mBase.rnd(0,bord.length-1)];
    const L=p.g!=='couloir'&&Math.random()<st.cor?(Math.random()<.25?mBase.rnd(7,14):mBase.rnd(2,5)):0;
    const cou=[];for(let j=1;j<=L;j++)cou.push([cx+dx*j,cy+dy*j]);
    const ox=cx+dx*(L+1)-ex,oy=cy+dy*(L+1)-ey,cells=f.c.map(([x,y])=>[x+ox,y+oy]);
    if(!tient(cou.concat(cells),ci))continue;
    porte[ci]=1;if(!pied[ci]){pied[ci]=1;emprise++;}
    if(L)pose(cou,'couloir');
    pose(cells,f.g);nP++;if(eM)eM.pris=true;}
  return {pieces,emprise,st};
}
// Distance de marche dans les structures (sols et portes), bornée ; Infinity au-delà
function distBati(B,a,b,max){const d=new Map([[a,0]]),q=[a];
  for(let k=0;k<q.length;k++){const c=q[k],dc=d.get(c);if(c===b)return dc;if(dc>=max)continue;const x=c%ET.W,y=(c/ET.W)|0;
    for(const [dx,dy] of D4){const j=mBase.idx(x+dx,y+dy);if((B.own[j]||B.porte[j])&&!d.has(j)){d.set(j,dc+1);q.push(j);}}}
  return Infinity;}
// Boucles et longs couloirs : depuis un sol, on tire tout droit à travers le mur ; si l'on retombe sur un autre sol et que le
// détour à pied est long, on perce (une porte si le mur fait une case, sinon un couloir avec une porte à chaque bout).
// miens : jamais de couloir vers l'autre structure
function boucles(B,S){const {own,porte,interdit,pied}=B,cand=[],miens=new Set(S.pieces.filter(p=>!p.mod).map(p=>p.id));
  // jamais à travers un module : ni depuis ses cases, ni vers elles, ni par ses murs
  const mur=(x,y)=>{const i=mBase.idx(x,y);return x>1&&y>1&&x<ET.W-2&&y<ET.H-2&&!own[i]&&!porte[i]&&!interdit[i]&&!(B.fixe&&B.fixe[i]);};
  for(const p of S.pieces){if(p.mod)continue;for(const fi of p.c){const fx=fi%ET.W,fy=(fi/ET.W)|0;
    for(const [dx,dy] of D4){let m=0;while(m<20&&mur(fx+dx*(m+1),fy+dy*(m+1)))m++;
      if(m<1||m===2||m>=20)continue;const g=mBase.idx(fx+dx*(m+1),fy+dy*(m+1));if(!own[g]||own[g]===own[fi]||!miens.has(own[g]))continue;
        cand.push([fi,dx,dy,m,g]);}}}
  cand.sort(()=>Math.random()-.5);let longs=0;const maxLongs=1+Math.floor(S.pieces.length/7);
  for(const [fi,dx,dy,m,g] of cand){const fx=fi%ET.W,fy=(fi/ET.W)|0;let ok=true;
    if(m>1&&longs>=maxLongs)continue;
    for(let j=1;j<=m&&ok;j++){const x=fx+dx*j,y=fy+dy*j;
      if(!mur(x,y)||own[mBase.idx(x+dy,y+dx)]||own[mBase.idx(x-dy,y-dx)]||porte[mBase.idx(x+dy,y+dx)]||porte[mBase.idx(x-dy,y-dx)])ok=false;}
    if(!ok)continue;const seuil=Math.max(S.st.bou,3*m);if(distBati(B,fi,g,seuil)<=seuil)continue;
    if(m===1)porte[mBase.idx(fx+dx,fy+dy)]=1;
    else{const id=B.pieces.length+1,p={id,g:'couloir',c:[]};porte[mBase.idx(fx+dx,fy+dy)]=1;porte[mBase.idx(fx+dx*m,fy+dy*m)]=1;
      for(let j=2;j<m;j++){const i=mBase.idx(fx+dx*j,fy+dy*j);own[i]=id;p.c.push(i);}
      for(let j=1;j<=m;j++)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)pied[mBase.idx(fx+dx*j+a,fy+dy*j+b)]=1;
      B.pieces.push(p);S.pieces.push(p);longs++;}}
}
// Gouffres intérieurs retirés « pour l'instant » le 20 novembre 2026, à la demande de l'utilisateur : le code reste, coupé par ce drapeau.
const GOUFFRES_INT=false;
// Gouffres et piliers d'une structure, écrits dans B.sol (FLOOR par défaut) ; chaque ajout est annulé s'il coupe la structure.
function amenager(B,S){const {own,porte,sol}=B;
  // creux : ce qu'on ne traverse pas à pied (un module peut contenir de la roche ou de l'eau profonde)
  const creux=v=>v===mBase.CHASM||v===mBase.PILLAR||v===mBase.ROCK||v===mBase.MOUNT||v===mBase.HARD||v===mBase.DEEP;
  const relie=()=>{let s0=-1,tot=0;for(const p of S.pieces)for(const i of p.c)if(!creux(sol[i])){tot++;if(s0<0)s0=i;}
    const vu=new Set([s0]),q=[s0];let n=1;
    for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of D4){const j=mBase.idx(x+dx,y+dy);if(vu.has(j))continue;
      if(porte[j]){vu.add(j);q.push(j);}else if(own[j]&&!creux(sol[j])){vu.add(j);q.push(j);n++;}}}
    return n===tot;};
  for(const p of S.pieces){if(p.g==='couloir'||p.c.length<16)continue;
    const de=new Set(p.c),xs=p.c.map(i=>i%ET.W),ys=p.c.map(i=>(i/ET.W)|0),x0=Math.min(...xs),y0=Math.min(...ys),x1=Math.max(...xs),y1=Math.max(...ys);
    const acces=p.c.filter(i=>D4.some(([dx,dy])=>porte[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]));
    const dedans=set=>[...set].filter(i=>{const x=i%ET.W,y=(i/ET.W)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(!set.has(mBase.idx(x+dx,y+dy)))return false;return true;});
    const avant=p.c.map(i=>sol[i]),annule=()=>p.c.forEach((i,k)=>sol[i]=avant[k]);
    if(GOUFFRES_INT&&Math.random()<S.st.gou&&p.c.length>=20){
      if(Math.random()<.4){   // le gouffre prend toute la pièce : des chemins-ponts mènent des portes à un îlot central
        const mx=(x0+x1)>>1,my=(y0+y1)>>1,
          centre=p.c.reduce((a,i)=>Math.hypot(i%ET.W-mx,((i/ET.W)|0)-my)<Math.hypot(a%ET.W-mx,((a/ET.W)|0)-my)?i:a),garde=new Map();
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=mBase.idx(centre%ET.W+dx,((centre/ET.W)|0)+dy);if(de.has(j))garde.set(j,mBase.FLOOR);}
        const prev=new Map([[centre,-1]]),q=[centre];   // parcours depuis le centre, voisins tirés au hasard : chemins un peu tordus
        for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;
          for(const [dx,dy] of [...D4].sort(()=>Math.random()-.5)){const j=mBase.idx(x+dx,y+dy);
          if(de.has(j)&&!prev.has(j)){prev.set(j,c);q.push(j);}}}
        for(const a of acces){garde.set(a,mBase.FLOOR);for(let c=prev.get(a);c>=0&&c!=null;c=prev.get(c))if(!garde.has(c))garde.set(c,mBase.BRIDGE);}
        for(const i of p.c)sol[i]=garde.has(i)?garde.get(i):mBase.CHASM;p.gouffre='entier';
      }else{let trou=new Set(dedans(de));if(trou.size>=24&&Math.random()<.5)trou=new Set(dedans(trou));
        if(trou.size>=4){for(const i of trou)sol[i]=mBase.CHASM;p.gouffre='partiel';
          // un pont le franchit : goulot
          if(Math.random()<.55){const hz=Math.random()<.5,mx=(x0+x1)>>1,my=(y0+y1)>>1;
            for(const i of trou)if(hz?((i/ET.W)|0)===my:i%ET.W===mx)sol[i]=mBase.BRIDGE;}}}
      if(!p.c.some(i=>sol[i]===mBase.CHASM)||!relie()){annule();p.gouffre=null;}
    }
    if(!p.gouffre&&(p.g==='rect'||p.g==='croix'||p.g==='ronde')&&x1-x0>=4&&y1-y0>=4&&Math.random()<S.st.pil){
      const pas=x1-x0>=8&&Math.random()<.6?3:2;let n=0;
      for(const i of dedans(de)){const x=i%ET.W,y=(i/ET.W)|0;
        if((x-x0)%pas===1&&(y-y0)%pas===1&&!acces.some(a=>Math.abs(a%ET.W-x)<=1&&Math.abs(((a/ET.W)|0)-y)<=1)){sol[i]=mBase.PILLAR;n++;}}
      if(n&&!relie())annule();else if(n)p.piliers=n;}
  }
}
// Portes d'entrée : peu nombreuses, éloignées les unes des autres, de préférence là où le dehors est déjà praticable.
function entrees(B,S,t,atteint,dE,proche){const {own,porte,pied,interdit}=B,cand=[];
  for(const p of S.pieces){if(p.g==='couloir'||p.mod)continue;for(const fi of p.c){if(B.sol[fi]!==mBase.FLOOR)continue;const fx=fi%ET.W,fy=(fi/ET.W)|0;
    for(const [dx,dy] of D4){const cx=fx+dx,cy=fy+dy,ox=cx+dx,oy=cy+dy;if(ox<2||oy<2||ox>=ET.W-2||oy>=ET.H-2)continue;const c=mBase.idx(cx,cy),o=mBase.idx(ox,oy);
      if(own[c]||porte[c]||interdit[c]||(B.fixe&&B.fixe[c])||interdit[o]||pied[o]||!atteint[o]||own[mBase.idx(cx+dy,cy+dx)]||own[mBase.idx(cx-dy,cy-dx)]||porte[mBase.idx(cx+dy,cy+dx)]||porte[mBase.idx(cx-dy,cy-dx)])continue;
      cand.push({c,o,x:cx,y:cy,libre:!mGeneration.blocks(t[o])&&!mFaune.isWater(t[o])});}}}
  if(!cand.length)return [];
  // proche (cavernes) : la porte regarde plutôt la caverne la plus proche
  // complexe enfoui : la porte est plutôt du côté le plus enfoncé dans le massif, le tunnel contourne
  if(dE){const r=new Map(cand.map(e=>[e,proche?Math.random()*3+dE[e.o]:Math.random()*6-dE[e.o]]));cand.sort((a,b)=>r.get(a)-r.get(b));}
  else cand.sort((a,b)=>(b.libre-a.libre)||Math.random()-.5);
  const n=dE?(proche?Math.max(1,Math.min(3,Math.round(ET.GEN.cvPortes||1))):1):ET.GEN.sEntrees>0?ET.GEN.sEntrees:1+(S.pieces.length>=7?1:0)+(S.pieces.length>=16?1:0),
    pris=[],ecart=Math.max(ET.GEN.sEntrees>0?4:8,Math.sqrt(S.emprise)*(ET.GEN.sEntrees>0?.35:.7));
  for(const e of cand){if(pris.length>=n)break;if(pris.some(q=>Math.hypot(q.x-e.x,q.y-e.y)<ecart))continue;pris.push(e);}
  for(const e of pris){porte[e.c]=1;pied[e.c]=1;}
  return pris;}
// Pose les structures sur la carte déjà générée (relief, vaisseau, site). Elles peuvent recouvrir la montagne et l'eau ;
// si une entrée donne sur de la roche, un couloir est percé jusqu'à elle (connect).
// Cavernes : nombre de bâtiments (curseur, ± 1 au tirage) et part de la surface bâtie qui revient à chacun
function cibles_cav(total){
  let k=Math.max(1,Math.min(6,Math.round(mReglages.autour('cvBati',.2))));k=Math.max(1,Math.min(k,Math.floor(total/50)));ET.CVT.bati=k;
  const w=Array.from({length:k},()=>.65+Math.random()*.7),sw=w.reduce((a,b)=>a+b,0);
  return w.map(v=>Math.max(45,Math.round(total*v/sw)));}
function batiments(){ET.BATI_DER=null;
  ET.G.batis=[];ET.G.mods=[];ET.G.cles={};ET.G.pb={};ET.G.art={};ET.G.artN=null;ET.G.tun={};const pct=mReglages.ENFOUI()?100:ET.GEN.structure||0,N=ET.W*ET.H;if(pct<=0)return;
  // complexe enfoui (recette à zones) : il ne tient que dans le massif, à plus de 5 cases de la lisière et du bord de carte (la place d'un
  // tunnel), et n'en prend pas la moitié (le reste est pour les tunnels)
  // cav : recette cavernes, bâtiments enchâssés entre les cavernes (21 novembre 2026)
  const enf=!!(ET.ZONE&&mReglages.ENFOUI()),cav=enf&&!!(mDRecettes.RECETTES[ET.GEN.recette]||{}).cavernes,dE=enf?mTunnels.distExt():null,mg=cav?2:ET.W>=72?5:ET.W>=48?4:3,
    mE=cav?3:mg;let zb=null,mN=0;
     // mg : marge à la lisière et au bord, plus mince sur les petites cartes
  // Où le complexe peut tenir : dans le massif, à plus de mg cases de la lisière et du bord de carte. Le massif peut être en
  // plusieurs morceaux (forme « deux côtés ») : on ne garde que le plus grand, sinon le cadre de pose enjamberait l'extérieur.
  if(enf&&!cav){const ok=new Uint8Array(N),vu=new Uint8Array(N);
    for(let i=0;i<N;i++){const x=i%ET.W,y=(i/ET.W)|0;if(dE[i]>mg&&x>=mg&&y>=mg&&x<=ET.W-mg-1&&y<=ET.H-mg-1)ok[i]=1;}
    for(let i=0;i<N;i++){if(!ok[i]||vu[i])continue;const q=[i];vu[i]=1;const b=[ET.W,ET.H,0,0];
      for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;
        b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);
        for(const [dx,dy] of D4){const a=x+dx,e=y+dy;if(a<0||e<0||a>=ET.W||e>=ET.H)continue;const j=mBase.idx(a,e);if(ok[j]&&!vu[j]){vu[j]=1;q.push(j);}}}
      if(q.length>mN){mN=q.length;zb=b;}}
    if(!zb)return;}
  // complexe enfoui : part du massif, réglée par le curseur (un tiers de plus sur les petites cartes)if(total<45)return;
  const total=cav?Math.max(50,Math.round(N*ET.CVT.surf/100)):enf?Math.max(50,Math.round(mN*Math.min(.8,mReglages.autour('zComplexe',.15)/100*(ET.W>=72?1:4/3)))):Math.round(N*pct/100);
  const t0=ET.G.t.slice();
  const nEssais=enf?12:6;   // complexe enfoui : plus d'essais, il n'est jamais posé en terrain ouvert (20 novembre 2026)
  for(let essai=0;essai<nEssais;essai++){
    const t=ET.G.t,B={own:new Int16Array(N),porte:new Uint8Array(N),pied:new Uint8Array(N),interdit:new Uint8Array(N),
      sol:new Uint8Array(N).fill(mBase.FLOOR),pieces:[],fixe:new Uint8Array(N),
      // modules à poser : au niveau 1 seulement, et pas dans la seconde moitié des essais (la carte doit pouvoir se faire sans eux)
      aPoser:enf&&!cav&&essai<nEssais/2?mdlTirage(mdlNivCarte()):[]};
    for(let i=0;i<N;i++){const x=i%ET.W,y=(i/ET.W)|0,v=t[i];
      // les gouffres naturels ne gênent plus : une pièce posée dessus les change en sol (19 novembre 2026)
      if(x<2||y<2||x>=ET.W-2||y>=ET.H-2)B.interdit[i]=1;
      // cavernes : un bâtiment ne sort pas des secteurs bâtis
      else if(enf&&(dE[i]<=mg||x<mE||y<mE||x>ET.W-mE-1||y>ET.H-mE-1||(cav&&ET.SECT[i]!==1)))B.interdit[i]=1;
      else if(v===mBase.SHIP||v===mBase.DECK)for(let dy=-3;dy<=3;dy++)for(let dx=-2;dx<=2;dx++)B.interdit[mBase.idx(Math.max(0,Math.min(ET.W-1,x+dx)),Math.max(0,Math.min(ET.H-1,y+dy)))]=1;}
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)B.interdit[mBase.idx(Math.max(0,Math.min(ET.W-1,ET.G.px+dx)),Math.max(0,Math.min(ET.H-1,ET.G.py+dy)))]=1;
    const deux=enf?false:ET.GEN.sNb===2?total>=90:ET.GEN.sNb===1?false:total>=260&&Math.random()<.5,part=deux?.2+Math.random()*.6:1,
      cibles=cav?cibles_cav(total):deux?[Math.round(total*part),total-Math.round(total*part)]:[total];
    const cles=STYLES[ET.GEN.sStyle]?[ET.GEN.sStyle]:Object.keys(STYLES).sort(()=>Math.random()-.5),lots=[],strs=[];
    // deux structures : la carte est coupée en deux zones, à proportion de leurs tailles, pour qu'elles tiennent toujours toutes les deux
    const zones=cav?cibles.map(()=>[3,3,ET.W-4,ET.H-4]):[enf?zb:[3,3,ET.W-4,ET.H-4]];
    // cav : entre deux bâtiments, trois cases de roche (interdit seulement pendant la pose)
    const ind0=B.interdit.slice(),sepa=new Uint8Array(N);
    if(deux){const vert=ET.W>=ET.H?Math.random()<.75:Math.random()<.25,inv=Math.random()<.5,pa=inv?1-part:part;
      if(vert){const c=Math.round(3+(ET.W-6)*Math.max(.22,Math.min(.78,pa)));zones[0]=[3,3,c-3,ET.H-4];zones[1]=[c+3,3,ET.W-4,ET.H-4];}
      else{const c=Math.round(3+(ET.H-6)*Math.max(.25,Math.min(.75,pa)));zones[0]=[3,3,ET.W-4,c-3];zones[1]=[3,c+3,ET.W-4,ET.H-4];}
      if(inv)zones.reverse();}
    const graines=[];   // cavernes : d'où part chaque bâtiment, dans un secteur bâti, loin des autres et là où il y a de la place
    for(let s=0;s<cibles.length;s++){if(cav)for(let i=0;i<N;i++)if(sepa[i])B.interdit[i]=1;
      const cible=cibles[s],aire=cible*1.7,asp=1+Math.random()*.9,[zx0,zy0,zx1,zy1]=zones[s],zw=zx1-zx0+1,zh=zy1-zy0+1;
      let lw=Math.min(zw,Math.round(Math.sqrt(aire*asp))),lh=Math.min(zh,Math.round(aire/lw));if(lw<10)lw=Math.min(zw,10);
        if(lh<8)lh=Math.min(zh,8);
      if(lw*lh<aire)lw=Math.min(zw,Math.ceil(aire/lh));   // zone étroite : on s'étale dans l'autre sens
      let best=null,bb=1e9;
      for(let k=0;k<60;k++){const x0=mBase.rnd(zx0,zx1-lw+1),y0=mBase.rnd(zy0,zy1-lh+1);
        let bad=0;for(let y=y0;y<y0+lh;y+=2)for(let x=x0;x<x0+lw;x+=2)if(B.interdit[mBase.idx(x,y)])bad++;if(bad<bb){bb=bad;
          best=[x0,y0,x0+lw-1,y0+lh-1];}}
      let dep=null,stS=STYLES[cles[s%cles.length]];
      // cavernes : le lot est toute la carte, le bâtiment s'étale dans les secteurs bâtis à partir de sa graine
      if(cav){best=[zx0,zy0,zx1,zy1];
        let g=null,gs=-1;
        for(let k=0;k<60;k++){const x=mBase.rnd(6,ET.W-7),y=mBase.rnd(5,ET.H-6);if(B.interdit[mBase.idx(x,y)])continue;let lib=0;
          for(let dy=-4;dy<=4;dy+=2)for(let dx=-6;dx<=6;dx+=2)if(!B.interdit[mBase.idx(Math.max(0,Math.min(ET.W-1,x+dx)),Math.max(0,Math.min(ET.H-1,y+dy)))])lib++;
          let d=30;for(const q of graines)d=Math.min(d,Math.hypot(q[0]-x,q[1]-y));const sc=lib/35*(4+d)+Math.random()*2;if(sc>gs){gs=sc;g=[x,y];}}
        if(!g)continue;graines.push(g);dep=[Math.max(3,g[0]-6),Math.max(3,g[1]-4),g[0],g[1]];
        // « Pièces par bâtiment » : un nombre visé ; les pièces sont agrandies ou rétrécies pour tenir la surface
        const np=Math.round(ET.GEN.cvPieces||0);stS=Object.assign({},stS,{libre:1});
        if(np>=2){const a0=((stS.rw[0]+stS.rw[1])/2+1.6)*((stS.rh[0]+stS.rh[1])/2+1.6),k=Math.max(.55,Math.min(2,Math.sqrt(cible/np/a0/1.3)));
          stS.np=np;stS.rw=[Math.max(3,Math.round(stS.rw[0]*k)),Math.max(4,Math.round(stS.rw[1]*k))];
            stS.rh=[Math.max(3,Math.round(stS.rh[0]*k)),Math.max(4,Math.round(stS.rh[1]*k))];}}
      if(!best)continue;lots.push(best);
      const S=accretion(B,best,cible,stS,dep);if(!S||S.pieces.length<2)continue;
      boucles(B,S);amenager(B,S);S.cle=cles[s%cles.length];strs.push(S);
      if(cav)for(const p of S.pieces)for(const i of p.c){const x=i%ET.W,y=(i/ET.W)|0;
        for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)sepa[mBase.idx(Math.max(0,Math.min(ET.W-1,x+dx)),Math.max(0,Math.min(ET.H-1,y+dy)))]=1;}}
    if(cav)B.interdit.set(ind0);
    // cavernes : au moins deux bâtiments quand on en demande deux ou plus (rien n'a encore été modifié sur la carte)
    if(cav&&strs.length<Math.min(cibles.length,2)&&essai<nEssais-3)continue;
    if(strs.length){
      const garde=new Set();for(const S of strs)for(const p of S.pieces)for(const i of p.c)garde.add(i);
      for(let i=0;i<N;i++){if(B.own[i]&&garde.has(i))t[i]=mBase.FLOOR;}
      for(let i=0;i<N;i++){if(t[i]>=mBase.WALL||(B.own[i]&&garde.has(i)))continue;const x=i%ET.W,y=(i/ET.W)|0;
        // mur d'un module, tel que dessiné ; une entrée qui a servi est une porte (ou une ouverture, si c'était une brèche), les autres sont murées
        if(B.fixe[i]){t[i]=B.porte[i]?B.sol[i]:B.fixe[i]===2?mBase.VITRE:mBase.WALL;continue;}
        // porte, ou simple ouverture
        if(B.porte[i]&&D4.some(([dx,dy])=>garde.has(mBase.idx(x+dx,y+dy)))){t[i]=Math.random()*100<(ET.GEN.sOuvert||0)?mBase.FLOOR:mBase.DOOR;continue;}
        let m=false;for(let dy=-1;dy<=1&&!m;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy;
          if(a>=0&&b>=0&&a<ET.W&&b<ET.H&&garde.has(mBase.idx(a,b))){m=true;break;}}
        if(m)t[i]=mBase.WALL;}
      mGeneration.tidyChasms(t);   // ce qui reste d'un gouffre naturel entamé : pas de petit trou, pas de pont qui ne franchit plus rien
      for(let i=0;i<N;i++){if(B.own[i]&&garde.has(i))t[i]=B.sol[i];}   // puis les gouffres, ponts et piliers des pièces
      const atteint=boucher(t,garde);let ok=true;
      for(const S of strs){S.entrees=entrees(B,S,t,atteint,enf?dE:null,cav);if(!S.entrees.length)ok=false;
        for(const e of S.entrees){t[e.c]=mBase.DOOR;if(mGeneration.blocks(t[e.o]))t[e.o]=mBase.GROUND;}}   // la porte, et l'amorce du couloir d'entrée
      // cavernes : un petit boyau de chaque porte à la caverne la plus proche
      if(ok&&cav&&!ACC.reliePortes(t,B,strs)&&essai<nEssais-1)ok=false;
      // le réseau de tunnels d'abord ; s'il n'a pas trouvé de passage, on recommence (au dernier essai, connect perce tout droit)
      else if(ok&&enf&&!cav&&!ACC.tunnels(t,B,strs,dE)&&essai<nEssais-1)ok=false;
      if(ok)mGeneration.connect(t);
      if(ok&&mGeneration.connectedAll(t)){
        ET.G.batis=strs.map(S=>({style:S.st.n,pieces:S.pieces.filter(p=>p.g!=='couloir').length,cases:S.emprise,entrees:S.entrees.map(e=>[e.x,e.y])}));
        ET.G.pb={};for(const i of garde)if(t[i]===mBase.BRIDGE)ET.G.pb[i]=1;   // les ponts des pièces, pour le rendu
        // pont d'un module : « bâti » seulement si son gouffre touche du bâti du module (sol bâti, porte, pilier, mur, vitre) ;
        // sinon c'est un pont d'extérieur, dessiné comme tous les autres : du sol, bordé par le rebord du gouffre
        for(const S of strs)for(const p of S.pieces){if(!p.mod)continue;const dedans=new Set(p.c),vu=new Set();
          for(const i0 of p.c){if(vu.has(i0)||(t[i0]!==mBase.BRIDGE&&t[i0]!==mBase.CHASM))continue;const zone=[i0];let batiVu=false;vu.add(i0);
            for(let h=0;h<zone.length;h++){const c=zone[h],cx=c%ET.W,cy=(c/ET.W)|0;
              for(const [dx,dy] of D4){const j=mBase.idx(cx+dx,cy+dy),v=t[j];
                if(dedans.has(j)&&(v===mBase.BRIDGE||v===mBase.CHASM)){if(!vu.has(j)){vu.add(j);zone.push(j);}}
                else if(B.fixe[j]||(dedans.has(j)&&(v===mBase.FLOOR||v===mBase.DOOR||v===mBase.PILLAR||v===mBase.LOCK)))batiVu=true;}}
            if(!batiVu)for(const c of zone)delete ET.G.pb[c];}}
        siteAuFond(B,strs);petites(B,strs);const sec=secrets(B,strs);verrous(B,strs,sec);mArtefacts.artefacts(B,strs);mdlMachines(strs);
          ET.BATI_DER={B,strs};return;}
    }
    for(let i=0;i<N;i++)ET.G.t[i]=t0[i];
  }
}
/* Emplacements des modules posés. G.mods garde, pour chaque module, son nom et ses emplacements [case, genre].
   Machine : une machine de décor (comme celles des artefacts), posée tout de suite. Butin et ennemis : en fin de génération
   (mdlRemplit, appelé par niveau() après le butin et la faune ordinaires). Un emplacement déjà pris est laissé tel quel. */
function mdlMachines(strs){const t=ET.G.t,site=ET.G.sites&&ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1;
  // salle : les cases de la pièce où le module est posé. Les ennemis qu'il place n'en sortent pas (26 novembre 2026).
  for(const S of strs)for(const p of S.pieces){if(!p.mod)continue;ET.G.mods.push({nom:p.mod.nom,marq:p.mod.marq,salle:p.c.slice()});
    for(const [i,k] of p.mod.marq)if(k==='m'&&i!==site&&!mGeneration.blocks(t[i])&&t[i]!==mBase.DOOR&&ET.G.art[i]==null&&!ET.G.cles[i]){t[i]=mBase.MACHINE;
      ET.G.art[i]=mBase.rnd(0,9);}}}
function mdlRemplit(){if(!ET.G.mods||!ET.G.mods.length)return;const t=ET.G.t,site=ET.G.sites&&ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1;
  const NV=mGroupes.nivDe(ET.NIV_GEN),esp=[];
  for(const g of ET.GROUPES.liste)if(g.on&&NV.gr.includes(g.n))for(const m of g.m){const s=mDEspeces.BEASTS.findIndex(b=>b.key===m.k);
    if(s>=0&&m.max>0)esp.push(s);}
  for(const M of ET.G.mods)for(const [i,k] of M.marq){const x=i%ET.W,y=(i/ET.W)|0;if(i===site||mGeneration.blocks(t[i])||(x===ET.G.px&&y===ET.G.py))continue;
    if(k==='b'&&!(ET.G.items[i]&&ET.G.items[i].length)&&!(ET.G.cles&&ET.G.cles[i]))(ET.G.items[i]=ET.G.items[i]||[]).push(Math.random()<.6?mObjets.consoTire():'matiere');
    else if(k==='e'&&esp.length&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)){const b=mFaune.newBeast(esp[mBase.rnd(0,esp.length-1)],x,y,-1,-1);
      /* Il garde sa salle et n'en sort pas (26 novembre 2026, demande de l'utilisateur) : b.salle est l'indice de
         son module dans G.mods, dont le champ salle liste les cases de la pièce. Le contrôle est dans beastFits
         (08-faune), donc toutes les façons de bouger le respectent : chasse, fouille, errance, bande. */
      if(M.salle&&M.salle.length)b.salle=ET.G.mods.indexOf(M);
      if(mFaune.beastFits(b,x,y))ET.G.beasts.push(b);}}}
// Tout ce qu'un couloir percé depuis le départ ne pourra jamais atteindre (terrain enfermé entre des murs) devient du mur plein.
// Renvoie les cases atteignables par le dehors : une porte d'entrée doit donner sur l'une d'elles.
function boucher(t,garde){const N=ET.W*ET.H,vu=new Uint8Array(N),q=[mBase.idx(ET.G.px,ET.G.py)];vu[q[0]]=1;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of D4){const a=x+dx,b=y+dy;
    if(a<1||b<1||a>=ET.W-1||b>=ET.H-1)continue;const j=mBase.idx(a,b),v=t[j];
    if(vu[j]||v===mBase.WALL||v===mBase.PILLAR||v===mBase.DOOR||garde.has(j)||(v===mBase.SHIP))continue;vu[j]=1;q.push(j);}}
  for(let i=0;i<N;i++){const x=i%ET.W,y=(i/ET.W)|0;
    if(x<1||y<1||x>=ET.W-1||y>=ET.H-1||vu[i]||garde.has(i)||t[i]>=mBase.WALL||t[i]===mBase.SHIP||t[i]===mBase.DECK)continue;t[i]=mBase.WALL;}
  return vu;}
// Le site de forage va dans la pièce la plus profonde de la plus grande structure : la traverser est l'objectif.
function siteAuFond(B,strs){const S=strs.reduce((a,b)=>b.emprise>a.emprise?b:a),t=ET.G.t,d=new Map(),q=[];
  for(const e of S.entrees){d.set(e.c,0);q.push(e.c);}
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of D4){const j=mBase.idx(x+dx,y+dy);
    if(d.has(j)||!(t[j]===mBase.FLOOR||t[j]===mBase.DOOR||t[j]===mBase.BRIDGE)||(!B.own[j]&&!B.porte[j]))continue;d.set(j,d.get(c)+1);q.push(j);}}
  let best=-1,bd=-1;
  for(const p of S.pieces){if(p.g==='couloir'||p.mod)continue;
    const ok=p.c.filter(i=>t[i]===mBase.FLOOR&&d.has(i)&&!D4.some(([dx,dy])=>t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]===mBase.DOOR));if(!ok.length)continue;
    const far=Math.min(...ok.map(i=>d.get(i)));if(far<=bd)continue;bd=far;
    const mx=ok.reduce((a,i)=>a+i%ET.W,0)/ok.length,my=ok.reduce((a,i)=>a+((i/ET.W)|0),0)/ok.length;
    best=ok.reduce((a,i)=>Math.hypot(i%ET.W-mx,((i/ET.W)|0)-my)<Math.hypot(a%ET.W-mx,((a/ET.W)|0)-my)?i:a);}
  if(best>=0&&ET.G.sites[0]){ET.G.sites[0].x=best%ET.W;ET.G.sites[0].y=(best/ET.W)|0;ET.G.siteProf=bd;}}
// Portes verrouillées et clés (19 novembre 2026). Une porte ne peut être verrouillée que si elle est le seul passage vers ce
// qu'il y a derrière ; on préfère celle qui enferme le site de forage. Les clés sont posées là où l'on arrive sans rien ouvrir :
// on peut donc toujours toutes les ramasser avant la première serrure, aucune impasse possible.
// Une clé se pose entre CLE_LOIN et CLE_MAX pas de marche de la porte verrouillée la plus proche : assez loin pour la chercher,
// pas à l'autre bout de la carte.
const CLE_LOIN=18,CLE_MAX=45;
function verrous(B,strs,sec){const n=ET.GEN.sVerrous||0,t=ET.G.t,N=ET.W*ET.H;if(n<=0)return;
  const dehors=()=>{const vu=new Uint8Array(N),q=[mBase.idx(ET.G.px,ET.G.py)];vu[q[0]]=1;
    for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of D4){const j=mBase.idx(x+dx,y+dy);
      if(!vu[j]&&!mGeneration.blocks(t[j])){vu[j]=1;q.push(j);}}}return vu;};
  const site=ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1,ent=new Set();for(const S of strs)for(const e of S.entrees)ent.add(e.c);
  let poses=0;
  for(let v=0;v<n;v++){const portes=[];for(let i=0;i<N;i++)if(t[i]===mBase.DOOR&&B.porte[i]&&!ent.has(i))portes.push(i);
    let best=null;const avant=dehors();
    for(const p of portes){t[p]=mBase.LOCK;const vu=dehors();t[p]=mBase.DOOR;let derriere=0,aSite=false;
      for(let i=0;i<N;i++)if(avant[i]&&!vu[i]&&i!==p){derriere++;if(i===site)aSite=true;}
      if(derriere<6)continue;const note=(aSite?1e6:0)-derriere+Math.random()*4;   // le site d'abord, puis la plus petite réserve
      if(!best||note>best.note)best={p,note};}
    if(!best)break;t[best.p]=mBase.LOCK;poses++;}
  if(!poses)return;
  // les clés : sur un sol bâti atteignable toutes serrures fermées, ASSEZ LOIN DES PORTES VERROUILLÉES (24 novembre 2026) : entre
  // CLE_LOIN et CLE_MAX pas de marche de la serrure la plus proche ; à défaut plus loin encore, à défaut les plus éloignés que la carte offre.
  // À défaut de sol bâti, n'importe où dehors, à la même règle.
  const vu=dehors(),d=new Int32Array(N).fill(-1),q=[];
  for(let i=0;i<N;i++)if(t[i]===mBase.LOCK)for(const [dx,dy] of D4){const j=mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy);if(vu[j]&&d[j]<0){d[j]=1;q.push(j);}}
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of D4){const j=mBase.idx(x+dx,y+dy);
    if(d[j]<0&&!mGeneration.blocks(t[j])){d[j]=d[c]+1;q.push(j);}}}
  const loin=l=>{l.sort((a,b)=>d[b]-d[a]);const ok=l.filter(i=>d[i]>=CLE_LOIN),bande=ok.filter(i=>d[i]<=CLE_MAX);
    return bande.length>=poses?bande:ok.length>=poses?ok:l.slice(0,Math.max(poses,Math.ceil(l.length/4)));};
  let lieux=[];
  for(let i=0;i<N;i++)if(vu[i]&&d[i]>0&&t[i]===mBase.FLOOR&&B.own[i]&&i!==site&&
    !D4.some(([dx,dy])=>{const w=t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)];return w===mBase.DOOR||w===mBase.LOCK;}))lieux.push(i);
  lieux=loin(lieux);
  if(lieux.length<poses||d[lieux[0]]<CLE_LOIN){const l2=[];for(let i=0;i<N;i++)if(vu[i]&&d[i]>0&&(t[i]===mBase.GROUND||t[i]===mBase.FLAT))l2.push(i);
    const f=loin(l2);if(lieux.length<poses||(f.length>=poses&&d[f[0]]>=CLE_LOIN))lieux=f;}
  const dCle=[];
  for(let k=0;k<poses&&lieux.length;k++){const i=lieux.splice(mBase.rnd(0,lieux.length-1),1)[0];ET.G.cles[i]=1;dCle.push(d[i]);}
  ET.G.cleDist=dCle;   // pour les mesures : distance de marche de chaque clé à la serrure la plus proche
  // jamais plus de clés que de serrures (19 novembre 2026) : les pièces secrètes ne reçoivent plus de clé en surplus
  ET.G.verrous=poses;}
// Une petite pièce (moins de 8 cases) fermée par des portes en perd une : le passage reste ouvert (19 novembre 2026).
function petites(B,strs){const t=ET.G.t,ent=new Set();for(const S of strs)for(const e of S.entrees)ent.add(e.c);
  for(const S of strs)for(const p of S.pieces){if(p.c.length>=8||p.mod)continue;const pas=new Set();
    for(const i of p.c)for(const [dx,dy] of D4){const j=mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy);if(B.porte[j]&&(t[j]===mBase.DOOR||t[j]===mBase.FLOOR))pas.add(j);}
    const l=[...pas];if(!l.length||l.some(j=>t[j]===mBase.FLOOR))continue;const libres=l.filter(j=>!ent.has(j));
      if(libres.length)t[libres[mBase.rnd(0,libres.length-1)]]=mBase.FLOOR;}}
// Pièces secrètes (19 novembre 2026) : une pièce à un seul passage, dont la porte a l'air d'un mur. Au besoin on en creuse une
// dans un massif de mur plein. Renvoie, pour chacune, la liste de ses cases de sol (une clé peut y être posée).
function secrets(B,strs){const n=ET.GEN.sSecrets||0,t=ET.G.t,out=[];ET.G.secrets=0;if(n<=0)return out;
  const site=ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1,ent=new Set();for(const S of strs)for(const e of S.entrees)ent.add(e.c);
  const cand=[];
  for(const S of strs)for(const p of S.pieces){if(p.g==='couloir'||p.mod||p.c.includes(site))continue;const pas=new Set();
    for(const i of p.c)for(const [dx,dy] of D4){const j=mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy);if(B.porte[j]&&t[j]!==mBase.WALL)pas.add(j);}
    if(pas.size===1&&!ent.has([...pas][0]))cand.push([[...pas][0],p.c.filter(i=>t[i]===mBase.FLOOR)]);}
  cand.sort(()=>Math.random()-.5);
  for(const [porte,sol] of cand){if(out.length>=n)break;if(!sol.length)continue;t[porte]=mBase.SECRET;out.push(sol);}
  // pas assez de culs-de-sac : on creuse dans le mur plein, derrière le mur d'une pièce
  const plein=(x,y)=>x>2&&y>2&&x<ET.W-3&&y<ET.H-3&&t[mBase.idx(x,y)]===mBase.WALL&&!(B.fixe&&B.fixe[mBase.idx(x,y)]);
  for(let k=0;k<4000&&out.length<n;k++){const fx=mBase.rnd(3,ET.W-4),fy=mBase.rnd(3,ET.H-4),fi=mBase.idx(fx,fy);if(t[fi]!==mBase.FLOOR||!B.own[fi])continue;
    const [dx,dy]=D4[mBase.rnd(0,3)],cx=fx+dx,cy=fy+dy;if(!plein(cx,cy)||!plein(cx+dy,cy+dx)||!plein(cx-dy,cy-dx))continue;
    const w=mBase.rnd(3,5),h=mBase.rnd(3,4),dec=mBase.rnd(0,(dx?h:w)-1),x0=dx>0?cx+1:dx<0?cx-w:cx-dec,y0=dy>0?cy+1:dy<0?cy-h:cy-dec;let ok=true;
    for(let y=y0-1;y<=y0+h&&ok;y++)for(let x=x0-1;x<=x0+w;x++)if(!plein(x,y)){ok=false;break;}
    if(!ok)continue;const sol=[];for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){t[mBase.idx(x,y)]=mBase.FLOOR;sol.push(mBase.idx(x,y));}
    t[mBase.idx(cx,cy)]=mBase.SECRET;out.push(sol);}
  ET.G.secrets=out.length;return out;}
/* Chercher les portes dérobées (26 novembre 2026). La foreuse cherche à **chaque battement**, et plus attentivement
   quand elle ne fait qu'attendre : chaque porte dérobée à DET cases ou moins (3 de base, un objet peut le changer) a
   SECRET_P.bouge de chance d'être découverte à un battement ordinaire, SECRET_P.arret à un battement passé sur place
   (touche Attendre comme Repos, qui n'est qu'une suite d'attentes). La chance est la même partout dans le rayon.
   Avant, la foreuse ne cherchait qu'en attendant, à 25 % par battement, et sur un rayon de 5 : en marchant, elle
   pouvait longer une porte dérobée sans aucune chance de la voir. */
const SECRET_P={bouge:.15,arret:.35};
function chercheSecrets(arret){const r=ET.G.st.detec||3,p=arret?SECRET_P.arret:SECRET_P.bouge;let np=0,nq=0;
  const marque=(x,y,i)=>{ET.G.seen[i]=1;ACC.addFx({kind:'num',x,y,txt:'!',col:'#ffffff',dur:900});};
  for(let y=Math.max(0,ET.G.py-r);y<=Math.min(ET.H-1,ET.G.py+r);y++)for(let x=Math.max(0,ET.G.px-r);x<=Math.min(ET.W-1,ET.G.px+r);x++){
    const i=mBase.idx(x,y);if(Math.hypot(x-ET.G.px,y-ET.G.py)>r)continue;
    // une porte dérobée
    if(ET.G.t[i]===mBase.SECRET){if(Math.random()>=p)continue;ET.G.t[i]=mBase.DOOR;marque(x,y,i);np++;continue;}
    if(ET.G.t[i]!==mBase.WALL)continue;
    // une niche de salle piégée, encore cachée (3) : elle devient visible et fermée (1)
    if(ET.G.niche&&ET.G.niche[i]===3){if(Math.random()>=p)continue;ET.G.niche[i]=1;marque(x,y,i);nq++;continue;}
    }
  if(!np&&!nq)return;
  mSons.SFX.spot();
  if(np)mGeneration.sayMore(np>1?'Des portes dérobées apparaissent dans le mur !':'Une porte dérobée apparaît dans le mur !','good');
  if(nq)mGeneration.sayMore(nq>1?`${nq} niches repérées dans les murs.`:'Une niche repérée dans le mur.','warn');
  const quoi=np?'une porte dérobée':'un piège';
  if(typeof mSouris.stopRest==='function'&&ET.REST)mSouris.stopRest('Repos interrompu : '+quoi+'.');
  if(typeof mSouris.stopTravel==='function'&&ET.TRAV)mSouris.stopTravel('Trajet interrompu : '+quoi+'.');}
return {batiTuile,STYLES,D4,formePiece,MDL_SOL,mdlPrepare,mdlNivCarte,mdlTirage,accretion,distBati,boucles,GOUFFRES_INT,amenager,entrees,cibles_cav,mdlMachines,mdlRemplit,boucher,siteAuFond,CLE_LOIN,CLE_MAX,verrous,petites,secrets,SECRET_P,chercheSecrets};
});
