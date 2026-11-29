/* Budget de menace (28 novembre 2026) : K cartes du niveau 1 en jeu (window.MB = {k, reglages}), taille du niveau.
   Sans reglages : les groupes du code ; avec : les groupes enregistrés du joueur, chargés comme au démarrage (applySaved).
   Par carte : budget, dépensé, groupes posés, créatures, et par lieu le dépensé sur la part. */
(() => {
  const MB=window.MB||{},K=MB.k||30,raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;
  if(MB.reglages){APPLYING=true;try{applySaved({enregistreLe:new Date(0).toISOString(),groupes:JSON.parse(JSON.stringify(MB.reglages))});}finally{APPLYING=false;}}
  const s={tot:0,dep:0,gr:0,cr:0,fer:0,hgr:0,L:{}};
  for(let k=0;k<K;k++){recRange();recPrend('atterrissage');hasardReglages();enJeu(newGame,1);const m=G.menace;
    s.tot+=m.total;s.dep+=m.total-m.reste;s.gr+=Object.values(m.pose).reduce((a,b)=>a+b,0);s.cr+=G.beasts.length+G.animals.length;
    const os=[...G.beasts,...G.animals];s.fer+=os.filter(o=>o.role==='ferraille').length;s.hgr+=new Set(os.filter(o=>o.role!=='ferraille').map(o=>o.gi)).size;
    for(const l in m.lieux){const x=s.L[l]||(s.L[l]={b:0,dep:0});x.b+=m.lieux[l].b;x.dep+=m.lieux[l].dep;}}
  window.requestAnimationFrame=raf;const f=v=>(v/K).toFixed(1);
  return `taille ${W}×${H} · budget LIFE ${nivDe(1).budget} · carte : budget ${f(s.tot)}, dépensé ${f(s.dep)}, groupes posés ${f(s.gr)}, créatures ${f(s.cr)} (ferrailleuses ${f(s.fer)}, autres ${f(s.cr-s.fer)} en ${f(s.hgr)} groupes) · `
    +Object.entries(s.L).map(([l,x])=>`${l} ${f(x.dep)}/${f(x.b)}`).join(' · ');
})()
