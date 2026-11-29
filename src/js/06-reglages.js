NP.module('reglages',function(NP,ET,ACC){
Object.assign(NP.m.reglages,{rowsOf,curCanvas,phaseCurseur,buildCursor,ambiance,ambMonde,obtenuTxt,recRange,recPrend,hasardReglages,setTaille,setGen,setCA,setRel,caState,setS,persoAmb,buildStruct,buildGen,mondeListe,mondeMsg,mondeApplique,mondeCharge,mondeSave,mondeDel,mondeOpen,lifeOpen,lifeClose,mondeClose});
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
const GEN_LBL=[['eau','Eau',60],['montagne','Montagne',70],['gouffre','Gouffre',30],['herbe','Herbe',80]],GEN_SUM=80;
const METHODS=[['automate','Automate cellulaire'],['bruit','Bruit (chaînes)'],['mixte','Mixte']];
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
const STYLES_LBL=[['avant','Avant-poste'],['hangar','Hangar'],['forage','Complexe de forage'],['ruine','Ruine']];
const R_STYLE=['sel','sStyle','Archétype de structure',[['','Au hasard']].concat(STYLES_LBL),'',STYLES_LBL.map(([v])=>v)],
  // sans fourchette de hasard : 0 veut dire « pas de limite », et un tirage bas ferait un complexe de trois pièces
  R_PIECES=['num','sPieces','Pièces par structure',0,40,0],
  R_OUVERT=['num','sOuvert','Ouvertures sans porte (%)',0,100,25,[0,60]],R_VERROUS=['num','sVerrous','Portes verrouillées',0,3,1,[0,3]],
    R_SECRETS=['num','sSecrets','Pièces secrètes',0,3,1,[0,3]];
const R_AIDE='Avant-poste : petites pièces, peu de boucles. Hangar : grandes salles à piliers. Complexe de forage : couloirs et gouffres. Ruine : cavernes effondrées.';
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
const MONDE_KEYS=['eau','montagne','gouffre','herbe','methode','remplissage','iterations','grain','regroupe','cvMont','cvGouf','cvRoc'];
const AMB_DEF={eau:10,montagne:12,gouffre:4,herbe:15,methode:'automate',remplissage:55,iterations:5,grain:65,regroupe:45,
  cvMont:4,cvGouf:3,cvRoc:2};
/* Quatorze mondes, chacun reconnaissable d'un coup d'œil. Les leviers : ce qui domine (rien, herbe, eau, montagne, gouffre),
   la forme des taches (méthode : « bruit » fait des chaînes et des failles, l'automate des taches ; peu d'itérations avec un fort
   remplissage les déchiquette, beaucoup les arrondit), leur taille (grain) et leur rassemblement (regroupement : 0 éparpillé,
   100 une seule grande région). Le sol sous roche suit le même caractère, à l'échelle plus douce des cavernes. */
const AMB_MONDE={
  poussiere:{n:'Désert de poussière',v:{eau:0,herbe:0,montagne:3,gouffre:0,grain:50,regroupe:0,cvMont:1,cvGouf:0,cvRoc:1}},
  prairie:{n:'Prairie ondoyante',v:{eau:0,herbe:58,montagne:4,gouffre:0,grain:100,regroupe:100,cvMont:1,cvGouf:0,cvRoc:1}},
  bocage:{n:'Bocage',v:{eau:6,herbe:32,montagne:12,gouffre:0,grain:28,regroupe:15,remplissage:55,iterations:4,cvMont:4,cvGouf:0,cvRoc:3}},
  jungle:{n:'Herbes géantes',v:{eau:10,herbe:70,montagne:0,gouffre:0,grain:35,regroupe:0,methode:'mixte',cvMont:0,cvGouf:0,cvRoc:2}},
  archipel:{n:'Archipel',v:{eau:44,herbe:10,montagne:3,gouffre:0,grain:40,regroupe:0,cvMont:1,cvGouf:0,cvRoc:1}},
  lac:{n:'Mer intérieure',v:{eau:40,herbe:8,montagne:4,gouffre:0,grain:100,regroupe:100,cvMont:1,cvGouf:0,cvRoc:1}},
  marais:{n:'Marais',v:{eau:24,herbe:44,montagne:1,gouffre:0,grain:25,regroupe:10,methode:'bruit',cvMont:0,cvGouf:0,cvRoc:0}},
  canyons:{n:'Canyons',v:{eau:0,herbe:4,montagne:6,gouffre:26,grain:80,regroupe:40,methode:'bruit',cvMont:2,cvGouf:9,cvRoc:1}},
  crateres:{n:'Champ de cratères',v:{eau:2,herbe:6,montagne:4,gouffre:18,grain:60,regroupe:0,remplissage:45,iterations:9,
    cvMont:1,cvGouf:7,cvRoc:2}},
  engloutie:{n:'Terre engloutie',v:{eau:20,herbe:6,montagne:2,gouffre:16,grain:70,regroupe:60,methode:'mixte',cvMont:0,cvGouf:8,cvRoc:1}},
  chaine:{n:'Chaîne de montagnes',v:{eau:4,herbe:8,montagne:40,gouffre:1,grain:100,regroupe:100,methode:'bruit',cvMont:12,cvGouf:1,cvRoc:2}},
  pierrier:{n:'Pierrier',v:{eau:1,herbe:4,montagne:30,gouffre:2,grain:20,regroupe:0,remplissage:65,iterations:2,cvMont:10,cvGouf:1,cvRoc:8}},
  mesas:{n:'Mesas',v:{eau:0,herbe:3,montagne:26,gouffre:3,grain:100,regroupe:0,remplissage:50,iterations:10,cvMont:8,cvGouf:2,cvRoc:3}},
  toundra:{n:'Toundra fracturée',v:{eau:12,herbe:18,montagne:14,gouffre:8,grain:10,regroupe:0,methode:'mixte',remplissage:60,iterations:3,
    cvMont:6,cvGouf:4,cvRoc:5}}};
/* Archétypes bâtis : la colonne de droite seulement, une dizaine par recette. */
const AMBIANCES={
 atterrissage:{
  forteresse:{n:'Forteresse sous la montagne',v:{zExt:40,zComplexe:68,zTunnels:120,zSalles:1,zSorties:1,zPorte:14,sStyle:'hangar',
    sVerrous:3,sOuvert:10}},
  dedale:{n:'Dédale de tunnels',v:{zExt:44,zComplexe:20,zTunnels:400,zSalles:8,zSorties:3,zPorte:45,sStyle:'avant'}},
  ruines:{n:'Ruines effondrées',v:{zForme:'coin',zExt:55,zComplexe:58,sStyle:'ruine',sOuvert:70,sSecrets:3,sVerrous:0}},
  poste:{n:'Petit poste isolé',v:{zExt:75,zComplexe:15,zTunnels:140,zSalles:2,zSorties:1,zPorte:25,sStyle:'avant',sPieces:5}},
  mine:{n:'Mine abandonnée',v:{zExt:50,zComplexe:40,zTunnels:330,zSalles:5,zSorties:2,zPorte:38,sStyle:'forage',sVerrous:1}},
  coffre:{n:'Coffre-fort',v:{zExt:60,zComplexe:30,zTunnels:200,zSalles:1,zSorties:1,zPorte:42,sStyle:'forage',sVerrous:3,
    sSecrets:3,sOuvert:5}},
  falaise:{n:'Falaise',v:{zForme:'cote',zExt:68,zComplexe:45,zTunnels:160,zSalles:2,zSorties:3,zPorte:20,sStyle:'hangar',sOuvert:45}},
  terrier:{n:'Terrier',v:{zForme:'coin',zExt:58,zComplexe:25,zTunnels:380,zSalles:7,zSorties:2,zPorte:30,sStyle:'avant',sOuvert:40}},
  hangars:{n:'Hangars creusés',v:{zExt:48,zComplexe:62,zTunnels:180,zSalles:3,zSorties:2,sStyle:'hangar',sOuvert:60,sVerrous:1}},
  sanctuaire:{n:'Sanctuaire caché',v:{zExt:70,zComplexe:22,zTunnels:260,zSalles:4,zSorties:1,zPorte:45,sStyle:'ruine',
    sSecrets:3,sOuvert:30}}},
 cavernes:{
  sauvage:{n:'Grottes sauvages',v:{cvDispo:'mel',cvPart:45,cvTaille:300,cvVar:70,cvForme:70,cvBoyaux:3,cvCuls:3,cvBati:1,
    cvSurf:6,cvPieces:4}},
  cathedrale:{n:'Cathédrale',v:{cvDispo:'cav',cvPart:40,cvTaille:800,cvVar:30,cvEcart:6,cvForme:35,cvLarg:2,cvBoyaux:1,cvCuls:1,
    cvBati:2,cvSurf:10}},
  termitiere:{n:'Termitière',v:{cvDispo:'mel',cvPart:26,cvTaille:50,cvVar:20,cvEcart:2,cvForme:40,cvSinu:70,cvBoyaux:5,cvCuls:5,
    cvBati:2,cvSurf:10}},
  cite:{n:'Cité enfouie',v:{cvDispo:'cite',cvPart:18,cvTaille:120,cvBati:4,cvSurf:30,cvPieces:12,cvPortes:2}},
  postes:{n:'Avant-postes',v:{cvDispo:'mel',cvPart:30,cvTaille:160,cvBati:5,cvSurf:12,cvPieces:4,sStyle:'avant'}},
  front:{n:'Front de taille',v:{cvDispo:'cote',cvPart:35,cvTaille:260,cvVar:50,cvBati:3,cvSurf:22,cvPortes:2,sStyle:'forage'}},
  englouties:{n:'Ruines englouties',v:{cvPart:40,cvTaille:260,cvForme:30,cvBati:3,cvSurf:12,sStyle:'ruine',sOuvert:60,sSecrets:3}},
  boyaux:{n:'Dédale de boyaux',v:{cvDispo:'mel',cvPart:15,cvTaille:45,cvVar:30,cvEcart:3,cvSinu:90,cvBoyaux:6,cvCuls:6,cvLarg:1,cvBati:3,
    cvSurf:8,cvPieces:3}},
  bunker:{n:'Bunker',v:{cvDispo:'cite',cvPart:14,cvTaille:140,cvVar:20,cvBati:1,cvSurf:34,cvPieces:20,cvPortes:1,sStyle:'forage',
    sVerrous:3,sOuvert:5}},
  dechiquetees:{n:'Grottes déchiquetées',v:{cvPart:46,cvTaille:360,cvForme:95,cvVar:60,cvEcart:2,cvSinu:80,cvBati:1,cvSurf:6}}},
 base:{
  citadelle:{n:'Citadelle',v:{cvDispo:'cite',cvBati:5,cvSurf:42,cvPortes:2,bsTunnels:90,sStyle:'forage',sVerrous:2}},
  ruche:{n:'Ruche',v:{cvDispo:'mel',cvBati:6,cvSurf:36,cvPieces:7,cvPortes:3,bsTunnels:180,bsSalles:3,sStyle:'avant'}},
  ailes:{n:'Deux ailes',v:{cvDispo:'cote',cvBati:2,cvSurf:34,cvPieces:14,cvPortes:2,bsTunnels:120}},
  piege:{n:'Complexe piégé',v:{cvDispo:'cite',cvBati:4,cvSurf:40,bsMachines:220,sVerrous:3,sStyle:'forage',bsTunnels:60}},
  morte:{n:'Base morte',v:{cvDispo:'mel',cvBati:5,cvSurf:34,bsMachines:40,sStyle:'ruine',sOuvert:75,sVerrous:0,sSecrets:3,cvPart:13}},
  mine:{n:'Galeries de mine',v:{cvDispo:'mel',cvBati:4,cvSurf:24,cvPieces:5,bsTunnels:290,bsSalles:5,cvCuls:5,sStyle:'avant'}},
  atrium:{n:'Grand atrium',v:{cvDispo:'cav',cvPart:20,cvTaille:560,cvBati:4,cvSurf:30,sOuvert:60}},
  adossee:{n:'Base adossée',v:{cvDispo:'cote',cvPart:18,cvTaille:500,cvBati:4,cvSurf:32}},
  blockhaus:{n:'Blockhaus',v:{cvDispo:'cite',cvBati:3,cvSurf:40,cvPieces:18,cvPortes:1,sStyle:'forage',sVerrous:3,sOuvert:5,
    bsTunnels:50,bsSalles:1}},
  hangars:{n:'Hangars de maintenance',v:{cvDispo:'mel',cvBati:4,cvSurf:42,cvPortes:2,sStyle:'hangar',sOuvert:55,bsTunnels:100}}},
 classique:{
  isole:{n:'Avant-poste isolé',v:{structure:5,sNb:1,sStyle:'avant',sPieces:4}},
  citadelle:{n:'Citadelle',v:{structure:46,sNb:1,sStyle:'forage',sEntrees:2,sVerrous:3,sOuvert:10}},
  jumelles:{n:'Bases jumelles',v:{structure:24,sNb:2,sStyle:'avant',sEntrees:1}},
  hangars:{n:'Hangars',v:{structure:30,sNb:2,sStyle:'hangar',sOuvert:60}},
  ruines:{n:'Ruines',v:{structure:16,sStyle:'ruine',sOuvert:80,sSecrets:3,sVerrous:0}},
  hameau:{n:'Hameau',v:{structure:20,sNb:2,sStyle:'avant',sOuvert:50,sEntrees:3}},
  entrepot:{n:'Entrepôt',v:{structure:12,sNb:1,sStyle:'hangar',sEntrees:1}},
  station:{n:'Station de forage',v:{structure:14,sNb:1,sStyle:'forage',sVerrous:2}},
  labyrinthe:{n:'Labyrinthe',v:{structure:55,sNb:1,sStyle:'forage',sOuvert:0,sSecrets:3,sVerrous:2,sEntrees:1}},
  camp:{n:'Camp ouvert',v:{structure:10,sNb:2,sStyle:'avant',sOuvert:90,sVerrous:0,sSecrets:0}}}};
const ambNom=(rec,a)=>((AMBIANCES[rec]||{})[a]||{}).n||'';
const ambMNom=a=>(AMB_MONDE[a]||{}).n||'';
// le nom affiché dans le Statut et à l'arrivée
const ambDouble=()=>[ambMNom(ET.GEN.ambM),ambNom(ET.GEN.recette,ET.GEN.amb)].filter(Boolean).join(' · ');
// gardé dans « regl » pour être rangé par recette ; affiché en haut du menu, pas dans la colonne
const R_AMB=rec=>['sel','amb','Archétype bâti',[['',
  'Personnalisé']].concat(Object.keys(AMBIANCES[rec]||{}).map(k=>[k,AMBIANCES[rec][k].n])),''];
// archétype bâti : la colonne de droite seulement
function ambiance(a,rec){rec=rec||ET.GEN.recette;const A=(AMBIANCES[rec]||{})[a];if(!A)return;
  for(const l of recLignes(rec))if(l[1]!=='amb')ET.GEN[l[1]]=recDef(l);
  Object.assign(ET.GEN,A.v);ET.GEN.amb=a;}
// archétype monde : la colonne de gauche seulement
function ambMonde(a){const A=AMB_MONDE[a];if(!A)return;Object.assign(ET.GEN,AMB_DEF,A.v);ET.GEN.ambM=a;}
// Ce que la dernière carte « cavernes » a donné, sous les réglages (G.obt, rempli par cvBilan)
function obtenuTxt(){const r=n=>Math.round(n),N=mBase.SIZES[ET.GEN.taille][0]*mBase.SIZES[ET.GEN.taille][1],
  v=Math.max(1,Math.min(30,Math.round(N*ET.GEN.cvPart/100/Math.max(16,ET.GEN.cvTaille*Math.max(.3,Math.min(1,N/6144))))));
  let s=`Ces réglages visent environ ${v} caverne${v>1?'s':''}.`;const o=typeof ET.G!=='undefined'&&ET.G&&(RECETTES[ET.G.recette]||{}).cavernes&&ET.G.obt;
  if(o)s+=` Carte en cours : ${r(o.cav)} % de cavernes (visé ${r(o.vise.cav)}) · ${o.nb} caverne${o.nb>1?'s':''} (${o.vise.nb}) · ${o.bat} bâtiment${o.bat>1?'s':''} (${o.vise.bat}) · ${r(o.surf)} % bâti (${r(o.vise.surf)}) · ${({mel:'zones mélangées',cote:'un côté chacun',cite:'cité au centre',cav:'cavernes au centre'})[o.dispo]}.`;
  return s;}
const RECETTES={atterrissage:{n:'Extérieur, montagne, complexe enfoui',zones:true,enfoui:true,titre:'Massif, tunnels, complexe',
    aide:'Chaque curseur donne un centre : la carte varie autour à chaque tirage. '+R_AIDE,
    regl:[R_AMB('atterrissage'),['sub','Massif'],['sel','zForme','Forme du massif',[['','Au hasard'],['cote','Un côté'],['coin','Un coin']],'',['cote','coin']],
      ['num','zExt','Part d’extérieur (%)',35,80,60,[40,75]],['num','zComplexe','Taille du complexe (% du massif)',10,70,45,[25,65]],
      ['sub','Tunnels'],['num','zTunnels','Taille du réseau (cases)',100,400,245,[140,380]],['num','zSalles','Salles de tunnel',0,8,4,[1,7]],
      ['num','zSorties','Sorties du réseau',1,3,2,[1,3]],['num','zPorte','Éloignement de la porte (cases)',10,45,30,[15,42]],
      ['sub','Complexe'],R_STYLE,R_PIECES,R_OUVERT,R_VERROUS,R_SECRETS]},
  cavernes:{n:'Réseau de cavernes, bâtiments enchâssés',zones:true,enfoui:true,cavernes:true,sansVaisseau:true,
    titre:'Cavernes, boyaux, bâtiments',
    aide:'Tout est sous roche : '+ET.NOM_FOREUSE+' arrive par un puits. Chaque curseur donne un centre : la carte varie autour à chaque tirage. Le sol des cavernes (eau, herbe, montagne, gouffre, rochers) se règle dans la colonne Monde. '+R_AIDE,
    regl:[R_AMB('cavernes'),
      ['sel','cvDispo','Disposition des zones',[['','Au hasard'],['mel','Mélangée'],['cote','Cavernes d’un côté, bâti de l’autre'],['cite','Cité au centre'],['cav','Cavernes au centre']],'',['mel','cote','cite','cav']],
      ['sub','Cavernes'],['num','cvPart','Part de cavernes (% de la carte)',10,60,32,[22,45]],['num','cvTaille','Taille des cavernes (cases)',30,800,240,[60,450]],
      ['num','cvVar','Variété des tailles (0 : toutes pareilles)',0,100,40,[10,80]],['num','cvEcart','Roche entre deux cavernes (cases)',1,8,3,[2,5]],
      ['num','cvForme','Forme (0 : ronde · 100 : déchiquetée)',0,100,50,[20,80]],
      ['sub','Boyaux'],['num','cvLarg','Largeur des boyaux',1,3,1,[1,2]],['num','cvSinu','Sinuosité',0,100,50,[20,80]],
      ['num','cvBoyaux','Boucles entre cavernes',0,6,2,[0,4]],['num','cvCuls','Culs-de-sac',0,6,2,[0,4]],
      ['sub','Bâtiments'],['num','cvBati','Nombre de bâtiments',1,6,2,[1,4]],['num','cvSurf','Surface bâtie (% de la carte)',5,40,14,[8,24]],
      ['num','cvPieces','Pièces par bâtiment (0 : automatique)',0,25,0],['num','cvPortes','Portes par bâtiment',1,3,1,[1,2]],
      R_STYLE,R_OUVERT,R_VERROUS,R_SECRETS]},
  base:{n:'Grande base, poches extérieures, tunnels',zones:true,enfoui:true,cavernes:true,base:true,sansVaisseau:true,
    titre:'Base, poches, tunnels',
    aide:''+ET.NOM_FOREUSE+' débouche dans une aile de la base. Les ailes sont reliées par un réseau de tunnels ; une ou deux poches de terrain naturel servent d’extérieur. Les salles-machines (lasers, ponts, piles, dépôts) se règlent ici et dans Lab → Artefacts. Chaque curseur donne un centre. '+R_AIDE,
    regl:[R_AMB('base'),['sel','cvDispo','Disposition',[['','Au hasard'],['mel','Ailes et poches mêlées'],['cote','Base d’un côté, poches de l’autre'],['cite','Base au centre'],['cav','Poche au centre']],'cite',['mel','cote','cite']],
      ['sub','Base'],['num','cvBati','Ailes de la base',2,6,5,[4,6]],['num','cvSurf','Surface bâtie (% de la carte)',18,45,38,[32,42]],
      ['num','cvPieces','Pièces par aile (0 : automatique)',0,25,0],['num','cvPortes','Portes par aile',1,3,2,[2,3]],['num','bsMachines','Salles-machines (% de la fréquence du Lab)',0,250,100,[70,160]],
      ['sub','Poches extérieures'],['num','cvPart','Part de la carte (%)',8,22,9,[8,13]],['num','cvTaille','Taille d’une poche (cases)',120,600,320,[240,420]],['num','cvForme','Forme (0 : ronde · 100 : déchiquetée)',0,100,50,[20,80]],
      ['sub','Tunnels'],['num','bsTunnels','Galeries en plus (cases)',0,300,110,[60,200]],['num','bsSalles','Salles de tunnel',0,5,2,[1,4]],
      ['num','cvBoyaux','Boucles entre poches',0,6,1,[0,2]],['num','cvCuls','Culs-de-sac des poches',0,6,2,[0,3]],['num','cvSinu','Sinuosité',0,100,50,[20,80]],
      R_STYLE,R_OUVERT,R_VERROUS,R_SECRETS]},
  classique:{n:'Classique : terrain partout, bâtiments posés dessus',titre:'Structures',aide:R_AIDE,
    regl:[R_AMB('classique'),R_STYLE,['sel','sNb','Nombre de structures',[[0,'Une ou deux'],[1,'Une'],[2,'Deux']],0,[0,1,2]],['num',
      'structure','Surface bâtie (%)',0,70,10,[6,22]],
      R_PIECES,['num','sEntrees','Portes d’entrée',0,4,0],R_OUVERT,R_VERROUS,R_SECRETS]}};
if(!RECETTES[ET.GEN.recette])ET.GEN.recette='atterrissage';
const ENFOUI=()=>!!(RECETTES[ET.GEN.recette]||{}).enfoui;
const recLignes=r=>RECETTES[r].regl.filter(l=>l[0]!=='sub');
const recBon=(l,v)=>l[0]==='num'?typeof v==='number'&&v>=l[3]&&v<=l[4]:l[3].some(([o])=>o===v);
// valeur de départ ; ce qui suit est la fourchette dans laquelle le bouton REGEN tire au hasard (rien : réglage laissé tel quel)
const recDef=l=>l[0]==='num'?l[5]:l[4];
// range les réglages de la recette en cours dans GEN.rec
function recRange(){if(!ET.GEN.rec||typeof ET.GEN.rec!=='object')ET.GEN.rec={};const o=ET.GEN.rec[ET.GEN.recette]={};
  for(const l of recLignes(ET.GEN.recette))o[l[1]]=ET.GEN[l[1]];}
// passe à la recette r : ses valeurs gardées, sinon celles en cours (réglages communs), sinon les valeurs de départ
function recPrend(r){if(!RECETTES[r])r='atterrissage';const s=(ET.GEN.rec&&ET.GEN.rec[r])||{};
  // l'ambiance ne se transmet pas d'une recette à l'autre : deux recettes ont des ambiances de même clé
  for(const l of recLignes(r)){const k=l[1],d=recDef(l);ET.GEN[k]=recBon(l,s[k])?s[k]:k!=='amb'&&recBon(l,ET.GEN[k])?ET.GEN[k]:d;}
  ET.GEN.recette=r;}
recPrend(ET.GEN.recette);
/* Tirage au hasard (22 novembre 2026 ; avant : case « Réglages au hasard » sous REGEN, retirée) : un archétype monde et un
   archétype bâti de la recette en cours, tirés chacun dans sa liste. Seuls les boutons Lab → Niv1/Niv2/Niv3 s'en servent ;
   REGEN relance les réglages en cours, la descente aussi. Les curseurs donnant un centre, chaque carte varie déjà autour. */
function hasardReglages(){const m=Object.keys(AMB_MONDE),b=Object.keys(AMBIANCES[ET.GEN.recette]||{});
  ambMonde(m[mBase.rnd(0,m.length-1)]);if(b.length)ambiance(b[mBase.rnd(0,b.length-1)]);saveGen();buildGen();}
// valeur tirée autour du centre donné par un curseur : centre × (1 ± p)
const autour=(k,p)=>ET.GEN[k]*(1+(Math.random()*2-1)*p);
const setv=(id,v)=>{const e=mBase.$(id);if(e)e.value=v;};
function setTaille(v){v=Math.max(1,Math.min(5,Math.round(+v||4)));ET.GEN.taille=v;setv('gr-taille',v);setv('gn-taille',v);
  const e=mBase.$('genTaille');
    if(e)e.textContent=`${mBase.SIZES[v][0]} × ${mBase.SIZES[v][1]} cases${v===4?' (taille d’origine)':''}. Pour GÉNÉRER LA CARTE ; en jeu, chaque niveau a sa taille (Astroport : 4, ensuite : 3).`;saveGen();}
const saveGen=()=>{recRange();try{localStorage.setItem('np-gen',JSON.stringify(ET.GEN));}catch(e){}mBase.touchLocal();};
// recettes souterraines : la montagne et le gouffre du sol sont ceux du « sol sous roche »
const SOUS_ROCHE=()=>!!(RECETTES[ET.GEN.recette]||{}).cavernes;
const GEN_VIS=()=>SOUS_ROCHE()?GEN_LBL.filter(([k])=>k==='eau'||k==='herbe'):GEN_LBL;
const SOL_LBL=[['cvMont','Montagne',15],['cvGouf','Gouffre',10],['cvRoc','Rochers épars',8]];
function setGen(k,v,muet){const others=GEN_VIS().reduce((a,[kk])=>a+(kk===k?0:ET.GEN[kk]),0),mx=GEN_LBL.find(l=>l[0]===k)[2];
  v=Math.max(0,Math.min(mx,GEN_SUM-others,Math.round(+v||0)));ET.GEN[k]=v;setv('gr-'+k,v);setv('gn-'+k,v);if(!muet)persoAmb(k);saveGen();}
function setCA(k,v,mn,mx){v=Math.max(mn,Math.min(mx,Math.round(+v||mn)));ET.GEN[k]=v;setv('gn-'+k,v);persoAmb(k);saveGen();}
function setRel(k,v,mx){v=Math.max(0,Math.min(mx||100,Math.round(+v||0)));ET.GEN[k]=v;setv('gr-'+k,v);setv('gn-'+k,v);persoAmb(k);saveGen();}
function caState(){const off=ET.GEN.methode==='bruit';mBase.$('gn-remplissage').disabled=off;mBase.$('gn-iterations').disabled=off;}
// La faune se règle par groupes : voir 06b-groupes (19 novembre 2026 ; avant, une intensité par espèce).
// Colonne de droite du menu Monde : les réglages que déclare la recette en cours (20 novembre 2026 ; avant, une liste fixe de « Structures »).
function setS(k,v){const l=recLignes(ET.GEN.recette).find(l=>l[1]===k);if(!l)return;v=Math.max(l[3],Math.min(l[4],Math.round(+v||0)));ET.GEN[k]=v;
  setv('gr-'+k,v);setv('gn-'+k,v);persoAmb(k);saveGen();}
// un curseur touché : la liste d'archétypes de SA colonne repasse sur « Personnalisé »
function persoAmb(k){if(k==='amb'||k==='ambM'||APPLYING_AMB)return;const m=MONDE_KEYS.includes(k),c=m?'ambM':'amb';
  if(ET.GEN[c]){ET.GEN[c]='';setv('gs-'+c,'');}const o=mBase.$('genObt');if(o)o.textContent=obtenuTxt();}
let APPLYING_AMB=false;
const ligneNum=(k,lb,mn,mx,v)=>`<div class="g"><label for="gn-${k}">${lb}</label><input type="range" id="gr-${k}" min="${mn}" max="${mx}" step="1" value="${v}" aria-label="${lb}"><input type="number" id="gn-${k}" min="${mn}" max="${mx}" step="1" value="${v}"></div>`;
/* Haut du menu Monde (22 novembre 2026) : la recette, puis les deux archétypes (monde, bâti) côte à côte. Viennent ensuite,
   dans le balisage, le preset de niveau (enregistrement), le bouton GÉNÉRER LA CARTE, puis les deux colonnes de réglages. */
function buildStruct(){
  recPrend(ET.GEN.recette);const rec=RECETTES[ET.GEN.recette],opt=(v,t,sel)=>`<option value="${v}"${sel===v?' selected':''}>${t}</option>`;
  mBase.$('genR').innerHTML=`<label for="gs-recette">Recette de niveau</label><select id="gs-recette">${Object.keys(RECETTES).map(k=>opt(k,RECETTES[k].n,ET.GEN.recette)).join('')}</select>`;
  mBase.$('genA').innerHTML=`<label for="gs-ambM">Archétype monde</label><select id="gs-ambM">${opt('','Personnalisé',ET.GEN.ambM||'')}${Object.keys(AMB_MONDE).map(k=>opt(k,AMB_MONDE[k].n,ET.GEN.ambM)).join('')}</select>`
   +`<label for="gs-amb">Archétype bâti</label><select id="gs-amb">${opt('','Personnalisé',ET.GEN.amb||'')}${Object.keys(AMBIANCES[ET.GEN.recette]||{}).map(k=>opt(k,AMBIANCES[ET.GEN.recette][k].n,ET.GEN.amb)).join('')}</select>`;
  mBase.$('genSTitre').textContent=rec.titre||'Structures';
  mBase.$('genS').innerHTML=rec.regl.map(l=>{const [ty,k,lb]=l;
    if(ty==='sub')return `<div class="sub">${k}</div>`;
    if(k==='amb')return '';
    if(ty==='sel')return `<div class="g2"><label for="gs-${k}">${lb}</label><select id="gs-${k}">${l[3].map(([v,t])=>`<option value="${v}"${ET.GEN[k]===v?' selected':''}>${t}</option>`).join('')}</select></div>`;
    return ligneNum(k,lb,l[3],l[4],ET.GEN[k]);}).join('')
   +(rec.cavernes?`<div class="sum" id="genObt">${obtenuTxt()}</div>`:'')+`<div class="sum">${rec.aide||''}</div>`;
  mBase.$('gs-recette').addEventListener('change',e=>{recRange();recPrend(e.target.value);saveGen();buildGen();mondeListe('');mBase.$('gs-recette').focus();});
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
   +(sr?SOL_LBL.map(([k,l,mx])=>ligneNum(k,l+' (%)',0,mx,ET.GEN[k]??AMB_DEF[k])).join(''):'')
   +'<div class="sub">Relief (montagnes et gouffres)</div>'
   +`<div class="g2"><label for="gm">Méthode</label><select id="gm">${METHODS.map(([v,l])=>`<option value="${v}"${ET.GEN.methode===v?' selected':''}>${l}</option>`).join('')}</select></div>`
   +`<div class="g2"><label for="gn-remplissage">Remplissage initial (%)</label><input type="number" id="gn-remplissage" min="35" max="70" value="${ET.GEN.remplissage}"></div>`
   +`<div class="g2"><label for="gn-iterations">Itérations</label><input type="number" id="gn-iterations" min="1" max="10" value="${ET.GEN.iterations}"></div>`
   +[['grain','Grain (0 : émietté · 100 : massif)'],['regroupe','Regroupement par régions']].map(([k,l])=>ligneNum(k,l,0,100,ET.GEN[k])).join('');
  GEN_VIS().forEach(([k])=>{mBase.$('gr-'+k).addEventListener('input',e=>setGen(k,e.target.value));mBase.$('gn-'+k).addEventListener('change',e=>setGen(k,e.target.value));});
  if(sr)SOL_LBL.forEach(([k,,mx])=>{mBase.$('gr-'+k).addEventListener('input',e=>setRel(k,e.target.value,mx));mBase.$('gn-'+k).addEventListener('change',e=>setRel(k,e.target.value,mx));});
  mBase.$('gr-taille').addEventListener('input',e=>setTaille(e.target.value));
    mBase.$('gn-taille').addEventListener('change',e=>setTaille(e.target.value));setTaille(ET.GEN.taille);
  buildStruct();
  mBase.$('gm').addEventListener('change',e=>{ET.GEN.methode=e.target.value;persoAmb('methode');saveGen();caState();});
  mBase.$('gn-remplissage').addEventListener('change',e=>setCA('remplissage',e.target.value,35,70));
  mBase.$('gn-iterations').addEventListener('change',e=>setCA('iterations',e.target.value,1,10));
  for(const k of ['grain','regroupe']){mBase.$('gr-'+k).addEventListener('input',e=>setRel(k,e.target.value));
    mBase.$('gn-'+k).addEventListener('change',e=>setRel(k,e.target.value));}
  GEN_LBL.forEach(([k,,mx])=>{if(ET.GEN[k]>mx)ET.GEN[k]=mx;});setGen('eau',ET.GEN.eau,true);caState();
}


/* ---------- Menu Monde (15 novembre 2026) : Génération et Life réunis dans une fenêtre, comme le Tile editor ----------
   Archétype de monde : les réglages en cours (relief, taille, faune) enregistrés sous un nom ; MONDES = {nom:{gen:{…},vie:{…}}}, mémorisé
   sous np-mondes. (Les six biomes de la descente ont disparu de la liste le 16 novembre 2026, avec la descente elle-même.) */
ET.MONDES={};try{const m=JSON.parse(localStorage.getItem('np-mondes')||'null');if(m&&typeof m==='object')ET.MONDES=m;}catch(e){}
/* Archétypes enregistrés avant le 21 novembre 2026 : effacés une fois, à la demande de l'utilisateur (les ambiances les remplacent). */
try{if(localStorage.getItem('np-mondes-v')!=='2'){ET.MONDES={};localStorage.setItem('np-mondes','{}');
  localStorage.setItem('np-mondes-v','2');}}catch(e){}
// archétypes d'avant le 18 novembre 2026 : la faune qu'ils portaient est jetée
ET.mdPurge=false;for(const n in ET.MONDES)if(ET.MONDES[n]&&ET.MONDES[n].vie){delete ET.MONDES[n].vie;ET.mdPurge=true;}
const saveMondes=()=>{try{localStorage.setItem('np-mondes',JSON.stringify(ET.MONDES));}catch(e){}mBase.touchLocal();};
if(ET.mdPurge)saveMondes();
const mdEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* Presets de niveau (22 novembre 2026 ; avant, « archétypes de monde ») : la recette, les deux archétypes choisis (monde et
   bâti) et tous les curseurs des deux colonnes, enregistrés sous un nom : MONDES = {nom:{recette,gen:{…}}}, mémorisé sous
   np-mondes. La liste ne montre que les presets de la recette en cours (et ceux d'avant, sans recette). La taille de la carte
   n'est ni enregistrée ni rechargée. */
const mondeDeRec=m=>!m.recette||m.recette===ET.GEN.recette;
function mondeListe(sel){const noms=Object.keys(ET.MONDES).filter(n=>ET.MONDES[n]&&mondeDeRec(ET.MONDES[n])).sort((a,b)=>a.localeCompare(b,'fr')),
  o=(v,l)=>`<option value="${mdEsc(v)}">${mdEsc(l)}</option>`;
  mBase.$('mdSel').innerHTML=o('','— Réglages en cours —')+(noms.length?`<optgroup label="Mes presets">${noms.map(n=>o('u:'+n,n)).join('')}</optgroup>`:'');
  mBase.$('mdSel').value=sel||'';if(mBase.$('mdSel').selectedIndex<0)mBase.$('mdSel').value='';}
function mondeMsg(t,err){const m=mBase.$('mdMsg');m.textContent=t;m.className='saved'+(err?' err':'');}
// applique un preset : sa recette, puis les réglages des deux colonnes et les deux archétypes (les champs absents gardent leur valeur)
function mondeApplique(m){const gen=m.gen||{};
  if(m.recette&&RECETTES[m.recette]&&m.recette!==ET.GEN.recette){recRange();recPrend(m.recette);}
  for(const k of MONDE_KEYS.concat(recLignes(ET.GEN.recette).map(l=>l[1]),['ambM']))if(gen[k]!=null)ET.GEN[k]=gen[k];
  saveGen();buildGen();}
function mondeCharge(v){
  if(v.startsWith('u:')){const n=v.slice(2),m=ET.MONDES[n];if(!m)return;mondeApplique(m);mondeListe(v);mBase.$('mdNom').value=n;
    mondeMsg(`« ${n} » chargé.`);}
  else mondeMsg('');}
function mondeSave(){const n=mBase.$('mdNom').value.trim().replace(/\s+/g,' ');if(!n){mondeMsg('Donnez un nom à ce preset.',true);
  mBase.$('mdNom').focus();return;}
  const g=Object.assign({},ET.GEN);delete g.rec;delete g.taille;
  const neuf=!ET.MONDES[n];ET.MONDES[n]={recette:ET.GEN.recette,gen:g};saveMondes();mondeListe('u:'+n);
    mondeMsg(neuf?`« ${n} » enregistré.`:`« ${n} » mis à jour.`);}
function mondeDel(){const v=mBase.$('mdSel').value;if(!v.startsWith('u:')){mondeMsg('Choisissez un de vos presets dans la liste.',true);return;}
  const n=v.slice(2);delete ET.MONDES[n];saveMondes();mondeListe('');mBase.$('mdNom').value='';mondeMsg(`« ${n} » supprimé.`);}
function mondeOpen(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();mondeListe(mBase.$('mdSel').value);mondeMsg('');
  mBase.$('monde').hidden=false;mBase.$('monde').querySelector('.mcard').focus();}
// Fenêtre Life : la faune, sortie du menu Monde le 18 novembre 2026
function lifeOpen(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();ET.LIFE_NIV=mBase.nivBorne(ET.G&&ET.G.niv);mGroupes.buildLife();
  mBase.$('faune').hidden=false;mBase.$('faune').querySelector('.mcard').focus();}
function lifeClose(){mBase.$('faune').hidden=true;mBase.$('lifeBtn').focus();mRendu.render();}
mBase.$('lifeBtn').onclick=lifeOpen;mBase.$('lfClose').onclick=lifeClose;
mBase.$('faune').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('faune'))lifeClose();});
function mondeClose(){mBase.$('monde').hidden=true;mBase.$('mondeBtn').focus();mRendu.render();}
mBase.$('mondeBtn').onclick=mondeOpen;mBase.$('mdClose').onclick=mondeClose;mBase.$('mdSave').onclick=mondeSave;mBase.$('mdDel').onclick=mondeDel;
mBase.$('mdSel').addEventListener('change',e=>mondeCharge(e.target.value));
// les réglages en cours, tels quels
mBase.$('essaiBtn').onclick=()=>{mBase.$('monde').hidden=true;mSons.unlock();mSons.SFX.start();mGeneration.newGame();ET.started=true;mBase.$('overlay').hidden=true;mRendu.render();};
mBase.$('mdNom').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();mondeSave();}});
mBase.$('monde').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('monde'))mondeClose();});
return {rowsOf,curCanvas,phaseCurseur,buildCursor,GEN_LBL,GEN_SUM,METHODS,STYLES_LBL,R_STYLE,R_PIECES,R_OUVERT,R_VERROUS,R_SECRETS,R_AIDE,MONDE_KEYS,AMB_DEF,AMB_MONDE,AMBIANCES,ambNom,ambMNom,ambDouble,R_AMB,ambiance,ambMonde,obtenuTxt,RECETTES,ENFOUI,recLignes,recBon,recDef,recRange,recPrend,hasardReglages,autour,setv,setTaille,saveGen,SOUS_ROCHE,GEN_VIS,SOL_LBL,setGen,setCA,setRel,caState,setS,persoAmb,APPLYING_AMB,ligneNum,buildStruct,buildGen,saveMondes,mdEsc,mondeDeRec,mondeListe,mondeMsg,mondeApplique,mondeCharge,mondeSave,mondeDel,mondeOpen,lifeOpen,lifeClose,mondeClose};
});
