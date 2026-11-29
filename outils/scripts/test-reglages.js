/* Essai automatique des données à part et des réglages versionnés (refonte, chantier 3, 29 novembre 2026).
   python3 outils/jeu.py /tmp/x outils/scripts/test-reglages.js   */
(()=>{
  const out=[],v=(nom,ok,det)=>out.push((ok?'ok    ':'ÉCHEC ')+nom+(det!=null?' — '+det:'')),cp=o=>JSON.parse(JSON.stringify(o));
  const LS={};for(const k of ['np-regl-v','np-best','np-best-le','np-mig','np-items','np-mig-pow','np-mondes','np-mondes-v','np-groupes','np-maj'])LS[k]=localStorage.getItem(k);
  const crab=()=>BEST_LIST().find(e=>e.key==='crabos').o,PV=BEST_DEF.crabos.pv;

  // 1. les tables de données sont offertes par les fichiers de données, plus par le moteur
  const D={dNiveaux:['REGLES','NIVEAUX','SIZES'],dEspeces:['SPECIES','BEASTS'],dRecettes:['RECETTES','AMBIANCES','AMB_MONDE'],
    dGroupes:['GROUPES_DEPART','BUDGET_DEF','PATS'],dObjets:['ITEMS','ITEM_VAL_DEF','FAB_PRIX','HACKS','CONSO','TIR_ARMES']};
  {const manque=[];for(const m in D)for(const n of D[m])if(NP.m[m][n]===undefined)manque.push(m+'.'+n);
    v('données : chaque table est offerte par son fichier de données',manque.length===0,manque.join(', '));
    v('données : le moteur ne les offre plus',NP.m.tuiles.BEASTS===undefined&&NP.m.inventaire.ITEMS===undefined&&NP.m.base.REGLES===undefined&&NP.m.reglages.RECETTES===undefined);
    v('données : tous les objets sont dans la table, dans l’ordre d’avant',Object.keys(ITEMS).slice(0,2).join()==='foreuse,usine'&&!!ITEMS.vrille&&!!ITEMS.canon&&!!ITEMS.fuel&&!!ITEMS.sonar3,Object.keys(ITEMS).length+' objets');
    v('données : l’usage du fumigène reste dans le moteur',/fumPose/.test(String(ITEMS.fumigene.use)));
    const a=GROUPES_DEF(),b=GROUPES_DEF();a.liste[0].cout=99;
    v('données : les groupes de départ ne sont pas retouchés par le moteur',b.liste[0].cout===GROUPES_DEPART.liste[0].cout&&GROUPES_DEPART.liste[0].cout!==99);}

  // 2. la règle, valeur par valeur
  {const f=reglFusion;
    v('fusion : valeur jamais touchée → rien à poser',JSON.stringify(f({a:{pv:22}},{a:{pv:22}},{a:{pv:40}}))==='{"a":{}}');
    v('fusion : valeur du joueur, code inchangé → la sienne',f({a:{pv:30}},{a:{pv:22}},{a:{pv:22}}).a.pv===30);
    v('fusion : valeur du joueur, code changé depuis → celle du code',f({a:{pv:30}},{a:{pv:22}},{a:{pv:40}}).a.pv===undefined);
    v('fusion : enregistrement sans les valeurs du code → celles du joueur',f({a:{pv:30}},undefined,{a:{pv:22}}).a.pv===30);}

  // 3. bestiaire : un enregistrement à la version courante
  {bestRecoit({val:{crabos:{pv:PV+8}},code:cp(BEST_DEF)});
    v('bestiaire : stat changée par le joueur reprise',crab().pv===PV+8,'PV '+crab().pv);
    const c=cp(BEST_DEF);c.crabos.pv=PV-1;bestRecoit({val:{crabos:{pv:PV+8}},code:c});
    v('bestiaire : le code a changé cette stat depuis → la valeur du code',crab().pv===PV,'PV '+crab().pv);
    bestRecoit({val:{crabos:{pv:PV+8}},code:cp(BEST_DEF)});bestRecoit({val:cp(BEST_DEF),code:cp(BEST_DEF)});
    v('bestiaire : un enregistrement remplace le précédent en entier',crab().pv===PV);}

  // 4. conversions depuis la version 0
  {const plein=cp(BEST_DEF);plein.crabos.pv=PV+5;
    v('version 0 : bestiaire d’avant le 28 novembre abandonné',reglMonte('best',cp(plein),0,{le:Date.parse('2026-11-27T00:00:00Z')})===null);
    const r=reglMonte('best',cp(plein),0,{le:Date.parse('2026-11-29T00:00:00Z')});
    v('version 0 : bestiaire récent gardé, tenu pour réglé par-dessus le code',!!r&&r.val.crabos.pv===PV+5&&r.code.crabos.pv===PV);
    const it=reglMonte('items',{val:{canon:{tport:0},berserk:{duree:10},repar:{soin:60}}},0,{le:0});
    v('version 0 : objets — canon à 8, surrégime à 30, réparobot du joueur gardé',it.val.val.canon.tport===8&&it.val.val.berserk.duree===30&&it.val.val.repar.soin===60);
    v('version 0 : presets d’avant le 21 novembre effacés (base de l’artefact)',reglMonte('mondes',{x:{gen:{}}},0,{le:Date.parse('2026-11-20T00:00:00Z')})===null&&
      !!reglMonte('mondes',{x:{gen:{}}},0,{le:Date.parse('2026-11-25T00:00:00Z')}).x);
    v('une donnée à la version courante ne passe par aucune conversion',reglMonte('best','telle quelle',REGL_VERSION,{})==='telle quelle');}

  // 5. navigateur : un vieux bestiaire est converti une fois, réécrit, et ses marqueurs disparaissent
  {const plein=cp(BEST_DEF);plein.crabos.pv=PV+3;
    localStorage.removeItem('np-regl-v');localStorage.setItem('np-best',JSON.stringify(plein));
    localStorage.setItem('np-best-le',String(Date.parse('2026-11-29T00:00:00Z')));localStorage.setItem('np-mig','horloge1');
    const r=reglLocal('best','np-best'),ecrit=JSON.parse(localStorage.getItem('np-best')),vers=JSON.parse(localStorage.getItem('np-regl-v'));
    v('navigateur : bestiaire sans numéro converti et réécrit à la version courante',!!r&&r.val.crabos.pv===PV+3&&!!ecrit.code&&vers.best===REGL_VERSION);
    v('navigateur : anciens marqueurs retirés',localStorage.getItem('np-best-le')===null&&localStorage.getItem('np-mig')===null);
    ecrit.val.crabos.pv=PV+4;localStorage.setItem('np-best',JSON.stringify(ecrit));localStorage.setItem('np-best-le','0');
    v('navigateur : relu ensuite sans conversion',reglLocal('best','np-best').val.crabos.pv===PV+4);
    localStorage.removeItem('np-regl-v');localStorage.setItem('np-best',JSON.stringify(plein));localStorage.setItem('np-best-le','1');
    v('navigateur : vieux bestiaire déjà recopié dans le code abandonné',reglLocal('best','np-best')===null&&localStorage.getItem('np-best')===null);}

  // 6. objets : même règle
  {const P=ITEMS_DEF.prix.repar,e=cp(ITEMS_DEF);e.prix.repar=P+7;
    itemsRecoit({val:cp(e),code:cp(ITEMS_DEF)});
    v('objets : prix changé par le joueur repris',FAB_PRIX.repar===P+7,'prix '+FAB_PRIX.repar);
    const c=cp(ITEMS_DEF);c.prix.repar=P+1;itemsRecoit({val:cp(e),code:c});
    v('objets : le code a changé ce prix depuis → la valeur du code',FAB_PRIX.repar===P,'prix '+FAB_PRIX.repar);
    itemsRecoit({val:cp(ITEMS_DEF),code:cp(ITEMS_DEF)});}

  // 7. base de l'artefact : document à la version courante, puis document sans numéro
  {const b=cp(BEST_DEF);b.crabos.pv=PV+6;
    APPLYING=true;try{applySaved({v:REGL_VERSION,enregistreLe:new Date().toISOString(),bestiaire:b,bestiaireCode:cp(BEST_DEF)});}finally{APPLYING=false;}
    v('base : document à la version courante, stat du joueur reprise',crab().pv===PV+6,'PV '+crab().pv);
    const ecrit=JSON.parse(localStorage.getItem('np-best'));
    v('base : réécrit dans le navigateur avec les valeurs du code',!!ecrit&&ecrit.val.crabos.pv===PV+6&&ecrit.code.crabos.pv===PV);
    APPLYING=true;try{applySaved({enregistreLe:'2026-11-20T00:00:00Z',bestiaire:b});}finally{APPLYING=false;}
    v('base : vieux document sans numéro, bestiaire non repris (le précédent reste)',crab().pv===PV+6);
    bestRecoit({val:cp(BEST_DEF),code:cp(BEST_DEF)});}

  // remise en état
  for(const k in LS){if(LS[k]==null)localStorage.removeItem(k);else localStorage.setItem(k,LS[k]);}
  v('remise en état : stats et prix du code',crab().pv===PV&&FAB_PRIX.repar===ITEMS_DEF.prix.repar);
  return out.join('\n');
})()
