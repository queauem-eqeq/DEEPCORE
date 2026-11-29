NP.module('hacks',function(NP,ET,ACC){
const mDObjets=NP.m.dObjets;
Object.assign(NP.m.hacks,{hackArt,hackRefus,hacksArrivee,hackTirage,hackDetruit,sursisSauve,heritageMort,heritageRecoit,encodageHack,hackCarteHTML,hackCartes,hackPrend,hackFin,hackEcraser,hackLab,hackVise,hacksLabHTML});
const mInventaire=NP.m.inventaire,mBase=NP.m.base,mGeneration=NP.m.generation,mVisionDeplacementForage=NP.m.visionDeplacementForage,mRendu=NP.m.rendu,mSons=NP.m.sons,mTerminaux=NP.m.terminaux,mSouris=NP.m.souris;
/* ---------- Hacks (28 novembre 2026) ----------
   Voir docs/terminaux-journal.md (« Hacks : les trois familles ») et docs/conception-joueur.md (« Hacks »).
   Un hack est un programme, GRATUIT, écrit dans la foreuse par un terminal (ENCODAGE → HACK : un choix parmi 3).
   C'est un objet : clé `hk_<sorte>_<rang>` (Base, Tir) ou `hk_<sorte>` (Noyau, sans rang), dans G.inv comme le reste ;
   équipé, il occupe un des emplacements de hack (à part des 5 emplacements d'objets) ; retiré, il prend une place dans
   l'inventaire ; on peut le jeter. Jamais dans le butin ni au FABLAB.
   Ses effets passent par les modificateurs de l'équipement (mod, ajoutés à G.st par invApply, 14-inventaire) :
     crit, pre, def, capteur        stats existantes ;
     degPct                         dégâts du coup en % (degFact, 08-faune) ;
     regen                          recharge d'énergie en % (regen, 08-faune) ;
     bruitDig                       bruit du forage en % (stealthRange, 09) ;
     detect                         chance d'être remarqué en % (noticeCh, 08-faune) ;
     recyc                          énergie rendue par ennemi détruit (butinMort → hackDetruit) ;
     traque                         rayon où les ennemis en chasse se voient à travers les murs (10-rendu) ;
     symb, sursis, herit            Noyau (voir plus bas) ;
     tirDeg, tirCout, tirBruit, tirCrit, tirPre   Tir : agissent sur l'arme de tir équipée (14m-tir.js, 28 novembre 2026).
   Rang = niveau où le hack est obtenu (1 à 10), valeur tirée de l'échelle HACK_E.
   Emplacements : 2, puis +1 aux niveaux 3, 6 et 9 (le plus profond atteint, G.st.nivMax). Un seul exemplaire équipé de
   chaque sorte, un seul hack Noyau équipé. */
const TIR_DISPO=true;                        // arme de tir en jeu depuis le 28 novembre 2026 (bloc D) : les hacks Tir sont proposés
      // échelle par rang (CRIT : +1 % au rang 1, +5 % au 4, +10 % au 7, +15 % au 10)
                  // un emplacement de plus en arrivant à ces niveaux
Object.assign(mDObjets.MODS,{degPct:['Dégâts',1,' %'],regen:['Recharge',1,' %'],bruitDig:['Bruit du forage',-1,' %'],detect:['Détection',-1,' %'],
  recyc:['Énergie par destruction',1,''],traque:['Traque',1,' cases'],tirDeg:['Dégâts du tir',1,' %'],tirCout:['Coût du tir',-1,' %'],
  tirBruit:['Bruit du tir',-1,' %'],tirCrit:['CRIT du tir',1,' %'],tirPre:['PRE du tir',1,''],symb:['Symbiose',1,''],sursis:['Sursis',1,''],
  herit:['Héritage',1,'']});
mDObjets.SLOTS.hack={nom:'Hack',g:'¤',get n(){return hackPlaces();}};
// illustration : une puce, du code de la sorte au milieu, de la couleur de sa famille
function hackArt(h){const H=mDObjets.HACKS[h],c=mDObjets.HACK_FAM[H.f].c,F=s=>s.replace(/F/g,c);
  return {art:['    ╷ ╷ ╷ ╷    ','  ┌─┴─┴─┴─┴─┐  ','──┤▒▒ '+H.g+' ▒▒├──','  └─┬─┬─┬─┬─┘  ','    ╵ ╵ ╵ ╵    '],
    col:['....d.d.d.d....',F('..FFFFFFFFFFF..'),F('ddFFF.www.FFFdd'),F('..FFFFFFFFFFF..'),'....d.d.d.d....']};}
const hackCle=(h,r)=>mDObjets.HACKS[h].f==='noyau'?'hk_'+h:'hk_'+h+'_'+r;
// les objets : 10 rangs par hack Base ou Tir, un seul pour un hack Noyau
for(const h in mDObjets.HACKS){const H=mDObjets.HACKS[h],A=hackArt(h);
  for(let r=1;r<=(H.f==='noyau'?1:mDObjets.HACK_E.length);r++){const E=mDObjets.HACK_E[r-1];
    mDObjets.ITEMS[hackCle(h,r)]={n:H.n+(H.f==='noyau'?'':' · R'+r),slot:'hack',hack:1,hk:h,fam:H.f,rang:H.f==='noyau'?0:r,mod:H.mod(E,r),
      eff:H.eff(E,r),d:H.d,art:A.art,col:A.col};}}
const estHack=k=>!!(mDObjets.ITEMS[k]&&mDObjets.ITEMS[k].hack);

/* ----- Emplacements ----- */
const hackNivMax=()=>Math.max((ET.G&&ET.G.niv)||1,(ET.G&&ET.G.st&&ET.G.st.nivMax)||1);
const hackPlaces=n=>{n=n||hackNivMax();return 2+mDObjets.HACK_PALIERS.filter(p=>n>=p).length;};
const hacksPortes=()=>(ET.G.inv||[]).filter(o=>o.eq&&estHack(o.k));
// pourquoi ce hack ne peut pas être équipé maintenant (null : il peut)
function hackRefus(o){const d=mDObjets.ITEMS[o.k],P=hacksPortes().filter(p=>p!==o);
  if(P.some(p=>mDObjets.ITEMS[p.k].hk===d.hk))return `${mDObjets.HACKS[d.hk].n} est déjà actif : un seul exemplaire de chaque hack.`;
  if(d.fam==='noyau'){const n=P.find(p=>mDObjets.ITEMS[p.k].fam==='noyau');if(n)return `Un seul hack Noyau à la fois : ${mDObjets.ITEMS[n.k].n} est actif.`;}
  if(P.length>=hackPlaces())return `Les ${hackPlaces()} emplacements de hack sont pris : retirez-en un d’abord.`;
  return null;}
// arrivée à un niveau : le plus profond atteint est gardé avec la foreuse ; aux niveaux 3, 6 et 9, une ligne au journal
function hacksArrivee(){if(!ET.G||!ET.G.st)return;const a=ET.G.st.nivMax||1,n=ET.G.niv||1;if(n<=a)return;ET.G.st.nivMax=n;
  if(mDObjets.HACK_PALIERS.some(p=>p>a&&p<=n))mGeneration.sayMore(`PROFONDEUR ${n} : BUS D’ENCODAGE ÉLARGI. EMPLACEMENTS DE HACK : ${hackPlaces()}.`,'good');}

/* ----- Tirage ----- */
const hackChances=n=>(mDObjets.HACK_CHANCES.find(([m])=>n<=m)||mDObjets.HACK_CHANCES[mDObjets.HACK_CHANCES.length-1])[1];
// n propositions distinctes au niveau niv ; un hack Noyau déjà porté (équipé ou dans le sac) n'est pas reproposé
function hackTirage(niv,n){niv=Math.max(1,Math.min(mDObjets.HACK_E.length,niv|0||1));const C=hackChances(niv),pris=[],
  deja=new Set((ET.G&&ET.G.inv||[]).filter(o=>estHack(o.k)&&mDObjets.ITEMS[o.k].fam==='noyau').map(o=>mDObjets.ITEMS[o.k].hk));
  const sortes=f=>Object.keys(mDObjets.HACKS).filter(h=>mDObjets.HACKS[h].f===f&&!pris.includes(h)&&!deja.has(h));
  for(let k=0;k<n;k++){const p={base:C.base+(TIR_DISPO?0:C.tir),tir:TIR_DISPO?C.tir:0,noyau:C.noyau},t=p.base+p.tir+p.noyau;
    let r=Math.random()*t,f='base';for(const g of ['base','tir','noyau']){if((r-=p[g])<0){f=g;break;}}
    let l=sortes(f);if(!l.length)l=sortes('base');if(!l.length)break;pris.push(l[Math.floor(Math.random()*l.length)]);}
  return pris.map(h=>hackCle(h,niv));}

/* ----- Effets ----- */
const noticeCh=()=>mVisionDeplacementForage.NOTICE*Math.max(0,1+((ET.G&&ET.G.st&&ET.G.st.detect)||0)/100);
// forage silencieux (accessoire, 28 novembre 2026) : le bruit du forage est divisé par SIL_DIV, après SOURDINE et son plancher
const SIL_DIV=2;
const digMult=()=>Math.max(1,mVisionDeplacementForage.DIG_MULT*(1+((ET.G&&ET.G.st&&ET.G.st.bruitDig)||0)/100))/((ET.G&&ET.G.st&&ET.G.st.silDig>0)?SIL_DIV:1);
// RECYCLAGE : un ennemi détruit, par n'importe quel moyen, rend de l'énergie (une fois par ennemi)
function hackDetruit(b){if(!b||b.recy||!ET.G||!ET.G.st||!(ET.G.st.recyc>0))return;b.recy=1;const a=ET.G.st.energie;
  ET.G.st.energie=Math.min(ET.G.st.energieMax,ET.G.st.energie+ET.G.st.recyc);const g=Math.round(ET.G.st.energie-a);
  if(g>0&&typeof ACC.addFx==='function')ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py-1,txt:'+'+g,col:ET.PAL['1'],dur:700});}
// TRAQUE : un ennemi en chasse, assez près, se montre par un point (même rendu que l'antenne)
const traqueVoit=b=>!!(ET.G.st&&ET.G.st.traque>0&&b.hunt>0&&Math.max(Math.abs(b.x-ET.G.px),Math.abs(b.y-ET.G.py))<=ET.G.st.traque);
// SURSIS : appelé là où la mort est décidée (mortForeuse, 08-faune ; la descente, 14b). true : la foreuse est sauvée.
function sursisSauve(){if(!ET.G||!ET.G.inv||!ET.G.st||ET.G.st.vie>0)return false;const o=ET.G.inv.find(o=>o.eq&&estHack(o.k)&&mDObjets.ITEMS[o.k].mod.sursis);if(!o)return false;
  mInventaire.invApply(o,-1);ET.G.inv.splice(ET.G.inv.indexOf(o),1);ET.G.st.vie=1;
  mGeneration.sayMore('SURSIS : INTÉGRITÉ 0 %. COPIE DE SECOURS CHARGÉE. VIE : 1. HACK SURSIS EFFACÉ.','good');
  if(typeof ACC.addFx==='function'){ACC.addFx({kind:'onde',x:ET.G.px,y:ET.G.py,r:3.5,dur:700});ACC.addFx({kind:'num',x:ET.G.px,y:ET.G.py,txt:'SURSIS',col:ET.PAL['1'],dur:1200});}
  if(typeof mSons.SFX!=='undefined'&&mSons.SFX.liaison)mSons.SFX.liaison();ET.INV_H=null;return true;}
// HÉRITAGE : à la destruction, ce hack et le meilleur autre hack équipé sont gardés pour l'unité suivante (clé np-heritage)
function heritageMort(){try{const P=hacksPortes();if(!P.some(o=>mDObjets.ITEMS[o.k].mod.herit))return;
  const h=P.find(o=>mDObjets.ITEMS[o.k].mod.herit),autre=P.filter(o=>o!==h).sort((a,b)=>mDObjets.ITEMS[b.k].rang-mDObjets.ITEMS[a.k].rang)[0];
  const l=[h.k].concat(autre?[autre.k]:[]);localStorage.setItem('np-heritage',JSON.stringify(l));
  mGeneration.say(`HÉRITAGE : ${l.map(k=>mDObjets.ITEMS[k].n).join(' + ')} TRANSMIS À L’UNITÉ SUIVANTE.`,'good');}catch(e){}}
// nouvelle partie : les hacks hérités arrivent équipés (dans l'inventaire s'ils ne peuvent pas l'être), puis la clé est vidée
function heritageRecoit(){let l=null;try{l=JSON.parse(localStorage.getItem('np-heritage')||'null');localStorage.removeItem('np-heritage');}catch(e){}
  if(!Array.isArray(l)||!ET.G||!ET.G.inv)return;const recus=[];
  for(const k of l){if(!estHack(k))continue;const o={k,eq:0};ET.G.inv.push(o);if(!hackRefus(o)){o.eq=1;mInventaire.invApply(o,1);}recus.push(mDObjets.ITEMS[k].n);}
  if(recus.length)mGeneration.sayMore(`HÉRITAGE REÇU DE L’UNITÉ PRÉCÉDENTE : ${recus.join(' + ')}.`,'good');ET.INV_H=null;}

/* ----- Au terminal : ENCODAGE → HACK, un choix parmi 3 (appelé par termEncode, 07i) ----- */
// les trois propositions sont gardées dans la machine (m.hkChoix) : renoncer puis revenir montre les mêmes
function encodageHack(m,el){if(!m.hkChoix||!m.hkChoix.every(estHack))m.hkChoix=hackTirage(ET.G.niv||1,3);
  hackCartes(m,el);if(ET.TERM)ET.TERM.vise='.hkc';mSons.SFX.analyse();return true;}
function hackCarteHTML(k){const d=mDObjets.ITEMS[k],F=mDObjets.HACK_FAM[d.fam];
  return `<button class="tl hkc" data-k="${k}" style="--hk:${F.v}"><pre class="iart hkart" aria-hidden="true">${mInventaire.artHTML(d)}</pre>`+
    `<b>${mDObjets.HACKS[d.hk].n}</b><i>${F.n}${d.rang?' · RANG '+d.rang:''}</i><span>${mTerminaux.termEsc(d.eff)}</span><small>${mTerminaux.termEsc(d.d)}</small></button>`;}
function hackCartes(m,el){const libres=hackPlaces()-hacksPortes().length;
  el.innerHTML=`<h3>ENCODAGE — HACK</h3><p>RANG ${ET.G.niv||1} · 3 PROGRAMMES COMPATIBLES · EMPLACEMENTS LIBRES : ${libres}/${hackPlaces()}</p>`+
    `<div class="hkcartes">${m.hkChoix.map(hackCarteHTML).join('')}</div><button class="tl hkr">RENONCER</button>`;
  el.scrollTop=0;
  for(const b of el.querySelectorAll('.hkc'))b.onclick=()=>hackPrend(m,b.dataset.k);
  el.querySelector('.hkr').onclick=()=>{mTerminaux.termSortie(mTerminaux.TERM_UI.encodage[0]+' — '+mTerminaux.TERM_UI.hack,['ÉCRITURE ANNULÉE.','LES 3 PROGRAMMES RESTENT EN MÉMOIRE.']);
    if(m.lab)return;mTerminaux.termMenu();mTerminaux.termSel(Math.max(0,mTerminaux.termBoutons().findIndex(x=>x.dataset.a==='hack')));};}
// le choix : équipé s'il le peut, sinon rangé dans l'inventaire ; tout plein : écraser un hack actif
function hackPrend(m,k){if(m.hack||!ET.G||ET.G.over)return;const d=mDObjets.ITEMS[k],o={k,eq:0},r=hackRefus(o);let ou;
  if(!r){ET.G.inv.push(o);o.eq=1;mInventaire.invApply(o,1);ou=`ACTIF · EMPLACEMENT ${hacksPortes().length}/${hackPlaces()}.`;}
  else if(mInventaire.sacPlaces()<mInventaire.SAC_MAX){ET.G.inv.push(o);ou='STOCKÉ DANS L’INVENTAIRE (NON ACTIF).';}
  else return hackEcraser(m,k);
  hackFin(m,k,ou);}
function hackFin(m,k,ou){const d=mDObjets.ITEMS[k];mSons.SFX.done();
  const L=[`PROGRAMME : ${mDObjets.HACKS[d.hk].n}${d.rang?' — RANG '+d.rang:''}`,`FAMILLE : ${mDObjets.HACK_FAM[d.fam].n}`,`EFFET : ${d.eff}`,'ÉCRITURE ...... TERMINÉE',ou];
  mGeneration.say(`HACK ${d.n} ÉCRIT : ${ou.replace(/\.$/,'')}.`,'good');ET.INV_H=null;ET.SAC_H='';
  if(m.lab){m.hack=1;mTerminaux.termSortie(mTerminaux.TERM_UI.encodage[0]+' — '+mTerminaux.TERM_UI.hack,L);mInventaire.invChanged();return;}
  mTerminaux.termEncodeFait(m,'hack',L);mInventaire.invChanged();}
function hackEcraser(m,k){const d=mDObjets.ITEMS[k],el=mBase.$('termOut'),
  P=hacksPortes().filter(p=>{const x=mDObjets.ITEMS[p.k];return d.fam!=='noyau'||x.fam==='noyau'||!hacksPortes().some(q=>mDObjets.ITEMS[q.k].fam==='noyau');})
    .filter(p=>{const s=hacksPortes().find(q=>mDObjets.ITEMS[q.k].hk===d.hk);return !s||s===p;});
  el.innerHTML=`<h3>ENCODAGE — HACK</h3><p>EMPLACEMENTS PLEINS · INVENTAIRE PLEIN (${mInventaire.SAC_MAX}/${mInventaire.SAC_MAX}).</p><p>ÉCRASER UN PROGRAMME ACTIF PAR ${mTerminaux.termEsc(d.n)} ?</p>`+
    P.map(p=>`<button class="tl hke" data-k="${p.k}">ÉCRASER ${mTerminaux.termEsc(mDObjets.ITEMS[p.k].n)}</button>`).join('')+'<button class="tl hkr">RENONCER</button>';
  for(const b of el.querySelectorAll('.hke'))b.onclick=()=>{const v=hacksPortes().find(p=>p.k===b.dataset.k);if(!v)return;
    mInventaire.invApply(v,-1);ET.G.inv.splice(ET.G.inv.indexOf(v),1);const o={k,eq:1};ET.G.inv.push(o);mInventaire.invApply(o,1);
    hackFin(m,k,`ACTIF · ${mDObjets.ITEMS[v.k].n} ÉCRASÉ.`);};
  el.querySelector('.hkr').onclick=()=>hackCartes(m,el);
  const b=mTerminaux.termBoutons(),n=b.findIndex(x=>x.classList.contains('hke'));if(n>=0)mTerminaux.termSel(n);}

/* ----- Lab : un choix parmi 3 au rang du niveau, sans terminal ; et la famille « Hacks » de Lab → Items ----- */
function hackLab(){if(!ET.G||ET.G.over)return;if(ET.TRAV)mSouris.stopTravel();if(ET.EXPL)mSouris.stopExplore();if(ET.REST)mSouris.stopRest();
  const m={i:-1,s:'terminal',lab:1,act:[],data:1,liaison:0,hack:0,bp:1};ET.TERM={m,sel:0,apres:[],cout:0};
  mBase.$('termTitre').textContent='LAB — HACKS';
  mBase.$('termMenu').innerHTML=`<section class="tsec"><h3>LAB</h3><small>TIRAGE D’ESSAI AU RANG ${ET.G.niv||1}</small><button class="tl hkn">NOUVEAU TIRAGE</button></section>`;
  mBase.$('termMenu').querySelector('.hkn').onclick=()=>{m.hack=0;m.hkChoix=null;encodageHack(m,mBase.$('termOut'));hackVise();};
  encodageHack(m,mBase.$('termOut'));mBase.$('terminal').hidden=false;mBase.$('terminal').querySelector('.mcard').focus();hackVise();}
function hackVise(){if(!ET.TERM)return;ET.TERM.vise=null;const n=mTerminaux.termBoutons().findIndex(x=>x.classList.contains('hkc'));mTerminaux.termSel(Math.max(0,n));}
const HACK_LAB_RANGS=[1,2,3,4,7,10];   // colonnes du tableau (les rangs intermédiaires suivent HACK_E)
function hacksLabHTML(){let h=`<h3>Hacks (lecture)</h3><p class="mnote">Programmes gratuits, choisis parmi 3 au terminal (ENCODAGE → HACK). Rang = niveau où ils sont obtenus. `+
  `Emplacements : 2, puis 3, 4, 5 aux niveaux ${mDObjets.HACK_PALIERS.join(', ')}. Un seul hack Noyau équipé. Tir : jamais proposés tant que l’arme de tir n’existe pas.</p>`;
  h+='<div class="hkwrap"><table class="hktab"><tr><th>Niveaux</th><th>Base</th><th>Tir</th><th>Noyau</th></tr>'+mDObjets.HACK_CHANCES.map(([m,c],n)=>
    `<tr><td>${n?mDObjets.HACK_CHANCES[n-1][0]+1:1} à ${m}</td><td>${c.base} %</td><td>${c.tir} %</td><td>${c.noyau} %</td></tr>`).join('')+'</table></div>';
  h+='<div class="hkwrap"><table class="hktab"><tr><th>Hack</th><th>Famille</th>'+HACK_LAB_RANGS.map(r=>`<th>R${r}</th>`).join('')+'</tr>';
  for(const k in mDObjets.HACKS){const H=mDObjets.HACKS[k],F=mDObjets.HACK_FAM[H.f];
    const v=r=>{const md=H.mod(mDObjets.HACK_E[r-1],r);return Object.entries(md).map(([a,b])=>mInventaire.signe(Math.round(b*10)/10).replace('.',',')+(mDObjets.MODS[a][2]===' %'?' %':'')).join(' / ');};
    h+=`<tr><td title="${mInventaire.esc(H.d)}"><b>${H.n}</b></td><td style="color:${F.v}">${F.n}</td>`+(H.f==='noyau'?`<td colspan="${HACK_LAB_RANGS.length}">${H.eff()}</td>`
      :HACK_LAB_RANGS.map(r=>`<td>${v(r)}</td>`).join(''))+'</tr>';}
  return h+'</table></div>';}
if(typeof document!=='undefined'&&mBase.$('hkBtn'))mBase.$('hkBtn').onclick=()=>{mBase.$('hkBtn').blur();hackLab();};
return {TIR_DISPO,hackArt,hackCle,estHack,hackNivMax,hackPlaces,hacksPortes,hackRefus,hacksArrivee,hackChances,hackTirage,noticeCh,SIL_DIV,digMult,hackDetruit,traqueVoit,sursisSauve,heritageMort,heritageRecoit,encodageHack,hackCarteHTML,hackCartes,hackPrend,hackFin,hackEcraser,hackLab,hackVise,HACK_LAB_RANGS,hacksLabHTML};
});
