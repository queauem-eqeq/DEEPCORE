/* ---------- Faune ---------- */
const animalAt=(x,y)=>G.animals&&G.animals.find(a=>a.x===x&&a.y===y);
// Eau : depuis le 15 novembre 2026, TOUTES les créatures y entrent (avant : seuls les crabos). Les nageurs (swim) gardent leur avantage :
// eux seuls ne sont pas ralentis par l'eau (slowOf). L'argument swim encore passé à canWalk et distFrom est sans effet, il est ignoré.
/* Eau : trois rapports à l'eau selon l'espèce (16 novembre 2026 ; complété le 25 novembre 2026, voir eauLibre plus bas).
   - `nage` (crabos, brochon) : elles y vont naturellement, en chasse comme en errance ;
   - `sec` (cafar) : elles n'y mettent jamais une patte, même pour poursuivre ;
   - les autres (puce, mastok) : elles l'évitent, mais la traversent pour poursuivre la foreuse.
   Une créature déjà dans l'eau peut toujours en sortir, sinon elle y resterait coincée en cessant la poursuite.
   `swim` reste à part : il ne dit pas qui entre dans l'eau, mais qui n'y est pas ralenti (le crabos seul). */
const isWater=v=>v===LIQ||v===DEEP,canWalk=(v,mouille)=>!blocks(v)&&(mouille||!isWater(v));
const mouilleOk=(sp,o)=>!!sp.nage||(!sp.sec&&(o.hunt>0||!!o.aware||!!o.enraged||!!o.gue))||isWater(G.t[idx(o.x,o.y)]);
/* Trois familles face à l'eau (25 novembre 2026) :
   - terrestres (ni nage, ni aqua, ni vol) : elles ne naissent pas dans l'eau et n'y ont aucun point de patrouille ; elles y entrent
     pour poursuivre la foreuse, la franchissent en patrouille seulement quand aucun chemin à sec n'existe (o.gue, patBfs), et, calmes,
     regagnent la terre la plus proche (sortEau). Dans l'eau, elles subissent le ralentissement et le malus de défense ;
   - aquatiques (aqua) : elles ne naissent que dans l'eau et n'en sortent pas ; aucun malus d'eau ;
   - amphibies (nage sans aqua, le crabot) : l'eau et le sol se valent, pour naître comme pour patrouiller ; aucun malus d'eau.
   eauLibre dit qui échappe aux malus de l'eau (les volants aussi). */
const eauLibre=sp=>!!(sp.swim||sp.nage||sp.aqua||sp.vol);
const terrestre=sp=>!sp.nage&&!sp.aqua&&!sp.vol;
/* ---------- Horloge des créatures (25 novembre 2026) ----------
   Deux durées par espèce, en unités de temps comme pour la foreuse (100 = l'allure de base, voir l'horloge dans 09) :
   `dpas` pour un pas, `dcoup` pour un coup. **Plus petit, plus rapide.** Le terrain allonge le pas (eau peu profonde
   ×2, eau profonde ×2 : toute eau ×2 depuis le 28 novembre 2026) et jamais le coup ; les nageurs n'en souffrent pas. Avant, une seule VIT servait aux deux et
   un coup prenait toujours un battement : une créature rapide ne pouvait ni frapper en arrivant, ni frapper deux fois.
   Les tirs sur cadence (laser, glu) deviennent des coups : l'intervalle est dcoup, multiplié par sp.cadence pour la glu. */
const ficheDe=o=>(G.beasts&&G.beasts.includes(o))?BEASTS[o.sp]:SPECIES[o.sp];
// englué par le canon à glu (o.glu, 14m-tir) : pas et coups deux fois plus longs
const dpasDe=(o,sp)=>{sp=sp||ficheDe(o);
  return Math.max(10,(sp.dpas||100)*slowOf(G.t[idx(o.x,o.y)],eauLibre(sp))*(o.glu>0?TIR_GLU_X:1));};
const TIR_GLU_X=2;
const dcoupDe=(o,sp)=>Math.max(COUP_MIN,((sp||ficheDe(o)).dcoup||100))*(o&&o.glu>0?TIR_GLU_X:1);   // coup 100 au moins (07-generation)
// Le mot qui dit une durée, pour les fiches et le journal (plus petit, plus rapide), et la cadence : combien de
// gestes la créature fait pendant une action normale de la foreuse (100 unités).
const motDuree=d=>d<=50?'très rapide':d<=75?'rapide':d<=100?'normal':d<=150?'lent':'très lent';
const cadenceDe=d=>100/Math.max(10,d||100);
/* Les cartes de distance vers la foreuse, partagées par toutes les créatures qui agissent entre deux battements :
   la foreuse ne bougeant pas pendant son action, elles restent justes. Refaites quand elle a bougé, et à chaque
   battement (une explosion peut avoir changé le terrain). DC mémorise les cartes vers les derniers points connus. */
let DIST=null,DC={};
function distReset(){DIST=null;DC={};}
function distCarte(eau,vol){if(!DIST||DIST.px!==G.px||DIST.py!==G.py)DIST={px:G.px,py:G.py};
  const k=vol?'vol':eau?'eau':'sec';
  if(!DIST[k])DIST[k]=vol?distFromVol(G.px,G.py):robotDist(!!eau);
  return DIST[k];}
/* La créature prête le plus tôt. Son horloge est mise en route au besoin : une créature qui vient d'apparaître
   attend d'abord la durée d'un pas, pour qu'elle n'agisse pas gratuitement à l'instant même où elle naît (c'est
   aussi ce qui convertit une partie d'avant cette version, qui comptait en points de mouvement). */
function prochaineCreature(){if(!G||G.over)return null;let best=null;
  for(const l of [G.animals,G.beasts])for(const o of l||[]){
    if(o.pret==null)o.pret=(G.time||0)+dpasDe(o)*(.5+.5*(o.ph!=null?o.ph:Math.random()));
    if(!best||o.pret<best.pret)best=o;}
  return best;}
// Une créature agit, puis son horloge repart de la durée de ce qu'elle vient de faire.
function creatureJoue(o){const dur=(G.beasts&&G.beasts.includes(o))?beastJoue(o):animalJoue(o);
  o.pret=(G.time||0)+Math.max(10,dur||dpasDe(o));}
// pas d'attaque à travers un coin
const canHit=o=>Math.max(Math.abs(o.x-G.px),Math.abs(o.y-G.py))<=1&&diagOk(o.x,o.y,Math.sign(G.px-o.x),Math.sign(G.py-o.y));
// les puces n'entrent pas dans le champ d'un laser
const animalOk=(x,y,m)=>{if(x<1||y<1||x>=W-1||y>=H-1)return false;const v=G.t[idx(x,y)];
  return canWalk(v,m)&&!(G.lz&&G.lz[idx(x,y)])&&!(x===G.px&&y===G.py)&&!animalAt(x,y)&&!beastAt(x,y);};
/* Deux façons de peupler la carte (19 novembre 2026).
   - spawnGroupes : le jeu. Un budget de menace achète des groupes réglés dans Lab → Groupes (voir 06b-groupes).
   - spawnAnimals / spawnBeasts : effectifs par espèce lus dans LIFE. Ne sert plus qu'au banc de combat et aux mesures. */
/* ph : la phase de l'horloge de la créature, tirée au hasard, pour que des bêtes de la même espèce n'agissent pas
   toutes au même instant (prochaineCreature la convertit en o.pret au premier réveil). */
const newPuce=(x,y,gr)=>({sp:0,x,y,hp:pvDe(SPECIES[0]),ph:Math.random(),flee:0,dir:Math.random()<.5?1:-1,gr});
const newBeast=(sp,x,y,pack,gr)=>({sp,x,y,hp:pvDe(BEASTS[sp]),ph:Math.random(),hunt:0,dir:-1,pack,gr});
const puceSol=(x,y)=>{const v=G.t[idx(x,y)];
  return (v===GROUND||v===GRASS||v===FLAT)&&!animalAt(x,y)&&!beastAt(x,y)&&!(x===G.px&&y===G.py);};
function spawnAnimals(){G.animals=[];G.fauna=[];G.pool=[0];const n=LIFE.puce||0;
  for(let k=0,tries=0;k<n&&tries<n*300+500;tries++){const x=rnd(2,W-3),y=rnd(2,H-3);
    if(!puceSol(x,y)||Math.hypot(x-G.px,y-G.py)<SZ(10,4))continue;G.animals.push(newPuce(x,y,-1));k++;}
}
// Petit animal (la Puce) : une fois le robot repéré, il le suit à 2 ou 3 cases (recule au contact,
// se rapproche au-delà de 3). Quand un crabos chasse le robot à proximité, il passe à l'attaque.
const KEEP_MIN=1,KEEP_MAX=3;
const cheb=(a,x,y)=>Math.max(Math.abs(a.x-x),Math.abs(a.y-y));
function stepToward(a,dist,fits){chaseStep(a,dist,fits||animalOk);}
// Distance à la foreuse en traitant les autres créatures comme des obstacles (soi-même exclu)
function robotDistAvoid(self,tx=G.px,ty=G.py,mouille){const occ=new Uint8Array(W*H);
  for(const o of [...(G.beasts||[]),...(G.animals||[])])if(o!==self)occ[idx(o.x,o.y)]=1;
  const d=new Int16Array(W*H).fill(-1),q=[idx(tx,ty)];d[q[0]]=0;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;if(a<1||b<1||a>=W-1||b>=H-1)continue;
    const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||!canWalk(v,mouille)||occ[j])continue;d[j]=d[c]+1;q.push(j);}}
  return d;}
// Poursuite commune à tous les ennemis : avance par le plus court chemin ; si un autre ennemi bloque le passage,
// contourne l'obstacle (détour de 10 cases au plus) vers une case libre autour de la foreuse, pour attaquer à plusieurs
const DETOUR_MAX=10;
function chaseStep(o,dist,fits,tx=G.px,ty=G.py){const h=dist[idx(o.x,o.y)],cur=h<0?9999:h;let best=null,bv=cur;
  for(const[dx,dy]of DIRS){const nx=o.x+dx,ny=o.y+dy;if(!fits(nx,ny)||!diagOk(o.x,o.y,dx,dy))continue;const v=dist[idx(nx,ny)];
    if(v>=0&&v<bv){bv=v;best=[nx,ny,dx];}}
  if(!best&&cur>1){const d2=robotDistAvoid(o,tx,ty,mouilleOk(G.beasts&&G.beasts.includes(o)?BEASTS[o.sp]:SPECIES[o.sp],o)),
    h2=d2[idx(o.x,o.y)];
    if(h2>0&&h2<=cur+DETOUR_MAX){let b2=h2;
      for(const[dx,dy]of DIRS){const nx=o.x+dx,ny=o.y+dy;if(!fits(nx,ny)||!diagOk(o.x,o.y,dx,dy))continue;const v=d2[idx(nx,ny)];
        if(v>=0&&v<b2){b2=v;best=[nx,ny,dx];}}}}
  if(best){o.x=best[0];o.y=best[1];if(best[2])o.dir=best[2]>0?1:-1;return true;}return false;}
/* Mémoire des ennemis (10 novembre 2026) : un ennemi qui voit la foreuse retient sa position (o.mem) ; quand il ne la voit
   plus, il se dirige vers cette dernière position connue — celle de son groupe pour une bande de cafars (partagée entre
   membres). Arrivé, il fouille la zone pendant SEARCH_T battements, puis oublie et reprend son errance.
   Plus aucune connaissance de la position réelle de la foreuse sans la voir. */
/* Fouille (18 novembre 2026) : il ratisse la zone. Il se choisit un point accessible à une dizaine de cases du dernier
   endroit où il a vu la foreuse, s'y rend par le plus court chemin, puis en choisit un autre, pendant SEARCH_T
   battements. Les points sont toujours tirés autour de ce dernier point connu, jamais autour de lui : il tourne donc
   dans la zone au lieu de dériver. Avant le 18 novembre, il faisait 4 battements de pas au hasard et s'éloignait. */
const SEARCH_T=20,SEARCH_R=10,SEARCH_VAR=3;
/* Perte de trace (13 novembre 2026, les 3 % de Brogue) : une bête qui vous chasse hors du rayon de discrétion,
   mais encore dans la bande de chasse (HUNT_MULT ×), a LOSE_TRACK par tour de vous perdre. Elle garde alors sa
   dernière position connue et s'y rend, mais ne vous suit plus de loin : il lui faut vous remarquer de nouveau
   (NOTICE) à l'intérieur du rayon. Dans le rayon, elle ne vous perd jamais. */
function voitForeuse(o,chasse){
  // fumigène : personne ne voit la foreuse
  if(G.eff&&G.eff.fum>0)return false;
  // camouflage optique : vue seulement au contact (22 novembre 2026)
  if(G.eff&&G.eff.camo>0&&Math.max(Math.abs(o.x-G.px),Math.abs(o.y-G.py))>1)return false;
  const d=Math.hypot(o.x-G.px,o.y-G.py);
  const bruit=lastAct==='dig'||lastAct==='tir';                        // briser une paroi s'entend à travers les parois ; un tir aussi (28 novembre 2026)
  if(!bruit&&!los(o.x,o.y,G.px,G.py))return false;
  if(chasse&&!o.lost){
    if(!los(o.x,o.y,G.px,G.py))return false;
    if(d>G.stealth*HUNT_MULT)return false;
    if(d>G.stealth&&Math.random()<LOSE_TRACK){o.lost=1;return false;}   // perd la trace
    return true;}
  if(d<=G.stealth&&Math.random()<noticeCh()){o.lost=0;return true;}         // vous remarque (de nouveau)
  return false;}
// Petit « ! » au-dessus d'un ennemi qui vient de repérer la foreuse (15 novembre 2026) : seulement s'il est en vue
function alerte(o){if(vis[idx(o.x,o.y)])addFx({kind:'alerte',o,dur:900});}
function spot(o){o.mem=[G.px,G.py];o.search=0;o.stuck=0;o.lost=0;o.sg=null;const dx=Math.sign(G.px-o.x);if(dx)o.dir=dx;}
/* Chance qu'un ennemi calme vous remarque ce tour-ci (affichée au survol) : plate dans la portée de
   discrétion et en ligne de vue, nulle au-delà. Voir la portée de discrétion dans 09. */
function detectChance(o){return (Math.hypot(o.x-G.px,o.y-G.py)<=(G.stealth||STEALTH_BASE)&&(lastAct==='dig'||lastAct==='tir'||los(o.x,o.y,G.px,G.py)))?Math.round(noticeCh()*100):0;}
function forget(o){o.mem=null;o.search=0;o.stuck=0;o.lost=0;o.sg=null;}
// un pas vers la dernière position connue ; renvoie false quand il faut passer à la fouille
function seekStep(o,fits,DC,m){const [mx,my]=o.mem,k=mx+','+my+','+(m?1:0),d=DC[k]||(DC[k]=distFrom(mx,my,m)),h=d[idx(o.x,o.y)];
  // la foreuse a disparu derrière une porte : il vient jusque dans l'embrasure, ce qui l'ouvre et lui rend la vue
  if(h<0){forget(o);return false;}if(h<=(G.t[idx(mx,my)]===DOOR?0:1)){o.search=SEARCH_T;return false;}
  if(chaseStep(o,d,fits,mx,my)){o.stuck=0;return true;}if(++o.stuck>2)o.search=SEARCH_T;return false;}
// un point à fouiller : accessible depuis le dernier point connu, à SEARCH_R cases environ de lui, et pas là où il est déjà
function searchGoal(o,fits,DC,m){const [mx,my]=o.mem,k=mx+','+my+','+(m?1:0),d=DC[k]||(DC[k]=distFrom(mx,my,m));
  for(let t=0;t<20;t++){const a=Math.random()*Math.PI*2,r=SEARCH_R+rnd(-SEARCH_VAR,SEARCH_VAR);
    const x=Math.round(mx+Math.cos(a)*r),y=Math.round(my+Math.sin(a)*r);
    if(x<1||y<1||x>=W-1||y>=H-1||Math.abs(x-o.x)+Math.abs(y-o.y)<2)continue;
    const h=d[idx(x,y)];if(h<0||h>SEARCH_R*2||!fits(x,y))continue;
    return [x,y];}
  return null;}
function searchStep(o,fits,DC,m){
  if(o.sg&&o.x===o.sg[0]&&o.y===o.sg[1])o.sg=null;                                   // arrivé : il lui en faut un autre
  if(!o.sg){o.sg=searchGoal(o,fits,DC,m);o.sstuck=0;}
  if(o.sg){const [gx,gy]=o.sg,k=gx+','+gy+','+(m?1:0),d=DC[k]||(DC[k]=distFrom(gx,gy,m));
    if(chaseStep(o,d,fits,gx,gy)){o.sstuck=0;return;}
    if(++o.sstuck>2)o.sg=null;}                                                      // bloqué : il change de point
  if(Math.random()<.6){const [dx,dy]=DIRS[rnd(0,7)];if(fits(o.x+dx,o.y+dy)&&diagOk(o.x,o.y,dx,dy)){o.x+=dx;o.y+=dy;if(dx)o.dir=dx;}}}
function stepAway(a,fits){const cur=(a.x-G.px)**2+(a.y-G.py)**2;let best=null,bd=cur;const ok=fits||animalOk;
  for(const[dx,dy]of [...DIRS].sort(()=>Math.random()-.5)){const nx=a.x+dx,ny=a.y+dy;if(!ok(nx,ny)||!diagOk(a.x,a.y,dx,dy))continue;
    const nd=(nx-G.px)**2+(ny-G.py)**2;if(nd>bd){bd=nd;best=[nx,ny,dx];}}
  if(best){a.x=best[0];a.y=best[1];if(best[2])a.dir=best[2]>0?1:-1;}}
// Le combat est engagé (15 novembre 2026) : la foreuse vient d'être attaquée ou d'attaquer une créature, que le coup porte ou non.
// Toutes les puces qui la suivent (celles qui l'ont repérée, en vue ou sur sa trace) passent à l'attaque, et ne reculeront plus.
function engage(){for(const a of (G.animals||[]))if(a.aware)a.enraged=true;}
/* Fumigène : un nuage de cases, et non plus un simple effet (16 novembre 2026).
   À la pose, une galette ovale autour de la foreuse : 7 cases de large et de haut, 5 en diagonale (dx² + dy² ≤ 10, 37 cases).
   Chaque case vit FUM_VIE battements, tirés un par un ; à chaque battement le nuage gagne une à trois cases voisines, au hasard,
   avec une vie plus courte — il s'étend donc de travers, puis s'efface case par case. Une case de fumée est opaque (voir `opaque`). */
const FUM_R2=10,FUM_VIE=[15,25],FUM_MAX=90;
function fumPose(cx,cy){const F=G.fum=G.fum||{};if(cx==null){cx=G.px;cy=G.py;}   // 22 novembre 2026 : le nuage se lance où l'on vise
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const d2=dx*dx+dy*dy;if(d2>FUM_R2)continue;
    // la fumée passe au-dessus des gouffres
    const x=cx+dx,y=cy+dy;if(x<1||y<1||x>=W-1||y>=H-1)continue;const i=idx(x,y);if(blocks(G.t[i])&&G.t[i]!==CHASM)continue;
    const v=rnd(FUM_VIE[0],FUM_VIE[1]);
    F[i]={v:F[i]?Math.max(F[i].v,v):v,k:d2<=2?rnd(0,1):2+rnd(0,3)};}   // cœur : nuage plein ou texturé ; pourtour : les quatre bords
  if(!F[idx(G.px,G.py)])return;   // la foreuse est hors du nuage : il coupe la vue, mais personne ne perd sa trace
  for(const b of G.beasts||[])if(b.hunt){b.hunt=0;forget(b);}
  for(const a of G.animals||[]){a.aware=0;a.enraged=false;forget(a);}}
function fumTick(){const F=G.fum;if(!F)return;let ks=Object.keys(F);if(!ks.length)return;
  if(ks.length<FUM_MAX&&Math.random()<.7){let n=rnd(1,3);
    for(let t=0;t<14&&n>0;t++){const i=+ks[rnd(0,ks.length-1)],c=F[i];if(c.v<6)continue;
      const [dx,dy]=DIRS[rnd(0,7)],x=(i%W)+dx,y=((i/W)|0)+dy;
      if(x<1||y<1||x>=W-1||y>=H-1)continue;const j=idx(x,y);
      if(F[j]||(blocks(G.t[j])&&G.t[j]!==CHASM))continue;
      F[j]={v:Math.max(4,c.v-rnd(2,5)),k:2+rnd(0,3)};n--;}}
  // les tuiles changent d'un battement à l'autre : une case bien entourée se densifie, les bords tournent — le nuage a l'air de vivre
  for(const k in F){const i=+k,x=i%W,y=(i/W)|0;let n=0;
    for(const [dx,dy] of DIRS)if(F[idx(x+dx,y+dy)])n++;
    if(Math.random()<.55)F[k].k=n>=8?rnd(0,1):2+rnd(0,3);}
  for(const k in F)if(--F[k].v<=0)delete F[k];
  if(!Object.keys(F).length)sayMore('La fumée se dissipe.');}
/* ---------- Styles de patrouille (19 novembre 2026) ----------
   Le style appartient au groupe (Lab → Groupes) et ne joue que tant qu'aucun membre n'a repéré la foreuse ; dès que la
   chasse et la fouille sont finies, le groupe reprend sa patrouille là où elle en était, donc il rentre chez lui.
   - errance    : un pas tous les battements ou tous les deux, jamais en arrière (errStep).
   - voyage     : la bande traverse la carte vers un point éloigné, s'y arrête, repart (packTick, plus bas).
   - ronde      : une boucle de 3 ou 4 points fixes autour du point de départ, toujours dans le même ordre, courte halte à chacun.
   - territoire : le groupe tourne dans un rayon de 6 cases autour de son point de départ, avec de longues haltes.
   - sentinelle : 2 ou 3 postes ; le groupe reste immobile à un poste 40 à 80 battements, puis rejoint le suivant.
   - affut      : immobile à son point de départ ; il y revient après une chasse.
   Chaque groupe posé a son état dans G.patr[id] : pts (les points), k (le point visé), pause, age. Une créature connaît
   son groupe par o.gi. En patrouille on marche : un pas par battement au plus, quelle que soit la vitesse de l'espèce. */
const PAT_BLOC=8;let PAT_BT=0;
let PATD={};
/* Distances de patrouille vers (tx, ty). eau = 1 : groupe aquatique, l'eau seule ; 2 : groupe amphibie, l'eau et le sol se valent ;
   0 : groupe terrestre — le sol d'abord, et l'eau seulement en dernier recours : chaque case d'eau coûte PAT_EAU pas, si bien qu'un
   chemin à sec, même très long, passe toujours avant, et qu'aucun point de patrouille ne tombe dans l'eau ni de l'autre côté. */
const PAT_EAU=1000;
function patBfs(tx,ty,eau){const d=new Int32Array(W*H).fill(-1),q=[idx(tx,ty)];d[q[0]]=0;const gue=[];
  const etend=(mouille)=>{for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;
    if(a<1||b<1||a>=W-1||b>=H-1)continue;const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||(G.lz&&G.lz[j]))continue;
    if(eau===1?!isWater(v):!canWalk(v,true))continue;
    if(!eau&&!mouille&&isWater(v)){gue.push(c);continue;}d[j]=d[c]+(!eau&&isWater(v)?PAT_EAU:1);q.push(j);}}};
  etend(eau>0);
  // terrestre : ce que le sol seul n'atteint pas se rejoint par l'eau, des gués les moins coûteux aux plus coûteux
  if(!eau&&gue.length){const tas=[...new Set(gue)].sort((a,b)=>d[a]-d[b]);
    while(tas.length){const c=tas.shift(),x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;if(a<1||b<1||a>=W-1||b>=H-1)continue;
      const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||!canWalk(v,true)||(G.lz&&G.lz[j]))continue;
      d[j]=d[c]+(isWater(v)?PAT_EAU:1);let k=tas.length;while(k>0&&d[tas[k-1]]>d[j])k--;tas.splice(k,0,j);}}}
  return d;}
// distance de chaque case d'eau à la terre ferme la plus proche (0 sur le sol), pour qu'un terrestre calme sorte de l'eau
function distTerre(){if(PATD.terre)return PATD.terre;const d=new Int16Array(W*H).fill(-1),q=[];
  for(let i=0;i<W*H;i++)if(canWalk(G.t[i],false)){d[i]=0;q.push(i);}
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;if(a<1||b<1||a>=W-1||b>=H-1)continue;
    const j=idx(a,b);if(d[j]>=0||!isWater(G.t[j])||!diagOk(x,y,dx,dy))continue;d[j]=d[c]+1;q.push(j);}}
  return PATD.terre=d;}
// un terrestre calme resté dans l'eau (poursuite abandonnée) fait un pas vers la terre ; rend true s'il était dans l'eau
function sortEau(o,sp,fits){if(!terrestre(sp)||!isWater(G.t[idx(o.x,o.y)]))return false;const d=distTerre(),h=d[idx(o.x,o.y)];let best=null,bv=h;
  for(const[dx,dy]of DIRS){const nx=o.x+dx,ny=o.y+dy,v=d[idx(nx,ny)];if(v<0||v>=bv||!diagOk(o.x,o.y,dx,dy)||!fits(nx,ny))continue;bv=v;best=[nx,ny,dx];}
  if(best){o.x=best[0];o.y=best[1];if(best[2])o.dir=best[2]>0?1:-1;}return true;}
const patD=P=>{const k=P.tx+','+P.ty+','+P.eau;return PATD[k]||(PATD[k]=patBfs(P.tx,P.ty,P.eau));};
// n points accessibles depuis le point de départ, entre a et b cases de lui, écartés les uns des autres, rangés en boucle
function patPoints(P,n,a,b){const d=patBfs(P.hx,P.hy,P.eau),pts=[];
  for(let t=0;t<400&&pts.length<n;t++){const an=Math.random()*Math.PI*2,r=a+Math.random()*(b-a),x=Math.round(P.hx+Math.cos(an)*r),
    y=Math.round(P.hy+Math.sin(an)*r);
    if(x<2||y<2||x>W-3||y>H-3)continue;const h=d[idx(x,y)];if(h<Math.min(a,2)||h>b*2.5||G.t[idx(x,y)]===DOOR)continue;
    if(pts.some(p=>Math.hypot(p[0]-x,p[1]-y)<Math.max(3,a*.7)))continue;pts.push([x,y]);}
  return pts.sort((p,q)=>Math.atan2(p[1]-P.hy,p[0]-P.hx)-Math.atan2(q[1]-P.hy,q[0]-P.hx));}
// point à garder le plus proche (style « garde ») : le site, une porte verrouillée, une grille, un fabricateur, une station, une porte
// d'entrée de bâtiment. On renvoie une case praticable voisine, accessible depuis le départ du groupe ; à défaut, le départ lui-même.
function patInteret(hx,hy){const c=[];for(const s of G.sites||[])c.push([s.x,s.y,0]);
  for(let i=0;i<W*H;i++){const v=G.t[i];if(v===LOCK||v===GRILLE||v===FABRIC||v===STATION)c.push([i%W,(i/W)|0,2]);}
  for(const b of G.batis||[])for(const e of b.entrees||[])c.push([e[0],e[1],6]);
  const d=patBfs(hx,hy,0);let best=null,bv=1e9;
  for(const [x,y,malus] of c){const dd=Math.hypot(x-hx,y-hy)+malus;if(dd>18||dd>=bv)continue;
    for(const [dx,dy] of DIRS){const a=x+dx,b=y+dy;if(a<1||b<1||a>=W-1||b>=H-1)continue;const h=d[idx(a,b)];
      if(h>=0&&h<40&&G.t[idx(a,b)]!==DOOR){best=[a,b];bv=dd;break;}}}
  return best||[hx,hy];}
function patInit(g,id,mb){const o=mb[0],P={pat:g.pat,hx:o.x,hy:o.y,k:0,pause:0,age:0,sp:mb.length<=1?0:mb.length<=4?1:2,
    eau:mb.every(m=>G.beasts.includes(m)&&BEASTS[m.sp].aqua)?1:mb.every(m=>G.beasts.includes(m)&&BEASTS[m.sp].nage)?2:0};
  if(g.pat==='ronde'){P.pts=patPoints(P,rnd(3,4),7,13);if(P.pts.length<2)P.pts=patPoints(P,3,3,7);}
  else if(g.pat==='sentinelle')P.pts=[[P.hx,P.hy],...patPoints(P,rnd(1,2),5,10)];
  else if(g.pat==='territoire')P.pts=patPoints(P,1,2,6);
  else if(g.pat==='affut')P.pts=[[P.hx,P.hy]];
  // va-et-vient entre deux points éloignés
  else if(g.pat==='navette'){P.pts=[[P.hx,P.hy],...patPoints(P,1,16,30)];if(P.pts.length<2)P.pts=[[P.hx,P.hy],...patPoints(P,1,8,16)];}
  // il se poste près d'un point à garder (site, porte verrouillée, machine) et n'en bouge guère
  else if(g.pat==='garde'){const [gx,gy]=patInteret(P.hx,P.hy);P.hx=gx;P.hy=gy;P.pts=patPoints(P,1,1,3);}
  if(P.pts&&!P.pts.length)P.pts=[[P.hx,P.hy]];
  if(P.pat==='sentinelle'||P.pat==='affut')P.pause=P.pat==='affut'?9999:rnd(20,60);   // déjà en poste à l'arrivée sur la carte
  G.patr[id]=P;}
/* Rôle d'un groupe de l'Astroport (28 novembre 2026). P.role, et o.role sur chaque membre ; une ferrailleuse retient son épave
   (P.epave, o.epave, et l'épave la liste dans groupes) et fait la navette entre elle et le quai du dépôt (ouvrQuai : le sas, ou la
   case joignable la plus proche du sas quand le sas ne se rejoint pas à pied). */
function patRole(g,id,mb,epv){const P=G.patr[id];if(!P)return;P.role=g.role;for(const o of mb)o.role=g.role;
  if(g.role==='ferraille'&&epv>=0&&G.epaves[epv]){const e=G.epaves[epv];P.epave=epv;e.groupes.push(+id);for(const o of mb)o.epave=epv;
    const a=[P.hx,P.hy],q=ouvrQuai(P.hx,P.hy,P.eau);P.pat='navette';P.pts=q?[a,q]:[a,...patPoints(P,1,8,16)];P.k=0;}}
// le quai du dépôt vu depuis (x, y) : le sas s'il se rejoint, sinon la case joignable la plus proche du sas ; null sans sas
// (au sec : une équipe ne fait pas sa navette à travers un lac — le Soudeur ne nage pas, et la file l'attendrait sur la rive)
function ouvrSec(x,y){const d=new Int32Array(W*H).fill(-1),q=[idx(x,y)];d[q[0]]=0;
  for(let k=0;k<q.length;k++){const c=q[k],cx=c%W,cy=(c/W)|0;for(const [dx,dy] of DIRS){const a=cx+dx,b=cy+dy;
    if(a<1||b<1||a>=W-1||b>=H-1)continue;const j=idx(a,b);if(d[j]>=0||!diagOk(cx,cy,dx,dy)||!canWalk(G.t[j],false))continue;d[j]=d[c]+1;q.push(j);}}
  return d;}
function ouvrQuai(x,y,eau){if(G.sas==null)return null;const sx=G.sas%W,sy=(G.sas/W)|0,d=ouvrSec(x,y);if(d[G.sas]>=0)return [sx,sy];
  let best=null,bv=1e9;for(let i=0;i<W*H;i++){if(d[i]<0)continue;const v=Math.hypot(i%W-sx,((i/W)|0)-sy);if(v<bv){bv=v;best=[i%W,(i/W)|0];}}
  return best;}
/* ---------- Ferrailleuses « à l'ouvrage » (28 novembre 2026 ; règle revue le soir même, retour du joueur) ----------
   Une créature d'un groupe de rôle 'ferraille' IGNORE la foreuse : ni vue ni bruit ne la mettent en chasse, rien ne l'en distrait
   (vacarme d'une station, balise, laser, mine, combat d'à côté). Elle travaille : OUVR_PART du temps contre la coque de son épave
   (étincelles, petit bruit si on la voit), le reste en aller-retour épave → quai du dépôt → épave, le groupe ensemble.
   Deux raisons, et deux seulement, de devenir hostile, et seulement pour SON groupe (aucune propagation à un autre groupe) :
     – la foreuse frappe l'un de ses membres, lui tire dessus ou lui lance une capsule nuisible : ouvrAttaque, chasse aussitôt ;
     – la foreuse reste dans le périmètre de SON épave (OUVR_R cases ou moins de l'emprise, ou dedans), sous les yeux d'un membre
       (OUVR_VUE cases, ligne de vue) : avertissement d'abord (P.ouv = 'alerte', OUVR_ALERTE battements : elles s'arrêtent, se
       tournent vers elle, un « ? » au-dessus, une ligne au journal) ; ressortie à temps, retour immédiat au travail ; encore dedans au
       bout du compte, chasse. Une nouvelle intrusion moins de OUVR_RECIDIVE battements après la sortie : chasse directe.
   Provoqué, le groupe chasse comme tout groupe (chasse, recherche, oubli) ; quand plus aucun membre ne chasse, il retourne à son
   épave, indifférent de nouveau. Les gardes (rôle 'garde') sont des ennemis ordinaires. */
const OUVR_R=3,              // rayon du périmètre autour de l'emprise de l'épave
  OUVR_VUE=10,               // il faut qu'un membre du groupe voie la foreuse, à cette distance au plus
  OUVR_ALERTE=3,             // battements d'avertissement : le temps de ressortir
  OUVR_RECIDIVE=20,          // seconde intrusion moins de N battements après la sortie : chasse directe
  OUVR_PART=0.6,             // part du cycle passée contre la coque (découpe = OUVR_PART / (1 − OUVR_PART) × aller-retour)
  OUVR_DECOUPE_MIN=24,       // plancher de la découpe, pour une épave proche du quai
  OUVR_DECOUPE=[6,12],       // ancienne découpe : groupe sans quai (Lab, autres niveaux)
  OUVR_CONTOUR=6;            // le contour du périmètre se dessine quand la foreuse est à 6 cases ou moins de l'épave
// espèces « de chantier » : au niveau 1, un groupe dehors sans rôle qui n'en compte que de celles-là devient ferrailleuse (ouvrRoleN1)
const OUVR_CHANTIER=['crabos','drone','soudeur','cafar'];
const OUVR_DEPART=()=>SZ(13,7);   // distance (centre de l'épave) à l'arrivée en dessous de laquelle on ne pose pas d'équipe
// nombre de plaques de coque (cases bloquantes) de l'épave k
const ouvrPlaques=k=>{let n=0;if(G.epI)for(const i in G.epI)if(G.epI[i]===k&&blocks(G.t[+i]))n++;return n;};
const ouvrP=o=>o&&o.role==='ferraille'&&o.gi!=null&&G.patr?G.patr[o.gi]||null:null;
// indifférente : ferrailleuse dont le groupe n'a pas été provoqué (à l'ouvrage, ou alertée)
const aOuvrage=o=>{const P=ouvrP(o);return !!P&&P.ouv!=='hostile';};
const ouvrAlerte=o=>{const P=ouvrP(o);return !!P&&P.ouv==='alerte';};
const ouvrHostile=o=>{const P=ouvrP(o);return !!P&&P.ouv==='hostile';};
const ouvrEpave=P=>P&&P.epave!=null&&P.epave>=0&&G.epaves?G.epaves[P.epave]||null:null;
// distance (en cases, Tchebychev) d'un point à l'emprise d'une épave : 0 dedans
const ouvrDist=(e,x,y)=>Math.max(e.x-x,0,x-(e.x+e.w-1),e.y-y,y-(e.y+e.h-1));
const ouvrBat=()=>Math.floor((G.time||0)/TICK);   // numéro du battement (sauvegardé avec la partie, contrairement à PAT_BT)
/* Niveau 1 (28 novembre 2026) : un groupe posé dehors, sans rôle, qui n'est fait que d'espèces de chantier, prend le rôle 'ferraille'
   (il naîtra au pied d'une épave). Dehors, à l'Astroport, une créature qui ressemble à une ferrailleuse en est donc une ; les hostiles
   à vue sont les gardes, au sas et dans le dépôt. La banque de groupes du joueur n'est pas touchée : c'est la règle de pose. Un rôle
   choisi dans le Lab (« aucun » compris) est respecté. */
function ouvrRoleN1(g,lieu){
  if(NIV_GEN!==1||lieu!=='ext'||g.role||!G.epaves||!G.epaves.length||!g.m||!g.m.length||!g.m.every(m=>OUVR_CHANTIER.includes(m.k)))return g;
  return Object.assign({},g,{role:'ferraille',pats:['navette'],n1:1});}
function ouvrProvoque(id,zone){const P=G.patr&&G.patr[id];if(!P||P.ouv==='hostile')return;P.ouv='hostile';P.al=0;P.dep=null;let vu=false;
  for(const o of [...(G.beasts||[]),...(G.animals||[])]){if(o.gi!==+id||o.role!=='ferraille')continue;
    if(G.beasts.includes(o)){if(!o.hunt)alerte(o);o.hunt=1;o.leurre=0;}else{if(!o.aware)alerte(o);o.aware=1;o.enraged=true;}
    spot(o);if(vis[idx(o.x,o.y)])vu=true;}
  if(vu&&zone){sayMore('MOBILES : DÉCOUPE INTERROMPUE. CIBLE : UNITÉ.','warn');SFX.spot();}}
// la foreuse frappe (ou vise d'une capsule nuisible, ou tire sur) une ferrailleuse : tout son groupe passe en chasse, lui seul
function ouvrAttaque(o){const P=ouvrP(o);if(P&&P.ouv!=='hostile')ouvrProvoque(o.gi,false);}
// la foreuse est-elle dans le périmètre de l'épave du groupe P, sous les yeux d'un membre ?
function ouvrDedans(P,m){const e=ouvrEpave(P);if(!e||(G.eff&&(G.eff.fum>0||G.eff.camo>0)))return false;
  return ouvrDist(e,G.px,G.py)<=OUVR_R&&m.some(o=>cheb(o,G.px,G.py)<=OUVR_VUE&&los(o.x,o.y,G.px,G.py));}
// une fois par battement, avant la détection
function ouvrTick(){if(!G.patr||G.over)return;const mb={};
  for(const o of [...(G.beasts||[]),...(G.animals||[])])if(o.role==='ferraille'&&o.gi!=null&&G.patr[o.gi])(mb[o.gi]=mb[o.gi]||[]).push(o);
  for(const id in mb){const P=G.patr[id],m=mb[id];
    if(P.ouv==='hostile'){   // chasse et fouille finies : retour à l'ouvrage, à l'épave d'abord
      if(!m.some(o=>o.hunt>0||o.aware||o.leurre)){P.ouv='';P.k=0;P.pause=0;P.age=0;P.bh=null;P.bl=0;P.rec=ouvrBat();
        if(!G.ouvrRet&&m.some(o=>vis[idx(o.x,o.y)])){G.ouvrRet=1;logPush('MOBILES : RETOUR À LA DÉCOUPE.','info');}}
      continue;}
    // à l'ouvrage, rien ne les met en chasse : on efface ce que le vacarme, une balise ou un coup perdu ont pu y mettre
    for(const o of m)if(o.hunt>0||o.aware||o.leurre){o.hunt=0;o.aware=0;o.enraged=false;o.leurre=0;forget(o);}
    const dedans=ouvrDedans(P,m);
    if(!dedans){if(P.ouv==='alerte'){P.ouv='';P.al=0;P.rec=ouvrBat();}}   // ressortie à temps : retour immédiat au travail
    else if(P.ouv!=='alerte'){
      const b=ouvrBat();if(P.rec!=null&&b>=P.rec&&b-P.rec<=OUVR_RECIDIVE){ouvrProvoque(id,true);continue;}   // récidive : chasse directe
      P.ouv='alerte';P.al=OUVR_ALERTE;
      for(const o of m){const dx=Math.sign(G.px-o.x);if(dx)o.dir=dx;}
      if(m.some(o=>vis[idx(o.x,o.y)])){sayMore('PÉRIMÈTRE DE DÉCOUPE. MOBILES EN ALERTE. RECULER.','warn');SFX.blocked();}}
    else if(--P.al<=0)ouvrProvoque(id,true);
    // la première fois qu'une ferrailleuse en vue, à OUVR_VUE cases au plus, ignore la foreuse
    if(!G.ouvrVu&&P.ouv!=='hostile'&&m.some(o=>vis[idx(o.x,o.y)]&&cheb(o,G.px,G.py)<=OUVR_VUE)){G.ouvrVu=1;
      logPush(typeof n1Texte==='function'?n1Texte('ferrailleuse_ignore',0):'MOBILE IGNORE L’UNITÉ. ACTIVITÉ : DÉCOUPE. CLASSEMENT MAINTENU : MENACE.','info');}}}
/* Le cycle d'un groupe (28 novembre 2026, retour du joueur : « on ne les voit pas travailler ») : OUVR_PART du temps contre la coque,
   le reste en aller-retour vers le quai. Trajet = pas réels du chemin épave → quai, au pas de la plus lente (un pas par battement au
   plus, au calme). Découpe = OUVR_PART / (1 − OUVR_PART) × (aller-retour + halte au quai), au moins OUVR_DECOUPE_MIN. Recalculé quand
   les points de la navette changent (fin de niveau : notre vaisseau). */
// nombre de pas réels de (ax, ay) à (bx, by), au sec ; -1 si on n'y arrive pas
function ouvrPas(ax,ay,bx,by){return ouvrSec(ax,ay)[idx(bx,by)];}
function ouvrCycle(P,m){const cle=JSON.stringify(P.pts);if(P.cyc===cle&&P.decoupe)return P.decoupe;P.cyc=cle;
  if(!P.pts||P.pts.length<2){P.decoupe=0;P.trajet=0;return 0;}
  const [ax,ay]=P.pts[0],[bx,by]=P.pts[1],n=ouvrPas(bx,by,ax,ay);
  const lent=Math.max(1,...(m||[]).map(o=>(ficheDe(o).dpas||100)/TICK));
  P.trajet=Math.round((n>0?n:Math.hypot(ax-bx,ay-by)*1.3)*lent);
  P.decoupe=Math.max(OUVR_DECOUPE_MIN,Math.round((2*P.trajet+4)*OUVR_PART/(1-OUVR_PART)));return P.decoupe;}
/* Postes de découpe : cases praticables au contact (orthogonal) d'une plaque de coque de l'épave, joignables. À chaque halte, chaque
   membre reçoit le sien (o.poste), répartis autour de l'épave (tirés dans l'ordre de l'angle) ; dans une épave éventrée ou réduite au
   squelette, une ouvrière au moins prend un poste à l'intérieur de l'emprise quand il y en a. */
let OUVR_PD={g:null,m:new Map()};
function ouvrPd(c,eau){if(OUVR_PD.g!==G){OUVR_PD={g:G,m:new Map()};}const k=c+'|'+(eau||0);
  if(!OUVR_PD.m.has(k))OUVR_PD.m.set(k,patBfs(c%W,(c/W)|0,eau||0));return OUVR_PD.m.get(k);}
// une plaque de coque de l'épave k au contact orthogonal de (x,y) : sa direction [dx, dy], ou null
const ouvrCoque=(k,x,y)=>{for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){const i=idx(x+dx,y+dy);if(G.epI&&G.epI[i]===k&&blocks(G.t[i]))return [dx,dy];}return null;};
function ouvrPostes(P){const e=ouvrEpave(P);if(!e)return [];
  if(!P.postes){P.postes=[];for(let y=e.y-1;y<=e.y+e.h;y++)for(let x=e.x-1;x<=e.x+e.w;x++)
    if(x>0&&y>0&&x<W-1&&y<H-1&&canWalk(G.t[idx(x,y)],true)&&ouvrCoque(P.epave,x,y))P.postes.push(idx(x,y));}
  return P.postes;}
function ouvrAffecte(P,m){const e=ouvrEpave(P),L=ouvrPostes(P);for(const o of m)o.poste=-1;if(!e||!L.length||!m.length)return;
  const cx=e.x+(e.w-1)/2,cy=e.y+(e.h-1)/2,ang=c=>Math.atan2(((c/W)|0)-cy,c%W-cx);
  const ok=L.filter(c=>{const d=ouvrPd(c,P.eau);return m.some(o=>d[idx(o.x,o.y)]>=0);}).sort((a,b)=>ang(a)-ang(b));if(!ok.length)return;
  const dans=ok.filter(c=>ouvrDist(e,c%W,(c/W)|0)===0),n=Math.min(m.length,ok.length),pris=[];
  if(dans.length&&n>=2&&(e.etat==='e'||e.etat==='q'))pris.push(dans[rnd(0,dans.length-1)]);
  const dehors=ok.filter(c=>!pris.includes(c)),z=rnd(0,Math.max(0,dehors.length-1));
  {const need=n-pris.length;for(let k=0;k<need;k++){const c=dehors[(z+Math.floor(k*dehors.length/need))%dehors.length];if(!pris.includes(c))pris.push(c);}}
  for(const c of dehors)if(pris.length<n&&!pris.includes(c))pris.push(c);
  // chaque poste à la ferrailleuse la plus proche (en pas) encore libre
  const libres=m.slice();for(const c of pris){const d=ouvrPd(c,P.eau);let b=null,bv=1e9;
    for(const o of libres){const v=d[idx(o.x,o.y)];if(v>=0&&v<bv){bv=v;b=o;}}if(b){b.poste=c;libres.splice(libres.indexOf(b),1);}}}
/* Le travail d'une ferrailleuse calme, à la place du pas de patrouille (rend true si elle a joué) : alertée, elle s'arrête face à
   la foreuse ; en halte à son épave (P.k = 0), elle rejoint son poste puis découpe ; en route, elle ne prend pas plus de 3 pas
   d'avance sur la plus lente de son groupe (elles vont en file). Ailleurs, la navette ordinaire. */
let OUVR_SON=-1;
function ouvrJoue(o,fits){const P=ouvrP(o);if(!P||P.ouv==='hostile')return false;
  if(P.ouv==='alerte'){const dx=Math.sign(G.px-o.x);if(dx)o.dir=dx;return true;}
  const e=ouvrEpave(P);if(!e)return false;
  if(!(P.pause>0)||P.k!==0){   // en route : elle attend la traîne
    if(P.hm!=null&&P.tx!=null&&!(P.pause>0)){const h=patD(P)[idx(o.x,o.y)];if(h>=0&&h<P.hm-3)return true;}
    return false;}
  if(o.poste==null)ouvrAffecte(P,(G.beasts||[]).concat(G.animals||[]).filter(x=>x.gi===o.gi&&x.role==='ferraille'));
  const L=ouvrPostes(P),c0=o.poste>=0?o.poste:null,ici=idx(o.x,o.y);
  // pas de poste (ou poste injoignable) : le plus proche des postes, à défaut le bord de l'emprise
  const pr=c0!=null?(x,y)=>{const v=ouvrPd(c0,P.eau)[idx(x,y)];return v<0?999:v;}
    :L.length?(x,y)=>Math.min(...L.map(c=>Math.max(Math.abs(c%W-x),Math.abs(((c/W)|0)-y)))):(x,y)=>Math.max(0,ouvrDist(e,x,y)-1);
  const d=pr(o.x,o.y),contre=ouvrCoque(P.epave,o.x,o.y);
  if(d>0&&!(contre&&d<=1&&c0!=null&&!fits(c0%W,(c0/W)|0))){let best=null,bv=d;
    for(const [dx,dy] of DIRS){const x=o.x+dx,y=o.y+dy;if(!fits(x,y)||!diagOk(o.x,o.y,dx,dy))continue;const v=pr(x,y);if(v<bv){bv=v;best=[x,y,dx];}}
    if(best){o.x=best[0];o.y=best[1];if(best[2])o.dir=best[2];return true;}
    if(!contre)return true;}   // bloquée loin de la coque : elle attend
  // à son poste (ou contre la coque, son poste pris) : face à la plaque, des étincelles sur la plaque qu'elle coupe, à chaque action
  const c=contre||[Math.sign(Math.max(e.x,Math.min(e.x+e.w-1,o.x))-o.x),Math.sign(Math.max(e.y,Math.min(e.y+e.h-1,o.y))-o.y)],
    [dx,dy]=c;
  if(dx)o.dir=dx;
  if(vis[idx(o.x,o.y)]&&beastVisible(o)){FX=FX.filter(f=>!(f.kind==='etinc'&&f.o===o));addFx({kind:'etinc',o,dx,dy,x0:o.x,y0:o.y,s:rnd(0,99),dur:2400});
    if(OUVR_SON!==G.turn){OUVR_SON=G.turn;if(SFX.decoupe)SFX.decoupe();}}
  return true;}
/* Départ du niveau (28 novembre 2026) : les groupes sont déjà au travail, chacun à un moment différent de son cycle (on voit à la fois
   des équipes contre les coques et des navettes). Phase tirée au hasard : dans la découpe, les ouvrières sont posées à leur poste ;
   dans l'aller-retour, sur le chemin du quai, à l'aller (charge) ou au retour. L'équipe la plus proche de l'arrivée commence au travail. */
function ouvrDepart(id,auTravail){const P=G.patr&&G.patr[id];if(!P||P.role!=='ferraille'||!ouvrEpave(P))return;
  const m=(G.beasts||[]).concat(G.animals||[]).filter(o=>o.gi===+id);if(!m.length)return;
  const dec=ouvrCycle(P,m);if(!dec)return;const tot=dec+2*P.trajet+4,t=auTravail?Math.random()*dec*.5:Math.random()*tot;   // la première équipe : au travail
  const pose=(o,x,y)=>{if(x===o.x&&y===o.y)return true;if(G.beasts.includes(o)?!beastFits(o,x,y):!puceSol(x,y)||animalAt(x,y)||beastAt(x,y))return false;o.x=x;o.y=y;return true;};
  if(t<dec){P.k=0;P.pause=Math.max(1,Math.round(dec-t));ouvrAffecte(P,m);
    for(const o of m)if(o.poste>=0)pose(o,o.poste%W,(o.poste/W)|0);return;}
  // sur la route : le chemin le plus court du quai à l'épave, à la fraction f
  const aller=t<dec+P.trajet+2,f=aller?(t-dec)/(P.trajet+2):(t-dec-P.trajet-2)/(P.trajet+2),[ax,ay]=P.pts[0],[qx,qy]=P.pts[1];
  const d=ouvrSec(qx,qy);let c=idx(ax,ay),n=d[c];if(n<0)return;const pas=Math.round(n*(aller?Math.min(1,f):1-Math.min(1,f)));
  for(let s=0;s<pas;s++){const x=c%W,y=(c/W)|0;let nx=-1;for(const [dx,dy] of DIRS){const j=idx(x+dx,y+dy);if(d[j]>=0&&d[j]<d[c]&&diagOk(x,y,dx,dy)){nx=j;break;}}
    if(nx<0)break;c=nx;}
  P.k=aller?1:0;P.pause=0;P.age=0;
  const x0=c%W,y0=(c/W)|0;for(const o of m){let ok=false;for(let r=0;r<=2&&!ok;r++)for(let dy=-r;dy<=r&&!ok;dy++)for(let dx=-r;dx<=r&&!ok;dx++){
      const x=x0+dx,y=y0+dy;if(x<2||y<2||x>W-3||y>H-3||d[idx(x,y)]<0)continue;ok=pose(o,x,y);}}}
function patTick(){PATD={};PAT_BT++;if(!G.patr||G.over)return;const mb={};
  for(const o of [...(G.beasts||[]),...(G.animals||[])])if(o.gi!=null)(mb[o.gi]=mb[o.gi]||[]).push(o);
  for(const id in G.patr){const P=G.patr[id],m=mb[id];if(!m){delete G.patr[id];continue;}
    if(!P.pts||m.some(o=>o.hunt>0||o.aware))continue;
    [P.tx,P.ty]=P.pts[P.k];
    if(P.pause>0){if(--P.pause===0){
        if(P.pat==='territoire'||P.pat==='garde'){const n=patPoints(P,1,1,P.pat==='garde'?3:6);if(n.length)P.pts=n;}
        else if(P.pat==='affut')P.pause=9999;
        else{if(P.role==='ferraille'&&P.k===0)P.dep=ouvrBat();P.k=(P.k+1)%P.pts.length;}
        P.age=0;P.bh=null;P.bl=0;}
      continue;}
    const d=patD(P),hs=m.map(o=>{const v=d[idx(o.x,o.y)];return v<0?9999:v;}),h=Math.min(...hs);
    /* ferrailleuses (28 novembre 2026) : le groupe arrive ensemble — la halte commence quand la dernière est là (la plus lente
       donne P.hm, que les autres n'ont pas le droit de distancer de plus de 3 pas, ouvrJoue) ; découpe réglée par ouvrCycle */
    const fer=P.role==='ferraille'&&P.epave>=0,hm=fer?Math.max(...hs.filter(v=>v<9999),h):h;if(fer)P.hm=hm<9999?hm:null;
    // (arrivée d'une équipe : toutes à quelques pas du point — à l'épave, elles iront ensuite à leur poste ; bloquée PAT_BLOC battements
    //  près du but, elle est arrivée : jamais de demi-tour pour une équipe, qui sinon repartait sans avoir découpé)
    if(fer?(hm<=P.sp+(P.k===0?4:2)||(P.bl>=PAT_BLOC&&hm<=12)||++P.age>(P.trajet?P.trajet*2+40:90)):(h<=P.sp||++P.age>90)){
      if(fer&&P.k===0){let dc=ouvrCycle(P,m);P.hm=null;for(const o of m)o.poste=null;
        // l'aller-retour réellement fait (détours, attente de la plus lente) recale la découpe : 60 % du cycle contre la coque
        if(P.dep!=null){const ar=ouvrBat()-P.dep;P.dep=null;if(ar>0&&ar<2000){P.arm=P.arm?Math.round((P.arm+ar)/2):ar;
          dc=Math.max(OUVR_DECOUPE_MIN,Math.round(P.arm*OUVR_PART/(1-OUVR_PART))+4);}}
        P.pause=dc?rnd(Math.round(dc*.9),Math.round(dc*1.1)):rnd(OUVR_DECOUPE[0],OUVR_DECOUPE[1]);P.bh=null;P.bl=0;continue;}
      P.pause=P.pat==='ronde'?rnd(3,6):P.pat==='navette'?rnd(2,5):P.pat==='territoire'?rnd(8,20):P.pat==='garde'?rnd(15,40):P.pat==='sentinelle'?rnd(40,80):9999;P.bh=null;P.bl=0;}
    /* Demi-tour, en dernier recours (20 novembre 2026) : un groupe qui n'avance plus vers son point depuis PAT_BLOC battements
       malgré l'échange de places (patSwap) — un ennemi en chasse ou une mine armée lui barre le passage — renonce et
       repart vers son point précédent (ronde, sentinelle) ou s'en choisit un autre (territoire). */
    // (ferrailleuses : le progrès se lit sur la plus lente — les autres l'attendent, ce n'est pas un blocage)
    else if(fer&&hm<9999&&(P.bh==null||hm<P.bh)){P.bh=hm;P.bl=0;}
    else if(!fer&&(P.bh==null||h<P.bh)){P.bh=h;P.bl=0;}
    else if(++P.bl>=PAT_BLOC&&!(fer&&hm<=12)){P.bl=0;P.bh=null;P.age=0;
      if(P.pat==='territoire'||P.pat==='garde'){const n=patPoints(P,1,1,P.pat==='garde'?3:6);if(n.length)P.pts=n;}
      else if(P.pts.length>1)P.k=(P.k-1+P.pts.length)%P.pts.length;}}}
/* Échange de places (20 novembre 2026, la règle de Brogue) : une créature en patrouille dont le chemin est barré par une
   créature calme d'un AUTRE groupe prend sa case, et l'autre prend la sienne. Deux groupes qui se croisent dans un passage
   étroit se traversent donc au lieu de se bloquer. Jamais avec un ennemi qui chasse ou qui a repéré la foreuse, ni avec une
   mine armée ; chaque créature ne change de place qu'une fois par battement ; chacune doit pouvoir tenir sur la case de
   l'autre (une torpille ne sort pas de l'eau). En chasse, rien ne change : les ennemis se gênent et se contournent. */
const terrOk=(o,x,y)=>{const sp=G.beasts.includes(o)?BEASTS[o.sp]:SPECIES[o.sp],v=G.t[idx(x,y)];
  return !(sp.aqua&&!isWater(v))&&canWalk(v,mouilleOk(sp,o));};
function patSwap(o,d){if(o.sw===PAT_BT)return false;let best=null,bv=d[idx(o.x,o.y)];
  for(const [dx,dy] of DIRS){const nx=o.x+dx,ny=o.y+dy;if(!diagOk(o.x,o.y,dx,dy))continue;const v=d[idx(nx,ny)];if(v<0||v>=bv)continue;
    const c=beastAt(nx,ny)||animalAt(nx,ny);if(!c||c.gi==null||c.gi===o.gi||c.hunt>0||c.aware||c.fuse>0||c.sw===PAT_BT)continue;
    if(!terrOk(o,nx,ny)||!terrOk(c,o.x,o.y))continue;bv=v;best=c;}
  if(!best)return false;const x=o.x,y=o.y;if(best.x!==x){o.dir=Math.sign(best.x-x);best.dir=-o.dir;}
  o.x=best.x;o.y=best.y;best.x=x;best.y=y;o.sw=best.sw=PAT_BT;return true;}
// le pas de patrouille d'une créature calme ; renvoie false si son groupe n'a pas de point à rejoindre (errance, voyage)
function patMove(o,fits){const P=G.patr&&G.patr[o.gi];if(!P||!P.pts||P.tx==null)return false;
  const d=patD(P),h=d[idx(o.x,o.y)];if(h<0)return false;
  // un terrestre ne passe à gué que si son chemin l'exige : il est dans l'eau, ou son point n'est joignable qu'en la traversant
  o.gue=!P.eau&&h>=PAT_EAU?1:0;
  try{return patPas(o,fits,P,d,h);}finally{delete o.gue;}}
function patPas(o,fits,P,d,h){
  if(h>P.sp){const libre=DIRS.some(([dx,dy])=>{const v=d[idx(o.x+dx,o.y+dy)];return v>=0&&v<h&&fits(o.x+dx,o.y+dy)&&diagOk(o.x,o.y,dx,dy);});
    if(libre||!patSwap(o,d))chaseStep(o,d,fits,P.tx,P.ty);}   // un pas libre, sinon l'échange de places, sinon le détour
  else if((P.pat==='territoire'||P.pat==='garde')&&Math.random()<(P.pat==='garde'?.06:.15)){const [dx,dy]=DIRS[rnd(0,7)],
    v=d[idx(o.x+dx,o.y+dy)];if(v>=0&&v<=P.sp+1&&fits(o.x+dx,o.y+dy)&&diagOk(o.x,o.y,dx,dy)){o.x+=dx;o.y+=dy;if(dx)o.dir=dx;}}
  return true;}
/* Errance (règle du 20 novembre 2026) : un pas à chaque fois qu'elle peut agir, ou un sur deux (une fois sur deux, la
   créature marque un temps après son pas). Elle ne repart jamais d'où elle vient, ni par les deux diagonales voisines :
   il lui reste tout droit, les deux diagonales de devant et les deux virages à 90°. Dans un cul-de-sac seulement, elle
   fait demi-tour. o.lx, o.ly : son dernier pas ; o.ew : actions d'attente avant le prochain. */
function errStep(o,fits){if(o.ew>0){o.ew--;return;}
  const lx=o.lx||0,ly=o.ly||0,libres=DIRS.filter(([dx,dy])=>fits(o.x+dx,o.y+dy)&&diagOk(o.x,o.y,dx,dy));if(!libres.length)return;
  const devant=libres.filter(([dx,dy])=>dx*lx+dy*ly>=0),c=devant.length?devant:libres,[dx,dy]=c[rnd(0,c.length-1)];
  o.x+=dx;o.y+=dy;o.lx=dx;o.ly=dy;if(dx)o.dir=dx;o.ew=rnd(0,1);}
const patDe=o=>{const P=G.patr&&G.patr[o.gi];return P?P.pat:null;};
/* Le battement, côté animaux : détection, humeur (a.mode) et effets. Les pas et les coups, eux, se jouent sur
   l'horloge de chaque bête, dans animalJoue. L'humeur décidée ici sert jusqu'au battement suivant. */
function animalsAct(){
  turnStealth();distReset();
  if(G&&!G.over){patTick();ouvrTick();}   // ferrailleuses à l'ouvrage : avant toute détection
  if(!G.animals||G.over)return;let fled=null,swarm=null;
  // Puce étourdie par une batterie : comme les autres robots, elle ne fait rien (22 novembre 2026 ; avant, elle n’en tenait pas compte)
  for(const a of G.animals){if(G.over)break;if(a.stun>0){a.stun--;continue;}
    const sp=SPECIES[a.sp],sees=aOuvrage(a)?false:voitForeuse(a,!!a.aware);
    if(sees){if(!a.aware)alerte(a);a.aware=1;spot(a);}
    else if(a.aware&&a.search>0&&--a.search===0){a.aware=0;a.enraged=false;forget(a);}   // fouille terminée : il oublie
    else if(a.aware&&!a.mem)a.aware=0;
    a.sees=sees;
    const prev=a.mode,c=cheb(a,G.px,G.py);
    // la puce garde ses distances et recule au contact tant que le combat n'est pas engagé (voir engage) ;
    // une fois passé à l'attaque (enraged), il ne recule plus jamais, jusqu'à ce qu'il oublie la foreuse
    a.mode=!a.aware?'':!sees?(a.search>0?'search':'seek'):a.enraged?'attack':c<=KEEP_MIN?'flee':c>KEEP_MAX?'follow':'hold';
    if(a.mode==='attack'&&prev!=='attack'&&vis[idx(a.x,a.y)])swarm=swarm||sp;
    if(a.mode==='flee'&&prev!=='flee'&&vis[idx(a.x,a.y)])fled=fled||sp;
  }
  if(swarm){sayMore(`${LesNoms(swarm)} passent à l’attaque !`,'warn');SFX.chirp();}
  else if(fled){sayMore(`${UnNom(fled)} recule.`);SFX.chirp();}
}
// Une action d'animal, sur son horloge : un coup (dcoup) ou un pas (dpas). Rend la durée de ce qu'il a fait.
function animalJoue(a){const sp=SPECIES[a.sp];
  if(a.stun>0)return dpasDe(a,sp);                                   // étourdi : son temps passe sans qu'il agisse
  const mA=mouilleOk(sp,a),okA=(x,y)=>animalOk(x,y,mA),dist=distCarte(mA,false);
  if(a.mode==='attack'&&canHit(a)){hurtRobot(a,sp);return dcoupDe(a,sp);}
  if(a.mode==='attack'||a.mode==='follow')stepToward(a,dist,okA);
  else if(a.mode==='flee')stepAway(a,okA);
  else if(a.mode==='seek'){if(!a.mem||!seekStep(a,okA,DC,mA))a.mode=a.search>0?'search':'';}
  else if(a.mode==='search')searchStep(a,okA,DC,mA);
  // au calme : patrouille, retour à terre ou errance — un pas par battement au plus, quelle que soit sa vitesse
  else if(a.mode===''){if(!patMove(a,okA)&&!sortEau(a,sp,okA))errStep(a,okA);return Math.max(TICK,dpasDe(a,sp));}
  // hold : il reste à distance et ne bouge que de temps en temps
  else if(Math.random()<(a.mode==='hold'?.15:.3)){const [dx,dy]=DIRS[rnd(0,7)],nx=a.x+dx,ny=a.y+dy;
    if(okA(nx,ny)&&diagOk(a.x,a.y,dx,dy)&&(a.mode!=='hold'||cheb({x:nx,y:ny},G.px,G.py)>KEEP_MIN)){a.x=nx;a.y=ny;if(dx)a.dir=dx;}}
  return dpasDe(a,sp);}

/* ---------- Prédateurs ---------- */
const FOOT=[[0,0]];
const beastAt=(x,y)=>G.beasts&&G.beasts.find(b=>b.x===x&&b.y===y);
// une balise posée barre le passage
/* Un ennemi posé par un module garde sa salle (26 novembre 2026) : b.salle donne son module dans G.mods, dont le
   champ salle liste les cases de la pièce. Il n'en sort pas **tant qu'il n'a pas été alerté** ; une fois qu'il a
   repéré la foreuse ou qu'un cri l'a prévenu (b.libre, posé au battement), il poursuit dehors comme les autres et
   ne se referme plus dedans — sinon, ayant oublié la foreuse au loin, il resterait planté sans pouvoir bouger.
   On met la liste en Set une fois, dans une WeakMap calée sur le tableau lui-même : une nouvelle carte remplace
   les tableaux, donc le cache se renouvelle tout seul. */
const SALLE_SET=new WeakMap();
function salleOk(b,x,y){if(b.salle==null||b.libre)return true;
  const m=G.mods&&G.mods[b.salle],a=m&&m.salle;if(!a||!a.length)return true;
  let S=SALLE_SET.get(a);if(!S){S=new Set(a);SALLE_SET.set(a,S);}
  return S.has(idx(x,y));}
function beastFits(b,x,y){const spB=BEASTS[b.sp],mB=mouilleOk(spB,b);
  if(G.balises&&G.balises.length&&FOOT.some(([dx,dy])=>baliseAt(x+dx,y+dy)))return false;
  for(const[dx,dy]of FOOT){const cx=x+dx,cy=y+dy;if(cx<1||cy<1||cx>=W-1||cy>=H-1)return false;
  if(!salleOk(b,cx,cy))return false;                                     // ennemi de module : il ne sort pas de sa salle
  const v=G.t[idx(cx,cy)];
  if(spB.aqua&&!isWater(v))return false;   // le brochon ne quitte jamais l'eau
  // calme, il n'entre pas dans le champ d'un laser ; en chasse, il fonce (21 novembre 2026)
  if(!(b.hunt>0)&&G.lz&&G.lz[idx(cx,cy)])return false;
  if(!(spB.vol&&v===CHASM)&&!canWalk(v,mB)||(cx===G.px&&cy===G.py)||animalAt(cx,cy))return false;const o=beastAt(cx,cy);
    if(o&&o!==b)return false;}return true;}
/* Le brochon (la Torpille) en eau profonde : invisible, même à côté. Sauf si la foreuse est elle-même en eau profonde dans
   le même lac (28 novembre 2026) : sous l'eau, elle les voit (toujours dans son champ de vision). lacForeuse() marque l'eau
   (peu profonde et profonde) reliée à la foreuse ; recalculé une fois par tour et par position. */
let LAC={cle:'',m:null};
function lacForeuse(){const cle=G.turn+'|'+G.px+'|'+G.py;if(LAC.cle===cle)return LAC.m;LAC.cle=cle;LAC.m=null;
  if(G.t[idx(G.px,G.py)]!==DEEP)return null;const m=new Uint8Array(W*H),pile=[idx(G.px,G.py)];m[pile[0]]=1;
  while(pile.length){const i=pile.pop(),x=i%W,y=(i-x)/W;
    for(const [dx,dy] of DIRS){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=idx(nx,ny),v=G.t[j];
      if(!m[j]&&(v===DEEP||v===LIQ)){m[j]=1;pile.push(j);}}}
  return LAC.m=m;}
const beastCache=b=>{if(!BEASTS[b.sp].cache||G.t[idx(b.x,b.y)]!==DEEP)return false;const m=lacForeuse();return !(m&&m[idx(b.x,b.y)]);};
const beastVisible=b=>!beastCache(b)&&!(b.camo>0&&Math.max(Math.abs(b.x-G.px),Math.abs(b.y-G.py))>1)&&(!fog||FOOT.some(([dx,dy])=>vis[idx(b.x+dx,b.y+dy)]));
function spawnBeasts(){G.beasts=[];G.beastSeen={};G.packs={};let packId=0;
  const tryPut=(sp,x,y,pack)=>{const b=newBeast(sp,x,y,pack,-1);if(!beastFits(b,x,y))return false;G.beasts.push(b);return true;};
  BEASTS.forEach((sp,i)=>{let left=LIFE[sp.key]||0;
    if(sp.pack){const PACK_SIZES=[2,3,4,4];   // bandes de 2 à 4, jamais d'individu seul
      for(let t=0;left>0&&t<400;t++){const cx=rnd(3,W-4),cy=rnd(3,H-4);if(Math.hypot(cx-G.px,cy-G.py)<SZ(20,6))continue;
        let n=Math.min(left,PACK_SIZES[rnd(0,PACK_SIZES.length-1)]);if(left-n===1)n=left<=5?left:n-1;let put=0;
        for(let u=0;u<60&&put<n;u++){if(tryPut(i,cx+rnd(-2,2),cy+rnd(-2,2),packId))put++;}
        if(put===1&&left>1){G.beasts.pop();put=0;}
        if(put){left-=put;packId++;}}
      return;}
    for(let k=0,t=0;k<left&&t<left*400+500;t++){const x=rnd(2,W-3),y=rnd(2,H-3);if(Math.hypot(x-G.px,y-G.py)<SZ(20,6))continue;
      if(tryPut(i,x,y,-1))k++;}});}
/* Peuplement par groupes. Le budget du niveau (fenêtre LIFE, donné pour la carte de référence 96 × 64 et rapporté à la surface)
   est dépensé groupe après groupe, tirés au hasard parmi les groupes actifs encore abordables. Un groupe est posé d'un
   bloc autour d'un point, loin de la foreuse ; s'il ne trouve pas sa place (pas d'eau pour des torpilles…), il est écarté
   après trois échecs. Chaque créature garde le rang de son groupe (gr) : il servira aux styles de patrouille. */
// aucun style choisi : tous sont possibles
function poseGroupe(g,gi,id,cases){{const l=g.pats&&g.pats.length?g.pats:g.pat?[g.pat]:PATS.map(p=>p[0]);
  g=Object.assign({},g,{pat:l[rnd(0,l.length-1)]});}   // plusieurs styles cochés : ce groupe-ci en tire un
  const esp=k=>k==='puce'?-1:BEASTS.findIndex(b=>b.key===k);
  const mb=[];for(const m of g.m){const s=esp(m.k);if(m.k!=='puce'&&s<0)continue;
    for(let n=rnd(Math.min(m.min,m.max),Math.max(m.min,m.max));n>0;n--)mb.push(s);}
  if(!mb.length)return 'vide';   // tous les effectifs tirés valent 0 : rien à poser, ni échec ni dépense
  const lieu=cases&&cases.length?lieuDe(cases[0]):null;
  /* Astroport (28 novembre 2026) : une ferrailleuse naît au pied d'une épave (loin de l'arrivée, la moins entourée d'abord) et la
     garde en mémoire ; un garde, au sas du dépôt quand il naît dans les tunnels. Ailleurs, rien ne change. */
  let epv=-1,premiere=false;
  if(g.role==='ferraille'&&G.epaves&&G.epaves.length&&lieu==='ext'){
    // (soir du 28 novembre 2026) jamais une fosse vide ni une épave sans plaque : il faut une coque à découper ; assez près de
    // l'arrivée pour qu'on voie travailler une équipe en sortant du vaisseau (OUVR_DEPART), plus près qu'un groupe hostile
    const l=G.epaves.map((e,k)=>[e,k]).filter(([e,k])=>e.etat!=='v'&&ouvrPlaques(k)>0&&Math.hypot(e.x+e.w/2-G.px,e.y+e.h/2-G.py)>=OUVR_DEPART());
    // la première équipe posée prend l'épave éligible la plus proche de l'arrivée : on la voit travailler en sortant du vaisseau
    const dA=e=>Math.hypot(e.x+e.w/2-G.px,e.y+e.h/2-G.py);premiere=!G.epaves.some(e=>e.groupes.length);
    if(l.length){l.sort(premiere?(a,b)=>dA(a[0])-dA(b[0]):(a,b)=>a[0].groupes.length-b[0].groupes.length||Math.random()-.5);const [e,k]=l[0],pres=[];epv=k;
      for(let y=e.y-3;y<e.y+e.h+3;y++)for(let x=e.x-3;x<e.x+e.w+3;x++)if(x>2&&y>2&&x<W-3&&y<H-3&&canWalk(G.t[idx(x,y)],true)&&lieuDe(idx(x,y))==='ext')pres.push(idx(x,y));
      if(pres.length)cases=pres;else epv=-1;}}
  else if(g.role==='garde'&&G.sas!=null&&lieu==='tunnel'){const sx=G.sas%W,sy=(G.sas/W)|0,pres=[];
    for(let y=sy-4;y<=sy+4;y++)for(let x=sx-4;x<=sx+4;x++)if(x>2&&y>2&&x<W-3&&y<H-3&&canWalk(G.t[idx(x,y)],true))pres.push(idx(x,y));
    if(pres.length)cases=pres;}
  // le groupe naît dans son lieu
  for(let t=0;t<80;t++){let cx=rnd(3,W-4),cy=rnd(3,H-4);if(cases&&cases.length){const c=cases[rnd(0,cases.length-1)];cx=c%W;cy=(c/W)|0;
    if(cx<3||cy<3||cx>W-4||cy>H-4)continue;}
    if(Math.hypot(cx-G.px,cy-G.py)<(epv>=0?SZ(9,5):SZ(20,6)))continue;
    const posA=[],posB=[];let ok=true;
    for(const s of mb){let put=false;
      for(let u=0;u<50&&!put;u++){const r=u<6?1:u<25?2:3,x=cx+rnd(-r,r),y=cy+rnd(-r,r);if(x<2||y<2||x>W-3||y>H-3)continue;
        if(lieu&&u<30&&lieuDe(idx(x,y))!==lieu)continue;
        if(s<0){if(!puceSol(x,y))continue;const a=newPuce(x,y,gi);a.gi=id;G.animals.push(a);posA.push(a);put=true;}
        else{const sp=BEASTS[s],b=newBeast(s,x,y,(sp.pack||g.pat==='voyage')?id:-1,gi);b.gi=id;if(!beastFits(b,x,y))continue;
          G.beasts.push(b);posB.push(b);put=true;}}
      if(!put){ok=false;break;}}
    if(ok){patInit(g,id,[...posB,...posA]);if(GR_ROLES.includes(g.role)){patRole(g,id,[...posB,...posA],epv);ouvrDepart(id,premiere&&epv>=0);}return true;}
    G.animals=G.animals.filter(a=>!posA.includes(a));G.beasts=G.beasts.filter(b=>!posB.includes(b));}
  return false;}
let NIV_GEN=1;   // niveau de la descente en cours de génération (posé par newGame et niveauSuivant) : la menace monte avec lui
const lieuDe=i=>{const v=G.t[i];return G.tun&&G.tun[i]?'tunnel':(v===FLOOR||v===DOOR||(v===BRIDGE&&G.pb&&G.pb[i]))?'bati':'ext';};
/* Budget de menace lisible (28 novembre 2026 au soir) : le budget du niveau affiché dans la fenêtre LIFE est celui que la carte
   reçoit, rapporté à sa surface (taille 4, 96 × 64 : tel quel). Tout groupe acheté est posé. Chaque lieu dépense sa part ; ce
   qu'un lieu n'a pas pu dépenser (aucun groupe permis, plus rien d'assez bon marché, plus de place) est repris en fin de
   peuplement par les lieux qui ont encore des groupes possibles : le total dépensé approche le budget à moins d'un groupe près. */
function spawnGroupes(){G.animals=[];G.fauna=[];G.pool=[0];G.beasts=[];G.beastSeen={};G.packs={};G.patr={};
  // budget et groupes du niveau de profondeur (fenêtre LIFE)
  const NV=nivDe(NIV_GEN),surf=W*H/(96*64),total=Math.round(NV.budget*surf);let id=0;const rate={},pose={};
  // cases praticables de chaque lieu, et part du budget qui lui revient : la répartition du niveau (fenêtre LIFE), ramenée à 100 sur les
  // lieux présents ; un lieu ne dépasse pas PART_PLAFOND fois sa part de surface, le surplus va aux autres à proportion de leur part
  const cases={ext:[],bati:[],tunnel:[]};for(let i=0;i<W*H;i++)if(canWalk(G.t[i],true))cases[lieuDe(i)].push(i);
  const tot=cases.ext.length+cases.bati.length+cases.tunnel.length||1,lieux={},bud={};let depense=0;
  {let libres=LIEUX.map(l=>l[0]).filter(l=>cases[l].length&&NV.part[l]>0),resteB=total;
   for(let t=0;t<3&&libres.length;t++){const sp=libres.reduce((a,l)=>a+NV.part[l],0),
     trop=libres.filter(l=>resteB*NV.part[l]/sp>total*PART_PLAFOND*cases[l].length/tot);
     if(!trop.length){for(const l of libres)bud[l]=resteB*NV.part[l]/sp;break;}
     for(const l of trop){bud[l]=total*PART_PLAFOND*cases[l].length/tot;resteB-=bud[l];}libres=libres.filter(l=>!trop.includes(l));}}
  // groupes encore possibles dans le lieu l pour un reste donné
  const possibles=(l,reste)=>cases[l].length?GROUPES.liste.map((g,i)=>[g,i]).filter(([g,i])=>g.on&&NV.gr.includes(g.n)&&g.m.length
    &&Math.max(1,g.cout)<=reste&&(rate[i+l]||0)<3&&(!g.lieux||!g.lieux.length||g.lieux.includes(l))):[];
  // tire un groupe (pondéré par sa fréquence : − deux fois moins souvent, + deux fois plus) et le pose ; renvoie sa valeur si posé
  const achete=(ok,l)=>{const pds=ok.map(([g])=>[.5,1,2][g.f??1]);let tir=Math.random()*pds.reduce((a,b)=>a+b,0),ki=0;
    while(ki<ok.length-1&&(tir-=pds[ki])>0)ki++;
    // niveau 1 : un groupe de chantier dehors devient ferrailleuse (ouvrRoleN1)
    const [g0,gi]=ok[ki],g=ouvrRoleN1(g0,l),r=poseGroupe(g,gi,id,cases[l]);
    if(r===true){const c=Math.max(1,g.cout);lieux[l].dep+=c;depense+=c;id++;pose[g.n]=(pose[g.n]||0)+1;return c;}
    if(r!=='vide')rate[gi+l]=(rate[gi+l]||0)+1;return 0;};
  // 1. chaque lieu dépense sa part, du plus grand au plus petit
  for(const [l] of LIEUX.slice().sort((a,b)=>cases[b[0]].length-cases[a[0]].length)){const b=Math.round(bud[l]||0);
    let reste=b;lieux[l]={b,dep:0};
    for(let t=0;t<300;t++){const ok=possibles(l,reste);if(!ok.length)break;reste-=achete(ok,l);}}
  // 2. les restes : une passe de plus sur les lieux qui ont encore des groupes possibles (part du niveau non nulle), tirés selon
  // cette part ; un lieu mis à 0 % dans LIFE ne reçoit rien
  let restes=total-depense;
  for(let t=0;t<300&&restes>0;t++){const cand=LIEUX.map(([l])=>[l,NV.part[l]>0?possibles(l,restes):[]]).filter(([,ok])=>ok.length);if(!cand.length)break;
    const pl=cand.map(([l])=>NV.part[l]);let tir=Math.random()*pl.reduce((a,b)=>a+b,0),k=0;while(k<cand.length-1&&(tir-=pl[k])>0)k++;
    restes-=achete(cand[k][1],cand[k][0]);}
  // ce que la fenêtre LIFE affiche de la carte en cours
  G.menace={niv:nivBorne(NIV_GEN),total,reste:total-depense,surf,pose,lieux,groupes:id,creatures:G.beasts.length+G.animals.length};
  {const f=document.getElementById('faune');if(f&&!f.hidden)buildLife();}}   // LIFE ouverte : sa ligne « Carte en cours » suit
function robotDist(m){return distFrom(G.px,G.py,m);}
// distance pour qui vole : l'eau et les gouffres se franchissent
function distFromVol(tx,ty){const d=new Int16Array(W*H).fill(-1),q=[idx(tx,ty)];d[q[0]]=0;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;
    if(a<1||b<1||a>=W-1||b>=H-1)continue;const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||(v!==CHASM&&blocks(v)))continue;
    d[j]=d[c]+1;q.push(j);}}return d;}
function distFrom(tx,ty,mouille){const d=new Int16Array(W*H).fill(-1),q=[idx(tx,ty)];d[q[0]]=0;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;
    if(a<1||b<1||a>=W-1||b>=H-1)continue;const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||!canWalk(v,mouille))continue;d[j]=d[c]+1;
    q.push(j);}}return d;}
const nearRobot=b=>canHit(b);
// Chance de toucher = précision × 0,987^défense, bornée entre 5 et 95 % (modèle Brogue, 16 novembre 2026 ;
// précision − esquive avant). Chaque point de défense retire 1,3 % des coups ; 53 points les divisent par deux.
// Terrain de la cible : eau (peu profonde ou profonde) −20 de défense, herbes hautes +12 (caché).
const DEF_BASE=.987;
const terrMod=(x,y)=>{const v=G.t[idx(x,y)];return v===DEEP||v===LIQ?-20:v===GRASS?12:0;};
// le même pour une créature : aquatiques, amphibies et volants ne subissent pas le malus de l'eau (25 novembre 2026)
const terrModDe=(sp,x,y)=>eauLibre(sp)&&isWater(G.t[idx(x,y)])?0:terrMod(x,y);
const hitChance=(pre,def)=>Math.max(5,Math.min(95,Math.round(pre*Math.pow(DEF_BASE,def))));
/* POW requis (16 novembre 2026) : chaque arme et chaque armure demande un POW (champ req de l'objet).
   POW de base 10 (échelle de la force de Brogue, 16 novembre 2026 au soir ; 1 avant).
   Arme : chaque point manquant multiplie précision et dégâts par 0,85 ; chaque point en trop, par 1,015.
   Armure : chaque point manquant retire 10 de défense ; chaque point en trop en ajoute 1.
   La recharge d'énergie vaut POW/10 par battement : 1 à POW 10, comme avant.
   Rien n'est écrit dans G.st : tout se recalcule à la lecture, donc gagner ou perdre du POW agit aussitôt. */
const POW_MANQUE=.85,POW_EXCES=1.015,POW_DEF_MANQUE=10,POW_DEF_EXCES=1,POW_BASE=10;
/* Dés de dégâts d'une arme (17 novembre 2026) : {n:nombre de dés, f:faces, p:bonus fixe}. La foreuse d'origine fait
   1d6+5, soit 6 à 11. Avant, les dégâts étaient une stat unique (DEG 10) étalée de ±30 %. La stat DEG reste, mais
   comme un bonus fixe ajouté au jet (0 au départ) : un futur objet qui donne « DEG +2 » marche sans rien changer ici. */
const DE_DEFAUT={n:1,f:6,p:5};
const armeDe=d=>(d&&d.de)||DE_DEFAUT;
const deTxt=d=>`${d.n}d${d.f}${d.p?(d.p>0?'+':'')+d.p:''}`;
const deTire=d=>{let s=d.p;for(let i=0;i<d.n;i++)s+=1+Math.floor(Math.random()*d.f);return s;};
const eqDe=slot=>{const o=(G.inv||[]).find(o=>o.eq&&ITEMS[o.k]&&ITEMS[o.k].slot===slot);return o?ITEMS[o.k]:null;};
const powEcart=(d,st)=>d&&d.req?st.power-d.req:0;
const armeFact=(st,d)=>{const e=powEcart(d,st);return e<0?Math.pow(POW_MANQUE,-e):Math.pow(POW_EXCES,e);};
const armureDef=(st,d)=>{const e=powEcart(d,st);return e<0?POW_DEF_MANQUE*e:POW_DEF_EXCES*e;};
// stats de combat de la foreuse telles qu'elles comptent ; st, arme, armure : pour simuler un autre équipement (fenêtre Équipement)
const robotPre=(st,d)=>{st=st||G.st;return Math.round(st.pre*armeFact(st,d===undefined?eqDe('arme'):d));};
// 22 novembre 2026 : chaque point de POW au-dessus du POW requis par l'arme ajoute 5 % de dégâts (8 % d'abord, baissé le jour même : les
// armes légères en profitaient trop) (réglable, Lab → Items → Module de
// puissance) ; avant, +1,5 % seulement, comme pour la précision : un Module de puissance ne se sentait pas.
const degFact=(st,d)=>{const e=powEcart(d,st);
  return (e<0?Math.pow(POW_MANQUE,-e):Math.pow(1+(typeof ITEM_VAL!=='undefined'?ITEM_VAL.puissance.deg:5)/100,e))*(1+(st.degPct||0)/100);};   // degPct : hack FORCE (14g)
const robotDegs=(st,d)=>{st=st||G.st;const a=d===undefined?eqDe('arme'):d,de=armeDe(a),k=degFact(st,a),b=st.degats||0;
  return [Math.max(1,Math.round((de.n+de.p+b)*k)),Math.max(1,Math.round((de.n*de.f+de.p+b)*k))];};
// le coup réel suit la même règle que la fourchette affichée (robotDegs) : degFact, soit +5 % par point de POW en trop. Jusqu'au
// 25 novembre 2026 il appliquait par erreur armeFact (+1,5 %, la règle de la précision) : l'écran annonçait plus que le coup ne faisait.
const robotDeg=()=>{const a=eqDe('arme');return Math.max(1,Math.round((deTire(armeDe(a))+(G.st.degats||0))*degFact(G.st,a)));};
const robotDefNu=(st,d)=>{st=st||G.st;return st.def+armureDef(st,d===undefined?eqDe('armure'):d);};
const robotDef=()=>robotDefNu()+terrMod(G.px,G.py);
/* La mort de la foreuse est décidée ici, et seulement ici (28 novembre 2026, hack SURSIS) : à 0 de vie, sursisSauve (14g) peut
   la remettre à 1 PV une fois. Renvoie true si la foreuse est détruite. La descente (14b) appelle sursisSauve elle-même. */
function mortForeuse(o){if(!G||!G.st||G.st.vie>0)return false;if(typeof sursisSauve==='function'&&sursisSauve())return false;
  G.over=Object.assign({dead:true},o||{});return true;}
// dépense d'énergie (une seule porte d'entrée : un hack ou un objet pourrait la renchérir ; SYMBIOSE ne le fait plus depuis le
// 28 novembre 2026, elle joue sur la vie et le fuel)
const coutE=c=>c;
const roll=ch=>Math.random()*100<ch;
const chanceCol=ch=>ch>=70?'var(--c1)':ch>=40?'var(--c3)':'var(--life)';
/* Attaque d'un ennemi sur la foreuse. o.sur : par surprise (touche toujours, critique). */
/* Articles (17 novembre 2026) : chaque espèce porte son genre (`fem`), au lieu de l'article figé d'avant, qui donnait
   « l'puce » et « le torpille ». Élision devant une voyelle, et pas de s au pluriel sur un nom qui finit déjà par s
   (le Relais). Nom toujours en minuscules dans les messages. */
const nomDe=sp=>sp.n.toLowerCase();
const leNom=sp=>{const n=nomDe(sp);return /^[aeiouyéèêîïôâ]/i.test(n)?'l’'+n:(sp.fem?'la ':'le ')+n;};
const LeNom=sp=>{const a=leNom(sp);return a[0].toUpperCase()+a.slice(1);};
const unNom=sp=>(sp.fem?'une ':'un ')+nomDe(sp);
const UnNom=sp=>{const a=unNom(sp);return a[0].toUpperCase()+a.slice(1);};
const LesNoms=sp=>{const n=nomDe(sp);return 'Les '+n+(/s$/.test(n)?'':'s');};
function hurtRobot(b,sp,o){sp=sp||BEASTS[b.sp];o=o||{};const le=LeNom(sp),nom='',verbe=o.laser?'tire':'attaque';
  // la foreuse est attaquée, que le coup porte ou non : les puces qui suivent attaquent
  const ch=hitChance(sp.pre,robotDef());engage();
  // geste : le bond de l'attaquant, ou le trait du laser — droit sur la foreuse s'il touche, à côté s'il rate
  const geste=rate=>{if(!o.laser){addFx({kind:'lunge',beast:b,dx:Math.sign(G.px-b.x),dy:Math.sign(G.py-b.y),dur:200});return;}
    const an=Math.random()*Math.PI*2,r=rate?10+Math.random()*5:0;if(G.px!==b.x)b.dir=Math.sign(G.px-b.x);SFX.laser();
    addFx({kind:'laser',o:b,x:G.px,y:G.py,ox:Math.round(Math.cos(an)*r),oy:Math.round(Math.sin(an)*r),dur:rate?420:300});};
  if(!o.sur&&!roll(ch)){geste(true);addFx({kind:'num',x:G.px,y:G.py,txt:'0',col:'#8aa9a2',dur:750});
    if(!o.laser)SFX.whoosh();sayMore(`${le}${nom} ${verbe} et rate (${ch} %).`);return;}
  geste();
  // surrégime : toujours critique ; module de puissance : +25 % par module
  // coup critique de l'ennemi : selon sa stat CRIT
  const cr=o.sur||b.bers>0||roll(sp.crit||0),dm=Math.round(dmgDe(sp)*(cr?CRIT_X:1)*(1+.25*(b.pow||0)));
  // foreuse touchée : secousse adoucie le 28 novembre 2026 (avant 5 / 9 px, 220 / 320 ms)
  addFx({kind:'shake',amp:cr?5:3,dur:cr?220:150});G.st.vie=Math.max(0,G.st.vie-dm);
    addFx({kind:'num',x:G.px,y:G.py,txt:'-'+dm+(cr?'!':''),col:PAL['4'],dur:cr?1000:750});if(!o.laser)SFX.bite();
    sayMore(`${le}${nom} ${verbe}${o.sur?' par surprise':cr?' : coup critique':''} : −${dm} vie.`,'warn');
  mortForeuse();}
// Une fois par battement : effets durables sur la foreuse
function effTick(){const E=G.eff;if(!E||G.over)return;
  if(E.poison>0){E.poison--;const dm=Math.min(G.st.vie,E.pdmg||2);G.st.vie-=dm;
    addFx({kind:'num',x:G.px,y:G.py,txt:'-'+dm,col:PAL['4'],dur:750});
    if(G.st.vie<=0&&mortForeuse()){sayMore('Le poison achève '+NOM_FOREUSE+'.','warn');return;}
    if(!E.poison)sayMore('Le poison est éliminé.','good');}
  // réparation et recharge réparties sur plusieurs battements (28 novembre 2026) : une part égale du reste à chaque battement
  for(const [k,champ,mx] of [['repar','vie','vieMax'],['recharge','energie','energieMax']]){const r=E[k];if(!r)continue;
    if(r.t>0){const p=r.v/r.t;r.v-=p;r.t--;G.st[champ]=Math.min(G.st[mx],G.st[champ]+p);}if(!(r.t>0))delete E[k];}
  if(E.glu>0&&--E.glu===0)sayMore('La glu se détache : '+NOM_FOREUSE+' retrouve sa vitesse.','good');
  if(E.berserk>0&&--E.berserk===0)sayMore('Le surrégime retombe.','info');
  if(E.camo>0&&--E.camo===0)sayMore('Le camouflage optique s’éteint.','info');
  fumTick();}
/* Mine (19 novembre 2026) : elle fonce sur la foreuse ; arrivée à une case, elle s'arme (elle clignote) et ne bouge plus,
   puis explose 2 à 3 battements plus tard (22 novembre 2026 ; avant 1 à 3 : à 1, elle sautait au battement suivant, sans
   laisser le temps de réagir). L'explosion frappe un carré de 3 × 3 centré sur elle, plus 5 cases tirées au hasard parmi
   les 12 qui le bordent par un côté (22 novembre 2026, voir zoneBoom) : la foreuse et toute créature qui s'y trouve. Ses dégâts sont ceux de sa fiche (dégâts min et max du Bestiaire). Détruite avant, elle n'explose pas. */
/* Englueur (21 novembre 2026) : un jet de glu à distance. S'il touche, la foreuse est engluée GLU_DUREE battements (pas deux
   fois plus longs, voir stepDur) ; le jet lui-même ne blesse pas. 3 battements jusqu'au 28 novembre 2026, 6 depuis. */
const GLU_DUREE=6;
function glue(b,sp){const ch=hitChance(sp.pre,robotDef());engage();if(G.px!==b.x)b.dir=Math.sign(G.px-b.x);SFX.drift();
  // une boule de glu, plus un trait de laser (22 novembre 2026)
  const rate=!roll(ch),an=Math.random()*Math.PI*2,r=rate?.8:0;
    addFx({kind:'boule',ax:b.x,ay:b.y,bx:G.px+Math.cos(an)*r,by:G.py+Math.sin(an)*r,dur:320});
  if(rate){sayMore(`${LeNom(sp)} crache sa glu et rate (${ch} %).`);return;}
  G.eff=G.eff||{};G.eff.glu=Math.max(G.eff.glu||0,GLU_DUREE);addFx({kind:'num',x:G.px,y:G.py,txt:'glu',col:PAL['2'],dur:900});
    sayMore(`${LeNom(sp)} englue ${NOM_FOREUSE} : il avance deux fois moins vite pendant ${GLU_DUREE} battements.`,'warn');}
/* Zone d'une explosion (mine, charge sismique ; 22 novembre 2026) : le carré de 3 × 3 centré sur (x, y), plus 5 cases tirées
   au hasard parmi les 12 qui le bordent par un côté (les coins du 5 × 5, qui ne le touchent que par un angle, en sont exclus).
   Rend une liste de [x, y] ; dansZone teste une case. L'effet « boom » reçoit la même liste pour dessiner les flammes. */
const BOOM_EXTRA=5;
function zoneBoom(x,y){const out=[],bord=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)out.push([x+dx,y+dy]);
  for(let d=-1;d<=1;d++)bord.push([x+d,y-2],[x+d,y+2],[x-2,y+d],[x+2,y+d]);
  for(let n=0;n<BOOM_EXTRA&&bord.length;n++)out.push(bord.splice(rnd(0,bord.length-1),1)[0]);
  return out;}
const dansZone=(z,x,y)=>z.some(c=>c[0]===x&&c[1]===y);
/* Une mine abattue à distance (décharge de batterie, laser, onde sismique) explose ; abattue au contact par la foreuse, elle
   éclate comme les autres sans exploser (28 novembre 2026). À appeler une fois la mine retirée de la liste. */
function minePartie(c){if(G&&!G.over&&c&&BEASTS[c.sp]&&BEASTS[c.sp].mine)explose(c);}
function explose(b){const sp=BEASTS[b.sp],k=G.beasts.indexOf(b);if(k>=0)G.beasts.splice(k,1);
  const zone=zoneBoom(b.x,b.y),dans=o=>dansZone(zone,o.x,o.y),vu=vis[idx(b.x,b.y)];
  addFx({kind:'boom',x:b.x,y:b.y,cases:zone,dur:420});
    if(vu||dans({x:G.px,y:G.py})||cheb(b,G.px,G.py)<=10){addFx({kind:'shake',amp:9,dur:320});SFX.explode();}
  for(const [liste,fiches] of [[G.beasts,BEASTS],[G.animals||[],SPECIES]])for(const o of [...liste])if(dans(o)){const dm=dmgDe(sp);
    o.hp=(o.hp??pvDe(fiches[o.sp]))-dm;
    addFx({kind:'num',x:o.x,y:o.y,txt:'-'+dm,col:PAL['3'],dur:750});if(o.hp<=0){liste.splice(liste.indexOf(o),1);bleed(o.x,o.y);
      if(liste===G.beasts)butinMort(o);else if(typeof jnDetruit==='function')jnDetruit(o,0);}}
  if(dans({x:G.px,y:G.py})){const dm=dmgDe(sp);G.st.vie=Math.max(0,G.st.vie-dm);
    addFx({kind:'num',x:G.px,y:G.py,txt:'-'+dm,col:PAL['4'],dur:1000});
    sayMore(`La mine explose : −${dm} vie.`,'warn');mortForeuse();}
  else if(vu)sayMore('La mine explose.','warn');
  else if(cheb(b,G.px,G.py)<=10)sayMore('Une explosion, tout près.','warn');
  for(const q of [...(G.balises||[])])if(dans(q))baliseCoup(q,dmgDe(sp));   // une balise posée dans la zone encaisse aussi
  // l'explosion brise la roche et la montagne tendre de sa zone (22 novembre 2026), et aussi les murs, les portes et les
  // machines (24 novembre 2026). Seule la roche dure tient : la charge sismique reste le seul moyen de l'entamer. Le métal
  // et la Matière que la roche cachait tombent au sol.
  let roches=0,bat=0;
  for(const [zx,zy] of zone){if(zx<1||zy<1||zx>=W-1||zy>=H-1)continue;
    const j=idx(zx,zy),v=G.t[j],dur=v===MACHINE||v===DOOR||v===VITRE||bati(v)||machCasse(v);if(v!==ROCK&&v!==MOUNT&&!dur)continue;
    if(machCasse(v)&&G.art)delete G.art[j];
    G.t[j]=RUBBLE;if(G.dmg)delete G.dmg[j];if(dur)bat++;else roches++;
    if(G.ore&&G.ore[j]&&!oreSol(G.ore[j]))G.ore[j]=(oreMat(G.ore[j])?'m':'')+'sol'+oreLv(G.ore[j]);}
  if(roches||bat){computeFOV();
    if(vu&&roches)sayMore(`L’explosion pulvérise ${roches} case${roches>1?'s':''} de roche.`);
    if(vu&&bat)sayMore(`L’explosion éventre ${bat} case${bat>1?'s':''} de bâti.`);}}
/* Sentinelle (19 novembre 2026 ; d'abord « Paralyzor », qui accrochait la foreuse et la paralysait — retiré le soir même à la
   demande de l'utilisateur). Elle tire un laser jusqu'à sp.laser cases, en ligne de vue, une fois par battement : un jet
   pour toucher ordinaire, et le trait rouge se voit toujours — droit sur la foreuse s'il touche, à côté s'il rate.
   La clé interne de l'espèce reste `paralyzor`, pour que les groupes déjà réglés continuent de marcher. */
// une mine armée clignote : le rendu doit tourner
const animVif=()=>!!(G&&(PHASE||(G.beasts&&G.beasts.some(b=>b.fuse>0))||(G.balises&&G.balises.length)||(typeof PONT_AN!=='undefined'&&PONT_AN.size)));
/* Le battement, côté ennemis : détection, alarmes, mémoire, effets qui s'épuisent, mèche des mines, soins du
   Soudeur. Les pas et les coups se jouent sur l'horloge de chaque créature, dans beastJoue. Ce qui est décidé ici
   (b.sees, b.hunt) sert jusqu'au battement suivant. */
function beastsAct(){
  turnStealth();distReset();
  if(!G.beasts||!G.beasts.length||G.over)return;baliseTick();
    let charged=null;const alarms=[],boom=[];packTick();
  for(const b of G.beasts){if(G.over)break;const sp=BEASTS[b.sp];
    if(b.bers>0)b.bers--;if(b.camo>0)b.camo--;if(b.tient&&!nearRobot(b))b.tient=0;
    if(b.stun>0){b.stun--;continue;}                                                 // étourdi par une batterie : il ne fait rien
    const sees=aOuvrage(b)?false:voitForeuse(b,b.hunt>0);   // à l'ouvrage, elle ne voit pas la foreuse (ouvrTick)
    if(sees){if(!b.hunt&&sp.alarm)alarms.push(b);if(!b.hunt&&beastVisible(b))charged=charged||sp;if(!b.hunt)alerte(b);b.hunt=1;spot(b);
      if(G.px!==b.x)b.dir=Math.sign(G.px-b.x);
      // seuls les relais partagent ce qu'un des leurs voit — pas les autres espèces de leur groupe (20 novembre 2026)
      if(sp.pack)for(const o of mates(b))if(BEASTS[o.sp].pack){if(!o.hunt)alerte(o);o.hunt=1;spot(o);}}
    else if(b.hunt&&b.search>0&&--b.search===0){b.hunt=0;forget(b);}                // fouille terminée : il oublie
    else if(b.hunt&&!b.mem)b.hunt=0;
    b.sees=sees;
    if(b.salle!=null&&b.hunt>0)b.libre=1;   // ennemi de module alerté : il peut désormais sortir de sa salle
    if(alarms.length&&alarms[alarms.length-1]===b)raiseAlarm(b);
    // mine armée : la mèche brûle en battements, comme avant (2 à 3)
    if(sp.mine&&b.fuse>0&&--b.fuse<=0)boom.push(b);
    // soudeur : répare l'allié le plus abîmé à portée
    if(sp.soin&&!b.stun){let c=null,m=0;for(const o of G.beasts){if(o===b||cheb(o,b.x,b.y)>(sp.portee||3))continue;
      const q=pvDe(BEASTS[o.sp])-o.hp;if(q>m){m=q;c=o;}}
      if(c){const h=Math.min(sp.soin,m);c.hp+=h;if(beastVisible(c)){addFx({kind:'num',x:c.x,y:c.y,txt:'+'+h,col:PAL['2'],dur:750});
        addFx({kind:'laser',o:b,x:c.x,y:c.y,ox:0,oy:0,dur:260});}}}
  }
  for(const b of boom)if(G.beasts.includes(b)&&!G.over)explose(b);
  if(charged){sayMore(`${LeNom(charged)} vous a repéré et charge !`,'warn');SFX.roar();}
}
/* Une action d'ennemi, sur son horloge. Rend la durée de ce qu'il vient de faire : un coup (dcoup, multiplié par
   sp.cadence pour la glu) ou un pas (dpas, allongé par le terrain). Dans l'ordre : étourdi, balise qui l'attire,
   mine (armée elle ne bouge plus, sinon elle s'arme au contact), recul, glu, laser, corps à corps, déplacement. */
function beastJoue(b){const sp=BEASTS[b.sp],fits=(x,y)=>beastFits(b,x,y),mouille=mouilleOk(sp,b);
  if(b.stun>0)return dpasDe(b,sp);                                   // étourdi : son temps passe sans qu'il agisse
  // attiré par une balise posée : il s'acharne sur elle (23 novembre 2026)
  if(b.leurre){const d=baliseJoue(b,sp);if(d)return d;}
  if(sp.mine){
    if(b.fuse>0)return dcoupDe(b,sp);                                // armée : elle attend l'explosion, sans plus bouger
    if(b.hunt>0&&cheb(b,G.px,G.py)<=1){b.fuse=rnd(2,3);
      if(beastVisible(b)){sayMore('La mine s’arme !','warn');SFX.spot();}return dcoupDe(b,sp);}}
  // il s'écarte ; acculé, il se bat
  if(sp.recul&&b.hunt>0&&b.sees&&cheb(b,G.px,G.py)<=sp.recul){const x0=b.x,y0=b.y;stepAway(b,fits);
    if(b.x!==x0||b.y!==y0)return dpasDe(b,sp);}
  // entre deux jets, il tient sa distance
  if(sp.glu&&b.hunt>0&&b.sees&&cheb(b,G.px,G.py)<=sp.glu&&cheb(b,G.px,G.py)>1&&los(b.x,b.y,G.px,G.py)){
    glue(b,sp);return dcoupDe(b,sp)*(sp.cadence||3);}
  // sentinelle et artilleur : ils tirent dès qu'ils sont à portée, et le temps du tir tient lieu de cadence
  if(sp.laser&&b.hunt>0&&b.sees&&cheb(b,G.px,G.py)<=sp.laser&&los(b.x,b.y,G.px,G.py)){
    hurtRobot(b,sp,{laser:1});return dcoupDe(b,sp);}
  if(b.hunt>0&&nearRobot(b)){if(sp.bloque&&!b.tient){b.tient=1;
    if(beastVisible(b)){sayMore(`${LeNom(sp)} agrippe ${NOM_FOREUSE} : il ne peut plus se déplacer tant que l’ennemi le tient.`,'warn');SFX.blocked();
    }}hurtRobot(b);return dcoupDe(b,sp);}
  if(b.hunt>0&&b.sees)chaseStep(b,distCarte(mouille,sp.vol),fits);
  else if(b.hunt>0&&b.search>0)searchStep(b,fits,DC,mouille);        // fouille autour du dernier point connu
  // vers la dernière position connue ; sans position connue il n'a plus rien à suivre (le battement lui ôtera la chasse)
  else if(b.hunt>0&&b.mem)seekStep(b,fits,DC,mouille);
  else{   // au calme : patrouille, retour à terre d'un terrestre, bande ou errance — un pas par battement au plus,
          // quelle que soit la vitesse de l'espèce (règle du 20 novembre 2026, conservée telle quelle)
    if(!ouvrJoue(b,fits)&&!patMove(b,fits)&&!sortEau(b,sp,fits)){if(b.pack>=0&&patDe(b)!=='errance')packMove(b);else errStep(b,fits);}
    return Math.max(TICK,dpasDe(b,sp));}
  return dpasDe(b,sp);}
// L'énergie se recharge à chaque battement ; attendre sur place la recharge WAIT_REGEN fois plus vite (13 novembre 2026).
// Depuis le 28 novembre 2026, la vie remonte aussi seule et le fuel baisse : survieTick.
function regen(wait){if(G.over)return;G.st.energie=Math.min(G.st.energieMax,G.st.energie+G.st.power/POW_BASE*(wait?WAIT_REGEN:1)*(1+(G.st.regen||0)/100));
  survieTick(wait);}   // regen : hack RÉGÉN.CELL (14g)
/* ---------- Fuel et vie qui remonte (28 novembre 2026, chantier « Survie », bloc B ; valeurs : REGLES, 00-base) ----------
   - Le fuel baisse d'un point tous les FUEL_BAISSE_BAT battements, en permanence (× SYMB_FUEL avec le hack SYMBIOSE).
   - À sec : −1 de vie tous les SEC_PERTE_BAT battements, et plus aucune réparation automatique.
   - Sinon la vie remonte d'un point tous les VIE_MARCHE_BAT battements, ou tous les VIE_REPOS_BAT au repos (wait : la
     foreuse est à l'arrêt et passe son tour) ; × SYMB_VIE avec SYMBIOSE. Les compteurs (fuelT, secT, vieT) vivent dans G.st :
     ils suivent la foreuse d'un niveau à l'autre et dans une partie enregistrée.
   G.reposT : le tour où la foreuse s'est reposée en dernier (statut « Repos », 11-interface). */
function fuelInit(st){if(!st)return;if(!(st.fuelMax>0))st.fuelMax=REGLES.FUEL_MAX;if(typeof st.fuel!=='number'||!isFinite(st.fuel))st.fuel=st.fuelMax;}
const fuelAlerte=st=>st.fuel<st.fuelMax*REGLES.FUEL_ALERTE;
// le fuel change : messages au passage sous l'alerte et à sec
function fuelPose(st,n){const av=st.fuel;st.fuel=Math.max(0,Math.min(st.fuelMax,n));
  if(st.fuel<=0&&av>0)sayMore('FUEL : 0. RÉSERVE À SEC. RÉPARATION SUSPENDUE. COQUE EN DÉGRADATION.','warn');
  else if(fuelAlerte(st)&&!(av<st.fuelMax*REGLES.FUEL_ALERTE))sayMore(`FUEL : ${Math.round(REGLES.FUEL_ALERTE*100)} %. RÉSERVE BASSE. SOURCE : ÉCLATS DE MÉTAL.`,'warn');
  return st.fuel-av;}
function survieTick(wait){const st=G.st;if(!st||G.over)return;fuelInit(st);const symb=st.symb>0;
  st.fuelT=(st.fuelT||0)+(symb?REGLES.SYMB_FUEL:1);
  while(st.fuelT>=REGLES.FUEL_BAISSE_BAT-1e-9){st.fuelT-=REGLES.FUEL_BAISSE_BAT;if(st.fuel>0)fuelPose(st,st.fuel-1);}
  if(wait)G.reposT=G.turn;
  if(st.fuel<=0){st.vieT=0;st.secT=(st.secT||0)+1;
    if(st.secT>=REGLES.SEC_PERTE_BAT){st.secT=0;st.secN=(st.secN||0)+1;st.vie-=1;
      if(typeof addFx==='function')addFx({kind:'num',x:G.px,y:G.py,txt:'-1',col:PAL['4'],dur:750});
      if(st.vie<=0&&mortForeuse({fuel:1}))sayMore('FUEL : 0. COQUE : 0. UNITÉ PERDUE.','warn');}
    return;}
  st.secT=0;
  if(st.vie<=0||st.vie>=st.vieMax){st.vieT=0;return;}
  st.vieT=(st.vieT||0)+(symb?REGLES.SYMB_VIE:1)/(wait?REGLES.VIE_REPOS_BAT:REGLES.VIE_MARCHE_BAT);
  if(st.vieT>=1-1e-9){st.vieT-=1;st.vie=Math.min(st.vieMax,st.vie+1);}}
// la descente rend du fuel (07-generation, niveauSuivant)
function fuelDescente(){const st=G.st;fuelInit(st);const g=fuelPose(st,st.fuel+REGLES.FUEL_DESCENTE);
  if(g>0)sayMore(`FUEL : +${g} RÉCUPÉRÉ DANS LE PUITS. RÉSERVE : ${Math.floor(st.fuel)}/${st.fuelMax}.`,'good');}
// Coup de foreuse : consomme de l'énergie ; refusé si la réserve est insuffisante
function spend(){const c=coutE(G.st.cout);if(G.st.energie<c){say(`Énergie insuffisante pour frapper (${Math.floor(G.st.energie)}/${c}). Attendez qu’elle se recharge.`,'warn');
  SFX.blocked();render();return false;}G.st.energie-=c;return true;}
const TRACK_LIFE=10;   // tours avant que la trace des chenilles ait disparu (5 jusqu'au 25 novembre 2026)
// Bande : chaque cafar reste à PACK_R cases au plus du centre de son groupe, sinon il y revient.
// Hors chasse, la bande voyage vers un point accessible tiré au hasard, s'y arrête PACK_PAUSE tours, puis repart.
const PACK_R=4,PACK_PAUSE=50;
function packBfs(tx,ty){const d=new Int16Array(W*H).fill(-1),q=[idx(tx,ty)];d[q[0]]=0;
  for(let k=0;k<q.length;k++){const c=q[k],x=c%W,y=(c/W)|0;for(const[dx,dy]of DIRS){const a=x+dx,b=y+dy;
    if(a<1||b<1||a>=W-1||b>=H-1)continue;const j=idx(a,b),v=G.t[j];if(d[j]>=0||!diagOk(x,y,dx,dy)||!canWalk(v,false))continue;d[j]=d[c]+1;
    q.push(j);}}return d;}
function packTarget(P,cx,cy){for(let t=0;t<40;t++){const x=rnd(2,W-3),y=rnd(2,H-3),v=G.t[idx(x,y)];
  if(!canWalk(v,false)||Math.hypot(x-cx,y-cy)<10)continue;
    const d=packBfs(x,y);if(d[idx(Math.round(cx),Math.round(cy))]<0&&d[idx(Math.floor(cx),Math.floor(cy))]<0)continue;P.tx=x;P.ty=y;
      P.dist=d;P.pause=0;return;}
  P.pause=PACK_PAUSE;}
// Une fois par tour : chaque bande hors chasse avance vers sa destination ou fait sa pause
function packTick(){G.packs=G.packs||{};const groups={};
  for(const b of G.beasts)if(b.pack>=0)(groups[b.pack]=groups[b.pack]||[]).push(b);
  for(const id in groups){const m=groups[id],P=G.packs[id]=G.packs[id]||{pause:rnd(0,PACK_PAUSE)};if(m.some(b=>b.hunt>0))continue;
    {const R=G.patr&&G.patr[m[0].gi];if(R&&R.pat!=='voyage'){P.dist=null;P.pause=0;continue;}}
    const [cx,cy]=packCenter(m);
    if(P.pause>0){if(--P.pause===0)packTarget(P,cx,cy);continue;}
    if(!P.dist||P.tx==null){packTarget(P,cx,cy);continue;}
    if(Math.max(Math.abs(cx-P.tx),Math.abs(cy-P.ty))<=2){P.pause=PACK_PAUSE;P.dist=null;P.bh=null;P.bl=0;continue;}
    // bloquée PAT_BLOC + 2 battements : la bande change de destination
    const h=Math.min(...m.map(b=>{const v=P.dist[idx(b.x,b.y)];return v<0?9999:v;}));
    if(P.bh==null||h<P.bh){P.bh=h;P.bl=0;}else if(++P.bl>=PAT_BLOC+2){P.bl=0;P.bh=null;packTarget(P,cx,cy);}}}
function packMove(b){const P=G.packs&&G.packs[b.pack];
  if(packStep(b))return;                                   // trop loin des siens : il revient
  if(P&&P.dist&&!P.pause){let best=null,bv=P.dist[idx(b.x,b.y)];if(bv<0)bv=9999;   // voyage : il avance vers la destination
    for(const[dx,dy]of DIRS){const nx=b.x+dx,ny=b.y+dy;if(!diagOk(b.x,b.y,dx,dy)||!beastFits(b,nx,ny)||!packOk(b,nx,ny))continue;
      const v=P.dist[idx(nx,ny)];if(v>=0&&v<bv){bv=v;best=[nx,ny,dx];}}
    if(best){b.x=best[0];b.y=best[1];if(best[2])b.dir=best[2];return;}}
  // pause : il piétine sur place
  if(Math.random()<.25){const[dx,dy]=DIRS[rnd(0,7)];if(beastFits(b,b.x+dx,b.y+dy)&&diagOk(b.x,b.y,dx,dy)&&packOk(b,b.x+dx,b.y+dy)){b.x+=dx;
    b.y+=dy;if(dx)b.dir=dx;}}
}
const mates=b=>G.beasts.filter(o=>o!==b&&o.pack===b.pack&&o.pack>=0);
const packCenter=m=>[m.reduce((s,o)=>s+o.x,0)/m.length,m.reduce((s,o)=>s+o.y,0)/m.length];
function packOk(b,x,y){const m=mates(b);if(!m.length)return true;const [cx,cy]=packCenter(m);
  return Math.max(Math.abs(x-cx),Math.abs(y-cy))<=PACK_R;}
function packStep(b){const m=mates(b);if(!m.length)return false;const [cx,cy]=packCenter(m);
  if(Math.max(Math.abs(b.x-cx),Math.abs(b.y-cy))<=PACK_R)return false;
  let best=null,bd=Math.hypot(b.x-cx,b.y-cy);
  for(const[dx,dy]of DIRS){const nx=b.x+dx,ny=b.y+dy;if(!diagOk(b.x,b.y,dx,dy)||!beastFits(b,nx,ny))continue;
    const d=Math.hypot(nx-cx,ny-cy);if(d<bd){bd=d;best=[nx,ny,dx];}}
  if(best){b.x=best[0];b.y=best[1];if(best[2])b.dir=best[2];return true;}return false;}
// Cri d'alerte (désactivé le 13 novembre 2026 : sp.alarm=false pour tous) : tous les ennemis à 5 cases ou moins du cafar se mettent en chasse
const ALARM_R=5;
function raiseAlarm(b){const sp=BEASTS[b.sp];let n=0;
  // le cri transmet la position de la foreuse
  for(const o of G.beasts)if(o!==b&&Math.max(Math.abs(o.x-b.x),Math.abs(o.y-b.y))<=ALARM_R){if(!o.hunt){n++;alerte(o);}o.hunt=1;spot(o);}
  for(const a of (G.animals||[]))if(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=ALARM_R){if(!a.aware){n++;alerte(a);}a.aware=1;spot(a);}
  if(beastVisible(b)||n){addFx({kind:'num',x:b.x,y:b.y,txt:'!',col:PAL['3'],dur:900});SFX.screech();
    sayMore(`Un cafar pousse un cri d’alerte${n?` : ${n} ennemi${n>1?'s':''} alerté${n>1?'s':''}`:''} !`,'warn');}}
function bleed(x,y){gore(x,y);}   // plus de tache de sang : étincelles et débris (10-rendu)

