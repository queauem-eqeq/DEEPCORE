NP.module('terminaux',function(NP,ET,ACC){
Object.assign(NP.m.terminaux,{termEpuise,termEncTire,termReseauLocal,liaisonTexte,termDispo,termCibles,termEtat,termNiche,termDerobee,termCloison,termAgit,termReseau,termLiaison,termEncode,termEncodeFait,termSortie,termLignes,termMenu,termSel,termFait,termOuvre,closeTerminal,termKey});
const mBase=NP.m.base,mTextes=NP.m.textes,mMachines=NP.m.machines,mArtefacts=NP.m.artefacts,mBatiments=NP.m.batiments,mInventaire=NP.m.inventaire,mFaune=NP.m.faune,mObjets=NP.m.objets,mGeneration=NP.m.generation,mVisionDeplacementForage=NP.m.visionDeplacementForage,mSons=NP.m.sons,mRendu=NP.m.rendu,mHacks=NP.m.hacks,mBlueprints=NP.m.blueprints,mJournal=NP.m.journal,mSouris=NP.m.souris,mAstroport=NP.m.astroport;
const mDNiveaux=NP.m.dNiveaux,mLiaison=NP.m.liaison;
/* ---------- Terminaux et antennes : le menu DATA / CONNEXION / ENCODAGE (28 novembre 2026) ----------
   Voir docs/terminaux-journal.md. Avancer sur une machine de réseau ouvre une fenêtre (le jeu attend) à trois entrées :
     DATA       une donnée tirée sans choix, une seule par machine (dataTirer ; l'étape « journal de bord » l'enrichira) ;
     CONNEXION  ce que la machine commande près d'elle (règle des machines lisibles, TERM_R cases au plus) : ouvrir une porte
                (à clé, sinon une grille d'énergie), couper les lasers d'une salle, ouvrir une porte dérobée ou la cloison d'un
                réduit creusé exprès ; l'antenne y range son ancien effet (RÉSEAU DU SITE : brouillard levé, puis ennemis
                signalés) ; enfin LIAISON AU NOYAU, une tentative par machine (liaisonTexte) ;
     ENCODAGE   HACK ou BLUEPRINT, jamais les deux (tiré une fois par terminal, termEncTire ; encodageHack / encodageBlueprint,
                définis par les fichiers des hacks et des plans ; sans eux : « MODULE D'ENCODAGE INDISPONIBLE »).
   Depuis le chantier Terminaux (30 novembre 2026) : la LIAISON AU NOYAU n'est plus une ligne du menu, elle se lance seule à la
   première ouverture (fenêtre à part, 14p-liaison.js) ; CONNEXION d'un terminal a aussi RÉSEAU LOCAL (antennes en détection) ;
   un terminal dont tout a servi passe en couleur monde (termEpuise, tuile terminalUse).
   Trois sortes : 'terminal' (complet), 'boite_noire' (enregistreur d'épave scellée, 07h : DATA + liaison), 'antenne' (DATA +
   réseau du site + liaison, pas d'ENCODAGE).
   État, dans G (créé au premier besoin : une partie commencée avant ce jour se recharge sans rien perdre) :
     G.term[case] = {i, s (sorte), data (0/1), lu ({type,id,titre,lignes} lu), act:[{t:'porte'|'grille'|'lasers'|'secret'|'cloison',
                    c (case visée), k (circuit d'une grille), g (salle à lasers), fait}], liaison (n° de tentative, 0 : pas
                    faite), hack (0/1), bp (0/1)}
     G.st.liaisons = nombre de tentatives de liaison au noyau (gardé d'un niveau à l'autre avec G.st).
   L'antenne allumée reste lue dans G.art[case] (1 : disque en vue, 2 : détection seule ; 07c). */
const TERM_R=15;
const TERM_UI={data:['DATA','MÉMOIRE LOCALE — LECTURE'],connexion:['CONNEXION','RÉSEAU LOCAL — LIAISON'],
  encodage:['ENCODAGE','ÉCRITURE DANS L’UNITÉ — 1 CHOIX SUR 3'],lire:'LIRE LA MÉMOIRE',rien:'RIEN À LIRE',aucun:'AUCUN RÉSEAU LOCAL',
  hack:'HACK',bp:'BLUEPRINT',deja:'ENCODAGE DÉJÀ EFFECTUÉ',indispo:'MODULE D’ENCODAGE INDISPONIBLE.',
  reseau:'RÉSEAU DU SITE',reseauOn:'RÉSEAU DU SITE : EN SERVICE',liaison:'LIAISON AU NOYAU',
  rl:'ACTIVER LES ANTENNES DU SITE',rlFait:'ANTENNES DU SITE : EN DÉTECTION'};
// action locale : [libellé de la ligne, libellé une fois faite]
const TERM_ACT={porte:['OUVRIR LA PORTE','PORTE DÉVERROUILLÉE'],grille:['COUPER LA GRILLE D’ÉNERGIE','GRILLE HORS TENSION'],
  lasers:['COUPER LES LASERS','LASERS HORS TENSION'],secret:['OUVRIR LA PORTE DÉROBÉE','PORTE DÉROBÉE OUVERTE'],
  cloison:['OUVRIR LA CLOISON','CLOISON OUVERTE']};
// textes provisoires des tentatives de liaison (l'étape des textes du niveau 1 branchera TEXTES_N1.connexion)
const LIAISON_TXT=[
  ['LIAISON — TENTATIVE {N}','PORTEUSE ...... DÉTECTÉE, ORIGINE : PROFONDEUR','SYNCHRO ....... ÉCHEC','PROTOCOLE ..... INCONNU',
    'RÉPONSE ....... AUCUNE','ANOMALIE ...... LIAISON MAINTENUE 4,2 s','               PAR L’AUTRE EXTRÉMITÉ.','LIAISON ROMPUE.'],
  ['LIAISON — TENTATIVE {N}','PORTEUSE ...... DÉTECTÉE, ORIGINE : PROFONDEUR','SYNCHRO ....... ÉCHEC','PROTOCOLE ..... INCONNU',
    'RÉPONSE ....... AUCUNE','ANOMALIE ...... ÉCHO REÇU AVANT L’ÉMISSION.','LIAISON ROMPUE.'],
  ['LIAISON — TENTATIVE {N}','PORTEUSE ...... DÉTECTÉE, ORIGINE : PROFONDEUR','SYNCHRO ....... ÉCHEC','PROTOCOLE ..... NON PRIS EN CHARGE',
    'RÉPONSE ....... AUCUNE','ANOMALIE ...... PORTEUSE MODULÉE À 1 Hz. CAUSE : AUCUNE.','LIAISON ROMPUE.'],
  ['LIAISON — TENTATIVE {N}','PORTEUSE ...... DÉTECTÉE, ORIGINE : PROFONDEUR','SYNCHRO ....... ÉCHEC','PROTOCOLE ..... INCONNU',
    'RÉPONSE ....... AUCUNE','ANOMALIE ...... N° DE SÉRIE REÇU : CELUI DE L’UNITÉ.','LIAISON ROMPUE.']];
/* Le texte de la k-ième liaison du niveau niv (chantier Terminaux, 30 novembre 2026) : les trois de l'arc de l'éveil
   (TEXTES_LIAISON, 14j), dans l'ordre ; au-delà, un échec court tiré au hasard (TEXTES_N1.connexion), numéroté n (tentatives de
   la partie). Les numéros d'unité suivent la partie : {UNITE} F.467, {NUM} 467, {PREC} 466, {SUIV} 468. */
function liaisonTexte(niv,k,n){const num=ET.UNITE_NUM||467,R={UNITE:'F.'+num,NUM:num,PREC:num-1,SUIV:num+1,N:String(n||k).padStart(3,'0')};
  const A=mTextes.TEXTES_LIAISON&&mTextes.TEXTES_LIAISON[niv],V=(mTextes.TEXTES_N1&&mTextes.TEXTES_N1.connexion)||LIAISON_TXT;
  const src=A&&A[k-1]?A[k-1]:V[mBase.rnd(0,V.length-1)];
  return src.map(s=>s.replace(/\{(\w+)\}/g,(m,c)=>c in R?R[c]:m));}

const termSorte=i=>{const v=ET.G.t[i];if(v===mBase.ANTENNA)return 'antenne';if(v!==mBase.TERMINAL)return null;const a=ET.G.art&&ET.G.art[i];
  return a&&typeof a==='object'&&a.boite!=null?'boite_noire':'terminal';};
const antEnService=i=>!!ET.G.art&&(ET.G.art[i]===1||ET.G.art[i]===2);
const termD2=(i,j)=>{const a=j%ET.W-i%ET.W,b=((j/ET.W)|0)-((i/ET.W)|0);return a*a+b*b;};
// « 8 CASES NORD-EST » : où est la cible, vue de la machine
const termCap=(i,j)=>{const dx=j%ET.W-i%ET.W,dy=((j/ET.W)|0)-((i/ET.W)|0),k=((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8;
  return Math.round(Math.hypot(dx,dy))+' CASES '+['EST','SUD-EST','SUD','SUD-OUEST','OUEST','NORD-OUEST','NORD','NORD-EST'][k];};
// l'action est-elle encore à faire ? (une porte ouverte à la clé, une porte dérobée trouvée, une pile posée : plus rien à faire)
function termDispo(a){const t=ET.G.t;
  if(a.t==='porte'||a.t==='secret')return t[a.c]===(a.t==='porte'?mBase.LOCK:mBase.SECRET);
  if(a.t==='cloison')return t[a.c]===mBase.WALL;
  if(a.t==='grille'){const c=(ET.G.circ||[])[a.k];return !!c&&c.cib.some(k=>k.t==='grille'&&k.c.some(j=>t[j]===mBase.GRILLE));}
  if(a.t==='lasers')return (ET.G.las||[]).some(l=>l.g===a.g&&!l.cut&&mMachines.machVivant(l));
  return false;}
// la case d'une cible, pour le cap et le repère
const termCase=(m,a)=>{if(a.c!=null)return a.c;let best=-1,d=1e9;
  const l=a.t==='lasers'?(ET.G.las||[]).filter(l=>l.g===a.g).flatMap(l=>l.c):a.t==='grille'?((ET.G.circ||[])[a.k]||{cib:[]}).cib.flatMap(k=>k.t==='grille'?k.c:[]):[];
  for(const j of l){const e=termD2(m.i,j);if(e<d){d=e;best=j;}}return best;};
// ce qu'un terminal commande près de lui : une porte (à clé, sinon grille), une salle à lasers, une porte dérobée ; chaque cible
// n'appartient qu'à un terminal (pris : clés des cibles déjà attribuées)
function termCibles(i,pris){const R2=TERM_R*TERM_R,t=ET.G.t,N=ET.W*ET.H,out=[];
  const lock=[],sec=[],gr=[],las={};
  for(let j=0;j<N;j++){if(t[j]===mBase.LOCK)lock.push(['p'+j,[j],{t:'porte',c:j}]);else if(t[j]===mBase.SECRET)sec.push(['s'+j,[j],{t:'secret',c:j}]);}
  (ET.G.circ||[]).forEach((c,n)=>{if(c.k!=='socle')return;const l=c.cib.flatMap(k=>k.t==='grille'?k.c.filter(j=>t[j]===mBase.GRILLE):[]);
    if(l.length)gr.push(['g'+n,l,{t:'grille',k:n}]);});
  for(const l of ET.G.las||[]){if(l.cut||!mMachines.machVivant(l))continue;(las[l.g]=las[l.g]||['l'+l.g,[],{t:'lasers',g:l.g}])[1].push(...l.c);}
  const proche=L=>{let m=null,md=1e9;for(const [cle,cases,o] of L){if(pris.has(cle))continue;let d=1e9;for(const j of cases)d=Math.min(d,termD2(i,j));
    if(d<=R2&&d<md){md=d;m=[cle,o];}}return m;};
  for(const r of [proche(lock)||proche(gr),proche(Object.values(las)),proche(sec)])if(r){pris.add(r[0]);out.push(Object.assign({fait:0},r[1]));}
  return out;}
const termPris=()=>{const s=new Set();for(const k in ET.G.term||{})for(const a of ET.G.term[k].act||[])
  s.add(a.t==='porte'?'p'+a.c:a.t==='secret'?'s'+a.c:a.t==='grille'?'g'+a.k:a.t==='lasers'?'l'+a.g:'c'+a.c);return s;};
// l'état d'une machine, créé au premier besoin
function termEtat(i){const s=termSorte(i);if(!s)return null;ET.G.term=ET.G.term||{};let m=ET.G.term[i];
  if(!m||m.s!==s)m=ET.G.term[i]={i,s,data:0,lu:null,act:s==='terminal'?termCibles(i,termPris()):[],liaison:0,hack:0,bp:0};
  return m;}

/* ----- Génération (appelée par niveau(), après le butin et les épaves) -----
   1. Au moins TERM_MIN terminaux complets dans le complexe, dont un à TERM_R cases au plus d'un FABLAB et un du site (autant que la carte le permet), si l'artefact
      « Terminal » est permis à ce niveau (Lab → Artefacts : un joueur qui l'a coupé n'en a pas).
   2. Les actions locales de chaque terminal.
   3. Aucun terminal n'a d'action locale : un petit réduit clos est creusé derrière le mur de la salle d'un terminal, butin dedans ;
      la CONNEXION de ce terminal fait tomber la cloison. Repli garanti : réduit 2 × 2, puis porte dérobée dans un mur de la salle,
      puis réduit creusé depuis n'importe quelle case praticable proche du terminal (termNiche), puis de toute la carte. */
const TERM_MIN=2;
ACC.terminauxFin=function terminauxFin(){ET.G.term={};if(!ET.G.art)ET.G.art={};const t=ET.G.t,N=ET.W*ET.H;
  const BD=ET.BATI_DER,site=ET.G.sites&&ET.G.sites[0]?mBase.idx(ET.G.sites[0].x,ET.G.sites[0].y):-1,dep=mBase.idx(ET.G.px,ET.G.py);
  const pieces=BD&&ET.G.batis&&ET.G.batis.length?BD.strs.flatMap(S=>S.pieces).filter(p=>p.g!=='couloir'&&p.c.length>=9):[];
  const complets=()=>{const l=[];for(const k in ET.G.art){const i=+k;if(t[i]===mBase.TERMINAL&&termSorte(i)==='terminal')l.push(i);}return l;};
  if(BD&&ET.G.batis&&ET.G.batis.length&&mArtefacts.artOn('terminal')){
    const libre=(i,charge)=>t[i]===mBase.FLOOR&&i!==site&&i!==dep&&(charge||!(ET.G.items&&ET.G.items[i]&&ET.G.items[i].length))&&!(ET.G.cles&&ET.G.cles[i])&&!(ET.G.soc&&ET.G.soc[i]!=null)
      &&!(ET.G.lz&&ET.G.lz[i])&&!(ET.G.vit&&ET.G.vit[i]!=null)&&!(ET.G.pieges||[]).some(p=>p.c===i)&&mArtefacts.artLibre(BD.B,i,site);
    const murV=i=>mBatiments.D4.some(([dx,dy])=>t[mBase.idx(i%ET.W+dx,((i/ET.W)|0)+dy)]===mBase.WALL);
    const occupee=p=>p.c.some(i=>t[i]===mBase.TERMINAL||t[i]===mBase.ANTENNA||t[i]===mBase.FABRIC);
    // charge : repli, la case peut porter un objet, qui roule alors à côté
    // mur : dernier repli, la console est encastrée dans un mur simple de la salle (le passage n'est jamais coupé)
    const murLibre=(i,P)=>{const x=i%ET.W,y=(i/ET.W)|0;if(t[i]!==mBase.WALL||x<2||y<2||x>=ET.W-2||y>=ET.H-2||(BD.B.fixe&&BD.B.fixe[i]))return false;
      return mBatiments.D4.some(([dx,dy])=>P.has(mBase.idx(x+dx,y+dy))&&t[mBase.idx(x+dx,y+dy)]===mBase.FLOOR)&&!mBatiments.D4.some(([dx,dy])=>{const v=t[mBase.idx(x+dx,y+dy)];return v===mBase.DOOR||v===mBase.LOCK||v===mBase.SECRET;});};
    const pose=(p,charge)=>{let c;if(charge==='mur'){const P=new Set(p.c),v=new Set();
        for(const q of p.c)for(const [dx,dy] of mBatiments.D4){const j=mBase.idx(q%ET.W+dx,((q/ET.W)|0)+dy);if(!v.has(j)){v.add(j);if(murLibre(j,P))(c=c||[]).push(j);}}c=c||[];}
      else c=p.c.filter(i=>libre(i,charge));
      if(!c.length)return -1;const m=charge==='mur'?c:c.filter(murV),l=m.length?m:c,i=l[mBase.rnd(0,l.length-1)];
      const it=ET.G.items&&ET.G.items[i];if(it){delete ET.G.items[i];t[i]=mBase.TERMINAL;const j=mInventaire.caseSol(i%ET.W,(i/ET.W)|0,false);(ET.G.items[j]=ET.G.items[j]||[]).push(...it);}
      const pris=new Set(complets().map(j=>ET.G.art[j]%mArtefacts.TERM_TXT.length)),k0=mBase.rnd(0,mArtefacts.TERM_TXT.length-1);let k=k0;
      for(let n=0;n<mArtefacts.TERM_TXT.length&&pris.has(k%mArtefacts.TERM_TXT.length);n++)k++;
      t[i]=mBase.TERMINAL;ET.G.art[i]=k%mArtefacts.TERM_TXT.length;if(ET.G.artN)ET.G.artN.terminal=(ET.G.artN.terminal||0)+1;return i;};
    // un terminal près d'un FABLAB (28 novembre 2026 : les plans ne viennent plus que des terminaux), puis près du site
    const fab=[];for(let j=0;j<N;j++)if(t[j]===mBase.FABRIC)fab.push(j);
    for(const ancres of [fab,site>=0?[site]:[]]){const dA=i=>Math.min(...ancres.map(a=>termD2(a,i)));
      if(!ancres.length||complets().some(i=>dA(i)<=TERM_R*TERM_R))continue;
      const l=pieces.filter(p=>!occupee(p)||p.c.some(i=>t[i]===mBase.FABRIC)).map(p=>[p,Math.min(...p.c.map(dA))]).sort((a,b)=>a[1]-b[1]);
      for(const [p] of l)if(pose(p)>=0)break;}
    for(const p of pieces.slice().sort(()=>Math.random()-.5)){if(complets().length>=TERM_MIN)break;if(!occupee(p))pose(p);}
    for(const p of pieces.slice().sort(()=>Math.random()-.5)){if(complets().length>=TERM_MIN)break;pose(p);}
    // repli (28 novembre 2026) : une carte à deux salles encombrées restait sans terminal (1 sur 700 au niveau 1). Couloirs et
    // petites pièces, puis une case qui porte un objet, puis un mur de la salle.
    const tous=BD.strs.flatMap(S=>S.pieces).filter(p=>!pieces.includes(p));
    for(const p of tous.sort(()=>Math.random()-.5)){if(complets().length>=TERM_MIN)break;pose(p);}
    for(const p of pieces.concat(tous)){if(complets().length>=TERM_MIN)break;pose(p,1);}
    for(const p of pieces.concat(tous)){if(complets().length>=TERM_MIN)break;pose(p,'mur');}}
  // les actions de chaque machine
  const pris=new Set(),mach=[];for(const k in ET.G.art){const i=+k;if(termSorte(i))mach.push(i);}
  for(const i of mach.sort(()=>Math.random()-.5)){const s=termSorte(i);
    ET.G.term[i]={i,s,data:0,lu:null,act:s==='terminal'?termCibles(i,pris):[],liaison:0,hack:0,bp:0};}
  const T=Object.values(ET.G.term).filter(m=>m.s==='terminal');
  // repli garanti (28 novembre 2026, étape 5) : réduit 3 × 3 ; sinon réduit 2 × 2 ; sinon porte dérobée dans un mur de la salle
  if(T.length&&!T.some(m=>m.act.length)&&BD){const L=T.sort(()=>Math.random()-.5);
    const P=BD.strs.flatMap(S=>S.pieces);
    L.some(m=>termCloison(m,BD.B,pieces))||L.some(m=>termCloison(m,BD.B,pieces,1))||L.some(m=>termDerobee(m,BD.B,pieces))||L.some(m=>termDerobee(m,BD.B,P))
      // dernier repli (28 novembre 2026, bloc E) : une salle close de toutes parts (massif, chemin, module fixe) n'avait ni réduit ni
      // porte dérobée (graine 164, 1 carte sur 300). Le réduit est alors creusé depuis n'importe quelle case praticable à TERM_R
      // cases du terminal, puis de toute la carte, 3 × 3 → 2 × 2 → 1 × 1, tous les décalages essayés.
      ||L.some(m=>termNiche(m,BD.B,TERM_R))||L.some(m=>termNiche(m,BD.B,0));}};
// le réduit du dernier repli : depuis une case praticable (la plus proche du terminal d'abord), derrière une paroi pleine
function termNiche(m,B,r){const t=ET.G.t,N=ET.W*ET.H,R2=r*r;
  const plein=(x,y)=>{if(x<2||y<2||x>=ET.W-2||y>=ET.H-2)return false;const i=mBase.idx(x,y),v=t[i];
    return (v===mBase.WALL||v===mBase.ROCK||v===mBase.MOUNT||v===mBase.HARD)&&!(B&&B.fixe&&B.fixe[i])&&!(ET.G.ore&&ET.G.ore[i])&&!(ET.G.epI&&ET.G.epI[i]!=null);};
  const L=[];for(let j=0;j<N;j++)if(mFaune.canWalk(t[j],false)&&t[j]!==mBase.SECRET&&t[j]!==mBase.TERMINAL&&(!r||termD2(m.i,j)<=R2))L.push(j);
  L.sort((a,b)=>termD2(m.i,a)-termD2(m.i,b));
  for(const [w,h] of [[3,3],[2,2],[1,1]])for(const f of L){const fx=f%ET.W,fy=(f/ET.W)|0;
    for(const [dx,dy] of mBatiments.D4){const cx=fx+dx,cy=fy+dy;if(!plein(cx,cy))continue;
      for(let dec=0;dec<(dx?h:w);dec++){const x0=dx>0?cx+1:dx<0?cx-w:cx-dec,y0=dy>0?cy+1:dy<0?cy-h:cy-dec;let ok=true;
        for(let y=y0-1;y<=y0+h&&ok;y++)for(let x=x0-1;x<=x0+w;x++)if(!plein(x,y)){ok=false;break;}
        if(!ok)continue;
        const sol=[];for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){t[mBase.idx(x,y)]=mBase.FLOOR;sol.push(mBase.idx(x,y));}
        const c=mBase.idx(cx,cy);t[c]=mBase.WALL;ET.G.items=ET.G.items||{};
        const l=sol.slice().sort((a,b)=>termD2(c,b)-termD2(c,a)),k=typeof mObjets.butinCoffre==='function'?mObjets.butinCoffre('secret'):['matiere'];
        k.forEach((o,n)=>{const j=l[Math.min(n,l.length-1)];(ET.G.items[j]=ET.G.items[j]||[]).push(o);});
        if(ET.G.butinN)ET.G.butinN.secret=(ET.G.butinN.secret||0)+1;
        m.act.push({t:'cloison',c,sol,fait:0});return true;}}}
  return false;}
// la porte dérobée de repli : un mur simple entre la salle du terminal et un sol voisin hors de la salle devient SECRET
function termDerobee(m,B,pieces){const t=ET.G.t,p=termPiece(m,pieces);if(!p)return false;const dans=new Set(p.c);
  for(const f of p.c.filter(i=>t[i]===mBase.FLOOR).sort(()=>Math.random()-.5)){const fx=f%ET.W,fy=(f/ET.W)|0;
    for(const [dx,dy] of mBatiments.D4){const cx=fx+dx,cy=fy+dy,ox=cx+dx,oy=cy+dy;if(ox<1||oy<1||ox>=ET.W-1||oy>=ET.H-1)continue;
      const c=mBase.idx(cx,cy),o=mBase.idx(ox,oy);if(t[c]!==mBase.WALL||(B.fixe&&B.fixe[c])||dans.has(o)||!mFaune.canWalk(t[o],true)||t[o]===mBase.SECRET)continue;
      t[c]=mBase.SECRET;m.act.push({t:'secret',c,fait:0});return true;}}
  return false;}
// le réduit à cloison : 3 × 3 à 4 × 3 cases dans la masse (mur, roche), derrière un mur de la salle du terminal
// la salle d'un terminal (celle qu'il touche, s'il est encastré dans un mur)
const termPiece=(m,pieces)=>pieces.find(p=>p.c.includes(m.i))||pieces.find(p=>mBatiments.D4.some(([dx,dy])=>p.c.includes(mBase.idx(m.i%ET.W+dx,((m.i/ET.W)|0)+dy))));
function termCloison(m,B,pieces,petit){const t=ET.G.t,p=termPiece(m,pieces);if(!p)return false;
  const plein=(x,y)=>{if(x<2||y<2||x>=ET.W-2||y>=ET.H-2)return false;const i=mBase.idx(x,y),v=t[i];
    return (v===mBase.WALL||v===mBase.ROCK||v===mBase.MOUNT||v===mBase.HARD)&&!(B.fixe&&B.fixe[i])&&!(ET.G.ore&&ET.G.ore[i])&&!(ET.G.epI&&ET.G.epI[i]!=null);};
  const sols=p.c.filter(i=>t[i]===mBase.FLOOR).sort(()=>Math.random()-.5);
  for(const f of sols){const fx=f%ET.W,fy=(f/ET.W)|0;
    for(const [dx,dy] of mBatiments.D4.slice().sort(()=>Math.random()-.5)){const cx=fx+dx,cy=fy+dy;if(t[mBase.idx(cx,cy)]!==mBase.WALL||!plein(cx,cy))continue;
      const w=petit?2:mBase.rnd(3,4),h=petit?2:3,dec=mBase.rnd(0,(dx?h:w)-1),x0=dx>0?cx+1:dx<0?cx-w:cx-dec,y0=dy>0?cy+1:dy<0?cy-h:cy-dec;let ok=true;
      for(let y=y0-1;y<=y0+h&&ok;y++)for(let x=x0-1;x<=x0+w;x++)if(!plein(x,y)){ok=false;break;}
      if(!ok)continue;
      const sol=[];for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){t[mBase.idx(x,y)]=mBase.FLOOR;sol.push(mBase.idx(x,y));}
      const c=mBase.idx(cx,cy);t[c]=mBase.WALL;ET.G.items=ET.G.items||{};
      const l=sol.slice().sort((a,b)=>termD2(c,b)-termD2(c,a)),k=typeof mObjets.butinCoffre==='function'?mObjets.butinCoffre('secret'):['matiere'];
      k.forEach((o,n)=>{const j=l[Math.min(n,l.length-1)];(ET.G.items[j]=ET.G.items[j]||[]).push(o);});
      if(ET.G.butinN)ET.G.butinN.secret=(ET.G.butinN.secret||0)+1;
      m.act.push({t:'cloison',c,sol,fait:0});return true;}}
  return false;}

/* ----- Les effets ----- */
ET.TERM=null;   // la fenêtre ouverte : {m, sel, apres:[fonctions jouées à la fermeture], cout (le temps passe à la fermeture)}
function termAgit(m,n){const a=m.act[n];if(!a||a.fait||!termDispo(a))return false;const t=ET.G.t,j=termCase(m,a),cap=j>=0?termCap(m.i,j):'';
  a.fait=1;
  if(a.t==='porte'||a.t==='secret'){t[a.c]=mBase.DOOR;ET.G.seen[a.c]=1;mSons.SFX.serrure();}
  else if(a.t==='cloison'){t[a.c]=mBase.RUBBLE;ET.G.seen[a.c]=1;mSons.SFX.thud();}
  else if(a.t==='grille'){const c=ET.G.circ[a.k];c.on=1;c.term=1;mMachines.circApplique(c);mSons.SFX.zap();
    for(const k of c.cib)if(k.t==='grille')for(const q of k.c)ET.G.seen[q]=1;}
  else if(a.t==='lasers'){for(const l of ET.G.las||[])if(l.g===a.g){l.cut=1;for(const q of l.c)ET.G.seen[q]=1;}
    // le levier de la salle reste baissé : les lasers ne reviennent plus
    for(const c of ET.G.circ||[])if(c.k==='levier'&&c.cib.some(k=>k.t==='lasers'&&k.g===a.g)){c.on=1;c.perm=1;ET.G.art[c.c]=1;}
    mMachines.machZone();mSons.SFX.zap();}
  const quoi=TERM_ACT[a.t][1];
  mGeneration.sayMore(`CONNEXION : ${quoi}${cap?', '+cap:''}.`,'good');
  if(ET.TERM&&j>=0)ET.TERM.apres.push(()=>ACC.addFx({kind:'num',x:j%ET.W,y:(j/ET.W)|0,txt:'!',col:'#ffffff',dur:1400}));
  if(ET.TERM)ET.TERM.cout=1;
  termSortie('CONNEXION',[quoi+'.',cap?'CIBLE : '+cap+'.':'']);mVisionDeplacementForage.computeFOV();return true;}
// antenne : l'effet d'avant le 28 novembre 2026 (07c), passé sous CONNEXION
function termReseau(m){if(m.s!=='antenne'||antEnService(m.i))return false;const n=mArtefacts.antAllume(m.i);
  if(ET.TERM){ET.TERM.cout=1;ET.TERM.apres.push(()=>mArtefacts.antAnime0(m.i));}
  termSortie('RÉSEAU DU SITE',['RELAIS : EN SERVICE.',`PORTÉE : ${mArtefacts.ANT_R} CASES.`,n?`${n} CASES EN VUE, DURABLEMENT.`:'ZONE EN VUE, DURABLEMENT.',
    'SIGNALEMENT DES ENNEMIS DANS LE DISQUE.']);return true;}
/* RÉSEAU LOCAL d'un terminal (chantier Terminaux, 30 novembre 2026) : toutes les antennes de la carte passent en détection
   (G.art = 2 : les ennemis de leur disque se montrent en point rouge ; le brouillard ne se lève pas). Une fois par terminal. */
function termReseauLocal(m){if(m.s!=='terminal'||m.rl)return false;m.rl=1;let n=0;
  for(const k in ET.G.art){const i=+k;if(ET.G.t[i]===mBase.ANTENNA&&!antEnService(i)){ET.G.art[k]=2;n++;}}
  if(ET.TERM)ET.TERM.cout=1;mSons.SFX.zap();
  termSortie('RÉSEAU LOCAL',[n?`ANTENNES DU SITE : ${n} EN DÉTECTION.`:'ANTENNES DU SITE : AUCUNE À ACTIVER.','SIGNALEMENT DES ENNEMIS DANS LEUR DISQUE.']);
  mGeneration.sayMore(n?`RÉSEAU LOCAL : ${n} ANTENNE${n>1?'S':''} EN DÉTECTION.`:'RÉSEAU LOCAL : AUCUNE ANTENNE À ACTIVER.','good');return true;}
/* Liaison au noyau (chantier Terminaux, 30 novembre 2026) : automatique à la première ouverture d'un terminal ou d'une antenne
   (jamais d'un enregistreur de bord), une par machine. Elle a sa fenêtre (14p-liaison.js), qui défile puis se fige. Chaque liaison
   monte la compatibilité du code avec le noyau de 1 % (G.st.compat, stat ÉVEIL, par partie : G.st repart de zéro avec la foreuse).
   G.st.liaisonsNiv[niveau] compte les liaisons du niveau (l'arc de l'éveil en a trois par niveau). */
function termLiaison(m){if(m.liaison||m.s==='boite_noire')return null;const st=ET.G.st,niv=mBase.nivBorne(ET.G.niv);
  st.liaisons=(st.liaisons||0)+1;m.liaison=st.liaisons;st.liaisonsNiv=st.liaisonsNiv||{};const k=st.liaisonsNiv[niv]=(st.liaisonsNiv[niv]||0)+1;
  st.compat=Math.min(100,(st.compat||0)+1);
  const l=liaisonTexte(niv,k,m.liaison);m.liaisonTxt=l;mSons.SFX.liaison();
  mGeneration.sayMore(`LIAISON AU NOYAU : ÉCHEC. COMPATIBILITÉ DU CODE : ${st.compat} %.`,'info');
  if(typeof mLiaison.liaisonOuvre==='function')mLiaison.liaisonOuvre(l);return l;}
/* ENCODAGE (chantier Terminaux, 30 novembre 2026) : soit un blueprint, soit un choix de 3 hacks, jamais les deux. Le hasard décide
   une fois par terminal, à sa première ouverture (REGLES.ENCODAGE_HACKS % de hacks) ; une partie d'avant garde ce qu'elle a fait. */
function termEncTire(m){if(m.s!=='terminal'||m.enc)return m.enc;
  m.enc=m.hack?'hack':m.bp?'bp':(Math.random()*100<(mDNiveaux.REGLES.ENCODAGE_HACKS??50)?'hack':'bp');return m.enc;}
// toutes les options ont servi : DATA lue, actions faites (ou devenues sans objet), réseau local, encodage, liaison
function termEpuise(i){const m=ET.G&&ET.G.term&&ET.G.term[i];if(!m||m.s!=='terminal')return false;
  return !!(m.data&&m.liaison&&m.rl&&m.enc&&m[m.enc]&&m.act.every(a=>a.fait||!termDispo(a)));}
// termData et dataTirer : dans 14k-journal.js (les premières versions, mortes, ont été retirées à la refonte du 29 novembre 2026)
// ENCODAGE : encodageHack(m, el) / encodageBlueprint(m, el) (étapes suivantes) dessinent leur choix dans el (le panneau de droite)
// et appellent termEncodeFait(m, 'hack' | 'bp', lignes) une fois le choix fait. Absentes ou renvoyant false : indisponible.
function termEncode(m,quoi){if(m.s!=='terminal'||termEncTire(m)!==quoi)return false;if(m[quoi]){termSortie(TERM_UI.encodage[0],[TERM_UI.deja+'.']);return false;}
  const f=quoi==='hack'?(typeof mHacks.encodageHack==='function'?mHacks.encodageHack:null):(typeof mBlueprints.encodageBlueprint==='function'?mBlueprints.encodageBlueprint:null);
  if(!f||!f(m,mBase.$('termOut'))){termSortie(TERM_UI.encodage[0]+' — '+TERM_UI[quoi],[TERM_UI.indispo]);mSons.SFX.blocked();return false;}
  return true;}
function termEncodeFait(m,quoi,lignes){m[quoi]=1;if(lignes)termSortie(TERM_UI.encodage[0]+' — '+TERM_UI[quoi],lignes);termMenu();}

/* ----- La fenêtre ----- */
const termEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function termSortie(titre,lignes){const el=mBase.$('termOut');
  el.innerHTML=`<h3>${termEsc(titre)}</h3>`+lignes.filter(l=>l!=='').map(l=>`<p>${termEsc(l)}</p>`).join('');el.scrollTop=0;}
// les lignes du menu : [section, [{id, txt, off (grisée), fait}]]
function termLignes(m){const S=[],ant=m.s==='antenne';
  S.push(['data',[m.data?{txt:TERM_UI.rien,off:1}:{id:'data',txt:TERM_UI.lire}]]);
  const c=[];
  if(m.s==='terminal'){m.act.forEach((a,n)=>{if(a.fait)c.push({txt:TERM_ACT[a.t][1],off:1,fait:1});
      else if(termDispo(a)){const j=termCase(m,a);c.push({id:'act'+n,txt:TERM_ACT[a.t][0],cap:j>=0?termCap(m.i,j):''});}});
    if(!c.length)c.push({txt:TERM_UI.aucun,off:1});}
  if(m.s==='terminal'){const k=c.findIndex(o=>o.txt===TERM_UI.aucun);if(k>=0)c.splice(k,1);
    c.push(m.rl?{txt:TERM_UI.rlFait,off:1,fait:1}:{id:'rl',txt:TERM_UI.rl});}
  if(ant)c.push(antEnService(m.i)?{txt:TERM_UI.reseauOn,off:1,fait:1}:{id:'reseau',txt:TERM_UI.reseau});
  if(!c.length)c.push({txt:TERM_UI.aucun,off:1});
  S.push(['connexion',c]);
  // la liaison n'a ni ligne ni bouton : elle se fait seule, dans sa fenêtre (14p-liaison.js)
  if(m.s==='terminal'){const q=termEncTire(m);S.push(['encodage',[m[q]?{txt:TERM_UI[q]+' : '+TERM_UI.deja,off:1,fait:1}:{id:q,txt:TERM_UI[q]}]]);}
  return S;}
function termMenu(){if(!ET.TERM)return;const m=ET.TERM.m;
  mBase.$('termMenu').innerHTML=termLignes(m).map(([k,l])=>`<section class="tsec" aria-label="${TERM_UI[k][0]}"><h3>${TERM_UI[k][0]}</h3><small>${termEsc(TERM_UI[k][1])}</small>`+
    l.map(o=>o.off?`<button class="tl${o.fait?' fait':''}" disabled>${termEsc(o.txt)}</button>`
      :`<button class="tl" data-a="${o.id}">${termEsc(o.txt)}${o.cap?`<u>${termEsc(o.cap)}</u>`:''}</button>`).join('')+'</section>').join('');
  termSel(ET.TERM.sel);}
const termBoutons=()=>[...mBase.$('terminal').querySelectorAll('.tl:not(:disabled)')];
function termSel(n){if(!ET.TERM)return;const b=termBoutons();b.forEach(x=>x.classList.remove('sel'));if(!b.length)return;
  ET.TERM.sel=((n%b.length)+b.length)%b.length;b[ET.TERM.sel].classList.add('sel');}
function termFait(id){if(!ET.TERM||ET.G.over)return;const m=ET.TERM.m;let ok=false;
  if(id==='data')ok=mJournal.termData(m);else if(id==='reseau')ok=termReseau(m);else if(id==='rl')ok=termReseauLocal(m);
  else if(id==='hack'||id==='bp')ok=termEncode(m,id);else if(/^act\d+$/.test(id))ok=termAgit(m,+id.slice(3));
  const avant=termBoutons()[ET.TERM.sel];termMenu();
  // la sélection reste sur la même ligne si elle existe encore, sinon sur la suivante
  const b=termBoutons(),k=avant?b.findIndex(x=>x.dataset.a===avant.dataset.a):-1;
  // TERM.vise : l'encodage demande que la sélection passe sur ses cartes (sélecteur CSS, 14g)
  const v=ET.TERM.vise?b.findIndex(x=>x.matches(ET.TERM.vise)):-1;ET.TERM.vise=null;termSel(v>=0?v:k>=0?k:ET.TERM.sel);ACC.render();return ok;}
const TERM_TITRE={terminal:'TERMINAL',antenne:'ANTENNE'};
function termOuvre(i){if(!ET.G||ET.G.over)return;const m=termEtat(i);if(!m)return;if(ET.TRAV)mSouris.stopTravel();if(ET.EXPL)mSouris.stopExplore();if(ET.REST)mSouris.stopRest();
  ET.TERM={m,sel:0,apres:[],cout:0};
  mBase.$('termTitre').textContent=m.s==='boite_noire'?(ET.G.epaves&&ET.G.epaves[ET.G.art[i].boite]?mAstroport.epNom(ET.G.epaves[ET.G.art[i].boite])+' — ENREGISTREUR':'ENREGISTREUR'):TERM_TITRE[m.s];
  termSortie(m.s==='antenne'?'RELAIS DE COMMUNICATION':m.s==='boite_noire'?'ENREGISTREUR DE BORD':'CONSOLE DE DONNÉES',
    m.s==='antenne'?['ACCÈS : ÉTABLI.',antEnService(i)?'ÉTAT : EN SERVICE.':'ÉTAT : EN VEILLE.']
      :m.s==='boite_noire'?['ACCÈS : ÉTABLI.','ALIMENTATION : RÉSIDUELLE.','ÉCRITURE : VERROUILLÉE.']
      :['ACCÈS : ÉTABLI.','MÉMOIRE LOCALE : LISIBLE.','ÉCRITURE : AUTORISÉE.']);
  termMenu();mBase.$('terminal').hidden=false;mBase.$('terminal').querySelector('.mcard').focus();mSons.SFX.spot();
  if(!m.liaison&&m.s!=='boite_noire')termLiaison(m);}
function closeTerminal(){if(mBase.$('terminal').hidden)return;mBase.$('terminal').hidden=true;const T=ET.TERM;ET.TERM=null;
  if(T&&ET.G&&!ET.G.over){for(const f of T.apres)f();
    // une action sur le réseau prend un battement, compté à la fermeture
    if(T.cout){ET.G.turn++;ET.G.msg=null;mVisionDeplacementForage.pass(mVisionDeplacementForage.DUR.attente||100);}mVisionDeplacementForage.computeFOV();}
  ACC.render();if(ET.G&&ET.G.over&&ET.G.over.dead)ACC.dead();}
/* Clavier : flèches, ZQSD, pavé numérique ; Entrée, espace ou 5 choisit ; Échap ferme. */
function termKey(ev){const c=ev.code||'';
  if(ev.key==='Escape'){ev.preventDefault();closeTerminal();return;}
  if(ev.key==='ArrowDown'||ev.key==='ArrowRight'||ev.key==='s'||ev.key==='d'||c==='Numpad2'||c==='Numpad6'){ev.preventDefault();termSel(ET.TERM.sel+1);mSons.SFX.bip();}
  else if(ev.key==='ArrowUp'||ev.key==='ArrowLeft'||ev.key==='z'||ev.key==='q'||ev.key==='w'||ev.key==='a'||c==='Numpad8'||c==='Numpad4'){
    ev.preventDefault();termSel(ET.TERM.sel-1);mSons.SFX.bip();}
  else if(ev.key==='Enter'||ev.key===' '||c==='Numpad5'){ev.preventDefault();const b=termBoutons()[ET.TERM.sel];if(b)b.click();}}
mBase.$('termClose').onclick=closeTerminal;
mBase.$('terminal').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('terminal'))closeTerminal();});
// un clic sur une ligne du menu ; les lignes ajoutées par l'encodage (classe tl, sans data-a) gèrent leur propre clic
mBase.$('terminal').addEventListener('click',ev=>{const b=ev.target.closest('button.tl[data-a]');if(!b||b.disabled||!ET.TERM)return;
  ET.TERM.sel=Math.max(0,termBoutons().indexOf(b));termFait(b.dataset.a);});
mBase.$('terminal').addEventListener('pointerover',ev=>{const b=ev.target.closest('button.tl');if(!b||b.disabled||!ET.TERM)return;
  const n=termBoutons().indexOf(b);if(n>=0&&n!==ET.TERM.sel)termSel(n);});
return {TERM_R,TERM_UI,TERM_ACT,LIAISON_TXT,termEpuise,termEncTire,termReseauLocal,liaisonTexte,termSorte,antEnService,termD2,termCap,termDispo,termCase,termCibles,termPris,termEtat,TERM_MIN,termNiche,termDerobee,termPiece,termCloison,termAgit,termReseau,termLiaison,termEncode,termEncodeFait,termEsc,termSortie,termLignes,termMenu,termBoutons,termSel,termFait,TERM_TITRE,termOuvre,closeTerminal,termKey};
});
