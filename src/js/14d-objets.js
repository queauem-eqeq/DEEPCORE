NP.module('objets',function(NP,ET,ACC){
Object.assign(NP.m.objets,{savoir,itemTxt,plansInit,camoCasse,phaseTient,phaseCase,phaseOuvre,phaseVers,phaseLigne,phaseDefile,phaseSouris,phaseOk,phaseRetour,phaseArrive,consoTire,equipTire,butinCoffre,butinMort,butinExplo,butinPrend,viseeCases,retire,consoCible,balisePose,baliseAppel,baliseTick,baliseFin,baliseCoup,baliseFrappe,baliseBoom,baliseJoue,f9Consos,robotTuile,itemsApplique,saveItems,buildItems,itemsLit,openItems,closeItems});
const mBase=NP.m.base,mInventaire=NP.m.inventaire,mFabricateur=NP.m.fabricateur,mTuiles=NP.m.tuiles,mGeneration=NP.m.generation,mRendu=NP.m.rendu,mFaune=NP.m.faune,mSons=NP.m.sons,mSouris=NP.m.souris,mVisionDeplacementForage=NP.m.visionDeplacementForage,mHacks=NP.m.hacks,mBatiments=NP.m.batiments,mInterface=NP.m.interface;
/* ---------- Objets : butin, noms de code, visée, plans (22 novembre 2026) ----------
   1. Rien au départ : la foreuse n'a que son outil et sa coque. Tout le reste se trouve (sol, robots abattus, dépôts,
      salles piégées, pièces secrètes) ou se fabrique.
   2. Consommables non identifiés : chaque sorte porte un nom de code tiré à chaque partie (« //KZ7-3FQ ») et la même
      tuile de capsule. Le premier usage, ou le plan de fabrication, révèle ce que c'est.
   3. Tout consommable se vise, comme la charge sismique : une case jusqu'à VISEE_R cases (jamais de zone dessinée). Sur la foreuse,
      il la sert ; sur un ennemi, il sert l'ennemi (réparé, surrégime…) ou le frappe (batterie : décharge et étourdissement).
   4. Plans : le fabricateur ne propose que les objets dont on a trouvé le plan.
   5. Matière au sol (butin d'exploration), Module de puissance (POW +1 pour toujours), Surrégime, Camouflage optique.
   Ce que la foreuse sait (plans, capsules identifiées, noms de code) vit dans G.st.savoir : G.st suit la foreuse d'un niveau
   à l'autre. Valeurs réglables : Lab → Items (np-items). */
const ITEM_VAL_DEF={repar:{soin:50},batterie:{energie:50,choc:12,etourdi:10},charge:{degats:30},puissance:{pow:1,deg:5},
  berserk:{crit:50,duree:30},camo:{duree:30},balise:{rayon:20,duree:25,pv:40},court:{etourdi:10},matiere:{mat:15},
  phaseur:{loin:25},fuel:{fuel:mBase.REGLES.FUEL_CELLULE},
  /* Armes de tir (28 novembre 2026, bloc D ; 14m-tir.js). tdeg : dégâts en % du coup de forage ; tpre : précision retirée ; tcout : énergie
     par tir ; tport : portée en cases (0 : la vue) ; tbrule / tbruleBat : brûlure (dégâts par battement, battements) ; tglu : battements
     englué (pas et coups deux fois plus longs) ; tloin : dégâts en % à 3 cases (shotgun) ; tbruit : bruit en % de celui du forage. */
  canon:{tdeg:70,tpre:10,tcout:20,tport:8,tbruit:100},   // portée 8 depuis la refonte du 29 novembre 2026 (la vue avant)
  lanceflamme:{tdeg:50,tpre:10,tcout:25,tport:5,tbruit:100,tbrule:3,tbruleBat:4},
  canonglu:{tdeg:50,tpre:10,tcout:25,tport:0,tbruit:100,tglu:4},
  shotgun:{tdeg:100,tpre:0,tcout:30,tport:3,tbruit:150,tloin:60},
  laser:{tdeg:60,tpre:0,tcout:30,tport:0,tbruit:100}};
const ITEM_VAL_LIB={tdeg:'Dégâts (% du coup de forage)',tpre:'Précision retirée',tcout:'Énergie par tir',tport:'Portée (cases, 0 : la vue)',tbrule:'Brûlure (dégâts par battement)',tbruleBat:'Brûlure (battements)',tglu:'Englué (battements)',tloin:'Dégâts à 3 cases (%)',tbruit:'Bruit (% de celui du forage)',fuel:'Fuel rendu',soin:'Vie rendue',energie:'Énergie rendue',choc:'Dégâts de la décharge',etourdi:'Étourdissement (battements)',degats:'Dégâts',pow:'POW gagné',deg:'Dégâts par point de POW en trop (%)',crit:'CRIT en plus (points)',duree:'Durée (battements)',rayon:'Rayon de l’appel (cases)',pv:'PV de la balise posée',mat:'Matière {µ} rendue',loin:'Distance mini où l’ennemi reparaît (cases)'};
let ITEM_VAL=JSON.parse(JSON.stringify(ITEM_VAL_DEF));
// chance qu'un robot abattu lâche un objet, par espèce (clé du Bestiaire)
const DROPS_DEF={crabos:8,cafar:6,mastok:90,brochon:10,mine:0,paralyzor:25,gardien:60,artilleur:35,drone:5,soudeur:45,englueur:35};
let DROPS=Object.assign({},DROPS_DEF);
const PLAN_DOUBLON=10;   // un plan déjà connu se recycle en Matière

Object.assign(mInventaire.ITEMS,{
  puissance:{n:'Module de puissance',conso:1,son:'boost',eff:'POW +1, pour toujours',
    d:'Un étage d’alimentation de plus : POW +1 définitivement. Les coups portent plus fort et un équipement plus lourd devient utilisable.',
    plein:st=>false,non:'',use:st=>'',
    art:["    ┌─────┐    ", "   ─┤  ▲  ├─   ", "   ─┤ ▲▲▲ ├─   ", "   ─┤  █  ├─   ", "    └─────┘    "],
    col:["....wwwwwww....", "...ww..1..ww...", "...ww.111.ww...", "...ww..1..ww...", "....wwwwwww...."]},
  berserk:{n:'Surrégime',conso:1,son:'fury',eff:'CRIT +50 pendant 8 battements',
    d:'Débride le moteur quelques battements : presque tous les coups sont critiques. Injecté à un ennemi, c’est lui qui frappe en critique.',
    plein:st=>false,non:'',use:st=>'',
    art:["          ▄▄   ", "        ▄▀▒▀   ", "      ▄▀▒▄▀    ", "    ▄▀▒▄▀      ", "  ▄█▄▄▀        ", "  ▀▀           "],
    col:["..........ww...", "........wwrw...", "......wwrww....", "....wwrww......", "..wwwww........", "..ww..........."]},
  camo:{n:'Camouflage optique',conso:1,son:'veil',eff:'Invisible 10 battements',
    d:'La coque renvoie ce qui l’entoure : les ennemis ne voient plus '+ET.NOM_FOREUSE+', sauf au contact. Un coup ou un forage rompt l’effet.',
    plein:st=>false,non:'',use:st=>'',
    art:["   ·  ·  ·  ·  ", "  ·  ▄▄▄▄▄  ·  ", "  · █░▒█▒░█ ·  ", "  ·  ▀▀▀▀▀  ·  ", "   ·  ·  ·  ·  "],
    col:["...3..3..3..3..", "..3..wwwww..3..", "..3.w33w33w.3..", "..3..wwwww..3..", "...3..3..3..3.."]},
  // Capsules néfastes (22 novembre 2026) : mauvaises sur la foreuse, utiles lancées ailleurs. C'est ce qui fait de l'identification un pari.
  balise:{n:'Balise',conso:1,son:'alarme',eff:'Leurre : attire les ennemis 25 battements',
    d:'Un émetteur qui hurle. Lancée au loin, elle reste au sol 25 battements : les ennemis à 20 cases, et tous ceux qui chassent '+ET.NOM_FOREUSE+', l’oublient et s’acharnent sur la balise (40 PV) ; détruite, elle explose. Ils restent en chasse : pas de coup par surprise, et ensuite ils cherchent '+ET.NOM_FOREUSE+'. Sur '+ET.NOM_FOREUSE+', c’est une catastrophe : tous savent où il est.',
    plein:st=>false,non:'',use:st=>'',
    art:["      ) ) )    ", "     ▄▄█▄▄     ", "     █ ● █     ", "     ▀▀█▀▀     ", "    ▄▄▄█▄▄▄    "],
    col:["......r.r.r....", ".....wwwww.....", ".....w.r.w.....", ".....wwwww.....", "....wwwwwww...."]},
  court:{n:'Court-circuit',conso:1,son:'zap',eff:'Énergie à zéro, ou ennemi hors service',
    d:'Une surtension brutale. Sur '+ET.NOM_FOREUSE+' : l’énergie tombe à zéro. Lancé sur un ennemi : il reste hors service 10 battements, sans dégât.',
    plein:st=>false,non:'',use:st=>'',
    art:["     ▄▄▄▄▄     ", "    █  ▄▀ █    ", "    █ ▀▄  █    ", "    █  ▄▀ █    ", "     ▀▀▀▀▀     "],
    col:[".....wwwww.....", "....w..11.w....", "....w.11..w....", "....w..11.w....", ".....wwwww....."]},
  /* Phaseur (26 novembre 2026, demande de l'utilisateur). Sur la foreuse : elle se démonte et un grand viseur s'ouvre ;
     elle se reforme n'importe où sur le terrain DÉJÀ DÉCOUVERT (G.seen), pourvu qu'elle y tienne. Sur un ennemi : il se
     disperse et reparaît au hasard sur le niveau, à `loin` cases au moins, et perd la trace de la foreuse. */
  phaseur:{n:'Phaseur',conso:1,son:'phase',eff:'Téléportation sur le terrain connu',
    d:'Un champ de phase à usage unique. Sur '+ET.NOM_FOREUSE+' : il entre en phase et sort de phase où l’on veut, pourvu que le terrain ait déjà été découvert. Lancé sur un ennemi : il passe en phase ailleurs sur le niveau, sans plus savoir où '+ET.NOM_FOREUSE+' se trouve.',
    plein:st=>false,non:'',use:st=>'',
    art:["     ▄▄▄▄▄     ", "    █ ▐▌  █    ", "    █ ▐▌░ █    ", "    █ ▐▌  █    ", "     ▀▀▀▀▀     "],
    col:[".....wwwww.....", "....w.11..w....", "....w.112.w....", "....w.11..w....", ".....wwwww....."]},
  /* Cellule de fuel (28 novembre 2026, chantier « Survie ») : sur la foreuse, +30 de fuel (REGLES.FUEL_CELLULE) ; lancée ailleurs,
     elle se vide sans effet. Son illustration, sa tuile (o_fuel), son animation (« fuel », 10-rendu) et son bruit (SFX.fuel) sont
     à elle seule. */
  fuel:{n:'Cellule de fuel',conso:1,son:'fuel',eff:'Fuel +30',
    d:'Une cellule scellée de carburant raffiné : elle remplit la réserve de fuel de '+ET.NOM_FOREUSE+'. Lancée ailleurs, elle se vide sur le sol.',
    plein:st=>st.fuel>=st.fuelMax,non:'Fuel déjà au maximum : cellule inutile.',use:st=>'',
    art:["     ▄███▄     ", "    █▀▀▀▀▀█    ", "    █ ≈≈≈ █    ", "    █▓▓▓▓▓█    ", "    █▓▓▓▓▓█    ", "     ▀▀▀▀▀     "],
    col:[".....wwwww.....", "....wwwwwww....", "....w.333.w....", "....w33333w....", "....w33333w....", ".....wwwww....."]},
  matiere:{n:'Matière {µ}',mat:1,eff:'Matière {µ} +15',d:'Un bloc de Matière {µ} brute : il rejoint la réserve dès qu’on le ramasse.',
    art:["     ▄▄        ", "   ▄████▄  ▄▄  ", "  ████████████ ", "   ▀████████▀  ", "      ▀▀▀▀     "],
    col:[".....11........", "...11w111..11..", "..111111111w11.", "...1111111111..", "......1111....."]}});
Object.assign(mFabricateur.FAB_PRIX,{berserk:20,camo:24,balise:12,court:16,phaseur:45,fuel:14});
/* Sonar (28 novembre 2026, étape 5) : accessoire du FABLAB en cinq versions, sonar3 … sonar7. Les ennemis à N cases (distance
   en cases, diagonales comprises) se montrent par un point rouge, même hors de vue et à travers les murs : le même point que
   l'antenne et le hack TRAQUE (10-rendu, mini-carte). Plusieurs portés : le meilleur compte (sonarPortee). Rien à voir avec
   le sonar des gisements, l'onde émise à l'arrivée sur un niveau (G.sonar, 10-rendu). Plans : SONAR_RANG ; prix croissants. */
const SONAR_VERS=[3,4,5,6,7],SONAR_RANG={3:1,4:3,5:5,6:7,7:9},SONAR_PRIX={3:30,4:45,5:60,6:80,7:100};
for(const v of SONAR_VERS){mInventaire.ITEMS['sonar'+v]={n:'Sonar '+v,slot:'acc',sonar:v,mod:{},eff:`Ennemis signalés à ${v} cases, même hors de vue`,
  d:`Ce qui bouge derrière la roche renvoie l’onde : ${ET.NOM_FOREUSE} l’entend avant de le voir. Tout ennemi à ${v} cases ou moins se montre par un point rouge, même derrière un mur.`,
  art:["   ▄▀▀▀▀▀▀▀▄   ", "  █ ·  │    █  ", `  █ ── ${v} ── █  `, "  █    │  · █  ", "   ▀▄▄▄▄▄▄▄▀   "],
  col:["...333333333...", "..3.r..2....3..", "..3.22.w.22.3..", "..3....2..r.3..", "...333333333..."]};
  mFabricateur.FAB_PRIX['sonar'+v]=SONAR_PRIX[v];}
// portée du meilleur Sonar porté (0 : aucun)
const sonarPortee=()=>{let r=0;for(const o of (ET.G&&ET.G.inv)||[])if(o.eq){const d=mInventaire.ITEMS[o.k];if(d&&d.sonar>r)r=d.sonar;}return r;};
// ce qui bouge : une mine posée ne renvoie pas l'onde
const sonarVoit=b=>{const r=sonarPortee();return r>0&&!(mTuiles.BEASTS[b.sp]||{}).mine&&Math.max(Math.abs(b.x-ET.G.px),Math.abs(b.y-ET.G.py))<=r;};

/* ----- Ce que la foreuse sait ----- */
// zone d'effet d'un consommable : r = 0 une case, 1 l'explosion (3 × 3 et 5 cases autour), 'f' le disque du fumigène ; la visée, elle,
// ne montre toujours qu'une case. soi : la visée s'ouvre sur la foreuse (de même pour toute capsule non identifiée)
const CONSO={repar:{r:0,soi:1},batterie:{r:0,soi:1},fumigene:{r:'f',soi:1},charge:{r:1,soi:0},puissance:{r:0,soi:1},berserk:{r:0,soi:1},
  camo:{r:0,soi:1},balise:{r:0,soi:1},court:{r:0,soi:1},phaseur:{r:0,soi:1},fuel:{r:0,soi:1}};
ET.SAV_GARDE=null;   // pendant la génération du niveau suivant, G.st est neuf : on garde la main sur le savoir de la foreuse
const codeTire=()=>{const L='BDFGHJKLMNPQRSTVWXZ',H='0123456789ABCDEF',l=()=>L[mBase.rnd(0,L.length-1)],h=()=>H[mBase.rnd(0,15)];
  return `//${l()}${l()}${mBase.rnd(2,9)}-${h()}${h()}${l()}`;};
function savoir(){const st=typeof ET.G!=='undefined'&&ET.G&&ET.G.st;if(!st)return ET.SAV_GARDE||{plans:{},ident:{},codes:{}};
  if(!st.savoir){if(ET.SAV_GARDE)return ET.SAV_GARDE;st.savoir={plans:{},ident:{},codes:{}};}
  const s=st.savoir;for(const k in CONSO)if(!s.codes[k]){let c;do c=codeTire();while(Object.values(s.codes).includes(c));s.codes[k]=c;}
  return s;}
ET.TOUT_CONNU=false;   // Lab → Items et planches : les vrais noms
const identifie=k=>ET.TOUT_CONNU||!CONSO[k]||!!savoir().ident[k];
ACC.identifier=function identifier(k){if(!CONSO[k]||savoir().ident[k])return false;savoir().ident[k]=1;ET.SAC_H='';ET.INV_H=null;return true;};
const ART_CAPSULE={art:["     ▄▄▄▄▄     ", "    █▒▒▒▒▒█    ", "    ███████    ", "    █░?░?░█    ", "     ▀▀▀▀▀     "],col:[".....wwwww.....", "....w33333w....", "....wwwwwww....", "....w2w2w2w....", ".....wwwww....."]};
// les consommables répondent par leur nom de code tant qu'ils ne sont pas identifiés : tout l'affichage lit ITEMS[k].n, .eff, .d, .art, .col
for(const k in CONSO){const d=mInventaire.ITEMS[k],v={n:d.n,eff:d.eff,d:d.d,art:d.art,col:d.col};d.vrai=v;d.vise=1;
  const lie=(c,inconnu)=>Object.defineProperty(d,c,{get:()=>identifie(k)?v[c]:inconnu(),set:x=>{v[c]=x;},enumerable:true,configurable:true});
  lie('n',()=>'Capsule '+savoir().codes[k]);lie('eff',()=>'Effet inconnu');
  lie('d',()=>'Capsule scellée, marquage illisible. Il faut l’utiliser, ou trouver son plan, pour savoir ce qu’elle contient.');
  lie('art',()=>ART_CAPSULE.art);lie('col',()=>ART_CAPSULE.col);}
// textes d'effet tirés des valeurs réglables
/* Réparobots et batterie sur la foreuse (28 novembre 2026) : le gain n'est plus d'un coup, il est réparti sur RECUP_TOURS battements
   (statuts « Réparation » et « Recharge » avec les battements restants). Sur un ennemi, la réparation reste immédiate. */
const RECUP_TOURS=5;
function itemTxt(){const V=ITEM_VAL,v=k=>mInventaire.ITEMS[k].vrai;
  v('repar').eff=`Vie +${V.repar.soin} sur ${RECUP_TOURS} battements`;v('repar').d=`Essaim de micro-robots réparateurs : rend ${V.repar.soin} points de vie à ce qu’il touche — ${ET.NOM_FOREUSE} (répartis sur ${RECUP_TOURS} battements) ou un ennemi (d’un coup).`;
  v('batterie').eff=`Énergie +${V.batterie.energie} sur ${RECUP_TOURS} battements, ou décharge`;
    v('batterie').d=`Sur ${ET.NOM_FOREUSE} : rend ${V.batterie.energie} points d’énergie, répartis sur ${RECUP_TOURS} battements. Lancée sur un ennemi : ${V.batterie.choc} dégâts, et il reste étourdi ${V.batterie.etourdi} battements.`;
  v('fumigene').d='Un nuage opaque là où on le lance : il cache la vue des deux côtés. Si '+ET.NOM_FOREUSE+' est dedans, les ennemis perdent sa trace.';
  v('charge').eff=`${V.charge.degats} dégâts, roche brisée, 3 × 3 et plus`;v('charge').d=`Explose jusqu’à la portée de vue, comme une mine : un carré de 3 × 3 et 5 cases autour, au hasard. ${V.charge.degats} dégâts, ${ET.NOM_FOREUSE} comprise si elle est dedans, et roche brisée, même la roche dure. Très bruyante.`;
  v('puissance').eff=`POW +${V.puissance.pow} et vie max +${mBase.REGLES.MODULE_VIE_MAX}, pour toujours`;
  v('berserk').eff=`CRIT +${V.berserk.crit} pendant ${V.berserk.duree} battements`;
  v('camo').eff=`Invisible ${V.camo.duree} battements`;
  v('balise').eff=`Appelle les ennemis à ${V.balise.rayon} cases`;v('court').eff=`Énergie à zéro, ou ennemi hors service ${V.court.etourdi} battements`;
  v('phaseur').eff='Téléportation sur le terrain connu';
  v('fuel').eff=`Fuel +${V.fuel.fuel}`;
    v('fuel').d=`Une cellule scellée de carburant raffiné : rend ${V.fuel.fuel} de fuel à ${ET.NOM_FOREUSE}. Lancée ailleurs, elle se vide sur le sol.`;
  v('puissance').d=`Un étage d’alimentation de plus : POW +${V.puissance.pow} et vie maximale +${mBase.REGLES.MODULE_VIE_MAX}, définitivement. Les coups portent plus fort et un équipement plus lourd devient utilisable.`;
  mInventaire.ITEMS.matiere.eff=`Matière {µ} +${V.matiere.mat}`;}
// plans de fabrication : un objet « plan_<clé> » par objet fabricable ; jamais dans le sac, il s'apprend en le ramassant
const ART_PLAN={art:["  ┌─────────┐  ", "  │ ┌──┐ ── │  ", "  │ │  │ ── │  ", "  │ └──┘ ── │  ", "  └─────────┘  "],col:["..wwwwwwwwwww..", "..w.2222.22.w..", "..w.2..2.22.w..", "..w.2222.22.w..", "..wwwwwwwwwww.."]};
function plansInit(){for(const k in mFabricateur.FAB_PRIX)if(mInventaire.ITEMS[k]&&!mInventaire.ITEMS['plan_'+k]){const o={plan:k,art:ART_PLAN.art,col:ART_PLAN.col,
  d:'Un plan de fabrication : une fois ramassé, le FABLAB sait produire cet objet.',eff:'Plan de fabrication'};
  Object.defineProperty(o,'n',{get:()=>'Plan : '+((mInventaire.ITEMS[k].vrai||mInventaire.ITEMS[k]).n),enumerable:true});mInventaire.ITEMS['plan_'+k]=o;}}
plansInit();
const critBonus=()=>ET.G&&ET.G.eff&&ET.G.eff.berserk>0?ITEM_VAL.berserk.crit:0;
function camoCasse(){if(ET.G&&ET.G.eff&&ET.G.eff.camo>0){ET.G.eff.camo=0;mGeneration.sayMore('Le camouflage optique se rompt.','warn');}}
// la foreuse est-elle tenue par un Bloqueur ? (un Bloqueur étourdi lâche prise)
const tenuPar=()=>(ET.G.beasts||[]).find(b=>b.tient&&!(b.stun>0)&&Math.max(Math.abs(b.x-ET.G.px),Math.abs(b.y-ET.G.py))<=1);

/* ----- Phaseur (26 novembre 2026) -----
   Deux temps quand il sert la foreuse, un seul quand il sert contre un ennemi.
   1. La capsule est dépensée, la foreuse se démonte (animation « phase », pixel par pixel) et PHASE s'ouvre : un viseur libre,
      que la vue suit (10-rendu). Il part de la foreuse.
   2. On valide une case : la foreuse s'y reforme. La case doit avoir été DÉCOUVERTE (G.seen) et pouvoir la porter —
      ni obstacle, ni créature, ni balise ; l'eau, elle, est permise, la foreuse patauge.
   Échap, ou une case impossible validée trois fois, ramène la foreuse où elle était : la capsule est perdue, mais on ne
   reste jamais bloqué hors du monde. Le battement ne passe qu'à l'arrivée, et la téléportation rompt le camouflage. */
const PHASE_DUR=420;
// tuile d'une créature, pour l'animation (la même que celle du rendu)
const creatureTuile=c=>{const b=(ET.G.beasts||[]).includes(c);return ET.TL[(b?'bz':'an')+c.sp+(c.dir<0?'l':'r')];};
const phaseFx=(x,y,tl,out)=>{if(tl)ACC.addFx({kind:'phase',x,y,tl,out,dur:PHASE_DUR});
  ACC.addFx({kind:'onde',x,y,r:4.5,dur:PHASE_DUR});};
// la foreuse tient-elle sur cette case ? (destination du phaseur)
function phaseTient(x,y){if(x<1||y<1||x>=ET.W-1||y>=ET.H-1)return false;const i=mBase.idx(x,y);
  return !mGeneration.blocks(ET.G.t[i])&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)&&!baliseAt(x,y);}
const phaseConnu=(x,y)=>!!(ET.G.seen&&ET.G.seen[mBase.idx(x,y)]);
// une case au hasard pour une créature téléportée : à `loin` cases au moins, et où elle tient (eau, salle de module, lasers compris)
function phaseCase(c,loin){const b=(ET.G.beasts||[]).includes(c);
  // beastFits connaît tout des ennemis (eau, salle d'un module, lasers, balises) ; pour la faune, terrOk suffit
  const ok=(x,y)=>b?mFaune.beastFits(c,x,y):mFaune.terrOk(c,x,y)&&!(x===ET.G.px&&y===ET.G.py)&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)&&!baliseAt(x,y);
  // on desserre la distance plutôt que de ne rien faire : une petite carte, ou un aquatique dans une flaque, n'offre pas toujours 14 cases
  for(const d of [loin,Math.round(loin/2),3,1]){const l=[];
    for(let y=1;y<ET.H-1;y++)for(let x=1;x<ET.W-1;x++){if(mFaune.cheb(c,x,y)<d||!ok(x,y))continue;l.push([x,y]);}
    if(l.length)return l[mBase.rnd(0,l.length-1)];}
  return null;}
// la foreuse se démonte : le viseur s'ouvre
function phaseOuvre(neuf){const nom=mInventaire.ITEMS.phaseur.vrai.n;
  ET.PHASE={x:ET.G.px,y:ET.G.py,x0:ET.G.px,y0:ET.G.py,cx:ET.G.px,cy:ET.G.py,rate:0};
  phaseFx(ET.G.px,ET.G.py,null,1);ACC.addFx({kind:'phase',x:ET.G.px,y:ET.G.py,robot:1,out:1,dur:PHASE_DUR});
  mSons.SFX.phase();camoCasse();
  mGeneration.say(`${neuf?`Capsule ${savoir().codes.phaseur} : c’était un ${nom}. `:''}${nom} : ${ET.NOM_FOREUSE} entre en phase. Choisir la destination.`,'warn');
  ACC.render();}
function phaseVers(x,y){if(!ET.PHASE)return;const cx=Math.max(1,Math.min(ET.W-2,x)),cy=Math.max(1,Math.min(ET.H-2,y));
  if(cx!==ET.PHASE.x||cy!==ET.PHASE.y){ET.PHASE.x=cx;ET.PHASE.y=cy;ACC.render();}}
/* Défilement de la vue pendant le phasage (28 novembre 2026) : la vue reste centrée sur la foreuse ; quand le viseur s'approche
   du bord du cadre (PHASE_BORD cases), elle défile d'une case vers lui, au rythme de PHASE_PAS. Un viseur posé hors de la vue
   par la mini-carte ne la déplace pas : on le suit sur la mini-carte. `loin` : on ramène la vue d'un coup (touches). */
// cases intermédiaires, en ligne droite, entre la boule restée sur place et le viseur (le phasage ignore le terrain) ; ni l'une ni l'autre
function phaseLigne(){if(!ET.PHASE)return null;let x=ET.PHASE.x0,y=ET.PHASE.y0;const tx=ET.PHASE.x,ty=ET.PHASE.y,dx=Math.abs(tx-x),dy=-Math.abs(ty-y),
  sx=x<tx?1:-1,sy=y<ty?1:-1,p=[];let e=dx+dy;
  for(let n=0;n<ET.W+ET.H;n++){if(x===tx&&y===ty)break;const e2=2*e;if(e2>=dy){e+=dy;x+=sx;}if(e2<=dx){e+=dx;y+=sy;}if(!(x===tx&&y===ty))p.push([x,y]);}
  return p;}
const PHASE_BORD=2,PHASE_PAS=70;ET.phaseTimer=0,ET.phasePtr=null;
function phaseDefile(loin){if(!ET.PHASE)return false;const vc=Math.floor(ET.vw/mBase.S),vr=Math.floor(ET.vh/mBase.S);let bouge=false;
  const sens=(v,cam,n,max)=>{if(v<cam+PHASE_BORD&&cam>0)return -1;if(v>cam+n-1-PHASE_BORD&&cam<max-n)return 1;return 0;};
  for(let k=0;k<(loin?60:1);k++){const dx=sens(ET.PHASE.x,ET.camX,vc,ET.W),dy=sens(ET.PHASE.y,ET.camY,vr,ET.H);if(!dx&&!dy)break;
    ET.PHASE.cx+=dx;ET.PHASE.cy+=dy;ET.camX+=dx;ET.camY+=dy;bouge=true;}
  if(bouge)ACC.render();return bouge;}
// souris : tant qu'elle reste près du bord, la vue continue de défiler (le viseur suit la case sous le pointeur)
function phaseSouris(ev){if(!ET.PHASE)return;ET.phasePtr=ev;
  if(!ET.phaseTimer)ET.phaseTimer=setInterval(()=>{if(!ET.PHASE){clearInterval(ET.phaseTimer);ET.phaseTimer=0;return;}
    if(ET.phasePtr&&phaseDefile(0)&&ET.phasePtr.type!=='click'){const c=mSouris.cellAt(ET.phasePtr);phaseVers(c.x,c.y);}},PHASE_PAS);}
// la foreuse se reforme sur la case visée
function phaseOk(){if(!ET.PHASE||ET.G.over)return;const {x,y}=ET.PHASE;
  if(!phaseConnu(x,y)||!phaseTient(x,y)){ET.PHASE.rate++;mSons.SFX.blocked();
    mGeneration.say(phaseConnu(x,y)?'Le champ de phase refuse cette case : '+ET.NOM_FOREUSE+' n’y tiendrait pas.':'Terrain jamais découvert : le champ de phase n’a pas de point d’ancrage.','warn');
    if(ET.PHASE.rate>=3)phaseRetour('Trop d’essais : '+ET.NOM_FOREUSE+' sort de phase sur place.');else ACC.render();return;}
  const loin=Math.round(Math.hypot(x-ET.PHASE.x0,y-ET.PHASE.y0));ET.PHASE=null;ET.phasePtr=null;
  ET.G.px=x;ET.G.py=y;ET.G.tracks=null;   // la trace s'arrête net : rien ne relie les deux points
  phaseArrive(`${ET.NOM_FOREUSE} sort de phase ${loin} case${loin>1?'s':''} plus loin.`);}
// Échap, ou trois refus : retour sur place
function phaseRetour(m){if(!ET.PHASE)return;ET.G.px=ET.PHASE.x0;ET.G.py=ET.PHASE.y0;ET.PHASE=null;ET.phasePtr=null;phaseArrive(m||'Le champ de phase se referme : '+ET.NOM_FOREUSE+' sort de phase sur place.');}
function phaseArrive(m){ACC.addFx({kind:'phase',x:ET.G.px,y:ET.G.py,robot:1,dur:PHASE_DUR});
  ACC.addFx({kind:'onde',x:ET.G.px,y:ET.G.py,r:4.5,dur:PHASE_DUR});mSons.SFX.phase();
  mGeneration.say(m,'good');mVisionDeplacementForage.computeFOV();mInventaire.invChanged();
  if(mInventaire.consoTemps())return;
  ACC.render();}

/* ----- Butin ----- */
// objets simples d'abord, les meilleurs plus bas
// Sonar (28 novembre 2026) : rang = niveau d'apparition + 1 (Sonar 3 dès le niveau 1, 4 au niveau 2, 5 au 4, 6 au 6, 7 au 8)
const PLAN_RANG=k=>{const d=mInventaire.ITEMS[k];if(d.sonar)return SONAR_RANG[d.sonar];
  return ['repar','batterie','fumigene','balise','fuel'].includes(k)?1:d.conso||d.slot==='acc'?2:3;};
const nivCarte=()=>mBase.nivBorne((typeof ET.G!=='undefined'&&ET.G&&ET.G.niv)||(typeof ET.NIV_GEN==='number'?ET.NIV_GEN:1));
/* 28 novembre 2026 (étape 5) : plus aucun plan n'est posé ni lâché. Les plans ne viennent que des terminaux (ENCODAGE →
   BLUEPRINT, 14i-blueprints.js). Ce que les plans occupaient revient à la Matière, aux capsules et à l'équipement. */
ET.PLANS_POSES={};   // (vestige, remis à zéro par la génération)
// réparobots deux fois et demie plus rares (28 novembre 2026 : 5 → 2) ; cellule de fuel aussi courante que la batterie
const CONSO_POIDS=[['repar',mBase.REGLES.REPARO_POIDS],['fuel',4],['batterie',4],['fumigene',3],['charge',3],['berserk',2],['camo',2],['balise',2],['court',2],
  ['phaseur',2]];
function consoTire(){let t=CONSO_POIDS.reduce((a,c)=>a+c[1],0),r=Math.random()*t;
  for(const [k,p] of CONSO_POIDS){if((r-=p)<0)return k;}return 'repar';}
// le Sonar ne se trouve pas : il se fabrique (plan au terminal)
function equipTire(){const l=Object.keys(mInventaire.ITEMS).filter(k=>mInventaire.ITEMS[k].slot&&!mInventaire.ITEMS[k].hack&&!mInventaire.ITEMS[k].base&&!mInventaire.ITEMS[k].sonar&&!mInventaire.ITEMS[k].tir&&!mInventaire.ITEMS[k].sil&&k!=='usine'&&PLAN_RANG(k)<=nivCarte()+1);
  return l.length?l[mBase.rnd(0,l.length-1)]:'matiere';}
// contenu d'un coffre : dépôt derrière une grille, appât d'une salle piégée, pièce secrète
// 28 novembre 2026 : le plan d'un dépôt devient deux blocs de Matière ; celui d'une salle piégée, un équipement ; celui d'une
// pièce secrète (une fois sur deux), une capsule
function butinCoffre(q){const h=p=>Math.random()<p;
  if(q==='depot')return ['matiere',consoTire(),h(.5)?equipTire():consoTire(),'matiere','matiere'];
  if(q==='piege')return [equipTire(),consoTire(),'matiere'];
  return [consoTire(),'matiere',...(h(.5)?[consoTire()]:[]),...(h(.25)?['puissance']:[])];}
// un robot abattu lâche parfois un objet (les relais d'une salle piégée, jamais : b.nd)
// Un objet au plus par robot, quel que soit le nombre de coups qui l'achèvent au même battement (b.butin, 25 novembre 2026).
function butinMort(b){if(b&&typeof ACC.jnDetruit==='function')ACC.jnDetruit(b,1);   // journal de bord (14k)
  if(b&&typeof mHacks.hackDetruit==='function'&&!(mTuiles.BEASTS[b.sp]||{}).mine)mHacks.hackDetruit(b);   // hack RECYCLAGE (14g)
  if(!b||b.nd||b.butin)return;b.butin=1;const sp=mTuiles.BEASTS[b.sp],p=DROPS[sp.key]||0;if(Math.random()*100>=p)return;
  const i0=mBase.idx(b.x,b.y);if(mGeneration.blocks(ET.G.t[i0])||ET.G.t[i0]===mBase.DEEP)return;
    // 28 novembre 2026 : Matière 50 %, capsule 38 %, équipement 12 % (avant : 40 / 35 / plan 18 / 7)
    const r=Math.random(),k=r<BUTIN_ROBOT.matiere?'matiere':r<BUTIN_ROBOT.matiere+BUTIN_ROBOT.conso?consoTire():equipTire();
  const i=mInventaire.caseSol(b.x,b.y,true);   // un objet déjà là : celui-ci roule sur la case libre la plus proche (22 novembre 2026)
  ET.G.items=ET.G.items||{};(ET.G.items[i]=ET.G.items[i]||[]).push(k);
    if(typeof ET.vis!=='undefined'&&ET.vis[i])mGeneration.sayMore(`${mFaune.LeNom(sp)} lâche quelque chose.`,'good');}
/* Butin d'exploration. Ordre de priorité des lieux (24 novembre 2026) : pièces secrètes > pièces fermées à clé > culs-de-sac
   > autres salles. Les pièces secrètes reçoivent chacune leur lot. Les autres lieux se partagent 5 à 10 butins, choisis dans cet
   ordre ; un Module de puissance, un plan et une capsule y sont tirés au sort, les lieux prioritaires pesant plus lourd (une
   préférence, pas une règle fixe), et le reste reçoit de la Matière.
   – fermée à clé : une zone qu'on n'atteint qu'en ouvrant une porte verrouillée ; une case par zone, la plus reculée ;
   – cul-de-sac : une case d'où plus rien ne mène ailleurs, loin du trajet arrivée → site ;
   – autres salles : s'il reste des butins à poser, le sol bâti le plus à l'écart du trajet.
   Appelé à la fin de la génération, après les machines. */
// poids d'un lieu dans le tirage des meilleurs butins : une pièce fermée à clé pèse six culs-de-sac
const BUTIN_POIDS={ferme:6,impasse:1,autres:.5};
const BUTIN_ROBOT={matiere:.5,conso:.38,equip:.12};
function butinExplo(){const N=ET.W*ET.H,t=ET.G.t,dep=mBase.idx(ET.G.px,ET.G.py),s0=ET.G.sites&&ET.G.sites[0],site=s0?mBase.idx(s0.x,s0.y):-1;ET.G.items=ET.G.items||{};
  ET.G.butinN={secret:0,explo:0,ferme:0,impasse:0,autres:0};
  const pose=(i,k)=>{(ET.G.items[i]=ET.G.items[i]||[]).push(k);};
  const bfs=(src,secret,ferme,eau)=>{const d=new Int32Array(N).fill(-1),q=src.slice();for(const c of q)d[c]=0;
    for(let a=0;a<q.length;a++){const c=q[a],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of mBatiments.D4){const X=x+dx,Y=y+dy;
      if(X<1||Y<1||X>=ET.W-1||Y>=ET.H-1)continue;const j=mBase.idx(X,Y),v=t[j];
      if(d[j]<0&&(!mGeneration.blocks(v)||(v===mBase.LOCK&&!ferme)||(secret&&v===mBase.SECRET))&&(eau||v!==mBase.DEEP)){d[j]=d[c]+1;q.push(j);}}}return d;};
  const d=bfs([dep],false),d0=bfs([dep],false,true);   // d0 : sans ouvrir aucune serrure
  const libre=i=>(t[i]===mBase.FLOOR||t[i]===mBase.GROUND||t[i]===mBase.FLAT||t[i]===mBase.RUBBLE)&&i!==site&&i!==dep&&!(ET.G.items[i]&&ET.G.items[i].length)&&!(ET.G.cles&&ET.G.cles[i])&&!(ET.G.lz&&ET.G.lz[i])&&!(ET.G.soc&&ET.G.soc[i]!=null)&&!(ET.G.ore&&ET.G.ore[i])&&!(ET.G.sites||[]).some(s=>mBase.idx(s.x,s.y)===i);
  // pièces secrètes : ce qu'on n'atteint qu'en passant une porte dérobée ; le butin est au fond.
  // Ici l'eau profonde se traverse (24 novembre 2026) : sans cela, une pièce secrète située au-delà d'un bras d'eau profonde
  // n'était pas vue du tout et restait vide (16 pièces sur 56 au niveau 2).
  const dE=bfs([dep],false,false,true),dsE=bfs([dep],true,false,true);
  const vu=new Uint8Array(N);
  for(let i=0;i<N;i++){if(vu[i]||dsE[i]<0||dE[i]>=0||mGeneration.blocks(t[i]))continue;const comp=[i];vu[i]=1;
    for(let a=0;a<comp.length;a++){const c=comp[a],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy);
      if(j>=0&&j<N&&!vu[j]&&dsE[j]>=0&&dE[j]<0&&!mGeneration.blocks(t[j])){vu[j]=1;comp.push(j);}}}
    const c=comp.filter(libre).sort((a,b)=>dsE[b]-dsE[a]);if(!c.length)continue;
    butinCoffre('secret').forEach((k,n)=>pose(c[Math.min(n,c.length-1)],k));ET.G.butinN.secret++;}
  // trajet principal, puis l'écart de chaque case à ce trajet
  const chemin=[dep];if(site>=0&&d[site]>=0){let c=site;while(c!==dep){chemin.push(c);const x=c%ET.W,y=(c/ET.W)|0;let m=c;
    for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy);if(d[j]>=0&&d[j]<d[m])m=j;}if(m===c)break;c=m;}}
  const dc=bfs(chemin,false),nb=Math.max(5,Math.min(10,Math.round(N/600))),pris=[];
  // pièces fermées à clé : chaque zone qu'on n'atteint qu'en ouvrant une serrure ; sa case la plus à l'écart du trajet, puis la plus loin
  {const vuF=new Uint8Array(N),ferm=[];
    for(let i=0;i<N;i++){if(vuF[i]||d[i]<0||d0[i]>=0||mGeneration.blocks(t[i]))continue;const comp=[i];vuF[i]=1;
      for(let a=0;a<comp.length;a++){const c=comp[a],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy);
        if(j>=0&&j<N&&!vuF[j]&&d[j]>=0&&d0[j]<0&&!mGeneration.blocks(t[j])){vuF[j]=1;comp.push(j);}}}
      const c=comp.filter(libre).sort((a,b)=>dc[b]-dc[a]||d[b]-d[a]);if(c.length)ferm.push(c[0]);}
    ferm.sort((a,b)=>dc[b]-dc[a]);for(const i of ferm)if(pris.length<nb)pris.push(i);ET.G.butinN.ferme=pris.length;}
  // rien ne mène plus loin, et un mur au moins sur trois côtés : un fond de cul-de-sac ou un coin. On commence par les plus reculés
  // (12 pas d'écart au trajet, 10 cases entre deux butins), puis on desserre si la carte en offre trop peu.
  for(const [ecart,esp] of [[12,10],[8,8],[5,6]]){if(pris.length>=nb)break;const cand=[];
    for(let y=2;y<ET.H-2;y++)for(let x=2;x<ET.W-2;x++){const i=mBase.idx(x,y);if(d[i]<0||dc[i]<ecart||!libre(i)||pris.includes(i))continue;
      let n=0,max=true,porte=false;
      for(const [dx,dy] of mBase.DIRS){const j=mBase.idx(x+dx,y+dy),v=t[j];if(v===mBase.DOOR||v===mBase.LOCK||v===mBase.SECRET)porte=true;if(d[j]>=0){n++;
        if(d[j]>d[i])max=false;}}
      if(max&&!porte&&n<=5)cand.push(i);}
    cand.sort((a,b)=>dc[b]-dc[a]);
    for(const i of cand){if(pris.length>=nb)break;
      if(pris.some(j=>Math.max(Math.abs(i%ET.W-j%ET.W),Math.abs(((i/ET.W)|0)-((j/ET.W)|0)))<esp))continue;pris.push(i);}}
  ET.G.butinN.impasse=pris.length-ET.G.butinN.ferme;
  // autres salles : s'il reste des butins, le sol bâti le plus à l'écart du trajet, jamais contre une porte
  if(pris.length<nb){const cand=[];
    for(let y=2;y<ET.H-2;y++)for(let x=2;x<ET.W-2;x++){const i=mBase.idx(x,y);if(t[i]!==mBase.FLOOR||d[i]<0||dc[i]<3||!libre(i)||pris.includes(i))continue;
      if(!mBase.DIRS.some(([dx,dy])=>{const v=t[mBase.idx(x+dx,y+dy)];return v===mBase.DOOR||v===mBase.LOCK||v===mBase.SECRET;}))cand.push(i);}
    cand.sort((a,b)=>dc[b]-dc[a]);
    for(const i of cand){if(pris.length>=nb)break;
      if(pris.some(j=>Math.max(Math.abs(i%ET.W-j%ET.W),Math.abs(((i/ET.W)|0)-((j/ET.W)|0)))<8))continue;pris.push(i);ET.G.butinN.autres++;}}
  // Qui reçoit quoi : une PRÉFÉRENCE, pas une règle fixe (24 novembre 2026). Le Module de puissance, puis l'équipement (le plan jusqu'au 28 novembre 2026), puis la capsule
  // sont tirés au sort parmi les lieux encore vides, chaque lieu pesant selon sa priorité (BUTIN_POIDS) ; le reste reçoit de la Matière.
  {const nF=ET.G.butinN.ferme,nI=ET.G.butinN.impasse,poids=pris.map((_,n)=>n<nF?BUTIN_POIDS.ferme:n<nF+nI?BUTIN_POIDS.impasse:BUTIN_POIDS.autres),
      lot=pris.map(()=>null);
    // 28 novembre 2026 : le plan cède sa place à un équipement
    for(const k of ['puissance','equip','conso']){const vides=pris.map((_,n)=>n).filter(n=>!lot[n]);if(!vides.length)break;
      let r=Math.random()*vides.reduce((a,n)=>a+poids[n],0),choix=vides[vides.length-1];
      for(const n of vides){r-=poids[n];if(r<0){choix=n;break;}}
      lot[choix]=k;}
    pris.forEach((i,n)=>pose(i,lot[n]==='equip'?equipTire():lot[n]==='conso'?consoTire():lot[n]||'matiere'));}
  ET.G.butinN.explo=pris.length;}

/* ----- Ramassage : la Matière rejoint la réserve, un plan s'apprend, le reste va au sac ----- */
function butinPrend(c,more){const l=ET.G.items&&ET.G.items[c];if(!l)return;const dire=more?mGeneration.sayMore:mInventaire.invSay,reste=[];
  for(const k of l){const d=mInventaire.ITEMS[k];
    // la clé ne se fabrique plus (25 novembre 2026) : un plan de clé resté au sol d'une ancienne partie se recycle en Matière
    if(k==='plan_cle'){mBase.matierePlus(PLAN_DOUBLON);dire(`Plan périmé, recyclé en Matière {µ} (+${PLAN_DOUBLON}).`,'info');continue;}
    if(d&&d.mat){const m=ITEM_VAL.matiere.mat;mBase.matierePlus(m);
      ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'+'+m,col:ET.PAL['1'],dur:750});
      dire(`Matière {µ} ramassée : +${m} (réserve ${ET.G.st.matiere}).`,'good');mSons.SFX.spot();}
    else if(d&&d.plan){const s=savoir();if(s.plans[d.plan]){mBase.matierePlus(PLAN_DOUBLON);
      dire(`${d.n} : déjà connu, recyclé en Matière {µ} (+${PLAN_DOUBLON}).`,'info');}
      else{s.plans[d.plan]=1;ACC.identifier(d.plan);dire(`${d.n} appris : le FABLAB sait maintenant le produire.`,'good');}mSons.SFX.analyse();}
    else reste.push(k);}
  if(reste.length)ET.G.items[c]=reste;else delete ET.G.items[c];}

/* ----- Visée de tous les consommables ----- */
// la visée montre toujours une seule case (22 novembre 2026) : une zone dessinée trahirait la charge sismique ou le fumigène
function viseeCases(){return ET.VISEE?[[ET.VISEE.x,ET.VISEE.y]]:[];}
function retire(c){const isB=(ET.G.beasts||[]).includes(c);(isB?ET.G.beasts:ET.G.animals).splice((isB?ET.G.beasts:ET.G.animals).indexOf(c),1);
  mFaune.bleed(c.x,c.y);if(isB){butinMort(c);mFaune.minePartie(c);}else if(typeof ACC.jnDetruit==='function')ACC.jnDetruit(c,0);}
function consoCible(i,x,y){const o=ET.G.inv[i];if(!o)return;const k=o.k,d=mInventaire.ITEMS[k],V=ITEM_VAL[k]||{},st=ET.G.st,nom=d.vrai.n,connu=identifie(k);
  const moi=x===ET.G.px&&y===ET.G.py,b=mFaune.beastAt(x,y),an=b?null:mFaune.animalAt(x,y),c=b||an,sp=b?mTuiles.BEASTS[b.sp]:an?mTuiles.SPECIES[an.sp]:null;
  // objet connu, inutile sur la foreuse : refusé, rien n'est dépensé
  if(connu&&moi&&((k==='repar'&&st.vie>=st.vieMax)||(k==='batterie'&&st.energie>=st.energieMax)||(k==='fuel'&&st.fuel>=st.fuelMax))){
    mGeneration.say(k==='repar'?'Vie déjà au maximum : réparobots inutiles.':k==='fuel'?'Fuel déjà au maximum : cellule inutile.':'Énergie déjà au maximum : batterie inutile.','warn');
    mSons.SFX.blocked();ACC.render();return;}
  ET.VISEE=null;
  // Phaseur sur la foreuse : la capsule part tout de suite, la foreuse se démonte, et le grand viseur s'ouvre pour choisir
  // où elle se reforme. Le battement ne passe qu'à l'arrivée (phaseArrive), pas ici.
  if(k==='phaseur'&&moi){const neuf=ACC.identifier(k);mInventaire.invTake(i);mInventaire.sacFix();ET.SAC_H='';phaseOuvre(neuf);return;}
  let txt='',ton='good',son=d.son;const num=(t,col)=>ACC.addFx({kind:'num',x,y,txt:t,col,dur:900});
  if(k==='repar'){if(moi){const E=ET.G.eff=ET.G.eff||{};E.repar={t:RECUP_TOURS,v:(E.repar?E.repar.v:0)+V.soin};txt=`réparation en cours : +${V.soin} PV sur ${RECUP_TOURS} battements`;
    ACC.addFx({kind:'soin',x,y,dur:1000,gr:mRendu.fxGrains(12)});}
    else if(c){const m=mGeneration.pvMax(c,sp),a=c.hp??m;c.hp=Math.min(m,a+V.soin);txt=`${mFaune.leNom(sp)} est réparé (+${c.hp-a} PV)`;ton='warn';
      num('+'+(c.hp-a),ET.PAL['2']);ACC.addFx({kind:'soin',x,y,dur:1000,gr:mRendu.fxGrains(12)});}
    else{txt='les réparobots se dispersent sans rien trouver à réparer';ton='warn';}}
  // l'énergie regagnée, en blanc comme sa barre (22 novembre 2026)
  else if(k==='batterie'){if(moi){const E=ET.G.eff=ET.G.eff||{};E.recharge={t:RECUP_TOURS,v:(E.recharge?E.recharge.v:0)+V.energie};
    txt=`recharge en cours : +${V.energie} énergie sur ${RECUP_TOURS} battements`;
ACC.addFx({kind:'ener',x,y,dur:1000,gr:mRendu.fxGrains(12)});}
    else if(c){mFaune.ouvrAttaque(c);c.hp=(c.hp??mGeneration.pvDe(sp))-V.choc;num('-'+V.choc,ET.PAL['3']);son='laser';ACC.addFx({kind:'flash',beast:c,dur:220});
      if(c.hp<=0){retire(c);txt=`la décharge détruit ${mFaune.leNom(sp)}`;}
      else{c.stun=V.etourdi;mFaune.ouvrAttaque(c);if(b){b.hunt=1;mFaune.spot(b);}else{an.aware=1;mFaune.spot(an);
        }txt=`${mFaune.leNom(sp)} est électrisé : −${V.choc} PV, étourdi ${V.etourdi} battements`;}mFaune.engage();}
    else{txt='la décharge se perd dans le sol';ton='warn';}}
  else if(k==='fuel'){if(moi){mFaune.fuelInit(st);const g=mFaune.fuelPose(st,st.fuel+V.fuel);txt=`FUEL +${g}. RÉSERVE : ${Math.floor(st.fuel)}/${st.fuelMax}`;
    num('+'+g,ET.PAL['3']);ACC.addFx({kind:'fuel',x,y,dur:1000,gr:mRendu.fxGrains(10)});}
    else{txt='la cellule se vide sur le sol, sans effet';ton='warn';}}
  else if(k==='fumigene'){mFaune.fumPose(x,y);txt=fumDedans()?'le nuage se répand, les ennemis perdent votre trace':'le nuage se répand là-bas';}
  else if(k==='puissance'){if(moi){st.power=(st.power||0)+V.pow;
    // +10 de vie maximale par module (28 novembre 2026), et la vie courante monte d'autant
    st.vieMax+=mBase.REGLES.MODULE_VIE_MAX;st.vie+=mBase.REGLES.MODULE_VIE_MAX;txt=`POW +${V.pow} (POW ${st.power}), vie max +${mBase.REGLES.MODULE_VIE_MAX}`;
    ACC.addFx({kind:'boost',x,y,dur:900,gr:mRendu.fxGrains(14)});}
    /* sur un ennemi (29 novembre 2026) : +25 % de vie maximale (la vie courante monte d'autant) et +25 % de dégâts, par module */
    else if(b){const m0=mGeneration.pvMax(b,sp),a=b.hp??m0;b.pow=(b.pow||0)+1;const m1=mGeneration.pvMax(b,sp);b.hp=a+(m1-m0);
      txt=`${mFaune.leNom(sp).toUpperCase()} ALIMENTÉ${sp.fem?'E':''}, MODULE ×${b.pow} : VIE MAX ${m1} (+${m1-m0}), DÉGÂTS +${Math.round(mGeneration.POW_ENNEMI*100*b.pow)} %`;
      ton='warn';num('+'+(m1-m0),ET.PAL['3']);
      ACC.addFx({kind:'boost',x,y,dur:900,gr:mRendu.fxGrains(14)});}
    else{txt='le module grille sans rien alimenter';ton='warn';}}
  else if(k==='berserk'){if(moi){ET.G.eff.berserk=V.duree;txt=`surrégime : CRIT +${V.crit} pendant ${V.duree} battements`;
    ACC.addFx({kind:'fury',x,y,dur:800});}
    else if(b){b.bers=V.duree;mFaune.ouvrAttaque(b);b.hunt=1;mFaune.spot(b);
      txt=`${mFaune.leNom(sp)} passe en surrégime : ses coups sont critiques pendant ${V.duree} battements`;ton='warn';num('!!',ET.PAL['3']);
      ACC.addFx({kind:'fury',x,y,dur:800});}
    else{txt='la dose se perd';ton='warn';}}
  else if(k==='camo'){if(moi){ET.G.eff.camo=V.duree;
    for(const e of ET.G.beasts||[])if(e.hunt&&Math.max(Math.abs(e.x-ET.G.px),Math.abs(e.y-ET.G.py))>1){e.hunt=0;mFaune.forget(e);
    }txt=`${ET.NOM_FOREUSE} disparaît pendant ${V.duree} battements`;ACC.addFx({kind:'veil',x,y,dur:750});}
    else if(b){b.camo=V.duree;txt=`${mFaune.leNom(sp)} disparaît pendant ${V.duree} battements`;ton='warn';
      ACC.addFx({kind:'veil',x,y,dur:750});}
    else{txt='le voile se dissipe sans rien couvrir';ton='warn';}}
  else if(k==='balise'){
    if(moi){const camo=ET.G.eff&&ET.G.eff.camo>0;if(camo)ET.G.eff.camo=0;let n=0;
      /* sur la foreuse : tous savent où il est, et le camouflage se rompt */
      for(const e of ET.G.beasts||[])if(Math.max(Math.abs(e.x-x),Math.abs(e.y-y))<=V.rayon&&!(e.stun>0)&&!mFaune.aOuvrage(e)){e.hunt=1;e.leurre=0;mFaune.spot(e);n++;}
      ACC.addFx({kind:'shake',amp:4,dur:250});txt=`la balise hurle sur ${ET.NOM_FOREUSE} : ${n} ennemi${n>1?'s':''} alentour ${n>1?'savent':'sait'} où il est`+(camo?' ; le camouflage optique se rompt':'');ton='warn';}
    else{const q=balisePose(x,y);
      txt=`la balise tombe au sol et hurle : ${q} ennemi${q>1?'s':''} l’${q>1?'oublient':'oublie'} pour elle, pendant ${V.duree} battements`;}}
  // Phaseur sur une créature : elle se disperse et reparaît au hasard, à `loin` cases au moins, et perd la trace de la foreuse
  else if(k==='phaseur'){if(c){const p=phaseCase(c,V.loin||14);
    if(!p){txt=`le champ se referme : nulle part où envoyer ${mFaune.leNom(sp)}`;ton='warn';}
    else{phaseFx(c.x,c.y,creatureTuile(c),1);
      c.x=p[0];c.y=p[1];c.tient=0;c.leurre=0;
      if(b){b.hunt=0;b.fuse=0;}else an.aware=0;
      mFaune.forget(c);phaseFx(c.x,c.y,null,0);
      txt=`${mFaune.leNom(sp)} passe en phase, ailleurs sur le niveau`;}}
    else{txt='le champ de phase se referme sur le vide';ton='warn';}}
  else if(k==='court'){if(moi){st.energie=0;txt='surtension : l’énergie tombe à zéro';ton='warn';ACC.addFx({kind:'shake',amp:5,dur:250});
    ACC.addFx({kind:'zap',ax:x-.5,ay:y-.5,bx:x+.5,by:y+.5,dur:320});ACC.addFx({kind:'zap',ax:x+.5,ay:y-.5,bx:x-.5,by:y+.5,dur:320});}
    else if(b){b.stun=V.etourdi;b.tient=0;mFaune.ouvrAttaque(b);txt=`${mFaune.leNom(sp)} est hors service pendant ${V.etourdi} battements`;num('HS',ET.PAL['3']);
      ACC.addFx({kind:'zap',ax:ET.G.px,ay:ET.G.py,bx:x,by:y,dur:320});ACC.addFx({kind:'flash',beast:b,dur:220});}
    else{txt='la surtension se perd dans le sol';ton='warn';}}
  const neuf=ACC.identifier(k);mInventaire.invTake(i);mInventaire.sacFix();ET.SAC_H='';
  mGeneration.say(`${neuf?`Capsule ${savoir().codes[k]} : c’était ${nom}. `:''}${nom} : ${txt}.`,ton);(son&&mSons.SFX[son]?mSons.SFX[son]:mSons.SFX.spot)();
  if(mInventaire.consoTemps())return;mInventaire.invChanged();}
/* Balise posée (23 novembre 2026). Lancée ailleurs que sur la foreuse, la balise vole jusqu'à la case visée (sur la case libre
   la plus proche si un obstacle ou une créature l'occupe), s'y pose et hurle pendant `duree` battements (25). Tant qu'elle hurle,
   tout ennemi à `rayon` cases d'elle (20), ou qui chasse la foreuse, l'oublie et s'acharne sur la balise : il y court et
   l'attaque (les tireurs à portée lui tirent dessus, les mines s'arment à côté) ; chaque coup la touche. Elle a `pv` PV (40),
   barre les passages comme une créature, et explose sur sa seule case quand elle est détruite (sans dégâts alentour).
   Les ennemis attirés restent EN CHASSE (pas de coup par surprise possible) et gardent le souvenir de la foreuse : la balise
   éteinte ou détruite, ils la cherchent là où ils l'ont vue (ou, s'ils ne l'avaient jamais vue, autour de la balise).
   Statut : « Balise N ». G.balises = [{id, x, y, hp, t}]. Correctifs du 23 novembre 2026, 0 h 40. */
const baliseAt=(x,y)=>(ET.G.balises||[]).find(q=>q.x===x&&q.y===y);
function balisePose(x,y){const V=ITEM_VAL.balise;ET.G.balises=ET.G.balises||[];
  let c=mBase.idx(x,y);if(mGeneration.blocks(ET.G.t[c])||ET.G.t[c]===mBase.DEEP||mFaune.beastAt(x,y)||mFaune.animalAt(x,y)||baliseAt(x,y)||(x===ET.G.px&&y===ET.G.py))c=mInventaire.caseSol(x,y,false);
  const q={id:(ET.G.baliseN=(ET.G.baliseN||0)+1),x:c%ET.W,y:(c/ET.W)|0,hp:V.pv,t:V.duree};ET.G.balises.push(q);
  ACC.addFx({kind:'jet',ax:ET.G.px,ay:ET.G.py,bx:q.x,by:q.y,q:q.id,dur:280});ACC.addFx({kind:'shake',amp:4,dur:250});
  return baliseAppel(q);}
// les ennemis à portée, ou en chasse, passent sur la balise : ils oublient la foreuse
function baliseAppel(q){const V=ITEM_VAL.balise;let n=0;
  for(const e of ET.G.beasts||[]){if(e.leurre===q.id){n++;continue;}if(e.stun>0||mFaune.aOuvrage(e))continue;   // à l'ouvrage : la balise ne les distrait pas
    // en chasse, souvenir gardé
    if(Math.max(Math.abs(e.x-q.x),Math.abs(e.y-q.y))<=V.rayon||e.hunt>0){e.leurre=q.id;e.hunt=1;e.search=0;e.tient=0;n++;}}
  return n;}
const baliseDe=e=>e.leurre?(ET.G.balises||[]).find(q=>q.id===e.leurre)||null:null;
// une fois par battement, avant que les ennemis jouent
// cartes de distance vers chaque balise, refaites à chaque battement (hors de G : rien de lourd dans la sauvegarde)
const BAL_D=new Map();
ET.BAL_SON=false;   // un seul bruit d'attaque sur les balises par battement, quel que soit le nombre d'attaquants (23 novembre 2026)
function baliseTick(){BAL_D.clear();ET.BAL_SON=false;if(!ET.G.balises||!ET.G.balises.length)return;
  for(const q of [...ET.G.balises]){if(--q.t<=0){baliseFin(q,false);continue;}baliseAppel(q);}}
// la balise s'éteint (ou explose) : ses ennemis viennent fouiller où elle était
function baliseFin(q,boum){const k=ET.G.balises.indexOf(q);if(k<0)return;ET.G.balises.splice(k,1);
  // ils reprennent la chasse : vers la foreuse s'ils la voient, sinon là où ils l'ont vue
  for(const e of ET.G.beasts||[])if(e.leurre===q.id){e.leurre=0;e.hunt=1;if(!e.mem)e.mem=[q.x,q.y];e.search=0;e.stuck=0;}
  const vu=ET.vis[mBase.idx(q.x,q.y)];
  if(boum)baliseBoom(q,vu);else if(vu)mGeneration.sayMore('La balise se tait.','info');}
// un coup sur la balise (ennemi au contact ou tireur, explosion)
function baliseCoup(q,dm,o){q.hp-=dm;if(ET.vis[mBase.idx(q.x,q.y)])ACC.addFx({kind:'num',x:q.x,y:q.y,txt:'-'+dm,col:ET.PAL['3'],dur:700});
  if(q.hp<=0)baliseFin(q,true);}
// la balise ne se dérobe pas : chaque coup la touche
function baliseFrappe(e,sp,q,laser){const vu=mFaune.beastVisible(e)||ET.vis[mBase.idx(q.x,q.y)],proche=!ET.BAL_SON&&(vu||mFaune.cheb(e,ET.G.px,ET.G.py)<=10);
  if(proche)ET.BAL_SON=true;
  if(laser){if(q.x!==e.x)e.dir=Math.sign(q.x-e.x);if(vu)ACC.addFx({kind:'laser',o:e,x:q.x,y:q.y,ox:0,oy:0,dur:300});if(proche)mSons.SFX.laser();}
  else{if(vu)ACC.addFx({kind:'lunge',beast:e,dx:Math.sign(q.x-e.x),dy:Math.sign(q.y-e.y),dur:200});if(proche)mSons.SFX.bite();}
  const cr=e.bers>0||mFaune.roll(sp.crit||0);baliseCoup(q,Math.round(mGeneration.dmgDe(sp)*(cr?mBase.CRIT_X:1)*mGeneration.powFact(e)));}
// l'explosion de la balise : sur sa seule case, sans dégâts alentour (23 novembre 2026)
function baliseBoom(q,vu){ACC.addFx({kind:'boom',x:q.x,y:q.y,cases:[[q.x,q.y]],dur:420});
  if(vu||mFaune.cheb(q,ET.G.px,ET.G.py)<=10){ACC.addFx({kind:'shake',amp:5,dur:250});mSons.SFX.explode();}
  if(vu)mGeneration.sayMore('La balise est détruite : elle explose.','warn');else if(mFaune.cheb(q,ET.G.px,ET.G.py)<=10)mGeneration.sayMore('Une explosion, tout près.','warn');}
/* Un ennemi qui suit une balise : il y court et l'attaque, au lieu de la foreuse. Rend la durée de ce qu'il a fait
   (son horloge, voir 08-faune), ou 0 s'il n'a rien à suivre. La mèche d'une mine armée brûle au battement. */
function baliseJoue(e,sp){const q=baliseDe(e);if(!q){e.leurre=0;return 0;}const d=mFaune.cheb(e,q.x,q.y);
  if(sp.mine){if(e.fuse>0)return mFaune.dcoupDe(e,sp);
    if(d<=1){e.fuse=mBase.rnd(2,3);return mFaune.dcoupDe(e,sp);}}
  else if((sp.laser||sp.glu)&&d<=(sp.laser||sp.glu)&&d>1&&mVisionDeplacementForage.los(e.x,e.y,q.x,q.y)){
    baliseFrappe(e,sp,q,true);return mFaune.dcoupDe(e,sp)*(sp.glu?(sp.cadence||3):1);}
  else if(d<=1){baliseFrappe(e,sp,q,false);return mFaune.dcoupDe(e,sp);}
  const m=mFaune.mouilleOk(sp,e),kD=q.id+':'+(m?1:0);let D=BAL_D.get(kD);
    if(!D){D=mFaune.distFrom(q.x,q.y,m);BAL_D.set(kD,D);}
  mFaune.chaseStep(e,D,(x,y)=>mFaune.beastFits(e,x,y),q.x,q.y);
  return mFaune.dpasDe(e,sp);}
/* F9 (23 novembre 2026, pour les essais) : au moins un exemplaire de chaque consommable existant (capsules et clé) dans le sac,
   identifié. Une sorte déjà présente n'est pas ajoutée. S'il manque des places, F9 retire des doublons — un exemplaire à la
   fois, toujours sur la plus grosse pile — jusqu'à ce que toutes les sortes tiennent. */
function f9Consos(){const sortes=Object.keys(mInventaire.ITEMS).filter(k=>mInventaire.ITEMS[k].conso),
  manque=sortes.filter(k=>!ET.G.inv.some(o=>o.k===k));let retires=0;
  for(const k of sortes)if(CONSO[k])ACC.identifier(k);
  while(mInventaire.sacPlaces()+manque.length>mInventaire.SAC_MAX){const piles=ET.G.inv.filter(o=>mInventaire.ITEMS[o.k].conso&&(o.n||1)>1).sort((a,b)=>(b.n||1)-(a.n||1));
    if(!piles.length)break;piles[0].n--;retires++;}
  const pris=[];for(const k of manque){if(mInventaire.sacPlaces()>=mInventaire.SAC_MAX)break;ET.G.inv.push({k,eq:0,n:1});pris.push(k);}
  mGeneration.say(!manque.length?`F9 : l’inventaire a déjà un exemplaire de chaque consommable (${mInventaire.sacPlaces()}/${mInventaire.SAC_MAX}).`
    :`F9 : ${pris.length} consommable${pris.length>1?'s':''} ajouté${pris.length>1?'s':''}${retires?`, ${retires} doublon${retires>1?'s':''} retiré${retires>1?'s':''} pour faire de la place`:''} (${mInventaire.sacPlaces()}/${mInventaire.SAC_MAX}).`,'good');
  mSons.SFX.spot();mInventaire.sacFix();ET.SAC_H='';ET.INV_H=null;ACC.render();}
const fumDedans=()=>!!(ET.G.fum&&ET.G.fum[mBase.idx(ET.G.px,ET.G.py)]);

/* ----- La foreuse change d'allure : immobilisée (damier bio / bâti), engluée (teinte bio), camouflée (trame), en surrégime (rouge) ----- */
const ROBOT_VAR=new WeakMap();
const GLU_SUR=["................","................","................","................","................",
  "..22........22..","..22........22..",".222........222.",".222........222.","2222........2222","222w2......2w222",
  "2222222002222222","22w2222222222w22","2222222222222222","222222w222222222",".22.222..222.22."];
function robotTuile(){const base=ET.TL['robot_'+(ET.G.face||'u')],E=ET.G.eff||{};
  // tenue par un Bloqueur, donc immobilisée : le même damier bio / bâti qu'un ennemi étourdi (22 novembre 2026)
  if(base&&tenuPar())return mRendu.tuileEtourdie(base);
  const mode=E.camo>0?'camo':E.glu>0?'glu':E.berserk>0?'bers':null;if(!mode||!base)return base;
  const col=mode==='glu'?ET.PAL['2']:mode==='camo'?ET.PAL['3']:(ET.PAL['4']||'#ff3b3b'),cle=mode+col;let m=ROBOT_VAR.get(base);if(!m){m={};
    ROBOT_VAR.set(base,m);}if(m[cle])return m[cle];
  const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.drawImage(base,0,0);
  // engluée (28 novembre 2026) : une masse de glu qui noie le bas de la foreuse et coule de ses flancs, au lieu d'une simple teinte
  // un liseré noir autour de la glu la détache du corps de la foreuse, qui porte déjà la couleur bio
  if(mode==='glu'){const sur=(i,j)=>i>=0&&j>=0&&i<16&&j<16&&GLU_SUR[j][i]!=='.';
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const ch=GLU_SUR[j][i];if(ch==='.')continue;
      const bord=!sur(i-1,j)||!sur(i+1,j)||!sur(i,j-1)||!sur(i,j+1);
      x.fillStyle=ch==='w'?'#ffffff':(ch==='0'||bord)?'#020605':col;x.fillRect(i,j,1,1);}return m[cle]=c;}
  try{const im=x.getImageData(0,0,16,16),p=im.data,n=parseInt(col.slice(1),16),R=n>>16&255,Gv=n>>8&255,B=n&255;
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const q=(j*16+i)*4;if(!p[q+3])continue;const noir=p[q]+p[q+1]+p[q+2]<40;
      if(mode==='camo'){if(noir||(i+j)%2)p[q+3]=0;else{p[q]=R;p[q+1]=Gv;p[q+2]=B;}}
      else if(!noir){p[q]=R;p[q+1]=Gv;p[q+2]=B;}}
    x.putImageData(im,0,0);}catch(e){}
  return m[cle]=c;}

/* ----- Réglages : Lab → Items ----- */
const itemsEtat=()=>{const mod={},req={},de={};for(const k in mInventaire.ITEMS){const d=mInventaire.ITEMS[k];if(!d.slot||d.hack)continue;mod[k]=Object.assign({},d.mod);
  if(d.req!=null)req[k]=d.req;if(d.de)de[k]=Object.assign({},d.de);}
  return {val:JSON.parse(JSON.stringify(ITEM_VAL)),prix:Object.assign({},mFabricateur.FAB_PRIX),drops:Object.assign({},DROPS),mod,req,de,canon8:1};};
const ITEMS_DEF=itemsEtat();
function itemsApplique(o){const num=v=>typeof v==='number'&&isFinite(v);if(!o||typeof o!=='object')return;
  for(const k in o.val||{})if(ITEM_VAL[k])for(const f in o.val[k])if(f in ITEM_VAL[k]&&num(o.val[k][f]))ITEM_VAL[k][f]=o.val[k][f];
  // refonte du 29 novembre 2026 : le canon porte à 8. Un réglage enregistré avant (portée « la vue ») est ramené à 8, une fois.
  if(!o.canon8&&ITEM_VAL.canon.tport===0)ITEM_VAL.canon.tport=8;
  /* 28 novembre 2026 : surrégime et camouflage passent de 10 à 30 battements. Un réglage enregistré qui vaut encore l'ancienne
     valeur d'origine (10) n'a jamais été retouché : il suit la nouvelle valeur ; toute autre valeur est celle du joueur. */
  for(const k of ['berserk','camo'])if(o.val&&o.val[k]&&o.val[k].duree===10)ITEM_VAL[k].duree=30;
  for(const k in o.prix||{})if(k in mFabricateur.FAB_PRIX&&num(o.prix[k]))mFabricateur.FAB_PRIX[k]=o.prix[k];
  for(const k in o.drops||{})if(k in DROPS&&num(o.drops[k]))DROPS[k]=o.drops[k];
  for(const k in o.mod||{})if(mInventaire.ITEMS[k]&&mInventaire.ITEMS[k].slot&&!mInventaire.ITEMS[k].hack)for(const f in o.mod[k])if(mInventaire.MODS[f]&&num(o.mod[k][f]))mInventaire.ITEMS[k].mod[f]=o.mod[k][f];
  for(const k in o.req||{})if(mInventaire.ITEMS[k]&&mInventaire.ITEMS[k].req!=null&&num(o.req[k]))mInventaire.ITEMS[k].req=o.req[k];
  for(const k in o.de||{})if(mInventaire.ITEMS[k]&&mInventaire.ITEMS[k].de)for(const f of ['n','f','p'])if(num(o.de[k][f]))mInventaire.ITEMS[k].de[f]=o.de[k][f];
  itemTxt();}
try{itemsApplique(JSON.parse(localStorage.getItem('np-items')||'null'));}catch(e){}
// 22 novembre 2026, choix de l'utilisateur : +5 % de dégâts par point de POW en trop (8 % quelques heures). Un réglage déjà gardé à 8 est ramené à 5, une fois.
try{if(localStorage.getItem('np-mig-pow')!=='5'){localStorage.setItem('np-mig-pow','5');
  if(ITEM_VAL.puissance.deg===8){ITEM_VAL.puissance.deg=5;
  if(localStorage.getItem('np-items'))localStorage.setItem('np-items',JSON.stringify(itemsEtat()));}}}catch(e){}
itemTxt();
function saveItems(){try{localStorage.setItem('np-items',JSON.stringify(itemsEtat()));}catch(e){}mBase.touchLocal();itemTxt();
  ET.SAC_H='';ET.INV_H=null;}
const ITEMS_FAM=[['Consommables',k=>CONSO[k]||k==='cle'],['Butin',k=>k==='matiere'],['Armes',k=>mInventaire.ITEMS[k].slot==='arme'],['Armures',
  k=>mInventaire.ITEMS[k].slot==='armure'],['Armes de tir',k=>mInventaire.ITEMS[k].slot==='tir'],['Accessoires',k=>mInventaire.ITEMS[k].slot==='acc']];
function buildItems(){ET.TOUT_CONNU=true;
  const champ=(lib,chemin,v,min,max)=>`<label class="itf"><span>${lib}</span><input type="number" data-c="${chemin}" value="${v}" min="${min}" max="${max}" step="1"></label>`;
  let h='';
  for(const [titre,test] of ITEMS_FAM){const l=Object.keys(mInventaire.ITEMS).filter(k=>!mInventaire.ITEMS[k].plan&&test(k));if(!l.length)continue;
    h+=`<h3>${titre}</h3>`;
    for(const k of l){const d=mInventaire.ITEMS[k],f=[];
      if(k in mFabricateur.FAB_PRIX)f.push(champ('Prix (Matière {µ})',`prix.${k}`,mFabricateur.FAB_PRIX[k],0,500));
      for(const c in ITEM_VAL[k]||{})f.push(champ(ITEM_VAL_LIB[c]||c,`val.${k}.${c}`,ITEM_VAL[k][c],0,500));
      if(d.req!=null)f.push(champ('POW requis',`req.${k}`,d.req,0,30));
      if(d.de){f.push(champ('Dés',`de.${k}.n`,d.de.n,1,9));f.push(champ('Faces',`de.${k}.f`,d.de.f,1,30));
        f.push(champ('Bonus',`de.${k}.p`,d.de.p,0,60));}
      for(const m in d.mod||{})f.push(champ(mInventaire.MODS[m]?mInventaire.MODS[m][0]:m,`mod.${k}.${m}`,d.mod[m],-200,200));
      const tu=(k==='matiere'?ET.TL.mat2:ET.TL[k==='cle'?'cle':'o_'+k])||ET.TL.objet;let ic='';try{ic=tu.toDataURL();}catch(e){}
      h+=`<div class="itl"><img src="${ic}" alt="" width="32" height="32"><div><b>${(d.vrai||d).n}</b><small>${k in mFabricateur.FAB_PRIX?'fabricable (plan au terminal)':k==='puissance'?'se trouve, ne se fabrique pas':k==='matiere'?'butin':d.base?'équipement de départ':'se trouve'} · ${(d.vrai||d).eff||(d.slot?mFabricateur.fabEffet(k):'')}</small></div><div class="itfs">${f.join('')||'<i>rien à régler</i>'}</div></div>`;}}
  if(typeof mHacks.hacksLabHTML==='function')h+=mHacks.hacksLabHTML();   // famille « Hacks », en lecture (14g)
  h+=`<h3>Butin des robots abattus (chance en %)</h3><div class="itl"><div></div><div><small>Ce qu’un robot lâche : Matière {µ} ${Math.round(BUTIN_ROBOT.matiere*100)} %, capsule ${Math.round(BUTIN_ROBOT.conso*100)} %, équipement ${Math.round(BUTIN_ROBOT.equip*100)} %. Jamais de plan : les plans s’obtiennent aux terminaux (ENCODAGE → BLUEPRINT).</small></div><div class="itfs">${mTuiles.BEASTS.map(b=>champ(b.n,`drops.${b.key}`,DROPS[b.key]||0,0,100)).join('')}</div></div>`;
  mBase.$('itList').innerHTML=h;ET.TOUT_CONNU=false;}
function itemsLit(){const o=itemsEtat();for(const e of mBase.$('itList').querySelectorAll('input[data-c]')){const v=+e.value;
  if(!isFinite(v))continue;const c=e.dataset.c.split('.');let p=o;for(let n=0;n<c.length-1;n++)p=p[c[n]]=p[c[n]]||{};
  p[c[c.length-1]]=Math.round(v);}return o;}
function openItems(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();buildItems();mBase.$('itMsg').textContent='';
  mBase.$('items').hidden=false;mBase.$('items').querySelector('.mcard').focus();}
function closeItems(){mBase.$('items').hidden=true;mBase.$('itBtn').focus();ACC.render();}
if(typeof document!=='undefined'&&mBase.$('itBtn')){
  mBase.$('itBtn').onclick=openItems;mBase.$('itClose').onclick=closeItems;
  mBase.$('items').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('items'))closeItems();});
  mBase.$('items').addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();closeItems();}ev.stopPropagation();});
  mBase.$('itList').addEventListener('change',()=>{itemsApplique(itemsLit());saveItems();mBase.$('itMsg').className='saved';mBase.$('itMsg').textContent='Modifié (gardé dans ce navigateur). « Enregistrer » l’envoie dans la base de l’artefact.';});
  mBase.$('itReset').onclick=()=>{itemsApplique(JSON.parse(JSON.stringify(ITEMS_DEF)));saveItems();buildItems();
    mBase.$('itMsg').textContent='Valeurs d’origine rétablies.';};
  mBase.$('itSave').onclick=()=>{itemsApplique(itemsLit());saveItems();
    if(typeof mInterface.saveSettings==='function'&&ET.DB)mInterface.saveSettings(mBase.$('itSave'),mBase.$('itMsg'));else{mBase.$('itMsg').className='saved ok';
    mBase.$('itMsg').textContent='Valeurs enregistrées dans ce navigateur.';}};}
return {ITEM_VAL_DEF,ITEM_VAL_LIB,ITEM_VAL,DROPS_DEF,DROPS,PLAN_DOUBLON,SONAR_VERS,SONAR_RANG,SONAR_PRIX,sonarPortee,sonarVoit,CONSO,codeTire,savoir,identifie,ART_CAPSULE,RECUP_TOURS,itemTxt,ART_PLAN,plansInit,critBonus,camoCasse,tenuPar,PHASE_DUR,creatureTuile,phaseFx,phaseTient,phaseConnu,phaseCase,phaseOuvre,phaseVers,phaseLigne,PHASE_BORD,PHASE_PAS,phaseDefile,phaseSouris,phaseOk,phaseRetour,phaseArrive,PLAN_RANG,nivCarte,CONSO_POIDS,consoTire,equipTire,butinCoffre,butinMort,BUTIN_POIDS,BUTIN_ROBOT,butinExplo,butinPrend,viseeCases,retire,consoCible,baliseAt,balisePose,baliseAppel,baliseDe,BAL_D,baliseTick,baliseFin,baliseCoup,baliseFrappe,baliseBoom,baliseJoue,f9Consos,fumDedans,ROBOT_VAR,GLU_SUR,robotTuile,itemsEtat,ITEMS_DEF,itemsApplique,saveItems,ITEMS_FAM,buildItems,itemsLit,openItems,closeItems};
});
