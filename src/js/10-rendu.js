NP.module('rendu',function(NP,ET,ACC){
const mDEspeces=NP.m.dEspeces;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.explode=explode;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.render=render;ACC.addFx=addFx;ACC.fxLoop=fxLoop;
Object.assign(NP.m.rendu,{sursis,impactGore,vueGel,vueReset,resize,drawVisCells,gore,smokeOn,smokeKick,smokeStep,tuileEtourdie,tuilePhase,traitLaser,rayonsBloqueur,drawBoom,lungeOff,put,chasmLip,ensureChasmOv,hexRgb3,viseeTuile,ensureSolOv,voile,sonarStart,sonarR,caseDecor,peintre,decorVue,fxInstantane,fxSurface,fxRapide,ouvrContour,curseurCase,fxCouche});
const mBase=NP.m.base,mGeneration=NP.m.generation,mFaune=NP.m.faune,mSons=NP.m.sons,mArtefacts=NP.m.artefacts,mReglages=NP.m.reglages,mPalette=NP.m.palette,mMachines=NP.m.machines,mBatiments=NP.m.batiments,mAstroport=NP.m.astroport,mSouris=NP.m.souris,mTir=NP.m.tir,mInterface=NP.m.interface,mInventaire=NP.m.inventaire,mVisionDeplacementForage=NP.m.visionDeplacementForage,mObjets=NP.m.objets,mTuilesEditables=NP.m.tuilesEditables,mTuiles=NP.m.tuiles,mHacks=NP.m.hacks;
/* ---------- Rendu ---------- */
const cv=mBase.$('view'),ctx=cv.getContext('2d'),fcv=mBase.$('fxv'),fctx=fcv.getContext('2d');ET.cols=20,ET.rows=15,ET.camX=0,ET.camY=0,ET.vw=0,ET.vh=0,ET.SELCAM=null;
/* Tablette (26 novembre 2026) : sur un écran tactile, la vue montre au plus VUE_MAX × VUE_MAX cases. 21 = la portée de vue de
   la foreuse (capteur 10) de part et d'autre : tout ce qu'elle voit tient à l'écran. Le canevas est dessiné à la résolution
   de l'ordinateur (un point = un pixel), puis agrandi par le navigateur d'un facteur entier (VZ × densité de l'écran) :
   l'image est exactement celle de l'ordinateur, en plus gros et nette, et il y a 9 fois moins de pixels à dessiner qu'à
   pleine résolution (mesuré : environ 4 ms par image au lieu de 12 à 16 ; docs/mesures.md). Sur ordinateur, rien ne
   change (VZ = 1). Le Téléobjectif (capteur 13) voit au-delà de 21 cases : à régler plus tard. */
const VUE_MAX=21;ET.VZ=1;
let vueTablette=()=>matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;
function resize(){const r=mBase.$('mapwrap').getBoundingClientRect(),lw=Math.max(1,Math.floor(r.width)),lh=Math.max(1,Math.floor(r.height));
  const dpr=devicePixelRatio||1;
  if(vueTablette()){
    // f : pixels d'écran par point de la vue, entier ; le plus petit qui ne montre pas plus de VUE_MAX cases
    const f=Math.max(1,Math.ceil(Math.max(lw,lh)*dpr/(VUE_MAX*mBase.S)));ET.VZ=f/dpr;
    ET.vw=Math.ceil(lw/ET.VZ);ET.vh=Math.ceil(lh/ET.VZ);cv.width=fcv.width=ET.vw;cv.height=fcv.height=ET.vh;
    for(const c of [cv,fcv]){c.style.width=ET.vw*ET.VZ+'px';c.style.height=ET.vh*ET.VZ+'px';}   // déborde d'un rien, rogné par .view
    ctx.setTransform(1,0,0,1,0,0);fctx.setTransform(1,0,0,1,0,0);}
  else{ET.VZ=1;ET.vw=lw;ET.vh=lh;for(const c of [cv,fcv])c.style.width=c.style.height='';
    cv.width=ET.vw*dpr;cv.height=ET.vh*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);fcv.width=ET.vw*dpr;fcv.height=ET.vh*dpr;
    fctx.setTransform(dpr,0,0,dpr,0,0);}
  ET.cols=Math.ceil(ET.vw/mBase.S);ET.rows=Math.ceil(ET.vh/mBase.S);ACC.render();}
const hash=(x,y)=>((x*73856093)^(y*19349663))>>>0;
ET.ox=0,ET.oy=0;
/* ---------- Effets de percussion ---------- */
ET.FX=[],ET.fxRaf=0,ET.SHOWVIS=false;
// Champ de vision (touche V) : contour pointillé blanc, en pixels de tuile opaques, sur le bord de la zone ; l'intérieur reste intact
function drawVisCells(cells,col){ctx.globalAlpha=1;ctx.fillStyle=col||'#ffffff';
  for(const i of cells){const x=i%ET.W,y=(i/ET.W)|0,px=(x-ET.camX)*mBase.S,py=(y-ET.camY)*mBase.S,edge=(dx,dy)=>!cells.has(mBase.idx(x+dx,y+dy));
    for(let k=0;k<16;k+=2){if(edge(0,-1))ctx.fillRect(px+k*2,py,2,2);if(edge(0,1))ctx.fillRect(px+k*2,py+mBase.S-2,2,2);
      if(edge(-1,0))ctx.fillRect(px,py+k*2,2,2);if(edge(1,0))ctx.fillRect(px+mBase.S-2,py+k*2,2,2);}}}
/* ---------- Foreuse endommagée : fumée sous 50 PV, fumée + flammèches sous 20 PV ----------
   Dessiné sur un calque transparent posé sur la vue (#fxv), animé en continu sans redessiner la carte.
   Particules en pixels de carte (case × S) : la fumée qui s'élève reste sur place quand la foreuse avance (traînée).
   Pixel art strict : grains opaques de 1 ou 2 pixels de tuile, sans fondu ni agrandissement ; chacun disparaît d'un coup. */
const SMOKE={p:[],raf:0,last:0,acc:0,accF:0};
/* Destruction d'un ennemi (19 novembre 2026 ; avant : une giclée de sang et une tache). Les ennemis sont des machines :
   - une gerbe d'étincelles (accent et monde) qui filent droit, très vite, avec une courte traîne, et s'éteignent en
     un quart de seconde ;
   - des débris de carcasse, monde et accent eux aussi, projetés en l'air : ils retombent, rebondissent une ou deux fois,
     puis restent au sol (G.splat, pixels de carte), sauf dans l'eau ou un gouffre. Au plus SPLAT_MAX débris gardés.
   Pixel art strict : grains opaques de 1 ou 2 pixels de tuile, calés sur la grille, qui disparaissent d'un coup. */
const SPLAT_MAX=1500;
// deux couleurs seulement : monde et accent
function gore(x,y){const cx=(x+.5)*mBase.S,cy=(y+.5)*mBase.S,deb=[ET.PAL['3']],ETINC_COLS=[ET.PAL['3']];
  for(let j=0,n=34+((Math.random()*14)|0);j<n;j++){const an=Math.random()*Math.PI*2,v=150+Math.random()*330;
    SMOKE.p.push({x:cx+Math.cos(an)*4,y:cy+Math.sin(an)*4,vx:Math.cos(an)*v,vy:Math.sin(an)*v-40,a:0,l:.1+Math.random()*.3,sz:2,c:ETINC_COLS[(Math.random()*ETINC_COLS.length)|0],spark:true});}
  for(let j=0,n=14+((Math.random()*8)|0);j<n;j++){const an=Math.random()*Math.PI*2,v=50+Math.random()*150,r0=2+Math.random()*5;
    SMOKE.p.push({x:cx+Math.cos(an)*r0,y:cy+Math.sin(an)*r0*.8,z:4+Math.random()*8,vx:Math.cos(an)*v,vy:Math.sin(an)*v*.8,vz:120+Math.random()*220,a:0,l:9,sz:Math.random()<.3?4:2,
      c:deb[(Math.random()*deb.length)|0],blood:true,reb:1+((Math.random()*2)|0)});}
  smokeKick();}
function smokeOn(){return ET.G&&!ET.G.over&&ET.G.st&&ET.G.st.vie<50&&mBase.$('introCv').hidden;}
function smokeKick(){if(!SMOKE.raf&&(smokeOn()||SMOKE.p.length)){SMOKE.last=performance.now();SMOKE.raf=mBase.raf20(smokeStep);}}
function smokeStep(now){const dt=Math.min(.05,(now-SMOKE.last)/1000);SMOKE.last=now;const on=smokeOn(),fire=on&&ET.G.st.vie<20;
  if(on){const cx=(ET.G.px+.5)*mBase.S,cy=(ET.G.py+.5)*mBase.S;
    SMOKE.acc+=dt*(fire?24:12);while(SMOKE.acc>=1){SMOKE.acc--;const g=85+((Math.random()*60)|0);
      SMOKE.p.push({x:cx+(Math.random()-.5)*mBase.S*.5,y:cy-mBase.S*.1+(Math.random()-.5)*mBase.S*.3,vx:(Math.random()-.5)*6,vy:-(18+Math.random()*18),
        a:0,l:.8+Math.random()*1.2,sz:Math.random()<.35?4:2,c:`rgb(${g+8},${g+14},${g+12})`,smoke:true});}
    if(fire){SMOKE.accF+=dt*14;while(SMOKE.accF>=1){SMOKE.accF--;
      SMOKE.p.push({x:cx+(Math.random()-.5)*mBase.S*.55,y:cy+(Math.random()-.3)*mBase.S*.4,vx:(Math.random()-.5)*8,vy:-(18+Math.random()*22),
        a:0,l:.2+Math.random()*.35,sz:2,c:['#ffe066','#ff9a1f','#ff9a1f','#e8432a'][(Math.random()*4)|0],smoke:false});}}}
  fctx.clearRect(0,0,ET.vw,ET.vh);let n=0,landed=false;
  for(const q of SMOKE.p){q.a+=dt;if(q.a>=q.l)continue;
    if(q.blood){const dr=Math.exp(-5*dt);q.vx*=dr;q.vy*=dr;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vz-=1100*dt;q.z+=q.vz*dt;
      if(q.z<=0&&q.reb>0&&q.vz<-80){q.z=0;q.vz=-q.vz*.42;q.vx*=.6;q.vy*=.6;q.reb--;}   // un débris rebondit avant de s'immobiliser
      if(q.z<=0){const mx=Math.floor(q.x/mBase.S),my=Math.floor(q.y/mBase.S),t=mx>=0&&my>=0&&mx<ET.W&&my<ET.H?ET.G.t[mBase.idx(mx,my)]:mBase.ROCK;
        if(t!==mBase.LIQ&&t!==mBase.DEEP&&t!==mBase.CHASM&&!mGeneration.blocks(t)){ET.G.splat=ET.G.splat||[];ET.G.splat.push([Math.round(q.x/2)*2,Math.round(q.y/2)*2,q.c,q.sz]);
          if(ET.G.splat.length>SPLAT_MAX)ET.G.splat.splice(0,ET.G.splat.length-SPLAT_MAX);landed=true;}continue;}
      SMOKE.p[n++]=q;fctx.fillStyle=q.c;fctx.fillRect(Math.round((q.x-ET.camX*mBase.S)/2)*2,Math.round((q.y-q.z-ET.camY*mBase.S)/2)*2,q.sz,q.sz);continue;}
    // étincelle : le grain et sa traîne, un cran derrière
    if(q.spark){const dr=Math.exp(-7*dt);q.vx*=dr;q.vy*=dr;q.x+=q.vx*dt;q.y+=q.vy*dt;SMOKE.p[n++]=q;fctx.fillStyle=q.c;
      fctx.fillRect(Math.round((q.x-ET.camX*mBase.S)/2)*2,Math.round((q.y-ET.camY*mBase.S)/2)*2,2,2);
        fctx.fillRect(Math.round((q.x-q.vx*.018-ET.camX*mBase.S)/2)*2,Math.round((q.y-q.vy*.018-ET.camY*mBase.S)/2)*2,2,2);continue;}
    q.x+=(q.vx+Math.sin(now/600+q.l*9)*4)*dt;q.y+=q.vy*dt;if(q.smoke)q.vy*=Math.exp(-.6*dt);
    SMOKE.p[n++]=q;   // pixel art strict : taille fixe, opaque, calé sur la grille des pixels de tuile (2 px), disparaît d'un coup
    fctx.fillStyle=q.c;fctx.fillRect(Math.round((q.x-ET.camX*mBase.S)/2)*2,Math.round((q.y-ET.camY*mBase.S)/2)*2,q.sz,q.sz);}
  SMOKE.p.length=n;fctx.globalAlpha=1;if(landed)ACC.render();
  SMOKE.raf=(on||n)?mBase.raf20(smokeStep):0;if(!SMOKE.raf)fctx.clearRect(0,0,ET.vw,ET.vh);}
/* Créature étourdie (batterie, court-circuit ; 22 novembre 2026) : toute sa silhouette devient un damier d'un pixel sur deux,
   couleur bio et couleur bâti en quinconce ; les deux couleurs s'échangent à chaque battement, pour qu'on voie qu'elle ne
   bouge plus. Les variantes sont gardées par tuile, couleurs et parité du battement. */
const ETOURDI_VAR=new WeakMap();
function tuileEtourdie(base){if(!base)return base;const ph=(ET.G.turn||0)&1,a=ET.PAL['2'],b=ET.PAL['3'],cle=a+b+ph;
  let m=ETOURDI_VAR.get(base);if(!m){m={};ETOURDI_VAR.set(base,m);}if(m[cle])return m[cle];
  const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.drawImage(base,0,0,16,16);
  try{const im=x.getImageData(0,0,16,16),p=im.data,rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];
    },A=rgb(a),B=rgb(b);
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const q=(j*16+i)*4;if(!p[q+3])continue;const k=(i+j+ph)&1?A:B;p[q]=k[0];p[q+1]=k[1];
      p[q+2]=k[2];p[q+3]=255;}
    x.putImageData(im,0,0);}catch(e){}
  return m[cle]=c;}
/* Dissolution d'une tuile au pixel (phaseur, 26 novembre 2026). Les 256 pixels s'effacent dans un ordre tiré une fois pour
   toutes, le même à chaque partie : aucun appel à Math.random, l'empreinte des cartes reste intacte. Pixel art strict — un
   pixel est là ou il n'y est pas, jamais à moitié transparent. reste va de 0 (rien) à 1 (la tuile entière).
   Les tuiles produites sont mises en cache par tuile d'origine et par seizième : dix-sept au plus par tuile. */
const PHASE_ORD=(()=>{const a=[...Array(256).keys()];let g=0x5eed;
  for(let i=255;i>0;i--){g=(g*1103515245+12345)&0x7fffffff;const j=g%(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;})();
const PHASE_VAR=new WeakMap();
function tuilePhase(base,reste){if(!base)return base;const n=Math.max(0,Math.min(16,Math.round(reste*16)));if(n>=16)return base;
  let m=PHASE_VAR.get(base);if(!m){m={};PHASE_VAR.set(base,m);}if(m[n])return m[n];
  const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');
  if(n>0){x.drawImage(base,0,0,16,16);for(let k=n*16;k<256;k++){const q=PHASE_ORD[k];x.clearRect(q&15,q>>4,1,1);}}
  return m[n]=c;}
/* Trait de laser au pixel de tuile (u = 1/16 de case) de (ax, ay) à (bx, by), en pixels de tuile : couleur col (danger par
   défaut), avec etinc étincelles blanches ou accent qui sautent le long du trait. */
function traitLaser(u,ax,ay,bx,by,graine,etinc,col){let x0=Math.round(ax),y0=Math.round(ay);const x1=Math.round(bx),y1=Math.round(by);
       const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,pts=[];let e=dx+dy;
       for(let n=0;n<600;n++){pts.push([x0,y0]);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}
       ctx.fillStyle=col||ET.PAL['4'];for(const [x,y] of pts)ctx.fillRect(x*u,y*u,u,u);
       if(!mBase.reduced&&etinc){const T=Math.floor(performance.now()/85),h=n=>{const v=Math.sin(n*12.9898+T*78.233+graine)*43758.5453;
         return v-Math.floor(v);};
         for(let k=0;k<etinc;k++){const [x,y]=pts[Math.floor(h(k)*pts.length)],ox=Math.round(h(k+10)*4-2),oy=Math.round(h(k+20)*4-2);
           ctx.fillStyle=h(k+30)<.5?'#fff':ET.PAL['1'];ctx.fillRect((x+ox)*u,(y+oy)*u,u,u);
             if(h(k+40)<.4)ctx.fillRect((x+ox+(h(k+50)<.5?1:-1))*u,(y+oy)*u,u,u);}}
  ctx.fillStyle=ET.PAL['1'];}
// Rayons du Bloqueur qui tient la foreuse : trois traits parallèles couleur bio, espacés d'un pixel (22 novembre 2026 ; d'abord un
// trait rouge). Décalés en travers du rayon : en hauteur s'il est plutôt horizontal, en largeur sinon. Dessinés avant les créatures
// et la foreuse, pour passer sous elles.
ET.RAYONS_VUS=false;   // un Bloqueur tient la foreuse à l'écran : ses rayons crépitent, le décor s'anime seul
function rayonsBloqueur(){const u=mBase.S/16,cx=o=>(o.x+.5-ET.camX)*16,cy=o=>(o.y+.5-ET.camY)*16;ET.RAYONS_VUS=false;
  for(const b of ET.G.beasts||[])if(b.tient&&!(b.stun>0)&&mFaune.beastVisible(b)){ET.RAYONS_VUS=true;const ax=cx(b),ay=cy(b),bx=cx({x:ET.G.px,y:ET.G.py}),
    by=cy({x:ET.G.px,y:ET.G.py}),hz=Math.abs(bx-ax)>=Math.abs(by-ay);
    for(const d of [-2,0,2]){const ox=hz?0:d,oy=hz?d:0;traitLaser(u,ax+ox,ay+oy,bx+ox,by+oy,b.x*7+b.y+d,d?0:2,ET.PAL['2']);}}}
/* ---------- Explosion de la foreuse (mort) ----------
   Comme la poussière d'atterrissage : des centaines d'éclats (couleurs de la foreuse) projetés en l'air, qui retombent,
   rebondissent au sol, ricochent sur les obstacles, tombent dans les gouffres et disparaissent d'un coup, chacun à son
   heure. Positions en cases de carte ; z = hauteur. Quand tout est retombé, done() est appelé. */
ET.BOOM=null;
function explode(done){
  const cols=[ET.PAL['1'],ET.PAL['1'],ET.PAL['2'],ET.PAL['2'],ET.PAL['2'],'#ffffff'],p=[],cx=ET.G.px+.5,cy=ET.G.py+.5;
  for(let j=0;j<520;j++){const an=Math.random()*Math.PI*2,v=1.5+Math.random()*11;
    p.push({x:cx+Math.cos(an)*.2,y:cy+Math.sin(an)*.2,z:.1+Math.random()*.3,vx:Math.cos(an)*v,vy:Math.sin(an)*v,vz:2+Math.random()*9,
      l:.6+Math.random()*1.6,a:0,sz:2+(Math.random()<.3?1:0)+(Math.random()<.06?2:0),c:cols[(Math.random()*cols.length)|0]});}
  ET.BOOM={p,last:performance.now(),t0:performance.now(),done};mSons.SFX.explode();ACC.addFx({kind:'shake',amp:10,dur:600});
  if(mBase.reduced){ET.BOOM=null;ACC.render();setTimeout(done,400);return;}
  // la zone hors de vue arrête les éclats
  const hard=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);if(a<0||b<0||a>=ET.W||b>=ET.H)return true;const i=mBase.idx(a,b),v=ET.G.t[i];
    return v===mBase.ROCK||v===mBase.MOUNT||v===mBase.HARD||v===mBase.SHIP||mBase.bati(v)||(ET.fog&&!ET.vis[i]);};
  const step=now=>{if(!ET.BOOM)return;const dt=Math.min(.05,(now-ET.BOOM.last)/1000);ET.BOOM.last=now;let n=0;
    for(const q of ET.BOOM.p){q.a+=dt;if(q.a>=q.l)continue;const air=q.z>0||q.vz>0,dr=Math.exp(-(air?1:7)*dt);q.vx*=dr;q.vy*=dr;
      const nx=q.x+q.vx*dt,ny=q.y+q.vy*dt;
      if(hard(nx,ny)){const hx=hard(nx,q.y),hy=hard(q.x,ny);if(hx)q.vx*=-.55;if(hy)q.vy*=-.55;if(!hx&&!hy){q.vx*=-.55;q.vy*=-.55;
        }}else{q.x=nx;q.y=ny;}
      // tombe dans le gouffre
      if(air){q.vz-=28*dt;q.z+=q.vz*dt;if(q.z<=0){q.z=0;if(ET.G.t[mBase.idx(Math.floor(q.x),Math.floor(q.y))]===mBase.CHASM)continue;
        if(q.vz<-1.2){q.vz=-q.vz*.45;q.vx*=.75;q.vy*=.75;}else q.vz=0;}}
      ET.BOOM.p[n++]=q;}
    ET.BOOM.p.length=n;ACC.render();
    if(n)mBase.raf20(step);else{const d=ET.BOOM.done;ET.BOOM=null;ACC.render();setTimeout(d,250);}};
  mBase.raf20(step);}
function drawBoom(){const fl=1-(performance.now()-ET.BOOM.t0)/180;
  // éclair de l'explosion
  if(fl>0){ctx.globalAlpha=fl*.8;ctx.fillStyle='#ffffff';ctx.beginPath();
    ctx.arc((ET.G.px+.5-ET.camX)*mBase.S,(ET.G.py+.5-ET.camY)*mBase.S,mBase.S*1.6,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;for(const q of ET.BOOM.p){ctx.fillStyle=q.c;
    ctx.fillRect(Math.round((q.x-ET.camX)*mBase.S/2)*2,Math.round((q.y-q.z-ET.camY)*mBase.S/2)*2,q.sz,q.sz);}}
/* Combat lisible (28 novembre 2026) : l'élan d'un coup, la secousse et les chiffres de dégâts s'animent à 60 images/s
   (FX_VIF) ; tout le reste garde le pas de FPS. Les coups étalés puis groupés du même jour ont été retirés (historique.md). */
const FX_VIF=new Set(['lunge','shake','num']);
/* Tir, fin (29 novembre 2026, refonte chantier 1) : un tir se voit résolu avant que quiconque ne bouge. La logique ne change pas
   (le tir est réglé, puis le temps passe d'un coup) ; seul l'affichage est mis en attente : vueGel photographie la place des
   créatures et la montre tant que le projectile vole (tir de la foreuse) ou que le trait luit (tir ennemi), puis les images
   suivantes. Les effets ajoutés pendant ce temps (coups, chiffres, autres tirs) sont décalés d'autant (ET.FX_DEC). */
ET.VUES=[];ET.FX_DEC=0;ET.nTirsVus=0;ET.VUE_GARDE=false;
function vueReset(){ET.VUES=[];ET.FX_DEC=0;}
function vueGel(dur){if(ET.MUET||!ET.G||!(dur>0))return;const now=performance.now();ET.VUES=ET.VUES.filter(v=>v.fin>now);
  const debut=ET.VUES.length?ET.VUES[ET.VUES.length-1].fin:now,pos=[];
  for(const l of [ET.G.beasts,ET.G.animals])for(const o of l||[])pos.push([o,o.x,o.y,o.dir]);
  ET.VUES.push({pos,fin:debut+dur});ET.FX_DEC=debut+dur-now;if(!ET.fxRaf)ET.fxRaf=fxSuite();}
/* Tir mortel (22 décembre 2026) : la cible reste à l'écran jusqu'à l'arrivée du projectile. La logique ne change pas (elle est
   détruite tout de suite) ; ET.IMPACT, posé par le tir, dit dans combien de ms le projectile arrive. */
ET.SURSIS=[];ET.IMPACT=0;
function sursis(o,liste,hp){if(ET.MUET||!(ET.IMPACT>0))return;ET.SURSIS.push({o,liste,hp,G:ET.G,fin:performance.now()+ET.IMPACT});}
function sursisEnCours(){if(ET.SURSIS.length){const now=performance.now();ET.SURSIS=ET.SURSIS.filter(s=>s.fin>now&&s.G===ET.G);}
  return ET.SURSIS;}
// les étincelles et les débris attendent eux aussi l'impact
function impactGore(x,y){if(!(ET.IMPACT>0))return gore(x,y);const G=ET.G;setTimeout(()=>{if(ET.G===G)gore(x,y);},ET.IMPACT);}
// l'image en attente à montrer maintenant (null : l'état réel)
function vueCourante(){if(!ET.VUES.length)return null;const now=performance.now();while(ET.VUES.length&&ET.VUES[0].fin<=now)ET.VUES.shift();
  return ET.VUES[0]||null;}
function addFx(f){if(ET.MUET)return;f.t0=performance.now()+(ET.FX_DEC||0);if(f.kind==='laser')ET.nTirsVus++;if(f.kind==='num')f.stack=ET.FX.filter(o=>o.kind==='num'&&o.x===f.x&&o.y===f.y&&fxP(o)<.5).length;
  ET.FX.push(f);if(!ET.fxRaf)ET.fxRaf=fxSuite();}
// grains d'un effet de consommable : position dans la case et instant d'apparition, tirés une fois pour toutes
// (perdue le 28 novembre 2026 avec la PR #58, rétablie : sans elle, éclats, réparobots et station levaient une erreur)
const fxGrains=n=>Array.from({length:n},()=>({x:mBase.rnd(0,13),y:mBase.rnd(3,14),d:Math.random()*.55}));
// prochaine image : à 60 images/s tant qu'un effet de combat bouge, sinon au pas de FPS
const fxSuite=()=>ET.FX.some(f=>FX_VIF.has(f.kind))?requestAnimationFrame(ACC.fxLoop):mBase.raf20(ACC.fxLoop);
function fxLoop(){const now=performance.now();ET.FX=ET.FX.filter(f=>now-f.t0<f.dur);if(mArtefacts.antAnime())mArtefacts.antVis();
  const nv=ET.VUES.length,ns=ET.SURSIS.length;vueCourante();sursisEnCours();
  if(fxSurface()&&nv===ET.VUES.length&&ns===ET.SURSIS.length)fxRapide();else ACC.render();
  ACC.fxLoop._img=now;ET.fxRaf=(ET.FX.length||ET.VUES.length||ET.SURSIS.length||mFaune.animVif())?fxSuite():0;}
const fxP=f=>Math.min(1,(performance.now()-f.t0)/f.dur);
function lungeOff(match){if(mBase.reduced)return [0,0];const f=ET.FX.find(match);if(!f)return [0,0];const k=Math.sin(Math.PI*fxP(f))*.4*mBase.S;
  return [f.dx*k,f.dy*k];}

function put(t,x,y,a){ctx.globalAlpha=a;ctx.drawImage(t,ET.ox+(x-ET.camX)*mBase.S,ET.oy+(y-ET.camY)*mBase.S,mBase.S,mBase.S);}
/* ---------- Gouffres lisibles (variante D′) ----------
   Lèvre irrégulière couleur sol (1 à 3 pixels, ondulation lente) sur chaque côté de gouffre qui touche le sol,
   (un pont d'extérieur compte comme du sol), et sous chaque pixel de bord tourné vers le nord (bord, flanc, éperon, dessous de pont) une paroi en dégradé plein :
   7 teintes sur 7 pixels, de la couleur monde atténuée jusqu'au noir. Calculé une fois par planète et par palette,
   dans une image de la taille de la carte (16 pixels par case), puis recopié case par case au rendu. */
ET.CHASM_OV=null,ET.CHASM_KEY='';
const hash3=(a,b,c)=>{let h=(a*73856093)^(b*19349663)^(c*83492791);h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;};
const lipD=(gx,gy,side,i)=>{const s=hash3(gx,gy,side);
  return 1+Math.min(2,Math.floor((Math.sin(i*.42+s*20)+Math.sin(i*.95+s*7)*.35+1.35)/2.7*3));};
const isCh=(x,y)=>x>=0&&y>=0&&x<ET.W&&y<ET.H&&ET.G.t[mBase.idx(x,y)]===mBase.CHASM;
// côté « sol » : ni gouffre, ni pont de bâtiment. Un pont d'extérieur compte comme du sol (24 novembre 2026) : le gouffre lui fait
// donc le même rebord irrégulier qu'au reste de la berge.
const solid=(x,y)=>{if(!(x>=0&&y>=0&&x<ET.W&&y<ET.H))return true;const i=mBase.idx(x,y),v=ET.G.t[i];return v!==mBase.CHASM&&(v!==mBase.BRIDGE||!(ET.G.pb&&ET.G.pb[i]));};
function chasmLip(cx,cy){const N=solid(cx,cy-1),Sd=solid(cx,cy+1),Wd=solid(cx-1,cy),E=solid(cx+1,cy),lip=new Uint8Array(256);
  const cor=(dx,dy,a,b)=>solid(cx+dx,cy+dy)&&isCh(cx+dx,cy)&&isCh(cx,cy+dy)&&a+b<3;
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    if((N&&j<lipD(cx,cy,0,i))||(Sd&&15-j<lipD(cx,cy,1,i))||(Wd&&i<lipD(cx,cy,2,j))||(E&&15-i<lipD(cx,cy,3,j))||
       cor(-1,-1,i,j)||cor(1,-1,15-i,j)||cor(-1,1,i,15-j)||cor(1,1,15-i,15-j))lip[j*16+i]=1;}
  return lip;}
function ensureChasmOv(){if(!ET.G)return;const key=(ET.G.seed||'')+'|'+ET.PAL['3']+'|'+ET.G.t.length;
  if(ET.CHASM_OV&&ET.CHASM_KEY===key&&ET.CHASM_OV._g===ET.G)return;
  const PW=ET.W*16,PH=ET.H*16,c=document.createElement('canvas');c.width=PW;c.height=PH;
    const x=c.getContext('2d'),img=x.createImageData(PW,PH),d=img.data,vd=new Uint8Array(PW*PH);
  const m=hexRgb3(ET.PAL['3']),vo=[2,6,5],GRc=vo.map((v,n)=>Math.round(v+(m[n]-v)*.08)),base=m.map(v=>v*.6),NT=7;
  const set=(i,c)=>{d[i*4]=c[0];d[i*4+1]=c[1];d[i*4+2]=c[2];d[i*4+3]=255;};
  for(let cy=0;cy<ET.H;cy++)for(let cx=0;cx<ET.W;cx++){if(!isCh(cx,cy))continue;const lip=chasmLip(cx,cy);
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const pi=(cy*16+j)*PW+cx*16+i;if(lip[j*16+i])set(pi,GRc);else vd[pi]=1;}}
  for(let X=0;X<PW;X++){let dd=99;for(let Y=0;Y<PH;Y++){const i=Y*PW+X;if(!vd[i]){dd=99;continue;}dd=(Y===0||!vd[i-PW])?0:dd+1;
    if(dd<NT){const f=(NT-dd)/(NT+1);set(i,base.map(v=>Math.round(v*f)));}}}
  x.putImageData(img,0,0);c._g=ET.G;ET.CHASM_OV=c;ET.CHASM_KEY=key;}
function hexRgb3(h){const n=parseInt(h.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255];}
// la tuile « Bord croisé » teinte en rouge, refaite si elle est retouchée au Tile editor
ET.VIS_T=null,ET.VIS_K='';
function viseeTuile(){const r=mReglages.rowsOf('nuage3'),k=r.join('');const k4=k+ET.PAL['4'];if(!ET.VIS_T||ET.VIS_K!==k4){ET.VIS_T=mReglages.curCanvas(r,ET.PAL['4']);
  ET.VIS_K=k4;}return ET.VIS_T;}
/* Texture du sol (16 novembre 2026, variante « plaques rugueuses » choisie sur la planche planches/sol-grain.js) :
   chaque case prend une nuance de la couleur monde très légèrement décalée (grandes plages douces, teinte ±4°, saturation ±13 %),
   et un grain de 0 à 11 pixels par case dont la DENSITÉ varie par zones : des coins presque lisses, d'autres nettement granuleux.
   Comme les gouffres, c'est calculé une fois par planète et par palette, dans une image de 16 pixels par case. */
ET.SOL_OV=null,ET.SOL_KEY='';
const solH=(a,b,k)=>{let n=((a*73856093)^(b*19349663)^(k*83492791))>>>0;n^=n<<13;n>>>=0;n^=n>>17;n^=n<<5;n>>>=0;return n/4294967296;};
const solN=(a,b,sc)=>{const X=a/sc,Y=b/sc,x0=Math.floor(X),y0=Math.floor(Y),tx=X-x0,ty=Y-y0,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),
  v=(i,j)=>solH(i,j,7);
  return (v(x0,y0)*(1-sx)+v(x0+1,y0)*sx)*(1-sy)+(v(x0,y0+1)*(1-sx)+v(x0+1,y0+1)*sx)*sy;};
/* Les six nombres du réglage. teinte, clarte, satu : amplitude totale des nuances d'une plage à l'autre (en degrés et en %).
   grainMax : nombre maximal de pixels de grain sur une case, dans les coins les plus rugueux.
   fond, grain : opacités sur 255 du voile et des pixels de grain (20 = les 8 % d'origine).
   echPlage, echGrain : taille des plages et des zones de rugosité, en cases (un écran en fait une trentaine de large).
   Valeurs renforcées le 16 novembre 2026 à la demande de l'utilisateur : grain plus marqué, plages plus contrastées et plus nombreuses. */
const SOL_REG={teinte:18,clarte:9,satu:58,grainMax:20,fond:20,grain:72,echPlage:10,echGrain:5};
function ensureSolOv(){if(!ET.G)return;const R=SOL_REG,key=(ET.G.seed||'')+'|'+ET.PAL['3']+'|'+ET.G.t.length+'|'+Object.values(R).join(',');
  if(ET.SOL_OV&&ET.SOL_KEY===key&&ET.SOL_OV._g===ET.G)return;
  const PW=ET.W*16,PH=ET.H*16,c=document.createElement('canvas');c.width=PW;c.height=PH;
    const x=c.getContext('2d'),img=x.createImageData(PW,PH),d=img.data;
  for(let cy=0;cy<ET.H;cy++)for(let cx=0;cx<ET.W;cx++){
    const [r,g,
      b]=hexRgb3(mPalette.teinter(ET.PAL['3'],(solN(cx,cy,R.echPlage)-.5)*R.teinte,(solN(cx+99,cy,R.echPlage*.85)-.5)*R.clarte,(solN(cx,cy+99,R.echPlage*1.15)-.5)*R.satu));
    for(let j=0;j<16;j++){let pi=((cy*16+j)*PW+cx*16)*4;for(let i=0;i<16;i++,pi+=4){d[pi]=r;d[pi+1]=g;d[pi+2]=b;d[pi+3]=R.fond;}}
    const n=Math.round(solN(cx,cy,R.echGrain)*R.grainMax);
    for(let k=0;k<n;k++){const gx=Math.floor(solH(cx,cy,5+k*3)*16),gy=Math.floor(solH(cx,cy,5+k*3+1)*16);
      d[((cy*16+gy)*PW+cx*16+gx)*4+3]=R.grain;}}
  x.putImageData(img,0,0);c._g=ET.G;ET.SOL_OV=c;ET.SOL_KEY=key;}
// le voile de couleur monde d'une case : l'image précalculée, ou la couleur unie tant qu'elle n'est pas prête
function voile(x,y,px,py,a,cx2,uni){const c=cx2||ctx;   // uni : couleur unie, sans la texture du sol (ponts des bâtiments)
  if(!uni&&ET.SOL_OV&&ET.SOL_OV._g===ET.G){c.globalAlpha=a;c.drawImage(ET.SOL_OV,x*16,y*16,16,16,px,py,mBase.S,mBase.S);return;}
  c.globalAlpha=.08*a;c.fillStyle=ET.PAL['3'];c.fillRect(px,py,mBase.S,mBase.S);}
/* Sonar (13 novembre 2026, revu le 15) : 10 à 30 tours (10 à 20 jusqu’au 22 novembre 2026) après l'arrivée sur un niveau, la foreuse émet une onde circulaire qui balaie toute
   la carte et détecte les gisements (éclats de métal et Matière). G.sonar : 1 = à émettre (au tour G.sonarAt), 2 = émis.
   Ce qui est détecté s'affiche sur la carte et la mini-carte, même là où la foreuse n'a rien vu, au fur et à mesure que l'onde l'atteint.
   L'onde se dessine aussi sur la mini-carte ; un « blip blip » l'accompagne pendant tout le balayage. */
const SONAR_V=38,SONAR_MIN=2600;                         // cases par seconde ; durée minimale du balayage, en ms
function sonarStart(){ET.G.sonar=2;ET.G.sonX=ET.G.px;ET.G.sonY=ET.G.py;
  const r=Math.hypot(Math.max(ET.G.px,ET.W-ET.G.px),Math.max(ET.G.py,ET.H-ET.G.py))+2,dur=mBase.reduced?1:Math.max(SONAR_MIN,r/SONAR_V*1000);
  ACC.addFx({kind:'sonar',x:ET.G.px,y:ET.G.py,r,dur});mSons.SFX.sonar(dur/1000);
  const l=Object.values(ET.G.ore||{}),m=l.filter(mGeneration.oreMat).length,n=l.length-m;
  mGeneration.sayMore(`Sonar : ${n} gisement${n>1?'s':''} de métal et ${m} de Matière {µ} détecté${l.length>1?'s':''}.`,'info');}
// f.ant : le cercle d'une antenne ne détecte pas les gisements
function sonarR(){if(!ET.G||ET.G.sonar===1)return -1;const f=ET.FX.find(f=>f.kind==='sonar'&&!f.ant);return f?fxP(f)*f.r:Infinity;}
const sonarVu=(i,sr)=>Math.hypot(i%ET.W-(ET.G.sonX??ET.G.px),((i/ET.W)|0)-(ET.G.sonY??ET.G.py))<=sr;
const FOND='#020605',FOG_K=.28;   // couleur de fond, et ce qui reste d'une case dans le brouillard (26 novembre 2026)
/* ---------- Décor de la vue en cache (26 novembre 2026) ----------
   Le décor (sol, roches, montagnes, murs, machines, eau, gouffres, brouillard) était redessiné case par case à chaque rendu,
   quatre à six tuiles par case : 60 % du temps de calcul. Il est maintenant gardé dans un canevas de la taille de la vue.
   À chaque rendu, chaque case **enregistre** d'abord ce qu'elle dessinerait (quelles tuiles, quelles couleurs, quelle
   opacité : caseDecor avec un « enregistreur ») ; elle n'est repeinte que si cette liste a changé. Toutes les dépendances
   (voisins, niches, machines, portes, gisements, battement de l'eau, brouillard, palette, tuiles retouchées) sont ainsi
   suivies sans les énumérer. Quand la caméra bouge, l'image est décalée d'autant et seules les cases nouvelles sont
   peintes. Les cases ne débordent jamais de leur carré : en repeindre une seule donne la même image qu'avant.
   Si une case ne tombe pas sur un nombre entier de pixels (zoom d'écran fractionnaire), on dessine comme avant, sans cache.
   Contrôles : empreinte-image.js et test-decor-cache.js (cache contre dessin direct, au pixel près). */
const DECOR={cv:document.createElement('canvas'),cv2:document.createElement('canvas'),sig:[],cam:null,k:0,ids:new WeakMap(),n:0};
const decorId=o=>{if(!o)return 'u';let v=DECOR.ids.get(o);if(v==null){v=++DECOR.n;DECOR.ids.set(o,v);}return v;};
// ET.DECOR_OFF (00-base) = true : dessin direct, sans cache (pour les contrôles)
// ce que dessine une case du décor, par trois gestes : une tuile entière, un morceau 16×16 d'une grande image, une couleur
function caseDecor(x,y,P){
  /* Brouillard (26 novembre 2026) : la case est dessinée **en entier, à pleine opacité**, puis assombrie d'un
     coup par un voile de la couleur du fond. Avant, on multipliait l'opacité de chaque couche par FOG_K : tout
     ce qui est posé sur autre chose — une niche dans un mur, une tourelle, une machine, un laser — devenait
     translucide et laissait voir le dessous. Une case d'une seule couche rend exactement pareil qu'avant
     (couleur × FOG_K sur le fond, des deux façons) ; une case à plusieurs couches ne transparaît plus. */
  // pont en cours de déploiement : la planche pas encore posée se dessine comme le gouffre (26 novembre 2026)
  const i=mBase.idx(x,y),v=ET.fog?ET.vis[i]:1;if(!v&&!ET.G.seen[i])return;const t=mMachines.PONT_AN.has(i)?mBase.CHASM:ET.G.t[i],h=hash(x,y),k=1;
  const pb=t===mBase.BRIDGE&&ET.G.pb&&ET.G.pb[i];   // pont d'un bâtiment : couleur unie et tuile du sol bâti (19 novembre 2026)
  // antenne d'extérieur (module d'extérieur, chantier Lab → Modules du 29 novembre 2026) : posée sur le sol naturel, pas sur le sol bâti
  const ae=t===mBase.ANTENNA&&!!(ET.G.antExt&&ET.G.antExt[i]),bt=t>=mBase.WALL&&!ae;
  // le voile de couleur monde (voir voile()) ; rien de bâti ne porte la texture du sol naturel
  if(t!==mBase.CHASM){if(!(pb||bt)&&ET.SOL_OV&&ET.SOL_OV._g===ET.G)P.sub(ET.SOL_OV,x*16,y*16,k);else P.rect(ET.PAL['3'],.08*k);}
  if(pb)P.img(ET.TL.solPont,.5*k);
  const ep=ET.G.epT&&ET.G.epT[i];   // case d'épave de l'Astroport (07h) ; sa trappe peut porter l'enregistreur (terminal)
  if(bt&&!(ep&&t===mBase.TERMINAL))mBatiments.batiTuile(t,x,y,(tl,a)=>P.img(tl,a*k));else
  if(!pb)P.img(ET.TL.ground0,.6*k);
  if(ae)P.img(ET.G.art&&(ET.G.art[i]===1||ET.G.art[i]===2)?ET.TL.antenneOn:ET.TL.antenne,k);   // sol uniforme : plus de variations près des sites (13 novembre 2026)
  if(t===mBase.ROCK)P.img(h%3===0?ET.TL.rock2:h%3===1?ET.TL.rock:ET.TL.rock3,.95*k);   // trois rochers, à parts égales (24 novembre 2026)
  // sous de la roche dure, la crête se pose sur un fond de roche dure
  // au bord haut de la carte, la case est traitée comme prolongée vers le haut : pas de crête sur la première rangée (24 novembre 2026)
  else if(t===mBase.MOUNT){const up=y>0?ET.G.t[mBase.idx(x,y-1)]:t;if(up===mBase.MOUNT)P.img(ET.TL.mtBody,.9*k);else{if(up===mBase.HARD)P.img(ET.TL.softTopBg,.9*k);
    P.img(ET.TL.mtTop,.9*k);}}
  else if(t===mBase.HARD){const up=y>0?ET.G.t[mBase.idx(x,y-1)]:t;   // comme la montagne : crête irrégulière en haut, posée sur de la roche tendre
    if(up!==mBase.HARD){if(up===mBase.MOUNT||up===mBase.ROCK)P.img(ET.TL.hardTopBg,.9*k);P.img(ET.TL.hardTop,.9*k);}else P.img(ET.TL.hardBody,.9*k);}
  else if((t===mBase.SHIP||t===mBase.DECK)&&!ep){const sk=ET.G.ship&&ET.TL['ship_'+(x-ET.G.ship.x)+'_'+(y-ET.G.ship.y)];if(sk)P.img(sk,k);
    else if(t===mBase.SHIP)P.img(ET.TL.coque,k);}   // coque posée par un module, hors épave
  if(t===mBase.MOUNT&&ET.G.ore&&ET.G.ore[i]&&!mGeneration.oreSol(ET.G.ore[i]))P.img(mGeneration.oreTile(ET.G.ore[i],false),k);
  else if(t===mBase.LIQ){P.rect(ET.PAL['e'],.24*k);P.img((ET.liqFrame+(h%2))%2?ET.TL.liq1:ET.TL.liq0,.9*k);}
  else if(t===mBase.DEEP){P.rect('#01060c',k);P.rect(ET.PAL['e'],.08*k);P.img((ET.liqFrame+(h%2))%2?ET.TL.deep1:ET.TL.deep0,.4*k);}
  else if(t===mBase.CHASM){P.rect('#000',1);if(ET.CHASM_OV)P.sub(ET.CHASM_OV,x*16,y*16,k);}
  else if(t===mBase.RUBBLE)P.img(ET.TL.rubble,.65*k);
  // herbes assombries de moitié le 15 novembre 2026 (elles ressortaient trop) : même teinte, luminosité divisée par deux
  else if(t===mBase.GRASS)P.img(ET.TL.grass0,.45*k);
  else if(t===mBase.FLAT)P.img(ET.TL.flat0,.38*k);
  if(ep){const c=mAstroport.epTuile(ep);if(c)P.img(c,k);if(t===mBase.TERMINAL)P.img(ET.TL.terminal,k);}
  // fosse d'atterrissage : marquages au sol, plus serrés sur le pourtour
  else if(ET.G.fosI&&ET.G.fosI[i]!=null&&(t===mBase.GROUND||t===mBase.RUBBLE)){const f=ET.G.fosI[i];
    P.img(mBase.DIRS.some(([dx,dy])=>ET.G.fosI[mBase.idx(x+dx,y+dy)]!==f)?ET.TL.fosseBord:ET.TL.fosseSol,k);}
  const dm=ET.G.dmg&&ET.G.dmg[i];if(dm&&(t===mBase.ROCK||t===mBase.MOUNT))P.img(ET.TL.crackH,.95*k);
  if(!v)P.rect(FOND,1-FOG_K);   // le voile du brouillard, une seule fois sur la case finie
}
// les trois gestes, appliqués à un contexte de dessin, pour la case dont le coin est en (px, py)
function peintre(c){const P={px:0,py:0,
  img:(tl,a)=>{c.globalAlpha=a;c.drawImage(tl,P.px,P.py,mBase.S,mBase.S);},
  sub:(im,sx,sy,a)=>{c.globalAlpha=a;c.drawImage(im,sx,sy,16,16,P.px,P.py,mBase.S,mBase.S);},
  rect:(col,a)=>{c.globalAlpha=a;c.fillStyle=col;c.fillRect(P.px,P.py,mBase.S,mBase.S);}};return P;}
// l'enregistreur : la liste de ce que la case dessinerait, en texte
const ENR={l:[],img:(tl,a)=>ENR.l.push(decorId(tl),a),sub:(im,sx,sy,a)=>ENR.l.push('s',decorId(im),sx,sy,a),
  rect:(col,a)=>ENR.l.push('r',col,a)};
function decorVue(){
  const x1=Math.min(ET.W,ET.camX+ET.cols+1),y1=Math.min(ET.H,ET.camY+ET.rows+1),k=ctx.getTransform().a,pas=mBase.S*k;
  // sans cache : le dessin d'avant, case par case, directement dans la vue
  if(ET.DECOR_OFF||Math.abs(pas-Math.round(pas))>1e-6){const P=peintre(ctx);
    for(let y=ET.camY;y<y1;y++)for(let x=ET.camX;x<x1;x++){P.px=(x-ET.camX)*mBase.S;P.py=(y-ET.camY)*mBase.S;caseDecor(x,y,P);}DECOR.cam=null;return;}
  const D=DECOR;let c=D.cv,g=c.getContext('2d');
  // vue, densité ou carte changées : tout repeindre
  if(c.width!==cv.width||c.height!==cv.height||D.k!==k||!D.cam||D.cam.G!==ET.G){c.width=cv.width;c.height=cv.height;D.k=k;
    g.setTransform(k,0,0,k,0,0);g.imageSmoothingEnabled=false;D.sig=new Array(ET.W*ET.H);D.cam=null;}
  // la caméra a bougé : décaler l'image, oublier les cases sorties de la vue
  if(D.cam&&(D.cam.x!==ET.camX||D.cam.y!==ET.camY)){const o=D.cam,dx=(o.x-ET.camX)*mBase.S,dy=(o.y-ET.camY)*mBase.S;
    // par un second canevas : recopier un canevas sur lui-même, décalé, ne donne pas une image sûre
    const c2=D.cv2,g2=c2.getContext('2d');if(c2.width!==c.width||c2.height!==c.height){c2.width=c.width;c2.height=c.height;}
    g2.setTransform(1,0,0,1,0,0);g2.globalAlpha=1;g2.globalCompositeOperation='source-over';g2.fillStyle=FOND;
    g2.fillRect(0,0,c2.width,c2.height);g2.drawImage(c,Math.round(dx*k),Math.round(dy*k));
    D.cv=c2;D.cv2=c;c=D.cv;g=g2;g.setTransform(k,0,0,k,0,0);g.imageSmoothingEnabled=false;
    for(let y=o.y;y<o.y1;y++)for(let x=o.x;x<o.x1;x++)if(x<ET.camX||x>=x1||y<ET.camY||y>=y1)D.sig[mBase.idx(x,y)]=undefined;
    // les cases entrées dans la vue, et celles que le bord bas ou droit coupait (leur partie cachée n'avait pas été peinte)
    const fx=o.x+Math.floor(ET.vw/mBase.S),fy=o.y+Math.floor(ET.vh/mBase.S);
    for(let y=ET.camY;y<y1;y++)for(let x=ET.camX;x<x1;x++)if(x<o.x||x>=o.x1||y<o.y||y>=o.y1||x>=fx||y>=fy)D.sig[mBase.idx(x,y)]=undefined;}
  D.cam={x:ET.camX,y:ET.camY,x1,y1,G:ET.G};
  const P=peintre(g);
  for(let y=ET.camY;y<y1;y++)for(let x=ET.camX;x<x1;x++){const i=mBase.idx(x,y);
    ENR.l.length=0;caseDecor(x,y,ENR);const sig=ENR.l.join(',')+'|'+FOND;
    if(D.sig[i]===sig)continue;D.sig[i]=sig;P.px=(x-ET.camX)*mBase.S;P.py=(y-ET.camY)*mBase.S;
    g.globalAlpha=1;g.fillStyle=FOND;g.fillRect(P.px,P.py,mBase.S,mBase.S);caseDecor(x,y,P);}
  g.globalAlpha=1;
  // la vue reçoit le décor tel quel, pixel pour pixel (la secousse décale seulement l'ensemble)
  const m=ctx.getTransform();ctx.save();ctx.setTransform(1,0,0,1,m.e,m.f);ctx.globalAlpha=1;ctx.drawImage(c,0,0);ctx.restore();}
function render(){if(ET.MUET)return;const s=sursisEnCours();if(!s.length)return renderGele();
  // cibles en sursis : remises dans leur liste le temps du dessin
  const mis=[];for(const e of s){const l=ET.G[e.liste]||(ET.G[e.liste]=[]);if(!l.includes(e.o)){l.push(e.o);mis.push([l,e.o]);}}
  const pv=s.filter(e=>e.hp!=null).map(e=>[e.o,e.o.hp]);for(const e of s)if(e.hp!=null)e.o.hp=e.hp;   // la jauge d'avant le coup
  try{return renderGele();}finally{for(const [o,h] of pv)o.hp=h;for(const [l,o] of mis){const i=l.indexOf(o);if(i>=0)l.splice(i,1);}}}
function renderGele(){const v=vueCourante();if(!v)return renderVrai();
  // image en attente : les créatures sont montrées à leur place photographiée, le temps du dessin
  const vrai=v.pos.map(([o])=>[o,o.x,o.y,o.dir]);for(const [o,x,y,d] of v.pos){o.x=x;o.y=y;o.dir=d;}
  try{return renderVrai();}finally{for(const [o,x,y,d] of vrai){o.x=x;o.y=y;o.dir=d;}}}
function renderVrai(){
  // planches de pont dont l'instant est venu : elles cessent d'être cachées
  if(mMachines.PONT_AN.size){const now=performance.now();for(const [i,q] of mMachines.PONT_AN)if(q<=now)mMachines.PONT_AN.delete(i);}
  if(!ET.fxRaf&&mFaune.animVif())ET.fxRaf=mBase.raf20(ACC.fxLoop);
  if(ET.G&&ET.G.sonar===1&&ET.G.turn>=(ET.G.sonarAt||0)&&ET.started&&!ET.INTRO&&!ET.BOOM&&!ET.G.over&&mBase.$('overlay').hidden&&mBase.$('introCv').hidden)sonarStart();
  if(!ET.G||!ET.TL.robot)return;ensureChasmOv();ensureSolOv();
  const vc=ET.vw/mBase.S,vr=ET.vh/mBase.S;
  // pendant le phasage (28 novembre 2026) la vue reste centrée sur la foreuse, point de départ ; elle ne défile que près du bord
  const fx0=ET.PHASE?ET.PHASE.cx:ET.freeCam?ET.camCX:ET.SELCAM?ET.SELCAM.cx:ET.G.px,fy0=ET.PHASE?ET.PHASE.cy:ET.freeCam?ET.camCY:ET.SELCAM?ET.SELCAM.cy:ET.G.py;
  ET.camX=Math.max(0,Math.min(ET.W-Math.floor(vc),fx0-Math.floor(vc/2)));ET.camY=Math.max(0,Math.min(ET.H-Math.floor(vr),fy0-Math.floor(vr/2)));
  ET.ox=0;ET.oy=0;
  ctx.globalAlpha=1;ctx.imageSmoothingEnabled=false;ctx.fillStyle=FOND;ctx.fillRect(0,0,ET.vw,ET.vh);
  const sh=mBase.reduced?null:ET.FX.find(f=>f.kind==='shake'&&fxP(f)>=0);ctx.save();
  /* Secousse (28 novembre 2026) : une oscillation amortie, une fois et demie aller-retour, dans une direction tirée une fois
     pour toutes ; avant, un saut au hasard à chaque image, qui faisait trembler la vue par à-coups. */
  if(sh){if(sh.ang==null)sh.ang=Math.random()*Math.PI*2;const p=fxP(sh),a=(1-p)*sh.amp*Math.sin(p*Math.PI*3);
    ctx.translate(Math.round(Math.cos(sh.ang)*a),Math.round(Math.sin(sh.ang)*a));}
  decorVue();
  if(ET.G.tracks)for(const k in ET.G.tracks){const tr=ET.G.tracks[k],age=ET.G.turn-tr.t;if(age>=mFaune.TRACK_LIFE){delete ET.G.tracks[k];continue;}
    const i=+k;if(tr.i==null||(ET.fog&&!ET.vis[i]))continue;put(ET.TL[`tk${tr.i}${tr.o}${Math.floor(Math.max(0,age)*5/mFaune.TRACK_LIFE)}`],i%ET.W,(i/ET.W)|0,.6);}   // cinq étapes d'effacement, étalées sur TRACK_LIFE tours
  if(ET.G.ore)for(const k in ET.G.ore){if(!mGeneration.oreSol(ET.G.ore[k]))continue;const i=+k;if(ET.fog&&!ET.G.seen[i])continue;
    put(mGeneration.oreTile(ET.G.ore[k],true),i%ET.W,(i/ET.W)|0,ET.fog&&!ET.vis[i]?.35:1);}
  // gisements détectés par le sonar, même hors de vue
  {const sr=sonarR();if(sr>0&&ET.G.ore&&ET.fog)for(const k in ET.G.ore){const i=+k;if(ET.G.seen[i]||!sonarVu(i,sr))continue;
    put(mGeneration.oreTile(ET.G.ore[k],mGeneration.oreSol(ET.G.ore[k])),i%ET.W,(i/ET.W)|0,1);}}
  /* Un objet au sol ne se voit jamais sous la foreuse ni sous une créature (24 novembre 2026) : sa tuile n'est pas dessinée.
     Sous une créature, un petit + blanc dit qu'il y a quelque chose ; sous la foreuse, rien. L'objet réapparaît dès que la case est libre. */
  const CACHE=new Set([mBase.idx(ET.G.px,ET.G.py)]),SOUS=new Set();
  for(const bt of ET.G.beasts||[])if(mFaune.beastVisible(bt)&&!mFaune.beastCache(bt))SOUS.add(mBase.idx(bt.x,bt.y));
  for(const an of ET.G.animals||[])if(!ET.fog||ET.vis[mBase.idx(an.x,an.y)])SOUS.add(mBase.idx(an.x,an.y));
  for(const i of SOUS)CACHE.add(i);
  if(ET.G.cles)for(const k in ET.G.cles){const i=+k;if(ET.fog&&!ET.G.seen[i]||CACHE.has(i))continue;put(ET.TL.cle,i%ET.W,(i/ET.W)|0,ET.fog&&!ET.vis[i]?.35:1);}   // clés au sol
  // vitrines : le socle sous le lot (22 novembre 2026)
  if(ET.G.vit)for(const k in ET.G.vit){const i=+k;if(ET.fog&&!ET.G.seen[i])continue;
    put(ET.G.vit[k]===2?ET.TL.vitrineOff:ET.TL.vitrine,i%ET.W,(i/ET.W)|0,ET.fog&&!ET.vis[i]?.35:1);}
  // un objet au sol : sa tuile (le dernier posé s'il y en a plusieurs)
  // objets posés au sol
  if(ET.G.items)for(const k in ET.G.items){const i=+k,l=ET.G.items[k];if(!l||!l.length||ET.fog&&!ET.G.seen[i]||CACHE.has(i))continue;
    put(mInventaire.itemTile(l[l.length-1]),i%ET.W,(i/ET.W)|0,ET.fog&&!ET.vis[i]?.35:1);}
  // débris au sol
  if(ET.G.splat)for(const [px,py,c,sz] of ET.G.splat){const dx=Math.floor(px/mBase.S),dy=Math.floor(py/mBase.S),i=mBase.idx(dx,dy);if(ET.fog&&!ET.G.seen[i])continue;
    if(ET.G.t[i]===mBase.DOOR&&!mVisionDeplacementForage.porteOuverte(dx,dy))continue;   // une porte fermée cache les débris tombés sur son seuil (25 novembre 2026)
    ctx.globalAlpha=ET.fog&&!ET.vis[i]?.3:1;ctx.fillStyle=c;ctx.fillRect(px-ET.camX*mBase.S,py-ET.camY*mBase.S,sz,sz);}
  ctx.globalAlpha=1;
  // (les taches de sang ne sont plus dessinées depuis le 19 novembre 2026 : les ennemis laissent des débris)
  for(const s of ET.G.sites){if(ET.fog&&!ET.G.seen[mBase.idx(s.x,s.y)])continue;put(ET.TL.siteUnknown,s.x,s.y,!ET.fog||ET.vis[mBase.idx(s.x,s.y)]?1:.35);}
  ouvrContour();   // périmètre des épaves où l'on travaille, sous les créatures (28 novembre 2026)
  // touche V : portée de discrétion de la foreuse — les cases d'où un ennemi peut vous remarquer, entourées d'un pointillé
  if(ET.SHOWVIS&&!ET.G.over){
    const r=ET.G.stealth||ET.STEALTH_BASE,cells=new Set();
    for(let y=Math.max(0,ET.G.py-r);y<=Math.min(ET.H-1,ET.G.py+r);y++)for(let x=Math.max(0,ET.G.px-r);x<=Math.min(ET.W-1,ET.G.px+r);x++){
      const i=mBase.idx(x,y);if(Math.hypot(x-ET.G.px,y-ET.G.py)>r)continue;if(ET.lastAct==='dig'||ET.lastAct==='tir'||mVisionDeplacementForage.los(ET.G.px,ET.G.py,x,y))cells.add(i);}
    drawVisCells(cells,'#ffffff');}
  mMachines.machDraw();
  mSouris.drawPath();
  rayonsBloqueur();   // sous les créatures et la foreuse
  // balises posées (23 novembre 2026) : la tuile de la balise, un point rouge qui clignote tant qu'elle hurle, sa barre de vie
  if(ET.G.balises)for(const q of ET.G.balises){const i=mBase.idx(q.x,q.y);if(ET.fog&&!ET.vis[i])continue;
    if(ET.FX.some(f=>f.kind==='jet'&&f.q===q.id&&fxP(f)<1))continue;
    /* encore en vol : elle n'est pas arrivée */const px=(q.x-ET.camX)*mBase.S,py=(q.y-ET.camY)*mBase.S;ctx.globalAlpha=1;
    if(ET.TL.o_balise)ctx.drawImage(ET.TL.o_balise,px,py,mBase.S,mBase.S);if(Math.floor(performance.now()/300)%2){const u=mBase.S/16;ctx.fillStyle=ET.PAL['4'];
      ctx.fillRect(px+7*u,py+u,2*u,2*u);}
    const pv=mObjets.ITEM_VAL.balise.pv;if(q.hp<pv){const w=mBase.S-6;ctx.fillStyle='#000';ctx.fillRect(px+3,py-4,w,3);ctx.fillStyle=ET.PAL['4'];
      ctx.fillRect(px+3,py-4,Math.round(w*Math.max(0,q.hp)/pv),3);}}
  // barre de vie au-dessus d'une créature blessée (puces comprises depuis le 16 novembre 2026 : elles en étaient privées)
  const barreVie=(px,py,hp,pv)=>{if(hp>=pv)return;const w=mBase.S-6;ctx.fillStyle='#000';ctx.fillRect(px+3,py-4,w,3);
    // rouge fixe, jamais la couleur danger de la palette (24 novembre 2026) : la barre se lit pareil avec toutes les palettes
    ctx.fillStyle=mTuilesEditables.ROUGE_FIXE;
    ctx.fillRect(px+3,py-4,Math.round(w*Math.max(0,hp)/pv),3);};
  // dans l'eau, terrestres et amphibies portent le même remous que la foreuse ; pas les aquatiques ni les volants (25 novembre 2026)
  const remous=(sp,x,y)=>{if(sp.aqua||sp.vol)return;const v=ET.G.t[mBase.idx(x,y)];if(v===mBase.LIQ)put(ET.TL.wade,x,y,.95);else if(v===mBase.DEEP)put(ET.TL.wadeDeep,x,y,.95);};
  if(ET.G.animals)for(const a of ET.G.animals)if(!ET.fog||ET.vis[mBase.idx(a.x,a.y)]){const [lx,ly]=lungeOff(f=>f.kind==='lunge'&&f.beast===a);
    const px=(a.x-ET.camX)*mBase.S+lx,py=(a.y-ET.camY)*mBase.S+ly;ctx.globalAlpha=1;{const t=ET.TL['an'+a.sp+(a.dir<0?'l':'r')];
      ctx.drawImage(a.stun>0?tuileEtourdie(t):t,px,py,mBase.S,mBase.S);}
    const sp=mDEspeces.SPECIES[a.sp];remous(sp,a.x,a.y);barreVie(px,py,a.hp??mGeneration.pvDe(sp),mGeneration.pvDe(sp));}
  if(ET.G.beasts)for(const b of ET.G.beasts){if(!mFaune.beastVisible(b)||mFaune.beastCache(b))continue;const [lx,ly]=lungeOff(f=>f.kind==='lunge'&&f.beast===b);
    // mine armée : elle clignote ; étourdie : damier bio / bâti
    const px=(b.x-ET.camX)*mBase.S+lx,py=(b.y-ET.camY)*mBase.S+ly,img0=b.fuse>0&&Math.floor(performance.now()/130)%2?ET.TL.mineA:ET.TL['bz'+b.sp+(b.dir<0?'l':'r')],
      img=b.stun>0?tuileEtourdie(img0):img0;
    ctx.globalAlpha=1;ctx.drawImage(img,px,py,mBase.S,mBase.S);
    const fl=ET.FX.find(f=>f.kind==='flash'&&f.beast===b);if(fl){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-fxP(fl);
      ctx.drawImage(img,px,py,mBase.S,mBase.S);ctx.drawImage(img,px,py,mBase.S,mBase.S);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
    remous(mDEspeces.BEASTS[b.sp],b.x,b.y);barreVie(px,py,b.hp,mGeneration.pvMax(b,mDEspeces.BEASTS[b.sp]));}
  // objet sous une créature : la créature le cache ; un petit + blanc de 3 × 3 pixels de tuile dans le coin bas droit de la case
  // (23 novembre 2026 ; avant : la tuile de l'objet en petit)
  {for(const i of SOUS){const l=ET.G.items&&ET.G.items[i];if(!(l&&l.length)&&!(ET.G.cles&&ET.G.cles[i]))continue;const q=mBase.S/16,px=(i%ET.W-ET.camX)*mBase.S+12*q,py=(((i/ET.W)|0)-ET.camY)*mBase.S+12*q;
      ctx.globalAlpha=1;ctx.fillStyle='#ffffff';ctx.fillRect(px+q,py,q,3*q);ctx.fillRect(px,py+q,3*q,q);}}
  // antenne : un ennemi hors de vue dans le disque d'une antenne allumée se montre par un point en couleur danger (22 novembre 2026)
  // hack TRAQUE (14g) : un ennemi en chasse tout près se montre de la même façon ; Sonar porté (14d) : tout ennemi à sa portée
  if(ET.G.beasts&&ET.fog)for(const b of ET.G.beasts){if(ET.vis[mBase.idx(b.x,b.y)]||!(mArtefacts.antDetecte(b)||(typeof mHacks.traqueVoit==='function'&&mHacks.traqueVoit(b))||mObjets.sonarVoit(b)))continue;const q=mBase.S/16;ctx.globalAlpha=1;
    ctx.fillStyle=ET.PAL['4'];ctx.fillRect((b.x-ET.camX)*mBase.S+6*q,(b.y-ET.camY)*mBase.S+6*q,4*q,4*q);}
  // nuage d'un fumigène : les tuiles de nuage par-dessus le terrain et les créatures, sous la foreuse ; elles pâlissent en se dissipant
  // la fumée se voit même là où elle coupe la vue : sinon on ne verrait que les neuf cases autour de la foreuse
  if(ET.G.fum)for(const k in ET.G.fum){const i=+k;if(ET.fog&&!ET.vis[i]&&!ET.G.seen[i])continue;const c=ET.G.fum[k],t=ET.TL['nuage'+c.k];
    /* Fumée opaque (28 novembre 2026) : jamais d'alpha. On garde l'ancien dessin — des tuiles de nuage, plein au cœur, hachures
       de tailles, d'inclinaisons et de densités variées sur les bords — mais chaque pixel est opaque ou absent. En se dissipant
       (ou hors de vue) le nuage passe à des hachures de plus en plus claires : plein, puis rayures, puis pointillé. */
    if(t){const x=i%ET.W,y=(i/ET.W)|0,v=Math.min(c.v,ET.vis[i]?9:3);let kk=c.k;
      if(v<=1)kk=3;else if(v<=3&&kk<2)kk=2+((x+y)%3===0?2:(x+y)%2);
      const u=ET.TL['nuage'+kk]||t;ctx.globalAlpha=1;ctx.drawImage(u,(x-ET.camX)*mBase.S,(y-ET.camY)*mBase.S,mBase.S,mBase.S);}}
  // case visée d'un consommable : « Bord croisé » rouge, toujours sur une seule case, pour ne rien trahir (22 novembre 2026)
  if(ET.VISEE){const t=viseeTuile();ctx.globalAlpha=1;
    for(const [zx,zy] of mObjets.viseeCases()){
      if(zx<0||zy<0||zx>=ET.W||zy>=ET.H)continue;ctx.drawImage(t,(zx-ET.camX)*mBase.S,(zy-ET.camY)*mBase.S,mBase.S,mBase.S);}}
  if(ET.TIR&&typeof mTir.tirDessin==='function')mTir.tirDessin();   // visée de l'arme de tir (14m)
  /* Viseur du phaseur (28 novembre 2026) : le viseur habituel, en couleur bio quand la foreuse peut s'y reformer ; sur une case
     inconnue ou qui ne la porterait pas, le même viseur en rouge danger barré d'une croix en X. Hors de la vue, on ne le dessine
     pas : la mini-carte le montre. */
  if(ET.PHASE&&ET.CURT_PH){const ok=mObjets.phaseConnu(ET.PHASE.x,ET.PHASE.y)&&mObjets.phaseTient(ET.PHASE.x,ET.PHASE.y);ctx.globalAlpha=1;
    ctx.drawImage(ok?ET.CURT_PH:ET.CURT_PHX,(ET.PHASE.x-ET.camX)*mBase.S,(ET.PHASE.y-ET.camY)*mBase.S,mBase.S,mBase.S);}
  /* Boule du phaseur (28 novembre 2026) : tant que la foreuse est démontée, une petite boule bio frémit à son emplacement ;
     le pointillé du trajet (drawPath) la relie au viseur. Elle tremble d'un pixel de tuile, au rythme de l'animation. */
  if(ET.PHASE){const u=mBase.S/16,t=Math.floor(performance.now()/50),jx=mBase.reduced?0:((t*7+3)%3)-1,jy=mBase.reduced?0:((t*5+1)%3)-1,
    bx=(ET.PHASE.x0-ET.camX)*mBase.S+(5+jx)*u,by=(ET.PHASE.y0-ET.camY)*mBase.S+(5+jy)*u;ctx.globalAlpha=1;
    const B=['..xx..','.xxxx.','xxxxxx','xxxxxx','.xxxx.','..xx..'];
    for(let j=0;j<6;j++)for(let i=0;i<6;i++)if(B[j][i]==='x'){ctx.fillStyle=(i===2&&j===1)?'#ffffff':ET.PAL['2'];ctx.fillRect(bx+i*u,by+j*u,u,u);}}
  /* Phaseur : la foreuse se démonte pixel par pixel (out), ou se reforme (arrivée). Entre les deux, pendant la visée longue,
     elle n'est plus dessinée du tout — elle n'est nulle part. */
  const fph=ET.FX.find(f=>f.kind==='phase'&&f.robot);
  const wreck=ET.BOOM||(ET.G.over&&ET.G.over.dead)||(ET.PHASE&&!fph);   // foreuse détruite, ou hors phase : plus dessinée
  if(!wreck){const [lx,ly]=lungeOff(f=>f.kind==='lunge'&&f.robot);ctx.globalAlpha=1;
    const rt=fph?tuilePhase(mObjets.robotTuile(),fph.out?1-fxP(fph):fxP(fph)):mObjets.robotTuile();
    ctx.drawImage(rt,(ET.G.px-ET.camX)*mBase.S+lx,(ET.G.py-ET.camY)*mBase.S+ly,mBase.S,mBase.S);}
  const ht=ET.G.t[mBase.idx(ET.G.px,ET.G.py)];if(wreck){}else if(ht===mBase.LIQ)put(ET.TL.wade,ET.G.px,ET.G.py,.95);else if(ht===mBase.DEEP)put(ET.TL.wadeDeep,ET.G.px,ET.G.py,.95);
  if(ET.FX.length)fxInstantane();   // le décor sans les effets de surface, pour les images suivantes (fxRapide)
  fxCouche();
  ctx.restore();
  smokeKick();
  curseurCase();
  ctx.globalAlpha=1;ACC.side();ACC.mini();
}
/* ---------- Effets de surface sur le décor figé (26 novembre 2026) ----------
   Pendant un effet, la boucle redessinait tout l'écran à chaque image. La plupart des effets (chiffres de dégâts, soins,
   lasers, braises, alertes, ondes, éclairs…) se posent **par-dessus** le décor sans le changer : render() garde une copie
   du décor juste avant de les dessiner (fxInstantane), et tant que rien d'autre ne bouge, fxRapide() recolle cette copie
   et ne redessine que ces effets. Quand un effet touche le décor lui-même (secousse, élan d'une créature, éclair sur une
   bête, phaseur, sonar, balise en vol), ou quand le décor s'anime seul (mine armée, balise, pont, antenne, rayons du
   Bloqueur, explosion), ou quand le tour, la caméra ou la vue ont changé, on redessine tout comme avant. */
const FX_DECOR=new Set(['shake','lunge','flash','phase','sonar','jet']);
const FX_SNAP={cv:document.createElement('canvas'),cle:''};
const fxCle=()=>ET.G?`${ET.G.turn}|${ET.camX}|${ET.camY}|${ET.G.px}|${ET.G.py}|${ET.fog}|${ET.vw}|${ET.vh}|${cv.width}|${cv.height}|${ET.PHASE?1:0}`:'';
function fxInstantane(){const c=FX_SNAP.cv;if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height;}
  const g=c.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(cv,0,0);g.globalCompositeOperation='source-over';
  FX_SNAP.cle=fxCle();}
function fxSurface(){return !!ET.G&&FX_SNAP.cle===fxCle()&&!ET.BOOM&&!ET.INTRO&&!mFaune.animVif()&&!mArtefacts.antAnime()&&!ET.RAYONS_VUS&&
  ET.FX.every(f=>!FX_DECOR.has(f.kind));}
function fxRapide(){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='copy';
  ctx.drawImage(FX_SNAP.cv,0,0);ctx.restore();ctx.save();fxCouche();ctx.restore();smokeKick();curseurCase();ctx.globalAlpha=1;}
/* Périmètre de découpe (28 novembre 2026) : quand la foreuse est à OUVR_CONTOUR cases ou moins d'une épave où travaille un groupe de
   ferrailleuses, le bord de son périmètre (emprise + OUVR_R cases) est tracé au sol : un pointillé d'un pixel de tuile, quatre pixels
   pleins, deux vides, continu d'une case à l'autre, couleur accent ; rouge danger quand le groupe est en alerte ou en chasse. Opaque,
   seulement sur les cases en vue et praticables. Rien autour d'une épave sans ouvriers. */
function ouvrContour(){const vu=[];if(!ET.G||!ET.G.epaves||!ET.G.patr)return vu;const u=mBase.S/16;ctx.globalAlpha=1;
  for(let k=0;k<ET.G.epaves.length;k++){const e=ET.G.epaves[k];if(!e.groupes||!e.groupes.length||mFaune.ouvrDist(e,ET.G.px,ET.G.py)>mFaune.OUVR_CONTOUR)continue;
    const Ps=e.groupes.map(id=>ET.G.patr[id]).filter(P=>P&&P.role==='ferraille'&&P.epave===k);if(!Ps.length)continue;
    const rouge=Ps.some(P=>P.ouv==='alerte'||P.ouv==='hostile'),T={k,rouge,n:0};vu.push(T);ctx.fillStyle=rouge?ET.PAL['4']:ET.PAL['1'];
    const x0=e.x-mFaune.OUVR_R,x1=e.x+e.w-1+mFaune.OUVR_R,y0=e.y-mFaune.OUVR_R,y1=e.y+e.h-1+mFaune.OUVR_R;
    const bord=(x,y,cote)=>{if(x<0||y<0||x>=ET.W||y>=ET.H)return;const i=mBase.idx(x,y);if((ET.fog&&!ET.vis[i])||mGeneration.blocks(ET.G.t[i]))return;
      const ox=(x-ET.camX)*16,oy=(y-ET.camY)*16,hor=cote<2;T.n++;
      for(let p=0;p<16;p++){const g=(hor?x:y)*16+p;if(g%6>3)continue;
        if(hor)ctx.fillRect((ox+p)*u,(oy+(cote?15:0))*u,u,u);else ctx.fillRect((ox+(cote===3?15:0))*u,(oy+p)*u,u,u);}};
    for(let x=x0;x<=x1;x++){bord(x,y0,0);bord(x,y1,1);}
    for(let y=y0;y<=y1;y++){bord(x0,y,2);bord(x1,y,3);}}
  return vu;}   // pour les essais : [{k, rouge, n cases tracées}]
function curseurCase(){
  if(ET.HOV&&ET.CURT&&!mSouris.busy()){const ok=(x,y)=>{const i=mBase.idx(x,y);
    return (!ET.fog||ET.G.seen[i])&&(mSouris.getPath()||Math.max(Math.abs(x-ET.G.px),Math.abs(y-ET.G.py))<=1);};
    ctx.globalAlpha=1;ctx.drawImage(ok(ET.HOV.x,ET.HOV.y)?ET.CURT:ET.CURT_DIM,(ET.HOV.x-ET.camX)*mBase.S,(ET.HOV.y-ET.camY)*mBase.S,mBase.S,mBase.S);}
}
function fxCouche(){
  for(const f of ET.FX){if(f.kind!=='num')continue;const p=fxP(f),rise=mBase.reduced?0:p*14;if(p<0)continue;   // chiffre d'un tir : il attend l'arrivée du projectile
    ctx.globalAlpha=p<.6?1:1-(p-.6)/.4;ctx.font='bold 14px "JetBrains Mono", ui-monospace, monospace';ctx.textAlign='center';
      ctx.textBaseline='bottom';
    const tx=(f.x-ET.camX)*mBase.S+mBase.S/2,ty=(f.y-ET.camY)*mBase.S-2-rise-(f.stack||0)*14;ctx.fillStyle='#000';ctx.fillText(f.txt,tx+1,ty+1);ctx.fillStyle=f.col;
      ctx.fillText(f.txt,tx,ty);}
  ctx.globalAlpha=1;
  // Consommables : + rouges (réparobots) et flèches bio (batterie) qui montent.
  // Pixel art strict : taille fixe, opaques, calés sur la grille des pixels de tuile ; chaque grain apparaît à son heure et s'efface d'un coup.
  {const u=mBase.S/16;
   for(const f of ET.FX){if(f.kind!=='soin'&&f.kind!=='ener')continue;const p=fxP(f),bx=(f.x-ET.camX)*16,by=(f.y-ET.camY)*16;
     ctx.fillStyle=f.kind==='soin'?ET.PAL['4']:ET.PAL['2'];
     // les flèches partent plus bas et montent plus haut : sinon elles se perdent dans la foreuse, de la même couleur
     const bas=f.kind==='ener'?7:0,mont=f.kind==='ener'?24:13;
     for(const g of f.gr){const q=(p-g.d)*2.2;if(q<0||q>1)continue;const gx=Math.round(bx+g.x),gy=Math.round(by+g.y+bas-q*mont);
       if(f.kind==='soin'){ctx.fillRect(gx*u,(gy+1)*u,3*u,u);ctx.fillRect((gx+1)*u,gy*u,u,3*u);}           // une petite croix
       // une flèche vers le haut
       else{ctx.fillRect((gx+1)*u,gy*u,u,4*u);ctx.fillRect(gx*u,(gy+1)*u,u,u);ctx.fillRect((gx+2)*u,(gy+1)*u,u,u);}}}
   /* Cellule de fuel (28 novembre 2026) : des gouttes couleur monde tombent d'au-dessus de la case et plongent dans la foreuse
      (l'inverse des flèches de la batterie, qui montent). Une goutte : 1 pixel, puis 3, puis 1 (losange étiré), opaque, sur la grille. */
   ctx.fillStyle=ET.PAL['3'];
   for(const f of ET.FX){if(f.kind!=='fuel')continue;const p=fxP(f),bx=(f.x-ET.camX)*16,by=(f.y-ET.camY)*16;
     for(const g of f.gr){const q=(p-g.d)*2.2;if(q<0||q>1)continue;const gx=Math.round(bx+g.x),gy=Math.round(by+g.y-16+q*16);
       ctx.fillRect((gx+1)*u,gy*u,u,u);ctx.fillRect(gx*u,(gy+1)*u,3*u,2*u);ctx.fillRect((gx+1)*u,(gy+3)*u,u,u);}}
}
  // Dessins au pixel de tuile (u = 1/16 de case), calés sur la grille, opaques : le projectile d'un tireur et l'onde du sonar
  {const u=mBase.S/16;ctx.fillStyle=ET.PAL['1'];
   /* Laser des sentinelles : un trait rouge d'un pixel de tuile, avec quelques étincelles blanches ou accent qui sautent le
      long du trait (tirage renouvelé 12 fois par seconde). Pixels pleins, sans transparence. */
   {const laser=(ax,ay,bx,by,graine,etinc,col)=>traitLaser(u,ax,ay,bx,by,graine,etinc,col),cx=o=>(o.x+.5-ET.camX)*16,cy=o=>(o.y+.5-ET.camY)*16;
     // laser d'une sentinelle : le trait part d'elle ; touché, il finit sur la foreuse, raté, à côté. Il crépite puis s'éteint d'un coup.
     for(const f of ET.FX)if(f.kind==='laser'&&ET.G.beasts.includes(f.o)&&fxP(f)<.75)laser(cx(f.o),cy(f.o),(f.x+.5-ET.camX)*16+f.ox,(f.y+.5-ET.camY)*16+f.oy,f.ox*5.3+f.oy+f.t0,4);
     // boule de glu de l'englueur : la tuile « glu » file de l'ennemi à sa cible, calée sur les pixels de tuile
     // balise lancée : sa tuile vole de la foreuse à la case visée (23 novembre 2026)
     for(const f of ET.FX)if(f.kind==='jet'&&ET.TL.o_balise){const p=fxP(f),gx=Math.round((f.ax+(f.bx-f.ax)*p-ET.camX)*16),
       gy=Math.round((f.ay+(f.by-f.ay)*p-ET.camY)*16-Math.sin(p*Math.PI)*10);ctx.drawImage(ET.TL.o_balise,gx*u,gy*u,mBase.S,mBase.S);}
     for(const f of ET.FX)if(f.kind==='boule'&&ET.TL.glu){const p=fxP(f),gx=Math.round((f.ax+(f.bx-f.ax)*p-ET.camX)*16),
       gy=Math.round((f.ay+(f.by-f.ay)*p-ET.camY)*16);ctx.drawImage(ET.TL.glu,gx*u,gy*u,mBase.S,mBase.S);}}
   // Explosion (mine, charge sismique) : sur chaque case de sa zone (3 × 3 et 5 cases autour, f.cases), les tuiles boom0 (éclair), boom1 (damier), boom2
   // (braises), éditables dans le Tile editor (groupe FX, 22 novembre 2026) ; boom1 et boom2 alternent avec leur variante pour crépiter
   for(const f of ET.FX)if(f.kind==='boom'&&fxP(f)>=0){const p=fxP(f),t=Math.floor(p*16),
     tl=p<.2?ET.TL.boom0:p<.6?(t&1?ET.TL.boom1b:ET.TL.boom1):(t&1?ET.TL.boom2b:ET.TL.boom2);ctx.globalAlpha=1;
     if(tl)for(const [zx,zy] of f.cases||[[f.x,f.y]])ctx.drawImage(tl,(zx-ET.camX)*mBase.S,(zy-ET.camY)*mBase.S,mBase.S,mBase.S);}
   // « ! » d'un ennemi qui repère la foreuse : un trait d'un pixel de tuile, blanc cerné de noir, au-dessus de lui ; il monte de 2 pixels
   // puis s'éteint d'un coup (affiné le 16 novembre 2026)
   for(const f of ET.FX)if(f.kind==='alerte'&&(ET.G.beasts.includes(f.o)||ET.G.animals.includes(f.o))&&ET.vis[mBase.idx(f.o.x,f.o.y)]){const p=fxP(f),
     px=Math.round((f.o.x-ET.camX)*16)+7,py=Math.round((f.o.y-ET.camY)*16)-10-(mBase.reduced?2:Math.min(2,Math.floor(p*12)));
     ctx.fillStyle='#000';ctx.fillRect((px-1)*u,(py-1)*u,3*u,9*u);ctx.fillStyle='#fff';ctx.fillRect(px*u,py*u,u,5*u);
       ctx.fillRect(px*u,(py+6)*u,u,u);ctx.fillStyle=ET.PAL['1'];}
   /* Ferrailleuses à l'ouvrage (28 novembre 2026). Découpe : un point blanc là où la ferrailleuse touche la coque, et trois
      étincelles d'un pixel, couleur accent, qui jaillissent vers elle et changent de place douze fois par seconde. Alertée (elle
      s'arrête, la foreuse est dans le périmètre de son épave) : un « ? » blanc cerné de noir au-dessus d'elle, fixe, tant que dure
      l'avertissement — même dessin que le « ! » du repérage. Opaque, sur la grille des pixels de tuile. */
   for(const f of ET.FX)if(f.kind==='etinc'&&ET.G.beasts.includes(f.o)&&ET.vis[mBase.idx(f.o.x,f.o.y)]&&f.o.x===f.x0&&f.o.y===f.y0&&mFaune.aOuvrage(f.o)&&!mFaune.ouvrAlerte(f.o)){
     // découpe (revue le soir du 28 novembre 2026 : « on ne les voit pas travailler ») : sur la plaque elle-même, un éclat en croix
     // accent à cœur blanc (grande, petite, éteinte), et dix étincelles qui changent de place 12 fois par seconde, tant qu'elle coupe
     const ph=mBase.reduced?0:Math.floor((performance.now()-f.t0)/80),
       bx=Math.round((f.o.x-ET.camX)*16)+7+f.dx*9,by=Math.round((f.o.y-ET.camY)*16)+7+f.dy*9;
     if(mBase.reduced||ph%3!==2){const r=ph%3===0?2:1;ctx.fillStyle=ET.PAL['1'];ctx.fillRect((bx-r)*u,by*u,(2*r+1)*u,u);ctx.fillRect(bx*u,(by-r)*u,u,(2*r+1)*u);
       ctx.fillStyle='#ffffff';ctx.fillRect((bx-1)*u,by*u,3*u,u);ctx.fillRect(bx*u,(by-1)*u,u,3*u);}
     ctx.fillStyle='#ffffff';ctx.fillRect(bx*u,by*u,u,u);
     // elles glissent le long de la plaque, de part et d'autre du point de coupe, et rebondissent vers la ferrailleuse
     const tx=-f.dy,ty=f.dx,ax=-f.dx,ay=-f.dy;
     for(let k=0;k<10;k++){const h=(ph*7+k*13+f.s*3)%35,cote=k&1?1:-1,l=(2+h%6)*cote,r=(h/5|0)%5;
       const ex=tx||ty?tx*l+ax*r:l,ey=tx||ty?ty*l+ay*r:((h/7|0)%5-2);
       ctx.fillStyle=k%3?ET.PAL['1']:'#ffffff';ctx.fillRect((bx+ex)*u,(by+ey)*u,u,u);}}
   /* Marques d'état d'une ferrailleuse (28 novembre 2026) : en chasse, un « ! » fixe (même dessin que le repérage) tant qu'elle
      chasse ; en route vers le quai, la pièce qu'elle porte (un petit bloc couleur bâti cerné de noir) au-dessus d'elle. */
   for(const b of ET.G.beasts||[]){if(b.role!=='ferraille'||!ET.vis[mBase.idx(b.x,b.y)]||!mFaune.beastVisible(b))continue;const P=mFaune.ouvrP(b);if(!P)continue;
     const px=Math.round((b.x-ET.camX)*16),py=Math.round((b.y-ET.camY)*16);
     if(P.ouv==='hostile'&&b.hunt>0&&!ET.FX.some(f=>f.kind==='alerte'&&f.o===b)){const x=px+7,y=py-12;
       ctx.fillStyle='#000';ctx.fillRect((x-1)*u,(y-1)*u,3*u,9*u);ctx.fillStyle='#fff';ctx.fillRect(x*u,y*u,u,5*u);ctx.fillRect(x*u,(y+6)*u,u,u);}
     else if(!P.ouv&&P.k===1&&!(P.pause>0)){const x=px+6,y=py-5;
       ctx.fillStyle='#000';ctx.fillRect((x-1)*u,(y-1)*u,6*u,4*u);ctx.fillStyle=ET.PAL['5'];ctx.fillRect(x*u,y*u,4*u,2*u);
       ctx.fillStyle='#fff';ctx.fillRect(x*u,y*u,u,u);}}
   for(const b of ET.G.beasts||[])if(b.role==='ferraille'&&mFaune.ouvrAlerte(b)&&ET.vis[mBase.idx(b.x,b.y)]&&mFaune.beastVisible(b)){
     const px=Math.round((b.x-ET.camX)*16)+6,py=Math.round((b.y-ET.camY)*16)-10,Q=['xxx','..x','.xx','.x.','...','.x.'];
     ctx.fillStyle='#000';for(let j=0;j<6;j++)for(let i=0;i<3;i++)if(Q[j][i]==='x')ctx.fillRect((px+i-1)*u,(py+j-1)*u,3*u,3*u);
     ctx.fillStyle='#fff';for(let j=0;j<6;j++)for(let i=0;i<3;i++)if(Q[j][i]==='x')ctx.fillRect((px+i)*u,(py+j)*u,u,u);}
   for(const f of ET.FX)if(f.kind==='sonar'){const R=fxP(f)*f.r*16,cx=Math.round((f.x+.5-ET.camX)*16),cy=Math.round((f.y+.5-ET.camY)*16),
     w=Math.ceil(ET.vw/u),h=Math.ceil(ET.vh/u),q=R*Math.SQRT1_2;
     const dot=(px,py)=>{if(px>=0&&py>=0&&px<w&&py<h)ctx.fillRect(px*u,py*u,u,u);};
     for(let d=-Math.ceil(q);d<=Math.ceil(q);d++){const e=Math.round(Math.sqrt(Math.max(0,R*R-d*d)));dot(cx+d,cy-e);dot(cx+d,cy+e);
       dot(cx-e,cy+d);dot(cx+e,cy+d);}}
   /* Un visuel propre à chaque consommable (26 novembre 2026, demande de l'utilisateur). Avant, le module de puissance
      empruntait les flèches de la batterie, et le surrégime comme le camouflage n'avaient rien du tout.
      Pixel art strict partout : tout est calé sur la grille des pixels de tuile, opaque, sans dégradé ni transparence.
      – phase : la tuile d'une créature qui se démonte pixel par pixel (phaseur) ;
      – onde  : deux anneaux de pixels qui s'ouvrent, couleur bio (phaseur, départ et arrivée) ;
      – boost : des grains qui convergent vers la case, puis un cadre qui s'allume, couleur accent (module de puissance) ;
      – fury  : huit dards qui battent autour de la case, couleur danger (surrégime) ;
      – veil  : un rideau tramé qui descend sur la case, couleur monde (camouflage optique) ;
      – zap   : un éclair brisé de la foreuse à la cible, couleur accent, coudes renouvelés douze fois par seconde (court-circuit). */
   for(const f of ET.FX)if(f.kind==='phase'&&f.tl){const p=fxP(f);ctx.globalAlpha=1;
     ctx.drawImage(tuilePhase(f.tl,f.out?1-p:p),(f.x-ET.camX)*mBase.S,(f.y-ET.camY)*mBase.S,mBase.S,mBase.S);}
   for(const f of ET.FX)if(f.kind==='onde'){const p=fxP(f),cx=Math.round((f.x+.5-ET.camX)*16),cy=Math.round((f.y+.5-ET.camY)*16);
     ctx.fillStyle=ET.PAL['2'];
     for(const d0 of [0,.3]){if(p<d0)continue;const R=(p-d0)/(1-d0)*f.r*16,q=R*Math.SQRT1_2;
       for(let d=-Math.ceil(q);d<=Math.ceil(q);d++){const e=Math.round(Math.sqrt(Math.max(0,R*R-d*d)));
         ctx.fillRect((cx+d)*u,(cy-e)*u,u,u);ctx.fillRect((cx+d)*u,(cy+e)*u,u,u);
         ctx.fillRect((cx-e)*u,(cy+d)*u,u,u);ctx.fillRect((cx+e)*u,(cy+d)*u,u,u);}}}
   for(const f of ET.FX)if(f.kind==='boost'){const p=fxP(f),bx=(f.x-ET.camX)*16,by=(f.y-ET.camY)*16,px=(f.x-ET.camX)*mBase.S,py=(f.y-ET.camY)*mBase.S;
     ctx.fillStyle=ET.PAL['1'];
     for(let n=0;n<f.gr.length;n++){const g=f.gr[n],q=(p-g.d)*2.2;if(q<0||q>1)continue;
       // chaque grain part d'un anneau hors de la case et tombe vers le centre : on voit l'énergie entrer
       const a=n/f.gr.length*Math.PI*2+g.d*3,R=14*(1-q);
       ctx.fillRect(Math.round(bx+7+Math.cos(a)*R)*u,Math.round(by+7+Math.sin(a)*R)*u,2*u,2*u);}
     if(p>.72)for(let k=0;k<16;k++){ctx.fillRect(px+k*u,py,u,u);ctx.fillRect(px+k*u,py+15*u,u,u);
       ctx.fillRect(px,py+k*u,u,u);ctx.fillRect(px+15*u,py+k*u,u,u);}}
   for(const f of ET.FX)if(f.kind==='fury'){const p=fxP(f),bat=mBase.reduced?0:Math.floor(p*9)&1,
     L=2+Math.round(Math.sin(p*Math.PI)*5)+bat,bx=(f.x-ET.camX)*16,by=(f.y-ET.camY)*16;ctx.fillStyle=ET.PAL['4'];
     for(const [dx,dy] of mBase.DIRS)for(let k=5;k<5+L;k++)ctx.fillRect(Math.round(bx+7.5+dx*k)*u,Math.round(by+7.5+dy*k)*u,u,u);}
   for(const f of ET.FX)if(f.kind==='veil'){const p=fxP(f),px=(f.x-ET.camX)*mBase.S,py=(f.y-ET.camY)*mBase.S,haut=Math.round(p*22)-6;
     ctx.fillStyle=ET.PAL['3'];
     for(let j=0;j<16;j++){const r=j-haut;if(r<0||r>5)continue;
       for(let i=0;i<16;i++)if((i+j)&1)ctx.fillRect(px+i*u,py+j*u,u,u);}}
   for(const f of ET.FX)if(f.kind==='zap'&&fxP(f)<.85){const p=fxP(f),ax=(f.ax+.5-ET.camX)*16,ay=(f.ay+.5-ET.camY)*16,
     bx=(f.bx+.5-ET.camX)*16,by=(f.by+.5-ET.camY)*16,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,
     ph=mBase.reduced?0:Math.floor(p*12),pt=[[ax,ay]];
     // quatre tronçons, coudes renouvelés douze fois par seconde : le trait crépite au lieu de rester droit
     for(let k=1;k<4;k++){const t=k/4,o=((ph*(3+k)+k*5)%11-5)*(1-Math.abs(t*2-1))*1.6;
       pt.push([ax+dx*t+nx*o,ay+dy*t+ny*o]);}
     pt.push([bx,by]);
     for(let k=0;k<4;k++)traitLaser(u,pt[k][0],pt[k][1],pt[k+1][0],pt[k+1][1],f.t0+k+ph,k===3?4:2,'#ffffff');}}
  if(typeof mTir.tirFx==='function')mTir.tirFx(mBase.S/16);   // projectiles de l'arme de tir et brûlure (14m)
  if(ET.BOOM)drawBoom();
}
const mv=mBase.$('mini'),mctx=mv.getContext('2d');
return {sursis,impactGore,cv,ctx,fcv,fctx,VUE_MAX,vueTablette,resize,hash,drawVisCells,SMOKE,SPLAT_MAX,gore,smokeOn,smokeKick,smokeStep,ETOURDI_VAR,tuileEtourdie,PHASE_ORD,PHASE_VAR,tuilePhase,traitLaser,rayonsBloqueur,drawBoom,FX_VIF,fxGrains,fxSuite,fxP,lungeOff,put,hash3,lipD,isCh,solid,chasmLip,ensureChasmOv,hexRgb3,viseeTuile,solH,solN,SOL_REG,ensureSolOv,voile,SONAR_V,SONAR_MIN,sonarStart,sonarR,sonarVu,FOND,FOG_K,DECOR,decorId,caseDecor,peintre,ENR,decorVue,FX_DECOR,FX_SNAP,fxCle,fxInstantane,fxSurface,fxRapide,ouvrContour,curseurCase,fxCouche,mv,mctx};
});
