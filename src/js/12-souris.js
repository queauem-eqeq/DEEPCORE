NP.module('souris',function(NP,ET,ACC){
const mDNiveaux=NP.m.dNiveaux;
const mDObjets=NP.m.dObjets;
const mDEspeces=NP.m.dEspeces;
Object.assign(NP.m.souris,{occupant,findPath,getPath,drawPath,goTo,stopTravel,attaquee,travelEvent,travelStep,exploreScan,exploreEvent,stopExplore,startExplore,exploreStep,restEvent,startRest,stopRest,restStep,setInspect,moveInspect,selStop,selTick,selSouris,inspectHTML});
const mReglages=NP.m.reglages,mBase=NP.m.base,mRendu=NP.m.rendu,mFaune=NP.m.faune,mGeneration=NP.m.generation,mObjets=NP.m.objets,mVisionDeplacementForage=NP.m.visionDeplacementForage,mSons=NP.m.sons,mTuiles=NP.m.tuiles,mInterface=NP.m.interface,mInventaire=NP.m.inventaire,mTir=NP.m.tir,mAstroport=NP.m.astroport;
// icône d'œil (pixel art) de la fiche de survol : risque d'être repéré par un ennemi calme
const EYE_SVG='<svg class="eyeic" viewBox="0 0 11 7" width="22" height="14" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 0h5v1H3zM1 1h2v1H1zM8 1h2v1H8zM0 2h1v3H0zM10 2h1v3h-1zM1 5h2v1H1zM8 5h2v1H8zM3 6h5v1H3zM4 2h3v3H4z"/></svg>';
/* ---------- Souris, inspection et déplacement automatique (inspirés de Brogue) ---------- */
ET.HOV=null,ET.INSPECT=false,ET.TRAV=null,ET.lastPT='mouse',ET.PC={k:'',p:null};
// pendant la visée longue du phaseur la foreuse est démontée : aucune action ne doit partir (26 novembre 2026)
const busy=()=>!ET.G||!!ET.G.over||ET.drilling||!!ET.PHASE||!!ET.TIR||!mBase.$('overlay').hidden;   // TIR : visée de l'arme de tir (14m)
// créature visible sur une case (les animaux cachés par le brouillard ne bloquent pas le tracé)
function occupant(x,y){const seenHere=!ET.fog||ET.vis[mBase.idx(x,y)];if(!seenHere)return null;const b=mFaune.beastAt(x,y);
  return (b&&!mFaune.beastCache(b)?b:null)||mFaune.animalAt(x,y)||null;}
// Plus court chemin (Dijkstra, 8 directions) sur les cases connues ; l'eau profonde est évitée autant que possible.
// La destination peut être une créature ou une roche : la dernière étape devient alors un coup de foreuse.
// explore : les cases jamais vues sont supposées franchissables (coût uniforme, sans regarder ce qu'elles cachent) ;
// la foreuse avance vers une destination dans le brouillard et recalcule sa route à chaque pas
function findPath(tx,ty,explore){
  if(tx<0||ty<0||tx>=ET.W||ty>=ET.H||(tx===ET.G.px&&ty===ET.G.py))return null;const ti=mBase.idx(tx,ty),v=ET.G.t[ti],tUnk=ET.fog&&!ET.G.seen[ti];
  if(tUnk&&!explore)return null;if(!tUnk&&v===mBase.CHASM)return null;
  if(!tUnk&&(v===mBase.ROCK||v===mBase.MOUNT)&&(tx===0||ty===0||tx===ET.W-1||ty===ET.H-1))return null;
  const N=ET.W*ET.H,dist=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),hp=mGeneration.heap(),s0=mBase.idx(ET.G.px,ET.G.py);dist[s0]=0;hp.push(s0,0);
  while(hp.size){const [d,c]=hp.pop();if(d>dist[c])continue;if(c===ti)break;const x=c%ET.W,y=(c/ET.W)|0;
    // coin connu seulement
    for(const [dx,dy] of mBase.DIRS){const a=x+dx,b=y+dy;if(a<0||b<0||a>=ET.W||b>=ET.H)continue;const j=mBase.idx(a,b);
      if(!mGeneration.diagOk(x,y,dx,dy)&&(!ET.fog||(ET.G.seen[mBase.idx(x+dx,y)]&&ET.G.seen[mBase.idx(x,y+dy)])))continue;
      const unk=ET.fog&&!ET.G.seen[j];
      if(j!==ti&&(unk?!explore:(mGeneration.blocks(ET.G.t[j])||occupant(a,b))))continue;
      const w=ET.G.t[j],nd=d+(dx&&dy?1.001:1)+(unk?.3:w===mBase.DEEP?6:w===mBase.LIQ?.4:0);
      if(nd<dist[j]){dist[j]=nd;prev[j]=c;hp.push(j,nd);}}}
  if(dist[ti]===Infinity)return null;
  const p=[];for(let c=ti;c!==s0;c=prev[c])p.push([c%ET.W,(c/ET.W)|0]);return p.reverse();}
function getPath(){if(!ET.HOV||!ET.G)return null;const k=[ET.HOV.x,ET.HOV.y,ET.G.turn,ET.G.px,ET.G.py,ET.fog,ET.G.t[mBase.idx(ET.HOV.x,ET.HOV.y)]].join();
  if(ET.PC.k!==k){ET.PC.k=k;ET.PC.p=findPath(ET.HOV.x,ET.HOV.y)||findPath(ET.HOV.x,ET.HOV.y,true);}return ET.PC.p;}
// Trajet : un petit rond blanc en pixel art (4 × 4 pixels de tuile) au centre de chaque case intermédiaire,
// rien sur la case du viseur (trajet en cours, sinon trajet vers la case survolée)
const PATH_DOT=mReglages.curCanvas(Array.from({length:16},(_,y)=>y===6||y===9?'.......ww.......':y===7||y===8?'......wwww......':'................'));
function drawPath(){const p=ET.PHASE?mObjets.phaseLigne():ET.TRAV?ET.TRAV.path.slice(ET.TRAV.i):(ET.HOV&&!busy()?getPath():null);if(!p||!p.length)return;   // phaseur (28 novembre 2026) : même pointillé, en ligne droite
  mRendu.ctx.globalAlpha=.7;
  for(const [x,y] of p){if(!ET.PHASE&&ET.HOV&&x===ET.HOV.x&&y===ET.HOV.y)continue;mRendu.ctx.drawImage(PATH_DOT,(x-ET.camX)*mBase.S,(y-ET.camY)*mBase.S,mBase.S,mBase.S);}
  mRendu.ctx.globalAlpha=1;}
function goTo(x,y){if(busy())return;const d=Math.max(Math.abs(x-ET.G.px),Math.abs(y-ET.G.py));
  if(d===0){if(mVisionDeplacementForage.siteAt(x,y))mVisionDeplacementForage.askDrill();return;}
  if(d===1){ACC.tryMove(x-ET.G.px,y-ET.G.py);return;}
  const p=findPath(x,y)||findPath(x,y,true);if(!p){mGeneration.say('Destination inaccessible.');mSons.SFX.blocked();ACC.render();return;}
  const seen=new Set();for(const e of [...(ET.G.beasts||[]),...(ET.G.animals||[])])if(ET.vis[mBase.idx(e.x,e.y)])seen.add(e);
  ET.TRAV={path:p,i:0,tx:x,ty:y,explore:p.some(([a,b])=>ET.fog&&!ET.G.seen[mBase.idx(a,b)]),seen,vie:ET.G.st.vie,sec:ET.G.st.secN||0,sites:ET.G.sites.filter(s=>s.seen).length,
    tm:0};travelStep();}
function stopTravel(m){if(!ET.TRAV)return;clearTimeout(ET.TRAV.tm);ET.TRAV=null;if(m)mGeneration.sayMore(m,'warn');ACC.render();}
/* La vie remonte seule depuis le 28 novembre 2026 : « attaquée » se juge par rapport à la vie du pas précédent (T.vie suit),
   et la perte d'un point à sec (G.st.secN, 08-faune) n'est pas une attaque. */
function attaquee(T){const s=ET.G.st.secN||0,v=ET.G.st.vie,r=v<T.vie-(T.sec==null?0:s-T.sec);T.vie=v;T.sec=s;return r;}
// Un pas par tour ; le trajet s'arrête au moindre imprévu
function travelEvent(T){
  if(attaquee(T))return 'Trajet interrompu : '+ET.NOM_FOREUSE+' est attaquée.';
  for(const b of ET.G.beasts||[])if(ET.vis[mBase.idx(b.x,b.y)]&&!T.seen.has(b)&&!mFaune.aOuvrage(b))return `Trajet interrompu : ${mDEspeces.BEASTS[b.sp].n.toLowerCase()} en vue.`;
  for(const a of ET.G.animals||[])if(ET.vis[mBase.idx(a.x,a.y)]&&!T.seen.has(a)&&!mFaune.aOuvrage(a))return `Trajet interrompu : ${mDEspeces.SPECIES[a.sp].n.toLowerCase()} en vue.`;
  if(ET.G.sites.filter(s=>s.seen).length>T.sites)return 'Trajet interrompu : site de forage repéré.';
  if(T.i<T.path.length&&mVisionDeplacementForage.siteAt(ET.G.px,ET.G.py))return 'Trajet interrompu : site de forage atteint.';
  return null;}
function travelStep(){const T=ET.TRAV;if(!T)return;if(busy()){stopTravel();return;}
  // trajet lancé à travers l'inexploré : la route est recalculée à chaque pas avec ce que la foreuse voit, sans jamais forer
  if(T.explore){
    const np=findPath(T.tx,T.ty)||findPath(T.tx,T.ty,true);
    if(!np){stopTravel(''+ET.NOM_FOREUSE+' s’arrête : plus de passage vers la destination.');return;}
    T.path=np;T.i=0;
    const [fx,fy]=np[0];
      if(mGeneration.blocks(ET.G.t[mBase.idx(fx,fy)])){stopTravel(np.length===1?''+ET.NOM_FOREUSE+' s’arrête : la destination est infranchissable.':''+ET.NOM_FOREUSE+' s’arrête : passage bloqué.');return;}}
  const [nx,ny]=T.path[T.i],dx=nx-ET.G.px,dy=ny-ET.G.py,last=T.i===T.path.length-1;
  if(Math.max(Math.abs(dx),Math.abs(dy))!==1){stopTravel('Trajet interrompu : '+ET.NOM_FOREUSE+' a dévié de sa route.');return;}
  if(!last&&occupant(nx,ny)){stopTravel('Trajet interrompu : passage bloqué.');return;}
  const turn=ET.G.turn;ACC.tryMove(dx,dy);T.i++;
  if(ET.TRAV!==T)return;
  if(ET.G.turn===turn){stopTravel();return;}
  const why=travelEvent(T);
  if(why||T.i>=T.path.length||busy()){stopTravel(why);return;}
  T.tm=setTimeout(travelStep,mBase.reduced?30:90);}
/* ---------- Exploration automatique (touche O, bouton EXPLORER) ----------
   La foreuse va d'elle-même à la case connue la plus proche d'où l'on découvre du terrain, en ramassant au passage ce qui est en vue
   (objets, Matière, et les éclats de métal seulement si le fuel n'est pas plein : sinon elle les contourne pour ne pas les gâcher).
   Elle ne fore jamais et n'entre dans l'eau profonde que s'il ne reste rien d'autre. Elle s'arrête au moindre événement (exploreEvent),
   à la moindre touche ou au moindre clic. Quand tout est exploré, elle rejoint le site de forage s'il est connu. */
ET.EXPL=null;
// créatures déjà signalées : chacune n'interrompt l'exploration qu'une fois (sinon une puce qui suit la foreuse l'arrêterait sans cesse)
const EXPL_VUS=new WeakSet();
// vitrines déjà signalées : chacune n'arrête l'exploration qu'une fois (26 novembre 2026)
const EXPL_VIT=new WeakSet();
// éclats de métal : l'exploration les ramasse quand le fuel n'est pas plein (28 novembre 2026 ; avant, quand la vie ne l'était pas)
function exploreScan(E,deep){const N=ET.W*ET.H,prev=new Int32Array(N).fill(-2),q=[mBase.idx(ET.G.px,ET.G.py)];prev[q[0]]=-1;const plein=!(ET.G.st.fuel<ET.G.st.fuelMax);
  const butin=j=>{if(ET.G.cles&&ET.G.cles[j])return 'une clé';
    if(ET.G.items&&ET.G.items[j]&&ET.G.items[j].length&&!(ET.G.pieges||[]).some(p=>p.on&&p.c===j)&&!(ET.G.vit&&ET.G.vit[j]))return 'un objet';
    /* l'exploration automatique ne touche ni à l'appât d'une salle piégée ni aux vitrines : c'est au joueur de choisir */const o=ET.G.ore&&ET.G.ore[j];
    if(o&&mGeneration.oreSol(o)&&(mGeneration.oreMat(o)||!plein))return mGeneration.oreMat(o)?'de la Matière {µ}':'des éclats de métal (fuel)';
    return null;};
  for(let k=0;k<q.length;k++){const c=q[k],x=c%ET.W,y=(c/ET.W)|0;
    if(k>0){if(butin(c))return {c,prev};
      if(!E.vu.has(c))for(const[dx,dy]of mBase.DIRS){const a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<ET.W&&b<ET.H&&!ET.G.seen[mBase.idx(a,b)])return {c,prev};}}
    for(const[dx,dy]of mBase.DIRS){const a=x+dx,b=y+dy;if(a<1||b<1||a>=ET.W-1||b>=ET.H-1)continue;const j=mBase.idx(a,b);
      if(prev[j]!==-2||!ET.G.seen[j])continue;const v=ET.G.t[j];
      if(mGeneration.blocks(v)||(v===mBase.DEEP&&!deep)||!mGeneration.diagOk(x,y,dx,dy)||occupant(a,b))continue;
      /* Une vitrine encore fermée ne se traverse pas (26 novembre 2026) : y poser la foreuse ramasserait le lot et
         condamnerait les deux autres. L'exploration la contourne, et s'arrête dès qu'elle en voit une. */
      if(ET.G.vit&&ET.G.vit[j]===1)continue;
      const o=ET.G.ore&&ET.G.ore[j];if(plein&&o&&mGeneration.oreSol(o)&&!mGeneration.oreMat(o))continue;
      prev[j]=c;q.push(j);}}
  return null;}
function exploreEvent(E){
  if(attaquee(E))return ''+ET.NOM_FOREUSE+' est attaquée';
  let nv=null;for(const e of [...(ET.G.beasts||[]),...(ET.G.animals||[])])if(ET.vis[mBase.idx(e.x,e.y)]&&!EXPL_VUS.has(e)&&!mFaune.aOuvrage(e)){EXPL_VUS.add(e);nv=nv||e;}
  if(nv)return `${(ET.G.beasts.includes(nv)?mDEspeces.BEASTS:mDEspeces.SPECIES)[nv.sp].n.toLowerCase()} en vue`;
  if((ET.G.beasts||[]).some(b=>b.hunt>0&&ET.vis[mBase.idx(b.x,b.y)]))return 'un ennemi vous chasse';
  // des vitrines en vue : on s'arrête, le choix revient au joueur
  if(ET.G.choix)for(const g of ET.G.choix)if(g.on&&!EXPL_VIT.has(g)&&g.c.some(i=>ET.vis[i])){EXPL_VIT.add(g);
    return 'vitrines en vue : à vous de choisir le lot';}
  if(ET.G.sites.filter(s=>s.seen).length>E.sites)return 'site de forage repéré';
  const ef=ET.G.eff||{};if(ef.glu>0)return ''+ET.NOM_FOREUSE+' subit un effet';
  if(ET.G.msg&&ET.G.msg.c==='warn')return 'alerte';
  return null;}
function stopExplore(m,c){if(!ET.EXPL)return;clearTimeout(ET.EXPL.tm);ET.EXPL=null;mBase.$('explBtn').classList.remove('on');
  if(m)mGeneration.sayMore(m,c||'warn');ACC.render();}
function startExplore(){
  if(ET.EXPL){stopExplore('Exploration interrompue.');return;}
  if(busy()||ET.TRAV||ET.REST)return;
  if((ET.G.beasts||[]).some(b=>b.hunt>0&&ET.vis[mBase.idx(b.x,b.y)])){mGeneration.say('Un ennemi vous chasse : pas d’exploration automatique.','warn');
    mSons.SFX.blocked();ACC.render();return;}
  for(const e of [...(ET.G.beasts||[]),...(ET.G.animals||[])])if(ET.vis[mBase.idx(e.x,e.y)])EXPL_VUS.add(e);
  for(const g of ET.G.choix||[])if(g.c.some(i=>ET.vis[i]))EXPL_VIT.add(g);   // vitrines déjà en vue : elles n'arrêtent pas aussitôt
  ET.EXPL={vie:ET.G.st.vie,sec:ET.G.st.secN||0,sites:ET.G.sites.filter(s=>s.seen).length,vu:new Set(),n:0,tm:0};mBase.$('explBtn').classList.add('on');
  mGeneration.say('Exploration automatique.','info');exploreStep();}
function exploreStep(){const E=ET.EXPL;if(!E)return;if(busy()){stopExplore();return;}
  E.vu.add(mBase.idx(ET.G.px,ET.G.py));
  const r=exploreScan(E,false)||exploreScan(E,true);
  if(!r){const s=ET.G.sites.find(s=>s.seen);
    if(s&&!(s.x===ET.G.px&&s.y===ET.G.py)){stopExplore('Tout est exploré : '+ET.NOM_FOREUSE+' rejoint le site de forage.','info');goTo(s.x,s.y);}
    else stopExplore(s?'Tout est exploré. [F] pour forer.':'Plus rien à explorer sans forer la roche.','info');
    return;}
  let c=r.c;const s0=mBase.idx(ET.G.px,ET.G.py);while(r.prev[c]!==s0)c=r.prev[c];
  const turn=ET.G.turn;ACC.tryMove(c%ET.W-ET.G.px,((c/ET.W)|0)-ET.G.py);E.n++;
  if(ET.EXPL!==E)return;
  if(ET.G.turn===turn){stopExplore('Exploration interrompue : passage bloqué.');return;}
  if(busy()){stopExplore();return;}
  const why=exploreEvent(E);if(why){stopExplore(why==='alerte'?'Exploration interrompue.':`Exploration interrompue : ${why}.`);return;}
  E.tm=setTimeout(exploreStep,mBase.reduced?20:70);}
/* ---------- Repos (touche P) : attendre pour se réparer (28 novembre 2026 ; avant : jusqu'à l'énergie pleine) ----------
   Chaque battement est une attente normale (recharge doublée, portée de discrétion ÷ 2, vie +1 tous les VIE_REPOS_BAT
   battements tant qu'il reste du fuel). Le repos s'arrête quand la vie et l'énergie sont pleines, quand le fuel passe sous
   l'alerte (ou tombe à sec), qu'une créature entre dans le champ de vision, qu'un ennemi vous repère ou vous chasse, que la
   foreuse est touchée, ou au moindre geste du joueur. Attendre à la main soigne de même, chasseur ou pas. */
ET.REST=null;
const REST_MAX=mDNiveaux.REGLES.REPOS_MAX;                      // garde-fou : jamais plus de 600 battements d'affilée (un plein de vie : 400)
const restPlein=()=>ET.G.st.vie>=ET.G.st.vieMax&&ET.G.st.energie>=ET.G.st.energieMax;
const visibles=()=>{const s=new Set();for(const e of [...(ET.G.beasts||[]),...(ET.G.animals||[])])if(ET.vis[mBase.idx(e.x,e.y)])s.add(e);return s;};
function restEvent(T){
  if(attaquee(T))return ''+ET.NOM_FOREUSE+' est attaquée';
  for(const b of ET.G.beasts||[])if(ET.vis[mBase.idx(b.x,b.y)]&&!T.seen.has(b)&&!mFaune.aOuvrage(b))return `${mDEspeces.BEASTS[b.sp].n.toLowerCase()} en vue`;
  for(const a of ET.G.animals||[])if(ET.vis[mBase.idx(a.x,a.y)]&&!T.seen.has(a)&&!mFaune.aOuvrage(a))return `${mDEspeces.SPECIES[a.sp].n.toLowerCase()} en vue`;
  for(const b of ET.G.beasts||[])if(b.hunt>0&&ET.vis[mBase.idx(b.x,b.y)])return `${mDEspeces.BEASTS[b.sp].n.toLowerCase()} vous a repéré`;
  for(const a of ET.G.animals||[])if(a.aware&&ET.vis[mBase.idx(a.x,a.y)])return `${mDEspeces.SPECIES[a.sp].n.toLowerCase()} vous a repéré`;
  // un ennemi qui chasse la foreuse, même hors de vue (28 novembre 2026)
  for(const b of ET.G.beasts||[])if(b.hunt>0&&b.sees&&!mFaune.aOuvrage(b))return `${mDEspeces.BEASTS[b.sp].n.toLowerCase()} vous chasse`;
  if(ET.G.st.fuel<=0)return 'fuel à sec, plus de réparation';
  if(mFaune.fuelAlerte(ET.G.st)&&!T.bas)return 'fuel sous le seuil d’alerte';
  return null;}
function startRest(){
  if(busy()||ET.TRAV||ET.EXPL)return;
  if(restPlein()){mGeneration.say('Vie et énergie déjà au maximum : repos inutile.');mSons.SFX.blocked();ACC.render();return;}
  // déjà sous l'alerte : le repos est permis, il s'arrête à sec
  const T={seen:visibles(),vie:ET.G.st.vie,sec:ET.G.st.secN||0,n:0,tm:0,bas:mFaune.fuelAlerte(ET.G.st)},why=restEvent(T);
  if(why){mGeneration.say(`Repos impossible : ${why}.`,'warn');mSons.SFX.blocked();ACC.render();return;}
  ET.REST=T;mGeneration.say(''+ET.NOM_FOREUSE+' se met au repos.');restStep();}
function stopRest(m,c){if(!ET.REST)return;clearTimeout(ET.REST.tm);ET.REST=null;if(m)mGeneration.sayMore(m,c||'warn');ACC.render();}
function restStep(){const T=ET.REST;if(!T)return;if(busy()){stopRest();return;}
  const turn=ET.G.turn;mVisionDeplacementForage.waitTurn();
  if(ET.REST!==T)return;
  if(ET.G.turn===turn){stopRest();return;}
  T.n++;
  const why=restEvent(T);
  if(why){stopRest(`Repos interrompu (${T.n} tour${T.n>1?'s':''}) : ${why}.`);return;}
  if(restPlein()){stopRest(`Repos terminé : vie et énergie au maximum, en ${T.n} tour${T.n>1?'s':''}.`,'good');mSons.SFX.spot();return;}
  if(T.n>=REST_MAX){stopRest('Repos interrompu : trop long.');return;}
  T.tm=setTimeout(restStep,mBase.reduced?0:45);}

// Mode inspection au clavier (touche X)
function setInspect(on){ET.INSPECT=on;mBase.$('inspTag').hidden=!on;if(on){if(ET.freeCam)mInterface.setFreeCam(false);ET.HOV={x:ET.G.px,y:ET.G.py};}else ET.HOV=null;ACC.render();}
function moveInspect(dx,dy){const vc=Math.floor(ET.vw/mBase.S),vr=Math.floor(ET.vh/mBase.S);
  ET.HOV={x:Math.max(ET.camX,Math.min(Math.min(ET.W,ET.camX+vc)-1,ET.HOV.x+dx)),y:Math.max(ET.camY,Math.min(Math.min(ET.H,ET.camY+vr)-1,ET.HOV.y+dy))};ACC.render();}
const cellAt=ev=>{const r=mRendu.cv.getBoundingClientRect();
  return {x:Math.floor((ev.clientX-r.left)/(mBase.S*ET.VZ))+ET.camX,y:Math.floor((ev.clientY-r.top)/(mBase.S*ET.VZ))+ET.camY};};   // VZ : zoom de la vue sur tablette
mRendu.cv.addEventListener('pointerdown',ev=>{ET.lastPT=ev.pointerType||'mouse';});
mRendu.cv.addEventListener('pointermove',ev=>{if(ev.pointerType==='touch'||!ET.G)return;const c=cellAt(ev);if(c.x<0||c.y<0||c.x>=ET.W||c.y>=ET.H)return;
  if(ET.PHASE){mObjets.phaseVers(c.x,c.y);mObjets.phaseSouris(ev);return;}   // visée du phaseur : la vue défile près du bord (28 novembre 2026)
  if(ET.VISEE){mInventaire.viseeVers(c.x,c.y);return;}
  if(ET.TIR){mTir.tirVers(c.x,c.y);return;}
  selSouris(ev);
  if(!ET.HOV||ET.HOV.x!==c.x||ET.HOV.y!==c.y){ET.HOV=c;ACC.render();}});
/* Sélecteur habituel (28 novembre 2026) : comme le viseur du phaseur, la vue défile d'une case vers le bord quand le pointeur
   reste à PHASE_BORD cases du cadre ; elle revient sur la foreuse dès que le pointeur sort, qu'on clique ou qu'on appuie sur une touche. */
ET.selPtr=null,ET.selTimer=0;
function selStop(){ET.selPtr=null;if(ET.selTimer){clearInterval(ET.selTimer);ET.selTimer=0;}if(ET.SELCAM){ET.SELCAM=null;if(ET.G)ACC.render();}}
function selTick(){if(!ET.G||!ET.selPtr||ET.PHASE||ET.VISEE||ET.freeCam||ET.INSPECT||busy()){return;}
  const vc=Math.floor(ET.vw/mBase.S),vr=Math.floor(ET.vh/mBase.S),c=cellAt(ET.selPtr);
  const sens=(v,cam,n,max)=>{if(v<cam+mObjets.PHASE_BORD&&cam>0)return -1;if(v>cam+n-1-mObjets.PHASE_BORD&&cam<max-n)return 1;return 0;};
  const dx=sens(c.x,ET.camX,vc,ET.W),dy=sens(c.y,ET.camY,vr,ET.H);if(!dx&&!dy)return;
  if(!ET.SELCAM)ET.SELCAM={cx:ET.camX+Math.floor(vc/2),cy:ET.camY+Math.floor(vr/2)};
  ET.SELCAM.cx+=dx;ET.SELCAM.cy+=dy;ET.camX+=dx;ET.camY+=dy;
  const n=cellAt(ET.selPtr);if(n.x>=0&&n.y>=0&&n.x<ET.W&&n.y<ET.H)ET.HOV=n;ACC.render();}
// Arrêté le 29 novembre 2026 à la demande du joueur : le sélecteur habituel ne fait plus défiler la vue (SEL_DEFILE) ;
// le viseur du phaseur garde son défilement.
const SEL_DEFILE=false;
function selSouris(ev){if(!SEL_DEFILE||ET.PHASE||ET.freeCam||ET.INSPECT||ET.lastPT==='touch')return;ET.selPtr=ev;if(!ET.selTimer)ET.selTimer=setInterval(selTick,mObjets.PHASE_PAS);}
mRendu.cv.addEventListener('pointerleave',()=>{selStop();ET.phasePtr=null;if(ET.INSPECT||ET.lastPT==='touch')return;if(ET.HOV){ET.HOV=null;ACC.render();}});
mRendu.cv.addEventListener('click',ev=>{if(ET.PHASE){const c=cellAt(ev);mObjets.phaseVers(c.x,c.y);mObjets.phaseOk();return;}
  if(ET.VISEE){const c=cellAt(ev);mInventaire.viseeVers(c.x,c.y);mInventaire.viseeOk();return;}
  // tir : un clic vise et tire ; au doigt, un premier appui vise, un second sur la même case tire
  if(ET.TIR){const c=cellAt(ev);if(ET.lastPT==='touch'&&(c.x!==ET.TIR.x||c.y!==ET.TIR.y)){mTir.tirVers(c.x,c.y);return;}mTir.tirVers(c.x,c.y);mTir.tirOk();return;}
  if(busy())return;if(ET.EXPL){stopExplore('Exploration interrompue.');return;}if(ET.REST){stopRest('Repos interrompu.');return;
    }if(ET.TRAV){stopTravel('Trajet interrompu.');return;}
  const c=cellAt(ev);if(c.x<0||c.y<0||c.x>=ET.W||c.y>=ET.H)return;
  selStop();
  // écran tactile : un premier appui inspecte et montre le trajet, un second sur la même case lance le déplacement
  if(ET.lastPT==='touch'&&(!ET.HOV||ET.HOV.x!==c.x||ET.HOV.y!==c.y)){ET.HOV=c;ACC.render();return;}
  if(ET.INSPECT){ET.INSPECT=false;mBase.$('inspTag').hidden=true;}if(ET.freeCam)mInterface.setFreeCam(false);
  ET.HOV=c;goTo(c.x,c.y);});
// Fiche complète de la case visée : en tête du panneau « En vue » au survol, dans la colonne en mode viseur.
/* 28 novembre 2026 : les textes sont le relevé de F467, en jargon machine, sans règle chiffrée ni mode d'emploi ; les
   chiffres restent dans les stats (PV, DÉG, Toucher…) et la ligne d'action. */
const viseCible=()=>!ET.G?null:ET.PHASE?{x:ET.PHASE.x,y:ET.PHASE.y}:ET.VISEE?{x:ET.VISEE.x,y:ET.VISEE.y}:ET.TIR?{x:ET.TIR.x,y:ET.TIR.y}:ET.INSPECT&&ET.HOV?ET.HOV:null;
const TDESC={[mBase.GROUND]:['Sol rocheux','Roche tassée. Praticable. Particules plus denses à l’approche d’une couche profonde.'],
  [mBase.ROCK]:['Rocher','Bloc isolé. Gêne le passage, pas les capteurs. Friable.'],
  [mBase.MOUNT]:['Montagne','Paroi de massif. Opaque. Forable.'],
  [mBase.HARD]:['Roche dure','Cœur du massif. Densité hors normes : la foreuse glisse dessus. Seule une onde de choc pourrait la fendre.'],
  [mBase.WALL]:['Mur bâti','Alliage de construction, origine non répertoriée. Hors de portée de la foreuse. Un explosif, peut-être.'],
  [mBase.FLOOR]:['Sol bâti','Dalle artificielle. Quelque chose a construit ici.'],
  [mBase.DOOR]:['Porte','Battant automatique. Réagit à la présence, se referme derrière.'],
  [mBase.SECRET]:['Mur bâti','Alliage de construction, origine non répertoriée. Hors de portée de la foreuse. Un explosif, peut-être.'],
  [mBase.LOCK]:['Porte verrouillée','Battant scellé. Serrure codée. Il existe une clé. Ou un explosif.'],
  [mBase.MACHINE]:['Machine hors d’usage','Carcasse mécanique. Inerte. Les capteurs passent par-dessus.'],
  [mBase.ANTENNA]:['Antenne','Relais de communication. Accès au contact : DATA, CONNEXION.'],
  [mBase.TERMINAL]:['Terminal','Console de données. Encore alimentée. Accès au contact : DATA, CONNEXION, ENCODAGE.'],
  [mBase.TURRET]:['Tourelle laser','Émetteur encastré. Cycle de tir irrégulier, aucun signal préalable. Observer avant de traverser.'],
  [mBase.PYLON]:['Croix laser','Pylône émetteur. Balaie ses abords par intermittence. Les angles semblent épargnés.'],
  [mBase.PILE]:['Pile énergétique','Cellule d’énergie mobile. Se déplace par poussée. Format compatible avec les socles du secteur.'],
  [mBase.LEVIER]:['Levier','Commande mécanique reliée à cette salle. Fonction : à vérifier.'],
  [mBase.GRILLE]:['Grille d’énergie','Barrière active, alimentée par un socle. Transparente aux capteurs.'],
  [mBase.STATION]:['Station de réparation','Poste de maintenance compatible. Réserve unique. Le cycle de réparation est bruyant.'],
  [mBase.CHARGEUR]:['Distributeur de pile','Délivre une cellule d’énergie. Peut rappeler la sienne.'],
  [mBase.FABRIC]:['FABLAB','Unité de fabrication. Accepte la Matière {µ}. Protocole d’échange compatible.'],
  [mBase.VITRE]:['Mur vitré','Paroi transparente : les capteurs la traversent, dans les deux sens. Résiste à la foreuse.'],
  [mBase.PILLAR]:['Pilier','Élément porteur. Opaque. Bon écran contre les capteurs adverses.'],
  [mBase.LIQ]:['Eau peu profonde','Liquide. Freine la progression. Châssis exposé.'],
  [mBase.DEEP]:['Eau profonde','Liquide, courant instable : la trajectoire dérive. Châssis exposé.'],
  [mBase.GRASS]:['Herbes hautes','Végétation dense. Masque, dans les deux sens. Bonne couverture.'],
  [mBase.FLAT]:['Herbes basses','Végétation rase. Étouffe la signature des mouvements.'],
  [mBase.CHASM]:['Gouffre','Faille. Fond non détecté. Infranchissable.'],[mBase.BRIDGE]:['Pont','Passerelle au-dessus de la faille. Structure stable.'],
  [mBase.RUBBLE]:['Gravats','Débris de roche. Praticables.'],
  [mBase.SHIP]:['Coque du vaisseau','Cargo de largage. Point d’arrivée. Blindage intact.'],
  [mBase.DECK]:['Soute du vaisseau','Intérieur du cargo. Retour toujours possible.']};
const BEHAV={puce:'Petite unité furtive. Suit à distance, se dérobe au contact. Rarement seule : en frapper une réveille les autres.',
  crabos:'Unité de chasse. Prend la trace dès qu’elle repère une cible, ne la lâche pas de sitôt.',
  cafar:'Unité de liaison. Se déplace en bande. Ce que l’une perçoit, toutes le savent.',
  mastok:'Masse lourde, blindage épais. Lente. Un seul impact peut suffire. Éviter.',
  brochon:'Signature aquatique. Disparaît des capteurs en eau profonde. Ne quitte pas l’eau.',
  mine:'Charge explosive autonome. Se colle à sa cible avant de détoner. Ne pas rester près.',
  paralyzor:'Poste de garde. Émetteur à courte portée, tire sur ce qu’il voit.',
  gardien:'Unité d’interception. Rapide, peu dangereuse en soi, mais son champ immobilise. À neutraliser d’abord.',
  artilleur:'Plateforme de tir à longue portée. Cadence lente. Recule quand on la serre de près.',
  drone:'Unité volante, légère. Ignore failles et liquides. Arrive en essaim.',
  soudeur:'Unité de maintenance. Remet ses alliés en état et fuit le combat. Cible prioritaire.',
  englueur:'Projette une substance adhésive. Entrave les mouvements. Garde ses distances.'};
function inspectHTML(c){const {x,y}=c||ET.HOV;if(x<0||y<0||x>=ET.W||y>=ET.H)return '';const vise=!!(ET.PHASE||ET.VISEE||ET.TIR);
  const i=mBase.idx(x,y),seen=!ET.fog||ET.G.seen[i],see=!ET.fog||ET.vis[i],d=Math.max(Math.abs(x-ET.G.px),Math.abs(y-ET.G.py)),dt=d?`${d} case${d>1?'s':''}`:'ici';
  const head=(ic,n,ex)=>`<div class="ih">${ic?`<img src="${ic}" alt="">`:''}<b>${n}</b><span>${ex||''}</span></div>`;
  if(!seen&&ET.G.ore&&ET.G.ore[i]&&mRendu.sonarVu(i,mRendu.sonarR())){const o=ET.G.ore[i];
    return `<div class="insp">${head('','Gisement détecté',dt)}<p>Écho sonar : <b>${mGeneration.oreMat(o)?'Matière {µ}':'éclats de métal (fuel)'}</b>, ${mGeneration.oreSol(o)?'au sol':'pris dans la roche'}.</p></div>`;}
  if(!seen)return `<div class="insp">${head('','Zone inexplorée',dt)}<p>Aucune donnée. Secteur jamais balayé par les capteurs.</p></div>`;
  const out=[],t=ET.G.t[i];let [tn,td]=TDESC[t]||['Terrain',''];const border=x===0||y===0||x===ET.W-1||y===ET.H-1;
  // Une niche de salle piégée repérée se nomme par ce qu'elle cache ; cachée, c'est un mur ordinaire.
  {const nc=ET.G.niche&&ET.G.niche[i];
    if(nc===1)[tn,td]=['Niche fermée','Cavité dans la paroi. Présence mécanique en veille. Elle attend quelque chose.'];
    else if(nc===2)[tn,td]=['Niche ouverte','Cavité vide. Ce qui s’y tenait est sorti.'];}
  // épaves et fosses de l'Astroport (07h) : nom, numéro, état
  {const f=typeof mAstroport.epaveFiche==='function'&&(ET.G.epI||ET.G.fosI)?mAstroport.epaveFiche(i):null;if(f)[tn,td]=f;}
  const occ=see?occupant(x,y):null;
  if(d===0){const st=ET.G.st;out.push(head(ET.ICON.robot_r,ET.NOM_FOREUSE,dt),
    `<div class="kv"><span>Vie <b>${Math.ceil(st.vie)}/${st.vieMax}</b></span><span>Énergie <b>${Math.floor(st.energie)}/${st.energieMax}</b></span><span>DEF <b>${mFaune.robotDef()}</b></span></div>`,
    '<p>Unité de forage autonome. Mission en cours.</p>');}
  else if(occ){const isB=(ET.G.beasts||[]).includes(occ),sp=isB?mDEspeces.BEASTS[occ.sp]:mDEspeces.SPECIES[occ.sp],key=isB?sp.key:'puce',
    hp=Math.max(0,occ.hp??mGeneration.pvDe(sp));
    const P=isB&&sp.pack&&ET.G.packs?ET.G.packs[occ.pack]:null;
    const ouv=mFaune.aOuvrage(occ)?(mFaune.ouvrAlerte(occ)?'alertée':'à l’ouvrage'):'';
    const state=ouv?ouv:isB?(occ.hunt>0?(occ.sees?'en chasse':occ.search>0?'fouille les environs':'remonte la trace'):P?(P.pause>0?'au repos':'en route'):'erre'):({attack:'attaque',flee:'recule',follow:'suit',hold:'observe',seek:'remonte la trace',search:'fouille les environs'}[occ.mode]||'n’a rien repéré');
    const me=mFaune.hitChance(mFaune.robotPre(),sp.def+mFaune.terrModDe(sp,x,y)),them=isB||occ.mode==='attack'?mFaune.hitChance(sp.pre,mFaune.robotDef()):null;
    /* première ligne de la fiche d'une ferrailleuse (28 novembre 2026, soir) : la règle, en clair ; alertée, le compte à rebours */
    const Pv=ouv?mFaune.ouvrP(occ):null,regle=!ouv?'':ouv==='alertée'?`<p class="ouvrp al">PÉRIMÈTRE FRANCHI. CHASSE DANS ${Math.max(1,Pv&&Pv.al||1)} BATTEMENT${(Pv&&Pv.al||1)>1?'S':''}. RECULER.</p>`
      :'<p class="ouvrp">INDIFFÉRENT TANT QUE : PAS D’ATTAQUE, PAS D’INTRUSION DANS SON PÉRIMÈTRE.</p>';
    // Module de puissance appliqué par la foreuse (29 novembre 2026) : vie max et dégâts +25 % par module, dits en clair
    const nPow=occ.pow||0,fP=mGeneration.powFact(occ),dP=nPow?(a=>a[0]===a[1]?''+a[0]:a.join('-'))([sp.dmin,Math.max(sp.dmin,sp.dmax)].map(v=>Math.round(v*fP))):mGeneration.dmgTxt(sp),
      modP=nPow?`<p class="ouvrp">MODULE ×${nPow} : VIE ET DÉGÂTS +${Math.round(mGeneration.POW_ENNEMI*100*nPow)} %.</p>`:'';
    out.push(head(ET.ICON[isB?'bz'+occ.sp+'r':'an'+occ.sp+'r'],sp.n,`${state} · ${dt}`),regle+modP+
      `<div class="kv"><span>PV <b>${hp}/${mGeneration.pvMax(occ,sp)}</b></span><span>DÉG <b>${dP}</b></span><span>PRE <b>${sp.pre}</b></span><span>DEF <b>${sp.def+mFaune.terrModDe(sp,x,y)}</b></span><span title="Durée d’un pas sur cette case : plus petit, plus rapide">PAS <b>${Math.round(mFaune.dpasDe(occ,sp))}</b></span><span title="Durée d’un coup : 50 frappe deux fois par battement, 200 une fois sur deux">COUP <b>${mFaune.dcoupDe(occ,sp)}</b></span></div>`,

      (!ouv&&(isB?!(occ.hunt>0):!occ.mode)?`<p class="eye" title="Chance qu’il vous repère à chaque tour">${EYE_SVG} <b>${mFaune.detectChance(occ)} %</b></p>`:''),
      `<p>Toucher <b style="color:${mFaune.chanceCol(me)}">${me} %</b> · Subir <b style="color:${them==null?'var(--dim)':mFaune.chanceCol(100-them)}">${them==null?'—':them+' %'}</b></p>`+
      (typeof mTir.tirChanceTxt==='function'?mTir.tirChanceTxt(occ,sp,x,y):''),
      `<p>${BEHAV[key]||''}</p>`);}
  else out.push(head('',tn,dt));
  const s=mVisionDeplacementForage.siteAt(x,y);
  if(s)out.push(`<p><b>Site de forage</b> · ${s.known?'couche profonde confirmée. Descente possible.':'signature probable. Analyse sur place requise.'}</p>`);
  const om=ET.G.ore&&ET.G.ore[i];
  if(om&&mGeneration.oreMat(om))out.push(mGeneration.oreSol(om)?'<p><b>Matière {µ}</b> · au sol. Récupérable au passage.</p>':'<p><b>Matière {µ}</b> · prise dans la paroi. Forer pour la libérer.</p>');
  // éclats de métal : du fuel depuis le 28 novembre 2026
  else if(om&&mGeneration.oreSol(om))out.push(`<p><b>Éclats de métal ${mGeneration.ORE_NOM[mGeneration.oreLv(om)]}</b> · au sol. Fuel +${mDNiveaux.REGLES.FUEL_ECLATS[mGeneration.oreLv(om)]}, récupérable au passage.</p>`);
  else if(om)out.push(`<p><b>Éclats de métal ${mGeneration.ORE_NOM[mGeneration.oreLv(om)]}</b> · pris dans la paroi : fuel +${mDNiveaux.REGLES.FUEL_ECLATS[mGeneration.oreLv(om)]}. Forer pour les libérer.</p>`);
  if(ET.G.cles&&ET.G.cles[i])out.push('<p><b>Clé</b> · codée pour une serrure du secteur.</p>');
  const sol=ET.G.items&&ET.G.items[i];
  if(sol&&sol.length)out.push(`<p><b>${sol.length>1?'Objets au sol':'Objet au sol'}</b> · ${sol.map(k=>mDObjets.ITEMS[k].n).join(', ')}. Récupérable au passage.</p>`);
  if(d!==0&&occ||d===0)out.push(`<p><b>${tn}</b> · ${td}</p>`);else out.push(`<p>${td}</p>`);
  const dm=ET.G.dmg&&ET.G.dmg[i];if(dm&&(t===mBase.ROCK||t===mBase.MOUNT))out.push('<p>Structure fissurée : sur le point de céder.</p>');
  if(border&&(t===mBase.ROCK||t===mBase.MOUNT))out.push('<p>Paroi d’ancrage du secteur. Insensible à la foreuse.</p>');
  if(!see)out.push('<p>Hors de portée des capteurs : données du dernier passage.</p>');
  let act='';
  if(vise)act='';   // phaseur, capsule : pas de ligne d'action (le clic valide la visée)
  else if(d===0)act=s?'<kbd>F</kbd> ou clic : forer ce site.':'';
  else if(d===1&&occ)act='Clic : frapper avec '+ET.NOM_FOREUSE+'.';
  else if(d===1&&t===mBase.LOCK)act=mInventaire.nbCles()>0?'Clic : ouvrir avec une clé.':'';
  else if(d===1&&(t===mBase.HARD||t===mBase.VITRE||mBase.bati(t)))act='';
  else if(d===1&&(t===mBase.ROCK||t===mBase.MOUNT))act=border?'':'Clic : coup de foreuse (10 énergie).';
  else if(d===1&&t===mBase.CHASM)act='';
  else if(d===1)act='Clic : avancer d’une case.';
  else{const p=getPath();
    act=p?`Clic : y aller · ${p.length} tour${p.length>1?'s':''}${occ||t===mBase.ROCK||t===mBase.MOUNT?', puis frapper':''}.`:t===mBase.CHASM?'':'Inaccessible depuis votre position.';}
  if(act)out.push(`<p class="act">${act}</p>`);
  return `<div class="insp">${out.join('')}</div>`;}
return {EYE_SVG,busy,occupant,findPath,getPath,PATH_DOT,drawPath,goTo,stopTravel,attaquee,travelEvent,travelStep,EXPL_VUS,EXPL_VIT,exploreScan,exploreEvent,stopExplore,startExplore,exploreStep,REST_MAX,restPlein,visibles,restEvent,startRest,stopRest,restStep,setInspect,moveInspect,cellAt,selStop,selTick,SEL_DEFILE,selSouris,viseCible,TDESC,BEHAV,inspectHTML};
});
