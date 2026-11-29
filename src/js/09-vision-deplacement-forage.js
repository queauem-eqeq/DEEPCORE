NP.module('visionDeplacementForage',function(NP,ET,ACC){
const mDNiveaux=NP.m.dNiveaux;
const mDObjets=NP.m.dObjets;
const mDEspeces=NP.m.dEspeces;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.tryMove=tryMove;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.battement=battement;
// points d'accroche de ce module (remplaçables par les outils d'essai) :
ACC.dead=dead;
Object.assign(NP.m.visionDeplacementForage,{line,los,peekBehind,computeFOV,setStealthBase,stealthCalc,stealthRange,turnStealth,stepDur,portesPrises,portesBruit,pass,toggleSprint,drift,waitTurn,askDrill,drill,quitGame,end});
const mBase=NP.m.base,mFaune=NP.m.faune,mArtefacts=NP.m.artefacts,mJournal=NP.m.journal,mHistoire=NP.m.histoire,mTuiles=NP.m.tuiles,mGeneration=NP.m.generation,mSons=NP.m.sons,mTir=NP.m.tir,mHacks=NP.m.hacks,mMachines=NP.m.machines,mBatiments=NP.m.batiments,mRendu=NP.m.rendu,mObjets=NP.m.objets,mInventaire=NP.m.inventaire,mAstroport=NP.m.astroport,mSouris=NP.m.souris,mForage=NP.m.forage;
/* ---------- Vision ---------- */
// la fumée d'un fumigène cache la vue, des deux côtés (16 novembre 2026)
const opaque=(x,y)=>{const i=mBase.idx(x,y);if(ET.G.fum&&ET.G.fum[i])return true;
  const v=ET.G.t[i];if(v===mBase.DOOR)return !porteOuverte(x,y);   // une porte cache la vue tant que personne ne se tient dedans
  return v===mBase.MOUNT||v===mBase.HARD||v===mBase.GRASS||v===mBase.WALL||v===mBase.PILLAR||v===mBase.LOCK||v===mBase.SECRET;};
const porteOuverte=(x,y)=>(ET.G.px===x&&ET.G.py===y)||!!(mFaune.beastAt(x,y)||mFaune.animalAt(x,y));
function line(x0,y0,x1,y1){const p=[];let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,e=dx+dy;
  for(;;){p.push([x0,y0]);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}return p;}
function los(x0,y0,x1,y1){const p=line(x0,y0,x1,y1);for(let i=1;i<p.length-1;i++)if(opaque(p[i][0],p[i][1]))return false;return true;}
// Capteur de la foreuse (elle seule) : la case juste derrière un obstacle à la vue (montagne, herbes hautes) est aperçue
// en mode souvenir — terrain affiché assombri, sans les créatures. Les ennemis, eux, ne voient pas à travers.
function peekBehind(x0,y0,x1,y1){const p=line(x0,y0,x1,y1),n=p.length;if(n<3)return false;
  for(let i=1;i<n-2;i++)if(opaque(p[i][0],p[i][1]))return false;
  const o=ET.G.t[mBase.idx(p[n-2][0],p[n-2][1])];if(mBase.bati(o)||o===mBase.DOOR)return false;   // le capteur ne devine rien derrière un mur bâti ou une porte
  return opaque(p[n-2][0],p[n-2][1]);}
/* Les murs qui bordent une case en vue sont vus eux aussi (26 novembre 2026). Une seule ligne de visée ne les atteint
   pas : celle qui va du capteur au mur longeant un couloir passe par d'autres murs, si bien qu'on remontait un couloir
   entre deux parois noires. Dès qu'on voit le sol d'une case, on voit ce qui la borde. */
function computeFOV(){ET.vis=new Uint8Array(ET.W*ET.H);const r=ET.G.st.capteur,px=ET.G.px,py=ET.G.py,clairs=[];
  for(let y=py-r;y<=py+r;y++)for(let x=px-r;x<=px+r;x++){if(x<0||y<0||x>=ET.W||y>=ET.H)continue;if((x-px)**2+(y-py)**2>r*r+r)continue;
    if(los(px,py,x,y)){ET.vis[mBase.idx(x,y)]=1;ET.G.seen[mBase.idx(x,y)]=1;if(!opaque(x,y))clairs.push(x,y);}
    else if(peekBehind(px,py,x,y))ET.G.seen[mBase.idx(x,y)]=1;}
  for(let k=0;k<clairs.length;k+=2){const x=clairs[k],y=clairs[k+1];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;
      if((!dx&&!dy)||nx<0||ny<0||nx>=ET.W||ny>=ET.H)continue;
      const j=mBase.idx(nx,ny);if(ET.vis[j]||!opaque(nx,ny)||(ET.G.fum&&ET.G.fum[j]))continue;   // la fumée n'est pas un mur
      ET.vis[j]=1;ET.G.seen[j]=1;}}
  if(ET.G.animals)for(const a of ET.G.animals)if(ET.vis[mBase.idx(a.x,a.y)]&&!ET.G.fauna.includes(a.sp)){ET.G.fauna.push(a.sp);if(typeof mJournal.jnVu==='function')mJournal.jnVu('puce');const sp=mDEspeces.SPECIES[a.sp];
    mGeneration.sayMore(`Nouvelle espèce observée : ${sp.n} (pas ${mFaune.motDuree(sp.dpas)}, coup ${mFaune.motDuree(sp.dcoup)}).`,'info');mSons.SFX.chirp();}
  mArtefacts.antVis();   // les antennes allumées tiennent leur zone en vue
  if(ET.G.beasts){if(typeof ET.G.beastSeen!=='object'||!ET.G.beastSeen)ET.G.beastSeen={};
    for(const b of ET.G.beasts){if(ET.G.beastSeen[b.sp]||!ET.vis[mBase.idx(b.x,b.y)]||mFaune.beastCache(b))continue;ET.G.beastSeen[b.sp]=true;const sp=mDEspeces.BEASTS[b.sp];if(typeof mJournal.jnVu==='function')mJournal.jnVu(sp.key);
    mGeneration.sayMore(`Ennemi repéré : ${sp.n} (pas ${mFaune.motDuree(sp.dpas)}, coup ${mFaune.motDuree(sp.dcoup)}, ${mGeneration.pvDe(sp)} PV).`,'warn');mSons.SFX.roar();}}
  for(const s of ET.G.sites)if(ET.vis[mBase.idx(s.x,s.y)]&&!s.seen){s.seen=true;mSons.SFX.spot();mGeneration.say(`Site ${s.id} repéré.`,'info');}
  if(typeof mJournal.jnSync==='function')mJournal.jnSync();   // journal de bord : objets et hacks connus, une fois par battement (14k)
  if(typeof mHistoire.n1Vue==='function')mHistoire.n1Vue();     // journal de la foreuse au niveau 1 : contact, épaves, structures, dépôt (14l)
}

/* ---------- Portée de discrétion (13 novembre 2026) ----------
   Un seul rayon, celui de la foreuse, le même pour tous les ennemis : dans ce rayon et en ligne de vue, un ennemi
   qui ne vous a pas repéré a NOTICE de chance par tour de vous remarquer. Un ennemi déjà en chasse vous garde en vue
   jusqu'à HUNT_MULT fois ce rayon (2 ×) ; au-delà il se rabat sur votre dernière position connue, fouille, puis oublie.
   Hors du rayon mais encore dans la bande de chasse, il a LOSE_TRACK par tour de perdre votre trace (les 3 % de Brogue) :
   il garde la dernière position connue et s'y rend, mais ne vous suit plus de loin — il doit vous remarquer de nouveau
   (NOTICE) à l'intérieur du rayon. Marqué par o.lost, remis à zéro dès qu'il vous revoit ou qu'il oublie.
   Calcul, dans cet ordre : base, ×1,5 en brisant une paroi, ÷2 en attendant sur place, ÷2 sur des herbes basses
   (arrondi au supérieur à chaque division), −1 par 2 parois adjacentes, arrondi au supérieur (rocher ou montagne), au plus −4, plancher STEALTH_MIN. */
// courir s'entend : + 2 cases de portée
ET.STEALTH_BASE=10;const NOTICE=.25,HUNT_MULT=2,STEALTH_MIN=2,DIG_MULT=1.5,LOSE_TRACK=.03,SPRINT_NOISE=2;
try{const s=+localStorage.getItem('np-stealth');if(s>=2&&s<=30)ET.STEALTH_BASE=s;}catch(e){}
function setStealthBase(v){ET.STEALTH_BASE=Math.max(2,Math.min(30,v|0));try{localStorage.setItem('np-stealth',ET.STEALTH_BASE);
  }catch(e){}mBase.touchLocal();}
ET.lastAct='move';                                   // ce que la foreuse vient de faire : 'move', 'wait', 'dig' ou 'tir' (aussi bruyant que le forage)
ET.lastRun=false;                                     // ce pas a-t-il été couru ? (portée de discrétion + SPRINT_NOISE)
// retrait maximal dû aux parois adjacentes (−2 depuis le 18 novembre 2026 ; −4 avant)
const WALL_MAX=2;
// flat : sur des herbes basses ; walls : parois adjacentes (0 à 8) : retrait = parois ÷ 2 arrondi au supérieur, au plus WALL_MAX
function stealthCalc(base,act,flat,walls,run,dm){
  let r=base;
  if(act==='dig'||act==='tir')r=Math.ceil(r*(dm||DIG_MULT));   // dm : hack SOURDINE (digMult, 14g) ; tir : tirMult (14m), forage et tir silencieux
  if(act==='wait')r=Math.ceil(r/2);
  if(flat)r=Math.ceil(r/2);                           // herbes basses : couvert
  r=Math.max(STEALTH_MIN,r-Math.min(Math.ceil(walls/2),WALL_MAX));
  return r+(run?SPRINT_NOISE:0);}                      // la course s'entend : + 2, après tout le reste
function stealthRange(act){
  let walls=0;for(const [dx,dy] of mBase.DIRS){const x=ET.G.px+dx,y=ET.G.py+dy;if(x<0||y<0||x>=ET.W||y>=ET.H)continue;const v=ET.G.t[mBase.idx(x,y)];
    if(v===mBase.ROCK||v===mBase.MOUNT||mBase.bati(v))walls++;}
  return stealthCalc(Math.max(STEALTH_MIN,ET.STEALTH_BASE+(ET.G.st.dis||0)),act,ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.FLAT,walls,ET.lastRun,act==='tir'&&typeof mTir.tirMult==='function'?mTir.tirMult():typeof mHacks.digMult==='function'?mHacks.digMult():DIG_MULT);}
function turnStealth(){ET.G.stealth=stealthRange(ET.lastAct);}

/* ---------- Horloge (13 novembre 2026, horloge par créature le 25 novembre 2026) ----------
   Le temps ne se compte pas en tours mais en unités : chaque action a une durée (100 = l'allure de base).
   **Chaque créature a son horloge** : `o.pret` est l'instant où elle pourra agir. Quand elle agit, l'effet est
   immédiat, puis elle est occupée pendant la durée de son action — un pas (`dpas` de l'espèce, allongé par le
   terrain) ou un coup (`dcoup`). Le temps avance jusqu'au plus proche des deux prochains instants : la créature
   prête la première, ou le prochain battement. Rien n'est arrondi ni perdu : le reste de temps d'une action se
   reporte tout seul sur l'action suivante. Une créature rapide vient donc au contact et frappe pendant une seule
   action de la foreuse, et un coup de 50 frappe deux fois par battement.
   Restent calés sur le battement, toutes les TICK unités : la détection et la perte de trace, la recharge
   d'énergie, la durée des effets (étourdi, glu, mèche d'une mine), les soins du Soudeur et les machines.
   Égalités : le battement passe avant une créature prête au même instant (la détection avant l'action), et la
   foreuse passe avant une créature prête à l'instant même où son action à elle se termine.
   Durée d'un pas de la foreuse = DUR.pas × 5 ÷ VIT × terrain (SLOW) × 0,5 en course. */
const TICK=100;
const DUR={pas:100,coup:100,forage:100,attente:100};   // durée de chaque action ; un équipement pourra les modifier
const PALIERS=[50,75,100,150,200];                     // les durées des créatures s'écrivent sur ces paliers (voir 03-tuiles)
const SLOW={[mBase.LIQ]:2,[mBase.DEEP]:2};                          // terrains lents : toute eau ×2 (28 novembre 2026 ; avant, eau peu profonde ×1,5)
const SPRINT_COST=mDNiveaux.REGLES.COURSE_ENERGIE,SPRINT_MULT=.5;                     // course : énergie par pas, et durée du pas multipliée
const WAIT_REGEN=2;                                     // attendre sur place : recharge d'énergie multipliée
const slowOf=(v,swim)=>swim?1:(SLOW[v]||1);             // les nageurs (crabos) ne sont pas ralentis par l'eau
/* La foreuse compte comme les créatures depuis le 26 novembre 2026 : deux durées, le pas et le coup, en base 100.
   G.st.pas et G.st.coup sont des modificateurs que l'équipement ajoute ou retire — négatif, c'est plus rapide.
   Avant, le pas se réglait par une VIT en base 5 (durée = 100 × 5 ÷ VIT) : deux unités pour une même chose. */
const coupDur=()=>Math.max(25,DUR.coup+(ET.G.st.coup||0));   // une arme peut allonger ou raccourcir le coup (14-inventaire)
const robotPas=()=>Math.max(25,DUR.pas+(ET.G.st.pas||0));    // un accessoire ou une armure peut alourdir ou alléger le pas
// englué : pas deux fois plus longs
function stepDur(v,run){return robotPas()*slowOf(v)*(run?SPRINT_MULT:1)*(ET.G.eff&&ET.G.eff.glu>0?2:1);}
// Une créature qui pousse une porte à portée de vue s'entend (19 novembre 2026) : on compare les portes occupées avant et après le battement.
function portesPrises(){const s=new Set();for(const l of [ET.G.animals,ET.G.beasts])for(const o of l||[]){const i=mBase.idx(o.x,o.y);
  if(ET.G.t[i]===mBase.DOOR)s.add(i);}return s;}
function portesBruit(av){for(const i of portesPrises())if(!av.has(i)&&ET.vis[i]){mSons.SFX.porte(.6);return;}}
/* Le temps passe : on déroule, dans l'ordre des instants, les actions des créatures et les battements du monde qui
   tombent pendant la durée d de l'action de la foreuse. G.bat porte l'instant du prochain battement. */
const TIR_GEL=320;   // ms : durée d'un trait ennemi à l'écran avant que la suite ne se montre
function pass(d,wait){const fin=(ET.G.time||0)+d;if(!ET.VUE_GARDE)mRendu.vueReset();ET.VUE_GARDE=false;
  if(ET.G.bat==null)ET.G.bat=(ET.G.time||0)+TICK;
  let garde=0;
  while(!ET.G.over&&garde++<4000){
    const c=mFaune.prochaineCreature(),tc=c?c.pret:Infinity,
      batOk=ET.G.bat<=fin+1e-6,                            // le battement qui tombe au bout de l'action compte, lui
      creOk=tc<fin-1e-6;                                // mais la foreuse joue avant une créature prête au même instant
    if(!batOk&&!creOk)break;
    const nt=ET.nTirsVus;
    if(creOk&&(!batOk||tc<ET.G.bat)){ET.G.time=tc;mFaune.creatureJoue(c);}   // une créature agit sur son horloge
    else{ET.G.time=ET.G.bat;ET.G.bat+=TICK;ACC.battement(wait);}    // le battement du monde (égalité : il passe d'abord)
    if(ET.nTirsVus!==nt)mRendu.vueGel(TIR_GEL);}   // un tir ennemi vu : personne d'autre ne bouge tant que le trait luit (10-rendu)
  ET.G.time=fin;ET.FX_DEC=0;
  if(!ET.G.over)turnStealth();}                            // une action rapide peut ne faire battre personne : la portée affichée reste juste
function battement(wait){if(wait)drift(true);const av=portesPrises();mFaune.animalsAct();mFaune.beastsAct();if(typeof mTir.tirTick==='function')mTir.tirTick();mMachines.machTick();
  portesBruit(av);mFaune.effTick();mFaune.regen(wait);mBatiments.chercheSecrets(wait);}   // la foreuse cherche les portes dérobées à chaque battement (07b)
function toggleSprint(){if(!ET.G||ET.G.over)return;
  if(!ET.G.sprint&&ET.G.st.energie<mFaune.coutE(SPRINT_COST)){mGeneration.say(`Énergie insuffisante pour courir (${Math.floor(ET.G.st.energie)}/${SPRINT_COST}).`,'warn');
    mSons.SFX.blocked();ACC.render();return;}
  ET.G.sprint=!ET.G.sprint;ET.G.sprint?mSons.SFX.motorOn():mSons.SFX.motorOff();
    mGeneration.say(ET.G.sprint?`Course : deux fois plus vite, ${SPRINT_COST} d’énergie par pas, et ${SPRINT_NOISE} cases de discrétion en plus.`:''+ET.NOM_FOREUSE+' reprend la marche.','info');ACC.render();}

/* ---------- Déplacement ---------- */
const siteAt=(x,y)=>ET.G.sites.find(s=>s.x===x&&s.y===y);
// Dérive dans l'eau profonde : seulement quand la foreuse attend (un pas, lui, est dévié au moment même : DEEP_MISS)
function drift(wait){if(!wait)return;
  if(ET.G.t[mBase.idx(ET.G.px,ET.G.py)]!==mBase.DEEP)return;
  const k=mBase.rnd(0,7),[dx,dy]=mBase.DIRS[k],nx=ET.G.px+dx,ny=ET.G.py+dy,v=ET.G.t[mBase.idx(nx,ny)];
  if(v===mBase.ROCK||v===mBase.MOUNT||v===mBase.CHASM||mBase.bati(v)||!mGeneration.diagOk(ET.G.px,ET.G.py,dx,dy)||mFaune.beastAt(nx,ny)||mFaune.animalAt(nx,ny)){mSons.SFX.thud();
    mGeneration.sayMore(`Le courant plaque le robot contre un obstacle (${mBase.DIRN[k]}).`,'warn');return;}
  ET.G.px=nx;ET.G.py=ny;ET.G.lastDir=null;if(v===mBase.GRASS)ET.G.t[mBase.idx(nx,ny)]=mBase.FLAT;
  mSons.SFX.drift();mGeneration.sayMore(`Eau profonde : le courant entraîne le robot vers ${['l’est','l’ouest','le sud','le nord','le sud-est','le nord-est','le sud-ouest','le nord-ouest'][k]}.`,'warn');
}
const DEEP_MISS=.5;   // eau profonde : chance qu'un pas parte dans une autre direction, tirée au hasard
function tryMove(dx,dy){if(ET.PHASE)return;   // foreuse démontée : elle ne marche pas tant qu'elle n'est pas reformée
  if(ET.G.over||ET.drilling)return;ET.lastAct='move';ET.lastRun=false;let nx=ET.G.px+dx,ny=ET.G.py+dy;if(nx<0||ny<0||nx>=ET.W||ny>=ET.H)return;
  let v=ET.G.t[mBase.idx(nx,ny)];
  ET.G.face=dx>0?'r':dx<0?'l':dy>0?'d':'u';
  if(!mGeneration.diagOk(ET.G.px,ET.G.py,dx,dy)){mGeneration.say('Coin de paroi : pas de passage en diagonale.');mSons.SFX.blocked();ACC.render();return;}
  if(ET.G.balises&&mObjets.baliseAt(nx,ny)){mGeneration.say('Une balise posée barre le passage.');mSons.SFX.blocked();ACC.render();return;}   // 23 novembre 2026
  const bz=mFaune.beastAt(nx,ny);
  // surprise : ne vous a pas repéré
  if(bz){const sp=mDEspeces.BEASTS[bz.sp];ET.G.turn++;ET.G.msg=null;mFaune.engage();mObjets.camoCasse();bz.leurre=0;
    /* frappé, il oublie la balise */const sur=!(bz.hunt>0)&&!mFaune.ouvrAlerte(bz),cr=sur||mFaune.roll((ET.G.st.crit??5)+mObjets.critBonus());
    mFaune.ouvrAttaque(bz);   // une ferrailleuse frappée : tout son groupe quitte l'ouvrage (coup par surprise si elle travaillait)
    {const ch=mFaune.hitChance(mFaune.robotPre(),sp.def+mFaune.terrModDe(sp,nx,ny));if(!sur&&!mFaune.roll(ch)){if(!bz.hunt)mFaune.alerte(bz);bz.hunt=1;mFaune.spot(bz);
      ACC.addFx({kind:'lunge',robot:true,dx,dy,dur:180});ACC.addFx({kind:'num',x:nx,y:ny,txt:'0',col:'#8aa9a2',dur:750});
      mGeneration.say(`${ET.NOM_FOREUSE} rate ${mFaune.leNom(sp)} (${ch} %).`);mSons.SFX.whoosh();pass(coupDur());computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}}
    const dm=mFaune.robotDeg()*(cr?mBase.CRIT_X:1);bz.hp-=dm;if(!bz.hunt&&bz.hp>0)mFaune.alerte(bz);bz.hunt=1;mFaune.spot(bz);
      ACC.addFx({kind:'num',x:nx,y:ny,txt:'-'+dm+(cr?'!':''),col:cr?ET.PAL['1']:ET.PAL['3'],dur:cr?1000:750});
      if(cr){ACC.addFx({kind:'shake',amp:6,dur:220});mSons.SFX.crit();}
    ACC.addFx({kind:'lunge',robot:true,dx,dy,dur:180});ACC.addFx({kind:'flash',beast:bz,dur:180});if(bz.hp<=0)ACC.addFx({kind:'shake',amp:4,dur:200});
    const tag=sur?'Coup par surprise ! ':cr?'Coup critique ! ':'';
    if(bz.hp<=0){ET.G.beasts.splice(ET.G.beasts.indexOf(bz),1);mFaune.bleed(bz.x,bz.y);mObjets.butinMort(bz);
      mGeneration.say(`${tag}${ET.NOM_FOREUSE} abat ${mFaune.leNom(sp)}.`,'good');mSons.SFX.break();}
    else{mGeneration.say(`${tag}${ET.NOM_FOREUSE} percute ${mFaune.leNom(sp)} : −${dm} PV (${bz.hp}/${mGeneration.pvMax(bz,sp)}).`,'warn');mSons.SFX.coup();}
    pass(coupDur());computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}
  const an=mFaune.animalAt(nx,ny);
  if(an){const sp=mDEspeces.SPECIES[an.sp];ET.G.turn++;ET.G.msg=null;mFaune.engage();mObjets.camoCasse();const sur=!an.aware,cr=sur||mFaune.roll((ET.G.st.crit??5)+mObjets.critBonus());mFaune.ouvrAttaque(an);
    {const ch=mFaune.hitChance(mFaune.robotPre(),sp.def+mFaune.terrModDe(sp,nx,ny));if(!sur&&!mFaune.roll(ch)){an.aware=1;an.enraged=true;mFaune.spot(an);
      ACC.addFx({kind:'lunge',robot:true,dx,dy,dur:180});ACC.addFx({kind:'num',x:nx,y:ny,txt:'0',col:'#8aa9a2',dur:750});
      mGeneration.say(`${ET.NOM_FOREUSE} rate ${mFaune.leNom(sp)} (${ch} %).`);mSons.SFX.whoosh();pass(coupDur());computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}}
    const dm=mFaune.robotDeg()*(cr?mBase.CRIT_X:1),tag=sur?'Coup par surprise ! ':cr?'Coup critique ! ':'';an.hp=(an.hp??mGeneration.pvDe(sp))-dm;
      ACC.addFx({kind:'num',x:nx,y:ny,txt:'-'+dm+(cr?'!':''),col:cr?ET.PAL['1']:ET.PAL['3'],dur:cr?1000:750});
      if(cr){ACC.addFx({kind:'shake',amp:6,dur:220});mSons.SFX.crit();}ACC.addFx({kind:'lunge',robot:true,dx,dy,dur:180});
    if(an.hp<=0){ET.G.animals.splice(ET.G.animals.indexOf(an),1);mFaune.bleed(an.x,an.y);if(typeof ACC.jnDetruit==='function')ACC.jnDetruit(an,0);mGeneration.say(`${tag}${ET.NOM_FOREUSE} écrase ${mFaune.leNom(sp)}.`,'warn');mSons.SFX.squish();}
    else{if(!an.aware)mFaune.alerte(an);an.aware=1;an.enraged=true;mFaune.spot(an);mGeneration.say(`${tag}${ET.NOM_FOREUSE} heurte ${mFaune.leNom(sp)}.`);mSons.SFX.coup();}
   pass(coupDur());computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}
  // Bloqueur (22 novembre 2026)
  {const bl=mObjets.tenuPar();
    if(bl){mGeneration.say(`${mFaune.LeNom(mDEspeces.BEASTS[bl.sp])} tient ${ET.NOM_FOREUSE} : impossible de bouger tant qu’il n’est pas détruit ou étourdi.`,'warn');
    mSons.SFX.blocked();ACC.render();return;}}
  if(v===mBase.CHASM){mGeneration.say('Gouffre : passage impossible.');mSons.SFX.blocked();ACC.render();return;}
  if(v===mBase.SHIP){mGeneration.say(mAstroport.epaveA(mBase.idx(nx,ny))?'COQUE D’ÉPAVE. ALLIAGE NON FORABLE.':'Coque du vaisseau : indestructible.');mSons.SFX.blocked();ACC.render();return;}
  if(v===mBase.HARD){mGeneration.say('Roche dure : '+ET.NOM_FOREUSE+' ne l’entame pas. Seule une charge sismique en vient à bout.');mSons.SFX.blocked();ACC.render();return;}
  if(v===mBase.LOCK){const i=mBase.idx(nx,ny);
    if(!mInventaire.nbCles()){mGeneration.say('Porte verrouillée : il faut une clé.');mSons.SFX.blocked();ACC.render();return;}
    mInventaire.invTake(ET.G.inv.findIndex(o=>o.k==='cle'));mInventaire.sacFix();ET.SAC_H='';ET.G.t[i]=mBase.DOOR;ET.G.turn++;ET.G.msg=null;mSons.SFX.serrure();
      mGeneration.say('La clé tourne dans la serrure : la porte est ouverte.','good');pass(DUR.wait||100);computeFOV();ACC.render();return;}
  if(mMachines.machTuile(v)){if(mMachines.machBump(nx,ny,dx,dy)!=='go')return;v=ET.G.t[mBase.idx(nx,ny)];}
  if(v===mBase.ANTENNA){mArtefacts.antenneUse(mBase.idx(nx,ny));return;}
  if(v===mBase.TERMINAL){mArtefacts.terminalUse(mBase.idx(nx,ny));return;}
  if(v===mBase.MACHINE){mGeneration.say('Machine hors d’usage : elle barre le passage. Une charge sismique la réduirait en gravats.');mSons.SFX.blocked();ACC.render();return;}
  if(mBase.bati(v)||v===mBase.VITRE){mGeneration.say((v===mBase.PILLAR?'Pilier':v===mBase.VITRE?'Mur vitré':'Mur bâti')+' : '+ET.NOM_FOREUSE+' ne l’entame pas. Seule une charge sismique l’ouvre.');
    mSons.SFX.blocked();ACC.render();return;}
  if(v===mBase.ROCK||v===mBase.MOUNT){
    if(nx===0||ny===0||nx===ET.W-1||ny===ET.H-1){mGeneration.say('Bord de la carte : roche impossible à briser.');mSons.SFX.blocked();ACC.render();return;}
    if(!mFaune.spend())return;
    ET.lastAct='dig';mObjets.camoCasse();                       // briser une paroi fait du bruit : portée de discrétion ×1,5
    const i=mBase.idx(nx,ny),hp=2;ET.G.dmg=ET.G.dmg||{};const hits=(ET.G.dmg[i]||0)+1;ET.G.turn++;ET.G.msg=null;
    {const brk=hits>=hp;ACC.addFx({kind:'lunge',robot:true,dx,dy,dur:180});}
    if(hits>=hp){delete ET.G.dmg[i];ET.G.t[i]=mBase.RUBBLE;mSons.SFX.break();
      mGeneration.say(v===mBase.ROCK?'Rocher brisé : il ne reste que des gravats.':'La paroi cède : passage ouvert.','good');
      if(ET.G.ore&&ET.G.ore[i]&&!mGeneration.oreSol(ET.G.ore[i])){const l=mGeneration.oreLv(ET.G.ore[i]),mt=mGeneration.oreMat(ET.G.ore[i]);ET.G.ore[i]=(mt?'m':'')+'sol'+l;mGeneration.sayMore(mt?['','Un peu de Matière {µ} tombe au sol.','De la Matière {µ} tombe au sol.','Un gros bloc de Matière {µ} tombe au sol.'][l]:['','De petits éclats de métal tombent au sol.','Des éclats de métal tombent au sol.','De gros éclats de métal tombent au sol.'][l],'info');}}
    else{ET.G.dmg[i]=hits;mSons.SFX.crack();
      mGeneration.say(v===mBase.ROCK?''+ET.NOM_FOREUSE+' frappe le rocher : il se fissure.':`${ET.NOM_FOREUSE} attaque la montagne : fissure ${hits}/${hp-1}.`,'warn');}
    pass(DUR.forage);computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}
  // eau profonde : une fois sur deux, le courant emporte le pas dans une autre direction au hasard
  if(ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.DEEP&&Math.random()<DEEP_MISS){const o=mBase.DIRS.map((d,k)=>k).filter(k=>mBase.DIRS[k][0]!==dx||mBase.DIRS[k][1]!==dy),
    k=o[mBase.rnd(0,o.length-1)],[ex,ey]=mBase.DIRS[k],ax=ET.G.px+ex,ay=ET.G.py+ey,av=ET.G.t[mBase.idx(ax,ay)];
    const dirs=['l’est','l’ouest','le sud','le nord','le sud-est','le nord-est','le sud-ouest','le nord-ouest'];
    if(ax<1||ay<1||ax>=ET.W-1||ay>=ET.H-1||mGeneration.blocks(av)||!mGeneration.diagOk(ET.G.px,ET.G.py,ex,ey)||mFaune.beastAt(ax,ay)||mFaune.animalAt(ax,ay)){ET.G.turn++;ET.G.msg=null;mSons.SFX.thud();
      mGeneration.say(`Eau profonde : le courant plaque ${ET.NOM_FOREUSE} contre un obstacle (${dirs[k]}).`,'warn');pass(DUR.pas);computeFOV();ACC.render();
        if(ET.G.over&&ET.G.over.dead)ACC.dead();return;}
    dx=ex;dy=ey;nx=ax;ny=ay;v=av;ET.G.face=dx>0?'r':dx<0?'l':dy>0?'d':'u';mSons.SFX.drift();
      ET.G.devMsg=`Eau profonde : le courant dévie ${ET.NOM_FOREUSE} vers ${dirs[k]}.`;}
  {const oi=mBase.idx(ET.G.px,ET.G.py),ov=ET.G.t[oi],dk=mBase.DIRS.findIndex(d=>d[0]===dx&&d[1]===dy);
    if(ov!==mBase.LIQ&&ov!==mBase.DEEP&&ov!==mBase.BRIDGE&&ov!==mBase.DECK){ET.G.tracks=ET.G.tracks||{};ET.G.tracks[oi]={t:ET.G.turn+1,i:ET.G.lastDir??dk,o:dk};}ET.G.lastDir=dk;}
  // course : chaque pas coûte SPRINT_COST d'énergie et dure moitié moins ; à sec, la foreuse reprend la marche
  let run=false;if(ET.G.sprint){const sc=mFaune.coutE(SPRINT_COST);if(ET.G.st.energie>=sc){ET.G.st.energie-=sc;run=true;}else{ET.G.sprint=false;mSons.SFX.motorOff();
    ET.G.devMsg=(ET.G.devMsg?ET.G.devMsg+' ':'')+'Énergie insuffisante : '+ET.NOM_FOREUSE+' reprend la marche.';}}
  ET.lastRun=run;
  const doorway=(ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.DECK)!==(v===mBase.DECK);   // passage de la porte du vaisseau
  ET.G.px=nx;ET.G.py=ny;ET.G.turn++;ET.G.dist++;ET.G.msg=null;if(ET.G.devMsg){mGeneration.say(ET.G.devMsg,'warn');ET.G.devMsg=null;}
  if(v===mBase.GRASS){ET.G.t[mBase.idx(nx,ny)]=mBase.FLAT;mSons.SFX.grass();}else if(v===mBase.FLAT)mSons.SFX.grass();
  if(v===mBase.LIQ)mSons.SFX.water();else if(v===mBase.DEEP)mSons.SFX.deep();else mSons.SFX.step();
  if(run)mSons.SFX.motor();
  if(doorway){mSons.SFX.door();mGeneration.say(v===mBase.DECK?'La porte du vaisseau s’ouvre : '+ET.NOM_FOREUSE+' rentre dans la soute.':'La porte du vaisseau s’ouvre : '+ET.NOM_FOREUSE+' sort.','info');}
  pass(stepDur(v,run));
  if(ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.DOOR)mSons.SFX.porte();   // la foreuse pousse une porte
  {const ci=mBase.idx(ET.G.px,ET.G.py);if(ET.G.cles&&ET.G.cles[ci]){delete ET.G.cles[ci];ET.G.items=ET.G.items||{};(ET.G.items[ci]=ET.G.items[ci]||[]).push('cle');
    ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'clé',col:ET.PAL['1'],dur:900});
    /* la clé est un objet : elle est ramassée avec les autres, juste après (invPickup) */}}
  {const oi=mBase.idx(ET.G.px,ET.G.py);if(ET.G.ore&&ET.G.ore[oi]&&mGeneration.oreSol(ET.G.ore[oi])){const l=mGeneration.oreLv(ET.G.ore[oi]),mt=mGeneration.oreMat(ET.G.ore[oi]);delete ET.G.ore[oi];
    if(mt){mBase.matierePlus(mGeneration.ORE_PV[l]);ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'+'+mGeneration.ORE_PV[l],col:ET.PAL['1'],dur:750});
      mGeneration.sayMore(`Matière {µ} récupérée : +${mGeneration.ORE_PV[l]} (réserve : ${ET.G.st.matiere}).`,'good');mSons.SFX.spot();}
    else{   // les éclats de métal donnent du fuel (28 novembre 2026 ; du 16 au 28 novembre : vie et énergie)
    const st=ET.G.st;mFaune.fuelInit(st);const g=mFaune.fuelPose(st,st.fuel+mDNiveaux.REGLES.FUEL_ECLATS[l]);
    ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'+'+g,col:ET.PAL['3'],dur:750});   // couleur du fuel, comme sa jauge
    if(!st.fuelVu){st.fuelVu=1;mGeneration.sayMore('MÉTAL ASSIMILÉ : CONVERTI EN FUEL. SOURCE CONFIRMÉE.','good');}
    mGeneration.sayMore(`ÉCLATS DE MÉTAL : FUEL +${g}. RÉSERVE : ${Math.floor(st.fuel)}/${st.fuelMax}.`,'good');mSons.SFX.spot();}}}
  mInventaire.invPickup(true);
  const s=siteAt(ET.G.px,ET.G.py);
  if(s){if(!s.known)mSons.SFX.analyse();s.known=true;mGeneration.say('Site de forage détecté. [F] pour forer.','good');}
  computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();
}

/* ---------- Forage ---------- */
function waitTurn(){if(ET.PHASE)return;
  if(ET.G.over||ET.drilling||!mBase.$('overlay').hidden)return;ET.lastAct='wait';ET.lastRun=false;ET.G.turn++;ET.G.msg=null;
    if(!ET.REST)mGeneration.say(`Le robot attend : recharge ${WAIT_REGEN} fois plus vite (${+(ET.G.st.power/mFaune.POW_BASE*WAIT_REGEN).toFixed(1)}/t)`+
      (ET.G.st.fuel>0&&ET.G.st.vie<ET.G.st.vieMax?`, réparation +1 vie tous les ${mDNiveaux.REGLES.VIE_REPOS_BAT} battements.`:'.'));
  pass(DUR.attente,true);computeFOV();ACC.render();if(ET.G.over&&ET.G.over.dead)ACC.dead();
}
function askDrill(){
  if(ET.G.over||ET.drilling||!mBase.$('overlay').hidden)return;const s=siteAt(ET.G.px,ET.G.py);if(!s)return;
  if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();
  // 22 novembre 2026 : plus d'écran « FORAGE » intermédiaire, la descente en ASCII part tout de suite (il reste pour le dernier niveau, et en mouvement réduit)
  if((ET.G.niv||1)<mBase.NIV_MAX&&!mBase.reduced){ET.drilling=true;end(s);return;}
  mBase.$('overlay').hidden=false;drill(s);   // pas de confirmation (15 novembre 2026) : F fore tout de suite
}
function drill(s){ET.drilling=true;let k=0;const n=12;
  const step=()=>{mBase.$('card').innerHTML=`<div class="tag">Forage en cours · site ${s.id}</div><h2>FORAGE</h2><p class="prog">${'▮'.repeat(k)}${'·'.repeat(n-k)}</p>`;
    if(k<n){mSons.SFX.drill(k);k++;setTimeout(step,mBase.reduced?0:110);}else{mSons.SFX.done();end(s);}};step();}
// Mort : la foreuse explose (voir explode, rendu), puis « Déployer une nouvelle foreuse » : retour au niveau 1, intro comprise
// « FOREUSE DÉTRUITE » toujours en rouge, quelle que soit la palette (23 novembre 2026). Détruite pendant une descente (G.over.forage),
// l'explosion s'est jouée dans le puits : pas d'explosion sur la carte, et un fond noir plein cache le niveau.
function dead(){if(ET.SANS_FIN){if(ET.G.over)ET.G.over.boom=true;return;}if(ET.G.over.boom)return;ET.G.over.boom=true;if(typeof mHacks.heritageMort==='function')mHacks.heritageMort();   // hack HÉRITAGE (14g)
  if(typeof mHistoire.uniteMort==='function')mHistoire.uniteMort();   // l'unité suivante portera le numéro suivant (14l)
 if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();
  // à la mort, toutes les capsules se dévoilent dans l'inventaire (23 novembre 2026)
  let devoile=0;for(const k in mDObjets.CONSO)if(ACC.identifier(k))devoile++;
  if(devoile){mGeneration.say(''+ET.NOM_FOREUSE+' détruite, toutes les capsules se dévoilent.','warn');try{ACC.side();}catch(e){}}
  const carte=()=>{mBase.$('card').innerHTML=`<h2 class="huge mort">FOREUSE<br>DÉTRUITE</h2>
    <div class="upg one"><button id="again"><span>Déployer une nouvelle foreuse</span><b>▶</b></button><button id="quit"><span>Quitter</span><b>■</b></button></div>`;
    mBase.$('overlay').classList.toggle('noir',!!ET.G.over.forage);mBase.$('overlay').hidden=false;mBase.$('again').onclick=()=>{mSons.unlock();mSons.SFX.start();
      mBase.$('overlay').classList.remove('noir');ACC.deployer();};mBase.$('quit').onclick=()=>{mBase.$('overlay').classList.remove('noir');quitGame();};
      mBase.$('again').focus();};
  if(ET.G.over.forage)carte();else ACC.explode(carte);
}
// Quitter : une page ne peut pas fermer son onglet ; tout s'éteint (écran noir, son coupé), un bouton discret rallume le jeu
function quitGame(){mBase.$('overlay').hidden=true;mBase.$('off').hidden=false;try{if(ET.AC)ET.AC.suspend();}catch(e){}mBase.$('offOn').focus();}
mBase.$('offOn').onclick=()=>{mBase.$('off').hidden=true;try{if(ET.AC)ET.AC.resume();}catch(e){}mSons.unlock();mSons.SFX.start();mGeneration.nouvellePartie();};
/* Site foré. Au dernier niveau, le noyau est atteint et la partie est gagnée. Avant (21 novembre 2026), la
   cinématique de forage se joue et le niveau suivant commence. */
function end(s){
  ET.drilling=false;
  if((ET.G.niv||1)<mBase.NIV_MAX){mBase.$('overlay').hidden=true;mForage.descendre(ET.G.niv||1);return;
    }const bilan=`<div class="stats"><span>${ET.G.turn} tours · ${ET.G.dist} cases parcourues</span><span>Matière {µ} en réserve : ${ET.G.st.matiere||0}</span></div>`;
  ET.G.over={site:s.id,win:true};
  mBase.$('card').innerHTML=`<div class="tag">Site ${s.id} foré</div><h2>NOYAU<br>ATTEINT</h2>${bilan}<p>${ET.NOM_FOREUSE} a percé jusqu’au noyau de la planète.</p><button class="go" id="again">Nouvelle exploration</button>`;
  mBase.$('overlay').hidden=false;mBase.$('again').onclick=()=>{mGeneration.nouvellePartie();};mBase.$('again').focus();
}
return {opaque,porteOuverte,line,los,peekBehind,computeFOV,NOTICE,HUNT_MULT,STEALTH_MIN,DIG_MULT,LOSE_TRACK,SPRINT_NOISE,setStealthBase,WALL_MAX,stealthCalc,stealthRange,turnStealth,TICK,DUR,PALIERS,SLOW,SPRINT_COST,SPRINT_MULT,WAIT_REGEN,slowOf,coupDur,robotPas,stepDur,portesPrises,portesBruit,pass,toggleSprint,siteAt,drift,DEEP_MISS,waitTurn,askDrill,drill,quitGame,end};
});
