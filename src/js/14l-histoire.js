NP.module('histoire',function(NP,ET,ACC){
const mDObjets=NP.m.dObjets;
const mDRecettes=NP.m.dRecettes;
const mDEspeces=NP.m.dEspeces;
Object.assign(NP.m.histoire,{n1Texte,uniteEcrit,uniteParcourt,uniteTextes,uniteApplique,uniteMort,uniteBase,regEcrit,regNote,registreLignes,regTermChoisit,registreData,n1Dit,n1Debut,n1Vue,n1Fin,n1FinVue,rapportMission,rapportEnvoye});
const mTextes=NP.m.textes,mJournal=NP.m.journal,mTuiles=NP.m.tuiles,mInventaire=NP.m.inventaire,mReglages=NP.m.reglages,mArtefacts=NP.m.artefacts,mAstroport=NP.m.astroport,mBase=NP.m.base,mTerminaux=NP.m.terminaux,mGeneration=NP.m.generation,mFaune=NP.m.faune,mVaisseau=NP.m.vaisseau;
/* ---------- Le niveau 1 raconté (28 novembre 2026) ----------
   Voir docs/histoire.md et docs/histoire-niveau-1.md (ton, cinq canaux, textes de référence), docs/conception-joueur.md (« Numéro
   d'unité et registre du port ») et docs/conception-descente.md (« Rapport de mission »). Les textes sont dans TEXTES_N1 (14j).
   – Numéro d'unité : F467 à la première partie, +1 à chaque destruction de la foreuse (uniteMort, appelée par dead), jamais à une
     partie recommencée. np-unite (navigateur) et JN.u (journal de bord, donc aussi dans la base de l'artefact). uniteApplique, au
     début de chaque partie, met à jour NOM_FOREUSE / EPV_UNITE et réécrit les textes construits au chargement (uniteTextes).
   – Registre du port : np-registre (et JN.reg) = [{u : numéro d'unité, f : numéro de sa fosse}], une entrée par unité, notée au
     début de chaque partie au niveau 1. registreLignes() : les 6 dernières unités précédentes (LIBÉRÉE), complétées au besoin par
     les épaves aux plus grands numéros de la carte (deux lignes au moins avant la nôtre), puis la partie en cours. Le premier DATA
     d'un terminal du dépôt (G.regTerm, le plus proche du sas) est toujours le registre ; la page du journal de bord garde le
     registre tel qu'il était à la dernière lecture.
   – Journal de la foreuse (canal 1) : n1Debut (atterrissage), n1Vue (appelée par computeFOV : premier contact, épaves vues 1re / 5e /
     14e, état de chaque sorte d'épave à la première rencontre, fosse vide, FABLAB, terminal, antenne, entrée au dépôt). Une ligne
     par battement au plus (file G.h1.q), le contact passe tout de suite.
   – Fin de niveau : à l'entrée au dépôt, un groupe de ferrailleuses à l'ouvrage (non provoqué) prend NOTRE vaisseau pour épave
     (n1Fin) ; une ligne au journal si la foreuse les voit autour.
   – Rapport de mission (canal 2) : rapportMission() (avant chaque descente, si le niveau a son texte), affiché par fgRapport (14b), rangé au journal
     de bord (page rapport_1), rapportEnvoye() écrit la ligne de transmission au journal du jeu à l'arrivée. */
const UNITE_CLE='np-unite',REG_CLE='np-registre',UNITE_RX=/\bF\d{3,5}\b/g;
const n1Ap=s=>String(s).replace(/'/g,'’');   // apostrophe typographique, comme le reste du jeu
// un texte du journal de la foreuse (TEXTES_N1.journal[cle]), variante i (au hasard si absente), jetons remplacés, sur une ligne
function n1Texte(cle,i,v){const T=(mTextes.TEXTES_N1.journal||{})[cle];if(T==null)return '';const l=Array.isArray(T)?T:[T];
  let s=l[i==null?Math.floor(Math.random()*l.length):Math.min(i,l.length-1)];v=Object.assign({UNITE:ET.NOM_FOREUSE},v||{});
  s=s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);return n1Ap(s.split('\n').join(' '));}

/* ----- Numéro d'unité ----- */
const uniteLue=()=>{try{const v=parseInt(localStorage.getItem(UNITE_CLE)||'',10);return v>=467&&v<100000?v:0;}catch(e){return 0;}};
function uniteEcrit(n){try{localStorage.setItem(UNITE_CLE,String(n));}catch(e){}if(ET.JN.u!==n&&n>ET.JN.u){ET.JN.u=n;mJournal.jnSauve();}}
// les textes construits au chargement qui portent le nom de l'unité (« F467 ») : on y remet le nom en cours
function uniteParcourt(o,vu){if(!o||typeof o!=='object'||vu.has(o)||ArrayBuffer.isView(o))return;vu.add(o);
  for(const k of Object.keys(o)){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!('value' in d))continue;const v=d.value;
    if(typeof v==='string'){if(d.writable&&/\bF\d{3}/.test(v)){const r=v.replace(UNITE_RX,ET.NOM_FOREUSE);if(r!==v)o[k]=r;}}
    else if(v&&typeof v==='object')uniteParcourt(v,vu);}}
function uniteTextes(){const vu=new Set();
  for(const r of [typeof mDEspeces.BEASTS!=='undefined'&&mDEspeces.BEASTS,typeof mDEspeces.SPECIES!=='undefined'&&mDEspeces.SPECIES,typeof mDObjets.ITEMS!=='undefined'&&mDObjets.ITEMS,
    typeof mInventaire.ST_DEF!=='undefined'&&mInventaire.ST_DEF,typeof mDRecettes.RECETTES!=='undefined'&&mDRecettes.RECETTES,typeof mArtefacts.TERM_TXT!=='undefined'&&mArtefacts.TERM_TXT,
    typeof mArtefacts.ART_LISTE!=='undefined'&&mArtefacts.ART_LISTE])if(r)uniteParcourt(r,vu);}
// au début d'une partie : le numéro rangé (navigateur, journal de bord) devient celui de l'unité en service
function uniteApplique(){const n=Math.max(467,uniteLue(),ET.JN.u||0);ET.UNITE_NUM=n;ET.NOM_FOREUSE='F'+n;ET.EPV_UNITE=n;uniteEcrit(n);uniteTextes();}
// destruction de la foreuse : l'unité suivante portera le numéro suivant (une fois par partie)
function uniteMort(){if(typeof ET.G==='undefined'||!ET.G||ET.G.uniteMorte)return;ET.G.uniteMorte=1;uniteEcrit(Math.max(ET.UNITE_NUM,uniteLue(),ET.JN.u||0)+1);}
// la base de l'artefact a répondu (14k) : un numéro plus grand y était rangé (navigateur revenu vide), on le reprend
function uniteBase(){const r=mJournal.jnRegFusion(regLu(),ET.JN.reg);regEcrit(r);const n=Math.max(uniteLue(),ET.JN.u||0);
  if(n>ET.UNITE_NUM&&(typeof ET.G==='undefined'||!ET.G||!ET.G.uniteMorte)){const av=ET.G&&ET.G.regU;uniteApplique();
    if(ET.G&&av!=null&&av!==ET.UNITE_NUM&&ET.G.fosses){regEcrit(regLu().filter(x=>x.u!==av));regNote();}}}

/* ----- Registre du port ----- */
const regLu=()=>{try{return mJournal.jnRegSain(JSON.parse(localStorage.getItem(REG_CLE)||'[]'));}catch(e){return [];}};
function regEcrit(r){r=mJournal.jnRegFusion(r,[]);try{localStorage.setItem(REG_CLE,JSON.stringify(r));}catch(e){}
  if(JSON.stringify(ET.JN.reg)!==JSON.stringify(r)){ET.JN.reg=r;mJournal.jnSauve();}}
const n1Fosse=()=>ET.G&&ET.G.fosses?ET.G.fosses.find(F=>F.notre)||null:null;
// la partie commence au niveau 1 : son unité et sa fosse entrent au registre (une partie recommencée remplace la fosse)
function regNote(){const F=n1Fosse();if(!F)return;ET.G.regU=ET.UNITE_NUM;regEcrit(regLu().filter(x=>x.u!==ET.UNITE_NUM).concat([{u:ET.UNITE_NUM,f:F.num}]));}
function registreLignes(){const T=mTextes.TEXTES_N1.registre,F=n1Fosse(),cur=ET.UNITE_NUM,fz=v=>s=>s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
  let prev=mJournal.jnRegFusion(regLu(),ET.JN.reg).filter(x=>x.u<cur).slice(-mBase.mecaVal('registre-port','lignes'));
  if(prev.length<2&&ET.G.epaves){const pris=new Set(prev.map(x=>x.u));
    const ep=ET.G.epaves.filter(e=>!e.notre&&e.num<cur&&!pris.has(e.num)).sort((a,b)=>b.num-a.num).slice(0,2-prev.length)
      .map(e=>({u:e.num,f:(ET.G.fosses[e.fosse]||{}).num||0}));prev=ep.concat(prev).sort((a,b)=>a.u-b.u);}
  const L=prev.map(x=>fz({NUM:mAstroport.num4(x.u),FOSSE:mAstroport.num2(x.f)})(T.ligne_arrivee)+T.suffixe_liberee);
  const nf=mAstroport.num2(F?F.num:0);L.push(fz({NUM:mAstroport.num4(cur),FOSSE:nf})(T.ligne_arrivee),T.depart,fz({FOSSE:nf})(T.derniere));
  return {titre:T.entete,lignes:L.map(n1Ap),analyse:T.analyse?n1Ap(T.analyse).split('\n'):[]};}
// le terminal complet du dépôt qui porte le registre : le plus proche de l'entrée (G.sas)
function regTermChoisit(){ET.G.regTerm=-1;if(!mBase.mecaActive('registre-port')||!ET.G.term)return;const T=Object.values(ET.G.term).filter(m=>m.s==='terminal');if(!T.length)return;
  const a=ET.G.sas!=null?ET.G.sas:mBase.idx(ET.G.px,ET.G.py);T.sort((x,y)=>mTerminaux.termD2(a,x.i)-mTerminaux.termD2(a,y.i));ET.G.regTerm=T[0].i;}
{const f=ACC.terminauxFin;ACC.terminauxFin=function(){const r=f.apply(this,arguments);regTermChoisit();return r;};}
// DATA : le registre sur le terminal du dépôt ; la page du journal de bord garde le registre tel qu'il était à cette lecture
function registreData(){const R=registreLignes();ET.JN.pg.registre_port={t:R.titre,l:R.lignes,a:R.analyse.join('\n'),o:'doc',d:Date.now()};
  delete ET.JN.ouv['p:registre_port'];mJournal.jnSauve();return {type:'document',id:'registre_port',titre:R.titre,lignes:R.lignes,analyse:R.analyse,page:1};}
{const f=ACC.dataTirer;ACC.dataTirer=function(m){if(m&&m.s==='terminal'&&ET.G.fosses&&ET.G.regTerm===m.i)return registreData();return f(m);};}

/* ----- Journal de la foreuse au niveau 1 ----- */
/* L'histoire de l'Astroport (refonte du 29 novembre 2026 ; rangée à part des mécaniques au chantier Lab) : citée par la ligne du
   niveau 1 (NIVEAUX, d-niveaux.js), liste « histoire ». Chaque élément a besoin des fosses sur la carte. Le moteur demande
   mecaActive('…'), jamais « est-on au niveau 1 ? ». Le rapport de mission n'en fait plus partie : c'est une règle de tous les niveaux. */
const aFosses=()=>!!(ET.G&&ET.G.fosses);
mBase.histoire('recit-astroport',{nom:'Récit de l’Astroport (journal de la foreuse)',si:aFosses});
mBase.histoire('registre-port',{nom:'Registre du port (un terminal liste les unités précédentes)',si:aFosses,
  reglages:{lignes:{nom:'Unités précédentes listées',min:1,max:20,pas:1}}});
const n1Actif=()=>!!ET.G&&mBase.mecaActive('recit-astroport')&&!ET.G.over;
function n1Dit(m,tout){if(!m)return;const H=ET.G.h1;if(tout||!H){mGeneration.sayMore(m,'info');return;}H.q.push(m);}
// début de partie au niveau 1 de l'Astroport : l'atterrissage, en jargon (à la place de « Atterrissage confirmé… »)
function n1Debut(){ET.G.h1={q:[],ep:{},nEp:0,et:{},vu:{},qt:-1};regNote();
  mGeneration.say(n1Texte('atterrissage',0),'info');mGeneration.sayMore(n1Texte('soute'),'info');}
const N1_ETAT={s:'epave_scellee',e:'epave_eventree',q:'epave_squelette',v:'fosse_vide'};
const n1EpVue=e=>{for(let y=e.y;y<e.y+e.h;y++)for(let x=e.x;x<e.x+e.w;x++)if(ET.vis[mBase.idx(x,y)])return true;return false;};
function n1Vue(){if(!n1Actif())return;const Q=ET.G.h1||(ET.G.h1={q:[],ep:{},nEp:0,et:{},vu:{},qt:-1});
  // premier contact : tous les mobiles en vue, une fois
  if(!Q.contact){const b=(ET.G.beasts||[]).filter(o=>!mDEspeces.BEASTS[o.sp].mine&&ET.vis[mBase.idx(o.x,o.y)]&&!(typeof mFaune.beastCache==='function'&&mFaune.beastCache(o)));
    if(b.length){Q.contact=1;n1Dit(b.length>1?n1Texte('premier_contact',0,{N:b.length}):n1Texte('premier_contact',1),1);}}
  // épaves : la 1re, la 5e et la 14e vues ; chaque état, la première fois
  (ET.G.epaves||[]).forEach((e,k)=>{if(e.notre||Q.ep[k]||!n1EpVue(e))return;Q.ep[k]=1;
    if(e.etat!=='v'){const n=++Q.nEp;if(n===1)n1Dit(n1Texte('epave_vue',0));
      else if(n===5||n===14)n1Dit(n1Texte('epave_vue',1,{N:n}));
      if(n===14)n1Dit(n1Texte('analyse_epaves',0,{N:ET.G.epaves.filter(x=>!x.notre&&x.etat!=='v').length}));}
    if(!Q.et[e.etat]&&N1_ETAT[e.etat]){Q.et[e.etat]=1;n1Dit(n1Texte(N1_ETAT[e.etat],0));}});
  // FABLAB, terminal, antenne : la première fois
  if(!(Q.vu.fab&&Q.vu.term&&Q.vu.ant)){const r=(ET.G.st.capteur||10)+1,t=ET.G.t;
    for(let y=Math.max(0,ET.G.py-r);y<=Math.min(ET.H-1,ET.G.py+r);y++)for(let x=Math.max(0,ET.G.px-r);x<=Math.min(ET.W-1,ET.G.px+r);x++){const i=mBase.idx(x,y);
      if(!ET.vis[i])continue;const v=t[i];
      if(v===mBase.FABRIC&&!Q.vu.fab){Q.vu.fab=1;n1Dit(n1Texte('fablab_vu',0));}
      else if(v===mBase.ANTENNA&&!Q.vu.ant){Q.vu.ant=1;n1Dit(n1Texte('antenne_vue',0));}
      else if(v===mBase.TERMINAL&&!Q.vu.term&&mTerminaux.termSorte(i)==='terminal'){Q.vu.term=1;n1Dit(n1Texte('terminal_vu',0));}}}
  // entrée au dépôt (le sol bâti du complexe) : une ligne, et la fin de niveau se met en route
  if(!Q.depot&&ET.G.t[mBase.idx(ET.G.px,ET.G.py)]===mBase.FLOOR){Q.depot=1;n1Dit(n1Texte('depot_entree',0));n1Fin();}
  n1FinVue();
  if(Q.q.length&&Q.qt!==ET.G.turn){Q.qt=ET.G.turn;mGeneration.sayMore(Q.q.shift(),'info');}}

/* ----- Fin de niveau : notre vaisseau, pris pour une épave -----
   Notre cargo devient une « épave » de plus (entrée notre : true au bout de G.epaves, ses plaques de coque marquées dans G.epI)
   seulement à ce moment-là : avant, rien ne tourne autour et l'atterrissage n'est pas un piège. Le groupe de ferrailleuses à
   l'ouvrage (non provoqué, ni alerté) le plus proche du vaisseau y change d'épave : il s'y rend, découpe, fait la navette avec le sas. */
function n1Fin(){if(!ET.G.ship||!ET.G.epaves||ET.G.epaves.some(e=>e.notre))return -1;
  const k=ET.G.epaves.length,e={type:'notre',nom:'CARGO',etat:'n',num:ET.UNITE_NUM,x:ET.G.ship.x,y:ET.G.ship.y,w:mVaisseau.SGW,h:mVaisseau.SGH,
    fosse:ET.G.fosses.findIndex(F=>F.notre),boite:-1,groupes:[],notre:true};ET.G.epaves.push(e);
  for(let y=0;y<mVaisseau.SGH;y++)for(let x=0;x<mVaisseau.SGW;x++){const i=mBase.idx(ET.G.ship.x+x,ET.G.ship.y+y);if(ET.G.t[i]===mBase.SHIP)ET.G.epI[i]=k;}
  const cx=ET.G.ship.x+mVaisseau.SGW/2,cy=ET.G.ship.y+mVaisseau.SGH/2,mb={};
  for(const o of [...(ET.G.beasts||[]),...(ET.G.animals||[])])if(o.role==='ferraille'&&o.gi!=null&&ET.G.patr&&ET.G.patr[o.gi])(mb[o.gi]=mb[o.gi]||[]).push(o);
  let best=null,bd=1e9;for(const id in mb){const P=ET.G.patr[id];if(P.ouv)continue;
    const d=Math.min(...mb[id].map(o=>Math.hypot(o.x-cx,o.y-cy)));if(d<bd){bd=d;best=id;}}
  if(best==null)return -1;const P=ET.G.patr[best];
  // le point de la navette côté épave : une case praticable au pied de la coque (la plus proche du groupe)
  let pt=null,pd=1e9;const o0=mb[best][0];
  for(let y=e.y-1;y<=e.y+e.h;y++)for(let x=e.x-1;x<=e.x+e.w;x++){if(x<1||y<1||x>=ET.W-1||y>=ET.H-1||!mFaune.canWalk(ET.G.t[mBase.idx(x,y)],true)||!mFaune.ouvrCoque(k,x,y))continue;
    const d=Math.hypot(x-o0.x,y-o0.y);if(d<pd){pd=d;pt=[x,y];}}
  if(!pt)return -1;
  const av=mFaune.ouvrEpave(P);if(av)av.groupes=av.groupes.filter(g=>g!==+best);
  P.epave=k;e.groupes.push(+best);for(const o of mb[best])o.epave=k;
  {const q=mFaune.ouvrQuai(pt[0],pt[1],P.eau);P.pts=q?[pt,q]:[pt];}P.k=0;P.pause=0;P.age=0;P.bh=null;P.bl=0;P.postes=null;P.pat='navette';
  ET.G.h1.fin=+best;return +best;}
// la foreuse les voit autour de notre vaisseau : une ligne, une fois
function n1FinVue(){const H=ET.G.h1;if(H.fin==null||H.finVu)return;const e=ET.G.epaves.find(x=>x.notre);if(!e)return;
  if((ET.G.beasts||[]).concat(ET.G.animals||[]).some(o=>o.gi===H.fin&&o.role==='ferraille'&&ET.vis[mBase.idx(o.x,o.y)]&&mFaune.ouvrDist(e,o.x,o.y)<=2)){
    H.finVu=1;n1Dit(n1Texte('ferrailleuses_sur_notre_vaisseau',0),1);}}

/* ----- Rapport de mission : règle de tous les niveaux (chantier Lab, 29 novembre 2026), à la descente ; le texte est propre à chaque
   niveau (RAPPORT_TEXTES) : un niveau qui n'en a pas encore n'envoie pas de rapport. ----- */
const RAPPORT_TEXTES={1:()=>mTextes.TEXTES_N1};
const n1Epaves=()=>(ET.G.epaves||[]).filter(e=>!e.notre&&e.etat!=='v').length;
function rapportMission(){if(!ET.G||!ET.G.st)return null;const N=mBase.nivBorne(ET.G.niv),T=RAPPORT_TEXTES[N]&&RAPPORT_TEXTES[N]();
  if(!T||!(T.rapport||[]).length)return null;const st=ET.G.st,n=ET.G.neutra||0,pg='rapport_'+N;
  const v={NUM_RAPPORT:String(N).padStart(3,'0'),UNITE:ET.NOM_FOREUSE,ETAT:Math.max(0,Math.min(100,Math.round(100*st.vie/(st.vieMax||100)))),MENACES:n,EPAVES:n1Epaves()},
    f=s=>n1Ap(s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m)).replace(n<=1?/NEUTRALISÉES/:/$^/,'NEUTRALISÉE');
  const r=(T.rapport||[]).map(f),a=(T.accuse||[]).map(f);
  ET.JN.pg[pg]={t:r[0],l:r.slice(1).concat(['',...a]),a:'',o:'jou',d:Date.now()};delete ET.JN.ouv['p:'+pg];mJournal.jnSauve();if(typeof mJournal.jnBouton==='function')mJournal.jnBouton();
  return {r,a,v};}
function rapportEnvoye(R){if(ET.G&&R)mGeneration.sayMore(n1Texte('rapport_envoye',0,{NUM_RAPPORT:R.v.NUM_RAPPORT}),'info');}
// menaces neutralisées au niveau en cours : chaque destruction comptée par le journal de bord (robots et puces)
{const f=ACC.jnDetruit;ACC.jnDetruit=function(o,b){if(o&&!o.jn&&typeof ET.G!=='undefined'&&ET.G)ET.G.neutra=(ET.G.neutra||0)+1;return f.apply(this,arguments);};}

/* ----- Libellés du terminal tirés des textes (terminal_ui) ----- */
{const U=mTextes.TEXTES_N1.terminal_ui||{},a=n1Ap;
  if(U.data_sous_titre)mTerminaux.TERM_UI.data[1]=a(U.data_sous_titre);if(U.connexion_sous_titre)mTerminaux.TERM_UI.connexion[1]=a(U.connexion_sous_titre);
  if(U.encodage_sous_titre)mTerminaux.TERM_UI.encodage[1]=a(U.encodage_sous_titre);if(U.rien_a_lire)mTerminaux.TERM_UI.rien=a(U.rien_a_lire);
  if(U.aucun_reseau)mTerminaux.TERM_UI.aucun=a(U.aucun_reseau);if(U.encodage_deja)mTerminaux.TERM_UI.deja=a(U.encodage_deja);
  if(U.porte_deverrouillee)mTerminaux.TERM_ACT.porte[1]=a(U.porte_deverrouillee);if(U.lasers_hors_tension)mTerminaux.TERM_ACT.lasers[1]=a(U.lasers_hors_tension);
  if(U.cloison_ouverte)mTerminaux.TERM_ACT.cloison[1]=a(U.cloison_ouverte);}

/* ----- Au chargement : navigateur et journal de bord accordés ----- */
{const n=Math.max(ET.UNITE_NUM,ET.JN.u||0);if(n!==ET.UNITE_NUM){ET.UNITE_NUM=n;ET.NOM_FOREUSE='F'+n;ET.EPV_UNITE=n;}uniteEcrit(ET.UNITE_NUM);
  regEcrit(mJournal.jnRegFusion(regLu(),ET.JN.reg));uniteTextes();}
return {RAPPORT_TEXTES,UNITE_CLE,REG_CLE,UNITE_RX,n1Ap,n1Texte,uniteLue,uniteEcrit,uniteParcourt,uniteTextes,uniteApplique,uniteMort,uniteBase,regLu,regEcrit,n1Fosse,regNote,registreLignes,regTermChoisit,registreData,n1Actif,n1Dit,n1Debut,N1_ETAT,n1EpVue,n1Vue,n1Fin,n1FinVue,n1Epaves,rapportMission,rapportEnvoye};
});
