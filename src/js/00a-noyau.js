/* NOYAU DES MODULES (refonte du 29 novembre 2026). Le seul nom global du jeu est NP.
   - NP.module('nom', function(NP, ET, ACC){ … return {ce que le module offre}; }) : chaque fichier est fermé sur lui-même.
     Un nom d'un autre fichier se lit par son module (mBase.idx) ; les besoins sont déclarés en tête de fichier.
   - NP.etat (ET dans les modules) : l'état unique du programme. Tout ce qui change en cours de route y vit, et nulle part ailleurs.
     ET.G est la partie en cours.
   - NP.acc (ACC) : les points d'accroche, c'est-à-dire les rares fonctions qu'un autre module prolonge.
   - Offrir deux fois le même nom est une erreur immédiate : plus de fonction écrasée sans prévenir.
   - NP.fin() scelle les modules. En mode d'essai (navigateur piloté par les outils), les noms sont aussi exposés
     dans la page pour que les scripts d'essai (outils/scripts) les lisent comme avant. */
window.NP=(function(){
  const noms=new Map();
  const NP={etat:{},acc:{},version:2,
    m:new Proxy({},{get(t,k){if(typeof k!=='string')return t[k];return t[k]||(t[k]={});}}),
    module(nom,corps){
      const m=NP.m[nom],offre=corps(NP,NP.etat,NP.acc)||{};
      for(const k of Object.keys(offre)){
        if(noms.has(k)&&noms.get(k)!==nom)throw new Error('NP : « '+k+' » est offert par '+noms.get(k)+' et par '+nom);
        noms.set(k,nom);m[k]=offre[k];}
      NP.ordre.push(nom);},
    ordre:[],departs:[],
    demarrage(f){NP.departs.push(f);},   // ce qui lance le jeu attend que tout soit chargé
    essai:!!(navigator.webdriver||/[?&]essai\b/.test(location.search)),
    fin(){
      for(const n of NP.ordre)Object.freeze(NP.m[n]);
      if(NP.essai)NP.exposer();
      for(const f of NP.departs)f();},
    exposer(){
      const def=(k,get,set)=>{try{Object.defineProperty(window,k,{get,set,configurable:true});}catch(e){}};
      for(const [k,n] of noms)def(k,()=>NP.m[n][k],()=>{throw new Error('NP : « '+k+' » est fixe (module '+n+')');});
      for(const k of Object.keys(NP.etat))def(k,()=>NP.etat[k],v=>{NP.etat[k]=v;});
      for(const k of Object.keys(NP.acc))def(k,()=>NP.acc[k],v=>{NP.acc[k]=v;});}};
  return NP;})();
