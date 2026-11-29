NP.module('blueprints',function(NP,ET,ACC){
Object.assign(NP.m.blueprints,{bpLibres,bpTirage,bpCarteHTML,encodageBlueprint,bpCartes,bpPrend,bpLab,bpVise});
const mBase=NP.m.base,mFabricateur=NP.m.fabricateur,mInventaire=NP.m.inventaire,mObjets=NP.m.objets,mTerminaux=NP.m.terminaux,mSons=NP.m.sons,mGeneration=NP.m.generation,mSouris=NP.m.souris,mRendu=NP.m.rendu;
/* ---------- Blueprints (28 novembre 2026, étape 5) ----------
   Les plans de fabrication ne se trouvent plus nulle part (ni au sol, ni dans les dépôts, vitrines, salles piégées, pièces secrètes,
   ni sur les robots abattus) : ils s'obtiennent au terminal, ENCODAGE → BLUEPRINT (07i appelle encodageBlueprint).
   1. Trois plans distincts, encore inconnus, de rang ≤ niveau + 1 (PLAN_RANG, 14d) ; on en choisit un : appris tout de suite
      (savoir().plans), la capsule correspondante est identifiée, le FABLAB sait le produire.
   2. Moins de trois disponibles : on montre ce qu'il y a ; aucun : BP_MATIERE de Matière {µ} à la place.
   3. Les propositions restent dans la machine (m.bpChoix) : renoncer puis revenir montre les mêmes.
   Il existe un plan de tout ce qui se fabrique (FAB_PRIX) : capsules, accessoires (Sonar compris), armes, armures ; jamais des
   objets de départ, de la clé, du Module de puissance, de la Matière ni des hacks.
   Lab → Blueprints : le même choix sans terminal, au rang du niveau (essai rapide du FABLAB). */
const BP_MATIERE=30;
const BP_FAM={conso:['CAPSULE','var(--c2)'],acc:['ACCESSOIRE','var(--c3)'],eq:['ÉQUIPEMENT','var(--c5)']};
// ce qui a un plan : tout ce que le FABLAB sait produire
const bpTout=()=>Object.keys(mFabricateur.FAB_PRIX).filter(k=>mInventaire.ITEMS[k]&&!mInventaire.ITEMS[k].plan&&!mInventaire.ITEMS[k].hack&&!mInventaire.ITEMS[k].base&&!mInventaire.ITEMS[k].mat&&k!=='cle'&&k!=='puissance');
// les plans encore à apprendre à ce niveau
function bpLibres(niv){const s=mObjets.savoir();return bpTout().filter(k=>!s.plans[k]&&mObjets.PLAN_RANG(k)<=niv+1);}
function bpTirage(niv,n){return bpLibres(niv).sort(()=>Math.random()-.5).slice(0,n);}
const bpVrai=k=>mInventaire.ITEMS[k].vrai||mInventaire.ITEMS[k];   // une capsule inconnue : sur le plan, son vrai nom (le plan l'identifie)
const bpType=k=>{const d=mInventaire.ITEMS[k];return d.conso?'CAPSULE':mInventaire.SLOTS[d.slot].nom.toUpperCase();};
function bpCarteHTML(k){const v=bpVrai(k),F=BP_FAM[mFabricateur.fabFam(k)],eff=mInventaire.ITEMS[k].conso?v.eff:mFabricateur.fabEffet(k).replace(/^[^·]*·\s*/,'');   // le type est déjà écrit au-dessus
  return `<button class="tl hkc bpc" data-k="${k}" style="--hk:${F[1]}"><pre class="iart hkart" aria-hidden="true">${mInventaire.artHTML(v)}</pre>`+
    `<b>${mTerminaux.termEsc(v.n.toUpperCase())}</b><i>${bpType(k)} · ${mFabricateur.FAB_PRIX[k]} MATIÈRE</i><span>${mTerminaux.termEsc(eff||'')}</span><small>${mTerminaux.termEsc(v.d||'')}</small></button>`;}
function encodageBlueprint(m,el){if(!ET.G)return false;const niv=mObjets.nivCarte();
  if(!m.bpChoix||!m.bpChoix.every(k=>mInventaire.ITEMS[k]&&mFabricateur.FAB_PRIX[k]!=null&&!mObjets.savoir().plans[k]))m.bpChoix=bpTirage(niv,3);
  if(!m.bpChoix.length){ET.G.st.matiere=(ET.G.st.matiere||0)+BP_MATIERE;mSons.SFX.spot();
    mGeneration.say(`BLUEPRINT : AUCUN PLAN NOUVEAU. MATIÈRE {µ} +${BP_MATIERE}.`,'info');
    const L=['BANQUE DE PLANS ...... LUE','PLANS INCONNUS ....... AUCUN',`MATIÈRE {µ} VERSÉE ... +${BP_MATIERE} (RÉSERVE ${ET.G.st.matiere})`];
    if(m.lab){m.bp=1;mTerminaux.termSortie(mTerminaux.TERM_UI.encodage[0]+' — '+mTerminaux.TERM_UI.bp,L);}else mTerminaux.termEncodeFait(m,'bp',L);
    return true;}
  bpCartes(m,el);if(ET.TERM)ET.TERM.vise='.bpc';mSons.SFX.analyse();return true;}
function bpCartes(m,el){const n=m.bpChoix.length;
  el.innerHTML=`<h3>ENCODAGE — BLUEPRINT</h3><p>RANG ${mObjets.nivCarte()} · ${n} PLAN${n>1?'S':''} COMPATIBLE${n>1?'S':''} · DESTINATION : FABLAB</p>`+
    `<div class="hkcartes">${m.bpChoix.map(bpCarteHTML).join('')}</div><button class="tl hkr">RENONCER</button>`;
  el.scrollTop=0;
  for(const b of el.querySelectorAll('.bpc'))b.onclick=()=>bpPrend(m,b.dataset.k);
  el.querySelector('.hkr').onclick=()=>{mTerminaux.termSortie(mTerminaux.TERM_UI.encodage[0]+' — '+mTerminaux.TERM_UI.bp,['ÉCRITURE ANNULÉE.',`LES ${n} PLANS RESTENT EN MÉMOIRE.`]);
    if(m.lab)return;mTerminaux.termMenu();mTerminaux.termSel(Math.max(0,mTerminaux.termBoutons().findIndex(x=>x.dataset.a==='bp')));};}
// le choix : le plan est appris, la capsule identifiée
function bpPrend(m,k){if(m.bp||!ET.G||ET.G.over||!mInventaire.ITEMS[k])return;const s=mObjets.savoir();s.plans[k]=1;ACC.identifier(k);mSons.SFX.done();
  const v=bpVrai(k),L=[`PLAN : ${v.n.toUpperCase()}`,`TYPE : ${bpType(k)} · COÛT : ${mFabricateur.FAB_PRIX[k]} MATIÈRE {µ}`,'ÉCRITURE ...... TERMINÉE',
    'LE FABLAB SAIT MAINTENANT LE PRODUIRE.'];
  mGeneration.say(`BLUEPRINT ${v.n.toUpperCase()} APPRIS : LE FABLAB SAIT LE PRODUIRE.`,'good');ET.INV_H=null;ET.SAC_H='';
  if(m.lab){m.bp=1;mTerminaux.termSortie(mTerminaux.TERM_UI.encodage[0]+' — '+mTerminaux.TERM_UI.bp,L);mInventaire.invChanged();return;}
  mTerminaux.termEncodeFait(m,'bp',L);mInventaire.invChanged();}

/* ----- Lab : le choix parmi 3 au rang du niveau, sans terminal (sur le modèle de Lab → Hacks, 14g) ----- */
function bpLab(){if(!ET.G||ET.G.over)return;if(ET.TRAV)mSouris.stopTravel();if(ET.EXPL)mSouris.stopExplore();if(ET.REST)mSouris.stopRest();
  const m={i:-1,s:'terminal',lab:1,act:[],data:1,liaison:0,hack:1,bp:0};ET.TERM={m,sel:0,apres:[],cout:0};
  mBase.$('termTitre').textContent='LAB — BLUEPRINTS';
  const conn=()=>{const s=mObjets.savoir();return bpTout().filter(k=>s.plans[k]).length;};
  const menu=()=>{mBase.$('termMenu').innerHTML=`<section class="tsec"><h3>LAB</h3><small>TIRAGE D’ESSAI AU RANG ${mObjets.nivCarte()} · PLANS CONNUS ${conn()}/${bpTout().length}</small>`+
    `<button class="tl bpn">NOUVEAU TIRAGE</button><button class="tl bpm">MATIÈRE {µ} +100</button></section>`;
    mBase.$('termMenu').querySelector('.bpn').onclick=()=>{m.bp=0;m.bpChoix=null;encodageBlueprint(m,mBase.$('termOut'));menu();bpVise();};
    mBase.$('termMenu').querySelector('.bpm').onclick=()=>{ET.G.st.matiere=(ET.G.st.matiere||0)+100;mSons.SFX.spot();
      mGeneration.say(`LAB : MATIÈRE {µ} +100 (RÉSERVE ${ET.G.st.matiere}).`,'info');mRendu.render();};};
  menu();encodageBlueprint(m,mBase.$('termOut'));mBase.$('terminal').hidden=false;mBase.$('terminal').querySelector('.mcard').focus();bpVise();}
function bpVise(){if(!ET.TERM)return;ET.TERM.vise=null;const n=mTerminaux.termBoutons().findIndex(x=>x.classList.contains('bpc'));mTerminaux.termSel(Math.max(0,n));}
if(typeof document!=='undefined'&&mBase.$('bpBtn'))mBase.$('bpBtn').onclick=()=>{mBase.$('bpBtn').blur();bpLab();};
return {BP_MATIERE,BP_FAM,bpTout,bpLibres,bpTirage,bpVrai,bpType,bpCarteHTML,encodageBlueprint,bpCartes,bpPrend,bpLab,bpVise};
});
