NP.module('editeurTuiles',function(NP,ET,ACC){
Object.assign(NP.m.editeurTuiles,{curBg,tileBg,drawThumb,drawCurList,drawInks,drawCurEd,drawCurPrev,tileChanged,curPaint,curPipette,curRemplace,openCur,closeCur});
const mTuilesEditables=NP.m.tuilesEditables,mBase=NP.m.base,mReglages=NP.m.reglages,mRendu=NP.m.rendu,mSouris=NP.m.souris;
/* ---------- Tile editor ---------- */
ET.edKey='cursor',ET.edInk='3',ET.symH=false,ET.symV=false,ET.curDown=null,ET.edPip=false;
const TERRAIN=new Set(mTuilesEditables.TILE_LIST[2][1].map(([k])=>k));
const tileName=k=>{for(const [,l] of mTuilesEditables.TILE_LIST)for(const [kk,n] of l)if(kk===k)return n;return k;};
const tileImg=k=>k==='cursor'?ET.CURT:ET.TL[k];
function curBg(x,w,h){x.imageSmoothingEnabled=false;x.globalAlpha=1;x.fillStyle='#020605';x.fillRect(0,0,w,h);x.globalAlpha=.08;
  x.fillStyle=ET.PAL['3'];x.fillRect(0,0,w,h);x.globalAlpha=1;}
// fond d'aperçu : sol pour la foreuse, la faune, les objets et le viseur ; fond nu pour le terrain
function tileBg(x,k,px,py,sz){if(!TERRAIN.has(k)){x.globalAlpha=.6;x.drawImage(ET.TL.ground0,px,py,sz,sz);x.globalAlpha=1;}}
function drawThumb(c,k){const x=c.getContext('2d'),[w,h]=mTuilesEditables.tileDim(k),sc=48/Math.max(w,h),dw=w*sc,dh=h*sc;curBg(x,48,48);tileBg(x,k,0,0,48);
  x.drawImage(tileImg(k),(48-dw)/2,(48-dh)/2,dw,dh);}
function drawCurList(){mBase.$('curList').innerHTML=mTuilesEditables.TILE_LIST.map(([g,l])=>`<div class="tgrp"><h3>${g}</h3><div class="cur-list">${l.map(([k,n])=>`<button data-k="${k}" aria-pressed="${k===ET.edKey}" aria-label="Tuile ${n}"><canvas width="48" height="48"></canvas>${n}</button>`).join('')}</div></div>`).join('');
  mBase.$('curList').querySelectorAll('button[data-k]').forEach(b=>drawThumb(b.querySelector('canvas'),b.dataset.k));}
function drawInks(){mBase.$('curInks').querySelectorAll('button[data-ink]').forEach(b=>{const i=b.querySelector('i');if(b.dataset.ink!=='.')i.style.background=mTuilesEditables.inkCol(b.dataset.ink);});}
const edPs=k=>mTuilesEditables.tileDim(k)[0]>16?4:16;   // taille d'un pixel dans l'éditeur
function drawCurEd(){const cv=mBase.$('curEd'),[w,h]=mTuilesEditables.tileDim(ET.edKey),ps=edPs(ET.edKey);if(cv.width!==w*ps||cv.height!==h*ps){cv.width=w*ps;
  cv.height=h*ps;}cv.style.width=w*ps+'px';
  // sans « · retouchée » (22 novembre 2026)
  const x=cv.getContext('2d'),r=mReglages.rowsOf(ET.edKey);x.imageSmoothingEnabled=false;mBase.$('edName').textContent=tileName(ET.edKey);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const ch=r[j][i];x.fillStyle=ch==='.'?((i+j)%2?'#07100e':'#0b1714'):mTuilesEditables.inkCol(ch)||'#0b1714';
    x.fillRect(i*ps,j*ps,ps,ps);
    if(ch==='0'){const m=Math.max(1,ps>>2);x.fillStyle='#3a5a55';x.fillRect(i*ps+(ps>>1)-m/2,j*ps+(ps>>1)-m/2,m,m);}}
  if(ps>=8){x.fillStyle='rgba(255,255,255,.07)';for(let k=1;k<w;k++)x.fillRect(k*ps,0,1,h*ps);for(let k=1;k<h;k++)x.fillRect(0,k*ps,w*ps,1);}
  // limites des cases
  else{x.fillStyle='rgba(255,255,255,.12)';for(let k=16;k<w;k+=16)x.fillRect(k*ps,0,1,h*ps);for(let k=16;k<h;k+=16)x.fillRect(0,k*ps,w*ps,1);}
  x.fillStyle='rgba(255,165,58,.35)';x.fillRect(w*ps/2,0,1,h*ps);x.fillRect(0,h*ps/2,w*ps,1);}
function drawCurPrev(){const x=mBase.$('curPrev').getContext('2d'),k=ET.edKey,img=tileImg(k);curBg(x,256,96);
  if(k==='ship'){for(let j=0;j<3;j++)for(let i=0;i<8;i++){x.globalAlpha=.6;x.drawImage(ET.TL.ground0,i*32,j*32,32,32);}x.globalAlpha=1;
    x.drawImage(img,8,0,80,96);x.drawImage(img,128,8,66,80);return;}
  tileBg(x,k,0,0,96);x.drawImage(img,0,0,96,96);          // grand format, pixels visibles
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){const px=112+i*32,py=j*32;
    if(TERRAIN.has(k))x.drawImage(img,px,py,32,32);       // terrain : pavage pour juger les raccords
    else{x.globalAlpha=.6;x.drawImage(ET.TL.ground0,px,py,32,32);x.globalAlpha=1;if((i+j)%2===1)x.drawImage(img,px,py,32,32);}}}
function tileChanged(){if(ET.TILE_OV[ET.edKey])mTuilesEditables.saveTiles();else mTuilesEditables.saveTiles();mTuilesEditables.rebuildTile(ET.edKey);drawCurEd();drawCurPrev();
  const b=mBase.$('curList').querySelector(`button[data-k="${ET.edKey}"]`);if(b)drawThumb(b.querySelector('canvas'),ET.edKey);mRendu.render();}
function curPaint(ev){const [w,h]=mTuilesEditables.tileDim(ET.edKey),r=mBase.$('curEd').getBoundingClientRect(),px=Math.floor((ev.clientX-r.left)/r.width*w),
  py=Math.floor((ev.clientY-r.top)/r.height*h);
  if(px<0||py<0||px>=w||py>=h)return;const rows=mReglages.rowsOf(ET.edKey).map(l=>[...l]);
  const pts=[[px,py]];if(ET.symH)pts.push([w-1-px,py]);if(ET.symV)pts.push([px,h-1-py]);if(ET.symH&&ET.symV)pts.push([w-1-px,h-1-py]);let ch=false;
  for(const [a,b] of pts)if(rows[b][a]!==ET.curDown){rows[b][a]=ET.curDown;ch=true;}
  if(ch){ET.TILE_OV[ET.edKey]=rows.map(l=>l.join(''));tileChanged();}}
/* Pipette de remplacement (24 novembre 2026) : la couleur choisie + la pipette + un clic dans la tuile. Tous les pixels de la
   couleur cliquée prennent la couleur choisie (le transparent compte comme une couleur, dans les deux sens). La pipette se
   désarme après un remplacement : un clic de trop ne repeint pas toute la tuile. */
function curPipette(on){ET.edPip=!!on;mBase.$('curPip').setAttribute('aria-pressed',ET.edPip);mBase.$('curEd').classList.toggle('pip',ET.edPip);}
function curRemplace(ev){const [w,h]=mTuilesEditables.tileDim(ET.edKey),r=mBase.$('curEd').getBoundingClientRect(),px=Math.floor((ev.clientX-r.left)/r.width*w),
  py=Math.floor((ev.clientY-r.top)/r.height*h);if(px<0||py<0||px>=w||py>=h)return;
  const rows=mReglages.rowsOf(ET.edKey),de=rows[py][px];curPipette(false);if(de===ET.edInk)return;
  ET.TILE_OV[ET.edKey]=rows.map(l=>l.split(de).join(ET.edInk));tileChanged();}
function openCur(){if(ET.TRAV)mSouris.stopTravel();drawInks();drawCurList();drawCurEd();drawCurPrev();mBase.$('viseurs').hidden=false;mBase.$('curClose').focus();}
function closeCur(){curPipette(false);mBase.$('viseurs').hidden=true;mBase.$('curBtn').focus();mRendu.render();}
mBase.$('curBtn').onclick=openCur;mBase.$('curClose').onclick=closeCur;
mBase.$('viseurs').addEventListener('click',e=>{if(e.target===mBase.$('viseurs'))closeCur();});
mBase.$('curList').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;ET.edKey=b.dataset.k;
  mBase.$('curList').querySelectorAll('button[data-k]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawCurEd();drawCurPrev();});
mBase.$('curInks').addEventListener('click',e=>{const b=e.target.closest('button[data-ink]');if(!b)return;ET.edInk=b.dataset.ink;
  mBase.$('curInks').querySelectorAll('button[data-ink]').forEach(x=>x.setAttribute('aria-pressed',x===b));});
mBase.$('symH').onclick=()=>{ET.symH=!ET.symH;mBase.$('symH').setAttribute('aria-pressed',ET.symH);};
mBase.$('symV').onclick=()=>{ET.symV=!ET.symV;mBase.$('symV').setAttribute('aria-pressed',ET.symV);};
mBase.$('curEd').addEventListener('contextmenu',e=>e.preventDefault());
mBase.$('curPip').onclick=()=>curPipette(!ET.edPip);
mBase.$('curEd').addEventListener('pointerdown',e=>{e.preventDefault();if(ET.edPip){if(e.button!==2)curRemplace(e);else curPipette(false);return;}
  mBase.$('curEd').setPointerCapture(e.pointerId);ET.curDown=e.button===2?'.':ET.edInk;curPaint(e);});
mBase.$('curEd').addEventListener('pointermove',e=>{if(ET.curDown!=null)curPaint(e);});
mBase.$('curEd').addEventListener('pointerup',()=>{ET.curDown=null;});mBase.$('curEd').addEventListener('pointercancel',()=>{ET.curDown=null;});
mBase.$('curOutline').onclick=()=>{ET.TILE_OV[ET.edKey]=mTuilesEditables.curOutline(mReglages.rowsOf(ET.edKey).map(l=>l.replace(/0/g,'.')));tileChanged();};
mBase.$('curClear').onclick=()=>{const [w,h]=mTuilesEditables.tileDim(ET.edKey);ET.TILE_OV[ET.edKey]=Array(h).fill('.'.repeat(w));tileChanged();};
mBase.$('curReset').onclick=()=>{if(ET.TILE_BASE[ET.edKey])ET.TILE_OV[ET.edKey]=ET.TILE_BASE[ET.edKey].slice();else delete ET.TILE_OV[ET.edKey];tileChanged();};
return {TERRAIN,tileName,tileImg,curBg,tileBg,drawThumb,drawCurList,drawInks,edPs,drawCurEd,drawCurPrev,tileChanged,curPaint,curPipette,curRemplace,openCur,closeCur};
});
