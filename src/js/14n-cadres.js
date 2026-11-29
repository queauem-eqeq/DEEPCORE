NP.module('cadres',function(NP,ET,ACC){
Object.assign(NP.m.cadres,{fenOuvre,fenBorne,fenPose,fenEtat,fenApplique,fenRetient,dispOrigine,fenDevant,fenInit,fenVersDb,uiOuvre,uiFerme});
const mBase=NP.m.base,mRendu=NP.m.rendu;
/* ---------- Fenêtres du bureau (29 novembre 2026) ----------
   Tout l'écran est un bureau noir où chaque fenêtre est un cadre : Vue, Journal, la foreuse (jauges, stats, boutons, statuts),
   Créatures en vue, Carte, Inspection, Inventaire, Lab, Palette, Contrôles, Options (vide pour l'instant).
   - On déplace une fenêtre en la saisissant n'importe où sur sa barre de titre ; un simple clic sur le titre la replie ou la
     déplie (sauf la Vue). On la redimensionne par son coin bas droit. Un clic la passe au premier plan.
   - Disposition d'origine (dispOrigine, FEN_DEFAUT) : celle que le joueur a enregistrée le 29 novembre 2026, bords alignés,
     mise à l'échelle de l'écran.
   - Tant que le joueur n'a rien bougé, la disposition d'origine suit la taille de la fenêtre du navigateur. Dès qu'il bouge,
     redimensionne, replie ou déplie une fenêtre, la disposition est retenue (np-fenetres).
   - Lab → Interface → SAVE HUD la garde à part (np-fenetres-mienne) ; LOAD HUD y revient ; ORIGIN HUD revient à la
     disposition calculée. Au chargement : la disposition en cours, sinon la mienne, sinon celle d'origine. */
const FEN=['fen-vue','fen-log','fen-opt','fen-f467','cad-vue','fd-carte','cad-fiche','fd-sac','fd-lab','fd-pal','fd-ctrl'];
const FEN_GAP=8,FEN_SEUIL=4;
ET.FEN_Z=10,ET.FEN_PERSO=false;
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
function fenEtat(){const d={};for(const id of FEN){const el=mBase.$(id);if(!el)continue;
  d[id]={x:parseFloat(el.style.left)||0,y:parseFloat(el.style.top)||0,w:parseFloat(el.style.width)||0,h:parseFloat(el.style.height)||0,o:fenOuverte(el)};}
  return d;}
function fenApplique(d){for(const id of FEN){const el=mBase.$(id);if(!el)continue;
  if(d[id])fenPose(el,d[id]);else if(id==='fen-opt')fenPose(el,{x:FEN_GAP,y:FEN_GAP,w:240,h:0});}}   // absente d'une disposition plus ancienne : en haut à gauche
function fenRetient(){ET.FEN_PERSO=true;fenEcrit('np-fenetres',fenEtat());}
// Disposition d'origine : celle du joueur (SAVE HUD du 29 novembre 2026, relue dans la base de l'artefact), bords alignés sur
// une grille de 8 px, pour un écran de 1920 × 1200 ; sur un autre écran, elle est mise à l'échelle.
const FEN_REF={w:1920,h:1200},FEN_DEFAUT={   // HUD enregistré par le joueur le 29 novembre 2026 à 3 h 46, bords alignés
  'fen-f467':{x:8,y:8,w:300,h:426,o:true},'cad-vue':{x:8,y:442,w:300,h:406,o:true},
  'fen-vue':{x:316,y:8,w:977,h:840,o:true},'fen-log':{x:316,y:856,w:977,h:270,o:true},
  'fd-ctrl':{x:1301,y:8,w:393,h:874,o:false},'fd-carte':{x:1301,y:46,w:290,h:284,o:true},'cad-fiche':{x:1301,y:338,w:290,h:429,o:true},
  'fen-opt':{x:1703,y:8,w:209,h:128,o:false},'fd-pal':{x:1703,y:46,w:209,h:438,o:false},
  'fd-sac':{x:1599,y:84,w:313,h:832,o:true},'fd-lab':{x:1599,y:924,w:313,h:212,o:true}};
function dispOrigine(){const kx=innerWidth/FEN_REF.w,ky=innerHeight/FEN_REF.h,d={};
  for(const id in FEN_DEFAUT){const p=FEN_DEFAUT[id];d[id]={x:Math.round(p.x*kx),y:Math.round(p.y*ky),w:Math.round(p.w*kx),h:Math.round(p.h*ky),o:p.o};}
  fenApplique(d);ET.FEN_PERSO=false;fenEcrit('np-fenetres',null);}
ET.FEN_PRISE=null;
// premier plan : les fenêtres restent sous les menus (z-index 60) ; l'ordre est renuméroté quand le compteur monte trop
function fenDevant(el){if(++ET.FEN_Z>50){const l=FEN.map(i=>mBase.$(i)).filter(Boolean).sort((a,b)=>(+a.style.zIndex||0)-(+b.style.zIndex||0));
  ET.FEN_Z=10;for(const e of l)e.style.zIndex=++ET.FEN_Z;++ET.FEN_Z;}el.style.zIndex=ET.FEN_Z;}
function fenInit(el){
  el.classList.add('fen');
  // le corps défile seul : la barre de défilement ne touche pas la barre de titre
  {const t0=fenTete(el),c=document.createElement('div');c.className='fencorps';
    for(const n of [...el.childNodes])if(n!==t0)c.appendChild(n);el.appendChild(c);}
  el.addEventListener('pointerdown',()=>{fenDevant(el);ET.FEN_PRISE={el,w:el.offsetWidth,h:el.offsetHeight};},true);
  el.addEventListener('pointerup',()=>{const p=ET.FEN_PRISE;ET.FEN_PRISE=null;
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
  if(el.tagName==='DETAILS')el.addEventListener('toggle',()=>{if(ET.FEN_PERSO)fenEcrit('np-fenetres',fenEtat());});}
for(const id of FEN){const el=mBase.$(id);if(el)fenInit(el);}
{const cur=fenLit('np-fenetres'),mienne=fenLit('np-fenetres-mienne');
  if(cur){fenApplique(cur);ET.FEN_PERSO=true;}else if(mienne){fenApplique(mienne);fenRetient();}else dispOrigine();}
addEventListener('resize',()=>{if(!ET.FEN_PERSO)dispOrigine();else for(const id of FEN){const el=mBase.$(id);if(el)fenBorne(el);}});
/* La disposition du joueur part aussi dans la base de l'artefact (hud/joueur) : la session peut la relire pour en faire la
   disposition d'origine du jeu publié. Envoyée au chargement et à chaque SAVE HUD. */
ET.FEN_DB=null;
function fenVersDb(){if(!ET.FEN_DB)return;
  const d={le:new Date().toISOString(),ecran:{w:innerWidth,h:innerHeight},mienne:fenLit('np-fenetres-mienne'),encours:fenLit('np-fenetres')};
  try{Promise.resolve(ET.FEN_DB.doc('hud/joueur').set(d)).catch(()=>{});}catch(e){}}
(window.claude&&window.claude.use?window.claude.use('db'):Promise.resolve(null)).then(d=>{ET.FEN_DB=d;fenVersDb();}).catch(()=>{});
// Lab → Interface : une fenêtre de menu, comme Modules ou Groupes (SAVE HUD, LOAD HUD, ORIGIN HUD, PLEIN ÉCRAN)
function uiOuvre(){mBase.$('dispMsg').textContent='';mBase.$('uiMenu').hidden=false;mBase.$('uiMenu').querySelector('.mcard').focus();}
function uiFerme(){mBase.$('uiMenu').hidden=true;mBase.$('uiBtn').focus();if(typeof mRendu.render==='function'&&ET.G)mRendu.render();}
if(mBase.$('uiBtn'))mBase.$('uiBtn').addEventListener('click',uiOuvre);
if(mBase.$('uiClose'))mBase.$('uiClose').addEventListener('click',uiFerme);
{const msg=t=>{const m=mBase.$('dispMsg');if(m){m.textContent=t;clearTimeout(msg.tm);msg.tm=setTimeout(()=>{m.textContent='';},2500);}};
  if(mBase.$('dispSave'))mBase.$('dispSave').addEventListener('click',()=>{fenEcrit('np-fenetres-mienne',fenEtat());fenRetient();fenVersDb();msg('HUD enregistré.');});
  if(mBase.$('dispMienne'))mBase.$('dispMienne').addEventListener('click',()=>{const m=fenLit('np-fenetres-mienne');
    if(!m){msg('Aucun HUD enregistré.');return;}fenApplique(m);fenRetient();msg('HUD enregistré rétabli.');});
  if(mBase.$('dispOrig'))mBase.$('dispOrig').addEventListener('click',()=>{dispOrigine();msg('HUD d’origine.');});}
return {FEN,FEN_GAP,FEN_SEUIL,fenLit,fenEcrit,fenTete,fenOuverte,fenOuvre,fenBorne,fenPose,fenEtat,fenApplique,fenRetient,FEN_REF,FEN_DEFAUT,dispOrigine,fenDevant,fenInit,fenVersDb,uiOuvre,uiFerme};
});
