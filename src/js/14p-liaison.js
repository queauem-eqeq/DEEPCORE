NP.module('liaison',function(NP,ET,ACC){
const mBase=NP.m.base,mSons=NP.m.sons;
Object.assign(NP.m.liaison,{liaisonOuvre,liaisonFerme});
/* FENÊTRE DE LIAISON AU NOYAU (chantier Terminaux, 30 novembre 2026 ; claude/refonte-remarques.md, « Tentative de connexion du noyau »).
   – Ouverture : automatique, à la première ouverture d'un terminal ou d'une antenne (07i, termLiaison). Elle s'ouvre par-dessus toutes
     les autres fenêtres, à cheval sur la Vue. Ni bouton ni mention dans le menu du terminal.
   – Déroulement : le texte (arc de l'éveil, TEXTES_LIAISON) défile caractère par caractère ; des parasites de cryptage passent
     (caractères ░▒▓█ au bout de la ligne, parfois une ligne entière brouillée un instant).
   – Fin : après la dernière ligne (l'analyse de la foreuse), le texte se fige.
   – Pendant le défilement, on la déplace (barre de titre) mais on ne la ferme pas ; une fois figée, FERMER (ou Échap quand elle a le
     focus) la ferme. Tant qu'on ne l'a pas fermée, elle reste visible par-dessus le menu du terminal, le FABLAB et le reste.
   – Mouvement réduit : le texte arrive entier, sans parasites. Les essais (MUET) aussi. */
const VIT=70;            // caractères par seconde
const BRUIT='░▒▓█#%&/\\<>';
const L={txt:null,t0:0,n:0,fin:true,raf:0,brouille:-1,brUntil:0};
const el=()=>mBase.$('liaisonWin');
const total=()=>L.txt.reduce((a,l)=>a+l.length+1,0);
function rendu(now){const W=el();if(!W||!L.txt)return;const pre=mBase.$('lsTxt');let reste=L.n,h='';
  for(let k=0;k<L.txt.length&&reste>0;k++){const l=L.txt[k],m=Math.min(l.length,reste);reste-=l.length+1;
    let s=l.slice(0,m);
    // ligne brouillée un instant : même longueur, caractères de bruit
    if(!L.fin&&k===L.brouille&&now<L.brUntil)s=s.replace(/\S/g,()=>BRUIT[(Math.random()*BRUIT.length)|0]);
    // queue de parasites au bout de la ligne en cours
    if(!L.fin&&m<l.length&&reste<=0&&Math.random()<.5)s+=BRUIT[(Math.random()*BRUIT.length)|0];
    h+=(k?'\n':'')+s;}
  pre.textContent=h;pre.scrollTop=pre.scrollHeight;}
function pas(now){if(!L.txt)return;const n=Math.min(total(),Math.floor((now-L.t0)/1000*VIT));
  if(n>L.n&&Math.random()<.25)mSons.SFX.bip();
  if(Math.random()<.01){let r=n,k=0;for(;k<L.txt.length;k++){r-=L.txt[k].length+1;if(r<0)break;}L.brouille=Math.max(0,k-1-((Math.random()*2)|0));L.brUntil=now+120;}
  L.n=n;if(n>=total())return fige();rendu(now);L.raf=requestAnimationFrame(pas);}
function fige(){L.fin=true;L.n=total();cancelAnimationFrame(L.raf);rendu(performance.now());
  const b=mBase.$('lsClose');b.disabled=false;b.textContent='FERMER';el().classList.add('fige');}
// place la fenêtre à cheval sur le bord droit de la Vue, vers le haut (la première fois ; ensuite là où le joueur l'a laissée)
function place(){const W=el(),v=mBase.$('view').getBoundingClientRect(),w=W.offsetWidth,h=W.offsetHeight;
  if(W.dataset.bouge)return;const x=Math.max(8,Math.min(innerWidth-w-8,v.right-w*.6)),y=Math.max(8,Math.min(innerHeight-h-8,v.top+40));
  W.style.left=x+'px';W.style.top=y+'px';}
function liaisonOuvre(lignes){const W=el();if(!W)return;cancelAnimationFrame(L.raf);
  L.txt=lignes.slice();L.n=0;L.fin=false;L.t0=performance.now();L.brouille=-1;
  const b=mBase.$('lsClose');b.disabled=true;b.textContent='TRANSMISSION…';W.classList.remove('fige');
  mBase.$('lsTitre').textContent='LIAISON AU NOYAU';W.hidden=false;place();
  if(mBase.reduced||ET.MUET)return fige();L.raf=requestAnimationFrame(pas);}
function liaisonFerme(){if(!L.fin)return false;const W=el();if(W)W.hidden=true;L.txt=null;return true;}
// fermeture : seulement une fois figée
mBase.$('lsClose').onclick=liaisonFerme;
el().addEventListener('keydown',ev=>{if(ev.key==='Escape'&&L.fin){ev.preventDefault();ev.stopPropagation();liaisonFerme();}});
// déplacement par la barre de titre, pendant le défilement comme après
{const bar=mBase.$('lsBar');let d=null;
  bar.addEventListener('pointerdown',ev=>{if(ev.target.closest('button'))return;const r=el().getBoundingClientRect();d={dx:ev.clientX-r.left,dy:ev.clientY-r.top};
    bar.setPointerCapture(ev.pointerId);ev.preventDefault();});
  bar.addEventListener('pointermove',ev=>{if(!d)return;const W=el(),x=Math.max(0,Math.min(innerWidth-W.offsetWidth,ev.clientX-d.dx)),
    y=Math.max(0,Math.min(innerHeight-W.offsetHeight,ev.clientY-d.dy));W.style.left=x+'px';W.style.top=y+'px';W.dataset.bouge=1;});
  bar.addEventListener('pointerup',()=>{d=null;});}
return {liaisonOuvre,liaisonFerme,liaisonFige:()=>{if(L.txt&&!L.fin)fige();},LIAISON_VIT:VIT,liaisonEtat:()=>({ouverte:!el().hidden,fin:L.fin,n:L.n,total:L.txt?total():0})};
});
