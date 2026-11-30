NP.module('rapport',function(NP,ET,ACC){
const mBase=NP.m.base,mSons=NP.m.sons;
Object.assign(NP.m.rapport,{rapportOuvre,rapportFerme});
/* RAPPORT DE MISSION DE FIN DE NIVEAU (chantier « Fin de niveau », 30 novembre 2026 ; claude/refonte-remarques.md).
   – Avant la cinématique de forage, une fenêtre s'ouvre au centre de l'écran : le rapport puis l'accusé de l'origine défilent
     caractère par caractère, rapidement.
   – En dessous : « Pressez Entrée » (la touche 5 marche aussi, le clic aussi). Pendant le défilement, Entrée ou 5 affiche tout d'un coup.
   – Après l'appui, la fenêtre se ferme et `suite` (la séquence de forage et le mini-jeu) commence.
   – Mouvement réduit : le texte arrive entier ; il faut toujours presser Entrée. Les essais (MUET) ne l'ouvrent pas (14b, descendre). */
const VIT=160;   // caractères par seconde
const R={txt:'',t0:0,n:0,fin:true,raf:0,suite:null};
const el=()=>mBase.$('rapportWin');
function rendu(){mBase.$('rpTxt').textContent=R.txt.slice(0,R.n);const p=mBase.$('rpTxt');p.scrollTop=p.scrollHeight;}
function fige(){R.fin=true;R.n=R.txt.length;cancelAnimationFrame(R.raf);rendu();mBase.$('rpGo').hidden=false;mBase.$('rpGo').focus();}
function pas(now){if(R.fin)return;const n=Math.min(R.txt.length,Math.floor((now-R.t0)/1000*VIT));
  if(n>R.n&&Math.random()<.15)mSons.SFX.bip();R.n=n;if(n>=R.txt.length)return fige();rendu();R.raf=requestAnimationFrame(pas);}
// R = {r : lignes du rapport, a : lignes de l'accusé} (rapportMission, 14l) ; suite : ce qui commence après « Pressez Entrée »
function rapportOuvre(rap,suite){const W=el();if(!W||!rap)return false;cancelAnimationFrame(R.raf);
  R.txt=rap.r.concat(['',...rap.a]).join('\n');R.n=0;R.fin=false;R.t0=performance.now();R.suite=suite;
  mBase.$('rpTxt').textContent='';mBase.$('rpGo').hidden=true;W.hidden=false;W.focus();
  if(mBase.reduced){fige();return true;}R.raf=requestAnimationFrame(pas);return true;}
function rapportFerme(){if(!R.fin)return fige();const W=el();W.hidden=true;const s=R.suite;R.suite=null;R.txt='';if(s)s();}
window.addEventListener('keydown',ev=>{if(el().hidden)return;ev.preventDefault();ev.stopImmediatePropagation();
  if(ev.repeat)return;if(ev.key==='Enter'||ev.key==='5'||ev.code==='Numpad5')rapportFerme();},true);
mBase.$('rpGo').onclick=rapportFerme;
return {rapportOuvre,rapportFerme,rapportEtat:()=>({ouverte:!el().hidden,fin:R.fin,n:R.n,total:R.txt.length})};
});
