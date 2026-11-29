NP.module('groupes',function(NP,ET,ACC){
const mReglagesJoueur=NP.m.reglagesJoueur;
const mDNiveaux=NP.m.dNiveaux;
const mDGroupes=NP.m.dGroupes;
const mDEspeces=NP.m.dEspeces;
Object.assign(NP.m.groupes,{nivSains,partSaine,groupesV2,groupesSains,groupesAstroport,groupesBudget2,saveGroupes,buildGroupes,openGroupes,closeGroupes});
const mBase=NP.m.base,mTuiles=NP.m.tuiles,mArtefacts=NP.m.artefacts,mSouris=NP.m.souris,mRendu=NP.m.rendu;
/* ---------- Groupes d'ennemis (19 novembre 2026) ----------
   La carte n'est plus peuplée espèce par espèce (les intensités du menu Life) mais par GROUPES : un groupe réunit une ou
   plusieurs espèces, chacune avec un effectif minimal et maximal, et porte une VALEUR de menace réglée à la main.
   À chaque nouvelle carte, un budget achète des groupes actifs tirés au hasard jusqu'à épuisement (spawnGroupes, 08-faune).
   Le budget est donné pour la carte de référence (96 × 64) et rapporté à la surface de la carte jouée.
   Les groupes se créent et se règlent dans Lab → Groupes ; la fenêtre LIFE garde le budget et les cases « actif ».
   Chaque groupe porte un ou plusieurs styles de patrouille (errance, voyage, ronde, territoire, sentinelle, affût : voir
   08-faune) ; quand il y en a plusieurs, chaque groupe posé sur la carte en tire un au hasard — et parmi tous les
   styles quand aucun n'est choisi.
   Tout est mémorisé dans le navigateur sous np-groupes. */
const ESPECES=()=>[['puce',mDEspeces.SPECIES[0].n],...mDEspeces.BEASTS.map(b=>[b.key,b.n])];
/* Lieux et densité (21 novembre 2026). La carte a trois sortes de lieux : l'extérieur (terrain naturel, poches et cavernes comprises),
   le bâti (sol des bâtiments) et les tunnels. Le budget de menace de chaque niveau est réparti directement entre eux
   (GROUPES.niv[n].part, en % du budget, ramenés à 100 ; un lieu absent de la carte rend sa part aux autres, et un lieu ne reçoit
   jamais plus de PART_PLAFOND fois sa part de surface : voir spawnGroupes). Chaque
   groupe déclare les lieux où il peut apparaître (g.lieux ; vide : partout). Le budget monte de GROUPES.pente % par niveau de la
   descente. */
/* Par niveau de profondeur (21 novembre 2026, fenêtre LIFE) : GROUPES.niv[n] = {budget, gr:[noms des groupes permis à ce niveau]}.
   Le budget de chaque niveau se règle à part (avant : un budget et une pente en % par niveau). Un groupe n'est posé que s'il est
   actif (Lab → Groupes) ET dans la liste du niveau. Départ : les groupes arrivent peu à peu, les plus durs au niveau 3.
   Un groupe créé par le joueur est permis partout tant qu'il ne l'a pas retiré d'un niveau. */
/* Astroport (28 novembre 2026) : les groupes du niveau 1. Ferrailleuses (role 'ferraille') : elles naissent près d'une épave,
   la gardent en mémoire (G.patr[id].epave) et font la navette entre elle et le sas du dépôt. Le rôle « garde »
   a été supprimé le 29 novembre 2026 (il ne faisait que poser le groupe près du sas) ; un rôle enregistré « garde » est oublié. Le rôle se lit dans g.role (et sur chaque créature posée, o.role). Écartés du niveau 1 : les groupes à mines,
   Broyeur, artilleurs, englueur et les puces en masse (GR_ASTRO_HORS). */
/* Groupes de l'Astroport du 28 novembre 2026 (Ferrailleuses, Équipe de découpe, Essaim de récupération, Sentinelles du sas, Poste de
   garde du dépôt) : supprimés le 29 novembre 2026 avec tous les anciens groupes, à la demande du joueur, qui refait les siens au fur et
   à mesure. La liste reste, vide, pour le passage à l'Astroport des réglages très anciens (marqueur astro), qui n'ajoute donc plus rien. */
const GR_ASTRO_HORS=g=>g.m.some(m=>['mine','mastok','artilleur','englueur'].includes(m.k)||(m.k==='puce'&&m.max>=5));
const GR_NIVS=mBase.NIVS,GR_NIV_DEF={};   // niveaux de départ des groupes : donnés par GROUPES_DEF (29 novembre 2026)
function nivSains(d,liste,budget,pente){const o={};
  for(const n of GR_NIVS){const s=d&&d[n],
    b=s&&isFinite(+s.budget)?Math.max(0,Math.min(2000,Math.round(+s.budget))):Math.round(budget*(1+pente/100*(n-1)));
    o[n]={budget:b,part:partSaine(s&&s.part,n),
      gr:s&&Array.isArray(s.gr)?liste.map(g=>g.n).filter(x=>s.gr.includes(x)):liste.map(g=>g.n).filter(x=>(GR_NIV_DEF[x]||GR_NIVS).includes(n))};}
  return o;}
const nivDe=n=>ET.GROUPES.niv[mBase.nivBorne(n)];
// Répartition de départ, par niveau : celle que donnaient les anciennes densités (mesurée le 21 novembre 2026 sur 12 cartes par niveau).
const PART_DEF=n=>Object.assign({},mDNiveaux.NIVEAUX[n].part),PART_PLAFOND=3;
function partSaine(p,n){const o=PART_DEF(n);
  if(p&&typeof p==='object')for(const [k] of mDGroupes.LIEUX)if(isFinite(+p[k])&&p[k]!==''&&p[k]!=null)o[k]=Math.max(0,Math.min(100,Math.round(+p[k])));return o;}
// RÉFÉRENCE DU JOUEUR : groupes, ordre, valeurs, patrouilles, lieux et niveaux relus dans la base de l'artefact le 21 novembre 2026
// à 23 h 39 (reglages/courant). Avant : dix groupes du joueur (lus dans la base de l'artefact le 20 novembre 2026), neuf groupes nouveaux
// bâtis sur les cinq espèces du
// 21 novembre. VALEURS MESURÉES le 21 novembre au banc de combat (voir docs/mesures.md) : vie perdue par la foreuse de série face au
// groupe en assaut, moyenne de l'effectif minimal et de l'effectif maximal, divisée par 4.
/* Budgets par défaut (28 novembre 2026 au soir, budget de menace lisible) : ce que LIFE affiche est ce que reçoit une carte de taille 4.
   Niveau 1 : 36, mesuré pour garder la population d'avant (80, compté sur 55 % de la surface, dont 6 groupes hostiles sur 10
   posés) : autant de créatures hostiles, à peu près autant de ferrailleuses (docs/mesures.md, « Budget de menace lisible ») ; niveaux 2 et 3 : les anciens budgets × 0,4 (ils seront refondus). BUDGET2 : rapport appliqué une fois aux budgets
   enregistrés par le joueur (groupesBudget2). */
/* Groupes de départ : ceux du joueur, relus dans la base de l'artefact le 29 novembre 2026 à 12 h 12 (Lab → Groupes et LIFE) ; tous
   les anciens groupes sont supprimés, le joueur refait les siens au fur et à mesure. Budgets et répartition par lieu : les siens. */
// une copie à chaque appel : groupesSains retouche ce qu’on lui donne, la table de données ne doit pas bouger
const GROUPES_DEF=()=>groupesSains(JSON.parse(JSON.stringify(mDGroupes.GROUPES_DEPART)));
/* Passage à la version 2 : des groupes enregistrés avant le 21 novembre 2026 (navigateur ou base de l'artefact) n'ont ni lieux, ni
   densités, ni les neuf groupes nouveaux. Une seule fois : un groupe qui porte le nom d'un groupe de départ reçoit ses lieux et sa
   valeur mesurée (son état actif et sa fréquence sont gardés), les groupes nouveaux sont ajoutés à la suite, les autres ne bougent pas. */
function groupesV2(g){if(!g||g.v>=2)return g;const D=GROUPES_DEF();
  for(const x of g.liste){const d=D.liste.find(y=>y.n===x.n);if(d){x.lieux=d.lieux.slice();x.cout=d.cout;}else if(!x.lieux)x.lieux=[];}
  for(const d of D.liste)if(!g.liste.some(x=>x.n===d.n)&&g.liste.length<40)g.liste.push(d);
  // les valeurs mesurées sont plus basses que les anciennes : le budget suit, pour garder la même densité
  g.budget=Math.round(g.budget*80/110);
  g.pente=D.pente;g.v=2;g.niv=nivSains(null,g.liste,g.budget,g.pente);return g;}
// remet d'aplomb des groupes lus dans le navigateur ou dans la base : bornes, espèces inconnues écartées.
// L'effectif minimal peut être 0 : l'espèce est alors parfois absente du groupe.
/* Clé de la Puce : « puce » depuis le 25 novembre 2026. Les réglages enregistrés avant (groupes, bestiaire, dans le navigateur comme
   dans la base de l'artefact) portent l'ancienne clé : elle est convertie à la lecture, ici et nulle part ailleurs. */
const ANC_PUCE='insecto'+'ide',clePuce=o=>{if(o&&o[ANC_PUCE]!==undefined){if(o.puce===undefined)o.puce=o[ANC_PUCE];delete o[ANC_PUCE];}return o;};
function groupesSains(d){const ks=ESPECES().map(e=>e[0]),
  n=(v,mn,mx,df)=>Number.isFinite(+v)&&v!==''&&v!=null?Math.max(mn,Math.min(mx,Math.round(+v))):df;
  if(!d||!Array.isArray(d.liste))return null;
  const liste=d.liste.slice(0,40).map(g=>({n:String(g.n||'Groupe').slice(0,30),
    role:mDGroupes.GR_ROLES.includes(g.role)||g.role==='aucun'?g.role:((mDGroupes.GR_ASTRO.find(x=>x.n===g.n)||{}).role||''),lieux:[...new Set(Array.isArray(g.lieux)?g.lieux:[])].filter(v=>mDGroupes.LIEUX.some(l=>l[0]===v)),cout:n(g.cout,1,500,1),on:g.on?1:0,f:[0,1,2].includes(+g.f)?+g.f:1,
    // liste vide permise : le style est alors tiré parmi tous
    pats:[...new Set(Array.isArray(g.pats)?g.pats:[g.pat||'errance'])].filter(v=>mDGroupes.PATS.some(p=>p[0]===v)),
    m:(Array.isArray(g.m)?g.m:[]).map(m=>m&&m.k===ANC_PUCE?Object.assign({},m,{k:'puce'}):m).filter(m=>m&&ks.includes(m.k)).slice(0,6).map(m=>{const a=n(m.min,0,20,1),b=n(m.max,1,20,Math.max(1,a));return {k:m.k,min:Math.min(a,b),max:Math.max(a,b)};})}));
  const bud=n(d.budget,0,2000,80),pen=n(d.pente,0,200,20),niv=nivSains(d.niv,liste,bud,pen);
  return {budget:niv[1].budget,v:d.v>=2?2:1,pente:pen,niv,liste,astro:d.astro|0,budget2:d.budget2|0};}
/* Passage à l'Astroport (28 novembre 2026), une seule fois (marqueur astro) : des groupes enregistrés avant (navigateur, base de
   l'artefact) passent avant le code, mais reçoivent les groupes du niveau 1 qui leur manquent (par nom ; un groupe du joueur du
   même nom est gardé tel quel), et le niveau 1 perd les groupes écartés par le thème (ils restent dans la banque et aux autres
   niveaux). Rejouée, elle ne change rien de plus : rien n'est ajouté deux fois. */
function groupesAstroport(g){if(!g||g.astro>=1)return g;
  for(const d of mDGroupes.GR_ASTRO)if(!g.liste.some(x=>x.n===d.n)&&g.liste.length<40)g.liste.push(groupesSains({liste:[JSON.parse(JSON.stringify(d))]}).liste[0]);
  const n1=g.niv&&g.niv[1];
  if(n1){n1.gr=n1.gr.filter(n=>{const x=g.liste.find(y=>y.n===n);return !x||!GR_ASTRO_HORS(x);});
    for(const d of mDGroupes.GR_ASTRO)if(g.liste.some(x=>x.n===d.n)&&!n1.gr.includes(d.n))n1.gr.push(d.n);}
  for(const n of GR_NIVS)if(n>1&&g.niv&&g.niv[n])g.niv[n].gr=g.niv[n].gr.filter(x=>!mDGroupes.GR_ASTRO.some(d=>d.n===x)||(GR_NIV_DEF[x]||[]).includes(n));
  g.astro=1;return g;}
/* Budget de menace lisible (28 novembre 2026 au soir), une seule fois (marqueur budget2) : le budget enregistré était compté sur
   une part cachée de la carte (55 % au niveau 1) et seuls 6 groupes hostiles achetés sur 10 (4 aux niveaux 2 et 3) étaient posés.
   Désormais LIFE donne le budget réel ; pour garder la même population, chaque budget enregistré est multiplié par BUDGET2,
   arrondi, au moins 5 (0 reste 0 : un niveau laissé vide le reste). Rejouée, elle ne change rien de plus. */
function groupesBudget2(g){if(!g||g.budget2>=1)return g;
  for(const n of GR_NIVS)if(g.niv&&g.niv[n]){const b=g.niv[n].budget;g.niv[n].budget=b>0?Math.max(5,Math.round(b*(mDGroupes.BUDGET2[n]||.4))):0;}
  if(g.niv&&g.niv[1])g.budget=g.niv[1].budget;g.budget2=1;return g;}
// tous les passages des groupes enregistrés, dans l'ordre (navigateur ici, base de l'artefact dans applySaved)
const groupesMigres=g=>groupesBudget2(groupesAstroport(groupesV2(g)));
ET.GROUPES=GROUPES_DEF();
/* Groupes enregistrés, versionnés (00r-reglages-joueur.js). Conversion depuis la version 0 : tous les anciens passages
   (groupesMigres), une dernière fois ; à partir de la version 1, les groupes sont repris tels quels. */
mReglagesJoueur.reglConv('groupes',0,g=>{const s=groupesSains(g);return s?groupesMigres(s):null;});
try{const g=groupesSains(mReglagesJoueur.reglLocal('groupes','np-groupes'));if(g)ET.GROUPES=g;}catch(e){}
// un groupe supprimé quitte les listes des niveaux
function saveGroupes(){for(const n of GR_NIVS)ET.GROUPES.niv[n].gr=ET.GROUPES.niv[n].gr.filter(x=>ET.GROUPES.liste.some(g=>g.n===x));
  ET.GROUPES.budget=ET.GROUPES.niv[1].budget;
  mReglagesJoueur.reglEcrit('groupes','np-groupes',ET.GROUPES);mBase.touchLocal();}
// effectifs par espèce : ne servent plus qu'au banc de combat et aux mesures (spawnAnimals, spawnBeasts)
let LIFE={puce:0};mDEspeces.BEASTS.forEach(b=>{LIFE[b.key]=0;});

const grEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const grEffectif=g=>{let a=0,b=0;for(const m of g.m){a+=m.min;b+=m.max;}return a===b?''+a:a+' à '+b;};
const grCompo=g=>{const E=ESPECES();
  return g.m.map(m=>(m.min===m.max?m.min:m.min+'-'+m.max)+' '+((E.find(e=>e[0]===m.k)||[,'?'])[1])).join(' + ')||'vide';};
/* Fenêtre Groupes (refaite le 19 novembre 2026) : à gauche la fiche du groupe choisi, à droite la liste en colonne.
   Dans la liste, un clic choisit le groupe, la case l'active, et on le déplace à la souris (glisser) ou par ↑ ↓. */
ET.GR_SEL=0;
// le rôle donné dans le Lab, lu à côté du nom (29 novembre 2026) : « · ferraille » ; rien sans rôle
const grRole=g=>g&&g.role==='ferraille'?' · '+g.role:'';
function buildGroupes(){const E=ESPECES(),ic=k=>ET.ICON[k==='puce'?'an0r':'bz'+mDEspeces.BEASTS.findIndex(b=>b.key===k)+'r']||'',L=ET.GROUPES.liste;
  ET.GR_SEL=Math.max(0,Math.min(L.length-1,ET.GR_SEL));
  mBase.$('grList').innerHTML=L.map((g,i)=>`<div class="grl${i===ET.GR_SEL?' sel':''}${g.on?'':' inactif'}" data-g="${i}" draggable="true">
      <span class="grip" aria-hidden="true">⠿</span><input type="checkbox" data-f="on"${g.on?' checked':''} aria-label="Activer le groupe ${grEsc(g.n)}" title="Actif">
      <button class="grnom" data-a="sel" aria-pressed="${i===ET.GR_SEL}"><b>${grRole(g)?`<span class="grn">${grEsc(g.n)}</span><i class="grrole">${grRole(g)}</i>`:grEsc(g.n)}</b><span>${['− ','','+ '][g.f??1]}valeur ${g.cout} · ${grEsc(grCompo(g))}</span></button>
      <button class="gx" data-a="up"${i?'':' disabled'} aria-label="Monter le groupe ${grEsc(g.n)}" title="Monter">↑</button><button class="gx" data-a="down"${i<L.length-1?'':' disabled'} aria-label="Descendre le groupe ${grEsc(g.n)}" title="Descendre">↓</button></div>`).join('')
    ||'<p class="mnote">Aucun groupe : la carte sera vide.</p>';
  const g=L[ET.GR_SEL];
  mBase.$('grEdit').innerHTML=!g?'<p class="mnote">Créez un groupe avec « + Nouveau groupe ».</p>':`
    <label class="gl">Nom<input type="text" class="gnom" data-f="n" maxlength="30" value="${grEsc(g.n)}"></label>
    <div class="grow"><span class="gfq">Fréquence ${mArtefacts.freqHtml(g.f??1,grEsc(g.n))}</span><label>Valeur<input type="number" data-f="cout" min="1" max="500" step="1" value="${g.cout}"></label>
      <label class="gon"><input type="checkbox" data-f="on"${g.on?' checked':''}>Actif</label></div>
    <h3>Patrouilles <span>${g.pats.length>1?'une au hasard par groupe posé':g.pats.length?'toujours la même':'aucune choisie : une au hasard parmi toutes'}</span></h3>
    <div class="gpats">${g.pats.map(v=>`<span class="gpat">${(mDGroupes.PATS.find(p=>p[0]===v)||[,v])[1]}<button class="gx" data-a="delp" data-v="${v}" aria-label="Retirer la patrouille ${(mDGroupes.PATS.find(p=>p[0]===v)||[,v])[1]}" title="Retirer">×</button></span>`).join('')}
      ${g.pats.length<mDGroupes.PATS.length?`<select data-f="addp" aria-label="Ajouter une patrouille"><option value="">+ Ajouter…</option>${mDGroupes.PATS.filter(([v])=>!g.pats.includes(v)).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select>`:''}</div>
    <h3>Lieux <span>${(g.lieux||[]).length?'seulement là':'partout'}</span></h3>
    <div class="grow">${mDGroupes.LIEUX.map(([v,l])=>`<label class="gon"><input type="checkbox" data-f="lieu" data-v="${v}"${(g.lieux||[]).includes(v)?' checked':''}>${l}</label>`).join('')}</div>
    <h3>Rôle <span>${g.role==='ferraille'?'ignore la foreuse, sauf attaque ou approche':'ennemi ordinaire'}</span></h3>
    <div class="grow"><select data-f="role" aria-label="Rôle du groupe">${mDGroupes.GR_ROLES_UI.map(([v,l])=>`<option value="${v}"${(g.role&&g.role!=='aucun'?g.role:'aucun')===v?' selected':''}>${l}</option>`).join('')}</select></div>
    <h3>Composition <span>effectif : ${grEffectif(g)}</span></h3>
    <div class="gmb">${g.m.map((m,j)=>`<div class="gm" data-m="${j}"><img src="${ic(m.k)}" alt=""><select data-f="k" aria-label="Espèce">${E.map(([k,l])=>`<option value="${k}"${k===m.k?' selected':''}>${grEsc(l)}</option>`).join('')}</select>
      <input type="number" data-f="min" min="0" max="20" step="1" value="${m.min}" aria-label="Effectif minimal"><span>à</span><input type="number" data-f="max" min="1" max="20" step="1" value="${m.max}" aria-label="Effectif maximal"><button class="gx" data-a="delm" aria-label="Retirer cette espèce du groupe" title="Retirer cette espèce">×</button></div>`).join('')||'<p class="mnote">Groupe vide : il ne sera pas posé.</p>'}</div>
    <div class="gbas"><button data-a="addm"${g.m.length>=6?' disabled':''}>+ Espèce</button><button data-a="dup"${L.length>=40?' disabled':''}>Dupliquer</button><button data-a="delg" class="gdel">Supprimer le groupe</button></div>`;}
function openGroupes(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();buildGroupes();mBase.$('groupes').hidden=false;
  mBase.$('groupes').querySelector('.mcard').focus();}
function closeGroupes(){mBase.$('groupes').hidden=true;mBase.$('grBtn').focus();ACC.render();}
mBase.$('grBtn').onclick=openGroupes;mBase.$('grClose').onclick=closeGroupes;
mBase.$('groupes').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('groupes'))closeGroupes();});
mBase.$('grEdit').addEventListener('change',e=>{const t=e.target,g=ET.GROUPES.liste[ET.GR_SEL],f=t.dataset.f,r=t.closest('.gm');if(!g||!f)return;
  const nb=(mn,mx)=>Math.max(mn,Math.min(mx,Math.round(+t.value||mn)));
  if(r){const m=g.m[+r.dataset.m];if(!m)return;
    if(f==='k')m.k=t.value;else if(f==='min'){m.min=Math.max(0,Math.min(20,Math.round(+t.value||0)));if(m.max<m.min)m.max=m.min;
      }else if(f==='max'){m.max=nb(1,20);if(m.min>m.max)m.min=m.max;}}
  // renommé : les listes des niveaux suivent
  else if(f==='n'){const av=g.n;g.n=t.value.trim().slice(0,30)||'Groupe';
    for(const n of GR_NIVS)ET.GROUPES.niv[n].gr=ET.GROUPES.niv[n].gr.map(x=>x===av?g.n:x);}
  else if(f==='cout')g.cout=nb(1,500);else if(f==='addp'){if(t.value&&!g.pats.includes(t.value))g.pats.push(t.value);
    }else if(f==='on')g.on=t.checked?1:0;
  else if(f==='lieu'){g.lieux=(g.lieux||[]).filter(v=>v!==t.dataset.v);if(t.checked)g.lieux.push(t.dataset.v);}
  else if(f==='role')g.role=mDGroupes.GR_ROLES.includes(t.value)?t.value:'aucun';   // « aucun » est gardé tel quel : sinon le rôle par défaut du groupe reviendrait
  saveGroupes();buildGroupes();});
mBase.$('grEdit').addEventListener('click',e=>{const q=e.target.closest('button[data-fq]');if(q&&ET.GROUPES.liste[ET.GR_SEL]){ET.GROUPES.liste[ET.GR_SEL].f=+q.dataset.fq;saveGroupes();buildGroupes();const n=mBase.$('grEdit').querySelector(`button[data-fq="${q.dataset.fq}"]`);if(n)n.focus();return;}
  const t=e.target.closest('button[data-a]');if(!t)return;const L=ET.GROUPES.liste,g=L[ET.GR_SEL],a=t.dataset.a;if(!g)return;
  if(a==='delg')L.splice(ET.GR_SEL,1);
  else if(a==='dup'&&L.length<40){const c=JSON.parse(JSON.stringify(g));c.n=(c.n+' 2').slice(0,30);L.splice(ET.GR_SEL+1,0,c);ET.GR_SEL++;
    for(const n of GR_NIVS)if(ET.GROUPES.niv[n].gr.includes(g.n)&&!ET.GROUPES.niv[n].gr.includes(c.n))ET.GROUPES.niv[n].gr.push(c.n);}
  else if(a==='addm'&&g.m.length<6)g.m.push({k:'crabos',min:1,max:1});
  else if(a==='delm')g.m.splice(+t.closest('.gm').dataset.m,1);
  else if(a==='delp')g.pats=g.pats.filter(v=>v!==t.dataset.v);
  saveGroupes();buildGroupes();});
// liste : choisir, activer, déplacer
const grBouge=(de,vers)=>{const L=ET.GROUPES.liste;if(de===vers||de<0||vers<0||de>=L.length||vers>=L.length)return;
  const cur=L[ET.GR_SEL],[g]=L.splice(de,1);L.splice(vers,0,g);ET.GR_SEL=L.indexOf(cur);saveGroupes();buildGroupes();};
mBase.$('grList').addEventListener('change',e=>{const r=e.target.closest('.grl');if(!r||e.target.dataset.f!=='on')return;ET.GROUPES.liste[+r.dataset.g].on=e.target.checked?1:0;saveGroupes();buildGroupes();});
mBase.$('grList').addEventListener('click',e=>{const t=e.target.closest('button[data-a]');if(!t)return;const i=+t.closest('.grl').dataset.g,a=t.dataset.a;
  if(a==='sel'){ET.GR_SEL=i;buildGroupes();const b=mBase.$('grList').querySelector('.grl.sel .grnom');if(b)b.focus();}
  else{grBouge(i,a==='up'?i-1:i+1);const b=mBase.$('grList').querySelector(`.grl[data-g="${a==='up'?i-1:i+1}"] [data-a="${a}"]`);
    if(b&&!b.disabled)b.focus();}});
{let de=-1;const L=mBase.$('grList'),raz=()=>L.querySelectorAll('.cible').forEach(n=>n.classList.remove('cible'));
  L.addEventListener('dragstart',e=>{const r=e.target.closest('.grl');if(!r)return;de=+r.dataset.g;try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(de));}catch(x){}});
  L.addEventListener('dragover',e=>{const r=e.target.closest('.grl');if(de<0||!r)return;e.preventDefault();raz();r.classList.add('cible');});
  L.addEventListener('drop',e=>{const r=e.target.closest('.grl');e.preventDefault();raz();if(de>=0&&r)grBouge(de,+r.dataset.g);de=-1;});
  L.addEventListener('dragend',()=>{raz();de=-1;});}
mBase.$('grAdd').onclick=()=>{if(ET.GROUPES.liste.length>=40)return;
  ET.GROUPES.liste.push({n:'Nouveau groupe',cout:1,on:1,pats:['errance'],lieux:[],m:[{k:'crabos',min:1,max:1}]});
  {const nv=ET.GROUPES.liste[ET.GROUPES.liste.length-1].n;for(const n of GR_NIVS)if(!ET.GROUPES.niv[n].gr.includes(nv))ET.GROUPES.niv[n].gr.push(nv);
  }ET.GR_SEL=ET.GROUPES.liste.length-1;saveGroupes();buildGroupes();
  const n=mBase.$('grEdit').querySelector('.gnom');if(n){n.focus();n.select();}};
// « Groupes par défaut » efface les groupes créés : il faut cliquer deux fois
{let arme=0;mBase.$('grReset').onclick=()=>{const b=mBase.$('grReset');if(!arme){arme=1;b.textContent='Tout remplacer ? Cliquer encore';
  setTimeout(()=>{arme=0;b.textContent='Groupes par défaut';},3000);return;}
  arme=0;b.textContent='Groupes par défaut';ET.GROUPES=GROUPES_DEF();ET.GR_SEL=0;saveGroupes();buildGroupes();};}
return {ESPECES,GR_ASTRO_HORS,GR_NIVS,GR_NIV_DEF,nivSains,nivDe,PART_DEF,PART_PLAFOND,partSaine,GROUPES_DEF,groupesV2,ANC_PUCE,clePuce,groupesSains,groupesAstroport,groupesBudget2,groupesMigres,saveGroupes,LIFE,grEsc,grEffectif,grCompo,grRole,buildGroupes,openGroupes,closeGroupes,grBouge};
});
