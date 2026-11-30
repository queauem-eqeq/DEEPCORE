NP.module('interface',function(NP,ET,ACC){
const mLab=NP.m.lab;
const mReglagesJoueur=NP.m.reglagesJoueur;
const mDNiveaux=NP.m.dNiveaux;
const mDRecettes=NP.m.dRecettes;
const mDEspeces=NP.m.dEspeces;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.mini=mini;ACC.logDraw=logDraw;
Object.assign(NP.m.interface,{setFreeCam,panCam,miniMove,logBigBuild,logBigOpen,logBigClose,asciiBar,seenHTML,applySaved,saveSettings,toggleSound,toggleVision,toggleFog});
const mRendu=NP.m.rendu,mBase=NP.m.base,mVisionDeplacementForage=NP.m.visionDeplacementForage,mGeneration=NP.m.generation,mSouris=NP.m.souris,mObjets=NP.m.objets,mArtefacts=NP.m.artefacts,mHacks=NP.m.hacks,mFaune=NP.m.faune,mTuiles=NP.m.tuiles,mInventaire=NP.m.inventaire,mForage=NP.m.forage,mTir=NP.m.tir,mIntro=NP.m.intro,mCadres=NP.m.cadres,mReglages=NP.m.reglages,mFabricateur=NP.m.fabricateur,mTerminaux=NP.m.terminaux,mJournal=NP.m.journal,mGroupes=NP.m.groupes,mEditeurTuiles=NP.m.editeurTuiles,mModules=NP.m.modules,mPalette=NP.m.palette,mTuilesEditables=NP.m.tuilesEditables,mSons=NP.m.sons;
const HSTATS_ORDRE=['power','capteur','degats','pre','def','crit','pas','coup','dis','detec'];
ET.HSTATS_H='';   // dernier contenu écrit dans les statistiques de la colonne
/* ---------- Mode carte : la vue défile sans déplacer le robot ---------- */
ET.freeCam=false,ET.camCX=0,ET.camCY=0;
/* Mode carte (M) : la Carte de la colonne s'ouvre en y entrant et se referme en sortant, sauf si elle était déjà ouverte avant
   (22 novembre 2026). */
ET.CARTE_AVANT=null;
function setFreeCam(on){const f=mBase.$('fd-carte');if(on&&!ET.freeCam){ET.CARTE_AVANT=f.open;f.open=true;
  }else if(!on&&ET.freeCam&&ET.CARTE_AVANT===false){f.open=false;ET.CARTE_AVANT=null;}
  ET.freeCam=on;if(on){ET.camCX=ET.G.px;ET.camCY=ET.G.py;}mBase.$('camTag').hidden=!on;ACC.render();}
function panCam(dx,dy){ET.camCX=Math.max(0,Math.min(ET.W-1,ET.camCX+dx));ET.camCY=Math.max(0,Math.min(ET.H-1,ET.camCY+dy));ACC.render();}
// Mini-carte : un clic recentre la vue ; bouton maintenu + glisser = défilement en temps réel.
// Saisi à l'intérieur, le cadre suit le pointeur sans sauter ; saisi à l'extérieur, il se centre d'abord sous le pointeur.
ET.miniDrag=null;
const miniCell=ev=>{const r=mRendu.mv.getBoundingClientRect();return [(ev.clientX-r.left)/r.width*ET.W,(ev.clientY-r.top)/r.height*ET.H];};
function miniMove(ev){const [x,y]=miniCell(ev);ET.camCX=Math.max(0,Math.min(ET.W-1,Math.round(x-ET.miniDrag.ox)));
  ET.camCY=Math.max(0,Math.min(ET.H-1,Math.round(y-ET.miniDrag.oy)));ACC.render();}
mRendu.mv.addEventListener('pointerdown',ev=>{if(!ET.G||!mBase.$('overlay').hidden||ev.button>0)return;ev.preventDefault();
  // visée longue du phaseur (26 novembre 2026) : la mini-carte sert à viser loin d'un seul geste, sans toucher au mode carte
  if(ET.PHASE){const [x,y]=miniCell(ev);ET.phasePtr=null;mObjets.phaseVers(Math.round(x),Math.round(y));return;}
  if(ET.TRAV)mSouris.stopTravel('Trajet interrompu.');if(ET.REST)mSouris.stopRest('Repos interrompu.');if(ET.EXPL)mSouris.stopExplore('Exploration interrompue.');
    if(ET.INSPECT){ET.INSPECT=false;mBase.$('inspTag').hidden=true;}
  if(!ET.freeCam)setFreeCam(true);
  const vc=ET.vw/mBase.S,vr=ET.vh/mBase.S,[x,y]=miniCell(ev);ET.camCX=ET.camX+Math.floor(vc/2);ET.camCY=ET.camY+Math.floor(vr/2);
  const inside=x>=ET.camX&&x<ET.camX+vc&&y>=ET.camY&&y<ET.camY+vr;
  ET.miniDrag={ox:inside?x-ET.camCX:0,oy:inside?y-ET.camCY:0};try{mRendu.mv.setPointerCapture(ev.pointerId);}catch(e){}
  mRendu.mv.style.cursor='grabbing';miniMove(ev);});
mRendu.mv.addEventListener('pointermove',ev=>{if(ET.miniDrag)miniMove(ev);});
const miniEnd=()=>{if(!ET.miniDrag)return;ET.miniDrag=null;mRendu.mv.style.cursor='';};
mRendu.mv.addEventListener('pointerup',miniEnd);mRendu.mv.addEventListener('pointercancel',miniEnd);
const MINI_FOND={cv:document.createElement('canvas'),sig:'',G:null,t:null,vu:null};
function mini(){
  // la mini-carte occupe toute la largeur de la colonne ; chaque case est calée sur des pixels entiers
  const VITRE_FIN=.45;
  const dpr=devicePixelRatio||1,cw=Math.max(60,mRendu.mv.clientWidth||mRendu.mv.parentElement.clientWidth),pw=Math.round(cw*dpr),ph=Math.round(pw*ET.H/ET.W);
  if(mRendu.mv.width!==pw||mRendu.mv.height!==ph){mRendu.mv.width=pw;mRendu.mv.height=ph;mRendu.mv.style.height=Math.round(cw*ET.H/ET.W)+'px';}
  const k=pw/ET.W,X=x=>Math.floor(x*k),Y=y=>Math.floor(y*k),cell=(x,y,w,h)=>mRendu.mctx.fillRect(X(x),Y(y),X(x+(w||1))-X(x),Y(y+(h||1))-Y(y));
  mRendu.mctx.setTransform(1,0,0,1,0,0);mRendu.mctx.globalAlpha=1;mRendu.mctx.fillStyle='#020605';mRendu.mctx.fillRect(0,0,pw,ph);
  // 13 = roche dure : la plus marquée de la mini-carte ; 14 à 17 = mur, sol bâti, porte, pilier
  // part de la case occupée par un mur vitré sur la mini-carte (26 novembre 2026)
  const C=[[ET.PAL['3'],.14],[ET.PAL['3'],.55],[ET.PAL['3'],.85],[ET.PAL['2'],.6],[ET.PAL['1'],.55],[ET.PAL['1'],.22],[ET.PAL['2'],.22],['#000',1],[ET.PAL['3'],.3],
    [ET.PAL['3'],.3],[ET.PAL['1'],.35],[ET.PAL['1'],.9],[ET.PAL['2'],.35],[ET.PAL['3'],1],[ET.PAL['5'],.95],[ET.PAL['5'],.05],[ET.PAL['1'],1],[ET.PAL['5'],.7],
    ['#ffffff',1],[ET.PAL['5'],.95]];
  /* Mur vitré (26 novembre 2026) : sa valeur (31) est hors de la table C, il retombait donc sur la teinte la plus
     pâle et ne se lisait pas comme un mur. Il prend la couleur du mur, mais un **trait plus fin** — centré dans la
     case, VITRE_FIN de sa largeur, un pixel au moins : la ligne se voit, et on voit que c'est une vitre. */
  /* Fond de la mini-carte en cache (26 novembre 2026) : les 6 144 cases étaient redessinées à chaque rendu (chaque image
     d'effet, chaque battement des liquides) pour retrouver presque la même image. On garde le fond dans un canevas à part
     et on ne repeint que les cases dont le terrain ou l'état « vu » a changé ; tout est refait si la taille, le brouillard,
     les couleurs ou la carte changent. Les cases ne se chevauchent pas : repeindre une case seule donne la même image. */
  const sig=`${pw}|${ph}|${ET.fog?1:0}|${C.map(c=>c[0]).join()}`,t=ET.G.t,vu=ET.G.seen,F=MINI_FOND;
  const tout=F.sig!==sig||F.G!==ET.G||!F.t||F.t.length!==t.length;
  if(tout){F.sig=sig;F.G=ET.G;F.cv.width=pw;F.cv.height=ph;F.t=new Int32Array(t.length).fill(-1);F.vu=new Uint8Array(t.length);}
  const g=F.cv.getContext('2d');
  if(tout){g.globalAlpha=1;g.fillStyle='#020605';g.fillRect(0,0,pw,ph);}
  for(let y=0;y<ET.H;y++)for(let x=0;x<ET.W;x++){const i=mBase.idx(x,y),v=t[i],s=vu[i]?1:0;
    if(!tout&&F.t[i]===v&&F.vu[i]===s)continue;
    const x0=X(x),y0=Y(y),w=X(x+1)-x0,h=Y(y+1)-y0;
    if(!tout){g.globalAlpha=1;g.fillStyle='#020605';g.fillRect(x0,y0,w,h);}
    F.t[i]=v;F.vu[i]=s;if(ET.fog&&!s)continue;
    if(v===mBase.VITRE){const [c,a]=C[mBase.WALL],iw=Math.max(1,Math.round(w*VITRE_FIN)),ih=Math.max(1,Math.round(h*VITRE_FIN));
      g.globalAlpha=a;g.fillStyle=c;g.fillRect(x0+((w-iw)>>1),y0+((h-ih)>>1),iw,ih);continue;}
    const [c,a]=C[v]||C[0];g.globalAlpha=a;g.fillStyle=c;g.fillRect(x0,y0,w,h);}
  mRendu.mctx.globalAlpha=1;mRendu.mctx.drawImage(MINI_FOND.cv,0,0);
  for(const s of ET.G.sites){if(ET.fog&&!s.seen)continue;mRendu.mctx.fillStyle=s.known?ET.PAL['3']:ET.PAL['2'];cell(s.x-1,s.y-1,3,3);}
  {const sr=mRendu.sonarR();if(sr>0&&ET.G.ore){const d=Math.max(3,Math.round(k*1.4));for(const o in ET.G.ore){const i=+o;if(!mRendu.sonarVu(i,sr))continue;
    mRendu.mctx.fillStyle=mGeneration.oreMat(ET.G.ore[o])?ET.PAL['1']:ET.PAL['2'];mRendu.mctx.fillRect(Math.round((i%ET.W+.5)*k-d/2),Math.round((((i/ET.W)|0)+.5)*k-d/2),d,d);}}
   // l'onde elle-même, au pixel, sans transparence
   for(const f of ET.FX)if(f.kind==='sonar'){const u=Math.max(1,Math.round(dpr)),R=mRendu.fxP(f)*f.r*k/u,cx=Math.round((f.x+.5)*k/u),
     cy=Math.round((f.y+.5)*k/u),w=Math.ceil(pw/u),h=Math.ceil(ph/u),q=R*Math.SQRT1_2;mRendu.mctx.fillStyle=ET.PAL['1'];
     const dot=(px,py)=>{if(px>=0&&py>=0&&px<w&&py<h)mRendu.mctx.fillRect(px*u,py*u,u,u);};
     // gisements détectés par le sonar
     for(let e=-Math.ceil(q);e<=Math.ceil(q);e++){const g=Math.round(Math.sqrt(Math.max(0,R*R-e*e)));dot(cx+e,cy-g);dot(cx+e,cy+g);
       dot(cx-g,cy+e);dot(cx+g,cy+e);}}}
  // ennemis : points rouges (dans le champ de vision, ou partout sans brouillard)
  {const d=Math.max(2,Math.round(k*1.2));mRendu.mctx.fillStyle=ET.PAL['4'];
   for(const e of [...(ET.G.beasts||[]),...(ET.G.animals||[])]){if(ET.fog&&!ET.vis[mBase.idx(e.x,e.y)]&&!(ET.G.beasts.includes(e)&&(mArtefacts.antDetecte(e)||(typeof mHacks.traqueVoit==='function'&&mHacks.traqueVoit(e))||mObjets.sonarVoit(e))))continue;
     mRendu.mctx.fillRect(Math.round((e.x+.5)*k-d/2),Math.round((e.y+.5)*k-d/2),d,d);}}
  mRendu.mctx.strokeStyle=ET.PAL['1'];mRendu.mctx.globalAlpha=.5;mRendu.mctx.lineWidth=Math.max(1,Math.round(dpr));
  mRendu.mctx.strokeRect(X(ET.camX)+.5,Y(ET.camY)+.5,X(ET.camX+Math.min(ET.W,Math.ceil(ET.vw/mBase.S)))-X(ET.camX)-1,Y(ET.camY+Math.min(ET.H,Math.ceil(ET.vh/mBase.S)))-Y(ET.camY)-1);
  mRendu.mctx.globalAlpha=1;mRendu.mctx.fillStyle='#ffffff';const pr=Math.max(2,Math.round(k*1.5));
    mRendu.mctx.fillRect(Math.round((ET.G.px+.5)*k-pr/2),Math.round((ET.G.py+.5)*k-pr/2),pr,pr);
  // viseur du phaseur (28 novembre 2026) : un carré creux, bio ou danger comme à l'écran, pour viser hors de la vue
  if(ET.PHASE){const ok=mObjets.phaseConnu(ET.PHASE.x,ET.PHASE.y)&&mObjets.phaseTient(ET.PHASE.x,ET.PHASE.y),q=Math.max(5,Math.round(k*3)),u=Math.max(1,Math.round(dpr)),
    x0=Math.round((ET.PHASE.x+.5)*k-q/2),y0=Math.round((ET.PHASE.y+.5)*k-q/2);mRendu.mctx.fillStyle=ok?ET.PAL['2']:ET.PAL['4'];
    mRendu.mctx.fillRect(x0,y0,q,u);mRendu.mctx.fillRect(x0,y0+q-u,q,u);mRendu.mctx.fillRect(x0,y0,u,q);mRendu.mctx.fillRect(x0+q-u,y0,u,q);}
}
/* Journal en grand (28 novembre 2026) : le bouton + ouvre une copie FIGÉE du journal dans une grande fenêtre. Rien ne la refait
   toute seule (ni nouveau message, ni assombrissement par tour) : on peut lire et sélectionner sans que le texte se décale.
   Pas de bouton d'actualisation : on ferme et on rouvre. */
function logBigBuild(){const lg=ET.G&&ET.G.log||[],blocs=[];
  for(const e of lg){const b=blocs[blocs.length-1];if(b&&b.t===e.t)b.ev.push(e);else blocs.push({t:e.t,ev:[e]});}
  mBase.$('lbTxt').innerHTML=blocs.map(b=>`<div class="lgl"><span class="t">T${String(b.t).padStart(3,'0')}</span><span>`+
    b.ev.map((e,k)=>`<span class="ev ${e.c||''}">${e.m}${e.n>1?` ×${e.n}`:''}</span>`+(k<b.ev.length-1?'<span class="sep">║</span>':'')).join('')+'</span></div>').join('');}
function logBigOpen(){if(!ET.G)return;if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();
  logBigBuild();mBase.$('logBig').hidden=false;const t=mBase.$('lbTxt');t.scrollTop=t.scrollHeight;mBase.$('lbClose').focus();}
function logBigClose(){mBase.$('logBig').hidden=true;mBase.$('logPlus').focus();ACC.render();}
mBase.$('logPlus').addEventListener('click',logBigOpen);mBase.$('lbClose').addEventListener('click',logBigClose);
mBase.$('logBig').addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();logBigClose();}ev.stopPropagation();});
mBase.$('logBig').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('logBig'))logBigClose();});
/* ---------- Panneau « En vue » : chaque élément visible, sans répétition ---------- */
ET.ICON={};
/* Barre ASCII : ░ sur toute la largeur, recouvert d'un calque de █ découpé à la largeur exacte (16 novembre 2026).
   Avant, la barre était faite de 20 caractères et la colonne n'en montrait que 14 : le reste était rogné à droite, si
   bien que 70 % de vie remplissait presque toute la largeur visible. La longueur est maintenant un pourcentage, donc
   juste à toute largeur de colonne et à toute taille de police. Le nombre de caractères n'est plus qu'un remplissage :
   il en faut assez pour déborder, le trop-plein est masqué. */
const ABAR_CH=48,MAT_MAX=mDNiveaux.REGLES.MATIERE_MAX;
function asciiBar(v,max){const p=max>0?Math.max(0,Math.min(100,v/max*100)):0;
  return `<span class="ae">${'░'.repeat(ABAR_CH)}</span><span class="af" style="width:${p.toFixed(2)}%">${'█'.repeat(ABAR_CH)}</span>`;}
/* Repère de cadence (25 novembre 2026) : d'un coup d'œil, la vitesse de ce que la créature est en train de faire —
   son coup si elle est au contact, son pas sinon. Trois chevrons pleins = une action toutes les 50 unités de temps,
   donc deux pendant une action normale de la foreuse ; le chevron creux = plus lente qu'elle. */
const CADGL=d=>d<=50?'▸▸▸':d<=75?'▸▸':d<=100?'▸':'▹';
function seenHTML(){
  const ter=new Map(),out=[];
  for(let i=0;i<ET.W*ET.H;i++)if(ET.vis[i]){const v=ET.G.t[i];ter.set(v,(ter.get(v)||0)+1);}
  const near=(a,b)=>Math.hypot(a.x-ET.G.px,a.y-ET.G.py)-Math.hypot(b.x-ET.G.px,b.y-ET.G.py);
  /* Ordre (25 novembre 2026) : d'abord celles qui sont en jeu, dans l'ordre où elles vont agir (leur horloge, o.pret),
     puis les autres par distance. Les calmes restent donc en bas sans sauter d'une ligne à l'autre à chaque action. */
  const ans=[...(ET.G.beasts||[]).filter(b=>ET.vis[mBase.idx(b.x,b.y)]&&!mFaune.beastCache(b)).map(b=>({o:b,sp:mDEspeces.BEASTS[b.sp],ic:'bz'+b.sp+'r',hp:b.hp,st:b.hunt>0?(b.sees?'en chasse':b.search>0?'fouille':'cherche'):'',agg:true,ch:b.hunt>0,
               ouv:mFaune.aOuvrage(b)?(mFaune.ouvrAlerte(b)?'ALERTÉE':'À L’OUVRAGE'):''})),
             ...(ET.G.animals||[]).filter(a=>ET.vis[mBase.idx(a.x,a.y)]).map(a=>({o:a,ouv:mFaune.aOuvrage(a)?(mFaune.ouvrAlerte(a)?'ALERTÉE':'À L’OUVRAGE'):'',sp:mDEspeces.SPECIES[a.sp],ic:'an'+a.sp+'r',hp:a.hp??mGeneration.pvDe(mDEspeces.SPECIES[a.sp]),st:{attack:'attaque',flee:'recule',follow:'suit',hold:'observe',seek:'cherche',search:'fouille'}[a.mode]||'',agg:a.mode==='attack',ch:!!a.mode}))]
    .sort((p,q)=>(p.ch?0:1)-(q.ch?0:1)||(p.ch?(p.o.pret||0)-(q.o.pret||0):near(p.o,q.o)));
  if(ans.length){const max=6;
    const calc=e=>{const tmA=mFaune.terrModDe(e.sp,e.o.x,e.o.y),tmR=mFaune.terrMod(ET.G.px,ET.G.py),me=mFaune.hitChance(mFaune.robotPre(),e.sp.def+tmA),
      them=e.agg?mFaune.hitChance(e.sp.pre,mFaune.robotDef()):null;return {tmA,tmR,me,them};};
    const head='<div class="hd"><span></span><span title="Sa cadence : le nombre d’actions qu’elle fait pendant une action normale de '+ET.NOM_FOREUSE+'"></span><span>Vie</span><span title="Votre chance de le toucher">Toucher</span><span title="Sa chance de vous toucher">Subir</span></div>';
    const ligne=e=>{const pv=mGeneration.pvMax(e.o,e.sp),d=Math.max(Math.abs(e.o.x-ET.G.px),Math.abs(e.o.y-ET.G.py)),c=calc(e);
      const dp=Math.round(mFaune.dpasDe(e.o,e.sp)),dc=mFaune.dcoupDe(e.o,e.sp),cd=d<=1?dc:dp;
      return `<div class="an${e.agg&&e.st?' hunt':''}" title="${e.sp.n}${e.ouv?' · '+e.ouv.toLowerCase():e.st?' · '+e.st:''} · ${d} case${d>1?'s':''} · ${Math.max(0,e.hp)}/${pv} PV · pas ${dp} (${mFaune.motDuree(dp)}), coup ${dc} (${mFaune.motDuree(dc)})"><img src="${ET.ICON[e.ic]||''}" alt="${e.sp.n}"><span class="cad${cd<=50?' vif':''}" title="${cd<=100?'Jusqu’à '+mFaune.cadenceDe(cd).toFixed(mFaune.cadenceDe(cd)%1?1:0)+' action':'Une action toutes les '+(1/mFaune.cadenceDe(cd)).toFixed(1)}${cd<=100?'s par action de '+ET.NOM_FOREUSE+'':' actions de '+ET.NOM_FOREUSE+''}">${CADGL(cd)}</span><span class="hp">${asciiBar(Math.max(0,e.hp),pv)}</span><span class="n" style="color:${mFaune.chanceCol(c.me)}">${c.me} %</span><span class="n" style="color:${c.them==null?'var(--dim)':mFaune.chanceCol(100-c.them)}">${c.them==null?'—':c.them+' %'}</span>${e.ouv==='ALERTÉE'?`<span class="ouv al">${e.ouv}</span>`:''}</div>`;};
    /* « En vue » en deux parties (28 novembre 2026) : d'abord les menaces actives (ferrailleuses alertées comprises), puis, sous
       l'intertitre « À L'OUVRAGE », les ferrailleuses indifférentes, en couleur neutre. */
    const men=ans.filter(e=>e.ouv!=='À L’OUVRAGE'),ouv=ans.filter(e=>e.ouv==='À L’OUVRAGE'),plus=n=>n>0?`<div class="none">+ ${n} autre${n>1?'s':''}</div>`:'';
    const nm=Math.min(men.length,ouv.length?max-Math.min(2,ouv.length):max),no=Math.max(0,Math.min(ouv.length,max-nm));
    out.push('<div class="grp">'+head+men.slice(0,nm).map(ligne).join('')+plus(men.length-nm)
      +(ouv.length?`<div class="ouvhd" title="Ferrailleuses : indifférentes tant qu’on ne les attaque pas et qu’on n’entre pas dans le périmètre de leur épave">À L’OUVRAGE</div>`
        +ouv.slice(0,no).map(e=>ligne(e).replace('<div class="an','<div class="an ouvr')).join('')+plus(ouv.length-no):'')+'</div>');
  }
  // la fiche de la case survolée n'est plus en tête de la liste : elle a son cadre, sous la mini-carte (29 novembre 2026)
  return out.join('')||'<div class="none">Rien en vue.</div>';
}
ET.FICHE_H='';
ACC.side=function side(){
  const st=ET.G.st;

  for(const [t,v,mx,nm] of [['lifeT',st.vie,st.vieMax,'lifeN'],['enT',st.energie,st.energieMax,'enN']]){mBase.$(t).innerHTML=asciiBar(v,mx);
    mBase.$(nm).textContent=Math.floor(v)+'/'+mx;mBase.$(t).setAttribute('aria-valuenow',Math.floor(v));mBase.$(t).setAttribute('aria-valuemax',mx);}
  // jauge de fuel (28 novembre 2026) : alerte sous REGLES.FUEL_ALERTE, « À SEC » à zéro
  if(mBase.$('fuT')){mFaune.fuelInit(st);const f=Math.floor(st.fuel),sec=st.fuel<=0,bas=!sec&&mFaune.fuelAlerte(st);mBase.$('fuT').innerHTML=asciiBar(st.fuel,st.fuelMax);
    mBase.$('fuN').textContent=sec?'À SEC':f+'/'+st.fuelMax;mBase.$('fuT').setAttribute('aria-valuenow',f);mBase.$('fuT').setAttribute('aria-valuemax',st.fuelMax);
    mBase.$('fuRow').classList.toggle('bas',bas);mBase.$('fuRow').classList.toggle('sec',sec);}
  {const b=mBase.$('sprintBtn');b.textContent=ET.G.sprint?'COURSE':'MARCHE';b.classList.toggle('on',!!ET.G.sprint);
    b.setAttribute('aria-pressed',!!ET.G.sprint);}
  // Le sous-menu Statistiques a été retiré le 15 novembre 2026 : les stats sont dans la fenêtre Équipement.
  mInventaire.sacDraw();
  {const E=ET.G.eff||{},l=[];
    // fuel et repos (28 novembre 2026) : « À SEC » tant que la réserve est vide ; « Repos » quand la foreuse vient de passer son tour
    // à l'arrêt et que la vie remonte vite (G.reposT, survieTick)
    if(st.fuel<=0)l.push('<span style="color:var(--life)">À SEC</span>');
    else if(ET.G.reposT===ET.G.turn&&st.vie<st.vieMax)l.push('<span style="color:var(--c2)">Repos</span>');
    if(E.glu>0)l.push(`Englué ${E.glu}`);
    {const sl=mVisionDeplacementForage.SLOW[ET.G.t[mBase.idx(ET.G.px,ET.G.py)]];if(sl)l.push(`Ralenti ×${sl}`);}   // dans l'eau (28 novembre 2026)
    if(E.berserk>0)l.push(`<span style="color:var(--life)">Surrégime ${E.berserk}</span>`);
    if(E.repar&&E.repar.t>0)l.push(`<span style="color:var(--c2)">Réparation ${E.repar.t}</span>`);
    if(E.recharge&&E.recharge.t>0)l.push(`<span style="color:var(--armor)">Recharge ${E.recharge.t}</span>`);if(E.camo>0)l.push(`<span style="color:var(--c3)">Camouflé ${E.camo}</span>`);
    {const bt=Math.max(0,...(ET.G.balises||[]).map(q=>q.t));if(bt>0)l.push(`<span style="color:var(--life)">Balise ${bt}</span>`);
    }/* battements restants (22 novembre 2026) */{const f=ET.G.fum&&ET.G.fum[mBase.idx(ET.G.px,ET.G.py)];
    if(f)l.push(`<span style="color:var(--c1)">Dans la fumée ${f.v}</span>`);}mBase.$('effs').innerHTML=l.join(' · ');}
  // le niveau est revenu le 21 novembre 2026 ; la taille de la carte se règle dans le menu Monde
  // Carte (22 novembre 2026) : niveau, profondeur (raccord avec le compteur des descentes) et taille, puis l'archétype monde et
  // l'archétype bâti, sans étiquette. Remplace la ligne du niveau qui était en haut de la colonne.
  // G.amb n'est pas toujours un texte (banc de combat)
  {const n=ET.G.niv||1,p=mForage.profNiv(n),[am,ab]=ET.G.archM?[ET.G.archM,ET.G.archB]:typeof ET.G.amb==='string'?ET.G.amb.split(' · '):[];
    mBase.$('cProf').textContent=`Niveau ${n} · ${p?'−'+p:0} m · ${ET.W}×${ET.H}`;mBase.$('cMonde').textContent=am||'Personnalisé';
      mBase.$('cBati').textContent=ab||'Personnalisé';}
  // Matière sur 300 (29 novembre 2026) : jauge en couleur accent, chiffre « réserve/300 » ; plafond appliqué par matierePlus (00-base)
  {const m=ET.G.st.matiere||0;mBase.$('matT').innerHTML=asciiBar(m,MAT_MAX);mBase.$('matN').textContent=m+'/'+MAT_MAX;
    mBase.$('matT').setAttribute('aria-valuenow',m);mBase.$('matT').setAttribute('aria-valuemax',MAT_MAX);}
  // statistiques de la foreuse dans le sous-menu « Stats » (25 novembre 2026) : les mêmes valeurs que la fenêtre Équipement, terrain compris
  if(typeof mInventaire.INV_STATS!=='undefined'&&ET.G.inv){const A=mFaune.eqDe('arme')||null,B=mFaune.eqDe('armure')||null;
    // sans VIE ni ÉNER : les deux barres du haut les donnent déjà (retirées le 25 novembre 2026)
    // ordre demandé le 26 novembre 2026, indépendant de celui de la fenêtre Équipement
    const lib=Object.fromEntries(mInventaire.INV_STATS);
    let h=HSTATS_ORDRE.filter(k=>lib[k]).map(k=>{const l=lib[k],c=mInventaire.statVal(k,ET.G.st,A,B,0);
      return `<span tabindex="0" data-k="${k}" aria-describedby="stip"><i>${l}</i> <b>${c[1]??c[0]}${k==='crit'?' %':''}</b></span>`;}).join('');
    // réécrit seulement s'il change : sinon l'encadré survolé serait remplacé à chaque battement et l'infobulle sauterait
    // TIR (29 novembre 2026) : les dégâts de l'arme de tir, à la place de la ligne CANON qui était sous les boutons
    // ÉVEIL (chantier Terminaux, 30 novembre 2026) : compatibilité du code de l'unité avec le noyau, +1 % par liaison
    h+=`<span title="ÉVEIL : compatibilité du code de l’unité avec le noyau. +1 % à chaque liaison (terminal, antenne)."><i>ÉVEIL</i> <b>${(ET.G.st.compat||0)} %</b></span>`;
    if(typeof mTir.tirDegs==='function'){const [a,b]=mTir.tirDegs(mTir.tirArme());h+=`<span title="Dégâts de l’arme de tir en cours"><i>TIR</i> <b>${a}-${b}</b></span>`;}
    if(h!==ET.HSTATS_H&&mBase.$('hstats')){ET.HSTATS_H=h;mBase.$('hstats').innerHTML=h;}if(typeof mInventaire.stipMaj==='function')mInventaire.stipMaj();}   // avalée par le commentaire depuis le 16 novembre 2026 : la matière ne s'affichait plus
  if(!mBase.$('inventaire').hidden)mInventaire.invDraw();
  if(mBase.$('fenNom'))mBase.$('fenNom').textContent=ET.NOM_FOREUSE;   // titre de la fenêtre de la foreuse (son numéro d'unité)
  mBase.$('msg').innerHTML=seenHTML();
  // fiche de la case visée (28 novembre 2026) : inspection, phaseur, visée d'une capsule ; réécrite seulement si elle change
  // Cadre « Inspection » sous la mini-carte (29 novembre 2026) : la case visée (inspection, phaseur, tir, capsule), sinon la
  // case survolée ; rien ne disparaît plus de la colonne pendant la visée.
  {const vc=mSouris.viseCible()||(ET.HOV&&!mSouris.busy()?ET.HOV:null),f=mBase.$('fiche');f.hidden=!vc;mBase.$('ficheVide').hidden=!!vc;
    const h=vc?mSouris.inspectHTML(vc):'';if(h!==ET.FICHE_H){ET.FICHE_H=h;f.innerHTML=h;}}
  ACC.logDraw();
};
/* Journal du bas (22 novembre 2026) : il défile (molette, barre) pour relire les messages plus anciens. Il n'est refait que
   quand il change ; un nouveau message le ramène tout en bas, sinon on reste là où on lisait. */
ET.LOG_SIG='',ET.LOG_LI=[];
const LOG_PAS=.13,LOG_SOMBRE=.4;   // un tour s'assombrit de LOG_PAS par tour d'âge, sans descendre sous LOG_SOMBRE
function logDraw(){const lg=ET.G.log||[],L=lg[lg.length-1],nouveau=`${lg.length}|${L?L.m+L.n+L.t:''}`,sig=nouveau+'|'+ET.G.turn;
  if(sig===ET.LOG_SIG)return;
  const el=mBase.$('log'),bas=!ET.LOG_SIG||ET.LOG_SIG.slice(0,ET.LOG_SIG.lastIndexOf('|'))!==nouveau,top=el.scrollTop;ET.LOG_SIG=sig;
  /* Un bloc par tour (26 novembre 2026) : le numéro de tour écrit **une seule fois**, à gauche, et tous les
     événements de ce tour à sa droite, dans l'ordre où ils sont arrivés. Les tours passés s'assombrissent avec
     l'âge jusqu'à un plancher : le tour en cours reste franc, les anciens s'effacent sans disparaître. */
  const blocs=[];
  for(const e of lg){const b=blocs[blocs.length-1];if(b&&b.t===e.t)b.ev.push(e);else blocs.push({t:e.t,ev:[e]});}
  const S=blocs.map((b,i)=>{const op=Math.max(LOG_SOMBRE,1-(blocs.length-1-i)*LOG_PAS);
    return `<li class="tour${b.t===ET.G.turn?' new':''}" style="opacity:${op.toFixed(2)}">`+
      `<span class="t">T${String(b.t).padStart(3,'0')}</span><span class="evs">`+
      /* Les messages d'un tour se suivent sur la MÊME ligne, séparés par ║ (26 novembre 2026). Chaque message est
         une boîte en ligne : il passe à la ligne suivante **en entier** s'il ne tient pas au bout de celle-ci, et il
         n'est coupé que s'il est à lui seul plus large que la colonne. Le séparateur est collé à la fin du message
         qu'il suit, pour ne jamais se retrouver seul en début de ligne. */
      b.ev.map((e,k)=>`<span class="ev ${e.c||''}">${e.m}${e.n>1?`<span class="x">×${e.n}</span>`:''}`+
        (k<b.ev.length-1?'<span class="sep">║</span>':'')+'</span>').join('')+
      '</span></li>';});
  /* Seuls les tours qui ont changé sont refaits (26 novembre 2026) : avant, les 200 messages étaient reconstruits à
     chaque tour, alors que seuls les derniers changent (nouveaux messages, assombrissement). Même texte, même page. */
  const O=ET.LOG_LI,li=el.children;
  if(li.length!==O.length)el.innerHTML=S.join('');
  else{const n=Math.min(O.length,S.length);for(let i=0;i<n;i++)if(O[i]!==S[i])li[i].outerHTML=S[i];
    for(let i=O.length-1;i>=S.length;i--)li[i].remove();
    if(S.length>n)el.insertAdjacentHTML('beforeend',S.slice(n).join(''));}
  ET.LOG_LI=S;
  el.scrollTop=bas?el.scrollHeight:top;}


/* ---------- Commandes ---------- */
const KEYS={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0],z:[0,-1],s:[0,1],q:[-1,0],d:[1,0],
  a:[-1,-1],e:[1,-1],w:[-1,1],c:[1,1],   // ↗ est revenue sur E le 15 novembre 2026 au soir : c'est T qui ouvre l'équipement
  '8':[0,-1],'2':[0,1],'4':[-1,0],'6':[1,0],'7':[-1,-1],'9':[1,-1],'1':[-1,1],'3':[1,1]};
addEventListener('keydown',ev=>{
  if(ET.SELCAM)mSouris.selStop();   // le défilement du sélecteur à la souris cesse à la première touche
  if(ET.INTRO){ev.preventDefault();if(ev.key==='Escape'||ev.key===' '||ev.key==='Enter')mIntro.skipIntro();return;}
  // mini-jeu : seul Échap passe (cela coûte de la vie)
  if(ET.FORAGE){ev.preventDefault();if(ev.key==='Escape'||(!ET.FORAGE.jeu&&(ev.key===' '||ev.key==='Enter')))mForage.skipForage();return;}
  // F9 (23 novembre 2026 ; avant, la cinématique de forage, qu'on lance aussi par NIV2 et NIV3) : un exemplaire de chaque
  // consommable dans l'inventaire, déjà identifié, dans la limite des 20 places
  if(ev.key==='F9'){ev.preventDefault();if(ET.G&&!ET.G.over)mObjets.f9Consos();return;}
  // F6 (24 novembre 2026) : enregistre tout dans l'artefact — bestiaire, tuiles, palettes, stats, LIFE, Monde, objets, artefacts
  if(ev.key==='F6'){ev.preventDefault();saveSettings(mBase.$('palSave'),mBase.$('palMsg'),true);return;}
  // F11 (29 novembre 2026) : le vrai plein écran du jeu, comme le bouton PLEIN ÉCRAN (Lab → Interface)
  if(ev.key==='F11'){ev.preventDefault();if(mBase.$('pleinBtn'))mBase.$('pleinBtn').click();return;}
  if(mBase.$('uiMenu')&&!mBase.$('uiMenu').hidden){if(ev.key==='Escape'){ev.preventDefault();mCadres.uiFerme();}return;}
  if(!mBase.$('inventaire').hidden){mInventaire.invKey(ev);return;}
  // navigation au clavier dans le sous-menu Inventaire
  if(ET.SAC_NAV&&mBase.$('overlay').hidden&&ev.target.tagName!=='INPUT'){if(mInventaire.sacKey(ev))return;}
  if(!mBase.$('monde').hidden){if(ev.key==='Escape'){ev.preventDefault();mReglages.mondeClose();}return;}
  if(!mBase.$('faune').hidden){if(ev.key==='Escape'){ev.preventDefault();mLab.lifeClose();}return;}
  if(!mBase.$('fabric').hidden){mFabricateur.fabKey(ev);return;}
  if(!mBase.$('terminal').hidden){mTerminaux.termKey(ev);return;}
  if(!mBase.$('jdb').hidden){mJournal.jnKey(ev);return;}   // journal de bord (14k)
  if(!mBase.$('artefacts').hidden){if(ev.key==='Escape'){ev.preventDefault();mArtefacts.closeArtefacts();}return;}
  if(!mBase.$('groupes').hidden){if(ev.key==='Escape'){ev.preventDefault();mGroupes.closeGroupes();}return;}
  if(!mBase.$('discretion').hidden){if(ev.key==='Escape'){ev.preventDefault();mGeneration.closeDisc();}return;}
  if(!mBase.$('bestiary').hidden){if(ev.key==='Escape'){ev.preventDefault();mGeneration.closeBest();}return;}
  if(!mBase.$('viseurs').hidden){if(ev.key==='Escape'){ev.preventDefault();mEditeurTuiles.closeCur();}return;}
  if(!mBase.$('overlay').hidden||ev.ctrlKey||ev.metaKey||ev.altKey||ev.target.tagName==='INPUT')return;const k=ev.key.toLowerCase();
  /* Visée longue du phaseur (26 novembre 2026) : la foreuse est démontée, le viseur traverse toute la carte et la vue le suit.
     Shift accélère de cinq cases, comme le mode carte. Rien d'autre ne répond tant qu'elle n'est pas reformée. */
  if(ET.PHASE){ev.preventDefault();
    if(KEYS[k]){const st=ev.shiftKey?5:1;mObjets.phaseVers(ET.PHASE.x+KEYS[k][0]*st,ET.PHASE.y+KEYS[k][1]*st);mObjets.phaseDefile(1);}
    else if(k==='enter'||k===' ')mObjets.phaseOk();
    else if(k==='escape')mObjets.phaseRetour();
    return;}
  if(ET.VISEE){ev.preventDefault();                                  // visée d'une charge sismique : rien d'autre ne répond
    if(KEYS[k])mInventaire.viseeVers(ET.VISEE.x+KEYS[k][0],ET.VISEE.y+KEYS[k][1]);
    else if(k==='enter'||k===' ')mInventaire.viseeOk();
    else if(k==='escape')mInventaire.viseeStop('Charge sismique annulée.');
    return;}
  if(ET.TIR){ev.preventDefault();                                    // visée de l'arme de tir (14m) : rien d'autre ne répond
    if(KEYS[k])mTir.tirVers(ET.TIR.x+KEYS[k][0],ET.TIR.y+KEYS[k][1]);
    else if(k==='tab')mTir.tirCycle(ev.shiftKey?-1:1);
    else if(k==='enter'||k===' '||k==='g')mTir.tirOk();
    else if(k==='escape')mTir.tirStop('Tir annulé.');
    return;}
  if(ET.TRAV||ET.REST||ET.EXPL){if(!['shift','control','alt','meta'].includes(k)){ev.preventDefault();mSouris.stopTravel('Trajet interrompu.');
    mSouris.stopRest('Repos interrompu.');mSouris.stopExplore('Exploration interrompue.');}return;}
  if(k==='v'){ev.preventDefault();toggleVision();return;}
  if(ET.INSPECT){ev.preventDefault();
    if(KEYS[k]){const st=ev.shiftKey?5:1;mSouris.moveInspect(KEYS[k][0]*st,KEYS[k][1]*st);}
    else if(k==='enter'||k===' '){const t=ET.HOV;mSouris.setInspect(false);ET.HOV=t;mSouris.goTo(t.x,t.y);}
    else if(k==='x'||k==='escape')mSouris.setInspect(false);
    else if(k==='b')toggleFog();
    return;}
  if(k==='x'){ev.preventDefault();mSouris.setInspect(true);return;}
  // reprise du pilotage au clavier : le viseur disparaît jusqu'au prochain mouvement de souris
  if(ET.HOV&&!['shift','control','alt','meta'].includes(k)){ET.HOV=null;ACC.render();}
  if(k==='m'){ev.preventDefault();setFreeCam(!ET.freeCam);return;}
  if(ev.key==='!'){ev.preventDefault();toggleSound();return;}
  // attendre reste possible en mode carte (22 novembre 2026, pour les essais) : la vue ne bouge pas
  if(ET.freeCam&&(k===' '||ev.code==='Numpad5'||(k==='5'&&!ev.code.startsWith('Numpad'))||k==='.')){ev.preventDefault();mVisionDeplacementForage.waitTurn();return;}
  if(ET.freeCam){if(KEYS[k]){ev.preventDefault();const st=ev.shiftKey?5:2;panCam(KEYS[k][0]*st,KEYS[k][1]*st);
    }else if(k==='escape'){ev.preventDefault();setFreeCam(false);}else if(k==='b'){ev.preventDefault();toggleFog();}return;}
  if(KEYS[k]){ev.preventDefault();ACC.tryMove(...KEYS[k]);}else if(k==='f'){ev.preventDefault();mVisionDeplacementForage.askDrill();
    }else if(k==='b'){ev.preventDefault();toggleFog();}else if(k==='r'){ev.preventDefault();mVisionDeplacementForage.toggleSprint();
    }else if(k==='p'){ev.preventDefault();mSouris.startRest();}else if(k==='t'){ev.preventDefault();mInventaire.invToggle();
    }else if(k==='j'){ev.preventDefault();mJournal.jnOuvre();   // journal de bord (14k, 28 novembre 2026)
    }else if(k==='i'){ev.preventDefault();mInventaire.sacNav(true);}else if(k==='o'){ev.preventDefault();mSouris.startExplore();
    }else if(k==='g'){ev.preventDefault();mTir.tirStart();   // arme de tir (14m, 28 novembre 2026)
    }else if(k===' '||k==='5'||k==='.'||ev.code==='Numpad5'){ev.preventDefault();mVisionDeplacementForage.waitTurn();}
});
mBase.$('pad').addEventListener('click',ev=>{const b=ev.target.closest('button[data-d]');if(!b||!mBase.$('overlay').hidden)return;const [dx,dy]=b.dataset.d.split(',').map(Number);if(ET.freeCam)panCam(dx*2,dy*2);else ACC.tryMove(dx,dy);});
mBase.$('waitPad').onclick=mVisionDeplacementForage.waitTurn;
mBase.$('restPad').onclick=()=>{if(mBase.$('overlay').hidden)mSouris.startRest();};
mBase.$('restBtn').onclick=()=>{mBase.$('restBtn').blur();if(mBase.$('overlay').hidden)mSouris.startRest();};
mBase.$('explBtn').onclick=()=>{mBase.$('explBtn').blur();if(mBase.$('overlay').hidden)mSouris.startExplore();};
mBase.$('sprintBtn').onclick=()=>{if(mBase.$('overlay').hidden)mVisionDeplacementForage.toggleSprint();};
mBase.$('bestBtn').onclick=mGeneration.openBest;
mBase.$('discBtn').onclick=mGeneration.openDisc;
/* ---------- Enregistrement des réglages (base de l'artefact, lisible par Claude) ---------- */
ET.DB=null;
// À l'ouverture, les réglages enregistrés en base sont rechargés (même d'un autre appareil)
function applySaved(d){
  const num=v=>typeof v==='number'&&isFinite(v);
  // document d'une version plus ancienne : chaque partie passe une fois par ses conversions (00r-reglages-joueur.js)
  const V=mReglagesJoueur.REGL_VERSION,v=d.v|0,ctx={le:Date.parse(d.enregistreLe)||0},
    part=(nom,brut,courant)=>v<V?mReglagesJoueur.reglMonte(nom,brut,v,ctx):courant;
  mGeneration.bestRecoit(part('best',d.bestiaire,d.bestiaire?{val:d.bestiaire,code:d.bestiaireCode}:null));
  mGeneration.coupBorne();mGeneration.saveBest();   // coup 100 au moins (07-generation)
  if(num(d.discretion))mVisionDeplacementForage.setStealthBase(d.discretion);
  if(d.artefacts){ET.ARTEFACTS=mArtefacts.artefactsSains(d.artefacts);mArtefacts.saveArtefacts();}
  {const it=part('items',d.items,d.items?{val:d.items,code:d.itemsCode}:null);if(it){mObjets.itemsRecoit(it);mObjets.saveItems();}}
  // les anciennes intensités par espèce (d.intensite) ne sont plus lues
  if(d.niveaux)mLab.labRecoit(d.niveaux);   // briques, mécaniques, histoire de chaque niveau (LIFE, chantier Lab)
  if(d.groupes){const g=mGroupes.groupesSains(part('groupes',d.groupes,d.groupes));if(g){ET.GROUPES=g;mGroupes.saveGroupes();}}
  {const mo=part('mondes',d.mondes,d.mondes);if(mo&&typeof mo==='object'){ET.MONDES=Object.assign({},ET.MONDES,mo);mReglages.saveMondes();}}
  if(d.generation){const g=d.generation;mDRecettes.GEN_LBL.forEach(([k])=>{if(num(g[k]))ET.GEN[k]=0;});
    mDRecettes.GEN_LBL.forEach(([k])=>{if(num(g[k]))mReglages.setGen(k,g[k],true);});
    if(mDRecettes.METHODS.some(m=>m[0]===g.methode)){ET.GEN.methode=g.methode;mBase.$('gm').value=g.methode;}
    if(num(g.remplissage))mReglages.setCA('remplissage',g.remplissage,35,70);if(num(g.iterations))mReglages.setCA('iterations',g.iterations,1,10);
      mReglages.caState();mReglages.saveGen();}
  // par rang et non par nom : le nom d'une palette est modifiable depuis le 24 novembre 2026
  if(d.palette&&Array.isArray(d.palette.palettes)){d.palette.palettes.forEach((pp,k)=>{const t=mPalette.PRESETS[k]||mPalette.PRESETS.find(x=>x.n===pp.nom);if(!t)return;
      if(Array.isArray(pp.couleurs)&&pp.couleurs.length===mPalette.PAL_N)t.c=pp.couleurs.slice();
      if(typeof pp.nom==='string'&&pp.nom.trim())t.n=pp.nom;});
    mIntro.savePresets();mIntro.usePreset(ET.PRESET_ACTIVE);}   // la palette active enregistrée n'est pas reprise : départ sur Braise (28 novembre 2026)
  // banque de modules (Lab → Modules, 24 novembre 2026)
  if(d.modules&&typeof mModules.modulesApplique==='function'){mModules.modulesApplique(d.modules);mModules.saveModules();}
  if(d.tuiles&&typeof d.tuiles==='object'){ET.TILE_OV={};
    for(const k in d.tuiles)if(mTuilesEditables.PAT_ORIG[k]&&mTuilesEditables.validTile(d.tuiles[k],k))ET.TILE_OV[k]=d.tuiles[k].slice();mTuilesEditables.saveTiles();
    mTuilesEditables.commitTileBase();mTuilesEditables.buildTiles();}
}
(window.claude&&window.claude.use?window.claude.use('db'):Promise.resolve(null)).then(async d=>{ET.DB=d;
  if(!ET.DB)return;
  try{const snap=await ET.DB.doc('reglages/courant').get();if(snap.exists){const data=snap.data(),dbT=Date.parse(data.enregistreLe)||0;
    let localT=0;try{localT=+localStorage.getItem('np-maj')||0;}catch(e){}
    if(dbT>=localT){ET.APPLYING=true;try{applySaved(data);}finally{ET.APPLYING=false;}try{localStorage.setItem('np-maj',String(dbT));}catch(e){}}
    ACC.render();}}
  catch(e){}}).catch(()=>{});
// Bouton « Enregistrer » du Tile editor : envoie tuiles et réglages dans la base de l'artefact (Claude peut ensuite les lire et les adopter)
// b, m : bouton et zone de message (Tile editor par défaut, ou Bestiaire)
async function saveSettings(b,m,journal){b=b instanceof HTMLElement?b:mBase.$('saveBtn');m=m||mBase.$('saveMsg');
  if(!ET.DB||!b)return;b.disabled=true;b.textContent='Enregistrement…';m.className='saved';m.textContent='';
  const best={};mGeneration.BEST_LIST().forEach(e=>{best[e.key]={nom:e.o.n};mGeneration.BFIELDS.forEach(([f])=>best[e.key][f]=e.o[f]);});
  const data={v:mReglagesJoueur.REGL_VERSION,enregistreLe:new Date().toISOString(),bestiaire:best,bestiaireCode:mGeneration.BEST_DEF,itemsCode:mObjets.ITEMS_DEF,discretion:ET.STEALTH_BASE,groupes:JSON.parse(JSON.stringify(ET.GROUPES)),niveaux:mLab.labEtat(),
    artefacts:JSON.parse(JSON.stringify(ET.ARTEFACTS)),items:mObjets.itemsEtat(),generation:Object.assign({},ET.GEN),
    mondes:JSON.parse(JSON.stringify(ET.MONDES)),
    planete:{largeur:ET.W,hauteur:ET.H},robot:ET.G&&ET.G.st?Object.assign({},ET.G.st):null,
    palette:{active:mPalette.PRESETS[ET.PRESET_ACTIVE].n,palettes:mPalette.PRESETS.map(p=>({nom:p.n,couleurs:p.c.slice()}))},
    tuiles:Object.assign({},ET.TILE_OV),modules:typeof mModules.modulesEtat==='function'?mModules.modulesEtat():null};
  try{await ET.DB.doc('reglages/courant').set(data);mTuilesEditables.commitTileBase();try{localStorage.setItem('np-maj',String(Date.parse(data.enregistreLe)));
    }catch(e){}if(!mBase.$('viseurs').hidden)mEditeurTuiles.drawCurEd();const t=new Date();m.className='saved ok';
    m.textContent=`Réglages enregistrés à ${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}.`;
    if(journal)try{mGeneration.sayMore(m.textContent,'good');ACC.render();}catch(e){}}
  catch(e){m.className='saved err';m.textContent=e&&e.code==='invalid_argument'?'Vous n’avez pas le droit d’enregistrer sur cette page.':'Échec de l’enregistrement. Réessayez dans un instant.';}
  if(journal&&/err/.test(m.className))try{mGeneration.sayMore(m.textContent,'warn');ACC.render();}catch(e){}
  b.disabled=false;b.textContent='Enregistrer';}
mBase.$('saveBtn').onclick=()=>saveSettings();
mBase.$('bestSave').onclick=()=>saveSettings(mBase.$('bestSave'),mBase.$('bestMsg'));
mBase.$('grSave').onclick=()=>saveSettings(mBase.$('grSave'),mBase.$('grMsg'));
mBase.$('lfSave').onclick=()=>saveSettings(mBase.$('lfSave'),mBase.$('lfMsg'));   // même enregistrement, depuis la fenêtre LIFE (21 novembre 2026)
mBase.$('bestClose').onclick=mGeneration.closeBest;
mBase.$('discClose').onclick=mGeneration.closeDisc;
mBase.$('discretion').addEventListener('click',e=>{if(e.target===mBase.$('discretion'))mGeneration.closeDisc();});
mBase.$('discList').addEventListener('change',e=>{const t=e.target;
  if(t.id==='bf-stealth'){mVisionDeplacementForage.setStealthBase(+t.value||0);mVisionDeplacementForage.turnStealth();ACC.side();ACC.render();mGeneration.buildDisc();mBase.$('bf-stealth').focus();}});
mBase.$('discReset').onclick=()=>{mVisionDeplacementForage.setStealthBase(10);mVisionDeplacementForage.turnStealth();ACC.side();ACC.render();mGeneration.buildDisc();};
mBase.$('bestiary').addEventListener('click',e=>{if(e.target===mBase.$('bestiary'))mGeneration.closeBest();});
mBase.$('bestList').addEventListener('change',e=>{const t=e.target;
  if(!t.dataset||!t.dataset.f)return;const ent=mGeneration.BEST_LIST().find(x=>x.key===t.dataset.k),fd=mGeneration.BFIELDS.find(x=>x[0]===t.dataset.f);
  const v=Math.max(fd[2],Math.min(fd[3],Math.round(+t.value||0)));t.value=v;ent.o[t.dataset.f]=v;
  // PV baissés : seules les créatures de CETTE espèce sur la carte sont ramenées au nouveau maximum (22 novembre 2026 ; avant,
  // toutes les créatures l'étaient — baisser les PV du drone à 6 mettait les broyeurs à 6)
  if(t.dataset.f==='pv'&&ET.G){for(const a of ET.G.animals||[])if(mDEspeces.SPECIES[a.sp]===ent.o&&a.hp>v)a.hp=v;
    for(const b of ET.G.beasts||[])if(mDEspeces.BEASTS[b.sp]===ent.o&&b.hp>v)b.hp=v;}
  mGeneration.saveBest();});
mBase.$('bestReset').onclick=()=>{mGeneration.BEST_LIST().forEach(e=>Object.assign(e.o,mGeneration.BEST_DEF[e.key]));mGeneration.saveBest();mGeneration.buildBest();};
const saveSnd=()=>{try{localStorage.setItem('np-son',JSON.stringify(ET.SND));}catch(e){}};
function toggleSound(){ET.SND.on=!ET.SND.on;saveSnd();mGeneration.say(ET.SND.on?'Son activé.':'Son coupé.','info');if(ET.SND.on){mSons.unlock();mSons.SFX.spot();}ACC.render();}
function toggleVision(){ET.SHOWVIS=!ET.SHOWVIS;mGeneration.say(ET.SHOWVIS?'Portée de discrétion affichée.':'Portée de discrétion masquée.','info');ACC.render();}
function toggleFog(){ET.fog=!ET.fog;try{localStorage.setItem('np-fog',ET.fog?'on':'off');
  }catch(e){}mGeneration.say(ET.fog?'Brouillard de guerre activé.':'Brouillard de guerre désactivé.','info');ACC.render();}
mBase.$('fd-carte').addEventListener('toggle',()=>{if(ET.G)ACC.render();});   // la mini-carte se dessine à l'ouverture
// « Stats » (26 novembre 2026) s'ouvre de lui-même la première fois : ces valeurs étaient visibles sans repli avant
['fd-sac','fd-carte','fd-stats','fd-pal','fd-lab','fd-ctrl'].forEach(id=>{const d=mBase.$(id);
  try{const v=localStorage.getItem('np-'+id);d.open=v?v==='open':!['fd-lab','fd-pal','fd-ctrl'].includes(id);}catch(e){}   // ouverts d'origine, sauf Lab, Palette, Contrôles (29 novembre 2026)
  d.addEventListener('toggle',()=>{try{localStorage.setItem('np-'+id,d.open?'open':'closed');}catch(e){}});});
// REGEN : les réglages du menu Monde tels quels, taille comprise (28 novembre 2026 ; avant : la taille du niveau)
mBase.$('restart').onclick=e=>{e.preventDefault();e.stopPropagation();mSons.unlock();mSons.SFX.start();mGeneration.newGame();ET.started=true;
  mBase.$('overlay').hidden=true;ACC.render();};
/* Plein écran (26 novembre 2026) : le bouton met toute la page en plein écran, ou en sort. Dans l'artefact claude.ai, la page
   est dans un cadre : si le site hôte ne l'autorise pas, le navigateur refuse, et le journal le dit (ouvrir alors l'artefact
   dans un onglet à part, ou passer le navigateur en plein écran avec F11). Le jeu se redimensionne seul (resize). */
{const pb=mBase.$('pleinBtn'),dedans=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const maj=()=>{pb.textContent=dedans()?'QUITTER LE PLEIN ÉCRAN':'PLEIN ÉCRAN';};
  pb.addEventListener('click',e=>{e.currentTarget.blur();const d=document,el=d.documentElement;
    if(dedans()){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return;}
    const f=el.requestFullscreen||el.webkitRequestFullscreen;
    const refus=()=>{if(ET.G)mGeneration.say('Plein écran refusé par la page qui contient le jeu : ouvrez-le dans un onglet à part, ou appuyez sur F11.','info');};
    if(!f||!(d.fullscreenEnabled||d.webkitFullscreenEnabled)){refus();return;}
    try{const p=f.call(el);if(p&&p.catch)p.catch(refus);}catch(er){refus();}});
  for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,()=>{maj();setTimeout(()=>{mRendu.resize();},60);});}
return {HSTATS_ORDRE,setFreeCam,panCam,miniCell,miniMove,miniEnd,MINI_FOND,logBigBuild,logBigOpen,logBigClose,ABAR_CH,MAT_MAX,asciiBar,CADGL,seenHTML,LOG_PAS,LOG_SOMBRE,KEYS,applySaved,saveSettings,saveSnd,toggleSound,toggleVision,toggleFog};
});
