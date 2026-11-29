/* Essai automatique de la table des niveaux (refonte du 29 novembre 2026) : un niveau est une ligne de données, avec ses briques de
   génération et ses mécaniques.   python3 outils/jeu.py /tmp/x outils/scripts/test-niveaux.js   */
(()=>{
  const out=[],v=(nom,ok,det)=>out.push((ok?'ok    ':'ÉCHEC ')+nom+(det!=null?' — '+det:'')),sauve=JSON.parse(JSON.stringify(GEN)),
    raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;
  v('un seul nom global : NP',typeof NP==='object'&&NP.ordre.length>=39,NP.ordre.length+' modules');
  v('offrir deux fois le même nom est refusé',(()=>{try{NP.module('essai-doublon',()=>({idx:1}));}catch(e){return /offert/.test(e.message);}return false;})());
  v('un nom fixe ne se réécrit pas',(()=>{try{NP.m.base.idx=1;}catch(e){}return typeof NP.m.base.idx==='function';})());
  v('table des niveaux : toutes les briques et mécaniques citées existent',niveauxControle().length===0,niveauxControle().join(' ; '));
  v('déclarer deux fois une brique est refusé',(()=>{try{brique('fosses-epaves',{pose(){}});}catch(e){return true;}return false;})());
  // niveau 1 : la surcouche de l'Astroport passe par ses briques
  GEN.taille=4;recRange();recPrend('atterrissage');SANS_VAISSEAU=false;newGame();
  {const B=G.briques||[];v('niveau 1 : briques jouées dans l’ordre de la ligne, toutes réussies',
      B.map(b=>b.id).join(',')==='fosses-epaves,butin-epaves'&&B.every(b=>b.ok),JSON.stringify(B));
    v('niveau 1 : fosses et épaves posées par la brique',G.fosses.length>0&&G.epaves.length>0,`${G.fosses.length} fosses, ${G.epaves.length} épaves`);
    const ids=l=>NIVEAUX[1][l].map(e=>e.id||e);
    v('niveau 1 : sa mécanique et son histoire sont actives',[...ids('mecaniques'),...ids('histoire')].every(k=>mecaActive(k)),
      [...ids('mecaniques'),...ids('histoire')].filter(k=>!mecaActive(k)).join(','));
    {const A=Object.keys(G.antExt||{}).map(Number);v('antenne d’un module d’extérieur : sur le sol naturel',A.every(i=>G.t[i]===ANTENNA),A.length+' antenne(s) d’extérieur');}
    v('FABLAB : règle de tous les niveaux, plus une brique',!BRIQUES.has('fablab-garanti')&&G.t.some(v=>v===FABRIC));}
  // LIFE (chantier Lab) : chiffres lus dans la ligne, réglage du joueur par-dessus, case décochée = élément coupé
  {const N=NIV_REGL;v('réglage : valeur de la ligne du niveau',mecaVal('ferrailleurs','ouvrage')===60&&mecaVal('registre-port','lignes')===6);
    NIV_REGL={1:{ferrailleurs:{ouvrage:75},'registre-port':{on:false}}};
    v('réglage du joueur : par-dessus la ligne',mecaVal('ferrailleurs','ouvrage')===75&&ouvrPart()===.75&&!mecaActive('registre-port'));
    NIV_REGL={1:{'butin-epaves':{on:false}}};v('brique décochée : plus jouée',briquesDe(1).map(b=>b.id).join(',')==='fosses-epaves');
    v('nettoyage : hors bornes ramené, égal au code oublié',JSON.stringify(labNettoie({1:{ferrailleurs:{ouvrage:500,alerte:3},inconnu:{on:true}}}))==='{"1":{"ferrailleurs":{"ouvrage":90}}}');
    {const e=labEtat();e.val={1:{ferrailleurs:{ouvrage:75}}};e.code[1].ferrailleurs.ouvrage=50;NIV_REGL={};labRecoit(e);
      v('code changé depuis le réglage : le code l’emporte',!NIV_REGL[1],JSON.stringify(NIV_REGL));}
    NIV_REGL=N;saveLab();
    LIFE_NIV=1;buildLife();const t=$('life').textContent;
    v('LIFE : titres Briques, Mécaniques, Histoire, Modules, Tous les niveaux',['Briques du niveau 1','Mécaniques du niveau 1','Histoire du niveau 1','Modules','Tous les niveaux'].every(x=>t.includes(x)));}
  // Lab → Modules (29 novembre 2026) : modules affectés à des niveaux ; ancienne banque par recette convertie à la lecture
  {const mv=mdlValide({id:'t',nom:'t',w:3,h:3,t:['SSS','SSS','SSS'],m:['...','...','...'],rec:{atterrissage:true,cavernes:true,classique:true}});
    v('module d’avant les niveaux : recettes → niveaux 1 et 2',JSON.stringify(mv.niv)==='{"1":true,"2":true}',JSON.stringify(mv.niv));
    const w=mdlValide({id:'u',nom:'u',w:3,h:3,t:['SSS','SSS','SSS'],m:['...','...','...'],niv:{3:true,10:true,11:true}});
    v('module par niveaux : 1 à 10 gardés, au-delà écarté',JSON.stringify(w.niv)==='{"3":true,"10":true}',JSON.stringify(w.niv));
    const sauveM=modulesEtat();modulesApplique({liste:[],nb:{atterrissage:5,base:3,classique:4}});
    v('nombre par carte d’avant les niveaux : converti',MODULES_NB[1]===5&&MODULES_NB[3]===3&&MODULES_NB[2]===0,JSON.stringify(MODULES_NB));
    modulesApplique(sauveM);v('banque rejouée : inchangée',JSON.stringify(modulesEtat())===JSON.stringify(sauveM));
    v('niveau 1 : les modules d’extérieur de l’Astroport y sont affectés',MODULES.filter(o=>o.ext&&o.niv[1]).length>=7);}
  // une brique dont le contrôle échoue est refaite depuis la carte d'avant, trois fois au plus, sans casser le niveau
  {let n=0;brique('essai-ratee',{moment:'essai',pose(){n++;G.essaiSale=(G.essaiSale||0)+1;},controle:()=>n>=3});
    NIVEAUX[1].briques.push({id:'essai-ratee'});const R=briquesJoue(1,'essai',()=>structuredClone(G),p=>{G=structuredClone(p);});
    NIVEAUX[1].briques.pop();BRIQUES.delete('essai-ratee');
    v('brique ratée : refaite depuis la carte d’avant (3 essais), puis réussie',R.length===1&&R[0].ok&&R[0].essais===3&&G.essaiSale===1,JSON.stringify(R)+' sale='+G.essaiSale);}
  // niveau 2 : pas de surcouche, aucune mécanique de l'Astroport
  niveauSuivant(2);
  v('niveau 2 : aucune brique, aucune mécanique de l’Astroport',(G.briques||[]).length===0&&!G.fosses&&!mecaActive('ferrailleurs')&&!mecaActive('recit-astroport')&&!mecaActive('registre-port'),JSON.stringify(G.briques));
  // partie enregistrée : numéro de version, conversions jouées une seule fois
  v('une partie neuve porte le numéro de version courant',G.ver===SAUVE_VERSION&&SAUVE_VERSION>=2,G.ver);
  {const g=structuredClone(G);g.st.matiere=3;g.beasts.forEach(b=>b.hp=1);const nb=g.beasts.length;start({G:g,started:true});
    v('partie à jour : reprise telle quelle, aucune conversion rejouée',G===g&&G.st.matiere===3&&G.beasts.length===nb&&G.beasts.every(b=>b.hp===1));}
  {const g=structuredClone(G);delete g.ver;g.st.matiere=0;start({G:g,started:true});
    v('partie d’avant la refonte : convertie une fois, puis numérotée',G===g&&G.ver===SAUVE_VERSION&&G.st.matiere===REGLES.MATIERE_DEPART,`ver ${G.ver}, Matière ${G.st.matiere}`);
    g.st.matiere=1;start({G:g,started:true});v('…et la conversion ne se rejoue pas',G.st.matiere===1,G.st.matiere);}
  {const g=structuredClone(G);g.ver=2;g.eff={poison:3,pdmg:2,glu:4};start({G:g,started:true});   // poison retiré (29 novembre 2026, version 3)
    v('partie en version 2 : le poison disparaît, la glu reste',G===g&&G.ver===SAUVE_VERSION&&G.eff.poison===undefined&&G.eff.pdmg===undefined&&G.eff.glu===4,JSON.stringify(G.eff));}
  {const g=structuredClone(G),t=G.turn;g.ver=SAUVE_VERSION+1;g.marque=1;start({G:g,started:true});
    v('partie plus récente que le code : non reprise, nouvelle partie',G!==g&&!G.marque&&G.ver===SAUVE_VERSION);}
  window.requestAnimationFrame=raf;Object.assign(GEN,sauve);
  return '\n'+out.join('\n');
})()
