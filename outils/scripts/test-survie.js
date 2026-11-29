/* Survie (28 novembre 2026, chantier « Survie », bloc B) : fuel, vie qui remonte seule, repos qui soigne, forage moins coûteux.
   1. Fuel : −1 tous les 12 battements ; à sec : −1 de vie tous les 5 battements, et plus aucun soin (marche ni repos).
   2. Éclats de métal → fuel (+15 / +20 / +25), la vie ne bouge pas ; 4 gisements de métal par carte.
   3. Cellule de fuel : +30, illustration, tuile, son et animation à elle ; dans le butin ; blueprint ; réparobots plus rares.
   4. Descente : +30 de fuel, qui suit la foreuse.
   5. Vie : +1 / 20 battements en marche, +1 / 4 au repos (attente à la main comprise) ; statut « Repos », « À SEC ».
   6. Bouton REPOS : refusé si un ennemi chasse ; s'arrête vie et énergie pleines ; s'arrête quand le fuel passe sous l'alerte.
   7. Module de puissance : POW +1 et vie max +10 (vie courante +10). Forage : 5 d'énergie. Sur un ennemi (29 novembre 2026) :
      vie max et dégâts +25 % par module ; aucune créature ne ramasse un module.
   8. Ancienne partie sans fuel : relue, jauge pleine. Réglages d'objets enregistrés sans cellule : la cellule est là, les leurs gardés.
   9. fxGrains : réparobots, station et éclats ramassés blessé vont au bout du geste, sans erreur.
   10. Budget de menace lisible (28 novembre 2026 au soir) : tout groupe acheté est posé ; budget LIFE = budget de la carte en taille
       4, à proportion de la surface ailleurs ; reste d'un lieu reporté sur les autres ; ligne « Carte en cours » de LIFE exacte ;
       conversion unique des budgets enregistrés (jouée une fois, pas deux, aussi par applySaved). Dégâts (29 novembre 2026) : ceux
       du Bestiaire à tous les niveaux (coups, explosions de mines) ; survol, journal de bord et Bestiaire les montrent sans niveau.
   Une ligne par essai : « ok » ou « ÉCHEC ». */
(async () => {
  const out=[],sauve=JSON.parse(JSON.stringify(GEN));
  const ok=(b,t)=>out.push(`${b?'ok':'ÉCHEC'} : ${t}`);
  const carte=rec=>{recRange();recPrend(rec);hasardReglages();enJeu(newGame,NIV_RECETTE(rec));fog=true;started=true;$('overlay').hidden=true;};
  const neuf=()=>{carte('atterrissage');G.beasts=[];G.animals=[];G.eff={};computeFOV();};
  const bats=(n,w)=>{for(let k=0;k<n;k++)regen(!!w);};
  const voisin=()=>{for(const [dx,dy] of DIRS){const x=G.px+dx,y=G.py+dy,i=idx(x,y);
    if(canWalk(G.t[i],true)&&!isWater(G.t[i])&&!blocks(G.t[i])&&diagOk(G.px,G.py,dx,dy)&&!(G.items&&G.items[i]&&G.items[i].length)&&!siteAt(x,y))return [dx,dy];}return null;};
  const dort=ms=>new Promise(r=>setTimeout(r,ms));
  try{
  // 1. fuel
  {neuf();ok(G.st.fuel===100&&G.st.fuelMax===100,`partie neuve : fuel ${G.st.fuel}/${G.st.fuelMax}`);
    Object.assign(G.st,{fuel:100,fuelT:0});bats(120);ok(G.st.fuel===90,`120 battements de marche : fuel 100 → ${G.st.fuel} (−1 / 12)`);
    Object.assign(G.st,{fuel:100,fuelT:0});bats(60,1);ok(G.st.fuel===95,`60 battements au repos : fuel 100 → ${G.st.fuel} (le repos consomme aussi)`);
    Object.assign(G.st,{fuel:0,fuelT:0,secT:0,vie:50,vieT:0});bats(25);const a=G.st.vie;bats(20,1);
    ok(a===45&&G.st.vie===41,`à sec : vie 50 → ${a} en 25 battements de marche, → ${G.st.vie} après 20 au repos (aucun soin)`);
    G.msg=null;Object.assign(G.st,{fuel:25,fuelT:11});bats(1);const m1=(G.log||[]).slice(-3).map(l=>l.m).join(' | ');
    Object.assign(G.st,{fuel:1,fuelT:11});bats(1);const m2=(G.log||[]).slice(-3).map(l=>l.m).join(' | ');
    ok(/RÉSERVE BASSE/.test(m1)&&/À SEC/.test(m2),`journal : passage sous 25 % (« ${m1.slice(-60)} ») et à sec`);
    side();ok($('fuRow').classList.contains('sec')&&$('fuN').textContent==='À SEC'&&/À SEC/.test($('effs').textContent),`colonne à sec : « ${$('fuN').textContent} », statut « ${$('effs').textContent} »`);
    G.st.fuel=20;side();ok($('fuRow').classList.contains('bas')&&!$('fuRow').classList.contains('sec'),'colonne en alerte sous 25 %');
    G.st.vie=0;Object.assign(G.st,{fuel:0,secT:4,vie:1});bats(1);ok(G.over&&G.over.dead&&G.over.fuel,'à sec, le dernier point de vie perdu détruit la foreuse');G.over=null;}
  // 2. éclats → fuel ; 4 gisements
  {neuf();const v=voisin();
    if(!v)ok(false,'éclats : aucune case libre à côté de la foreuse');
    else{const i=idx(G.px+v[0],G.py+v[1]);G.ore[i]='sol3';Object.assign(G.st,{fuel:50,vie:60,energie:40});const t=G.turn;
      tryMove(v[0],v[1]);
      ok(G.st.fuel===75&&G.st.vie===60&&G.turn===t+1&&!G.ore[i],`éclats gros ramassés blessée : fuel 50 → ${G.st.fuel}, vie ${G.st.vie}, énergie ${Math.round(G.st.energie)} (geste allé au bout)`);
      const v2=voisin();if(v2){const j=idx(G.px+v2[0],G.py+v2[1]);G.ore[j]='sol1';G.st.fuel=95;tryMove(v2[0],v2[1]);
        ok(G.st.fuel===100,`éclats petits avec 95 de fuel : ${G.st.fuel} (plafonné)`);}}
    const nb=[];for(const r of ['atterrissage','classique','cavernes']){carte(r);nb.push(Object.values(G.ore).filter(o=>!oreMat(o)).length);}
    ok(nb[0]===4&&nb[2]===4,`gisements de métal par carte (atterrissage, cavernes) : ${nb[0]}, ${nb[2]} ; classique : ${nb[1]} (une carte sans roche en a moins : voir le fuel garanti)`);
    // fuel garanti : une carte sans roche tendre reçoit en cellules de fuel au sol ce qui lui manque de gisements
    {let pire=9,cas='';const fuelSol=()=>Object.values(G.items).reduce((a,l)=>a+l.filter(k=>k==='fuel').length,0);
      for(let k=0;k<25;k++){carte('classique');const m=Object.values(G.ore).filter(o=>!oreMat(o)).length;if(m<pire){pire=m;cas=`${m} gisements`;}}
      carte('atterrissage');const av=fuelSol();
      for(const i in G.ore)if(!oreMat(G.ore[i]))delete G.ore[i];   // carte privée de tous ses gisements de métal
      const posees=fuelGaranti(),ap=fuelSol(),d=coutForage(0);
      const ou=Object.entries(G.items).filter(([i,l])=>l.includes('fuel')).map(([i])=>+i);
      ok(posees===REGLES.FUEL_GISEMENTS&&ap-av===posees,`fuel garanti : carte sans gisement → ${posees} cellules de fuel posées (au sol : ${av} → ${ap})`);
      ok(ou.every(i=>d[i]===0),'fuel garanti : chaque cellule est sur une case atteinte à pied depuis l’arrivée');
      carte('atterrissage');const g=Object.values(G.ore).filter(o=>!oreMat(o)).length;
      ok(g===4&&fuelGaranti()===0,`fuel garanti : rien d’ajouté quand les 4 gisements sont là (pire carte classique vue : ${cas})`);}}
  // 3. cellule de fuel
  {neuf();const d=ITEMS.fuel;
    ok(d&&d.vrai.art.length&&d.vrai.art.every(l=>l.length===15)&&TL.o_fuel&&typeof SFX.fuel==='function'&&ITEMS.fuel.son==='fuel'&&CONSO.fuel,
      'cellule de fuel : illustration, tuile o_fuel, son et capsule à elle');
    ok(!['repar','batterie','fumigene','charge','berserk','camo','balise','court','phaseur','puissance'].some(k=>ITEMS[k].son==='fuel'||(ITEMS[k].vrai||ITEMS[k]).art===d.vrai.art),'son et illustration jamais partagés');
    const n={};for(let k=0;k<20000;k++){const c=consoTire();n[c]=(n[c]||0)+1;}
    ok(n.fuel>0&&Math.abs(n.repar/n.batterie-REGLES.REPARO_POIDS/4)<.08,`butin (20 000 capsules) : cellule ${n.fuel}, réparobots ${n.repar} (poids ${REGLES.REPARO_POIDS}), batteries ${n.batterie}`);
    ok(FAB_PRIX.fuel>0&&bpTout().includes('fuel')&&PLAN_RANG('fuel')===1,`blueprint de la cellule (rang 1, ${FAB_PRIX.fuel} Matière)`);
    G.inv.push({k:'fuel',n:1});G.st.fuel=40;const fx0=FX.length;consoCible(G.inv.findIndex(o=>o.k==='fuel'),G.px,G.py);
    ok(G.st.fuel===70&&!G.inv.some(o=>o.k==='fuel')&&FX.some(f=>f.kind==='fuel'),`cellule utilisée : fuel 40 → ${G.st.fuel}, animation « fuel »`);
    G.inv.push({k:'fuel',n:1});G.st.fuel=100;identifier('fuel');consoCible(G.inv.findIndex(o=>o.k==='fuel'),G.px,G.py);
    ok(G.inv.some(o=>o.k==='fuel'),'fuel plein : cellule refusée, gardée');}
  // 4. descente
  {neuf();G.st.fuel=40;niveauSuivant();ok(G.niv===2&&G.st.fuel===70,`descente : fuel 40 → ${G.st.fuel} au niveau ${G.niv}`);
    G.st.fuel=90;niveauSuivant();ok(G.st.fuel===100,`descente avec 90 : ${G.st.fuel} (plafonné)`);}
  // 5. vie qui remonte
  {neuf();Object.assign(G.st,{vie:50,vieT:0,fuel:100});bats(40);const a=G.st.vie;bats(8,1);
    ok(a===52&&G.st.vie===54,`vie : 50 → ${a} en 40 battements de marche, → ${G.st.vie} en 8 au repos`);
    Object.assign(G.st,{vie:50,vieT:0});for(let k=0;k<4;k++)waitTurn();side();
    ok(G.st.vie===51&&/Repos/.test($('effs').textContent),`attente à la main : vie 50 → ${G.st.vie} en 4 tours, statut « ${$('effs').textContent} »`);
    Object.assign(G.st,{vie:G.st.vieMax,vieT:0});bats(40);ok(G.st.vie===G.st.vieMax,'vie pleine : ne dépasse pas le maximum');}
  // 6. bouton REPOS
  {neuf();const sp=BEASTS.findIndex(s=>!s.mine);
    G.beasts=[{sp,x:1,y:1,hp:5,hunt:5,sees:1,pret:1e9}];G.st.vie=50;G.msg=null;startRest();
    ok(!REST&&/chasse/.test(G.msg&&G.msg.m||''),`repos refusé quand un ennemi chasse : « ${G.msg&&G.msg.m} »`);
    G.beasts=[];Object.assign(G.st,{vie:G.st.vieMax-2,vieT:0,energie:G.st.energieMax,fuel:100});startRest();
    for(let k=0;k<200&&REST;k++)await dort(20);
    ok(!REST&&G.st.vie===G.st.vieMax&&/Repos terminé/.test((G.log||[]).slice(-3).map(l=>l.m).join(' ')),`repos : vie pleine en 8 battements, arrêt (vie ${G.st.vie})`);
    Object.assign(G.st,{vie:50,vieT:0,fuel:25,fuelT:6});startRest();for(let k=0;k<200&&REST;k++)await dort(20);
    const m=(G.log||[]).slice(-3).map(l=>l.m).join(' ');
    ok(!REST&&G.st.fuel===24&&/fuel sous le seuil/.test(m),`repos interrompu quand le fuel passe sous 25 % (fuel ${G.st.fuel}, vie ${G.st.vie})`);
    Object.assign(G.st,{vie:50,vieT:0,fuel:20,fuelT:0});startRest();await dort(60);const enCours=!!REST;
    {const v=voisin()||[1,0];G.beasts=[{sp,x:G.px+v[0]*1,y:G.py+v[1],hp:5,hunt:5,sees:1,pret:1e9}];computeFOV();}for(let k=0;k<100&&REST;k++)await dort(20);
    {const m=(G.log||[]).slice(-2).map(l=>l.m).join(' | ');ok(enCours&&!REST&&/chasse|repéré|en vue/.test(m),`repos commencé sous l’alerte : permis, puis interrompu par un chasseur (« ${m} »)`);}
    G.beasts=[];}
  // 7. Module de puissance, forage
  {neuf();const p=G.st.power,vm=G.st.vieMax;G.st.vie=60;G.inv.push({k:'puissance',n:1});consoCible(G.inv.findIndex(o=>o.k==='puissance'),G.px,G.py);
    ok(G.st.power===p+1&&G.st.vieMax===vm+10&&G.st.vie===70,`Module de puissance : POW ${p} → ${G.st.power}, vie max ${vm} → ${G.st.vieMax}, vie 60 → ${G.st.vie}`);
    let r=null;for(const [dx,dy] of D4){const i=idx(G.px+dx,G.py+dy);if(G.t[i]===ROCK||G.t[i]===MOUNT){r=[dx,dy];break;}}
    if(!r){const [dx,dy]=D4[0];G.t[idx(G.px+dx,G.py+dy)]=ROCK;r=[dx,dy];}
    G.st.energie=50;G.st.regen=0;const e0=G.st.energie,t0=G.turn;tryMove(r[0],r[1]);const dep=e0-(G.st.energie-G.st.power/POW_BASE);
    ok(G.st.cout===5&&Math.abs(dep-5)<.01,`coup de foreuse sur la roche : ${Math.round(dep*100)/100} d’énergie (règle ${REGLES.FORAGE_ENERGIE})`);}
  // 7b. Module de puissance et ennemis (29 novembre 2026) : aucune créature ne ramasse un module ; appliqué par la foreuse à un
  //     ennemi, vie max et dégâts +25 % par module (cumul), annoncé au journal et sur la fiche ; la foreuse n'en reçoit rien
  {neuf();const v=voisin();
    if(!v)ok(false,'module et ennemis : aucune case libre à côté de la foreuse');
    else{const sp=BEASTS.findIndex(b=>b.key==='crabos'),F=BEASTS[sp],pv=pvDe(F),x=G.px+v[0],y=G.py+v[1],i=idx(x,y);
      G.items=G.items||{};G.items[i]=['puissance'];G.st.vie=G.st.vieMax=999;
      G.beasts=[newBeast(sp,x,y,null,null)];G.beasts[0].hunt=1;G.beasts[0].sees=true;computeFOV();bats(12);
      ok((G.items[i]||[]).includes('puissance')&&!G.beasts.some(b=>b.pow),`une créature sur un module ne le ramasse pas : au sol ${JSON.stringify(G.items[i]||[])}, pow ${G.beasts.map(b=>b.pow||0).join(',')}`);
      delete G.items[i];G.beasts=[newBeast(sp,x,y,null,null)];const b=G.beasts[0];b.hp=pv-3;b.stun=9999;computeFOV();   // immobile : la capsule passe un battement
      const p0=G.st.power,vm0=G.st.vieMax;G.log=[];G.inv.push({k:'puissance',n:1});consoCible(G.inv.findIndex(o=>o.k==='puissance'),x,y);
      const m1=Math.round(pv*1.25),j=(G.log||[]).map(l=>l.m).join(' | ');
      ok(b.pow===1&&pvMax(b,F)===m1&&b.hp===pv-3+(m1-pv),`module appliqué à un ${F.n} : PV max ${pv} → ${pvMax(b,F)}, PV ${pv-3} → ${b.hp}`);
      ok(/ALIMENTÉE?, MODULE ×1 : VIE MAX/.test(j)&&/MODULE ×1/.test(j)&&/DÉGÂTS \+25 %/.test(j)&&!/touche|appuy|\[/i.test(j),`journal : « ${j.slice(-110)} »`);
      const f=inspectHTML({x,y});ok(/MODULE ×1 : VIE ET DÉGÂTS \+25 %/.test(f)&&f.includes(`/${m1}</b>`),'fiche de survol : « MODULE ×1 : VIE ET DÉGÂTS +25 % » et PV max relevés');
      ok(G.st.power===p0&&G.st.vieMax===vm0,`la foreuse n’en reçoit rien : POW ${p0} → ${G.st.power}, vie max ${vm0} → ${G.st.vieMax}`);
      const fixe=Object.assign({},F,{dmin:8,dmax:8}),coup=()=>{const a=G.st.vie;hurtRobot(b,fixe,{sur:1});return a-G.st.vie;};
      const d1=coup();G.inv.push({k:'puissance',n:1});consoCible(G.inv.findIndex(o=>o.k==='puissance'),x,y);const d2=coup(),m2=Math.round(pv*1.5);
      ok(d1===Math.round(8*CRIT_X*1.25)&&d2===Math.round(8*CRIT_X*1.5),`dégâts (coup de 8, critique) : ×1,25 → ${d1}, deux modules ×1,5 → ${d2}`);
      ok(b.pow===2&&pvMax(b,F)===m2&&b.hp===pv-3+(m2-pv)&&/MODULE ×2 : VIE ET DÉGÂTS \+50 %/.test(inspectHTML({x,y})),`deux modules : PV max ${pvMax(b,F)} (attendu ${m2}), PV ${b.hp}`);
      G.beasts=[];}}
  // 8. anciennes données
  {neuf();const g=JSON.parse(JSON.stringify(G));delete g.st.fuel;delete g.st.fuelMax;delete g.st.fuelT;
    start({G:g,started:true});side();ok(G.st.fuel===100&&G.st.fuelMax===100&&$('fuN').textContent==='100/100',`ancienne partie sans fuel : relue, fuel ${G.st.fuel}/${G.st.fuelMax}`);
    const vieux=JSON.parse(JSON.stringify(ITEMS_DEF));delete vieux.val.fuel;delete vieux.prix.fuel;vieux.val.repar.soin=60;vieux.prix.repar=25;
    itemsApplique(vieux);
    ok(ITEM_VAL.fuel.fuel===30&&FAB_PRIX.fuel===14&&ITEM_VAL.repar.soin===60&&FAB_PRIX.repar===25&&REGLES.FUEL_ECLATS[3]===25,
      'réglages d’objets enregistrés sans cellule : la cellule est là (+30, 14 Matière), les réparobots du joueur gardés (60, 25), éclats en fuel');
    itemsApplique(JSON.parse(JSON.stringify(ITEMS_DEF)));}
  // 9. fxGrains : les gestes de soin vont au bout
  {neuf();ok(typeof fxGrains==='function'&&fxGrains(5).length===5,'fxGrains est définie');
    G.st.vie=30;G.inv.push({k:'repar',n:1});const t=G.turn;let err='';
    try{consoCible(G.inv.findIndex(o=>o.k==='repar'),G.px,G.py);}catch(e){err=e.message;}
    ok(!err&&G.eff.repar&&G.turn===t+1&&FX.some(f=>f.kind==='soin'),`réparobots sur la foreuse : sans erreur, battement compté${err?' — '+err:''}`);
    let k=0;for(const tr of ['atterrissage','classique','base','cavernes']){if(G.t.includes(STATION))break;carte(tr);if(++k>8)break;}
    const i=G.t.indexOf(STATION);
    if(i<0)ok(true,'station : aucune sur les cartes essayées (essai sauté)');
    else{G.art=G.art||{};delete G.art[i];G.st.vie=40;err='';try{machBump(i%W,(i/W)|0,1,0);}catch(e){err=e.message;}
      ok(!err&&G.st.vie===G.st.vieMax,`station de réparation : sans erreur${err?' — '+err:''}`);}}
  // 10. budget de menace lisible, puis dégâts du Bestiaire à tous les niveaux
  {const coutDe=n=>Math.max(1,(GROUPES.liste.find(x=>x.n===n)||{}).cout||1);
    // tout groupe acheté est posé : le dépensé est exactement la valeur des groupes posés, et il approche le budget
    carte('atterrissage');let maxReste=0,sansSaut=true,egal=true;const NV1=nivDe(1),moinsCher=Math.min(...GROUPES.liste.filter(g=>g.on&&NV1.gr.includes(g.n)&&g.m.length).map(g=>Math.max(1,g.cout)));
    for(let k=0;k<20;k++){spawnGroupes();const M=G.menace,v=Object.entries(M.pose).reduce((a,[n,c])=>a+c*coutDe(n),0);
      if(v!==M.total-M.reste)egal=false;if('saute' in M||'kNb' in M)sansSaut=false;
      const nb=Object.values(M.pose).reduce((a,b)=>a+b,0),gi=new Set([...G.beasts,...G.animals].map(o=>o.gi));if(nb!==M.groupes||gi.size!==nb)egal=false;
      maxReste=Math.max(maxReste,M.reste);}
    ok(egal&&sansSaut,'tout groupe acheté est posé : dépensé = valeur des groupes posés, aucun groupe payé puis sauté');
    ok(maxReste<moinsCher*2,`le dépensé approche le budget : reste au plus ${maxReste} (groupe le moins cher : ${moinsCher})`);
    ok(W===96&&G.menace.total===nivDe(1).budget,`niveau 1 en taille 4 : budget de la carte ${G.menace.total} = budget LIFE ${nivDe(1).budget}`);
    // réglages enregistrés simulés : le joueur a mis 150 au budget du niveau 2 ; carte de taille 3
    carte('cavernes');const avant=JSON.stringify(GROUPES),ls0=localStorage.getItem('np-groupes'),b0=GROUPES.niv[2].budget;GROUPES.niv[2].budget=150;spawnGroupes();
    const tot=G.menace.total;
    ok(W===72&&tot===Math.round(150*72*48/(96*64)),`taille 3 : budget de la carte à proportion de la surface (150 → ${tot})`);
    GROUPES.niv[2].budget=b0;spawnGroupes();ok(JSON.stringify(GROUPES)===avant&&localStorage.getItem('np-groupes')===ls0,'groupes et réglages enregistrés intacts après le peuplement');
    // ligne de LIFE : le texte exact, pour la carte en cours (taille 3) et pour un autre niveau
    {const M=G.menace,att=`Carte en cours : budget ${M.total} (taille 3 : 56 % de la surface de référence) · dépensé ${M.total-M.reste} · ${M.groupes} groupe${M.groupes>1?'s':''}, ${M.creatures} créature${M.creatures>1?'s':''}`
        +`Par lieu (dépensé / part) : `+LIEUX.map(([k,l])=>`${l} ${M.lieux[k]?M.lieux[k].dep+' / '+M.lieux[k].b:'0 / 0'}`).join(' · ');
      LIFE_NIV=2;buildLife();const t2=$('life').querySelector('.lfcarte').textContent;LIFE_NIV=1;buildLife();const t1=$('life').querySelector('.lfcarte').textContent;
      ok(t2===att&&M.creatures===G.beasts.length+G.animals.length,`LIFE, niveau 2 : « ${t2} »`);
      ok(t1==='Aucune carte de ce niveau en cours.',`LIFE, niveau 1 (carte du niveau 2 en cours) : « ${t1} »`);
      carte('atterrissage');buildLife();const t4=$('life').querySelector('.lfcarte').textContent;
      ok(t4.startsWith(`Carte en cours : budget ${nivDe(1).budget} (taille 4 : surface de référence) · dépensé `),`LIFE, niveau 1 en taille 4 : « ${t4} »`);}
    // reste d'un lieu reporté : le bâti a sa part, mais aucun groupe n'y est permis ; il revient au dehors
    {const sv=JSON.stringify(GROUPES),N1=nivDe(1);N1.part={ext:50,bati:50,tunnel:0};
      GROUPES.liste.forEach(g=>{if(N1.gr.includes(g.n))g.lieux=['ext'];});let ok1=true,det='';
      let vus=0;
      for(let k=0;k<6;k++){if(k%2===0&&!vus)carte('atterrissage');   // une carte où le bâti a une vraie part (assez de sol bâti)
        spawnGroupes();const L=G.menace.lieux,M=G.menace,d=`dehors ${L.ext.dep} / ${L.ext.b}, bâti ${L.bati.dep} / ${L.bati.b}, reste ${M.reste}`;
        // le bâti ne pose rien ; ce qu'il n'a pas dépensé l'est dehors : le dépensé approche le budget de la carte
        const bon=L.bati.dep===0&&M.total-M.reste===L.ext.dep&&M.reste<moinsCher*2;if(!bon)ok1=false;
        if(L.bati.b>=moinsCher&&bon){vus++;if(L.ext.dep<=L.ext.b)ok1=false;}if(!bon||!det)det=d;}
      ok(ok1&&vus>0,`reste d'un lieu sans groupe possible reporté sur les autres (${vus} peuplements sur 6 ; ${det})`);
      GROUPES=JSON.parse(sv);}
    // conversion unique des budgets enregistrés (marqueur budget2) : × 0,45 au niveau 1, × 0,4 aux niveaux 2 et 3, arrondi, au moins 5
    {const R={budget:80,v:2,pente:20,astro:1,liste:[{n:'Crabots',cout:3,on:1,f:2,pats:['ronde'],lieux:[],m:[{k:'crabos',min:1,max:2}]}],
        niv:{1:{budget:80,gr:['Crabots'],part:{ext:75,bati:20,tunnel:5}},2:{budget:6,gr:['Crabots'],part:{ext:80,bati:18,tunnel:2}},3:{budget:0,gr:['Crabots'],part:{ext:35,bati:60,tunnel:5}}}};
      const g1=groupesMigres(groupesSains(JSON.parse(JSON.stringify(R)))),b=GR_NIVS.map(n=>g1.niv[n].budget);
      ok(b.join()===[Math.round(80*BUDGET2[1]),5,0].join()&&g1.budget2===1&&g1.budget===b[0],`budgets enregistrés 80 / 6 / 0 convertis une fois : ${b.join(' / ')}`);
      const g2=groupesMigres(groupesSains(JSON.parse(JSON.stringify(g1))));
      ok(JSON.stringify(g2)===JSON.stringify(g1),'conversion rejouée sur la version enregistrée : rien ne change (pas de seconde conversion)');
      const sv=JSON.stringify(GROUPES),ls=localStorage.getItem('np-groupes');
      APPLYING=true;try{applySaved({enregistreLe:new Date(0).toISOString(),groupes:JSON.parse(JSON.stringify(R))});}finally{APPLYING=false;}
      const ga=GROUPES.niv[1].budget;
      APPLYING=true;try{applySaved({enregistreLe:new Date(0).toISOString(),groupes:JSON.parse(JSON.stringify(GROUPES))});}finally{APPLYING=false;}
      ok(ga===b[0]&&GROUPES.niv[1].budget===b[0],`applySaved (base de l'artefact) : ${R.niv[1].budget} → ${ga}, puis rechargé : ${GROUPES.niv[1].budget}`);
      const dflt=GROUPES_DEF();ok(dflt.budget2===1&&GR_NIVS.map(n=>dflt.niv[n].budget).join()===GR_NIVS.map(n=>BUDGET_DEF[n]).join()&&JSON.stringify(groupesMigres(GROUPES_DEF()))===JSON.stringify(dflt),
        `groupes du code : budgets ${GR_NIVS.map(n=>dflt.niv[n].budget).join(' / ')}, jamais convertis`);
      GROUPES=JSON.parse(sv);if(ls!=null)localStorage.setItem('np-groupes',ls);else localStorage.removeItem('np-groupes');}
    // dégâts : ceux du Bestiaire, à tous les niveaux (plus aucun multiplicateur par niveau)
    neuf();const cr=BEASTS.find(b=>b.key==='crabos'),c0=[cr.dmin,cr.dmax,cr.crit];Object.assign(cr,{dmin:3,dmax:6,crit:0});
    ok(!('MENACE_DEG' in REGLES)&&typeof degReels==='undefined'&&typeof menaceDeg==='undefined','aucun multiplicateur de dégâts par niveau dans le code');
    const v=voisin(),b={sp:BEASTS.indexOf(cr),x:G.px+v[0],y:G.py+v[1],hp:22,hunt:1,dir:1,mp:0},mi=BEASTS.findIndex(x=>x.mine),ms=BEASTS[mi];
    for(const n of [1,2,3]){G.niv=n;
      const ti=[];for(let k=0;k<300;k++)ti.push(dmgDe(cr));ok(Math.min(...ti)===3&&Math.max(...ti)===6,`niveau ${n} : dmgDe tire entre ${Math.min(...ti)} et ${Math.max(...ti)} (Bestiaire 3-6)`);
      G.beasts=[b];const pertes=[];for(let k=0;k<60;k++){G.st.vie=G.st.vieMax=500;G.over=null;hurtRobot(b,cr);const p=500-G.st.vie;if(p>0)pertes.push(p);}
      ok(pertes.length&&Math.min(...pertes)>=3&&Math.max(...pertes)===6,`niveau ${n} : coups reçus d'un crabot ${Math.min(...pertes)} à ${Math.max(...pertes)} (Bestiaire 3-6)`);
      const mpert=[];for(let k=0;k<20;k++){G.st.vie=500;G.over=null;const m={sp:mi,x:G.px+v[0],y:G.py+v[1],hp:5,hunt:1,dir:1,mp:0};G.beasts=[m];explose(m);mpert.push(500-G.st.vie);}
      ok(Math.min(...mpert)>=ms.dmin&&Math.max(...mpert)<=ms.dmax,`niveau ${n} : explosion de mine ${Math.min(...mpert)} à ${Math.max(...mpert)} (Bestiaire ${ms.dmin}-${ms.dmax})`);}
    // fiches : les dégâts du Bestiaire, sans mention de niveau
    G.niv=2;G.st.vie=G.st.vieMax=100;G.beasts=[b];b.hp=22;computeFOV();const h=inspectHTML({x:b.x,y:b.y});
    ok(/DÉG <b>3-6<\/b>/.test(h),`survol : « ${(h.match(/DÉG <b>[^<]*<\/b>/)||['?'])[0]} »`);
    const jl=jnStatsLignes(cr).join(' ');ok(/DÉGÂTS : 3–6\./.test(jl)&&!/NIV\./.test(jl),`journal de bord, palier Stats : « ${jl.match(/DÉGÂTS[^.]*\./)} »`);
    BEST_SEL=['crabos'];openBest();const tb=$('bestList').textContent,f=$('bf-crabos-dmax');closeBest();
    ok(!/en jeu|niv\. \d/i.test(tb)&&f&&+f.value===6,`Bestiaire : champ « Dégâts max » à ${f&&f.value}, pas de ligne de dégâts par niveau`);
    Object.assign(cr,{dmin:c0[0],dmax:c0[1],crit:c0[2]});G.beasts=[];G.over=null;}
  }catch(e){ok(false,'exception : '+(e&&e.stack||e).toString().slice(0,300));}
  genRemet(sauve);
  return out.join('\n');
})()
