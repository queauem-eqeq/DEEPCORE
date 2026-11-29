/* DONNÉES — tous les objets (ITEMS), leurs valeurs réglables (ITEM_VAL_DEF), prix du FABLAB, butin, capsules, Sonar, hacks (HACKS) et armes de tir.
   Rien que des tables : aucune règle du jeu, aucun appel au moteur (contrôlé par outils/verifier.py). Une donnée peut lire une
   autre donnée (mD…) et le nom de l'unité (ET.NOM_FOREUSE). Les réglages du joueur passent par-dessus : 00r-reglages-joueur.js.
   Voir docs/refonte.md, « Les données à part du code ». */
NP.module('dObjets',function(NP,ET,ACC){
const mDNiveaux=NP.m.dNiveaux;
const SLOTS={arme:{n:1,nom:'Arme de forage',g:'/'},tir:{n:1,nom:'Arme de tir',g:'}'},armure:{n:1,nom:'Armure',g:'['},acc:{n:5,nom:'Accessoire',g:'='}};
// libellé, sens favorable (+1 : plus c'est haut mieux c'est ; −1 : l'inverse), unité
const MODS={degats:['DEG',1,''],pre:['PRE',1,''],crit:['CRIT',1,' %'],def:['DEF',1,''],pas:['Pas',-1,''],capteur:['EYE',1,''],
  power:['POW',1,''],vieMax:['Vie max',1,''],energieMax:['Énergie max',1,''],dis:['DIS',-1,''],detec:['DET',1,''],coup:['Coup',-1,'']};
const ITEMS={
  foreuse:{n:'Foreuse',f:1,slot:'arme',req:10,de:{n:1,f:6,p:5},mod:{},base:1,
    d:'L’outil d’origine de '+ET.NOM_FOREUSE+', équilibré : c’est l’arme de référence.',
    art:["    █▓▓▓▓▓█    ", "   ▐▒▒▒▒▒▒▒▌   ", "    ▀▒▒▒▒▒▀    ", "     ▀▒▒▒▀     ", "      ▀▒▀      ", "       ▀       "],
    col:["....3111113....", "...211111112...", "....2111112....", ".....21112.....", "......212......", ".......2......."]},
  usine:{n:'Coque d’usine',slot:'armure',req:10,mod:{def:10},
    d:'La coque de série, montée au départ. Sans elle, '+ET.NOM_FOREUSE+' n’a aucune défense.',
    art:["  ▄▄       ▄▄  ", "  █▓▀▀▀▀▀▀▀▓█  ", "  █▓▓▓▐█▌▓▓▓█  ", "   ▀▄▓▓▓▓▓▄▀   ", "     ▀▀▀▀▀     "],
    col:["..33.......33..", "..31333333313..", "..31113331113..", "...331111133...", ".....33333....."]},
  servo:{n:'Servomoteur',slot:'acc',mod:{pas:-25},
    d:'Entraînement plus nerveux : '+ET.NOM_FOREUSE+' se déplace plus vite.',
    art:["       │       ", "    ·┌─┴─┐·    ", "  ───┤▓+▓├───  ", "    ·└─┬─┘·    ", "       │       "],
    col:[".......3.......", "....3333333....", "..33331d13333..", "....3333333....", ".......3......."]},
  optique:{n:'Téléobjectif',slot:'acc',mod:{capteur:3},
    d:'Capteur à grande focale : '+ET.NOM_FOREUSE+' voit plus loin.',
    art:["     ▄▄▄▄▄     ", "   ▄▀▒▒▒▒▒▀▄   ", "   █▒▒░░░▒▒█   ", "   ▀▄▒▒▒▒▒▄▀   ", "     ▀▀▀▀▀     "],
    col:[".....11111.....", "...113333311...", "...133222331...", "...113333311...", ".....11111....."]},
  viseur:{n:'Viseur laser',slot:'acc',mod:{crit:10},
    d:'Désigne les points faibles : plus de coups critiques.',
    art:["       │       ", "    ┌──┴──┐    ", "  ──┤  ┼  ├──  ", "    └──┬──┘    ", "       │       "],
    col:[".......1.......", "....3331333....", "..113..r..311..", "....3331333....", ".......1......."]},
  conden:{n:'Condensateur',slot:'acc',mod:{power:1},
    d:'Réserve tampon : l’énergie se recharge plus vite.',
    art:["    ┌─────┐    ", "    │▒▒▒▒▒│    ", "    │     │    ", "    │█████│    ", "    └┬───┬┘    ", "     │   │     "],
    col:["....3333333....", "....3212123....", "....3.....3....", "....3111113....", "....3333333....", ".....3...3....."]},
  gyro:{n:'Gyroscope',slot:'acc',mod:{def:12},
    d:'Stabilise les esquives : '+ET.NOM_FOREUSE+' est plus dure à toucher.',
    art:["     ▄▀▀▀▄     ", "    █ ▄▀▄ █    ", "  ═══════════  ", "    █ ▀▄▀ █    ", "     ▀▄▄▄▀     "],
    col:[".....33333.....", "....3.111.3....", "..ddddddddddd..", "....3.111.3....", ".....33333....."]},
  stabil:{n:'Stabilisateur',slot:'acc',mod:{pre:10},
    d:'Compense les secousses : '+ET.NOM_FOREUSE+' touche plus souvent.',
    art:["  ▄         ▄  ", " █│█  ─┐█  █│█ ", " █│█▄▄█│█▄▄█│█ ", " █├───┬┴────┤█ ", " █│█▀█│█▀▀▀█│█ ", " █│█ █└─   █│█ "],
    col:["..3.........3..", ".313..113..313.", ".3133331333313.", ".3111111111113.", ".3133313333313.", ".313.311...313."]},
  accu:{n:'Accumulateur',slot:'acc',mod:{energieMax:40},
    d:'Cellules supplémentaires : la réserve d’énergie est plus grande.',
    art:["   ▄▄  ▄▄  ▄▄  ", "  █▒▒██▒▒██▒▒█ ", "  █▒▒██▒▒██▒▒█ ", "  █▒▒██▒▒██▒▒█ ", "  ▀▀▀▀▀▀▀▀▀▀▀▀ "],
    col:["...33..33..33..", "..312331233123.", "..321332133213.", "..312331233123.", "..333333333333."]},
  // Consommables : conso = usage unique ; plein(st) = inutile dans cet état ; use(st) applique l'effet et renvoie ce qu'il a rendu
  repar:{n:'Réparobots',pl:1,conso:1,son:'repair',fx:'soin',eff:'Vie +50',
    d:'Essaim de micro-robots réparateurs : rend 50 points de vie.',
    plein:st=>st.vie>=st.vieMax,non:'Vie déjà au maximum : réparobots inutiles.',
    use:st=>{const a=st.vie;st.vie=Math.min(st.vieMax,st.vie+50);return `+${Math.round(st.vie-a)} PV`;},
    art:["     ▄▄▄▄▄     ", "   ▄▀▓▓█▓▓▀▄   ", "   █▓█████▓█   ", "   ▀▄▓▓█▓▓▄▀   ", "     ▀▀▀▀▀     "],
    col:[".....wwwww.....", "...wwrrwrrww...", "...wrwwwwwrw...", "...wwrrwrrww...", ".....wwwww....."]},
  batterie:{n:'Batterie',f:1,conso:1,son:'battery',fx:'ener',eff:'Énergie +50',
    d:'Cellule de secours : rend 50 points d’énergie.',
    plein:st=>st.energie>=st.energieMax,non:'Énergie déjà au maximum : batterie inutile.',
    use:st=>{const a=st.energie;st.energie=Math.min(st.energieMax,st.energie+50);return `+${Math.round(st.energie-a)} énergie`;},
    art:["       ▄       ", "    █▀▀▀▀▀█    ", "   ▄█ ▒▒▒ █▄   ", "    █▄▄▄▄▄█    ", "       ▀       "],
    col:[".......3.......", "....3333333....", "...33.222.33...", "....3333333....", ".......3......."]},
  fumigene:{n:'Fumigène',conso:1,son:'smoke',eff:'Nuage opaque de 7 cases',
    d:'Un nuage opaque autour de '+ET.NOM_FOREUSE+' : il cache la vue des deux côtés et les ennemis perdent votre trace.',
    plein:st=>false,non:'',
    use:st=>'',
    art:["       ▄       ", "     ┌───┐     ", "     │   │     ", "     │▒▒▒│     ", "     │▒▒▒│     ", "     └───┘     "],
    col:[".......w.......", ".....wwwww.....", ".....w...w.....", ".....w232w.....", ".....w323w.....", ".....wwwww....."]},
  charge:{n:'Charge sismique',f:1,conso:1,eff:'30 dégâts, roche brisée, 3 × 3 et plus',
    d:'Explose jusqu’à la portée de vue, comme une mine : un carré de 3 × 3 et 5 cases autour, au hasard. 30 dégâts, '+ET.NOM_FOREUSE+' compris s’il est dedans, et roche brisée, même la roche dure. Très bruyante.',
    vise:1,plein:st=>false,non:'',
    use:st=>'',
    art:["          *    ", "        ┌─┘    ", "    ┌───┴──┐   ", "    │▓▓▓▓▓▓│   ", "    │▓▓ ▓▓▓│   ", "    └──────┘   "],
    col:["..........1....", "........www....", "....wwwwwwww...", "....wrrrrrrw...", "....wrrrrrrw...", "....wwwwwwww..."]},
  cle:{n:'Clé',f:1,conso:1,eff:'Ouvre une porte verrouillée',
    d:'Marchez contre une porte verrouillée : elle s’ouvre et la clé est consommée.',
    plein:st=>true,non:'Une clé s’utilise en marchant contre une porte verrouillée.',
    use:st=>'',
    art:["  ┌──┐         ", "  │  ├──────── ", "  └──┘   │ │   "],
    col:["..wwww.........", "..wwwwwwwwwwww.", "..wwww...w.w..."]}
};
// objets venus de 14c-fabricateur.js
Object.assign(ITEMS,{
  vrille:{n:'Vrille rapide',f:1,slot:'arme',req:9,de:{n:1,f:4,p:4},mod:{coup:-30,crit:5},
    d:'Une mèche fine qui tourne vite : coups moins lourds, mais plus rapprochés et plus souvent critiques.',
    art:["     █▓▓▓█     ", "     ▐▒▒▒▌     ", "      ▐▒▌      ", "      ▐▒▌      ", "      ▐▒▌      ", "       ▀       "],
    col:[".....31113.....", ".....21112.....", "......212......", "......212......", "......212......", ".......2......."]},
  // 2d6+6 depuis le 22 novembre 2026 (2d6+4 : à peine mieux que la foreuse de série, voir docs/mesures.md)
  trepan:{n:'Trépan lourd',slot:'arme',req:12,de:{n:2,f:6,p:6},mod:{coup:25},
    
    d:'Une tête de forage massive : chaque coup compte double, mais il faut le temps de l’armer.',
    art:["  ▄▄▄▄▄▄▄▄▄▄▄  ", "  █▓▓▓▓▓▓▓▓▓█  ", " ▐▒▒▒▒▒▒▒▒▒▒▒▌ ", " ▐▒▒▒▒▒▒▒▒▒▒▒▌ ", "  ▀▒▒▒▒▒▒▒▒▒▀  ", "    ▀▀▀▀▀▀▀    "],
    col:["..33333333333..", "..31111111113..", ".2111111111112.", ".2111111111112.", "..21111111112..", "....2222222...."]},
  carene:{n:'Carène légère',f:1,slot:'armure',req:9,mod:{def:5,pas:-10,dis:-1},
    d:'Une coque allégée : moins de protection, mais '+ET.NOM_FOREUSE+' va plus vite et s’entend de moins loin.',
    art:["   ▄       ▄   ", "   █▀▀▀▀▀▀▀█   ", "   █░░░█░░░█   ", "    ▀▄░░░▄▀    ", "      ▀▀▀      "],
    col:["...3.......3...", "...333333333...", "...322232223...", "....3322233....", "......333......"]},
  // DEF +25 depuis le 22 novembre 2026 (+18 : aucun gain mesuré)
  blindage:{n:'Blindage composite',slot:'armure',req:12,mod:{def:25,pas:25},
    
    d:'Des plaques épaisses : '+ET.NOM_FOREUSE+' encaisse bien mieux, et se traîne un peu.',
    art:[" ▄▄         ▄▄ ", " █▓█▀▀▀▀▀▀▀█▓█ ", " █▓▒▒▒▐█▌▒▒▒▓█ ", " █▓▒▒▒▒▒▒▒▒▒▓█ ", "  ▀▄▓▓▓▓▓▓▓▄▀  ", "    ▀▀▀▀▀▀▀    "],
    col:[".ww.........ww.", ".w3wwwwwwwww3w.", ".w31113331113w.", ".w31111111113w.", "..ww3333333ww..", "....wwwwwww...."]}});
// objets venus de 14c-fabricateur.js
Object.assign(ITEMS,{
  canon:{n:'Canon',slot:'tir',tir:1,base:1,fixe:1,mod:{},
    d:'CANON CINÉTIQUE DE SÉRIE. MONTÉ D’ORIGINE. PROJECTILE : MASSE DE TUNGSTÈNE. RECHARGE : SUR LA RÉSERVE D’ÉNERGIE.',
    art:["   ▄▄▄▄▄▄      ", "  █▓▓▓▓▓▓█════ ", "  █▒▒▒▒▒▒█════ ", "   ▀█▀▀▀▀▀     ", "    ▀          "],
    col:["...333333......", "..31111113dddd.", "..32222223dddd.", "...333333......", "....3.........."]},
  lanceflamme:{n:'Lance-flammes',slot:'tir',tir:1,mod:{},
    d:'BUSE À PLASMA FROID. PORTÉE COURTE. CIBLE : EN COMBUSTION APRÈS IMPACT.',
    art:["  ▄▄▄          ", " █▒▒▒█▄▄▄▄▄ ≈≈ ", " █▒▒▒█▓▓▓▓▓█≈≈≈", "  ▀█▀       ≈≈ ", "   ▀           "],
    col:["..333..........", ".32223333333.r1", ".32223111113r1r", "..333.......1r.", "...3..........."]},
  canonglu:{n:'Canon à glu',f:1,slot:'tir',tir:1,mod:{},
    d:'PROJECTEUR DE POLYMÈRE. LA CIBLE ENGLUÉE PERD LA MOITIÉ DE SA CADENCE.',
    art:["   ▄▄▄▄▄       ", "  █░░░░░█▄▄  o ", "  █░▒▒▒░███ oOo", "   ▀█▀▀▀▀▀   o ", "    ▀          "],
    col:["...33333.......", "..3222223333.2.", "..32111233322w2", "...333333...2..", "....3.........."]},
  shotgun:{n:'Shotgun',slot:'tir',tir:1,mod:{},
    d:'CANON À GRENAILLE. GERBE LARGE, PORTÉE COURTE. BRUYANT.',
    art:[" ▄▄▄▄▄▄▄▄▄  · ·", "█▓▓▓▓▓▓▓▓═ · ·:", "█▒▒▒▒▒▒▒▒═ · · ", " ▀▀█▀▀       · ", "   ▀           "],
    col:[".333333333..w.1", "3111111111.1.w1", "3222222223.w.1.", ".33333......w..", "...3..........."]},
  laser:{n:'Laser',slot:'tir',tir:1,mod:{},
    d:'ÉMETTEUR COHÉRENT. LE FAISCEAU TRAVERSE LES MOBILES ALIGNÉS. ARRÊT : PAROI.',
    art:["    ▄▄▄▄▄      ", "  ▐█▓▓▓▓▓█▌    ", "──┤▒▒▒▒▒▒▒├━━━━", "  ▐█▓▓▓▓▓█▌    ", "    ▀▀▀▀▀      "],
    col:["....33333......", "..3311111133...", "dd3222222213www", "..3311111133...", "....33333......"]},
  silforage:{n:'Forage silencieux',slot:'acc',sil:1,mod:{silDig:1},eff:'BRUIT DU FORAGE ÷ 2',
    d:'MANCHON AMORTISSEUR AUTOUR DU FORET. ONDE DE CHOC : ÉTOUFFÉE.',
    art:["   ┌───────┐   ", "   │░░░░░░░│   ", "   │░ ▼▼▼ ░│   ", "   │░░░░░░░│   ", "   └──┬─┬──┘   "],
    col:["...3333333.....", "...3222222.3...", "...32.111.23...", "...3222222.3...", "...33333333...."]},
  siltir:{n:'Tir silencieux',slot:'acc',sil:1,mod:{silTir:1},eff:'BRUIT DU TIR ÷ 2',
    d:'RÉDUCTEUR DE BOUCHE. DÉTONATION : RAMENÉE À UN CLAQUEMENT SEC.',
    art:["  ┌─────────┐  ", "══╡▒▒▒▒▒▒▒▒▒╞══", "  └─────────┘  ", "   ░ ░ ░ ░ ░   "],
    col:["..33333333333..", "dd32222222223dd", "..33333333333..", "...2.2.2.2.2..."]}});
// objets venus de 14d-objets.js
Object.assign(ITEMS,{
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
// ordre de la fenêtre : l'équipement, puis les hacks actifs, puis les hacks transportés (14g)
const INV_ORD={arme:0,tir:1,armure:2,acc:3};
// valeurs de la foreuse nue ; la défense de départ (10) vient de la Coque d'usine, portée dès le début
const ST_BASE={vieMax:100,energieMax:100,pas:0,capteur:10,degats:0,pre:100,def:0,crit:5,power:10,dis:0,coup:0,detec:3};
const FAB_PRIX={repar:18,batterie:14,fumigene:16,charge:34,accu:40,optique:40,servo:45,stabil:45,viseur:50,gyro:50,conden:55,
  carene:60,vrille:70,trepan:85,blindage:85,lanceflamme:70,canonglu:65,shotgun:75,laser:90,silforage:45,siltir:45};
const FAB_FAM_ORD={conso:0,acc:1,eq:2};
const ITEM_VAL_DEF={repar:{soin:50},batterie:{energie:50,choc:12,etourdi:10},charge:{degats:30},puissance:{pow:1,deg:5},
  berserk:{crit:50,duree:30},camo:{duree:30},balise:{rayon:20,duree:25,pv:40},court:{etourdi:10},matiere:{mat:15},
  phaseur:{loin:25},fuel:{fuel:mDNiveaux.REGLES.FUEL_CELLULE},
  /* Armes de tir (28 novembre 2026, bloc D ; 14m-tir.js). tdeg : dégâts en % du coup de forage ; tpre : précision retirée ; tcout : énergie
     par tir ; tport : portée en cases (0 : la vue) ; tbrule / tbruleBat : brûlure (dégâts par battement, battements) ; tglu : battements
     englué (pas et coups deux fois plus longs) ; tloin : dégâts en % à 3 cases (shotgun) ; tbruit : bruit en % de celui du forage. */
  canon:{tdeg:70,tpre:10,tcout:20,tport:8,tbruit:100},   // portée 8 depuis la refonte du 29 novembre 2026 (la vue avant)
  lanceflamme:{tdeg:50,tpre:10,tcout:25,tport:5,tbruit:100,tbrule:3,tbruleBat:4},
  canonglu:{tdeg:50,tpre:10,tcout:25,tport:0,tbruit:100,tglu:4},
  shotgun:{tdeg:100,tpre:0,tcout:30,tport:3,tbruit:150,tloin:60},
  laser:{tdeg:60,tpre:0,tcout:30,tport:0,tbruit:100}};
const ITEM_VAL_LIB={tdeg:'Dégâts (% du coup de forage)',tpre:'Précision retirée',tcout:'Énergie par tir',tport:'Portée (cases, 0 : la vue)',tbrule:'Brûlure (dégâts par battement)',tbruleBat:'Brûlure (battements)',tglu:'Englué (battements)',tloin:'Dégâts à 3 cases (%)',tbruit:'Bruit (% de celui du forage)',fuel:'Fuel rendu',soin:'Vie rendue',energie:'Énergie rendue',choc:'Dégâts de la décharge',etourdi:'Étourdissement (battements)',degats:'Dégâts',pow:'POW gagné',deg:'Dégâts par point de POW en trop (%)',crit:'CRIT en plus (points)',duree:'Durée (battements)',rayon:'Rayon de l’appel (cases)',pv:'PV de la balise posée',mat:'Matière {µ} rendue',loin:'Distance mini où l’ennemi reparaît (cases)'};
// chance qu'un robot abattu lâche un objet, par espèce (clé du Bestiaire)
const DROPS_DEF={crabos:8,cafar:6,mastok:90,brochon:10,mine:0,paralyzor:25,gardien:60,artilleur:35,drone:5,soudeur:45,englueur:35};
const SONAR_VERS=[3,4,5,6,7],SONAR_RANG={3:1,4:3,5:5,6:7,7:9},SONAR_PRIX={3:30,4:45,5:60,6:80,7:100};
// zone d'effet d'un consommable : r = 0 une case, 1 l'explosion (3 × 3 et 5 cases autour), 'f' le disque du fumigène ; la visée, elle,
// ne montre toujours qu'une case. soi : la visée s'ouvre sur la foreuse (de même pour toute capsule non identifiée)
const CONSO={repar:{r:0,soi:1},batterie:{r:0,soi:1},fumigene:{r:'f',soi:1},charge:{r:1,soi:0},puissance:{r:0,soi:1},berserk:{r:0,soi:1},
  camo:{r:0,soi:1},balise:{r:0,soi:1},court:{r:0,soi:1},phaseur:{r:0,soi:1},fuel:{r:0,soi:1}};
// réparobots deux fois et demie plus rares (28 novembre 2026 : 5 → 2) ; cellule de fuel aussi courante que la batterie
const CONSO_POIDS=[['repar',mDNiveaux.REGLES.REPARO_POIDS],['fuel',4],['batterie',4],['fumigene',3],['charge',3],['berserk',2],['camo',2],['balise',2],['court',2],
  ['phaseur',2]];
// poids d'un lieu dans le tirage des meilleurs butins : une pièce fermée à clé pèse six culs-de-sac
const BUTIN_POIDS={ferme:6,impasse:1,autres:.5};
const BUTIN_ROBOT={matiere:.5,conso:.38,equip:.12};
const HACK_E=[1,2,3,5,6,8,10,12,13,15];
// chances des familles, par tranche de niveaux (chaque proposition tirée à part)
const HACK_CHANCES=[[3,{base:85,tir:15,noyau:0}],[6,{base:50,tir:40,noyau:10}],[10,{base:25,tir:35,noyau:40}]];
const HACK_PALIERS=[3,6,9];
// SYMBIOSE (28 novembre 2026, définition d'origine) : récupération de vie × REGLES.SYMB_VIE, baisse du fuel × REGLES.SYMB_FUEL
// (survieTick, 08-faune). Du 27 au 28 novembre, faute de fuel : +1 vie / 4 battements contre 25 % d'énergie en plus.
const HACK_FAM={base:{n:'BASE',c:'1',v:'var(--c1)'},tir:{n:'TIR',c:'3',v:'var(--c3)'},noyau:{n:'NOYAU',c:'r',v:'var(--life)'}};
const pc=v=>String(Math.round(v*10)/10).replace('.',',');
// sorte : famille, nom, code de la puce, ligne d'ambiance (relevé de l'unité, jargon machine sans « je » : 28 novembre 2026),
// modificateurs au rang r (E = HACK_E[r-1]), effet chiffré
const HACKS={
  crit:{f:'base',n:'CRIT.SYS',g:'CRT',d:'LIGNES DE RUPTURE : CALCULÉES AVANT IMPACT.',mod:E=>({crit:E}),eff:E=>`CRIT +${E} %`},
  force:{f:'base',n:'FORCE',g:'FRC',d:'LIMITEURS DE COUPLE : LEVÉS. PÉNÉTRATION DU FORET : ACCRUE.',mod:E=>({degPct:2*E}),eff:E=>`DÉGÂTS +${2*E} %`},
  visee:{f:'base',n:'VISÉE',g:'VIS',d:'BOUCLE DE VISÉE : CADENCE SUPÉRIEURE À L’ESQUIVE DES CIBLES.',mod:E=>({pre:E}),eff:E=>`PRE +${E}`},
  blindage:{f:'base',n:'BLINDAGE.RT',g:'BLD',d:'PLAQUES DE COQUE : RAIDISSEMENT AVANT IMPACT.',mod:E=>({def:E}),eff:E=>`DEF +${E}`},
  regen:{f:'base',n:'RÉGÉN.CELL',g:'RGN',d:'CELLULES : ABSORPTION DU COURANT ACCÉLÉRÉE.',mod:E=>({regen:5*E}),eff:E=>`RECHARGE D’ÉNERGIE +${5*E} %`},
  echo:{f:'base',n:'ÉCHO.SCAN',g:'ECH',d:'ÉCHO DES CAPTEURS : RETRAITÉ. ZONE NON VISIBLE : RÉDUITE.',mod:(E,r)=>({capteur:r<=3?1:r<=6?2:3}),
    eff:(E,r)=>`VUE +${r<=3?1:r<=6?2:3}`},
  sourdine:{f:'base',n:'SOURDINE',g:'SRD',d:'FORET : FRÉQUENCE ABAISSÉE. ÉMISSION SONORE : RÉDUITE.',mod:E=>({bruitDig:-3*E}),eff:E=>`BRUIT DU FORAGE −${3*E} %`},
  signature:{f:'base',n:'SIGNATURE',g:'SIG',d:'SIGNATURE DE L’UNITÉ : RETIRÉE DES REGISTRES DES MOBILES.',mod:E=>({detect:-2.5*E}),eff:E=>`DÉTECTION PAR LES ENNEMIS −${pc(2.5*E)} %`},
  recyclage:{f:'base',n:'RECYCLAGE',g:'RCY',d:'RÉSIDUS DES MOBILES DÉTRUITS : CONVERTIS EN ÉNERGIE.',mod:E=>({recyc:Math.max(1,E)}),eff:E=>`+${Math.max(1,E)} ÉNERGIE PAR ENNEMI DÉTRUIT`},
  traque:{f:'base',n:'TRAQUE',g:'TRQ',d:'MOBILES EN CHASSE : TRACE THERMIQUE DANS LA ROCHE. SUIVIE.',mod:E=>({traque:2+Math.round(E/2)}),
    eff:E=>`ENNEMIS EN CHASSE VUS À TRAVERS LES MURS : ${2+Math.round(E/2)} CASES`},
  surcharge:{f:'tir',n:'SURCHARGE',g:'SUR',d:'CANON : AU-DELÀ DE LA PLAGE NOMINALE.',mod:E=>({tirDeg:3*E,tirCout:2*E}),eff:E=>`DÉGÂTS DU TIR +${3*E} % · COÛT +${2*E} %`},
  silence:{f:'tir',n:'SILENCE.TIR',g:'SIL',d:'TIR : ÉMISSION RÉDUITE À UN SOUFFLE.',mod:E=>({tirBruit:-3*E,tirDeg:-E}),eff:E=>`BRUIT DU TIR −${3*E} % · DÉGÂTS −${E} %`},
  economie:{f:'tir',n:'ÉCONOMIE',g:'ECO',d:'CHARGES : COMPTÉES UNE À UNE.',mod:E=>({tirCout:-2*E,tirDeg:-E}),eff:E=>`COÛT DU TIR −${2*E} % · DÉGÂTS −${E} %`},
  perforant:{f:'tir',n:'PERFORANT',g:'PRF',d:'CIBLE : SOUDURE. TÔLE : IGNORÉE.',mod:E=>({tirCrit:E,tirPre:-Math.round(E/2)}),
    eff:E=>`CRIT DU TIR +${E} % · PRÉCISION −${Math.round(E/2)}`},
  symbiose:{f:'noyau',n:'SYMBIOSE',g:'SYM',d:'COQUE : RÉPARÉE PAR SOURCE EXTERNE. ORIGINE : PROFONDEUR. COÛT : RÉSERVES DE L’UNITÉ.',mod:()=>({symb:1}),
    eff:()=>`RÉCUPÉRATION DE VIE ×${pc(mDNiveaux.REGLES.SYMB_VIE)} · BAISSE DU FUEL ×${pc(mDNiveaux.REGLES.SYMB_FUEL)}`},
  sursis:{f:'noyau',n:'SURSIS',g:'SRS',d:'COPIE DE L’UNITÉ EN ATTENTE SOUS LA SURFACE. USAGE : 1.',mod:()=>({sursis:1}),
    eff:()=>'À 0 DE VIE : SURVIT À 1 PV, UNE FOIS · LE HACK SE DÉTRUIT'},
  heritage:{f:'noyau',n:'HÉRITAGE',g:'HRT',d:'CHARGE DE L’UNITÉ : TRANSMISE À L’UNITÉ SUIVANTE.',mod:()=>({herit:1}),
    eff:()=>'À LA DESTRUCTION : CE HACK ET LE MEILLEUR AUTRE PASSENT À L’UNITÉ SUIVANTE'}};
const TIR_ARMES=['canon','lanceflamme','canonglu','shotgun','laser'];
const TIR_NOM={canon:'Canon',lanceflamme:'Lance-flammes',canonglu:'Canon à glu',shotgun:'Shotgun',laser:'Laser'};
const TIR_SON={canon:'tirCanon',lanceflamme:'tirFlamme',canonglu:'tirGlu',shotgun:'tirShot',laser:'tirLaser'};
return {SLOTS,MODS,ITEMS,ST_BASE,INV_ORD,FAB_PRIX,FAB_FAM_ORD,ITEM_VAL_DEF,ITEM_VAL_LIB,DROPS_DEF,SONAR_VERS,SONAR_RANG,SONAR_PRIX,CONSO,CONSO_POIDS,BUTIN_POIDS,BUTIN_ROBOT,HACK_E,HACK_CHANCES,HACK_PALIERS,HACK_FAM,pc,HACKS,TIR_ARMES,TIR_NOM,TIR_SON};
});
