NP.module('inventaire',function(NP,ET,ACC){
Object.assign(NP.m.inventaire,{invMigre,artHTML,modHTML,invApply,invFix,invSay,invChanged,consoTemps,viseeStart,viseeVers,viseeOk,robotTiles,invTake,invEquip,caseSol,invDrop,invPickup,invDelta,deHTML,reqHTML,invHyp,statVal,statInfo,stipHTML,stipMaj,statsHTML,invHTML,invDraw,sacHTML,sacDraw,sacJeter,sacFix,sacNav,sacFerme,sacKey,invOpen,invKey});
const mBase=NP.m.base,mFaune=NP.m.faune,mObjets=NP.m.objets,mVisionDeplacementForage=NP.m.visionDeplacementForage,mTir=NP.m.tir,mHacks=NP.m.hacks,mGeneration=NP.m.generation,mRendu=NP.m.rendu,mSons=NP.m.sons,mTuiles=NP.m.tuiles,mMachines=NP.m.machines,mTuilesEditables=NP.m.tuilesEditables,mInterface=NP.m.interface,mSouris=NP.m.souris;
/* ---------- Inventaire et équipement (13 novembre 2026) ----------
   G.inv   : objets portés, [{k:'foret',eq:0|1}, …]. Un objet équipé reste dans la liste, affiché d'une autre couleur.
   G.items : objets posés au sol, {case:[k, …]} ; la foreuse qui passe dessus les ramasse.
   Équiper un objet AJOUTE ses modificateurs (mod) aux stats de G.st, le retirer les ENLÈVE : le reste du jeu lit G.st
   sans rien savoir de l'équipement, et les autres sources de bonus s'additionnent sans conflit.
   de : dés de dégâts d'une arme, {n:dés, f:faces, p:bonus} (voir 08-faune) ; mod.degats est un bonus ajouté au jet.
   Champs de mod : degats, pre, crit, def, pas, capteur, power, vieMax,
   req : POW requis par une arme ou une armure (voir 08-faune : armeFact, armureDef).
                   dis (portée de discrétion, en cases), pas et coup (durées d'un pas et d'un coup de la foreuse, en
                   unités de temps, base 100 : un modificateur négatif la rend plus rapide).
   Consommables (conso) : usage unique, empilés (n exemplaires sur une ligne).
   Dessins : art = lignes de caractères ; col = même grille, une couleur par caractère
             (w blanc · 1 accent · 2 bio · 3 monde · e énergie · r rouge · d gris · . couleur du texte). */
/* Emplacements (28 novembre 2026, bloc D du chantier « Survie ») : l'arme de forage, l'arme de tir, l'armure et 5 objets équipables
   (« acc », 3 jusqu'au 28 novembre 2026). Les hacks ont leurs emplacements à part (14g). Une ancienne partie qui en porterait plus
   que la limite garde tout (rien n'est retiré) : on ne peut simplement plus en équiper d'autre avant d'être repassé sous la limite. */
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
    use:st=>{mFaune.fumPose();return 'le nuage se répand';},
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
// Objets donnés au départ, non équipés (phase d'essai : plus tard ils se trouveront au sol ou sur les ennemis).
// Le second terme est le nombre d'exemplaires d'un consommable : ils s'empilent sur une seule ligne (« ×2 »).
// 22 novembre 2026 : plus rien n'est donné au départ, sauf l'outil et la coque. Tout se trouve ou se fabrique (14d-objets).
const INV_TEST=[['foreuse'],['usine'],['canon']];   // le canon : arme de tir de base (28 novembre 2026)
// la foreuse est l'arme de départ, déjà équipée (ses modificateurs sont nuls : ce sont les stats de base) ;
// la Coque d'usine est l'armure de départ, déjà équipée elle aussi : sa DEF +10 est comprise dans le def:10 de départ (07-generation)
const invTest=()=>INV_TEST.map(([k,n])=>n?{k,eq:0,n}:{k,eq:k==='foreuse'||k==='usine'||k==='canon'?1:0});
// partie commencée avant un ajout d'objets : on complète le sac, et il y a toujours une arme en main
// Les armes et armures retirées le 16 novembre 2026 n'ont plus aucune trace dans le code (19 novembre 2026) : ni dessin, ni modificateur.
// les clés sont des objets du sac (21 novembre 2026), plus un compteur
const nbCles=()=>{const o=(ET.G.inv||[]).find(o=>o.k==='cle');return o?(o.n||1):0;};
// tuile d'un objet posé au sol ; la Matière (butin) prend le dessin des éclats moyens, couleur Matière (23 novembre 2026 ; sa tuile propre est retirée)
const itemTile=k=>k==='cle'?ET.TL.cle:ITEMS[k]&&ITEMS[k].hack?(ET.TL.o_hack||ET.TL.objet):k==='matiere'?(ET.TL.mat2||ET.TL.objet):ITEMS[k]&&ITEMS[k].plan?(ET.TL.o_plan||ET.TL.objet):typeof mObjets.identifie==='function'&&!mObjets.identifie(k)?(ET.TL.o_capsule||ET.TL.objet):(ET.TL['o_'+k]||ET.TL.objet);
// ancien compteur de clés -> objet
function invMigre(){if(ET.G.st&&ET.G.st.cles>0){const o=ET.G.inv.find(o=>o.k==='cle');if(o)o.n=(o.n||1)+ET.G.st.cles;
  else ET.G.inv.push({k:'cle',eq:0,n:ET.G.st.cles});}if(ET.G.st)delete ET.G.st.cles;
  for(const [k,n] of INV_TEST)if(!ET.G.inv.some(o=>o.k===k))ET.G.inv.push(n?{k,eq:0,n}:{k,eq:0});
  ET.G.inv=ET.G.inv.filter(o=>ITEMS[o.k]&&!ITEMS[o.k].plan&&!ITEMS[o.k].mat);
  if(!ET.G.inv.some(o=>o.eq&&ITEMS[o.k].slot==='arme'))ET.G.inv.find(o=>o.k==='foreuse').eq=1;
  // la Coque d'usine est portée d'origine : son DEF +10 est déjà compris dans les stats de départ, donc on la marque équipée sans appliquer son effet
  if(!ET.G.inv.some(o=>o.eq&&ITEMS[o.k].slot==='armure'))ET.G.inv.find(o=>o.k==='usine').eq=1;
  // partie d'avant l'arme de tir (28 novembre 2026) : le canon a été ajouté plus haut ; il prend la main s'il n'y a aucune arme de tir
  if(!ET.G.inv.some(o=>o.eq&&ITEMS[o.k].slot==='tir'))ET.G.inv.find(o=>o.k==='canon').eq=1;
  /* Partie d'avant le 26 novembre 2026 : la VIT en base 5 devient une durée de pas en base 100. On ne convertit pas
     le total (il dériverait au premier objet retiré) : on recalcule le modificateur à partir de l'équipement porté,
     ce qui donne exactement ce que la nouvelle règle aurait produit. La clé est effacée, donc cela ne se rejoue pas. */
  if(ET.G.st&&ET.G.st.vitesse!=null){let p=0;
    for(const o of ET.G.inv||[]){const d=ITEMS[o.k];if(o.eq&&d&&d.mod&&d.mod.pas)p+=d.mod.pas;}
    ET.G.st.pas=p;delete ET.G.st.vitesse;}
  if(ET.G.st&&ET.G.st.pas==null)ET.G.st.pas=0;
  ET.G.st.vie=Math.min(ET.G.st.vieMax,ET.G.st.vie);ET.G.st.energie=Math.min(ET.G.st.energieMax,ET.G.st.energie);}
const ACOL={w:'#fff','1':'var(--c1)','2':'var(--c2)','3':'var(--c3)',e:'var(--energy)',r:'var(--life)',d:'var(--dim)'};
const escH=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// dessin ASCII coloré : regroupe les caractères voisins de même couleur
function artHTML(d){return d.art.map((l,y)=>{let h='',x=0;const m=d.col[y]||'';
  while(x<l.length){const c=m[x]||'.';let x2=x;while(x2<l.length&&(m[x2]||'.')===c)x2++;
    const s=escH(l.slice(x,x2));h+=ACOL[c]?`<span style="color:${ACOL[c]}">${s}</span>`:s;x=x2;}
  return h;}).join('\n');}
const signe=v=>(v>0?'+':'−')+Math.abs(v);
// « DEG +4 » ; la durée du coup se lit mieux en clair : « coup rapide (75) », 100 étant le coup ordinaire
const modLib=(k,v)=>k==='coup'?`coup ${v<0?'rapide':'lent'} (${mVisionDeplacementForage.DUR.coup+v})`:`${MODS[k][0]} ${signe(v)}${MODS[k][2]}`;
function modHTML(d){if(d.slot==='tir'&&typeof mTir.tirFicheHTML==='function')return mTir.tirFicheHTML(d);   // arme de tir (14m) : dégâts, énergie, portée
  if(d.base)return 'Arme de référence : pas de modificateur';
  if(d.hack||d.sonar||d.sil)return `<span style="color:var(--c1)">${d.eff}</span>`;   // hack (14g), Sonar (14d) : son effet chiffré
  if(d.conso)return `<span style="color:var(--c1)">${d.eff}</span> · usage unique`;
  return Object.entries(d.mod||{}).map(([k,v])=>`<span style="color:${v*MODS[k][1]>0?'var(--c1)':'var(--life)'}">${modLib(k,v)}</span>`).join(' · ');}
const modTxt=d=>d.slot==='tir'&&typeof mTir.tirFicheTxt==='function'?mTir.tirFicheTxt(d):d.hack||d.sonar||d.sil?d.eff:Object.entries(d.mod||{}).map(([k,v])=>modLib(k,v)).join(', ');
const typeNom=d=>d.conso?'Consommable':d.hack?'Hack '+mHacks.HACK_FAM[d.fam].n.toLowerCase():SLOTS[d.slot].nom;
const accord=d=>(d.f?'e':'')+(d.pl?'s':'');   // « équipée », « utilisés »
// total apporté par l'équipement porté sur une stat (sert à colorer le panneau Statistiques)
function invApply(o,sg){const m=ITEMS[o.k].mod||{},st=ET.G.st,v0=st.vieMax,e0=st.energieMax;for(const k in m)st[k]=(st[k]||0)+sg*m[k];
  // quand un maximum change, la jauge garde sa proportion : s'équiper ne soigne pas et ne blesse pas (et on ne gagne rien à retirer puis remettre)
  if(st.vieMax!==v0&&st.vie>0)st.vie=Math.max(1,Math.round(st.vie*st.vieMax/v0));
    if(st.energieMax!==e0)st.energie=Math.round(st.energie*st.energieMax/e0);
  st.vie=Math.min(st.vieMax,st.vie);st.energie=Math.min(st.energieMax,st.energie);}
const invCount=s=>ET.G.inv.filter(o=>o.eq&&ITEMS[o.k].slot===s).length;
/* Deux endroits depuis le 15 novembre 2026 : la fenêtre Équipement (armes, armures, accessoires) et le sous-menu « Inventaire »
   de la colonne (consommables). Un seul sac derrière, G.inv ; INV_SEL est l'indice RÉEL dans G.inv de l'objet choisi dans la fenêtre. */
/* Places de l'inventaire (22 novembre 2026 ; avant 10) : les exemplaires s'empilent à l'affichage, mais CHACUN prend une place.
   26 novembre 2026, demande de l'utilisateur : **tout ce qui est transporté** prend une place, l'équipement compris — seul ce
   qui est PORTÉ (o.eq) est gratuit. S'équiper libère donc une place, se déséquiper en reprend une (refusé si le sac est plein).
   La grille du FABLAB (4 rangées de 5 carrés) montre ces vingt places, classées par type. */
const SAC_MAX=20;
const sacPlaces=()=>ET.G.inv.reduce((t,o)=>t+(o.eq||(ITEMS[o.k]&&ITEMS[o.k].fixe)?0:(o.n||1)),0);   // le canon (fixe) ne prend jamais de place   // places occupées : un par exemplaire transporté
// ordre de la fenêtre : l'équipement, puis les hacks actifs, puis les hacks transportés (14g)
const INV_ORD={arme:0,tir:1,armure:2,acc:3};
const invRang=o=>ITEMS[o.k].hack?(o.eq?11:12):o.eq?(INV_ORD[ITEMS[o.k].slot]??4):10;   // porté (forage, tir, armure, objets), transporté, hacks
const invEquipables=()=>ET.G.inv.map((o,i)=>i).filter(i=>!ITEMS[ET.G.inv[i].k].conso).sort((a,b)=>invRang(ET.G.inv[a])-invRang(ET.G.inv[b])||a-b);
const invConsos=()=>ET.G.inv.map((o,i)=>i).filter(i=>ITEMS[ET.G.inv[i].k].conso);
function invFix(){const l=invEquipables();if(!l.length){ET.INV_SEL=-1;return;}if(!l.includes(ET.INV_SEL))ET.INV_SEL=l[0];}

ET.INV_SEL=0,ET.INV_H=null,ET.INV_MSG=null;   // INV_MSG : dernier message, répété dans la fenêtre (le journal est caché derrière)
function invSay(m,c){mGeneration.say(m,c);ET.INV_MSG={m,c:c||''};}
function invChanged(){robotTiles();mVisionDeplacementForage.computeFOV();mVisionDeplacementForage.turnStealth();mRendu.render();}
const ARME_FIXE='Il faut toujours une arme en main : équipez-en une autre pour la remplacer.';
const CANON_FIXE='Le canon est l’arme de tir de base : il reste en place tant qu’aucune autre arme de tir ne le remplace.';
// consommables offensifs : ennemis à r cases ou moins, et onde de choc
const invCibles=r=>[...(ET.G.beasts||[]),...(ET.G.animals||[])].filter(o=>Math.max(Math.abs(o.x-ET.G.px),Math.abs(o.y-ET.G.py))<=r);
/* Visée d'un consommable (16 novembre 2026 pour la charge sismique, 22 novembre pour tous).
   La visée montre toujours une seule case (22 novembre 2026), pour qu'une capsule inconnue ne se trahisse pas par sa zone.
   Elle s'ouvre sur la foreuse si la capsule n'est pas identifiée, ou si l'objet connu sert la foreuse ; sinon une case devant
   elle. On la déplace à la souris ou aux touches de direction, dans un rayon de VISEE_R cases ; Entrée ou un clic valide,
   Échap annule (rien n'est consommé). La case est dessinée en rouge avec la tuile « Bord croisé » (10-rendu.js).
   La charge sismique explose comme une mine (zoneBoom, 08-faune.js) : 3 × 3 et 5 cases autour, la foreuse comprise. */
// Tout consommable prend un battement : les ennemis jouent, les effets durables se décomptent, l'énergie remonte (16 novembre 2026)
// act : 'use' ne fait ni bruit ni discrétion ; la charge sismique passe 'dig', aussi bruyant qu'un coup de foreuse sur la roche
function consoTemps(act){ET.G.turn++;ET.lastAct=act||'use';ET.lastRun=false;mVisionDeplacementForage.pass(mVisionDeplacementForage.DUR.attente);mVisionDeplacementForage.computeFOV();if(ET.G.over&&ET.G.over.dead){mRendu.render();mVisionDeplacementForage.dead();
  return true;}return false;}
const VISEE_R=4,VISEE_DM=30;
const DEVANT={u:[0,-1],r:[1,0],d:[0,1],l:[-1,0]};
// 22 novembre 2026 : tout consommable se vise ; une capsule inconnue s'ouvre sur la foreuse, comme celles qui la servent
function viseeStart(i){const o=ET.G.inv[i],c=mObjets.CONSO[o.k]||{},soi=c.soi||!mObjets.identifie(o.k),[dx,dy]=soi?[0,0]:DEVANT[ET.G.face||'u'];
  ET.VISEE={i,x:Math.max(1,Math.min(ET.W-2,ET.G.px+dx)),y:Math.max(1,Math.min(ET.H-2,ET.G.py+dy))};
  invOpen(false);ET.SAC_NAV=false;ET.SAC_H='';
  mGeneration.say(`${ITEMS[o.k].n} : choisissez la cible.`,'warn');mRendu.render();}
/* Portée de visée (28 novembre 2026) : la portée de vue de la foreuse (capteur), pour toutes les capsules, dans le même disque que la vue. */
const viseePortee=()=>Math.max(1,ET.G.st.capteur||VISEE_R);
function viseeVers(x,y){if(!ET.VISEE)return;const r=viseePortee();
  let dx=Math.max(1,Math.min(ET.W-2,x))-ET.G.px,dy=Math.max(1,Math.min(ET.H-2,y))-ET.G.py;
  const d2=dx*dx+dy*dy,max=r*r+r;if(d2>max){const f=Math.sqrt(max/d2);dx=Math.trunc(dx*f);dy=Math.trunc(dy*f);}
  const cx=Math.max(1,Math.min(ET.W-2,ET.G.px+dx)),cy=Math.max(1,Math.min(ET.H-2,ET.G.py+dy));
  if(cx!==ET.VISEE.x||cy!==ET.VISEE.y){ET.VISEE.x=cx;ET.VISEE.y=cy;mRendu.render();}}
const viseeStop=m=>{ET.VISEE=null;if(m)mGeneration.say(m);mRendu.render();};
function viseeOk(){if(!ET.VISEE||ET.G.over)return;const {i,x,y}=ET.VISEE,o=ET.G.inv[i];
  if(!o||!ITEMS[o.k]||!ITEMS[o.k].vise){viseeStop();return;}
  if(o.k!=='charge'){mObjets.consoCible(i,x,y);return;}
  const neufCh=ACC.identifier('charge'),VISEE_DM=mObjets.ITEM_VAL.charge.degats;mObjets.camoCasse();
  ET.VISEE=null;ET.lastAct='dig';
  let n=0,k=0,moi=0;const zone=mFaune.zoneBoom(x,y);
  for(const c of [...(ET.G.beasts||[]),...(ET.G.animals||[])]){if(!mFaune.dansZone(zone,c.x,c.y))continue;
    if(!(ET.G.beasts||[]).includes(c)&&!(ET.G.animals||[]).includes(c))continue;   // déjà emportée par l'explosion d'une mine voisine
    const isB=(ET.G.beasts||[]).includes(c),sp=isB?mTuiles.BEASTS[c.sp]:mTuiles.SPECIES[c.sp];n++;mFaune.ouvrAttaque(c);
    c.hp=(c.hp??mGeneration.pvDe(sp))-VISEE_DM;mRendu.addFx({kind:'num',x:c.x,y:c.y,txt:'-'+VISEE_DM,col:ET.PAL['3'],dur:900});
    if(c.hp<=0){k++;(isB?ET.G.beasts:ET.G.animals).splice((isB?ET.G.beasts:ET.G.animals).indexOf(c),1);mFaune.bleed(c.x,c.y);if(isB){mObjets.butinMort(c);mFaune.minePartie(c);}else if(typeof ACC.jnDetruit==='function')ACC.jnDetruit(c,0);}
    else if(isB){c.hunt=1;mFaune.spot(c);}else{c.aware=1;c.enraged=true;mFaune.spot(c);}}
  // l'onde brise aussi la roche, la montagne et la roche dure (16 novembre 2026) : c'est le seul moyen d'entamer la roche dure
  let roches=0;
  for(const [zx,zy] of zone){
    if(zx<1||zy<1||zx>=ET.W-1||zy>=ET.H-1)continue;const j=mBase.idx(zx,zy),v=ET.G.t[j];
    if(v!==mBase.ROCK&&v!==mBase.MOUNT&&v!==mBase.HARD&&v!==mBase.MACHINE&&v!==mBase.DOOR&&v!==mBase.VITRE&&!mBase.bati(v)&&!mMachines.machCasse(v))continue;
    if(mMachines.machCasse(v)&&ET.G.art)delete ET.G.art[j];
    ET.G.t[j]=mBase.RUBBLE;if(ET.G.dmg)delete ET.G.dmg[j];roches++;
    if(ET.G.ore&&ET.G.ore[j]&&!mGeneration.oreSol(ET.G.ore[j])){const l=mGeneration.oreLv(ET.G.ore[j]),mt=mGeneration.oreMat(ET.G.ore[j]);ET.G.ore[j]=(mt?'m':'')+'sol'+l;
      mGeneration.sayMore(mt?'De la Matière {µ} tombe au sol.':'Des éclats de métal tombent au sol.','good');}}
  for(const q of [...(ET.G.balises||[])])if(mFaune.dansZone(zone,q.x,q.y))mObjets.baliseCoup(q,VISEE_DM);   // une balise posée dans la zone encaisse aussi
  // comme la mine, la charge blesse la foreuse si elle est dans la zone (22 novembre 2026)
  if(mFaune.dansZone(zone,ET.G.px,ET.G.py)){moi=VISEE_DM;ET.G.st.vie=Math.max(0,ET.G.st.vie-moi);
    mRendu.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'-'+moi,col:ET.PAL['4'],dur:1000});mFaune.mortForeuse();}
  mFaune.engage();invTake(i);sacFix();ET.SAC_H='';
  mRendu.addFx({kind:'boom',x,y,cases:zone,dur:420});mRendu.addFx({kind:'shake',amp:moi?10:8,dur:300});mSons.SFX.explode();
  mGeneration.say(`${neufCh?`Capsule ${mObjets.savoir().codes.charge} : c’était une charge sismique. `:''}${moi?`${ET.NOM_FOREUSE} est prise dans l’explosion : −${moi} vie. `:''}Charge sismique : ${n?`${n} ennemi${n>1?'s':''} touché${n>1?'s':''}${k?`, ${k} abattu${k>1?'s':''}`:''}`:'personne dans la zone'}${roches?`, ${roches} case${roches>1?'s':''} de roche pulvérisée${roches>1?'s':''}`:''}.`,moi||!(n||roches)?'warn':'good');
  if(consoTemps('dig'))return;
  mRendu.render();}
/* Visuel de la foreuse selon l'équipement : l'arme dessine la moitié avant (lignes 0 à 7, pointe en haut), l'armure la moitié arrière
   (lignes 8 à 15). Sans arme spéciale (la foreuse) ni armure, c'est la tuile « Foreuse » du Tile editor, retouches comprises. */
function robotTiles(){if(!ET.TL.robot_u||!ET.G||!ET.G.inv)return;const porte=s=>{const o=ET.G.inv.find(o=>o.eq&&ITEMS[o.k].slot===s);
  return o?o.k:null;};
  const f=mTuilesEditables.TF('robot_u');   // une seule arme et une seule armure : la foreuse garde toujours son dessin d'origine
  ET.TL.robot_u=mTuilesEditables.tileCanvas(f);ET.TL.robot_r=mTuilesEditables.tileCanvas((x,y)=>f(y,15-x));ET.TL.robot_d=mTuilesEditables.tileCanvas((x,y)=>f(15-x,15-y));
    ET.TL.robot_l=mTuilesEditables.tileCanvas((x,y)=>f(15-y,x));
  try{ET.ICON.robot_r=ET.TL.robot_r.toDataURL();}catch(e){}}
// retire un exemplaire de la ligne i (toute la ligne s'il n'en reste plus)
function invTake(i){const o=ET.G.inv[i];if((o.n||1)>1)o.n--;else{ET.G.inv.splice(i,1);if(ET.INV_SEL>i)ET.INV_SEL--;invFix();}}
// Entrée ou bouton principal : utiliser un consommable, équiper ou retirer un équipement
function invEquip(i){const o=ET.G.inv[i];if(!o||ET.G.over)return;const d=ITEMS[o.k],e=accord(d);
  if(d.vise){viseeStart(i);return;}   // objet qui se vise : on ouvre la visée au lieu de l'utiliser tout de suite
  if(d.conso){
    if(d.plein(ET.G.st)){invSay(d.non,'warn');mSons.SFX.blocked();mRendu.render();return;}
    // un objet peut avoir son propre bruit et son propre effet
    const r=d.use(ET.G.st);invTake(i);invSay(`${d.n} utilisé${e} : ${r}.`,'good');(d.son&&mSons.SFX[d.son]?mSons.SFX[d.son]:mSons.SFX.spot)();
    if(d.fx)mRendu.addFx({kind:d.fx,x:ET.G.px,y:ET.G.py,dur:1000,gr:mRendu.fxGrains(12)});
    consoTemps();invChanged();return;}   // un consommable coûte un battement (16 novembre 2026)
  if(d.hack&&!o.eq){const r=mHacks.hackRefus(o);if(r){invSay(r,'warn');mSons.SFX.blocked();mRendu.render();return;}}   // emplacements de hack, un seul Noyau (14g)
  if(o.eq){if(d.slot==='arme'){invSay(ARME_FIXE,'warn');mSons.SFX.blocked();mRendu.render();return;}
    if(d.fixe){invSay(CANON_FIXE,'warn');mSons.SFX.blocked();mRendu.render();return;}
    // retiré, l'objet est transporté : il prend une place (26 novembre 2026)
    if(sacPlaces()>=SAC_MAX){invSay(`Inventaire plein (${SAC_MAX}/${SAC_MAX}) : ${d.n} retiré${e} n’aurait plus sa place. Jetez quelque chose d’abord.`,'warn');
      mSons.SFX.blocked();mRendu.render();return;}
    invApply(o,-1);o.eq=0;
    // une arme de tir retirée : le canon de base reprend sa place (28 novembre 2026)
    if(d.slot==='tir'){const c=ET.G.inv.find(p=>ITEMS[p.k].fixe&&ITEMS[p.k].slot==='tir');if(c){c.eq=1;invSay(`${d.n} retiré${e} : le canon reprend sa place.`);mSons.SFX.door();invChanged();return;}}
    invSay(`${d.n} retiré${e}.`);mSons.SFX.door();invChanged();return;}
  const sl=SLOTS[d.slot];let rem='';
  if(invCount(d.slot)>=sl.n){
    if(sl.n>1){invSay(`Les ${sl.n} emplacements d’accessoire sont pris : retirez-en un d’abord.`,'warn');mSons.SFX.blocked();mRendu.render();return;}
    const old=ET.G.inv.find(p=>p.eq&&ITEMS[p.k].slot===d.slot);invApply(old,-1);old.eq=0;rem=` à la place de : ${ITEMS[old.k].n}`;}
  o.eq=1;invApply(o,1);invSay(`${d.n} équipé${e}${rem} (${modTxt(d)}).`,'good');mSons.SFX.done();invChanged();}
/* Où tombe un objet jeté (21 novembre 2026) : jamais sous la foreuse, mais sur la première case libre la plus proche — d'abord les huit
   cases adjacentes (les orthogonales avant les diagonales), puis de plus en plus loin, en suivant les cases praticables. Libre : ni obstacle,
   ni eau profonde, ni porte, ni créature, ni autre objet ou clé. Faute de place dans les environs, l'objet tombe quand même sous la foreuse. */
/* Une case au sol pour un objet qui tombe (22 novembre 2026) : jamais sur un autre objet. On part de (x0, y0) — elle-même si
   soi et si elle est libre —, puis les cases voisines de proche en proche, sans traverser les obstacles. Libre : praticable,
   ni eau profonde, ni porte, ni pont du vaisseau, sans créature (sauf en partant d'elle : un robot abattu), sans objet ni clé, **jamais sous la foreuse**. */
function caseSol(x0,y0,soi){const sansObjet=i=>!(ET.G.items&&ET.G.items[i]&&ET.G.items[i].length)&&!(ET.G.cles&&ET.G.cles[i]);
  const lib=(x,y)=>{const t=ET.G.t[mBase.idx(x,y)],i=mBase.idx(x,y);
    return !mGeneration.blocks(t)&&t!==mBase.DEEP&&t!==mBase.DOOR&&t!==mBase.DECK&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)&&!(x===ET.G.px&&y===ET.G.py)&&sansObjet(i);};
  const i0=mBase.idx(x0,y0);
  // jamais sous la foreuse (24 novembre 2026) : un objet qui tomberait là roule sur la case libre la plus proche
  if(soi&&!mGeneration.blocks(ET.G.t[i0])&&ET.G.t[i0]!==mBase.DEEP&&!(x0===ET.G.px&&y0===ET.G.py)&&sansObjet(i0))return i0;
  const ORD=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]],vu=new Set([i0]),q=[[x0,y0]];
  for(let k=0;k<q.length&&k<600;k++){const [x,y]=q[k];
    for(const [dx,dy] of ORD){const a=x+dx,b=y+dy;if(a<1||b<1||a>=ET.W-1||b>=ET.H-1)continue;const j=mBase.idx(a,b);if(vu.has(j))continue;vu.add(j);
      if(mGeneration.blocks(ET.G.t[j]))continue;if(lib(a,b))return j;q.push([a,b]);}}
  return i0;}
// objet jeté par la foreuse : jamais sous elle
const caseJet=()=>caseSol(ET.G.px,ET.G.py,false);
function invDrop(i){const o=ET.G.inv[i];if(!o||ET.G.over)return;const d=ITEMS[o.k];
  if(o.eq&&d.slot==='arme'){invSay(ARME_FIXE,'warn');mSons.SFX.blocked();mRendu.render();return;}
  if(d.fixe){invSay('Le canon fait partie de l’unité : il ne se jette pas.','warn');mSons.SFX.blocked();mRendu.render();return;}
  if(o.eq){invApply(o,-1);o.eq=0;
    if(d.slot==='tir'){const c=ET.G.inv.find(p=>ITEMS[p.k].fixe&&ITEMS[p.k].slot==='tir');if(c)c.eq=1;}}
  invTake(i);
  const c=caseJet();ET.G.items=ET.G.items||{};(ET.G.items[c]=ET.G.items[c]||[]).push(o.k);
  invSay(`${d.n} jeté${accord(d)} au sol.`);mSons.SFX.thud();invChanged();}
// ramasse tout ce qui est posé sous la foreuse ; more : à la suite d'un déplacement (complète le message du pas)
// appât d'une salle piégée ; Matière et plans ne vont pas au sac
function invPickup(more){const c=mBase.idx(ET.G.px,ET.G.py);if(ET.G.items&&ET.G.items[c]&&ET.G.items[c].length){mMachines.choixTest(c);mMachines.piegeTest(c);mObjets.butinPrend(c,more);}
  const l=ET.G.items&&ET.G.items[c];if(!l||!l.length)return false;
  const pris=[],laisses=[];
  for(const k of l){if(sacPlaces()>=SAC_MAX){laisses.push(k);continue;}   // inventaire plein : l'objet reste au sol, équipement compris
    const pile=ITEMS[k].conso&&ET.G.inv.find(o=>o.k===k);
    if(pile){pile.n=(pile.n||1)+1;pris.push(k);continue;}
    ET.G.inv.push(ITEMS[k].conso?{k,eq:0,n:1}:{k,eq:0});pris.push(k);}
  if(laisses.length)ET.G.items[c]=laisses;else delete ET.G.items[c];
  const dire=more?mGeneration.sayMore:invSay;
  if(pris.length)dire(`${pris.length>1?'Objets ramassés':'Objet ramassé'} : ${pris.map(k=>ITEMS[k].n).join(', ')}.`,'good');
  if(laisses.length)dire(`Inventaire plein (${SAC_MAX}/${SAC_MAX}) : ${laisses.map(k=>ITEMS[k].n).join(', ')} reste${laisses.length>1?'nt':''} au sol.`,'warn');
  if(pris.length)mSons.SFX.spot();else mSons.SFX.blocked();
  return true;}

// Stats dans la fenêtre : valeur actuelle, puis « → nouvelle valeur » en couleur si Entrée sur l'objet choisi la changeait
const INV_STATS=[['vieMax','VIE'],['energieMax','ÉNER'],['pas','PAS'],['capteur','EYE'],['degats','DEG'],['pre','PRE'],['def','DEF'],['crit','CRIT'],['power','POW'],['dis','DIS'],['coup','COUP'],['detec','DET']];
function invDelta(o){const d=ITEMS[o.k],m={};if(d.conso)return m;const add=(mm,sg)=>{for(const k in mm||{})m[k]=(m[k]||0)+sg*mm[k];};
  if(o.eq){if(d.slot!=='arme')add(d.mod,-1);return m;}
  if(d.hack){if(!mHacks.hackRefus(o))add(d.mod,1);return m;}
  const sl=SLOTS[d.slot];if(invCount(d.slot)>=sl.n){if(sl.n>1)return m;add(ITEMS[ET.G.inv.find(p=>p.eq&&ITEMS[p.k].slot===d.slot).k].mod,-1);}
  add(d.mod,1);return m;}
// Dés de dégâts d'une arme, et la fourchette qu'ils donnent une fois le POW requis pris en compte
// 22 novembre 2026 : le calcul est écrit en entier — les dés, ce qu'ils donnent seuls, le multiplicateur de POW, le résultat.
function deHTML(d){if(d.slot!=='arme'||!d.de)return '';
  const [a,b]=mFaune.robotDegs(ET.G.st,d),k=mFaune.degFact(ET.G.st,d),bn=ET.G.st.degats||0,m0=d.de.n+d.de.p+bn,m1=d.de.n*d.de.f+d.de.p+bn,
  f=(x,y)=>x===y?x:x+' à '+y;
  return `<p class="imods"><span>Dégâts : ${mFaune.deTxt(d.de)}${bn?` ${bn>0?'+':''}${bn} (DEG)`:''} = ${f(m0,m1)}${Math.abs(k-1)>.001?`, ${fois(k)} (POW) = <b>${f(a,b)}</b>`:''}</span></p>`;}
// POW requis par une arme ou une armure, et ce que l'écart coûte ou rapporte avec le POW actuel
const fois=x=>'× '+x.toFixed(2).replace('.',',');
function reqHTML(d){if(!d.req)return '';const e=ET.G.st.power-d.req,arme=d.slot==='arme';
  const pt=Math.abs(e)>1?'s':'',
    eff=e===0?'':arme?(e>0?` : ${e} point${pt} en trop → dégâts ${fois(mFaune.degFact(ET.G.st,d))}, précision ${fois(mFaune.armeFact(ET.G.st,d))}`:` : ${-e} point${pt} manquant${pt} → dégâts et précision ${fois(mFaune.armeFact(ET.G.st,d))}`):` : défense ${signe(mFaune.armureDef(ET.G.st,d))}`;
  return `<p class="imods"><span style="color:${e<0?'var(--life)':e>0?'var(--c1)':'var(--dim)'}">POW requis ${d.req} (vous : ${ET.G.st.power})${eff}</span></p>`;}
// ce que donnerait Entrée sur l'objet choisi : stats, arme et armure
function invHyp(o){const st=Object.assign({},ET.G.st),m=o?invDelta(o):{};for(const k in m)st[k]=(st[k]||0)+m[k];
  let arme=mFaune.eqDe('arme')||null,armure=mFaune.eqDe('armure')||null;
  if(o){const d=ITEMS[o.k];if(!d.conso){if(d.slot==='arme'&&!o.eq)arme=d;if(d.slot==='armure')armure=o.eq?null:d;}}
  return {st,arme,armure,m};}
// PRE, DEG, DEF et DIS sont donnés tels qu'ils comptent ici et maintenant (POW requis et terrain compris)
function statVal(k,st,arme,armure,dDis){
  if(k==='dis')return [(ET.G.stealth||ET.STEALTH_BASE+(ET.G.st.dis||0))+dDis];
  if(k==='def')return [mFaune.robotDefNu(st,armure)+mFaune.terrMod(ET.G.px,ET.G.py)];
  if(k==='pre')return [mFaune.robotPre(st,arme)];
  if(k==='degats'){const [a,b]=mFaune.robotDegs(st,arme);return [(a+b)/2,a===b?''+a:a+'-'+b];}
  if(k==='pas')return [mVisionDeplacementForage.DUR.pas+(st.pas||0)];
  if(k==='coup')return [mVisionDeplacementForage.DUR.coup+(st.coup||0)];
  if(k==='crit')return [st.crit??5];
  return [st[k]];}
/* Infobulle d'une statistique de la colonne (25 novembre 2026) : sa définition, puis ce qui fait sa valeur en ce moment — la base,
   chaque pièce d'équipement portée, les bonus permanents (modules), puis ce qui tient à la situation (POW requis, terrain, action). */
// valeurs de la foreuse nue ; la défense de départ (10) vient de la Coque d'usine, portée dès le début
const ST_BASE={vieMax:100,energieMax:100,pas:0,capteur:10,degats:0,pre:100,def:0,crit:5,power:10,dis:0,coup:0,detec:3};
const ST_DEF={vieMax:['Vie maximale','Ce que '+ET.NOM_FOREUSE+' peut encaisser avant d’être détruite. La vie remonte seule tant qu’il reste du fuel : +1 tous les 20 battements en marche, tous les 4 au repos. Chaque Module de puissance ajoute 10.'],
  energieMax:['Énergie maximale','La réserve dépensée par la course (5 par pas) et le forage (5 par coup) ; elle se recharge sans cesse, deux fois plus vite au repos.'],
  pas:['Durée du pas','Le temps que prend un déplacement : 100 vaut un battement, comme pour les robots. Plus c’est bas, plus '+ET.NOM_FOREUSE+' marche vite.'],
  capteur:['Capteur','La portée de vue, en cases.'],
  degats:['Dégâts','Ce qu’un coup retire à un robot : le dé de l’arme plus les bonus.'],
  pre:['Précision','La chance de toucher, avant la défense de la cible (toujours entre 5 et 95 %).'],
  def:['Défense','Chaque point réduit la chance d’être touché d’environ 1,3 %.'],
  crit:['Critique','La chance qu’un coup soit critique : dégâts × 3. Un coup par surprise l’est toujours.'],
  power:['Puissance','Comparée au POW requis par l’arme et par l’armure : chaque point en trop les renforce, chaque point manquant les affaiblit beaucoup.'],
  dis:['Discrétion','La distance, en cases, à laquelle un robot peut remarquer '+ET.NOM_FOREUSE+'. Plus c’est bas, mieux c’est.'],
  coup:['Durée du coup','Le temps que prend une attaque : 100 vaut un battement. Plus c’est bas, plus '+ET.NOM_FOREUSE+' frappe vite.'],
  detec:['Détection','Le rayon, en cases, dans lequel '+ET.NOM_FOREUSE+' peut repérer une porte dérobée. Elle cherche à chaque battement : 15 % de chance par porte, 35 % si elle attend sur place ou se repose.']};
function statInfo(k){const st=ET.G.st,A=mFaune.eqDe('arme')||null,B=mFaune.eqDe('armure')||null,L=[],u=k==='crit'?' %':'',pt=n=>Math.abs(n)>1?'s':'';
  const base=k==='dis'?ET.STEALTH_BASE:k==='coup'?mVisionDeplacementForage.DUR.coup:k==='pas'?mVisionDeplacementForage.DUR.pas:ST_BASE[k];L.push([k==='dis'?'Base (réglage du jeu)':'Base',base+u]);
  let eq=0;for(const o of ET.G.inv||[]){const d=ITEMS[o.k];if(!o.eq||!d||!d.mod||!d.mod[k])continue;eq+=d.mod[k];L.push([d.n,signe(d.mod[k])+u]);}
  const autre=Math.round(((st[k]??ST_BASE[k])-ST_BASE[k]-eq)*100)/100;if(autre)L.push(['Bonus permanents',signe(autre)+u]);
  if(k==='degats'){const de=mFaune.armeDe(A),f=mFaune.degFact(st,A),e=mFaune.powEcart(A,st);L[0]=['Dé de l’arme ('+(A?A.n:'Foreuse')+')',mFaune.deTxt(de)];
    if(e)L.push([`POW : ${Math.abs(e)} point${pt(e)} ${e>0?'en trop':'manquant'+pt(e)}`,fois(f)]);}
  if(k==='pre'){const e=mFaune.powEcart(A,st);if(e)L.push([`POW : ${Math.abs(e)} point${pt(e)} ${e>0?'en trop':'manquant'+pt(e)} pour l’arme`,fois(mFaune.armeFact(st,A))]);}
  if(k==='def'){const e=mFaune.powEcart(B,st),t=mFaune.terrMod(ET.G.px,ET.G.py);if(e)L.push([`POW : ${Math.abs(e)} point${pt(e)} ${e>0?'en trop':'manquant'+pt(e)} pour l’armure`,signe(mFaune.armureDef(st,B))]);
    if(t)L.push([t<0?'Dans l’eau':'Dans les herbes hautes',signe(t)]);}
  if(k==='crit'&&mObjets.critBonus())L.push(['Surcharge en cours',signe(mObjets.critBonus())+u]);
  // hacks dont l'effet n'est pas un point de stat (14g) : dégâts en %, bruit du forage, détection
  for(const o of ET.G.inv||[]){const d=ITEMS[o.k];if(!o.eq||!d||!d.hack)continue;const md=d.mod;
    if(k==='degats'&&md.degPct)L.push([d.n,signe(md.degPct)+' %']);
    if(k==='dis'&&md.bruitDig)L.push([d.n+' (forage)',signe(md.bruitDig)+' %']);
    if(k==='dis'&&md.detect)L.push([d.n+' (chance d’être remarqué)',signe(md.detect).replace('.',',')+' %']);}
  if(k==='power'){if(A&&A.req)L.push([`Requis par l’arme (${A.n})`,A.req]);if(B&&B.req)L.push([`Requis par l’armure (${B.n})`,B.req]);}
  if(k==='pas'){const v=ET.G.t[mBase.idx(ET.G.px,ET.G.py)];if(ET.G.sprint)L.push(['En courant',fois(mVisionDeplacementForage.SPRINT_MULT)]);if(mVisionDeplacementForage.SLOW[v])L.push([v===mBase.DEEP?'En eau profonde : pas plus lents':'Dans l’eau : pas plus lents',fois(mVisionDeplacementForage.SLOW[v])]);
    if(ET.G.eff&&ET.G.eff.glu>0)L.push(['Engluée : pas plus lents',fois(2)]);}
  if(k==='dis'){let w=0;for(const [dx,dy] of mBase.DIRS){const x=ET.G.px+dx,y=ET.G.py+dy;if(x<0||y<0||x>=ET.W||y>=ET.H)continue;const v=ET.G.t[mBase.idx(x,y)];if(v===mBase.ROCK||v===mBase.MOUNT||mBase.bati(v))w++;}
    if(ET.lastAct==='dig')L.push(['Vient de forer',fois(typeof mHacks.digMult==='function'?mHacks.digMult():mVisionDeplacementForage.DIG_MULT)]);if(ET.lastAct==='tir'&&typeof mTir.tirMult==='function')L.push(['Vient de tirer',fois(mTir.tirMult())]);if(ET.lastAct==='wait')L.push(['À l’arrêt',fois(.5)]);
    if(ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.FLAT)L.push(['Dans les herbes basses',fois(.5)]);
    if(w)L.push([`Contre ${w} paroi${w>1?'s':''}`,signe(-Math.min(Math.ceil(w/2),mVisionDeplacementForage.WALL_MAX))]);if(ET.lastRun)L.push(['En courant',signe(mVisionDeplacementForage.SPRINT_NOISE)]);}
  const c=statVal(k,st,A,B,0);return {t:ST_DEF[k][0],d:ST_DEF[k][1],l:L,tot:(c[1]??c[0])+u};}
function stipHTML(k){const I=statInfo(k);return `<h4>${I.t}</h4><p>${I.d}</p><ul>${I.l.map(([a,b])=>`<li><span>${a}</span><span>${b}</span></li>`).join('')}`
  +`<li class="tot"><span>En ce moment</span><span>${I.tot}</span></li></ul>`;}
// l'infobulle suit l'encadré survolé ou atteint au clavier ; elle se remet à jour à chaque battement tant qu'elle est ouverte
ET.STIP=null;
function stipMaj(){const b=mBase.$('stip');if(!b)return;if(!ET.STIP||!ET.G){b.hidden=true;return;}const el=mBase.$('hstats').querySelector(`[data-k="${ET.STIP}"]`);if(!el){b.hidden=true;return;}
  b.innerHTML=stipHTML(ET.STIP);b.hidden=false;const r=el.getBoundingClientRect(),w=b.offsetWidth,h=b.offsetHeight;
  b.style.left=Math.round(Math.max(4,Math.min(innerWidth-w-4,r.right-w)))+'px';
  b.style.top=Math.round(r.bottom+4+h>innerHeight-4?Math.max(4,r.top-h-4):r.bottom+4)+'px';}
if(mBase.$('hstats')){const hs=mBase.$('hstats'),de=e=>{const s=e.target.closest&&e.target.closest('[data-k]');return s&&hs.contains(s)?s.dataset.k:null;};
  hs.addEventListener('mouseover',e=>{ET.STIP=de(e);stipMaj();});hs.addEventListener('mouseleave',()=>{ET.STIP=null;stipMaj();});
  hs.addEventListener('focusin',e=>{ET.STIP=de(e);stipMaj();});hs.addEventListener('focusout',()=>{ET.STIP=null;stipMaj();});}
function statsHTML(o){const H=invHyp(o),A=mFaune.eqDe('arme')||null,B=mFaune.eqDe('armure')||null;
  const L=INV_STATS.map(([k,l])=>{const c=statVal(k,ET.G.st,A,B,0),n=statVal(k,H.st,H.arme,H.armure,H.m.dis||0),u=k==='crit'?' %':'';
    return {k,l,u,c,n,ct:c[1]??c[0],nt:n[1]??n[0]};});
  const chg=L.some(e=>e.ct!==e.nt);
  return `<div class="isth">Statistiques${chg?` · <span>→ ${o.eq?'si vous le retirez':'si vous l’équipez'}</span>`:''}</div><div class="istats">${L.map(e=>
    `<span><i>${e.l}</i> ${e.ct}${e.u}${e.ct!==e.nt?` <b style="color:${(e.n[0]-e.c[0])*MODS[e.k][1]>0?'var(--c1)':'var(--life)'}">→ ${e.nt}${e.u}</b>`:''}</span>`).join('')}</div>`;}
/* Fenêtre plein écran (comme le Tile editor) : la liste à gauche, la fiche de l'objet choisi à droite. */
function invHTML(){const inv=ET.G.inv||[],liste=invEquipables();invFix();
  const cnt=s=>`${SLOTS[s].nom} <b>${invCount(s)}/${SLOTS[s].n}</b>`;
  let h=`<div class="iwrap"><div class="ileft">`;
  const ligne=i=>{const o=inv[i],d=ITEMS[o.k],c=d.hack?` style="--hk:${mHacks.HACK_FAM[d.fam].v}"`:'';
    return `<button class="it${o.eq?' eq':''}${d.hack?' hk':''}${i===ET.INV_SEL?' sel':''}" data-i="${i}" role="option" aria-selected="${i===ET.INV_SEL}"${c}><i>${SLOTS[d.slot].g}</i><span>${d.n}</span><em>${typeNom(d)}</em><em class="st">${o.eq?(d.hack?'actif':'équipé'):d.fixe?'réserve':''}</em></button>`;};
  /* 28 novembre 2026 (bloc D) : un cadre par emplacement, comme les hacks — FOREUSE, TIR, ARMURE, puis les 5 objets équipables ;
     sous eux, l'équipement transporté. */
  {const porte=s=>liste.filter(i=>!ITEMS[inv[i].k].hack&&inv[i].eq&&ITEMS[inv[i].k].slot===s),vide='<div class="hkvide">EMPLACEMENT LIBRE</div>';
    const cadre=(t,s,n)=>{const l=porte(s);let c=`<div class="ihk ieq"><div class="ihkh">${t}${n>1?` <b>${l.length}/${n}</b>`:''}</div><div class="ilist ihks" role="listbox" aria-label="${t}">`;
      for(let k=0;k<Math.max(n,l.length);k++)c+=k<l.length?ligne(l[k]):vide;return c+'</div></div>';};
    h+=cadre('FOREUSE','arme',1)+cadre('TIR','tir',1)+cadre('ARMURE','armure',1)+cadre('OBJETS','acc',SLOTS.acc.n);
    const tr=liste.filter(i=>!ITEMS[inv[i].k].hack&&!inv[i].eq);
    h+=`<div class="ihk ieq"><div class="ihkh">TRANSPORTÉ</div>${tr.length?`<div class="ilist" role="listbox" aria-label="Équipement transporté">${tr.map(ligne).join('')}</div>`:'<p class="inone">Aucun équipement transporté.</p>'}</div>`;}
  // Section HACKS (28 novembre 2026, 14g) : un cadre par emplacement, le hack actif dedans ; puis les hacks transportés
  {const act=liste.filter(i=>ITEMS[inv[i].k].hack&&inv[i].eq),res=liste.filter(i=>ITEMS[inv[i].k].hack&&!inv[i].eq),N=SLOTS.hack.n;
    h+=`<div class="ihk"><div class="ihkh">HACKS <b>${act.length}/${N}</b></div><div class="ilist ihks" role="listbox" aria-label="Hacks">`;
    for(let s=0;s<N;s++)h+=s<act.length?ligne(act[s]):'<div class="hkvide">EMPLACEMENT LIBRE</div>';
    h+=res.map(ligne).join('')+'</div></div>';}
  const sol=ET.G.items&&ET.G.items[mBase.idx(ET.G.px,ET.G.py)];
  if(sol&&sol.length)h+=`<div class="isol"><span>Au sol ici : ${sol.map(k=>ITEMS[k].n).join(', ')}</span><button class="pace" data-a="pick">Ramasser</button></div>`;
  h+='</div>';
  const o=ET.INV_SEL>=0?inv[ET.INV_SEL]:null;h+='<div class="iright">';
  if(o){const d=ITEMS[o.k];
    h+=`<div class="idet"><pre class="iart" aria-hidden="true">${artHTML(d)}</pre>
      <div class="inm"><b>${d.n}${(o.n||1)>1?' ×'+o.n:''}</b><span>${typeNom(d)}${o.eq?' · équipé':''}</span></div>
      <p>${d.d}</p><p class="imods">${modHTML(d)}</p>${deHTML(d)}${reqHTML(d)}
      <div class="ibtns"><button class="pace on" data-a="eq">${o.eq?'Retirer':'Équiper'}</button><button class="pace" data-a="drop">Jeter</button></div></div>`;}
  else h+='<div class="idet"><p>Aucun équipement à afficher. Les consommables sont dans le sous-menu Inventaire de la colonne.</p></div>';
  h+=statsHTML(o)+'</div>';
  h+=`</div><p class="imsg ${ET.INV_MSG?ET.INV_MSG.c:''}" role="status">${ET.INV_MSG?ET.INV_MSG.m:'&nbsp;'}</p>`;
  return h;}
// redessine seulement si quelque chose a changé : le rendu tourne en continu, et reconstruire les boutons ferait rater des clics
function invDraw(){const el=mBase.$('inv');if(!el||!ET.G||!ET.G.inv)return;const h=invHTML();if(h===ET.INV_H)return;el.innerHTML=h;ET.INV_H=h;
  const s=el.querySelector('.it.sel');if(s)s.scrollIntoView({block:'nearest'});}
/* Sous-menu « Inventaire » de la colonne (sous Statistiques) : les consommables, une ligne chacun, avec leur nombre et « Utiliser ».
   Redessiné à chaque render par side() ; comme la fenêtre, seulement si quelque chose a changé, sinon un clic se perdrait. */
ET.SAC_H='',ET.SAC_SEL=-1,ET.SAC_NAV=false;
const esc=t=>t.replace(/"/g,'&quot;');
function sacHTML(){const l=invConsos();
  if(!l.length)return '<p class="inone">Aucun consommable.</p>';
  return l.map(i=>{const o=ET.G.inv[i],d=ITEMS[o.k];
    return `<div class="cr${ET.SAC_NAV&&i===ET.SAC_SEL?' sel':''}"><span title="${esc(d.d)}">${d.n}</span><em>×${o.n||1}</em>` +
      `<button class="pace" data-u="${i}" title="${esc(d.n+' : '+d.d)}">USE</button>` +
      `<button class="pace del" data-x="${i}" title="Jeter un exemplaire au sol${(o.n||1)>1?' (il en restera '+((o.n||1)-1)+')':''}">[X]</button></div>`;}).join('');}
function sacDraw(){const el=mBase.$('sac');if(!el||!ET.G||!ET.G.inv)return;
  const l=invConsos(),h=sacHTML();if(h!==ET.SAC_H){el.innerHTML=h;ET.SAC_H=h;}
  const n=mBase.$('sacN');if(n){const p=sacPlaces(),txt=`[${p}/${SAC_MAX}]`;if(n.textContent!==txt)n.textContent=txt;
    n.classList.toggle('full',p>=SAC_MAX);}}
// [X] : un exemplaire du consommable tombe au sol, sur une case libre voisine (caseJet) (21 novembre 2026 ; avant, [X] détruisait toute la pile)
function sacJeter(i){const o=ET.G.inv[i];if(!o||ET.G.over||!ITEMS[o.k].conso)return;const d=ITEMS[o.k],n=o.n||1;
  invTake(i);const c=caseJet();ET.G.items=ET.G.items||{};(ET.G.items[c]=ET.G.items[c]||[]).push(o.k);
  mGeneration.say(`${d.n} jeté${accord(d)} au sol${n>1?` (il en reste ${n-1})`:''} : inventaire ${sacPlaces()}/${SAC_MAX}.`);mSons.SFX.thud();
  sacFix();ET.SAC_H='';invChanged();}
/* Navigation au clavier (touche I) : ouvre le sous-menu s'il est replié et choisit le **premier consommable**, prêt à
   l'emploi. Ensuite ↑ ↓ pour parcourir, Entrée pour utiliser, X, Suppr ou J pour jeter un exemplaire au sol.
   **I referme le sous-menu** ; **Échap** sort de la navigation en le laissant ouvert. */
function sacFix(){const l=invConsos();if(!l.length){ET.SAC_SEL=-1;ET.SAC_NAV=false;return;}if(!l.includes(ET.SAC_SEL))ET.SAC_SEL=l[0];}
function sacNav(on){const f=mBase.$('fd-sac'),l=invConsos();
  if(on){if(!l.length){mGeneration.say('Aucun consommable dans l’inventaire.');mRendu.render();return;}
    if(!f.open)f.open=true;ET.SAC_NAV=true;ET.SAC_SEL=l[0];}                                     // I : le premier de la liste
  else ET.SAC_NAV=false;
  ET.SAC_H='';sacDraw();mRendu.render();}
// I une seconde fois : on sort de la navigation et on replie le sous-menu
function sacFerme(){ET.SAC_NAV=false;mBase.$('fd-sac').open=false;ET.SAC_H='';sacDraw();mRendu.render();}
function sacKey(ev){const k=ev.key.toLowerCase(),l=invConsos(),d=mInterface.KEYS[k];
  if(!l.length){ET.SAC_NAV=false;return false;}
  if(k==='i'){ev.preventDefault();sacFerme();return true;}
  if(k==='escape'){ev.preventDefault();sacNav(false);return true;}
  if(d&&d[0]===0){ev.preventDefault();const p=l.indexOf(ET.SAC_SEL);ET.SAC_SEL=l[((p<0?0:p)+d[1]+l.length)%l.length];ET.SAC_H='';
    sacDraw();return true;}
  if(k==='enter'||k===' '){ev.preventDefault();invEquip(ET.SAC_SEL);sacFix();ET.SAC_H='';mRendu.render();return true;}
  if(k==='x'||k==='j'||k==='delete'||k==='backspace'){ev.preventDefault();sacJeter(ET.SAC_SEL);return true;}
  if(['shift','control','alt','meta'].includes(k))return false;
  ET.SAC_NAV=false;ET.SAC_H='';sacDraw();return false;}   // toute autre touche sort de la navigation et repart au jeu
mBase.$('fd-sac').addEventListener('toggle',()=>{if(!mBase.$('fd-sac').open&&ET.SAC_NAV){ET.SAC_NAV=false;ET.SAC_H='';sacDraw();mRendu.render();}});
mBase.$('sac').addEventListener('click',ev=>{
  const x=ev.target.closest('[data-x]');if(x){x.blur();sacJeter(+x.dataset.x);return;}
  const b=ev.target.closest('[data-u]');if(!b||ET.G.over)return;b.blur();ET.SAC_SEL=+b.dataset.u;invEquip(ET.SAC_SEL);sacFix();ET.SAC_H='';mRendu.render();});
function invOpen(on){const m=mBase.$('inventaire');
  if(on){if(ET.TRAV||ET.REST){mSouris.stopTravel('Trajet interrompu.');mSouris.stopRest('Repos interrompu.');}
    ET.INV_MSG=null;invDraw();m.hidden=false;m.querySelector('.mcard').focus();}
  else{m.hidden=true;mRendu.render();}}
const invToggle=()=>invOpen(mBase.$('inventaire').hidden);
// touches de la fenêtre : appelée par le gestionnaire de clavier (11-interface) tant qu'elle est ouverte
function invKey(ev){if(ev.ctrlKey||ev.metaKey||ev.altKey)return;const k=ev.key.toLowerCase(),l=invEquipables(),d=mInterface.KEYS[k];
  if(k==='escape'||k==='t'){ev.preventDefault();invOpen(false);return;}
  if(d&&d[0]===0&&l.length){ev.preventDefault();const p=l.indexOf(ET.INV_SEL);ET.INV_SEL=l[((p<0?0:p)+d[1]+l.length)%l.length];
    ET.INV_MSG=null;invDraw();return;}
  if((k==='enter'||k===' ')&&ev.target.tagName==='BUTTON')return;        // un bouton a le focus : le laisser faire son clic
  if(k==='enter'||k===' '){ev.preventDefault();invEquip(ET.INV_SEL);}
  else if(k==='j'||k==='delete'||k==='backspace'){ev.preventDefault();invDrop(ET.INV_SEL);}
  else if(k==='g'){ev.preventDefault();if(invPickup())mRendu.render();}}
mBase.$('invBtn').onclick=()=>{mBase.$('invBtn').blur();invOpen(true);};
mBase.$('invClose').onclick=()=>invOpen(false);
mBase.$('inventaire').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('inventaire'))invOpen(false);});   // clic hors de la fenêtre
mBase.$('inv').addEventListener('click',ev=>{
  const a=ev.target.closest('[data-a]');
  if(a){if(a.dataset.a==='eq')invEquip(ET.INV_SEL);else if(a.dataset.a==='drop')invDrop(ET.INV_SEL);else if(invPickup())mRendu.render();return;}
  const r=ev.target.closest('[data-i]');if(r){ET.INV_SEL=+r.dataset.i;ET.INV_MSG=null;invDraw();}});
mBase.$('inv').addEventListener('dblclick',ev=>{const r=ev.target.closest('[data-i]');if(r){ET.INV_SEL=+r.dataset.i;invEquip(ET.INV_SEL);}});
return {SLOTS,MODS,ITEMS,INV_TEST,invTest,nbCles,itemTile,invMigre,ACOL,escH,artHTML,signe,modLib,modHTML,modTxt,typeNom,accord,invApply,invCount,SAC_MAX,sacPlaces,INV_ORD,invRang,invEquipables,invConsos,invFix,invSay,invChanged,ARME_FIXE,CANON_FIXE,invCibles,consoTemps,VISEE_R,VISEE_DM,DEVANT,viseeStart,viseePortee,viseeVers,viseeStop,viseeOk,robotTiles,invTake,invEquip,caseSol,caseJet,invDrop,invPickup,INV_STATS,invDelta,deHTML,fois,reqHTML,invHyp,statVal,ST_BASE,ST_DEF,statInfo,stipHTML,stipMaj,statsHTML,invHTML,invDraw,esc,sacHTML,sacDraw,sacJeter,sacFix,sacNav,sacFerme,sacKey,invOpen,invToggle,invKey};
});
