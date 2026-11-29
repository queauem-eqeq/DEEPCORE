/* ---------- Cadres déplaçables (29 novembre 2026) ----------
   Chaque sous-menu des deux colonnes (Stats, Inventaire, Carte, Lab, Palette, Contrôles) et chaque cadre (Statuts, Créatures en
   vue, Inspection) peut être détaché : on le saisit par la poignée ⠿ de son titre et on le pose où l'on veut sur l'écran ; il
   flotte alors au-dessus du jeu, sur fond noir, et se redimensionne par son coin bas droit. Un double-clic sur la poignée le
   remet à sa place dans sa colonne ; Lab → « Cadres : remettre en place » les y remet tous. Les sous-menus se replient
   toujours par leur titre ; les cadres Statuts, Créatures en vue et Inspection aussi (clic sur le titre).
   Position, taille et état replié sont retenus dans le navigateur (clé np-cadres). */
const CADRES=['fd-stats','fd-sac','fd-carte','fd-lab','fd-pal','fd-ctrl','cad-statuts','cad-vue','cad-fiche'];
let CAD={};
try{CAD=JSON.parse(localStorage.getItem('np-cadres')||'{}')||{};}catch(e){CAD={};}
const cadSauve=()=>{try{localStorage.setItem('np-cadres',JSON.stringify(CAD));}catch(e){}};
const cadTete=el=>el.tagName==='DETAILS'?el.querySelector(':scope>summary'):el.querySelector(':scope>h2');
// un cadre flottant reste toujours saisissable : son titre ne sort pas de la fenêtre
function cadBorne(el){
  const x=Math.round(Math.min(Math.max(0,parseFloat(el.style.left)||0),innerWidth-80)),
        y=Math.round(Math.min(Math.max(0,parseFloat(el.style.top)||0),innerHeight-24));
  el.style.left=x+'px';el.style.top=y+'px';return [x,y];}
function cadPose(el,p){el.classList.add('flotte');el.style.left=p.x+'px';el.style.top=p.y+'px';
  el.style.width=p.w?p.w+'px':'';el.style.height=p.h?p.h+'px':'';cadBorne(el);}
function cadRange(el){el.classList.remove('flotte');for(const k of ['left','top','width','height'])el.style[k]='';
  const c=CAD[el.id];if(c)delete c.pos;cadSauve();}
function cadNote(el){if(!el.classList.contains('flotte'))return;const [x,y]=cadBorne(el);
  (CAD[el.id]=CAD[el.id]||{}).pos={x,y,w:parseFloat(el.style.width)||Math.round(el.offsetWidth),h:parseFloat(el.style.height)||0};cadSauve();}
let CAD_GLISSE=null;
function cadInit(el){
  const t=cadTete(el);if(!t)return;
  const g=document.createElement('span');g.className='grip';g.textContent='⠿';g.setAttribute('role','button');
  g.title='Glisser pour déplacer ce cadre · double-clic : le remettre à sa place';t.appendChild(g);
  // la poignée ne replie pas le sous-menu
  g.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});
  g.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();cadRange(el);});
  g.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();
    if(!el.classList.contains('flotte')){const r=el.getBoundingClientRect();cadPose(el,{x:r.left,y:r.top,w:Math.round(r.width)});}
    const r=el.getBoundingClientRect();CAD_GLISSE={el,dx:e.clientX-r.left,dy:e.clientY-r.top};g.setPointerCapture(e.pointerId);
    el.classList.add('glisse');});
  g.addEventListener('pointermove',e=>{if(!CAD_GLISSE||CAD_GLISSE.el!==el)return;
    el.style.left=(e.clientX-CAD_GLISSE.dx)+'px';el.style.top=(e.clientY-CAD_GLISSE.dy)+'px';});
  const fin=()=>{if(!CAD_GLISSE||CAD_GLISSE.el!==el)return;CAD_GLISSE=null;el.classList.remove('glisse');cadNote(el);};
  g.addEventListener('pointerup',fin);g.addEventListener('pointercancel',fin);
  // cadres simples : le titre les replie, comme les sous-menus
  if(el.tagName!=='DETAILS'){t.classList.add('pli');
    t.addEventListener('click',()=>{const r=el.classList.toggle('reduit');(CAD[el.id]=CAD[el.id]||{}).reduit=r;cadSauve();});
    if(CAD[el.id]&&CAD[el.id].reduit)el.classList.add('reduit');}
  // taille changée au coin : retenue
  if(typeof ResizeObserver==='function'){let tm=0;
    new ResizeObserver(()=>{if(!el.classList.contains('flotte')||CAD_GLISSE)return;clearTimeout(tm);tm=setTimeout(()=>cadNote(el),250);}).observe(el);}
  const p=CAD[el.id]&&CAD[el.id].pos;if(p)cadPose(el,p);}
for(const id of CADRES){const el=$(id);if(el)cadInit(el);}
addEventListener('resize',()=>{for(const id of CADRES){const el=$(id);if(el&&el.classList.contains('flotte'))cadBorne(el);}});
if($('cadresReset'))$('cadresReset').addEventListener('click',()=>{for(const id of CADRES){const el=$(id);if(el)cadRange(el);}});
