NP.module('reglages',function(NP,ET,ACC){
const mReglagesJoueur=NP.m.reglagesJoueur;
const mDNiveaux=NP.m.dNiveaux;
const mDRecettes=NP.m.dRecettes;
Object.assign(NP.m.reglages,{rowsOf,curCanvas,phaseCurseur,buildCursor,ambiance,ambMonde,obtenuTxt,recRange,recPrend,hasardReglages,setTaille,setGen,setCA,setRel,caState,setS,persoAmb,buildStruct,buildGen,mondeListe,mondeMsg,mondeApplique,mondeCharge,mondeSave,mondeDel,mondeOpen,mondeClose,mondeTire,menuNiv});
const mBase=NP.m.base,mTuilesEditables=NP.m.tuilesEditables,mSouris=NP.m.souris,mGroupes=NP.m.groupes,mRendu=NP.m.rendu,mSons=NP.m.sons,mGeneration=NP.m.generation;
/* ---------- Viseur (curseur de la souris et du mode inspection) ---------- */
ET.CURT=null,ET.CURT_DIM=null,ET.CURT_PH=null,ET.CURT_PHX=null;
function rowsOf(k){const f=mTuilesEditables.TF(k),[w,h]=mTuilesEditables.tileDim(k),r=[];for(let y=0;y<h;y++){let l='';for(let x=0;x<w;x++)l+=f(x,y)||'.';
  r.push(l);}return r;}
function curCanvas(rows,ink){const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){const ch=rows[j][i];if(ch==='.')continue;x.fillStyle=ch==='w'&&ink?ink:mTuilesEditables.inkCol(ch);
    x.fillRect(i,j,1,1);}return c;}
// viseur tel que dessiné sur une case accessible ; ses pixels blancs passent en gris sur une case inexplorée ou hors d'atteinte
/* Viseur du phaseur (28 novembre 2026) : le dessin du viseur habituel (mêmes pointillés, contour noir compris), mais tout en
   couleur bio ; sur une case interdite, en rouge danger avec une croix en X d'un coin à l'autre. */
function phaseCurseur(rows,col,croix){const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){const ch=rows[j][i];if(ch==='.')continue;x.fillStyle=ch==='0'?mTuilesEditables.inkCol('0'):col;x.fillRect(i,j,1,1);}
  if(croix){x.fillStyle=mTuilesEditables.inkCol('0');for(let k=2;k<=13;k++){for(const [a,b] of [[k,k],[k,15-k]]){x.fillRect(a-1,b,1,1);x.fillRect(a+1,b,1,1);}}
    x.fillStyle=col;for(let k=3;k<=12;k++){x.fillRect(k,k,1,1);x.fillRect(k,15-k,1,1);}}
  return c;}
function buildCursor(){const r=rowsOf('cursor');ET.CURT=curCanvas(r);ET.CURT_DIM=curCanvas(r,'#8aa9a2');
  ET.CURT_PH=phaseCurseur(r,ET.PAL['2'],0);ET.CURT_PHX=phaseCurseur(r,ET.PAL['4'],1);}

/* ---------- Réglages de génération ---------- */
// Maximums par terrain : au-delà, la planète perd son intérêt (eau : plus assez de terre ferme ; montagne : le jeu doit percer
// des couloirs partout ; gouffre : la carte devient un réseau de ponts). L'herbe ne gêne que la vue.
const GEN_SUM=80;
// structure : part de la carte occupée par les bâtiments (19 novembre 2026)
ET.GEN={taille:4,eau:10,montagne:12,gouffre:4,herbe:15,methode:'automate',remplissage:55,iterations:5,structure:10,sNb:0,sStyle:'',
  sPieces:0,sEntrees:0,sOuvert:25,sVerrous:1,sSecrets:1,recette:'atterrissage',grain:65,regroupe:45,cvMont:4,cvGouf:3,cvRoc:2,ambM:''};
try{const g=JSON.parse(localStorage.getItem('np-gen')||'null');if(g&&typeof g.eau==='number')ET.GEN=Object.assign(ET.GEN,g);}catch(e){}
if(!(ET.GEN.taille>=1&&ET.GEN.taille<=5))ET.GEN.taille=4;
if(!(ET.GEN.structure>=0&&ET.GEN.structure<=30))ET.GEN.structure=10;
/* Recettes de niveau (20 novembre 2026) : la carte est un plan de zones, décrit ici. « classique » est la génération d'avant la
   refonte (terrain partout, bâtiments posés dessus), gardée telle quelle. zones : la carte a une zone extérieure et un massif ;
   enfoui : le complexe est creusé dans le massif et relié au dehors par des tunnels.
   Chaque recette DÉCLARE SES RÉGLAGES dans « regl » : le menu Monde se construit à partir de cette liste et n'affiche rien d'autre.
   Une ligne vaut ['sub',titre], ['num',clé,libellé,minimum,maximum,valeur de départ] ou ['sel',clé,libellé,choix,valeur de départ].
   Ajouter une recette, c'est ajouter une entrée ici : le menu n'est pas à retoucher.
   La valeur en cours d'un réglage est dans GEN[clé] (c'est là que la génération la lit) ; celles des autres recettes attendent dans
   GEN.rec[recette], pour que changer de recette et revenir ne perde rien. Les réglages des zones (clés « z… ») donnent un CENTRE :
   la génération tire autour à chaque carte (voir autour()). */
/* Ambiances (21 novembre 2026 ; séparées en deux listes le 22 novembre 2026, demande de l'utilisateur).
   Deux préréglages indépendants, choisis sous la recette, en haut du menu Monde :
   – AMB_MONDE, l'archétype MONDE : commun à toutes les recettes. Il règle la colonne de gauche et elle seule : le terrain
     (eau, montagne, gouffre, herbe), le relief (méthode, remplissage, itérations, grain, regroupement) et le sol sous roche
     des recettes souterraines (cvMont, cvGouf, cvRoc). Il remet d'abord ces réglages à AMB_DEF, puis pose les siens.
   – AMBIANCES[recette], l'archétype BÂTI : propre à chaque recette. Il règle la colonne de droite et elle seule (massif,
     tunnels, complexe, cavernes, bâtiments…) : il la remet à ses valeurs de départ, puis pose les siennes.
   Toucher ensuite à un curseur repasse sur « Personnalisée » la liste de SA colonne seulement.
   RÈGLE (22 novembre 2026) : tout réglage de génération ajouté plus tard va dans l'une des deux colonnes (MONDE_KEYS à gauche,
   « regl » de la recette à droite), et les ambiances de cette colonne doivent lui donner une valeur dès qu'il change leur caractère.
   Les boutons Lab → Niv1/Niv2/Niv3 tirent une ambiance de chaque liste (hasardReglages) ; REGEN relance les réglages en cours. */
/* Quatorze mondes, chacun reconnaissable d'un coup d'œil. Les leviers : ce qui domine (rien, herbe, eau, montagne, gouffre),
   la forme des taches (méthode : « bruit » fait des chaînes et des failles, l'automate des taches ; peu d'itérations avec un fort
   remplissage les déchiquette, beaucoup les arrondit), leur taille (grain) et leur rassemblement (regroupement : 0 éparpillé,
   100 une seule grande région). Le sol sous roche suit le même caractère, à l'échelle plus douce des cavernes. */
/* Archétypes bâtis : la colonne de droite seulement, une dizaine par recette. */
const ambNom=(rec,a)=>((mDRecettes.AMBIANCES[rec]||{})[a]||{}).n||'';
const ambMNom=a=>(mDRecettes.AMB_MONDE[a]||{}).n||'';
// le nom affiché dans le Statut et à l'arrivée
const ambDouble=()=>[ambMNom(ET.GEN.ambM),ambNom(ET.GEN.recette,ET.GEN.amb)].filter(Boolean).join(' · ');
// archétype bâti : la colonne de droite seulement
function ambiance(a,rec){rec=rec||ET.GEN.recette;const A=(mDRecettes.AMBIANCES[rec]||{})[a];if(!A)return;
  for(const l of recLignes(rec))if(l[1]!=='amb')ET.GEN[l[1]]=recDef(l);
  Object.assign(ET.GEN,A.v);ET.GEN.amb=a;}
// archétype monde : la colonne de gauche seulement
function ambMonde(a){const A=mDRecettes.AMB_MONDE[a];if(!A)return;Object.assign(ET.GEN,mDRecettes.AMB_DEF,A.v);ET.GEN.ambM=a;}
// Ce que la dernière carte « cavernes » a donné, sous les réglages (G.obt, rempli par cvBilan)
function obtenuTxt(){const r=n=>Math.round(n),N=mDNiveaux.SIZES[ET.GEN.taille][0]*mDNiveaux.SIZES[ET.GEN.taille][1],
  v=Math.max(1,Math.min(30,Math.round(N*ET.GEN.cvPart/100/Math.max(16,ET.GEN.cvTaille*Math.max(.3,Math.min(1,N/6144))))));
  let s=`Ces réglages visent environ ${v} caverne${v>1?'s':''}.`;const o=typeof ET.G!=='undefined'&&ET.G&&(mDRecettes.RECETTES[ET.G.recette]||{}).cavernes&&ET.G.obt;
  if(o)s+=` Carte en cours : ${r(o.cav)} % de cavernes (visé ${r(o.vise.cav)}) · ${o.nb} caverne${o.nb>1?'s':''} (${o.vise.nb}) · ${o.bat} bâtiment${o.bat>1?'s':''} (${o.vise.bat}) · ${r(o.surf)} % bâti (${r(o.vise.surf)}) · ${({mel:'zones mélangées',cote:'un côté chacun',cite:'cité au centre',cav:'cavernes au centre'})[o.dispo]}.`;
  return s;}
if(!mDRecettes.RECETTES[ET.GEN.recette])ET.GEN.recette='atterrissage';
const ENFOUI=()=>!!(mDRecettes.RECETTES[ET.GEN.recette]||{}).enfoui;
const recLignes=r=>mDRecettes.RECETTES[r].regl.filter(l=>l[0]!=='sub');
const recBon=(l,v)=>l[0]==='num'?typeof v==='number'&&v>=l[3]&&v<=l[4]:l[3].some(([o])=>o===v);
// valeur de départ ; ce qui suit est la fourchette dans laquelle le bouton REGEN tire au hasard (rien : réglage laissé tel quel)
const recDef=l=>l[0]==='num'?l[5]:l[4];
// range les réglages de la recette en cours dans GEN.rec
function recRange(){if(!ET.GEN.rec||typeof ET.GEN.rec!=='object')ET.GEN.rec={};const o=ET.GEN.rec[ET.GEN.recette]={};
  for(const l of recLignes(ET.GEN.recette))o[l[1]]=ET.GEN[l[1]];}
// passe à la recette r : ses valeurs gardées, sinon celles en cours (réglages communs), sinon les valeurs de départ
function recPrend(r){if(!mDRecettes.RECETTES[r])r='atterrissage';const s=(ET.GEN.rec&&ET.GEN.rec[r])||{};
  // l'ambiance ne se transmet pas d'une recette à l'autre : deux recettes ont des ambiances de même clé
  for(const l of recLignes(r)){const k=l[1],d=recDef(l);ET.GEN[k]=recBon(l,s[k])?s[k]:k!=='amb'&&recBon(l,ET.GEN[k])?ET.GEN[k]:d;}
  ET.GEN.recette=r;}
recPrend(ET.GEN.recette);
/* Tirage au hasard (22 novembre 2026 ; avant : case « Réglages au hasard » sous REGEN, retirée) : un archétype monde et un
   archétype bâti de la recette en cours, tirés chacun dans sa liste. Seuls les boutons Lab → Niv1/Niv2/Niv3 s'en servent ;
   REGEN relance les réglages en cours, la descente aussi. Les curseurs donnant un centre, chaque carte varie déjà autour. */
function hasardReglages(){const m=Object.keys(mDRecettes.AMB_MONDE),b=Object.keys(mDRecettes.AMBIANCES[ET.GEN.recette]||{});
  ambMonde(m[mBase.rnd(0,m.length-1)]);if(b.length)ambiance(b[mBase.rnd(0,b.length-1)]);saveGen();buildGen();}
// valeur tirée autour du centre donné par un curseur : centre × (1 ± p)
const autour=(k,p)=>ET.GEN[k]*(1+(Math.random()*2-1)*p);
const setv=(id,v)=>{const e=mBase.$(id);if(e)e.value=v;};
function setTaille(v){v=Math.max(1,Math.min(5,Math.round(+v||4)));ET.GEN.taille=v;setv('gr-taille',v);setv('gn-taille',v);
  const e=mBase.$('genTaille');
    if(e)e.textContent=`${mDNiveaux.SIZES[v][0]} × ${mDNiveaux.SIZES[v][1]} cases${v===4?' (taille d’origine)':''}. Pour GÉNÉRER LA CARTE ; en jeu, chaque niveau a sa taille (Astroport : 4, ensuite : 3).`;saveGen();}
const saveGen=()=>{recRange();try{localStorage.setItem('np-gen',JSON.stringify(ET.GEN));}catch(e){}mBase.touchLocal();};
// recettes souterraines : la montagne et le gouffre du sol sont ceux du « sol sous roche »
const SOUS_ROCHE=()=>!!(mDRecettes.RECETTES[ET.GEN.recette]||{}).cavernes;
const GEN_VIS=()=>SOUS_ROCHE()?mDRecettes.GEN_LBL.filter(([k])=>k==='eau'||k==='herbe'):mDRecettes.GEN_LBL;
function setGen(k,v,muet){const others=GEN_VIS().reduce((a,[kk])=>a+(kk===k?0:ET.GEN[kk]),0),mx=mDRecettes.GEN_LBL.find(l=>l[0]===k)[2];
  v=Math.max(0,Math.min(mx,GEN_SUM-others,Math.round(+v||0)));ET.GEN[k]=v;setv('gr-'+k,v);setv('gn-'+k,v);if(!muet)persoAmb(k);saveGen();}
function setCA(k,v,mn,mx){v=Math.max(mn,Math.min(mx,Math.round(+v||mn)));ET.GEN[k]=v;setv('gn-'+k,v);persoAmb(k);saveGen();}
function setRel(k,v,mx){v=Math.max(0,Math.min(mx||100,Math.round(+v||0)));ET.GEN[k]=v;setv('gr-'+k,v);setv('gn-'+k,v);persoAmb(k);saveGen();}
function caState(){const off=ET.GEN.methode==='bruit';mBase.$('gn-remplissage').disabled=off;mBase.$('gn-iterations').disabled=off;}
// La faune se règle par groupes : voir 06b-groupes (19 novembre 2026 ; avant, une intensité par espèce).
// Colonne de droite du menu Monde : les réglages que déclare la recette en cours (20 novembre 2026 ; avant, une liste fixe de « Structures »).
function setS(k,v){const l=recLignes(ET.GEN.recette).find(l=>l[1]===k);if(!l)return;v=Math.max(l[3],Math.min(l[4],Math.round(+v||0)));ET.GEN[k]=v;
  setv('gr-'+k,v);setv('gn-'+k,v);persoAmb(k);saveGen();}
// un curseur touché : la liste d'archétypes de SA colonne repasse sur « Personnalisé »
function persoAmb(k){if(k==='amb'||k==='ambM'||APPLYING_AMB)return;const m=mDRecettes.MONDE_KEYS.includes(k),c=m?'ambM':'amb';
  if(ET.GEN[c]){ET.GEN[c]='';setv('gs-'+c,'');}const o=mBase.$('genObt');if(o)o.textContent=obtenuTxt();}
let APPLYING_AMB=false;
const ligneNum=(k,lb,mn,mx,v)=>`<div class="g"><label for="gn-${k}">${lb}</label><input type="range" id="gr-${k}" min="${mn}" max="${mx}" step="1" value="${v}" aria-label="${lb}"><input type="number" id="gn-${k}" min="${mn}" max="${mx}" step="1" value="${v}"></div>`;
/* Haut du menu Monde (22 novembre 2026) : la recette, puis les deux archétypes (monde, bâti) côte à côte. Viennent ensuite,
   dans le balisage, le preset de niveau (enregistrement), le bouton GÉNÉRER LA CARTE, puis les deux colonnes de réglages. */
function buildStruct(){
  recPrend(ET.GEN.recette);const rec=mDRecettes.RECETTES[ET.GEN.recette],opt=(v,t,sel)=>`<option value="${v}"${sel===v?' selected':''}>${t}</option>`;
  mBase.$('genN').innerHTML=`<label for="gs-niv">Niveau</label><select id="gs-niv">${Array.from({length:mDNiveaux.NIV_PREVUS},(_,i)=>i+1).map(n=>{const l=mDNiveaux.NIVEAUX[n];return opt(String(n),`${n}${l&&l.nom?' — '+l.nom:''}${l?'':' (à venir)'}`,String(menuNiv()));}).join('')}</select>`;
  mBase.$('genR').innerHTML=`<label for="gs-recette">Recette de niveau</label><select id="gs-recette">${Object.keys(mDRecettes.RECETTES).map(k=>opt(k,mDRecettes.RECETTES[k].n,ET.GEN.recette)).join('')}</select>`;
  mBase.$('genA').innerHTML=`<label for="gs-ambM">Archétype monde</label><select id="gs-ambM">${opt('','Personnalisé',ET.GEN.ambM||'')}${Object.keys(mDRecettes.AMB_MONDE).map(k=>opt(k,mDRecettes.AMB_MONDE[k].n,ET.GEN.ambM)).join('')}</select>`
   +`<label for="gs-amb">Archétype bâti</label><select id="gs-amb">${opt('','Personnalisé',ET.GEN.amb||'')}${Object.keys(mDRecettes.AMBIANCES[ET.GEN.recette]||{}).map(k=>opt(k,mDRecettes.AMBIANCES[ET.GEN.recette][k].n,ET.GEN.amb)).join('')}</select>`;
  mBase.$('genSTitre').textContent=rec.titre||'Structures';
  mBase.$('genS').innerHTML=rec.regl.map(l=>{const [ty,k,lb]=l;
    if(ty==='sub')return `<div class="sub">${k}</div>`;
    if(k==='amb')return '';
    if(ty==='sel')return `<div class="g2"><label for="gs-${k}">${lb}</label><select id="gs-${k}">${l[3].map(([v,t])=>`<option value="${v}"${ET.GEN[k]===v?' selected':''}>${t}</option>`).join('')}</select></div>`;
    return ligneNum(k,lb,l[3],l[4],ET.GEN[k]);}).join('')
   +(rec.cavernes?`<div class="sum" id="genObt">${obtenuTxt()}</div>`:'')+`<div class="sum">${rec.aide||''}</div>`;
  mBase.$('gs-niv').addEventListener('change',e=>{const n=+e.target.value,l=mDNiveaux.NIVEAUX[n];ET.MENU_NIV=n;
    if(l&&l.recette!==ET.GEN.recette){recRange();recPrend(l.recette);saveGen();buildGen();}else buildStruct();mondeListe('');mBase.$('mdNom').value='';mondeMsg('');mBase.$('gs-niv').focus();});
  mBase.$('gs-recette').addEventListener('change',e=>{ET.MENU_NIV=mBase.NIV_RECETTE(e.target.value);recRange();recPrend(e.target.value);saveGen();buildGen();mondeListe('');mBase.$('gs-recette').focus();});
  mBase.$('gs-ambM').addEventListener('change',e=>{const v=e.target.value;if(v)ambMonde(v);else ET.GEN.ambM='';saveGen();buildGen();mBase.$('gs-ambM').focus();});
  mBase.$('gs-amb').addEventListener('change',e=>{const v=e.target.value;if(v)ambiance(v);else ET.GEN.amb='';saveGen();buildGen();mBase.$('gs-amb').focus();});
  for(const l of recLignes(ET.GEN.recette)){const k=l[1];if(k==='amb')continue;
    if(l[0]==='sel')mBase.$('gs-'+k).addEventListener('change',e=>{const v=e.target.value;ET.GEN[k]=typeof l[4]==='number'?+v:v;persoAmb(k);saveGen();});
    else{mBase.$('gr-'+k).addEventListener('input',e=>setS(k,e.target.value));mBase.$('gn-'+k).addEventListener('change',e=>setS(k,e.target.value));}}
}
// Colonne de gauche : le monde. Recettes souterraines : la montagne et le gouffre du dehors n'y servent pas, le « sol sous roche » les remplace.
function buildGen(){const sr=SOUS_ROCHE();
  mBase.$('gen').innerHTML=`<div class="g"><label for="gn-taille">Taille de la carte</label><input type="range" id="gr-taille" min="1" max="5" step="1" value="${ET.GEN.taille}" aria-label="Taille de la carte, de 1 à 5"><input type="number" id="gn-taille" min="1" max="5" step="1" value="${ET.GEN.taille}"></div><div class="sum" id="genTaille"></div>`
   +(sr?'<div class="sub">Sol des cavernes</div>':'<div class="sub">Terrain</div>')
   +GEN_VIS().map(([k,l,mx])=>ligneNum(k,l+' (%)',0,mx,ET.GEN[k])).join('')
   +(sr?mDRecettes.SOL_LBL.map(([k,l,mx])=>ligneNum(k,l+' (%)',0,mx,ET.GEN[k]??mDRecettes.AMB_DEF[k])).join(''):'')
   +'<div class="sub">Relief (montagnes et gouffres)</div>'
   +`<div class="g2"><label for="gm">Méthode</label><select id="gm">${mDRecettes.METHODS.map(([v,l])=>`<option value="${v}"${ET.GEN.methode===v?' selected':''}>${l}</option>`).join('')}</select></div>`
   +`<div class="g2"><label for="gn-remplissage">Remplissage initial (%)</label><input type="number" id="gn-remplissage" min="35" max="70" value="${ET.GEN.remplissage}"></div>`
   +`<div class="g2"><label for="gn-iterations">Itérations</label><input type="number" id="gn-iterations" min="1" max="10" value="${ET.GEN.iterations}"></div>`
   +[['grain','Grain (0 : émietté · 100 : massif)'],['regroupe','Regroupement par régions']].map(([k,l])=>ligneNum(k,l,0,100,ET.GEN[k])).join('');
  GEN_VIS().forEach(([k])=>{mBase.$('gr-'+k).addEventListener('input',e=>setGen(k,e.target.value));mBase.$('gn-'+k).addEventListener('change',e=>setGen(k,e.target.value));});
  if(sr)mDRecettes.SOL_LBL.forEach(([k,,mx])=>{mBase.$('gr-'+k).addEventListener('input',e=>setRel(k,e.target.value,mx));mBase.$('gn-'+k).addEventListener('change',e=>setRel(k,e.target.value,mx));});
  mBase.$('gr-taille').addEventListener('input',e=>setTaille(e.target.value));
    mBase.$('gn-taille').addEventListener('change',e=>setTaille(e.target.value));setTaille(ET.GEN.taille);
  buildStruct();
  mBase.$('gm').addEventListener('change',e=>{ET.GEN.methode=e.target.value;persoAmb('methode');saveGen();caState();});
  mBase.$('gn-remplissage').addEventListener('change',e=>setCA('remplissage',e.target.value,35,70));
  mBase.$('gn-iterations').addEventListener('change',e=>setCA('iterations',e.target.value,1,10));
  for(const k of ['grain','regroupe']){mBase.$('gr-'+k).addEventListener('input',e=>setRel(k,e.target.value));
    mBase.$('gn-'+k).addEventListener('change',e=>setRel(k,e.target.value));}
  mDRecettes.GEN_LBL.forEach(([k,,mx])=>{if(ET.GEN[k]>mx)ET.GEN[k]=mx;});setGen('eau',ET.GEN.eau,true);caState();
}


/* ---------- Menu Monde (15 novembre 2026) : Génération et Life réunis dans une fenêtre, comme le Tile editor ----------
   Archétype de monde : les réglages en cours (relief, taille, faune) enregistrés sous un nom ; MONDES = {nom:{gen:{…},vie:{…}}}, mémorisé
   sous np-mondes. (Les six biomes de la descente ont disparu de la liste le 16 novembre 2026, avec la descente elle-même.) */
/* Presets enregistrés, versionnés (00r-reglages-joueur.js). Conversion depuis la version 0 : ceux d'avant le 21 novembre 2026 sont
   effacés (demande de l'utilisateur : les ambiances les remplacent ; dans le navigateur c'était le marqueur « np-mondes-v ») et
   la faune que portaient ceux d'avant le 18 novembre est jetée. */
mReglagesJoueur.reglConv('mondes',0,(m,c)=>{
  if(c.local){const ok=c.marque('np-mondes-v')==='2';c.oublie('np-mondes-v');if(!ok)return {};}
  else if(!(c.le>Date.parse('2026-11-21T05:00:00Z')))return null;
  if(m&&typeof m==='object')for(const n in m)if(m[n]&&m[n].vie)delete m[n].vie;
  return m;});
ET.MONDES={};try{const m=mReglagesJoueur.reglLocal('mondes','np-mondes');if(m&&typeof m==='object')ET.MONDES=m;}catch(e){}
const saveMondes=()=>{mReglagesJoueur.reglEcrit('mondes','np-mondes',ET.MONDES);mBase.touchLocal();};
const mdEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* Presets de niveau (22 novembre 2026 ; avant, « archétypes de monde ») : la recette, les deux archétypes choisis (monde et
   bâti) et tous les curseurs des deux colonnes, enregistrés sous un nom : MONDES = {nom:{recette,gen:{…}}}, mémorisé sous
   np-mondes. La liste ne montre que les presets de la recette en cours (et ceux d'avant, sans recette). La taille de la carte
   n'est ni enregistrée ni rechargée. */
function menuNiv(){return ET.MENU_NIV||mBase.NIV_RECETTE(ET.GEN.recette);}
/* Presets par niveau (30 novembre 2026) : un preset porte le niveau affiché en haut du menu quand on l'enregistre (`niv`). Ceux
   d'avant n'ont pas de niveau : ils restent rattachés à leur recette, donc au premier niveau qui la porte. */
const mondeNiv=m=>m.niv||(m.recette?mBase.NIV_RECETTE(m.recette):0);
const mondeDeRec=m=>!m.niv&&!m.recette||mondeNiv(m)===menuNiv()||(!m.niv&&m.recette===ET.GEN.recette);
// en jeu, le niveau n tire un de ses presets au hasard et l'applique ; sans preset, les réglages en cours pour sa recette restent
function mondeTire(n){const l=Object.keys(ET.MONDES).filter(k=>ET.MONDES[k]&&mondeNiv(ET.MONDES[k])===n);
  if(!l.length)return null;const k=l[Math.floor(Math.random()*l.length)];mondeApplique(ET.MONDES[k]);return k;}
function mondeListe(sel){const noms=Object.keys(ET.MONDES).filter(n=>ET.MONDES[n]&&mondeDeRec(ET.MONDES[n])).sort((a,b)=>a.localeCompare(b,'fr')),
  o=(v,l)=>`<option value="${mdEsc(v)}">${mdEsc(l)}</option>`;
  mBase.$('mdSel').innerHTML=o('','— Réglages en cours —')+(noms.length?`<optgroup label="Mes presets">${noms.map(n=>o('u:'+n,n)).join('')}</optgroup>`:'');
  mBase.$('mdSel').value=sel||'';if(mBase.$('mdSel').selectedIndex<0)mBase.$('mdSel').value='';}
function mondeMsg(t,err){const m=mBase.$('mdMsg');m.textContent=t;m.className='saved'+(err?' err':'');}
// applique un preset : sa recette, puis les réglages des deux colonnes et les deux archétypes (les champs absents gardent leur valeur)
function mondeApplique(m){const gen=m.gen||{};
  if(m.recette&&mDRecettes.RECETTES[m.recette]&&m.recette!==ET.GEN.recette){recRange();recPrend(m.recette);}
  for(const k of mDRecettes.MONDE_KEYS.concat(recLignes(ET.GEN.recette).map(l=>l[1]),['ambM']))if(gen[k]!=null)ET.GEN[k]=gen[k];
  saveGen();buildGen();}
function mondeCharge(v){
  if(v.startsWith('u:')){const n=v.slice(2),m=ET.MONDES[n];if(!m)return;mondeApplique(m);mondeListe(v);mBase.$('mdNom').value=n;
    mondeMsg(`« ${n} » chargé.`);}
  else mondeMsg('');}
function mondeSave(){const n=mBase.$('mdNom').value.trim().replace(/\s+/g,' ');if(!n){mondeMsg('Donnez un nom à ce preset.',true);
  mBase.$('mdNom').focus();return;}
  const g=Object.assign({},ET.GEN);delete g.rec;delete g.taille;
  const neuf=!ET.MONDES[n];ET.MONDES[n]={recette:ET.GEN.recette,niv:menuNiv(),gen:g};saveMondes();mondeListe('u:'+n);
    mondeMsg(neuf?`« ${n} » enregistré.`:`« ${n} » mis à jour.`);}
function mondeDel(){const v=mBase.$('mdSel').value;if(!v.startsWith('u:')){mondeMsg('Choisissez un de vos presets dans la liste.',true);return;}
  const n=v.slice(2);delete ET.MONDES[n];saveMondes();mondeListe('');mBase.$('mdNom').value='';mondeMsg(`« ${n} » supprimé.`);}
function mondeOpen(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();mondeListe(mBase.$('mdSel').value);mondeMsg('');
  mBase.$('monde').hidden=false;mBase.$('monde').querySelector('.mcard').focus();}
function mondeClose(){mBase.$('monde').hidden=true;mBase.$('mondeBtn').focus();ACC.render();}
mBase.$('mondeBtn').onclick=mondeOpen;mBase.$('mdClose').onclick=mondeClose;mBase.$('mdSave').onclick=mondeSave;mBase.$('mdDel').onclick=mondeDel;
mBase.$('mdSel').addEventListener('change',e=>mondeCharge(e.target.value));
// les réglages en cours, tels quels
mBase.$('essaiBtn').onclick=()=>{mBase.$('monde').hidden=true;mSons.unlock();mSons.SFX.start();mGeneration.newGame();ET.started=true;mBase.$('overlay').hidden=true;ACC.render();};
mBase.$('mdNom').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();mondeSave();}});
mBase.$('monde').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('monde'))mondeClose();});
return {rowsOf,curCanvas,phaseCurseur,buildCursor,GEN_SUM,ambNom,ambMNom,ambDouble,ambiance,ambMonde,obtenuTxt,ENFOUI,recLignes,recBon,recDef,recRange,recPrend,hasardReglages,autour,setv,setTaille,saveGen,SOUS_ROCHE,GEN_VIS,setGen,setCA,setRel,caState,setS,persoAmb,APPLYING_AMB,ligneNum,buildStruct,buildGen,saveMondes,mdEsc,mondeDeRec,mondeTire,menuNiv,mondeListe,mondeMsg,mondeApplique,mondeCharge,mondeSave,mondeDel,mondeOpen,mondeClose};
});
