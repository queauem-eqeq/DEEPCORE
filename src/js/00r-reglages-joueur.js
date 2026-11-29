/* RÉGLAGES DU JOUEUR, VERSIONNÉS (refonte, chantier 3, 29 novembre 2026).

   UN SEUL ORDRE DE PRIORITÉ : les fichiers de données (d-*.js) donnent les valeurs du jeu ; par-dessus viennent les réglages que le
   joueur a enregistrés (navigateur, base de l'artefact). Rien d'autre, et plus aucune date à avancer à la main.

   UN NUMÉRO DE VERSION (REGL_VERSION), comme pour la partie enregistrée (SAUVE_VERSION, 15-intro) :
   - dans le navigateur, « np-regl-v » dit à quelle version chaque partie des réglages a été écrite ({best:1, items:1…}) ;
   - dans la base de l'artefact, le document « reglages/courant » porte le champ « v ».
   Un réglage plus ancien passe UNE fois par les conversions (REGL_CONV), rangées par partie et par version, puis il est réécrit à
   la version courante. Quand la forme d'un réglage change : avancer REGL_VERSION et déclarer la conversion avec reglConv, dans le
   module qui lit ce réglage. Une conversion ne reçoit que la donnée enregistrée et rend la donnée convertie (ou null : abandonnée).

   STATS ET OBJETS, VALEUR PAR VALEUR (reglFusion) : un enregistrement garde, à côté des valeurs du joueur (val), les valeurs que le
   code avait à ce moment-là (code). À la lecture, pour chaque valeur :
   - le joueur n'y a pas touché (val = code)            → la valeur du jeu d'aujourd'hui ;
   - il l'a changée, et le code n'a pas bougé depuis     → sa valeur ;
   - il l'a changée, puis le code a changé cette valeur → la valeur du code (son réglage datait d'avant, il est abandonné).
   C'est ce qui remplace BEST_CODE_LE : un changement d'équilibrage dans le code n'est plus écrasé par un vieux réglage, et les
   réglages que le joueur a faits sur d'autres valeurs restent en place. */
NP.module('reglagesJoueur',function(NP,ET,ACC){
const REGL_VERSION=1;
const REGL_CONV={};   // REGL_CONV[partie][v] : fonction(donnée, contexte) → donnée à la version v + 1
function reglConv(partie,v,f){(REGL_CONV[partie]=REGL_CONV[partie]||{})[v]=f;}
// contexte : local (lu dans le navigateur) avec marque(clé) / oublie(clé) pour les anciens marqueurs « np-… » ; sinon le (date
// d'enregistrement du document de la base, en millisecondes)
function reglMonte(partie,donnee,v,ctx){
  for(v=v|0;v<REGL_VERSION;v++){const f=(REGL_CONV[partie]||{})[v];if(f)donnee=f(donnee,ctx||{});}
  return donnee;}
const marque=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const oublie=k=>{try{localStorage.removeItem(k);}catch(e){}};
function versLit(){try{const o=JSON.parse(localStorage.getItem('np-regl-v')||'null');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function versPose(partie){try{const o=versLit();if(o[partie]!==REGL_VERSION){o[partie]=REGL_VERSION;localStorage.setItem('np-regl-v',JSON.stringify(o));}}catch(e){}}
// lit un réglage du navigateur ; s'il date d'une version plus ancienne, il est converti et réécrit, une fois
function reglLocal(partie,cle){let d=null;
  try{d=JSON.parse(localStorage.getItem(cle)||'null');}catch(e){}
  const v=versLit()[partie]|0;
  if(v<REGL_VERSION){d=reglMonte(partie,d,v,{local:true,marque,oublie});
    try{if(d==null)localStorage.removeItem(cle);else localStorage.setItem(cle,JSON.stringify(d));}catch(e){}
    versPose(partie);}
  return d;}
function reglEcrit(partie,cle,d){try{localStorage.setItem(cle,JSON.stringify(d));}catch(e){}versPose(partie);}
// ce que le joueur a changé et que le code n'a pas changé depuis (voir en tête) ; même forme que val, sans le reste
function reglFusion(val,code,def){
  if(val!==null&&typeof val==='object'&&!Array.isArray(val)){const o={};
    for(const k of Object.keys(val)){const r=reglFusion(val[k],code==null?undefined:code[k],def==null?undefined:def[k]);if(r!==undefined)o[k]=r;}
    return o;}
  if(code===undefined)return val;        // enregistrement d'avant la version 1 (ou valeur inconnue du code d'alors) : celle du joueur
  if(val===code)return undefined;         // jamais touchée
  return code===def?val:undefined;}       // touchée : elle tient tant que le code n'a pas changé cette valeur-là
const copie=o=>JSON.parse(JSON.stringify(o));
return {REGL_VERSION,REGL_CONV,reglConv,reglMonte,reglLocal,reglEcrit,reglFusion,reglCopie:copie};
});
