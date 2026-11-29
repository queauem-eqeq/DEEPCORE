NP.module('base',function(NP,ET,ACC){
const mDNiveaux=NP.m.dNiveaux;
Object.assign(NP.m.base,{matierePlus,brique,mecanique,histoire,mecaVal,labCode,briquesJoue,niveauxControle,setSize,raf20});
/* Règles de survie (28 novembre 2026, chantier « Survie », bloc B : valeurs arbitrées par l'utilisateur). Une constante par règle.
   Fuel : jauge qui baisse en permanence ; à sec, la coque se dégrade et rien ne la répare plus. Vie : remonte seule, lentement en
   marche, vite au repos (à l'arrêt, en passant un tour). Lus par 08-faune (survieTick), 07 (gisements, descente), 09 (éclats,
   forage), 12 (repos), 14d (cellule de fuel, Module de puissance), 14g (SYMBIOSE), 11 (jauge). */
// Toute Matière gagnée passe par ici : la réserve ne dépasse jamais MATIERE_MAX. Renvoie ce qui est réellement entré.
function matierePlus(n){const st=ET.G.st,av=st.matiere||0;st.matiere=Math.max(0,Math.min(mDNiveaux.REGLES.MATIERE_MAX,av+n));return st.matiere-av;}
/* Numéro d'unité (28 novembre 2026, histoire : chaque partie est l'unité suivante). F467 à la première partie, puis +1 à chaque
   destruction de la foreuse (pas à une partie recommencée). Gardé dans np-unite (et dans la base de l'artefact, avec le journal de
   bord : 14l-histoire.js). NOM_FOREUSE est VIVANT : il change au début d'une partie (uniteApplique, 14l) ; les textes construits au
   chargement (rôles des BEASTS, descriptions des objets, aides) sont réécrits à ce moment-là. */
ET.UNITE_NUM=467;try{const v=parseInt(localStorage.getItem('np-unite')||'',10);if(v>=467&&v<100000)ET.UNITE_NUM=v;}catch(e){}
ET.NOM_FOREUSE='F'+ET.UNITE_NUM; // nom de l'unité, utilisé dans les messages du journal
ET.W=96,ET.H=64;const NSITES=1,S=32;   // un seul site de forage par carte (13 novembre 2026)
function setSize(n){const s=mDNiveaux.SIZES[n]||mDNiveaux.SIZES[4];ET.W=s[0];ET.H=s[1];ET.F=ET.W/96;}
// Échelle de génération : 1 pour une planète de 96 × 64 (taille actuelle) ; les tailles de relief, lacs et distances suivent
ET.F=ET.W/96;const SZ=(v,mn)=>Math.max(mn||2,Math.round(v*ET.F));
// 23 à 30 : machines (07f-machines)
// SECRET = porte dérobée : en tout point un mur, jusqu'à ce qu'on la découvre en se reposant à côté
// LOCK = porte verrouillée (19 novembre 2026) : un mur tant qu'on n'a pas de clé
const GROUND=0,ROCK=1,MOUNT=2,LIQ=3,GRASS=4,FLAT=5,DEEP=6,CHASM=7,BRIDGE=8,RUBBLE=9,LOW=10,SHIP=11,DECK=12,HARD=13,WALL=14,FLOOR=15,DOOR=16,
  PILLAR=17,LOCK=18,SECRET=19,MACHINE=20,ANTENNA=21,TERMINAL=22,TURRET=23,PYLON=24,PILE=25,FABRIC=26,LEVIER=27,GRILLE=28,
  STATION=29,CHARGEUR=30,VITRE=31;
// VITRE = mur vitré (24 novembre 2026) : infranchissable comme un mur, mais on voit au travers (des deux côtés). Posé par les modules.
// Bâtiments (18 novembre 2026) : WALL = mur bâti, FLOOR = sol bâti, DOOR = porte (fermée tant que personne n'est dessus), PILLAR = pilier.
// Murs et piliers : infranchissables, opaques, et la foreuse ne les entame pas ; seules une charge sismique ou l'explosion d'une mine les ouvrent.
const bati=v=>v===WALL||v===PILLAR||v===LOCK||v===SECRET;
// HARD = roche dure (16 novembre 2026) : au cœur des massifs, impossible à creuser ; seule la charge sismique en vient à bout.
// FLAT = herbes basses (13 novembre 2026 : les herbes couchées et les herbes basses n'en font plus qu'une).
// LOW n'est plus produit ; il ne sert qu'à convertir une partie commencée avant ce changement.
/* LA DESCENTE, NIVEAU PAR NIVEAU (23 novembre 2026). C'est LA table à allonger pour ajouter un niveau : tout le reste du jeu
   (groupes et budget par niveau, artefacts par niveau, fenêtre LIFE, boutons du Lab, butin, fin de partie) lit NIV_MAX et NIVS.
   recette : la recette de carte du niveau (06-reglages.js, 07-generation.js) ; part : où naissent les groupes, en % du budget. */
/* taille : la taille de la carte du niveau en jeu (SIZES ; 28 novembre 2026 : 4 pour l'Astroport, 3 ensuite). Le curseur
   « Taille » du menu Monde ne vaut plus que pour GÉNÉRER LA CARTE et les outils d'essai.
   Le budget de menace du niveau (fenêtre LIFE) vaut pour une carte de taille 4 (96 × 64) et suit la surface de la carte jouée ;
   rien d'autre ne le change (voir spawnGroupes, 08-faune, et docs/historique.md). */
/* REFONTE (29 novembre 2026) — UN NIVEAU, C'EST UNE LIGNE DE DONNÉES. La carte se fait en deux temps :
   1. la génération commune (recette + réglages du menu Monde) : relief, cavernes, bâtiments, tunnels ;
   2. la surcouche du niveau : ses BRIQUES, jouées dans l'ordre écrit ici, chacune avec ses réglages ; puis, en partie, ses MÉCANIQUES.
   briques   : [{id, …réglages}] — une brique est déclarée une fois (brique(id, {moment, pose, controle}), plus bas) et peut servir à
               plusieurs niveaux avec d'autres réglages. moment : 'terrain' (avant roche dure, métaux et machines) ou 'mobilier' (après).
   mecaniques: ['id', …] — les règles propres au niveau, qui jouent pendant la partie. Le moteur demande mecaActive('id') ;
               il ne demande jamais « est-on au niveau 1 ? ».
   Le Lab (fenêtre LIFE) lit ces deux listes ; l'essai test-niveaux.js les contrôle. */
/* Registre des briques et des mécaniques. Déclarer deux fois le même identifiant, ou citer dans NIVEAUX un identifiant que personne
   n'a déclaré, est une erreur (niveauxControle, appelé au démarrage et par l'essai). */
/* Version de la partie enregistrée (G.ver). À avancer d'un cran quand la forme de G change, en ajoutant la conversion
   correspondante dans SAUVE_CONV (15-intro.js). */
const SAUVE_VERSION=3;
/* INTERRUPTEURS D'ESSAI (refonte du 29 novembre 2026, rassemblés ici le même jour) : le banc de combat, les séries de mesures et les
   contrôles remplaçaient à la main render, addFx, say, dead ; ce sont des interrupteurs de l'état, lus par ces fonctions. Tous à
   false en jeu ; les outils les posent à true (noms lisibles en mode d'essai, voir NP.exposer). Aucun autre ne doit exister : un
   nouvel interrupteur se déclare ici, avec sa phrase.
   ET.MUET : ni dessin, ni effets, ni journal (le dernier message reste dans G.msg).
   ET.SANS_FIN : pas d'explosion ni d'écran de fin.
   ET.SANS_VAISSEAU : une carte générée sans vaisseau ni site d'atterrissage (niveaux 2 et suivants, cartes d'essai de la recette « base »).
   ET.DECOR_OFF : le décor du niveau est dessiné directement, sans cache (outils/scripts/test-decor-cache.js).
   ET.FG_ROCHE_OFF : la roche des descentes est dessinée case par case, sans cache (outils/scripts/test-forage-cache.js). */
ET.NIV_REGL={};   // réglages du joueur sur les briques, mécaniques et histoire de chaque niveau (LIFE, 14o-lab.js)
ET.MUET=false;ET.SANS_FIN=false;ET.SANS_VAISSEAU=false;ET.DECOR_OFF=false;ET.FG_ROCHE_OFF=false;
/* ÉTAPES OBSERVABLES DE LA GÉNÉRATION : la génération appelle ACC.etape(nom, carte, détail) à ses étapes ; en jeu, personne
   n'écoute. Les outils qui filment une génération (outils/animation_cavernes.py) y branchent leur capture, sans réécrire le moteur. */
ACC.etape=function(){};
const BRIQUES=new Map(),MECANIQUES=new Map();
function brique(id,def){if(BRIQUES.has(id))throw new Error('brique déclarée deux fois : '+id);BRIQUES.set(id,Object.assign({id,moment:'terrain',nom:id},def));}
function mecanique(id,def){if(MECANIQUES.has(id))throw new Error('mécanique déclarée deux fois : '+id);MECANIQUES.set(id,Object.assign({id,nom:id,liste:'mecaniques'},def));}
// un contenu narratif du niveau (titre « Histoire » de LIFE) : une mécanique rangée à part, citée dans la liste « histoire » de la ligne
function histoire(id,def){mecanique(id,Object.assign({},def,{liste:'histoire'}));}
/* RÉGLAGES DU LAB (chantier Lab, 29 novembre 2026). Chaque brique, mécanique ou élément d'histoire déclare ses chiffres réglables :
   reglages:{cle:{nom, min, max, pas}}. Leur valeur vient de la ligne du niveau ({id:'…', cle:valeur}) ; un élément que le joueur
   active sur un niveau dont la ligne ne le cite pas prend les valeurs du premier niveau qui le cite (sinon le minimum).
   Par-dessus, ce que le joueur a réglé dans LIFE (ET.NIV_REGL[n][id] = {on, cle:valeur}, seulement ce qui diffère ; 14o-lab.js). */
const LAB_LISTES=[['briques','Briques'],['mecaniques','Mécaniques'],['histoire','Histoire']];
const labReg=liste=>liste==='briques'?BRIQUES:MECANIQUES;
const labCite=e=>typeof e==='string'?{id:e}:e;
function labDefaut(id,cle,d){for(const n of NIVS){const e=(nivLigne(n)[d.liste||'briques']||[]).map(labCite).find(x=>x.id===id);if(e&&cle in e)return e[cle];}
  return d.reglages[cle].min;}
// la liste d'un niveau telle que le code la donne : les éléments cités, dans l'ordre de la ligne, puis les autres éléments déclarés, coupés
function labCode(n,liste){const R=[],reg=labReg(liste),vus=new Set();
  const val=(d,e)=>{const o={};for(const k in d.reglages||{})o[k]=k in e?e[k]:labDefaut(d.id,k,d);return o;};
  for(const e of (nivLigne(n)[liste]||[]).map(labCite)){const d=reg.get(e.id);if(!d||(d.liste||'briques')!==liste||vus.has(e.id))continue;
    vus.add(e.id);R.push(Object.assign({id:e.id,on:true},e,val(d,e)));}
  for(const d of reg.values())if((d.liste||'briques')===liste&&!vus.has(d.id))R.push(Object.assign({id:d.id,on:false},val(d,{})));
  return R;}
// la même, avec les réglages du joueur
const labListe=(n,liste)=>{const J=(ET.NIV_REGL&&ET.NIV_REGL[n])||{};return labCode(n,liste).map(e=>Object.assign(e,J[e.id]||{}));};
// la valeur d'un réglage d'une mécanique (ou d'un élément d'histoire) au niveau en cours
function mecaVal(id,cle){const d=MECANIQUES.get(id);if(!d)return undefined;const e=labListe(nivCourant(),d.liste).find(x=>x.id===id);
  return e&&cle in e?e[cle]:labDefaut(id,cle,d);}
// la ligne du niveau n ; une carte générée sans vaisseau depuis le menu (essais) n'a pas de surcouche
const nivLigne=n=>mDNiveaux.NIVEAUX[nivBorne(n)];
// les briques d'un niveau, coupées dans le Lab ou non : {id, …réglages, def}
const briquesDe=n=>labListe(n,'briques').filter(b=>b.on).map(b=>Object.assign(b,{def:BRIQUES.get(b.id)}));
// le niveau en cours : celui de la partie, ou, pendant qu'une carte se génère (G.niv n'est pas encore posé), celui qu'on génère
const nivCourant=()=>nivBorne((ET.G&&ET.G.niv)||ET.NIV_GEN||1);
// la brique est-elle dans la ligne du niveau en cours, et sa condition remplie ? (pour une brique qui est une règle de pose, lue ailleurs)
// La surcouche d'un niveau ne se pose que sur une carte de SA recette : une carte d'essai d'une autre recette (« classique »,
// générée depuis le menu Monde) n'a que la génération commune.
const surcouche=n=>!!ET.GEN&&ET.GEN.recette===nivLigne(n).recette;
const briqueActive=id=>{const d=BRIQUES.get(id),n=ET.NIV_GEN||1;return !!(d&&surcouche(n)&&briquesDe(n).some(b=>b.id===id)&&(!d.si||d.si()));};
/* Joue les briques d'un moment, dans l'ordre de la ligne. Après chaque brique, son contrôle regarde la carte ; une brique ratée est
   refaite (trois fois au plus) à partir de la carte d'avant, au lieu de casser le niveau. Renvoie le compte rendu, gardé dans la partie
   (G.briques) pour le Lab et les essais. */
function briquesJoue(n,moment,photo,remet){const R=[];
  if(!surcouche(n))return R;
  for(const b of briquesDe(n)){const d=b.def;if(!d||d.moment!==moment||(d.si&&!d.si()))continue;
    let ok=false,essais=0;const avant=d.controle&&photo?photo():null;
    for(;essais<3&&!ok;essais++){if(essais&&avant)remet(avant);d.pose(b);ok=!d.controle||d.controle(b)!==false;if(!avant)break;}
    R.push({id:b.id,ok,essais:Math.max(1,essais)});}
  return R;}
// une mécanique joue si la ligne du niveau en cours la cite et si sa condition (les données qu'il lui faut sur la carte) est remplie
const mecaActive=id=>{const d=MECANIQUES.get(id);if(!d)return false;const e=labListe(nivCourant(),d.liste).find(x=>x.id===id);return !!(e&&e.on&&(!d.si||d.si()));};
function niveauxControle(){const m=[];mDNiveaux.NIVEAUX.forEach((L,n)=>{if(!L)return;
  for(const b of L.briques||[])if(!BRIQUES.has(b.id))m.push('niveau '+n+' : brique inconnue « '+b.id+' »');
  for(const l of ['mecaniques','histoire'])for(const e of (L[l]||[]).map(labCite)){const d=MECANIQUES.get(e.id);
    if(!d)m.push('niveau '+n+' : '+(l==='histoire'?'élément d’histoire':'mécanique')+' inconnu(e) « '+e.id+' »');
    else if(d.liste!==l)m.push('niveau '+n+' : « '+e.id+' » est rangé dans '+d.liste+', pas dans '+l);}});return m;}
const NIV_MAX=mDNiveaux.NIVEAUX.length-1,NIVS=mDNiveaux.NIVEAUX.map((_,i)=>i).slice(1),nivBorne=n=>Math.max(1,Math.min(NIV_MAX,n||1));
const RECETTE_NIV=n=>mDNiveaux.NIVEAUX[nivBorne(n)].recette,   // la recette de chaque niveau de la descente
  NIV_RECETTE=r=>Math.max(1,mDNiveaux.NIVEAUX.findIndex(v=>v&&v.recette===r));   // et l'inverse (recette « classique » : niveau 1)
const DIRN=['est','ouest','sud','nord','sud-est','nord-est','sud-ouest','nord-ouest'];
// (la table STATS de la colonne a disparu avec le sous-menu Statistiques, le 15 novembre 2026)
ET.VISEE=null;   // visée d'une charge sismique en cours : {i, x, y} — voir 14-inventaire.js
/* Visée longue du phaseur (26 novembre 2026) : {x, y} — la foreuse est démontée, on choisit où elle se reforme, n'importe où
   sur le terrain déjà découvert. La vue suit le viseur (10-rendu), qui n'est donc plus borné à VISEE_R cases. Voir 14d-objets.js. */
ET.PHASE=null;
// Visée de l'arme de tir (28 novembre 2026, bloc D) : {x, y} — case visée ; voir 14m-tir.js
ET.TIR=null;
const CRIT_X=3;   // dégâts d'un coup critique
const $=id=>document.getElementById(id);
// Horodatage de la dernière retouche faite dans ce navigateur (palettes, tuiles, génération, faune, bestiaire) :
// au chargement, les réglages de la base ne remplacent les réglages locaux que s'ils sont plus récents.
ET.APPLYING=false,ET.BOOT=true;   // BOOT : les sauvegardes faites pendant le démarrage ne comptent pas comme des retouches
const touchLocal=()=>{if(ET.APPLYING||ET.BOOT)return;try{localStorage.setItem('np-maj',String(Date.now()));}catch(e){}};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const idx=(x,y)=>y*ET.W+x;
const DIRS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const LETTERS='ABCDE';
/* Cadence des animations (26 novembre 2026) : 20 images par seconde partout (effets, fumée, explosions, cinématiques), au
   lieu du rythme du navigateur (60, plus sur un écran rapide). Chaque image redessine beaucoup : trois fois moins
   d'images, trois fois moins de dessin. Les animations suivent l'horloge, pas le nombre d'images : leur durée ne change
   pas. raf20(f) remplace requestAnimationFrame(f) : il laisse passer les images trop rapprochées. */
const FPS=30;   // 30 images par seconde depuis le 28 novembre 2026 (demande du joueur : 20 paraissait saccadé)
function raf20(cb){return requestAnimationFrame(function attend(now){
  if(now-(cb._img||0)<1000/FPS-4){requestAnimationFrame(attend);return;}cb._img=now;cb(now);});}
return {surcouche,SAUVE_VERSION,matierePlus,brique,mecanique,histoire,LAB_LISTES,labCode,labListe,mecaVal,briquesJoue,niveauxControle,BRIQUES,MECANIQUES,nivLigne,briquesDe,mecaActive,nivCourant,briqueActive,NSITES,S,setSize,SZ,GROUND,ROCK,MOUNT,LIQ,GRASS,FLAT,DEEP,CHASM,BRIDGE,RUBBLE,LOW,SHIP,DECK,HARD,WALL,FLOOR,DOOR,PILLAR,LOCK,SECRET,MACHINE,ANTENNA,TERMINAL,TURRET,PYLON,PILE,FABRIC,LEVIER,GRILLE,STATION,CHARGEUR,VITRE,bati,NIV_MAX,NIVS,nivBorne,RECETTE_NIV,NIV_RECETTE,DIRN,CRIT_X,$,touchLocal,rnd,idx,DIRS,reduced,LETTERS,FPS,raf20};
});
