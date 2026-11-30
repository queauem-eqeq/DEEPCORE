/* Essai automatique du rapport de mission de fin de niveau (30 novembre 2026) : la fenêtre s'ouvre avant la descente, le texte défile,
   « Pressez Entrée » apparaît, Entrée (ou 5) lance la descente, les essais (MUET) n'ouvrent rien.
   python3 outils/jeu.py /tmp/x outils/scripts/test-rapport.js   */
(async()=>{
  const out=[],v=(nom,ok,det)=>out.push((ok?'ok    ':'ÉCHEC ')+nom+(det!=null?' — '+det:'')),att=ms=>new Promise(r=>setTimeout(r,ms)),
    R=NP.m.rapport,F=NP.m.forage,W=document.getElementById('rapportWin'),go=document.getElementById('rpGo'),
    touche=(k,c)=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:c||'',bubbles:true,cancelable:true}));
  const niv0=G.niv;
  // 1. la fenêtre s'ouvre, le texte défile, la partie ne bouge pas encore
  F.descendre(1);await att(400);
  let e=R.rapportEtat();
  v('la fenêtre s’ouvre avant la descente',e.ouverte&&!W.hidden&&G.niv===niv0&&!FORAGE,JSON.stringify(e));
  v('le texte défile (pas encore tout, bouton absent)',e.n>0&&e.n<e.total&&go.hidden);
  v('la partie est gelée pendant le rapport',drilling===true);
  // 2. Entrée pendant le défilement : tout s'affiche, mais la descente n'est pas lancée
  touche('Enter');e=R.rapportEtat();
  v('Entrée pendant le défilement affiche tout',e.fin&&e.n===e.total&&!go.hidden&&!W.hidden&&G.niv===niv0);
  v('le texte est le vrai rapport',/RAPPORT 001/.test(document.getElementById('rpTxt').textContent)&&/NOYAU D.ORIGINE : 61 %/.test(document.getElementById('rpTxt').textContent));
  // 3. une autre touche ne ferme rien
  touche('x');v('une autre touche ne ferme pas',!W.hidden);
  // 4. Pressez Entrée : la fenêtre se ferme, la descente commence
  touche('Enter');await att(100);
  v('Entrée ferme la fenêtre et lance la descente',W.hidden&&(G.niv===niv0+1||!!FORAGE),'niv '+G.niv);
  // 5. avec la touche 5
  if(FORAGE){skipForage();await att(800);}
  G.niv=1;F.descendre(1);await att(200);touche('5');touche('5');await att(100);
  v('la touche 5 marche aussi',W.hidden);
  if(FORAGE){skipForage();await att(800);}
  // 6. les essais (MUET) n'ouvrent pas la fenêtre
  G.niv=1;MUET=true;F.descendre(1);MUET=false;
  v('MUET : pas de fenêtre, la descente se fait',W.hidden&&G.niv===2,'niv '+G.niv);
  if(FORAGE){skipForage();await att(500);}
  return '\n'+out.join('\n');
})()
