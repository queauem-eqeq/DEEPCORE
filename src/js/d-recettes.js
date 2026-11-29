/* DONNÉES — les recettes de carte et leurs réglages (RECETTES), les archétypes de monde (AMB_MONDE) et de bâti (AMBIANCES), les libellés du menu Monde.
   Rien que des tables : aucune règle du jeu, aucun appel au moteur (contrôlé par outils/verifier.py). Une donnée peut lire une
   autre donnée (mD…) et le nom de l'unité (ET.NOM_FOREUSE). Les réglages du joueur passent par-dessus : 00r-reglages-joueur.js.
   Voir docs/refonte.md, « Les données à part du code ». */
NP.module('dRecettes',function(NP,ET,ACC){
const GEN_LBL=[['eau','Eau',60],['montagne','Montagne',70],['gouffre','Gouffre',30],['herbe','Herbe',80]];
const METHODS=[['automate','Automate cellulaire'],['bruit','Bruit (chaînes)'],['mixte','Mixte']];
const STYLES_LBL=[['avant','Avant-poste'],['hangar','Hangar'],['forage','Complexe de forage'],['ruine','Ruine']];
const R_STYLE=['sel','sStyle','Archétype de structure',[['','Au hasard']].concat(STYLES_LBL),'',STYLES_LBL.map(([v])=>v)],
  // sans fourchette de hasard : 0 veut dire « pas de limite », et un tirage bas ferait un complexe de trois pièces
  R_PIECES=['num','sPieces','Pièces par structure',0,40,0],
  R_OUVERT=['num','sOuvert','Ouvertures sans porte (%)',0,100,25,[0,60]],R_VERROUS=['num','sVerrous','Portes verrouillées',0,3,1,[0,3]],
    R_SECRETS=['num','sSecrets','Pièces secrètes',0,3,1,[0,3]];
const R_AIDE='Avant-poste : petites pièces, peu de boucles. Hangar : grandes salles à piliers. Complexe de forage : couloirs et gouffres. Ruine : cavernes effondrées.';
const MONDE_KEYS=['eau','montagne','gouffre','herbe','methode','remplissage','iterations','grain','regroupe','cvMont','cvGouf','cvRoc'];
const AMB_DEF={eau:10,montagne:12,gouffre:4,herbe:15,methode:'automate',remplissage:55,iterations:5,grain:65,regroupe:45,
  cvMont:4,cvGouf:3,cvRoc:2};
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
// gardé dans « regl » pour être rangé par recette ; affiché en haut du menu, pas dans la colonne
const R_AMB=rec=>['sel','amb','Archétype bâti',[['',
  'Personnalisé']].concat(Object.keys(AMBIANCES[rec]||{}).map(k=>[k,AMBIANCES[rec][k].n])),''];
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
const SOL_LBL=[['cvMont','Montagne',15],['cvGouf','Gouffre',10],['cvRoc','Rochers épars',8]];
return {R_AMB,GEN_LBL,METHODS,STYLES_LBL,R_STYLE,R_PIECES,R_OUVERT,R_VERROUS,R_SECRETS,R_AIDE,MONDE_KEYS,AMB_DEF,AMB_MONDE,AMBIANCES,RECETTES,SOL_LBL};
});
