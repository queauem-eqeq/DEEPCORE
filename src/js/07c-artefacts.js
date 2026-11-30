NP.module('artefacts',function(NP,ET,ACC){
Object.assign(NP.m.artefacts,{artefactsSains,saveArtefacts,artLibre,artefacts,antVis,antAllume,antAnime0,antenneUse,terminalUse,buildArtefacts,openArtefacts,closeArtefacts});
const mBase=NP.m.base,mBatiments=NP.m.batiments,mGeneration=NP.m.generation,mSons=NP.m.sons,mRendu=NP.m.rendu,mTerminaux=NP.m.terminaux,mSouris=NP.m.souris;
const mDNiveaux=NP.m.dNiveaux;
/* ---------- Artefacts (20 novembre 2026) ----------
   Des systèmes qui viennent se greffer sur chaque carte, à l'intérieur des bâtiments. Chacun s'active ou se coupe pour la
   génération, et a une fréquence sur trois crans [− = +] (Lab → Artefacts, mémorisé sous np-artefacts).
   1. Antenne   : la foreuse l'active en avançant dessus ; elle s'allume pour de bon et tient en vue un disque de 30 cases de
                  large autour d'elle : le brouillard n'y revient pas (antVis).
   2. Herbe     : des pièces entièrement envahies d'herbes, hautes et basses mêlées.
   3. Machines  : dix machines hors d'usage, posées en obstacles dans certaines pièces. Elles barrent le pas mais pas la vue
                  (au contraire des piliers). Une charge sismique les réduit en gravats.
   4. Terminal  : la foreuse l'active en avançant dessus ; il ouvre le menu DATA / CONNEXION / ENCODAGE (07i-terminaux).
   Terrains : MACHINE, ANTENNA, TERMINAL (00-base). G.art[case] : la variante d'une machine, l'état d'une antenne (1 = allumée),
   le texte d'un terminal. Posés par artefacts(), appelé à la fin de la génération des bâtiments. */
const ART_LISTE=[['antenne','Antenne','Au contact, un menu DATA / CONNEXION : sa connexion lève le brouillard 15 tours sur un disque de 30 cases, puis y signale les ennemis par un point rouge.',[.5,1,2]],
  ['herbe','Pièces envahies d’herbe','Des pièces remplies d’herbes hautes et basses mêlées.',[.08,.18,.35]],
  ['machines','Machines','Dix machines hors d’usage posées en obstacles : elles barrent le pas, pas la vue.',[.15,.35,.6]],
  ['terminal','Terminal','Au contact, un menu DATA / CONNEXION / ENCODAGE : une donnée, des portes, lasers ou pièces secrètes proches, la liaison au noyau. Deux au moins par niveau.',[1,2,4]],
  // machines (21 novembre 2026, 07f-machines) : nombre de salles par carte dans la grande base ; un tiers ailleurs (le fabricateur : partout pareil)
  ['lasers','Tourelles laser','Des tourelles encastrées dans un mur balaient la pièce par bandes. Aucun avertissement : chaque bande a son rythme.',[1,2,4]],
  ['croix','Croix laser','Un champ de pylônes qui éclairent leurs quatre cases voisines, chacun à son rythme.',[1,2,3]],
  ['ponts','Ponts à levier','Un gouffre prend presque toute la salle ; le levier, au pied du pont, le déploie. Passage obligé, ou cul-de-sac avec butin.',[.5,1.5,3]],
  ['piles','Piles, socles et dépôts','Une grille d’énergie garde un dépôt ; son socle est devant. La pile attend près de son distributeur, dans la pièce voisine.',[.5,1.5,3]],
  ['pieges','Salles piégées','Un butin au milieu de la pièce, des relais cachés dans les murs : ils surgissent quand on le ramasse.',[.5,1,2]],
  ['vitrines','Vitrines','Une petite pièce en cul-de-sac, trois lots sous vitrine : on n’en emporte qu’un.',[.4,1,2]],
  ['station','Station de réparation','Vie et énergie au maximum, une seule fois. Le bruit attire les ennemis proches.',[.3,.7,1.2]],
  ['fabric','FABLAB','Fabrique des objets contre de la Matière {µ}.',[.5,1,2]]];
// réglage du joueur, relu le 21 novembre 2026 à 23 h 39 (croix laser désactivée, machines en fréquence normale) ; terminaux fréquents (29 novembre 2026, 4 h 25)
const ARTEFACTS_DEF=()=>({antenne:{on:1,f:1},herbe:{on:1,f:1},machines:{on:1,f:1},terminal:{on:1,f:2},lasers:{on:1,f:1},croix:{on:0,f:1},ponts:{on:1,f:1},piles:{on:1,f:1},pieges:{on:1,f:1},vitrines:{on:1,f:1},station:{on:1,f:1},fabric:{on:1,f:1}});
/* Niveaux de profondeur où un artefact peut apparaître (fenêtre LIFE). Réglage du joueur relu le 29 novembre 2026 à 12 h 12 :
   antenne, machines, FABLAB et terminaux au niveau 1 ; les autres à aucun niveau pour l'instant (les niveaux 2 et 3 seront
   refondus). Avant : lasers 2-3, croix 3, piles 2-3, pièges 2-3, FABLAB 2-3, ponts 3, station 3, le reste partout. */
const ART_NIV_DEF={antenne:[1],machines:[1],fabric:[1],terminal:[1],herbe:[],lasers:[],croix:[],piles:[],pieges:[],ponts:[],station:[],vitrines:[]},ART_NIVS=mBase.NIVS;
function artefactsSains(d){const o=ARTEFACTS_DEF();for(const [k] of ART_LISTE)o[k].niv=(ART_NIV_DEF[k]||ART_NIVS).slice();
  if(d&&typeof d==='object')for(const [k] of ART_LISTE)if(d[k]){o[k].on=d[k].on?1:0;o[k].f=[0,1,2].includes(+d[k].f)?+d[k].f:1;
    if(Array.isArray(d[k].niv))o[k].niv=ART_NIVS.filter(n=>d[k].niv.includes(n));}return o;}
// l'artefact est-il permis sur la carte en cours de génération ? (actif dans le Lab, et permis à ce niveau)
const artOn=k=>{const a=ET.ARTEFACTS[k];return !!(a&&a.on&&(!a.niv||a.niv.includes(mBase.nivBorne(typeof ET.NIV_GEN==='number'?ET.NIV_GEN:1))));};
ET.ARTEFACTS=artefactsSains(null);
try{ET.ARTEFACTS=artefactsSains(JSON.parse(localStorage.getItem('np-artefacts')||'null'));}catch(e){}
function saveArtefacts(){try{localStorage.setItem('np-artefacts',JSON.stringify(ET.ARTEFACTS));}catch(e){}mBase.touchLocal();}
// sélecteur de fréquence à trois crans, partagé avec la fenêtre Groupes
const freqHtml=(v,nom)=>`<span class="freq" role="group" aria-label="Fréquence : ${nom}">${[['−','rare'],['=','normale'],['+','fréquente']].map(([s,l],i)=>`<button data-fq="${i}" aria-pressed="${i===v}" aria-label="Fréquence ${l}" title="Fréquence ${l}">${s}</button>`).join('')}</span>`;

/* Textes des terminaux : des fragments de journal laissés par ceux qui ont bâti ces structures. Un terminal garde le sien. */
const TERM_TXT=[
  ['Journal de forage · entrée 114','Le trépan a calé à 2 300 mètres. La roche du cœur ne cède à rien de ce que nous avons apporté. Demande de charges sismiques transmise à l’orbiteur. Pas de réponse depuis neuf jours.'],
  ['Note de service','Rappel à tout le personnel : les portes se referment seules. Ne laissez rien dans l’embrasure, et surtout pas vous. La maintenance ne viendra plus avant la relève.'],
  ['Relevé de l’antenne','Signal propre sur vingt cases, puis plus rien. Quelque chose brouille la surface au-delà. Les relais reviennent toujours par le même chemin : ils se parlent, nous en sommes sûrs maintenant.'],
  ['Inventaire · réserve 3','Réparobots : 2. Batteries : 2. Fumigènes : 2. Charges : 2. Clés : une de moins que de serrures, comme d’habitude. Celui qui a fermé la réserve du fond est prié de se signaler.'],
  ['Message non envoyé','Les machines du dehors ne sont pas hostiles tant qu’on ne les regarde pas. Elles font leur ronde. Nous avons appris les horaires. Hier, l’une d’elles a changé d’itinéraire.'],
  ['Consigne de sécurité','En présence d’une mine : ne restez pas à côté. Elle clignote avant d’exploser. Trois battements, parfois moins. Comptez en reculant.'],
  ['Journal personnel','Les herbes ont gagné la salle des cuves. Personne ne sait d’où viennent les graines. On s’y cache bien, cela dit. Les sentinelles ne tirent pas sur ce qu’elles ne voient pas.'],
  ['Dernière entrée','Le noyau est plus près qu’on ne le pensait. Le site est derrière la dernière porte. Nous laissons '+ET.NOM_FOREUSE+' suivante finir le travail.']];

// une case de pièce où poser un obstacle sans rien couper : pas devant un passage, et les cases praticables autour d'elle restent d'un seul tenant
function artLibre(B,i,site){const t=ET.G.t;if(t[i]!==mBase.FLOOR||ET.G.cles[i]||i===site||(ET.G.art&&ET.G.art[i]!=null))return false;const x=i%ET.W,y=(i/ET.W)|0;
  if(x===ET.G.px&&y===ET.G.py)return false;
  for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(x+dx,y+dy),v=t[j];if(v===mBase.DOOR||v===mBase.LOCK||v===mBase.SECRET||B.porte[j])return false;}
  const ring=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].map(([dx,dy])=>!mGeneration.blocks(t[mBase.idx(x+dx,y+dy)]));let runs=0;
  for(let k=0;k<8;k++)if(ring[k]&&!ring[(k+7)%8])runs++;
  return runs===1||ring.every(Boolean);}
function artefacts(B,strs){ET.G.art={};const A=ET.ARTEFACTS,t=ET.G.t,site=ET.G.sites&&ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1;
  const pieces=[];for(const S of strs)for(const p of S.pieces)if(p.g!=='couloir'&&p.c.length>=9)pieces.push(p);if(!pieces.length)return;
  const fq=k=>ART_LISTE.find(a=>a[0]===k)[3][A[k].f],mel=()=>pieces.slice().sort(()=>Math.random()-.5),
    murV=i=>mBatiments.D4.some(([dx,dy])=>t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]===mBase.WALL);
  const compte=n=>Math.floor(n)+(Math.random()<n-Math.floor(n)?1:0);
  // pose un obstacle dans une pièce, de préférence contre un mur ; renvoie la case, ou -1
  const pose=(p,terrain,val,mur)=>{const c=p.c.filter(i=>artLibre(B,i,site));if(!c.length)return -1;
    const m=c.filter(murV),l=mur&&m.length?m:c,i=l[mBase.rnd(0,l.length-1)];t[i]=terrain;ET.G.art[i]=val;return i;};
  ET.G.artN={antenne:0,herbe:0,machines:0,terminal:0};
  // 2. herbe : la pièce entière, hautes et basses mêlées par petites touffes (le site et les clés gardent leur sol)
  if(artOn('herbe')){const pris=mel().filter(p=>!p.c.includes(site)).slice(0,compte(pieces.length*fq('herbe')));
    for(const p of pris){const g=Math.random()*10,h=Math.random()*10;p.herbe=1;ET.G.artN.herbe++;
      // sous une clé : de la terre nue, pas la dalle du bâtiment (22 novembre 2026)
      for(const i of p.c)if(t[i]===mBase.FLOOR&&i!==site){const x=i%ET.W,y=(i/ET.W)|0;
        t[i]=ET.G.cles[i]?mBase.FLAT:Math.sin(x*.9+g)+Math.cos(y*1.1+h)+Math.random()*.9>.45?mBase.GRASS:mBase.FLAT;}}}
  const libres=()=>mel().filter(p=>!p.herbe);
  // 1. antenne et 4. terminal : un par pièce, contre un mur si possible
  if(artOn('antenne')){let n=compte(fq('antenne'));for(const p of libres()){if(n<=0)break;if(pose(p,mBase.ANTENNA,0,true)>=0){n--;p.ant=1;
    ET.G.artN.antenne++;}}}
  if(artOn('terminal')){let n=compte(fq('terminal')),k=mBase.rnd(0,TERM_TXT.length-1);for(const p of libres()){if(n<=0)break;if(p.ant)continue;
    if(pose(p,mBase.TERMINAL,k%TERM_TXT.length,true)>=0){n--;k++;ET.G.artN.terminal++;}}}
  // 3. machines : une à cinq par pièce choisie, selon sa taille
  if(artOn('machines')){const pris=libres().slice(0,compte(pieces.length*fq('machines')));
    for(const p of pris){let n=Math.max(1,Math.min(5,Math.round(p.c.length/14)));
      for(let k=0;k<n;k++)if(pose(p,mBase.MACHINE,mBase.rnd(0,9),Math.random()<.7)>=0)ET.G.artN.machines++;}}}

// la foreuse avance sur une antenne : elle s'allume et lève le brouillard autour d'elle
const ANT_R=mDNiveaux.REGLES.ANT_PORTEE;   // portée 8 depuis le chantier Terminaux (30 novembre 2026 ; 15 avant)
/* Allumage (22 novembre 2026) : le disque se découvre en une seconde, anneau par anneau — les cases à 1 de l'antenne, puis à 2,
   à 3… jusqu'au bord, au rythme du cercle qui s'étend. ANT_ANIM[case] = instant de l'allumage, le temps de l'animation
   (fxLoop rappelle antVis à chaque image). Mouvement réduit : tout d'un coup, comme avant. */
const ANT_DUR=1000,ANT_ANIM={};
const antAnime=()=>{for(const k in ANT_ANIM)return true;return false;};
/* 22 novembre 2026 (choix de l'utilisateur) : l'antenne ne lève le brouillard que ANT_TOURS tours (G.antFin[case] = tour de fin).
   Ensuite le brouillard revient sur son disque, mais elle continue de détecter : tout ennemi dans le disque se montre par un
   point en couleur danger, sur la carte et la mini-carte (antDetecte). G.art[case] : 1 = disque en vue, 2 = détection seule. */
const ANT_TOURS=15;
const antDetecte=o=>{if(!ET.G.art)return false;for(const k in ET.G.art){const i=+k,e=ET.G.art[k];if((e!==1&&e!==2)||ET.G.t[i]!==mBase.ANTENNA)continue;
  const dx=o.x-i%ET.W,dy=o.y-((i/ET.W)|0);if(dx*dx+dy*dy<=ANT_R*ANT_R+ANT_R)return true;}return false;};
function antVis(){if(!ET.G.art)return;const now=performance.now();for(const k in ET.G.art){const i=+k;if(ET.G.art[k]!==1||ET.G.t[i]!==mBase.ANTENNA)continue;
  const x=i%ET.W,y=(i/ET.W)|0;
  if(ET.G.antFin&&ET.G.antFin[i]!=null&&ET.G.turn>=ET.G.antFin[i]){ET.G.art[k]=2;delete ET.G.antFin[i];
    mGeneration.sayMore('L’antenne cesse d’éclairer la zone : le brouillard revient, mais elle signale toujours les ennemis (points rouges).','info');continue;}
  // anneau r : les cases à moins de r de distance
  let R2=ANT_R*ANT_R+ANT_R;if(ANT_ANIM[i]!=null){const p=(now-ANT_ANIM[i])/ANT_DUR;if(p>=1||mBase.reduced)delete ANT_ANIM[i];
    else{const r=Math.floor(p*(ANT_R+1))+1;R2=Math.min(R2,r*r);}}
  for(let dy=-ANT_R;dy<=ANT_R;dy++)for(let dx=-ANT_R;dx<=ANT_R;dx++){const a=x+dx,b=y+dy;if(a<0||b<0||a>=ET.W||b>=ET.H||dx*dx+dy*dy>R2)continue;
    const j=mBase.idx(a,b);ET.vis[j]=1;ET.G.seen[j]=1;}}}
/* 28 novembre 2026 : la foreuse qui avance sur une antenne ou un terminal ouvre le menu DATA / CONNEXION / ENCODAGE (07i-terminaux).
   L'allumage de l'antenne est l'action RÉSEAU DU SITE de ce menu : antAllume (l'effet, renvoie le nombre de cases découvertes) et
   antAnime0 (le cercle et l'anneau qui s'étend, joués à la fermeture de la fenêtre). */
// chantier Terminaux (30 novembre 2026) : les cases révélées restent allumées (plus de fin au bout de ANT_TOURS tours)
function antAllume(i){ET.G.art=ET.G.art||{};const x=i%ET.W,y=(i/ET.W)|0;
  ET.G.art[i]=1;if(ET.G.antFin)delete ET.G.antFin[i];let n=0;
    for(let dy=-ANT_R;dy<=ANT_R;dy++)for(let dx=-ANT_R;dx<=ANT_R;dx++){const a=x+dx,b=y+dy;
    if(a<0||b<0||a>=ET.W||b>=ET.H||dx*dx+dy*dy>ANT_R*ANT_R+ANT_R)continue;if(!ET.G.seen[mBase.idx(a,b)])n++;}
  mSons.SFX.sonar(.7);
  mGeneration.say(`L’antenne s’allume : ${n?`${n} cases apparaissent sur la carte`:'la zone alentour est en vue'}, et le restent. Elle signale aussi les ennemis.`,'good');
  return n;}
function antAnime0(i){if(!mBase.reduced)ANT_ANIM[i]=performance.now();ACC.addFx({kind:'sonar',ant:1,x:i%ET.W,y:(i/ET.W)|0,r:ANT_R+1,dur:mBase.reduced?1:ANT_DUR});}
function antenneUse(i){mTerminaux.termOuvre(i);}
function terminalUse(i){mTerminaux.termOuvre(i);}

// Fenêtre Lab → Artefacts
function buildArtefacts(){const n=ET.G&&ET.G.artN;
  mBase.$('artList').innerHTML=ART_LISTE.map(([k,nom,d])=>`<div class="artl${ET.ARTEFACTS[k].on?'':' inactif'}" data-k="${k}">
    <input type="checkbox" id="art-${k}"${ET.ARTEFACTS[k].on?' checked':''}><label for="art-${k}"><b>${nom}</b><span>${d}${n?` Sur cette carte : ${n[k]||0}.`:''}</span></label>${freqHtml(ET.ARTEFACTS[k].f,nom)}</div>`).join('');}
function openArtefacts(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();buildArtefacts();mBase.$('artefacts').hidden=false;
  mBase.$('artefacts').querySelector('.mcard').focus();}
function closeArtefacts(){mBase.$('artefacts').hidden=true;mBase.$('artBtn').focus();ACC.render();}
mBase.$('artBtn').onclick=openArtefacts;mBase.$('artClose').onclick=closeArtefacts;
mBase.$('artefacts').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('artefacts'))closeArtefacts();});
mBase.$('artList').addEventListener('change',e=>{const r=e.target.closest('.artl');if(!r||e.target.type!=='checkbox')return;ET.ARTEFACTS[r.dataset.k].on=e.target.checked?1:0;saveArtefacts();buildArtefacts();const c=mBase.$('art-'+r.dataset.k);if(c)c.focus();});
mBase.$('artList').addEventListener('click',e=>{const b=e.target.closest('button[data-fq]');if(!b)return;const k=b.closest('.artl').dataset.k;ET.ARTEFACTS[k].f=+b.dataset.fq;saveArtefacts();buildArtefacts();
  const n=mBase.$('artList').querySelector(`.artl[data-k="${k}"] button[data-fq="${b.dataset.fq}"]`);if(n)n.focus();});
return {ART_LISTE,ARTEFACTS_DEF,ART_NIV_DEF,ART_NIVS,artefactsSains,artOn,saveArtefacts,freqHtml,TERM_TXT,artLibre,artefacts,ANT_R,ANT_DUR,ANT_ANIM,antAnime,ANT_TOURS,antDetecte,antVis,antAllume,antAnime0,antenneUse,terminalUse,buildArtefacts,openArtefacts,closeArtefacts};
});
