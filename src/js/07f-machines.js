NP.module('machines',function(NP,ET,ACC){
const mDRecettes=NP.m.dRecettes;
const mDEspeces=NP.m.dEspeces;
Object.assign(NP.m.machines,{machRayon,machLit,machZone,machTick,machDraw,machTuileRendu,pontAnime,circApplique,socMaj,machBump,pileLibre,accesSite,machines,piegeTest,choixTest});
const mBase=NP.m.base,mBatiments=NP.m.batiments,mGeneration=NP.m.generation,mSons=NP.m.sons,mTuiles=NP.m.tuiles,mFaune=NP.m.faune,mRendu=NP.m.rendu,mObjets=NP.m.objets,mVisionDeplacementForage=NP.m.visionDeplacementForage,mFabricateur=NP.m.fabricateur,mReglages=NP.m.reglages,mAstroport=NP.m.astroport,mArtefacts=NP.m.artefacts;
/* ---------- Machines (21 novembre 2026) ----------
   Des salles-machines greffées sur les bâtiments, nées de la conversation « Couloir de tourelles laser ».
   Terrains (00-base), tous infranchissables, aucun ne coupe la vue :
     TURRET   tourelle laser encastrée dans un mur : elle tire un rayon droit à travers la pièce, jusqu'au premier obstacle.
              Deux tourelles voisines tirent ensemble : c'est le « laser large ». Touche toujours, MACH_DM dégâts.
     PYLON    croix laser : un pylône qui éclaire ses quatre cases voisines.
     LEVIER   la foreuse l'actionne en avançant dessus. Il déploie un pont ou coupe les lasers de sa salle.
     PILE     pile énergétique : la foreuse la pousse (jamais en diagonale). Posée sur un SOCLE, elle alimente ce qui y est relié.
     CHARGEUR rappelle sa pile à son point de départ : une pile coincée dans un coin ne bloque jamais rien pour de bon.
     GRILLE   grille d'énergie : fermée tant que son socle n'est pas alimenté. Elle garde un dépôt (du butin), jamais le chemin du site.
     STATION  station de réparation : une fois, vie et énergie au maximum ; le bruit attire les ennemis proches.
     FABRIC   fabricateur : fabrique des objets contre de la Matière (voir 14c-fabricateur).
   Pas d'avertissement avant un tir : chaque laser a sa période et son décalage, tirés à la génération, et le joueur apprend le
   rythme en regardant. Les lasers blessent tout le monde : un ennemi en chasse traverse le rayon, un ennemi calme l'évite.
   État, tout dans G (donc sauvegardé avec la partie) :
     G.mt    battements écoulés, pour le rythme des lasers
     G.las   [{k:'t'|'x', c:[cases des émetteurs], d:[dx,dy], per, off, on, g:salle, cut}]
     G.lz    {case:1} : cases qu'un laser peut éclairer (les ennemis calmes n'y entrent pas)
     G.circ  [{k:'levier'|'socle', c:case, on, perm, cib:[{t:'pont',c:[…]}|{t:'grille',c:[…],sous:[…]}|{t:'lasers',g}]}]
     G.soc   {case:n° de circuit} : les socles, dessinés sur le sol
     G.piles {case:{home, sous}} : chaque pile, sa case de départ et le sol qu'elle recouvre
     G.art[case] : sens d'une tourelle (0 bas, 1 haut, 2 droite, 3 gauche), état d'un levier ou d'une station. */
const MACH_DM=10;
const machTuile=v=>v>=mBase.TURRET&&v<=mBase.CHARGEUR;
// ce qu'une charge sismique réduit en gravats
const machCasse=v=>v===mBase.TURRET||v===mBase.PYLON||v===mBase.GRILLE||v===mBase.STATION||v===mBase.FABRIC||v===mBase.LEVIER||v===mBase.CHARGEUR;
const MACH_DIR=[[0,1],[0,-1],[1,0],[-1,0]],MACH_SENS=['d','u','r','l'];
ET.BATI_DER=null;   // {B, strs} du dernier appel réussi à batiments() : les pièces, pour y poser les machines (génération seulement)

/* ----- Lasers ----- */
// cases éclairées par un laser s'il tirait maintenant : le rayon part de la tourelle et s'arrête au premier obstacle (une pile en est un)
function machRayon(l){const out=[],t=ET.G.t;
  if(l.k==='x'){const i=l.c[0];if(t[i]!==mBase.PYLON)return out;const x=i%ET.W,y=(i/ET.W)|0;for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy);
    if(!mGeneration.blocks(t[j])&&t[j]!==mBase.DOOR)out.push(j);}return out;}
  for(const i of l.c){if(t[i]!==mBase.TURRET)continue;let x=i%ET.W+l.d[0],y=((i/ET.W)|0)+l.d[1];
    while(x>0&&y>0&&x<ET.W-1&&y<ET.H-1){const j=mBase.idx(x,y),v=t[j];if(mGeneration.blocks(v)&&v!==mBase.CHASM||v===mBase.DOOR)break;out.push(j);x+=l.d[0];y+=l.d[1];}}
  return out;}
const machVivant=l=>l.c.some(i=>ET.G.t[i]===(l.k==='x'?mBase.PYLON:mBase.TURRET));
// Un laser ne tire que si la foreuse le voit (22 novembre 2026) : la tourelle, le pylône ou une case de son rayon est en vue.
// Sans témoin, il reste éteint : les ennemis en vadrouille ne s'y blessent plus. MACH_VUE=false rend l'ancien comportement (essais).
let MACH_VUE=true;const MACH_SON=5;
const machVu=l=>!MACH_VUE||typeof ET.vis==='undefined'||!ET.vis||l.c.some(i=>ET.vis[i])||machRayon(l).some(j=>ET.vis[j]);
const machTire=(l,t)=>!l.cut&&machVivant(l)&&((((t??ET.G.mt)||0)+l.off)%l.per)<l.on&&machVu(l);
// cases éclairées en ce moment : {case: 'v' | 'h' | 'x'}
function machLit(t){const m={};
  for(const l of ET.G.las||[])if(machTire(l,t))for(const j of machRayon(l))m[j]=l.k==='x'?'x':l.d[0]?'h':'v';return m;}
function machZone(){const z={};for(const l of ET.G.las||[])if(!l.cut&&machVivant(l))for(const j of machRayon(l))z[j]=1;ET.G.lz=z;}
// un battement : les lasers avancent d'un cran, et tout ce qui se tient dans un rayon allumé prend MACH_DM
function machTick(){if(!ET.G.las||!ET.G.las.length||ET.G.over)return;ET.G.mt=(ET.G.mt||0)+1;const lit=machLit();let n=0,vu=false;
  // le tir ne s'entend qu'en vue et à moins de 5 cases (22 novembre 2026)
  for(const k in lit){n++;const j=+k;if(ET.vis[j]&&Math.max(Math.abs(j%ET.W-ET.G.px),Math.abs(((j/ET.W)|0)-ET.G.py))<MACH_SON)vu=true;}if(!n)return;
  if(vu&&typeof mSons.SFX!=='undefined')mSons.SFX.laser();
  for(const [liste,fiches] of [[ET.G.beasts||[],mDEspeces.BEASTS],[ET.G.animals||[],mDEspeces.SPECIES]])for(const o of [...liste]){
    if(!liste.includes(o))continue;   // emporté par l'explosion d'une mine abattue plus tôt
    const pieds=liste===ET.G.beasts&&typeof mFaune.FOOT!=='undefined'?mFaune.FOOT:[[0,0]];if(!pieds.some(([dx,dy])=>lit[mBase.idx(o.x+dx,o.y+dy)]))continue;
    o.hp=(o.hp??mGeneration.pvDe(fiches[o.sp]))-MACH_DM;if(ET.vis[mBase.idx(o.x,o.y)])ACC.addFx({kind:'num',x:o.x,y:o.y,txt:'-'+MACH_DM,col:ET.PAL['3'],dur:750});
    if(o.hp<=0){liste.splice(liste.indexOf(o),1);mFaune.bleed(o.x,o.y);if(liste===ET.G.beasts&&typeof mObjets.butinMort==='function')mObjets.butinMort(o);
      else if(liste!==ET.G.beasts&&typeof ACC.jnDetruit==='function')ACC.jnDetruit(o,0);
      if(ET.vis[mBase.idx(o.x,o.y)])mGeneration.sayMore(`${mFaune.LeNom(fiches[o.sp])} est détruit par un laser.`,'good');
      if(liste===ET.G.beasts&&typeof mFaune.minePartie==='function')mFaune.minePartie(o);}}
  if(lit[mBase.idx(ET.G.px,ET.G.py)]){ET.G.st.vie=Math.max(0,ET.G.st.vie-MACH_DM);ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'-'+MACH_DM,col:ET.PAL['4'],dur:900});
    ACC.addFx({kind:'shake',amp:5,dur:220});
    mGeneration.sayMore(`Laser : −${MACH_DM} vie.`,'warn');mFaune.mortForeuse();}}
// rendu des rayons allumés : cases pleines, sans transparence (consigne « pixel perfect »)
// tuiles du Tile editor, groupe FX (22 novembre 2026) : laserV (vertical ; l'horizontal en est la rotation) et laserX (croix)
function machDraw(){if(!ET.G.las||!ET.G.las.length)return;const lit=machLit(),T={v:ET.TL.laserV_,h:ET.TL.laserH_,x:ET.TL.laserX_};mRendu.ctx.globalAlpha=1;
  for(const k in lit){const i=+k;if(ET.fog&&!ET.vis[i])continue;const t=T[lit[k]];if(t)mRendu.ctx.drawImage(t,(i%ET.W-ET.camX)*mBase.S,(((i/ET.W)|0)-ET.camY)*mBase.S,mBase.S,mBase.S);}}
// tuile d'un terrain de machine (appelé par batiTuile, le sol est déjà posé)
function machTuileRendu(t,x,y,put){const i=mBase.idx(x,y),a=ET.G.art&&ET.G.art[i];
  if(t===mBase.TURRET){put(ET.TL.wall,.95);const l=(ET.G.las||[]).find(l=>l.c.includes(i));
    put(ET.TL[(l&&machTire(l)?'tourelleOn_':'tourelle_')+MACH_SENS[a||0]],1);}
  else if(t===mBase.PYLON){const l=(ET.G.las||[]).find(l=>l.c[0]===i);put(l&&machTire(l)?ET.TL.pyloneOn:ET.TL.pylone,1);}
  else if(t===mBase.PILE){if(ET.G.soc&&ET.G.soc[i]!=null)put(ET.TL.socleOn,1);put(ET.TL.pile,1);}
  else if(t===mBase.LEVIER)put(a?ET.TL.levierOn:ET.TL.levier,1);
  else if(t===mBase.GRILLE)put(ET.TL.grille,1);
  else if(t===mBase.STATION)put(a?ET.TL.stationOff:ET.TL.station,1);
  else if(t===mBase.CHARGEUR)put(ET.TL.chargeur,1);
  else if(t===mBase.FABRIC)put(ET.TL.fabric,1);}

/* ----- Circuits : leviers, socles, ponts, grilles ----- */
/* Le pont se déploie **planche par planche** (26 novembre 2026). Le modèle, lui, est posé d'un coup : on ne doit pas
   pouvoir marcher sur une planche qui n'existe pas encore, ni voir une bête tomber dans un trou déjà comblé. Seul le
   dessin est retardé : tant que l'instant d'une case n'est pas venu, elle se dessine comme le gouffre. */
const PONT_AN=new Map(),PONT_PAS=70;
function pontAnime(cells,dep){if(mBase.reduced||!cells||cells.length<2)return;
  const ec=(i,j)=>Math.max(Math.abs(i%ET.W-j%ET.W),Math.abs(((i/ET.W)|0)-((j/ET.W)|0)));
  const l=(dep!=null&&ec(cells[cells.length-1],dep)<ec(cells[0],dep))?cells.slice().reverse():cells.slice();
  const t0=performance.now();
  l.forEach((i,n)=>{PONT_AN.set(i,t0+(n+1)*PONT_PAS);setTimeout(()=>mSons.SFX.pont(n),n*PONT_PAS);});}
function circApplique(c,muet){const t=ET.G.t;
  for(const k of c.cib){
    if(k.t==='pont'){for(const j of k.c){if(c.on){t[j]=mBase.BRIDGE;ET.G.pb=ET.G.pb||{};ET.G.pb[j]=1;}
        else{t[j]=mBase.CHASM;PONT_AN.delete(j);if(ET.G.pb)delete ET.G.pb[j];const b=mFaune.beastAt(j%ET.W,(j/ET.W)|0);if(b){ET.G.beasts.splice(ET.G.beasts.indexOf(b),1);
          if(!muet)mGeneration.sayMore(`${mFaune.LeNom(mDEspeces.BEASTS[b.sp])} tombe dans le gouffre.`,'good');}}}
      if(c.on&&!muet)pontAnime(k.c,c.c);
      ET.CHASM_OV=null;}
    else if(k.t==='grille')k.c.forEach((j,n)=>{if(c.on){if(t[j]===mBase.GRILLE)t[j]=k.sous[n];}else if(t[j]===k.sous[n]&&!(ET.G.px===j%ET.W&&ET.G.py===((j/ET.W)|0))&&!mFaune.beastAt(j%ET.W,(j/ET.W)|0)&&!mFaune.animalAt(j%ET.W,(j/ET.W)|0))t[j]=mBase.GRILLE;});
    else if(k.t==='lasers'){for(const l of ET.G.las||[])if(l.g===k.g)l.cut=c.on?1:0;machZone();}}}
const circTxt=c=>c.cib.map(k=>k.t==='pont'?(c.on?'un pont se déploie':'le pont se rétracte'):k.t==='grille'?(c.on?'une grille d’énergie s’éteint':'la grille d’énergie se rallume'):(c.on?'les lasers de la salle s’éteignent':'les lasers se rallument')).join(', ');
// les socles : alimentés tant qu'une pile est posée dessus
function socMaj(){for(const k in ET.G.soc||{}){const c=ET.G.circ[ET.G.soc[k]];if(!c)continue;const on=c.term||ET.G.t[+k]===mBase.PILE?1:0;   // c.term : grille coupée depuis un terminal, pour de bon (07i)
  if(on!==c.on){c.on=on;
  circApplique(c);mGeneration.sayMore((on?'Socle alimenté : ':'Socle hors tension : ')+circTxt(c)+'.',on?'good':'warn');if(on)mSons.SFX.spot();}}}
// la foreuse avance sur une machine. Renvoie 'go' si le pas peut se faire (pile poussée), sinon le coup est déjà joué.
function machBump(nx,ny,dx,dy){const i=mBase.idx(nx,ny),v=ET.G.t[i],fin=d=>{ET.G.turn++;ET.G.msg=null;mVisionDeplacementForage.pass(d||100);mVisionDeplacementForage.computeFOV();ACC.render();
  if(ET.G.over&&ET.G.over.dead)ACC.dead();return 'stop';};
  if(v===mBase.LEVIER){const c=(ET.G.circ||[]).find(c=>c.k==='levier'&&c.c===i);if(!c)return fin();
    if(c.on&&c.perm){mGeneration.say('Levier déjà actionné.');mSons.SFX.blocked();ACC.render();return 'stop';}
    c.on=c.on?0:1;ET.G.art[i]=c.on;circApplique(c);mSons.SFX.serrure();mGeneration.say('Levier actionné : '+circTxt(c)+'.','good');return fin();}
  if(v===mBase.PILE){if(dx&&dy){mGeneration.say('Pile énergétique : elle ne se pousse pas en diagonale.');mSons.SFX.blocked();ACC.render();return 'stop';}
    const tx=nx+dx,ty=ny+dy,j=mBase.idx(tx,ty),w=ET.G.t[j];
    if(!pileLibre(j)){mGeneration.say('Pile énergétique : quelque chose l’empêche d’avancer.');mSons.SFX.blocked();ACC.render();return 'stop';}
    const p=ET.G.piles[i];delete ET.G.piles[i];ET.G.t[i]=p.sous;p.sous=w;ET.G.piles[j]=p;ET.G.t[j]=mBase.PILE;mSons.SFX.thud();
    mGeneration.say(ET.G.soc&&ET.G.soc[j]!=null?'La pile s’enclenche sur le socle.':''+ET.NOM_FOREUSE+' pousse la pile énergétique.','info');socMaj();
      machZone();return 'go';}
  if(v===mBase.CHARGEUR){const e=Object.entries(ET.G.piles||{}).find(([,p])=>p.ch===i);if(!e){mGeneration.say('Distributeur de pile : vide.');mSons.SFX.blocked();
    ACC.render();return 'stop';}
    const [k,p]=e,de=+k;if(de===p.home){mGeneration.say('Distributeur de pile : la pile est déjà à côté de lui.');mSons.SFX.blocked();ACC.render();return 'stop';}
    if(!pileLibre(p.home)){mGeneration.say('Distributeur de pile : la place de la pile est occupée.');mSons.SFX.blocked();ACC.render();return 'stop';}
    delete ET.G.piles[de];ET.G.t[de]=p.sous;p.sous=ET.G.t[p.home];ET.G.piles[p.home]=p;ET.G.t[p.home]=mBase.PILE;mSons.SFX.serrure();
      mGeneration.say('Le distributeur rappelle la pile à côté de lui.','info');socMaj();machZone();return fin();}
  if(v===mBase.STATION){if(ET.G.art[i]){mGeneration.say('Station de réparation : vide.');mSons.SFX.blocked();ACC.render();return 'stop';}
    ET.G.art[i]=1;const dv=Math.round(ET.G.st.vieMax-ET.G.st.vie),de=Math.round(ET.G.st.energieMax-ET.G.st.energie);ET.G.st.vie=ET.G.st.vieMax;
      ET.G.st.energie=ET.G.st.energieMax;
    ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'+'+dv,col:ET.PAL['2'],dur:900});ACC.addFx({kind:'soin',x:ET.G.px,y:ET.G.py,dur:900,gr:mRendu.fxGrains(9)});mSons.SFX.analyse();
    let n=0;for(const b of ET.G.beasts||[])if(!b.hunt&&Math.hypot(b.x-ET.G.px,b.y-ET.G.py)<=12&&!mDEspeces.BEASTS[b.sp].mine&&!mFaune.aOuvrage(b)){b.hunt=1;mFaune.spot(b);n++;}
    mGeneration.say(`Station de réparation : +${dv} vie, +${de} énergie. Le vacarme s’entend de loin${n?` : ${n} ennemi${n>1?'s':''} vien${n>1?'nent':'t'} voir`:''}.`,'good');return fin(200);}
  if(v===mBase.FABRIC){if(typeof mFabricateur.fabOpen==='function')mFabricateur.fabOpen(i);else{mGeneration.say('FABLAB.');ACC.render();}return 'stop';}
  if(v===mBase.GRILLE){mGeneration.say('Grille d’énergie : fermée. Son socle, tout près, attend une pile.');mSons.SFX.blocked();ACC.render();return 'stop';}
  if(v===mBase.TURRET||v===mBase.PYLON){mGeneration.say((v===mBase.TURRET?'Tourelle laser':'Croix laser')+' : '+ET.NOM_FOREUSE+' ne l’entame pas. Une charge sismique la détruit.');
    mSons.SFX.blocked();ACC.render();return 'stop';}
  return 'stop';}
// une pile peut-elle venir sur cette case ? sol bâti ou naturel, libre de toute créature, d'objet, de clé et de site
function pileLibre(j){const x=j%ET.W,y=(j/ET.W)|0,v=ET.G.t[j];
  return (v===mBase.FLOOR||v===mBase.GROUND||v===mBase.RUBBLE||v===mBase.FLAT||v===mBase.DOOR)&&!mFaune.beastAt(x,y)&&!mFaune.animalAt(x,y)&&!(ET.G.px===x&&ET.G.py===y)&&!(ET.G.items&&ET.G.items[j]&&ET.G.items[j].length)&&!(ET.G.cles&&ET.G.cles[j])&&!ET.G.sites.some(s=>s.x===x&&s.y===y)&&!(ET.G.ore&&ET.G.ore[j]);}

/* ----- Accessibilité : le site reste-t-il atteignable, leviers et socles compris ? -----
   Parcours depuis la foreuse ; un levier ou une pile touchés ouvrent ce qu'ils commandent, et on recommence jusqu'à stabilité.
   Les grilles et les ponts fermés barrent le passage ; clés et portes dérobées sont comptées comme franchissables.
   Renvoie la longueur du trajet jusqu'au site, ou -1. */
function accesSite(depuis){const N=ET.W*ET.H,t=ET.G.t,ouvert=new Set();let d;
  for(let tour=0;tour<12;tour++){d=new Int32Array(N).fill(-1);const q=[depuis??mBase.idx(ET.G.px,ET.G.py)];d[q[0]]=0;const touche=new Set();
    const ok=j=>{const v=t[j];if(ouvert.has(j))return true;if(v===mBase.LEVIER||v===mBase.PILE||v===mBase.CHARGEUR){touche.add(j);return v===mBase.PILE;
      }return !mGeneration.blocks(v)||v===mBase.LOCK||v===mBase.SECRET;};
    for(let a=0;a<q.length;a++){const c=q[a],x=c%ET.W,y=(c/ET.W)|0;for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy);
      if(d[j]<0&&ok(j)){d[j]=d[c]+1;q.push(j);}}}
    let neuf=false;
    for(const c of ET.G.circ||[]){if(c._vu)continue;
      const atteint=c.k==='levier'?touche.has(c.c):Object.entries(ET.G.piles||{}).some(([k,p])=>p.soc===c.c&&(touche.has(+k)||d[+k]>=0));
      if(atteint||c.on){c._vu=1;neuf=true;for(const k of c.cib)if(k.t!=='lasers')for(const j of k.c)ouvert.add(j);}}
    if(!neuf)break;}
  for(const c of ET.G.circ||[])delete c._vu;
  const s=ET.G.sites[0];return s?d[mBase.idx(s.x,s.y)]:-1;}
/* ----- Génération ----- */
const BUTIN_DEPOT=()=>typeof mObjets.butinCoffre==='function'?mObjets.butinCoffre('depot'):['matiere','matiere'];
function machines(){ET.G.las=[];ET.G.lz={};ET.G.circ=[];ET.G.soc={};ET.G.piles={};ET.G.mt=0;ET.G.machN={};ET.G.pieges=[];ET.G.niche={};ET.G.choix=[];ET.G.vit={};
  if(!ET.BATI_DER||!ET.G.batis||!ET.G.batis.length)return;
    const {B,strs}=ET.BATI_DER,t=ET.G.t,N=ET.W*ET.H,A=ET.ARTEFACTS,site=ET.G.sites&&ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1,dep=mBase.idx(ET.G.px,ET.G.py);
  const base=!!(mDRecettes.RECETTES[ET.GEN.recette]||{}).base,fac=base?(ET.GEN.bsMachines??100)/100:.35,
    compte=n=>Math.floor(n)+(Math.random()<n-Math.floor(n)?1:0);
  const fq=(k,f)=>{const a=A[k];if(!a||!mArtefacts.artOn(k))return 0;return compte(mArtefacts.ART_LISTE.find(m=>m[0]===k)[3][a.f]*(f??fac));};
  const pieces=[];
    for(const S of strs)for(const p of S.pieces)if(p.c.length>=9&&!p.c.includes(site)&&!p.c.includes(dep)&&!p.c.some(i=>t[i]!==mBase.FLOOR&&t[i]!==mBase.PILLAR&&t[i]!==mBase.CHASM&&t[i]!==mBase.BRIDGE&&t[i]!==mBase.MACHINE))pieces.push(p);
  const mel=l=>l.slice().sort(()=>Math.random()-.5),murV=i=>mBatiments.D4.some(([dx,dy])=>t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]===mBase.WALL);
  // case de passage : jamais de piège juste devant une porte
  const pres=i=>{const x=i%ET.W,y=(i/ET.W)|0;
    return B.porte[i]||mBatiments.D4.some(([dx,dy])=>{const j=mBase.idx(x+dx,y+dy);return B.porte[j]||t[j]===mBase.DOOR||t[j]===mBase.LOCK;});};
  const libre=i=>t[i]===mBase.FLOOR&&i!==site&&i!==dep&&!(ET.G.items[i]&&ET.G.items[i].length)&&!ET.G.cles[i]&&!(ET.G.soc[i]!=null)&&!ET.G.lz[i];
  const pose=(p,terrain,val,mur)=>{const c=p.c.filter(i=>libre(i)&&mArtefacts.artLibre(B,i,site));if(!c.length)return -1;
    const m=c.filter(murV),l=mur&&m.length?m:c,i=l[mBase.rnd(0,l.length-1)];t[i]=terrain;ET.G.art[i]=val;return i;};
  // distance depuis l'arrivée ; une porte verrouillée se franchit (sa clé est toujours accessible), une porte dérobée seulement si « secret »
  const dist=secret=>{const d=new Int32Array(N).fill(-1),q=[dep];d[dep]=0;for(let a=0;a<q.length;a++){const c=q[a],x=c%ET.W,y=(c/ET.W)|0;
    for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy),v=t[j];if(d[j]<0&&(!mGeneration.blocks(v)||v===mBase.LOCK||(secret&&v===mBase.SECRET))){d[j]=d[c]+1;
    q.push(j);}}}return d;};
  const inc=k=>ET.G.machN[k]=(ET.G.machN[k]||0)+1;let grp=0;
  // -- tourelles : des bandes de deux cases de large, séparées par deux cases sûres au moins
  const tourelles=p=>{const P=new Set(p.c),g=++grp;let mieux=null;
    for(const o of mel([0,1,2,3])){const [dx,dy]=MACH_DIR[o],vert=!dx,bandes=[];
      // colonnes (ou rangées) où un rayon d'au moins 3 cases part d'un mur et finit sur un obstacle
      const rayon=(x,y)=>{const m=mBase.idx(x,y);if(t[m]!==mBase.WALL||pres(m))return 0;let n=0,a=x+dx,b=y+dy;
        while(P.has(mBase.idx(a,b))&&t[mBase.idx(a,b)]===mBase.FLOOR&&!pres(mBase.idx(a,b))&&mBase.idx(a,b)!==site){n++;a+=dx;b+=dy;}
        return n>=3&&mGeneration.blocks(t[mBase.idx(a,b)])?n:0;};
      for(const i of p.c){const x=i%ET.W,y=(i/ET.W)|0,mx=x-dx,my=y-dy;if(t[mBase.idx(mx,my)]!==mBase.WALL)continue;const cle=vert?mx:my;
        const a=rayon(mx,my),b=vert?rayon(mx+1,my):rayon(mx,my+1);
          if(a&&b&&Math.abs(a-b)<=2)bandes.push([cle,mBase.idx(mx,my),vert?mBase.idx(mx+1,my):mBase.idx(mx,my+1)]);}
      bandes.sort((a,b)=>a[0]-b[0]+(Math.random()-.5)*.1);const pris=[];
      for(const b of bandes)if(!pris.length||b[0]>=pris[pris.length-1][0]+4)pris.push(b);
      if(pris.length&&(!mieux||pris.length>mieux.pris.length))mieux={o,pris};}
    if(!mieux||(mieux.pris.length<2&&p.c.length>40))return 0;const {o,pris}=mieux,[dx,dy]=MACH_DIR[o];
    for(const b of pris.slice(0,4)){const per=mBase.rnd(4,7);for(const m of [b[1],b[2]]){t[m]=mBase.TURRET;ET.G.art[m]=o;
      }ET.G.las.push({k:'t',c:[b[1],b[2]],d:[dx,dy],per,off:mBase.rnd(0,per-1),on:1,g,cut:0});}
    p.mach='lasers';return g;};
  // -- croix : un quadrillage de pylônes, un sur trois
  const croix=p=>{const P=new Set(p.c),g=++grp;let best=null;
    for(let ax=0;ax<3;ax++)for(let ay=0;ay<3;ay++){const l=p.c.filter(i=>(i%ET.W)%3===ax&&((i/ET.W)|0)%3===ay&&libre(i)&&!pres(i)&&mBatiments.D4.every(([dx,dy])=>{const j=mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy);return P.has(j)&&t[j]===mBase.FLOOR&&!pres(j);}));
      if(!best||l.length>best.length)best=l;}
    if(!best||best.length<2)return 0;const poses=[];
    for(const i of mel(best).slice(0,9)){if(!mArtefacts.artLibre(B,i,site))continue;t[i]=mBase.PYLON;ET.G.art[i]=0;poses.push(i);}
    if(poses.length<2){for(const i of poses){t[i]=mBase.FLOOR;delete ET.G.art[i];}return 0;}
    for(const i of poses){const per=mBase.rnd(3,7);ET.G.las.push({k:'x',c:[i],d:[0,0],per,off:mBase.rnd(0,per-1),on:mBase.rnd(1,2),g,cut:0});}
    p.mach='croix';return g;};
  // -- levier coupe-circuit, au fond de la salle : la traversée une fois réussie, le retour est sûr
  const coupe=(p,g)=>{machZone();const d=dist(),c=p.c.filter(i=>libre(i)&&mArtefacts.artLibre(B,i,site)&&d[i]>=0).sort((a,b)=>d[b]-d[a]);
    if(!c.length)return;
    const i=c[mBase.rnd(0,Math.min(2,c.length-1))];t[i]=mBase.LEVIER;ET.G.art[i]=0;ET.G.circ.push({k:'levier',c:i,on:0,perm:0,cib:[{t:'lasers',g}]});};
  /* ----- Machines lisibles (22 novembre 2026) : le mécanisme est à côté de ce qu'il commande -----
     Pont à levier : le gouffre prend presque toute la salle, d'un mur à l'autre ; il ne reste qu'une bande de sol à chaque bout.
       Le levier (ou le socle) est au pied du pont, du côté d'où l'on vient. Deux cas seulement : le pont est le seul chemin
       vers le site, ou l'autre rive est un cul-de-sac et porte un butin (Matière).
     Pile et socle : le socle est près de ce qu'il alimente ; la pile attend à côté de son distributeur, dans une pièce
       voisine, et se pousse jusqu'au socle (elle passe les portes). Le distributeur la rappelle à côté de lui. */
  const piece=new Int32Array(N).fill(-1);pieces.forEach((p,n)=>{for(const i of p.c)piece[i]=n;});
  const sol=v=>v===mBase.FLOOR||v===mBase.DOOR,v4=i=>mBatiments.D4.map(([dx,dy])=>mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy));
  const pas=(a,b)=>Math.abs(a%ET.W-b%ET.W)+Math.abs(((a/ET.W)|0)-((b/ET.W)|0));
  // peut-on pousser la pile de a jusqu'à s dans la région Q ? (parcours des états pile + côté de la foreuse) ; nombre de poussées, ou -1
  const sokoban=(Q,a,s)=>{const lib=(i,pile)=>Q.has(i)&&i!==pile&&sol(t[i]),vu=new Set(),file=[];
    const zone=(de,pile)=>{const z=new Set([de]),f=[de];
      for(let k=0;k<f.length;k++)for(const j of v4(f[k]))if(lib(j,pile)&&!z.has(j)){z.add(j);f.push(j);}return z;};
    const vo=v4(a).filter(j=>lib(j,a));if(!vo.length)return -1;
    const z0=zone(vo[0],a);if(vo.some(j=>!z0.has(j)))return -1;   // posée à sa place, la pile ne coupe aucun passage
    file.push([a,vo[0],0]);vu.add(a+'|'+vo[0]);
    for(let k=0;k<file.length&&k<2500;k++){const [pl,jo,n]=file[k];if(pl===s)return n;const z=zone(jo,pl),x=pl%ET.W,y=(pl/ET.W)|0;
      for(const [dx,dy] of mBatiments.D4){const der=mBase.idx(x-dx,y-dy),dev=mBase.idx(x+dx,y+dy);if(!z.has(der)||!lib(dev,pl))continue;const cle=dev+'|'+pl;
        if(vu.has(cle))continue;vu.add(cle);file.push([dev,pl,n+1]);}}
    return -1;};
  // le socle s est déjà choisi, près de ce qu'il alimente : on pose la pile et son distributeur à 6-18 pas de là, dans une autre pièce si possible
  const alimente=(cib,s)=>{const dR=new Map([[s,0]]),f=[s];
    for(let k=0;k<f.length;k++){const c=f[k],n=dR.get(c);if(n>=18)continue;
      for(const j of v4(c))if(!dR.has(j)&&sol(t[j])&&j!==site){dR.set(j,n+1);f.push(j);}}
    const Q=new Set(f),d2=dist();
    const cand=f.filter(a=>dR.get(a)>=6&&d2[a]>=0&&libre(a)&&!pres(a)&&mArtefacts.artLibre(B,a,site)&&piece[a]>=0&&!pieces[piece[a]].mach);
    const autre=cand.filter(a=>piece[a]!==piece[s]),l=mel(autre.length?autre:cand);
    for(const a of l.slice(0,12)){const chs=mel(v4(a).filter(j=>libre(j)&&!pres(j)&&j!==s&&mArtefacts.artLibre(B,j,site))),ch=chs.find(murV)??chs[0];
      if(ch==null)continue;
      t[ch]=mBase.CHARGEUR;const n=sokoban(Q,a,s);if(n<3){t[ch]=mBase.FLOOR;continue;}
      ET.G.art[ch]=0;t[a]=mBase.PILE;ET.G.piles[a]={home:a,sous:mBase.FLOOR,ch,soc:s};ET.G.soc[s]=ET.G.circ.length;ET.G.circ.push({k:'socle',c:s,on:0,perm:0,cib});
      const q=pieces[piece[a]];q.mach='pile';return q;}
    return null;};
  const annule=q=>{const c=ET.G.circ.pop(),s=c.c;delete ET.G.soc[s];for(const k in ET.G.piles)if(ET.G.piles[k].soc===s){t[+k]=mBase.FLOOR;
    t[ET.G.piles[k].ch]=mBase.FLOOR;delete ET.G.art[ET.G.piles[k].ch];delete ET.G.piles[k];}q.mach=null;};
  const pont=p=>{if(p.c.length<20)return false;
    const P=new Set(p.c),xs=p.c.map(i=>i%ET.W),ys=p.c.map(i=>(i/ET.W)|0),x0=Math.min(...xs),x1=Math.max(...xs),
    y0=Math.min(...ys),y1=Math.max(...ys);
    for(const vert of mel([true,false])){const a0=vert?x0:y0,a1=vert?x1:y1,co=i=>vert?i%ET.W:(i/ET.W)|0,li=i=>vert?(i/ET.W)|0:i%ET.W;
      for(const m of a1-a0>=8?[2,1]:[1]){if(a1-a0-2*m+1<3)continue;   // m : largeur de la bande de sol gardée à chaque bout
        const fosse=p.c.filter(i=>co(i)>=a0+m&&co(i)<=a1-m);
        if(fosse.length<6||fosse.some(i=>t[i]!==mBase.FLOOR||pres(i)||i===site||i===dep||ET.G.lz[i]||ET.G.cles[i]||(ET.G.items[i]&&ET.G.items[i].length)||ET.G.soc[i]!=null))continue;
        // le gouffre va d'un mur à l'autre : sur ses côtés, hors de la pièce, il n'y a que des obstacles
        if(fosse.some(i=>{const x=i%ET.W,y=(i/ET.W)|0;return (vert?[[0,1],[0,-1]]:[[1,0],[-1,0]]).some(([dx,dy])=>{const j=mBase.idx(x+dx,y+dy);return !P.has(j)&&!mGeneration.blocks(t[j]);});}))continue;
        const bout=(lg,c)=>p.c.find(i=>li(i)===lg&&co(i)===c);
        /* Le pont n'est plus forcément droit (26 novembre 2026) : il avance d'une colonne à la suivante et peut se
           décaler d'une ligne en chemin, en posant le coude pour rester d'un seul tenant. Il lui faut seulement
           partir d'une rive et atteindre l'autre. */
        const M=new Map();for(const i of fosse)M.set(li(i)+'|'+co(i),i);
        const cel=(l,c)=>M.get(l+'|'+c),cA=a0+m,cB=a1-m;
        const rive=(l,c)=>{const b=bout(l,c);return b!=null&&t[b]===mBase.FLOOR?b:null;};
        const toutes=[...new Set(fosse.map(li))];
        const dep0=mel(toutes.filter(l=>rive(l,cA-1)&&cel(l,cA)!=null)),arr0=toutes.filter(l=>rive(l,cB+1)&&cel(l,cB)!=null);
        if(!dep0.length||!arr0.length)continue;
        const chemin=(lA,lB,vir)=>{let l=lA;const q=[cel(lA,cA)];
          for(let c=cA+1;c<=cB;c++){const reste=cB-c;let cib=l;
            if(Math.abs(lB-l)>reste)cib=l+Math.sign(lB-l);                                  // il faut se rapprocher de l'arrivée
            else if(Math.random()<vir&&reste>Math.abs(lB-l))cib=l+(Math.random()<.5?1:-1);  // un virage, tant qu'il reste de la place
            if(cib!==l){const cd=cel(cib,c-1);if(cd==null)cib=l;else q.push(cd);}           // le coude
            const n=cel(cib,c);if(n==null)return null;l=cib;q.push(n);}
          return l===lB?q:null;};
        let pt=null,lgA=null,lgB=null;const droit=Math.random()<.45;   // un pont sur deux reste droit
        for(const lA of dep0){const bs=mel(arr0.filter(l=>Math.abs(l-lA)<=cB-cA));
          if(droit)bs.sort((a,b)=>Math.abs(a-lA)-Math.abs(b-lA));      // le plus court chemin d'abord : tout droit
          for(const lB of bs){
            for(let e=0;e<6&&!pt;e++)pt=chemin(lA,lB,droit?0:.3);
            if(pt){lgA=lA;lgB=lB;break;}}
          if(pt)break;}
        if(!pt)continue;
        const sv=fosse.map(i=>t[i]),defait=()=>fosse.forEach((i,n)=>t[i]=sv[n]);for(const i of fosse)t[i]=mBase.CHASM;
        const d=dist(),pres1=p.c.filter(i=>t[i]===mBase.FLOOR&&d[i]>=0),loin=p.c.filter(i=>t[i]===mBase.FLOOR&&d[i]<0);
        // les deux rives se rejoignent par ailleurs : ni passage obligé, ni cul-de-sac
        if(!pres1.length||!loin.length){defait();continue;}
        const pied=[bout(lgA,cA-1),bout(lgB,cB+1)].find(i=>d[i]>=0);if(pied==null){defait();continue;}
        const cand=pres1.filter(i=>i!==pied&&libre(i)&&!pres(i)&&mArtefacts.artLibre(B,i,site)).sort((a,b)=>pas(a,pied)-pas(b,pied));
        if(!cand.length||pas(cand[0],pied)>3){defait();continue;}const mec=cand[0];
        let fait=false;
        if(Math.random()<.35){const q=alimente([{t:'pont',c:pt}],mec);if(q){if(accesSite()>=0){fait=true;inc('piles');}else annule(q);}}
        if(!fait){t[mec]=mBase.LEVIER;ET.G.art[mec]=0;ET.G.circ.push({k:'levier',c:mec,on:0,perm:1,cib:[{t:'pont',c:pt}]});
          if(accesSite()<0){ET.G.circ.pop();t[mec]=mBase.FLOOR;delete ET.G.art[mec];defait();continue;}}
        // l'autre rive est un cul-de-sac : un butin y attend, au plus loin du pont
        if(d[site]>=0||site<0){const c=loin.filter(i=>libre(i)).sort((a,b)=>pas(b,pied)-pas(a,pied))[0];
          if(c!=null){(ET.G.items[c]=ET.G.items[c]||[]).push('matiere');p.butin=1;}}
        p.mach='pont';ET.CHASM_OV=null;return true;}}
    return false;};
  // -- dépôt : une pièce à une seule entrée, fermée par une grille ; le socle est devant, à deux ou trois pas ; la pile vient de la pièce voisine
  const depot=p=>{const P=new Set(p.c),ent=[];if(p.c.length>60)return false;
    for(const i of p.c)for(const j of v4(i))if(!P.has(j)&&!mGeneration.blocks(t[j])&&!ent.includes(j))ent.push(j);
    if(ent.length!==1||(t[ent[0]]!==mBase.DOOR&&t[ent[0]]!==mBase.FLOOR)||ET.G.lz[ent[0]])return false;const e=ent[0],sous=t[e];
    // la grille ne doit enfermer que ce dépôt, jamais le site
    t[e]=mBase.GRILLE;const d=dist(true);if(d[site]<0||p.c.some(i=>d[i]>=0)){t[e]=sous;return false;}
    const socs=[];{const vu=new Map([[e,0]]),f=[e];for(let k=0;k<f.length;k++){const c=f[k],n=vu.get(c);if(n>=4)continue;
      for(const j of v4(c))if(!vu.has(j)&&!P.has(j)&&d[j]>=0&&sol(t[j])){vu.set(j,n+1);f.push(j);
      if(n+1>=2&&libre(j)&&!pres(j)&&mArtefacts.artLibre(B,j,site))socs.push(j);}}}
    let q=null;for(const s of mel(socs).slice(0,4)){q=alimente([{t:'grille',c:[e],sous:[sous]}],s);
      if(q){if(piece[s]>=0&&!pieces[piece[s]].mach)pieces[piece[s]].mach='socle';break;}}
    if(!q){t[e]=sous;return false;}
    const but=BUTIN_DEPOT(),cs=mel(p.c.filter(i=>t[i]===mBase.FLOOR));
      but.forEach((o,n)=>{if(cs[n]!=null)(ET.G.items[cs[n]]=ET.G.items[cs[n]]||[]).push(o);});
    p.mach='depot';return true;};
  /* -- salle piégée (22 novembre 2026) : un butin au milieu de la pièce, des relais cachés dans les murs. Les niches
     étaient visibles jusqu'au 26 novembre 2026 ; elles sont maintenant cachées et se repèrent comme les portes
     dérobées, alors seulement le joueur attentif lit le piège avant de prendre l'appât. Ramasser l'appât fait surgir
     la bande, repérée ou non. */
  const piege=p=>{if(p.c.length<20||p.c.length>140)return false;const P=new Set(p.c),niches=[],vuM=new Set(),vuS=new Set();
    const cx=p.c.reduce((a,i)=>a+i%ET.W,0)/p.c.length,cy=p.c.reduce((a,i)=>a+((i/ET.W)|0),0)/p.c.length;
    const app=p.c.filter(i=>libre(i)&&!pres(i)).sort((a,b)=>Math.hypot(a%ET.W-cx,((a/ET.W)|0)-cy)-Math.hypot(b%ET.W-cx,((b/ET.W)|0)-cy))[0];
      if(app==null)return false;
    for(const i of mel(p.c)){if(i===app||!libre(i)||pres(i)||vuS.has(i))continue;
      const j=v4(i).find(j=>t[j]===mBase.WALL&&!P.has(j)&&!vuM.has(j)&&!pres(j));if(j==null)continue;vuM.add(j);vuS.add(i);niches.push([j,i]);}
    // deux fois plus de relais (22 novembre 2026, choix de l'utilisateur) : 8 à 16, autant que les murs le permettent
    const n=Math.max(8,Math.min(16,Math.round(p.c.length/4.5)));if(niches.length<6)return false;const sel=niches.slice(0,n);
    // 26 novembre 2026 : les niches naissent CACHÉES (3). Elles se repèrent comme les portes dérobées (07b,
    // chercheSecrets) et deviennent alors visibles et fermées (1) ; 2 veut toujours dire ouverte.
    ET.G.pieges.push({c:app,n:sel.map(a=>a[0]),f:sel.map(a=>a[1]),on:1});for(const [j] of sel)ET.G.niche[j]=3;
    const but=typeof mObjets.butinCoffre==='function'?mObjets.butinCoffre('piege'):['matiere','matiere'];
      for(const o of but)(ET.G.items[app]=ET.G.items[app]||[]).push(o);
    p.mach='piege';return true;};
  /* -- vitrines (22 novembre 2026, d'après les coffres de Brogue) : une petite pièce en cul-de-sac, trois vitrines, un lot dans chacune.
     On n'en emporte qu'un : les autres se verrouillent. Rien à combattre : le choix est le jeu. */
  const vitrines=p=>{const P=new Set(p.c),ent=[];if(p.c.length<9||p.c.length>120)return false;
    for(const i of p.c)for(const j of v4(i))if(!P.has(j)&&!mGeneration.blocks(t[j])&&!ent.includes(j))ent.push(j);
    /* 26 novembre 2026 : jusqu'à deux entrées, et des pièces jusqu'à 120 cases. Le cul-de-sac strict ne servait plus
       à rien depuis que les lots sont enfermés derrière leurs portes, et il écartait neuf pièces sur dix. */
    if(!ent.length||ent.length>2||ent.some(i=>ET.G.lz[i]))return false;
    /* Trois niches côte à côte, creusées dans un mur, chacune derrière sa porte (26 novembre 2026, d'après le
       module « Vitrine REF » du joueur). En partant du sol de la pièce et en s'enfonçant dans le mur :
           rangée 0 (la pièce)   .  .  .  .  .     on se tient là
           rangée 1              D  V  D  V  D     une porte devant chaque niche, vitré entre les deux
           rangée 2              S  V  S  V  S     les trois niches, le lot dedans, vitré entre les deux
           rangée 3              X  X  X  X  X     le mur du fond, laissé intact
       Les cloisons vitrées font donc **deux cases de profondeur** : on voit les trois lots d'un coup, de n'importe
       quelle niche comme du couloir. La disposition dit la règle, là où les trois socles éparpillés dans la pièce
       (22 novembre) ne se lisaient pas du tout, sans une seule vitre nulle part.
       **Tout le pourtour doit être du mur** — le fond et les deux bouts : la roche se perce en deux coups, et on
       entrerait par derrière sans jamais choisir. On garde le banc le plus loin de l'entrée. */
    /* On la **bâtit dans la pièce**, adossée à un mur : les murs d'un bâtiment font une case d'épaisseur, il n'y a
       pas de masse où creuser. Il faut sept cases de large sur deux rangées de sol libre, le mur de la pièce
       derrière, et du sol devant les trois portes pour s'y tenir. */
    const bancs=[];
    const mur=(x,y)=>{if(x<1||y<1||x>=ET.W-1||y>=ET.H-1)return false;const m=mBase.idx(x,y);
      return t[m]===mBase.WALL&&!(ET.G.niche&&ET.G.niche[m]);};
    const sol=(x,y)=>{if(x<1||y<1||x>=ET.W-1||y>=ET.H-1)return 0;const f=mBase.idx(x,y);
      return P.has(f)&&t[f]===mBase.FLOOR&&!ET.G.lz[f]&&libre(f)&&!pres(f)&&mArtefacts.artLibre(B,f,site)?f:0;};
    /* Chacun des deux bouts est soit **bâti** (on prend une case de sol de plus de ce côté), soit un **mur de la pièce
       déjà là** : le renfoncement juste à la bonne taille (cinq de large), le coin (six), ou le banc posé au milieu
       d'un mur (sept). Les quatre combinaisons sont essayées, dans les quatre orientations ; on garde le plus serré,
       puis le plus loin de l'entrée. N'en essayer que deux ne donnait une vitrine que sur quatre cartes sur quarante. */
    for(const b0 of [0,1])for(const b1 of [0,1])
      for(const [dx,dy,ox,oy] of [[1,0,0,1],[1,0,0,-1],[0,1,1,0],[0,1,-1,0]])for(const i0 of p.c){
      const x0=i0%ET.W,y0=(i0/ET.W)|0,L=5+b0+b1,d0=b0,niches=[],portes=[];let ok=true;
      for(let k=0;k<L&&ok;k++){const nx=x0+dx*k,ny=y0+dy*k;         // rangée des niches, adossée au mur du fond
        const n=sol(nx,ny),pd=sol(nx+ox,ny+oy);                      // rangée des portes, devant
        if(!n||!pd||!mur(nx-ox,ny-oy)){ok=false;break;}
        niches.push(n);portes.push(pd);}
      if(ok)for(const k of (b0?[]:[-1]).concat(b1?[]:[L])){const bx=x0+dx*k,by=y0+dy*k;   // bout non bâti : le mur doit déjà y être
        if(!mur(bx,by)||!mur(bx+ox,by+oy)){ok=false;break;}}
      if(ok)for(const k of [d0,d0+2,d0+4]){const cx=x0+dx*k+ox*2,cy=y0+dy*k+oy*2;   // du sol devant chaque porte
        if(!sol(cx,cy)){ok=false;break;}}
      if(ok)bancs.push({niches,portes,L,d0,b0,b1,d:pas(niches[d0+2],ent[0])});}
    if(!bancs.length)return false;
    bancs.sort((a,b)=>a.L-b.L||b.d-a.d);
    const banc=bancs[0],d0=banc.d0,sel=[banc.niches[d0],banc.niches[d0+2],banc.niches[d0+4]];
    for(const k of (banc.b0?[0]:[]).concat(banc.b1?[banc.L-1]:[])){t[banc.niches[k]]=mBase.WALL;t[banc.portes[k]]=mBase.WALL;}   // les bouts bâtis
    for(const k of [d0+1,d0+3]){t[banc.niches[k]]=mBase.VITRE;t[banc.portes[k]]=mBase.VITRE;}         // cloisons, deux cases de fond
    for(const k of [d0,d0+2,d0+4])t[banc.portes[k]]=mBase.DOOR;                                  // une porte devant chaque niche
    const bc=typeof mObjets.butinCoffre==='function';
    // 28 novembre 2026 : plus de plan dans une vitrine (les plans viennent des terminaux) ; à sa place, trois blocs de Matière
    const lots=bc?[['matiere','matiere','matiere'],[mObjets.equipTire()],[mObjets.consoTire(),mObjets.consoTire()]]:[['matiere'],['matiere'],['matiere']];
    sel.forEach((i,n)=>{ET.G.items[i]=lots[n].slice();ET.G.vit[i]=1;});ET.G.choix.push({c:sel,on:1});p.mach='vitrines';return true;};
  // récompense d'une salle à lasers : un butin au fond, là où mène la traversée
  const recompense=p=>{const d=dist(),c=p.c.filter(i=>libre(i)&&d[i]>=0&&!ET.G.lz[i]).sort((a,b)=>d[b]-d[a])[0];
    if(c!=null&&Math.random()<.7)(ET.G.items[c]=ET.G.items[c]||[]).push(typeof mObjets.consoTire==='function'&&Math.random()<.5?mObjets.consoTire():'matiere');};
  // ----- répartition -----
  const essaie=(n,f)=>{let fait=0;for(const p of mel(pieces)){if(fait>=n)break;if(p.mach||p.herbe)continue;if(f(p))fait++;}return fait;};
  for(let k=essaie(fq('ponts'),pont);k>0;k--)inc('ponts');
  for(let k=essaie(fq('piles'),depot);k>0;k--)inc('piles');
  for(let k=essaie(fq('pieges'),piege);k>0;k--)inc('pieges');
  essaie(fq('lasers'),p=>{const g=tourelles(p);if(!g)return false;inc('lasers');machZone();recompense(p);if(Math.random()<.6)coupe(p,g);return true;});
  essaie(fq('croix'),p=>{const g=croix(p);if(!g)return false;inc('croix');machZone();recompense(p);if(Math.random()<.4)coupe(p,g);return true;});
  for(let k=essaie(fq('vitrines',1),vitrines);k>0;k--)inc('vitrines');
  for(let k=fq('station');k>0;k--)for(const p of mel(pieces)){if(p.mach==='lasers'||p.mach==='croix')continue;
    if(pose(p,mBase.STATION,0,true)>=0){inc('station');break;}}
  // le fabricateur : dans une pièce sans laser ; à défaut (petit complexe du niveau 1), n'importe où dans un bâtiment
  // règle de tous les niveaux (chantier Lab, 29 novembre 2026 ; Astroport seulement depuis le 28) : une carte a toujours son FABLAB,
  // dès que l'artefact est actif, même si la fenêtre LIFE ne le permet pas à ce niveau
  const nFab=ET.ARTEFACTS.fabric&&ET.ARTEFACTS.fabric.on?Math.max(1,fq('fabric',1)||0):fq('fabric',1);
  for(let k=nFab;k>0;k--){let fait=false;for(const p of mel(pieces)){if(p.mach==='lasers'||p.mach==='croix')continue;
    if(pose(p,mBase.FABRIC,0,true)>=0){fait=true;break;}}
    if(!fait)for(const S of mel(strs)){for(const p of mel(S.pieces)){if(p.c.length>=6&&pose(p,mBase.FABRIC,0,true)>=0){fait=true;
      break;}}if(fait)break;}
    if(fait)inc('fabric');}
  machZone();if(ET.G.artN)Object.assign(ET.G.artN,ET.G.machN);
  // garde-fou : si malgré tout le site n'est plus atteignable, tous les circuits sont ouverts d'office
  if(accesSite()<0){for(const c of ET.G.circ){c.on=1;c.perm=1;if(c.k==='levier')ET.G.art[c.c]=1;circApplique(c,true);}}
}

/* ----- Salle piégée : l'appât ramassé, les relais sortent des murs (22 novembre 2026) -----
   G.pieges [{c:case de l'appât, n:[murs-niches], f:[cases de sol devant chaque niche], on}] ; G.niche {mur: 1 fermée | 2 ouverte}. */
function piegeTest(c){const p=(ET.G.pieges||[]).find(p=>p.on&&p.c===c);if(!p)return;p.on=0;
  const s=mDEspeces.BEASTS.findIndex(b=>b.key==='cafar');let n=0;const bande=9000+((Math.random()*900)|0);
  p.f.forEach((i,k)=>{const x=i%ET.W,y=(i/ET.W)|0;ET.G.niche[p.n[k]]=2;if(s<0||mGeneration.blocks(ET.G.t[i])||mFaune.beastAt(x,y)||mFaune.animalAt(x,y)||(ET.G.px===x&&ET.G.py===y))return;
    const b=mFaune.newBeast(s,x,y,bande,-1);b.hunt=1;b.nd=1;mFaune.spot(b);ET.G.beasts.push(b);n++;ACC.addFx({kind:'alerte',o:b,dur:900});});
  if(!n)return;ACC.addFx({kind:'shake',amp:7,dur:300});if(typeof mSons.SFX!=='undefined')mSons.SFX.explode();
  mGeneration.sayMore(`Piège ! ${n} relais surgissent des murs.`,'warn');}

/* ----- Vitrines : un seul lot (22 novembre 2026). G.choix [{c:[cases], on}] ; G.vit {case:1} pour le dessin du socle. ----- */
function choixTest(c){const g=(ET.G.choix||[]).find(g=>g.on&&g.c.includes(c));if(!g)return;g.on=0;
  for(const i of g.c){if(i!==c&&ET.G.items)delete ET.G.items[i];if(i!==c)ET.G.vit[i]=2;}delete ET.G.vit[c];
  if(typeof mSons.SFX!=='undefined')mSons.SFX.serrure();mGeneration.sayMore('Vous prenez un lot : les deux autres vitrines se verrouillent.','info');}
return {MACH_DM,machTuile,machCasse,MACH_DIR,MACH_SENS,machRayon,machVivant,MACH_VUE,MACH_SON,machVu,machTire,machLit,machZone,machTick,machDraw,machTuileRendu,PONT_AN,PONT_PAS,pontAnime,circApplique,circTxt,socMaj,machBump,pileLibre,accesSite,BUTIN_DEPOT,machines,piegeTest,choixTest};
});
