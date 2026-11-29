NP.module('lab',function(NP,ET,ACC){
const mBase=NP.m.base,mGroupes=NP.m.groupes,mArtefacts=NP.m.artefacts,mSouris=NP.m.souris,mReglagesJoueur=NP.m.reglagesJoueur,
  mDNiveaux=NP.m.dNiveaux,mDGroupes=NP.m.dGroupes,mHistoire=NP.m.histoire;
Object.assign(NP.m.lab,{buildLife,lifeCarte,lifeOpen,lifeClose,labEtat,labRecoit,saveLab});
/* LE LAB, FENÊTRE LIFE (chantier Lab de la refonte, 29 novembre 2026 ; sortie de 06-reglages et 06b-groupes).
   Pour chaque niveau de la descente : le budget de menace, les groupes, les artefacts et la répartition (comme avant), puis trois titres :
   – Briques : les étapes de génération du niveau, jouées après la recette (00-base, briquesJoue) ;
   – Mécaniques : les règles propres au niveau pendant la partie (mecaActive) ;
   – Histoire : les contenus narratifs du niveau (journal de la foreuse, registre…).
   Chaque élément se coche et a ses chiffres (reglages de sa déclaration). Les valeurs du jeu sont dans la ligne du niveau
   (NIVEAUX, d-niveaux.js) ; ce que le joueur règle ici est rangé dans ET.NIV_REGL[n][id] (ce qui diffère du code, rien d'autre),
   enregistré dans le navigateur (np-niveaux) et dans la base de l'artefact (champ « niveaux »). Une valeur que le code change
   ensuite l'emporte sur un vieux réglage (reglFusion, 00r).
   Les modules restent affectés à un niveau depuis Lab → Modules ; LIFE n'en donne que le nombre. FABLAB garanti et rapport de
   mission sont des règles de tous les niveaux : rappelées en bas, sans case. */

/* ---------- Réglages du joueur ---------- */
const sansId=e=>{const o=Object.assign({},e);delete o.id;return o;};
// tout ce que le code donne, niveau par niveau : {n:{id:{on, …valeurs}}}
function labCodeTout(){const o={};for(const n of mBase.NIVS){o[n]={};for(const [l] of mBase.LAB_LISTES)for(const e of mBase.labCode(n,l))o[n][e.id]=sansId(e);}
  return o;}
const labDef=id=>mBase.BRIQUES.get(id)||mBase.MECANIQUES.get(id);
// ne garde que des valeurs connues, dans leurs bornes, et différentes du code
function labNettoie(R){const C=labCodeTout(),o={};if(!R||typeof R!=='object')return o;
  for(const n of mBase.NIVS){const r=R[n];if(!r||typeof r!=='object')continue;
    for(const id in r){const d=labDef(id),c=C[n][id],x=r[id];if(!d||!c||!x||typeof x!=='object')continue;const y={};
      if(typeof x.on==='boolean'&&x.on!==c.on)y.on=x.on;
      for(const k in d.reglages||{}){const b=d.reglages[k];if(typeof x[k]!=='number'||!isFinite(x[k]))continue;
        const v=Math.max(b.min,Math.min(b.max,x[k]));if(v!==c[k])y[k]=v;}
      if(Object.keys(y).length)(o[n]=o[n]||{})[id]=y;}}
  return o;}
function labEtat(){return {val:mReglagesJoueur.reglCopie(ET.NIV_REGL),code:labCodeTout()};}
// un enregistrement {val, code} : ce que le joueur a changé et que le code n'a pas changé depuis
function labRecoit(d){if(!d||typeof d!=='object'||!d.val)return;
  ET.NIV_REGL=labNettoie(d.code?mReglagesJoueur.reglFusion(d.val,d.code,labCodeTout()):d.val);saveLab();}
function saveLab(){mReglagesJoueur.reglEcrit('niveaux','np-niveaux',labEtat());mBase.touchLocal();}
{const d=mReglagesJoueur.reglLocal('niveaux','np-niveaux');if(d&&d.val)ET.NIV_REGL=labNettoie(mReglagesJoueur.reglFusion(d.val,d.code,labCodeTout()));}
// pose une valeur (ou la case « on ») du joueur, puis ne garde que ce qui diffère du code
function labPose(n,id,k,v){const R=mReglagesJoueur.reglCopie(ET.NIV_REGL);((R[n]=R[n]||{})[id]=R[n][id]||{})[k]=v;ET.NIV_REGL=labNettoie(R);saveLab();}
function labRetablit(n,id){const R=mReglagesJoueur.reglCopie(ET.NIV_REGL);if(R[n])delete R[n][id];ET.NIV_REGL=labNettoie(R);saveLab();}

/* ---------- Fenêtre ---------- */
ET.LIFE_NIV=1;
const esc=s=>mGroupes.grEsc(s);
const LAB_SOUS={briques:'génération, après la recette',mecaniques:'règles du niveau en partie',histoire:'contenus narratifs'};
// où en est l'élément sur la carte en cours (si elle est de ce niveau)
function labEtatCarte(N,liste,e){if(!ET.G||mBase.nivBorne(ET.G.niv)!==N||!e.on)return '';
  if(liste==='briques'){const r=(ET.G.briques||[]).find(b=>b.id===e.id);
    return !r?'non jouée sur la carte en cours':!r.ok?'ratée sur la carte en cours':r.essais>1?`posée au ${r.essais}e essai`:'posée sur la carte en cours';}
  return mBase.mecaActive(e.id)?'active sur la carte en cours':'sans effet sur cette carte';}
function labSection(N,liste,titre){const L=mBase.labListe(N,liste),J=(ET.NIV_REGL[N])||{},n=L.filter(e=>e.on).length;
  if(!L.length)return '';
  return `<div class="sub">${titre} du niveau ${N} <span>${LAB_SOUS[liste]} · ${n} sur ${L.length}</span></div><div class="lbliste">`
    +L.map(e=>{const d=labDef(e.id),et=labEtatCarte(N,liste,e),k0=`lb-${N}-${e.id}`;
      return `<div class="lbel${e.on?'':' inactif'}"><div class="lbtete"><label class="gon"><input type="checkbox" data-lb="${e.id}"${e.on?' checked':''}> ${esc(d.nom)}</label>`
        +(J[e.id]?`<button class="lbret" data-lbr="${e.id}" title="Revenir aux valeurs du jeu pour cet élément">Valeurs du jeu</button>`:'')+`</div>`
        +(et?`<div class="mnote">${et}</div>`:'')
        +(e.on?Object.entries(d.reglages||{}).map(([k,b])=>`<div class="g2"><label for="${k0}-${k}">${esc(b.nom)}</label><input type="number" id="${k0}-${k}" data-lbid="${e.id}" data-lbk="${k}" min="${b.min}" max="${b.max}" step="${b.pas||1}" value="${e[k]}"></div>`).join(''):'')
        +`</div>`;}).join('')+`</div>`;}
// le nombre de modules dessinés que la recette du niveau peut poser (Lab → Modules)
const labModules=N=>(ET.MODULES||[]).filter(o=>o.niv&&o.niv[N]).length;
function labBase(){const T=mHistoire.RAPPORT_TEXTES||{},nv=Object.keys(T).filter(n=>{try{const t=T[n]();return t&&(t.rapport||[]).length;}catch(e){return false;}});
  return `<div class="sub">Tous les niveaux <span>règles de base, sans case</span></div>`
    +`<div class="sum">Un FABLAB au moins sur chaque carte (si l’artefact est actif). Rapport de mission à chaque descente, texte propre au niveau `
    +`(${nv.length?'écrit pour le niveau '+nv.join(', '):'aucun écrit'} ; un niveau sans texte n’envoie pas de rapport).</div>`;}
function buildLife(){const LS=document.querySelector('#life .lfscroll'),haut=LS?LS.scrollTop:0,N=ET.LIFE_NIV,L=mGroupes.nivDe(N),
  puce=(a,v,l,t)=>`<span class="gpat${t?' inactif':''}">${esc(l)}<button class="gx" data-a="${a}" data-v="${esc(v)}" aria-label="Retirer ${esc(l)} du niveau ${N}" title="Retirer">×</button></span>`;
  const grHors=ET.GROUPES.liste.filter(g=>!L.gr.includes(g.n)),arts=mArtefacts.ART_LISTE.filter(([k])=>(ET.ARTEFACTS[k].niv||mArtefacts.ART_NIVS).includes(N)),
    artHors=mArtefacts.ART_LISTE.filter(([k])=>!(ET.ARTEFACTS[k].niv||mArtefacts.ART_NIVS).includes(N)),nMod=labModules(N);
  mBase.$('life').innerHTML=`<div class="lfniv" role="group" aria-label="Niveau de profondeur"><span>Niveau</span>${mGroupes.GR_NIVS.map(n=>`<button data-niv="${n}" aria-pressed="${n===N}"${n===N?' class="on"':''}>${n}</button>`).join('')}</div>`
    +`<div class="g2"><label for="lfBudget">Budget de menace du niveau ${N}</label><input type="number" id="lfBudget" min="0" max="2000" step="5" value="${L.budget}"></div>`
    // ce que la carte en cours a reçu (28 novembre 2026 au soir), juste sous le budget : toujours visible
    +`<div class="sum lfcarte">${lifeCarte(N)}</div>`
    +`<div class="lfscroll"><div class="sub">Groupes possibles au niveau ${N} <span>${L.gr.length} sur ${ET.GROUPES.liste.length}</span></div>`
    +`<div class="gpats">${L.gr.map(x=>{const g=ET.GROUPES.liste.find(g=>g.n===x);return puce('delgn',x,x+mGroupes.grRole(g)+(g&&!g.on?' (inactif)':''),g&&!g.on);}).join('')||'<span class="mnote">Aucun : ce niveau sera vide.</span>'}
      ${grHors.length?`<select data-f="addgn" aria-label="Ajouter un groupe au niveau ${N}"><option value="">+ Ajouter…</option>${grHors.map(g=>`<option value="${esc(g.n)}">${esc(g.n)} (valeur ${g.cout})</option>`).join('')}</select>`:''}</div>`
    +`<div class="sub">Artefacts et machines possibles au niveau ${N} <span>${arts.length} sur ${mArtefacts.ART_LISTE.length}</span></div>`
    +`<div class="gpats">${arts.map(([k,l])=>puce('delan',k,l+(ET.ARTEFACTS[k].on?'':' (inactif)'),!ET.ARTEFACTS[k].on)).join('')||'<span class="mnote">Aucun.</span>'}
      ${artHors.length?`<select data-f="addan" aria-label="Ajouter un artefact au niveau ${N}"><option value="">+ Ajouter…</option>${artHors.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select>`:''}</div>`
    +`<div class="sub">Répartition des ennemis au niveau ${N} <span>% du budget</span></div>`+mDGroupes.LIEUX.map(([k,l])=>`<div class="g2"><label for="lfD-${k}">${l}</label><input type="number" id="lfD-${k}" data-d="${k}" min="0" max="100" step="5" value="${L.part[k]}"></div>`).join('')
    +(()=>{const s=mDGroupes.LIEUX.reduce((a,[k])=>a+L.part[k],0);return s===100?'':`<div class="mnote">Total ${s} % : ${s?'les trois parts sont ramenées à 100 ('+mDGroupes.LIEUX.map(([k,l])=>l.toLowerCase()+' '+Math.round(L.part[k]*100/s)).join(', ')+').':'aucun ennemi à ce niveau.'}</div>`;})()
    +`<div class="sum">Le budget vaut pour une carte de taille 4 (96 × 64) ; une carte plus petite ou plus grande en reçoit la part de sa surface.</div>`
    // chantier Lab (29 novembre 2026) : briques, mécaniques, histoire, chacune avec ses chiffres ; puis le rappel des modules
    +mBase.LAB_LISTES.map(([l,t])=>labSection(N,l,t)).join('')
    +`<div class="sum">Une brique change la génération : elle prend effet à la prochaine carte (REGEN).</div>`
    +`<div class="sub">Modules <span>Lab → Modules</span></div><div class="sum">${nMod?`${nMod} module${nMod>1?'s':''} affecté${nMod>1?'s':''} à ce niveau, ${(ET.MODULES_NB||{})[N]|0} posé${((ET.MODULES_NB||{})[N]|0)>1?'s':''} par carte dans les bâtiments`:'Aucun module affecté à ce niveau'} ; ils se choisissent dans Lab → Modules.</div>`
    +labBase()+`</div>`;
  {const s=document.querySelector('#life .lfscroll');if(s)s.scrollTop=haut;}}
/* La ligne « Carte en cours » de LIFE pour le niveau N : budget de la carte (et sa taille), dépensé, groupes et créatures posés,
   puis le dépensé sur la part de chaque lieu. Rien si la carte en cours n'est pas de ce niveau. */
function lifeCarte(N){const M=ET.G&&ET.G.menace;if(!M||!M.lieux||(M.niv||ET.G.niv||1)!==N)return 'Aucune carte de ce niveau en cours.';
  const surf=M.surf||ET.W*ET.H/(96*64),t=mDNiveaux.SIZES.findIndex(s=>s&&Math.abs(s[0]*s[1]/(96*64)-surf)<1e-9),
    pct=Math.round(surf*100),pl=(n,u,v)=>n+' '+(n>1?v:u);
  return `Carte en cours : budget ${M.total} (${t>0?'taille '+t+' : ':''}${pct===100?'surface de référence':pct+' % de la surface de référence'})`
    +` · dépensé ${M.total-M.reste} · ${pl(M.groupes??Object.values(M.pose||{}).reduce((a,b)=>a+b,0),'groupe','groupes')}`
    +(M.creatures!=null?`, ${pl(M.creatures,'créature','créatures')}`:'')
    +`<br>Par lieu (dépensé / part) : ${mDGroupes.LIEUX.map(([k,l])=>`${l} ${M.lieux[k]?M.lieux[k].dep+' / '+M.lieux[k].b:'0 / 0'}`).join(' · ')}`;}
mBase.$('life').addEventListener('change',e=>{const t=e.target,L=mGroupes.nivDe(ET.LIFE_NIV);
  if(t.dataset.lb){labPose(ET.LIFE_NIV,t.dataset.lb,'on',t.checked);buildLife();return;}
  if(t.dataset.lbid){const v=+t.value;if(isFinite(v))labPose(ET.LIFE_NIV,t.dataset.lbid,t.dataset.lbk,v);buildLife();return;}
  if(t.dataset.d){L.part[t.dataset.d]=Math.max(0,Math.min(100,Math.round(+t.value||0)));mGroupes.saveGroupes();buildLife();return;}
  if(t.id==='lfBudget'){L.budget=Math.max(0,Math.min(2000,Math.round(+t.value||0)));mGroupes.saveGroupes();buildLife();return;}
  if(t.dataset.f==='addgn'&&t.value){if(!L.gr.includes(t.value))L.gr.push(t.value);mGroupes.saveGroupes();buildLife();return;}
  if(t.dataset.f==='addan'&&t.value){const a=ET.ARTEFACTS[t.value];if(a){a.niv=mArtefacts.ART_NIVS.filter(n=>n===ET.LIFE_NIV||(a.niv||mArtefacts.ART_NIVS).includes(n));
    mArtefacts.saveArtefacts();buildLife();}}});
mBase.$('life').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.niv){ET.LIFE_NIV=+b.dataset.niv;buildLife();const n=mBase.$('life').querySelector('button.on');if(n)n.focus();return;}
  if(b.dataset.lbr){labRetablit(ET.LIFE_NIV,b.dataset.lbr);buildLife();return;}
  if(b.dataset.a==='delgn'){const L=mGroupes.nivDe(ET.LIFE_NIV);L.gr=L.gr.filter(x=>x!==b.dataset.v);mGroupes.saveGroupes();buildLife();}
  else if(b.dataset.a==='delan'){const a=ET.ARTEFACTS[b.dataset.v];if(a){a.niv=(a.niv||mArtefacts.ART_NIVS).filter(n=>n!==ET.LIFE_NIV);
    mArtefacts.saveArtefacts();buildLife();}}});
// ouverture et fermeture (la faune est sortie du menu Monde le 18 novembre 2026)
function lifeOpen(){if(ET.TRAV)mSouris.stopTravel();if(ET.REST)mSouris.stopRest();if(ET.EXPL)mSouris.stopExplore();ET.LIFE_NIV=mBase.nivBorne(ET.G&&ET.G.niv);buildLife();
  mBase.$('faune').hidden=false;mBase.$('faune').querySelector('.mcard').focus();}
function lifeClose(){mBase.$('faune').hidden=true;mBase.$('lifeBtn').focus();ACC.render();}
mBase.$('lifeBtn').onclick=lifeOpen;mBase.$('lfClose').onclick=lifeClose;
mBase.$('faune').addEventListener('pointerdown',ev=>{if(ev.target===mBase.$('faune'))lifeClose();});
return {buildLife,lifeCarte,lifeOpen,lifeClose,labEtat,labRecoit,saveLab,labNettoie,labCodeTout};
});
