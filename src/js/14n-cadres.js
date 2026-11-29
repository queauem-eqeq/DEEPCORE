/* ---------- Fenêtres du bureau (29 novembre 2026) ----------
   Tout l'écran est un bureau noir où chaque fenêtre est un cadre : Vue, Journal, la foreuse (jauges, stats, boutons, statuts),
   Créatures en vue, Carte, Inspection, Inventaire, Lab, Palette, Contrôles, Options (vide pour l'instant).
   - On déplace une fenêtre en la saisissant n'importe où sur sa barre de titre ; un simple clic sur le titre la replie ou la
     déplie (sauf la Vue). On la redimensionne par son coin bas droit. Un clic la passe au premier plan.
   - Disposition d'origine (dispOrigine) : calculée pour la taille de l'écran. Vue de 22 × 22 cases au centre, journal dessous,
     la foreuse et les créatures en vue à gauche, carte, inspection, inventaire, Lab, Palette et Contrôles à droite ; tout est
     déplié, sauf Lab, Palette et Contrôles.
   - Tant que le joueur n'a rien bougé, la disposition d'origine suit la taille de la fenêtre du navigateur. Dès qu'il bouge,
     redimensionne, replie ou déplie une fenêtre, la disposition est retenue (np-fenetres).
   - Lab → Interface → SAVE HUD la garde à part (np-fenetres-mienne) ; LOAD HUD y revient ; ORIGIN HUD revient à la
     disposition calculée. Au chargement : la disposition en cours, sinon la mienne, sinon celle d'origine. */
const FEN=['fen-vue','fen-log','fen-opt','fen-f467','cad-vue','fd-carte','cad-fiche','fd-sac','fd-lab','fd-pal','fd-ctrl'];
const FEN_FERMEES=['fd-lab','fd-pal','fd-ctrl'],FEN_GAP=8,FEN_VUE=22*S,FEN_SEUIL=4;
let FEN_Z=10,FEN_PERSO=false;
const fenLit=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}};
const fenEcrit=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const fenTete=el=>el.tagName==='DETAILS'?el.querySelector(':scope>summary'):el.querySelector(':scope>h2');
const fenOuverte=el=>el.tagName==='DETAILS'?el.open:!el.classList.contains('reduit');
function fenOuvre(el,o){if(el.id==='fen-vue')return;if(el.tagName==='DETAILS'){if(el.open!==o)el.open=o;}else el.classList.toggle('reduit',!o);}
// la barre de titre reste toujours à l'écran, pour pouvoir la ressaisir
function fenBorne(el){const x=Math.round(Math.min(Math.max(0,parseFloat(el.style.left)||0),innerWidth-80)),
  y=Math.round(Math.min(Math.max(0,parseFloat(el.style.top)||0),innerHeight-28));el.style.left=x+'px';el.style.top=y+'px';}
function fenPose(el,p){el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.width=p.w?p.w+'px':'';el.style.height=p.h?p.h+'px':'';
  if(p.o!==undefined)fenOuvre(el,p.o);fenBorne(el);}
function fenEtat(){const d={};for(const id of FEN){const el=$(id);if(!el)continue;
  d[id]={x:parseFloat(el.style.left)||0,y:parseFloat(el.style.top)||0,w:parseFloat(el.style.width)||0,h:parseFloat(el.style.height)||0,o:fenOuverte(el)};}
  return d;}
function fenApplique(d){for(const id of FEN){const el=$(id);if(!el)continue;
  if(d[id])fenPose(el,d[id]);else if(id==='fen-opt')fenPose(el,{x:FEN_GAP,y:FEN_GAP,w:240,h:0});}}   // absente d'une disposition plus ancienne : en haut à gauche
function fenRetient(){FEN_PERSO=true;fenEcrit('np-fenetres',fenEtat());}
// disposition d'origine, calculée pour l'écran
function dispOrigine(){const W0=innerWidth,H0=innerHeight,g=FEN_GAP,tb=28;
  const vue=Math.max(320,Math.min(FEN_VUE,W0-2*300-4*g,H0-tb-2-g*3-120)),vueW=vue+2,vueH=vue+tb+2;
  const cote=Math.max(240,Math.floor((W0-vueW-4*g)/2)),xG=g,xV=g+cote+g,xD=xV+vueW+g,wD=Math.max(240,W0-xD-g);
  const pose=(id,p)=>{const el=$(id);if(el)fenPose(el,p);return el;};
  for(const id of FEN)fenOuvre($(id),!FEN_FERMEES.includes(id));
  pose('fen-vue',{x:xV,y:g,w:vueW,h:vueH});
  pose('fen-log',{x:xV,y:g+vueH+g,w:vueW,h:Math.max(120,H0-(g+vueH+g)-g)});
  // à gauche : la foreuse à sa hauteur naturelle, les créatures en vue jusqu'en bas
  const op=pose('fen-opt',{x:xG,y:g,w:cote,h:0}),yF=g+op.offsetHeight+g;
  const f=pose('fen-f467',{x:xG,y:yF,w:cote,h:0}),yV=yF+f.offsetHeight+g;
  pose('cad-vue',{x:xG,y:yV,w:cote,h:Math.max(120,H0-yV-g)});
  // à droite, de haut en bas
  let y=g;for(const [id,h] of [['fd-carte',0],['cad-fiche',300],['fd-sac',0],['fd-lab',0],['fd-pal',0],['fd-ctrl',0]]){
    const el=pose(id,{x:xD,y,w:wD,h});y+=el.offsetHeight+g;}
  FEN_PERSO=false;fenEcrit('np-fenetres',null);}
let FEN_PRISE=null;
function fenInit(el){
  el.classList.add('fen');
  el.addEventListener('pointerdown',()=>{el.style.zIndex=++FEN_Z;FEN_PRISE={el,w:el.offsetWidth,h:el.offsetHeight};},true);
  el.addEventListener('pointerup',()=>{const p=FEN_PRISE;FEN_PRISE=null;
    if(p&&p.el===el&&(el.style.width||el.style.height)&&(p.w!==el.offsetWidth||p.h!==el.offsetHeight))fenRetient();});   // coin tiré
  const t=fenTete(el);if(!t)return;t.classList.add('fentete');
  let g=null,bouge=false;
  t.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,input,select,a'))return;
    const r=el.getBoundingClientRect();g={x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top};bouge=false;
    t.setPointerCapture(e.pointerId);});
  t.addEventListener('pointermove',e=>{if(!g)return;
    if(!bouge&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<FEN_SEUIL)return;
    bouge=true;el.classList.add('glisse');el.style.left=(e.clientX-g.dx)+'px';el.style.top=(e.clientY-g.dy)+'px';});
  const fin=()=>{if(!g)return;g=null;el.classList.remove('glisse');if(bouge){fenBorne(el);fenRetient();}};
  t.addEventListener('pointerup',fin);t.addEventListener('pointercancel',fin);
  // après un glissé, le clic ne replie pas la fenêtre
  t.addEventListener('click',e=>{if(bouge){e.preventDefault();e.stopPropagation();bouge=false;return;}
    if(el.tagName!=='DETAILS'&&el.id!=='fen-vue'){el.classList.toggle('reduit');fenRetient();}});
  if(el.tagName==='DETAILS')el.addEventListener('toggle',()=>{if(FEN_PERSO)fenEcrit('np-fenetres',fenEtat());});}
for(const id of FEN){const el=$(id);if(el)fenInit(el);}
{const cur=fenLit('np-fenetres'),mienne=fenLit('np-fenetres-mienne');
  if(cur){fenApplique(cur);FEN_PERSO=true;}else if(mienne){fenApplique(mienne);fenRetient();}else dispOrigine();}
addEventListener('resize',()=>{if(!FEN_PERSO)dispOrigine();else for(const id of FEN){const el=$(id);if(el)fenBorne(el);}});
/* La disposition du joueur part aussi dans la base de l'artefact (hud/joueur) : la session peut la relire pour en faire la
   disposition d'origine du jeu publié. Envoyée au chargement et à chaque SAVE HUD. */
let FEN_DB=null;
function fenVersDb(){if(!FEN_DB)return;
  const d={le:new Date().toISOString(),ecran:{w:innerWidth,h:innerHeight},mienne:fenLit('np-fenetres-mienne'),encours:fenLit('np-fenetres')};
  try{Promise.resolve(FEN_DB.doc('hud/joueur').set(d)).catch(()=>{});}catch(e){}}
(window.claude&&window.claude.use?window.claude.use('db'):Promise.resolve(null)).then(d=>{FEN_DB=d;fenVersDb();}).catch(()=>{});
// Lab → Interface : le sous-menu des boutons de disposition et du plein écran
if($('uiBtn'))$('uiBtn').addEventListener('click',()=>{const u=$('labUI'),o=u.hidden;u.hidden=!o;$('uiBtn').setAttribute('aria-expanded',String(o));});
{const msg=t=>{const m=$('dispMsg');if(m){m.textContent=t;clearTimeout(msg.tm);msg.tm=setTimeout(()=>{m.textContent='';},2500);}};
  if($('dispSave'))$('dispSave').addEventListener('click',()=>{fenEcrit('np-fenetres-mienne',fenEtat());fenRetient();fenVersDb();msg('HUD enregistré.');});
  if($('dispMienne'))$('dispMienne').addEventListener('click',()=>{const m=fenLit('np-fenetres-mienne');
    if(!m){msg('Aucun HUD enregistré.');return;}fenApplique(m);fenRetient();msg('HUD enregistré rétabli.');});
  if($('dispOrig'))$('dispOrig').addEventListener('click',()=>{dispOrigine();msg('HUD d’origine.');});}
