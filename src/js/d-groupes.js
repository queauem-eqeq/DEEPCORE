/* DONNÉES — les groupes de départ (GROUPES_DEPART, ceux du joueur), les budgets de menace, les styles de patrouille, les lieux et les rôles.
   Rien que des tables : aucune règle du jeu, aucun appel au moteur (contrôlé par outils/verifier.py). Une donnée peut lire une
   autre donnée (mD…) et le nom de l'unité (ET.NOM_FOREUSE). Les réglages du joueur passent par-dessus : 00r-reglages-joueur.js.
   Voir docs/refonte.md, « Les données à part du code ». */
NP.module('dGroupes',function(NP,ET,ACC){
const PATS=[['errance','Errance'],['voyage','Voyage en bande'],['ronde','Ronde'],['territoire','Territoire'],['sentinelle','Sentinelle'],['affut','Affût'],['navette','Navette'],['garde','Garde']];
const LIEUX=[['ext','Extérieur'],['bati','Bâti'],['tunnel','Tunnels']];
const GR_ROLES=['ferraille'];
// Lab → Groupes, réglage du rôle (28 novembre 2026). « aucun » : ennemi ordinaire, même pour un groupe de l'Astroport.
const GR_ROLES_UI=[['aucun','Aucun'],['ferraille','Ferraille (à l’ouvrage)']];
const GR_ASTRO=[];
const BUDGET_DEF={1:40,2:38,3:45},BUDGET2={1:BUDGET_DEF[1]/80,2:.4,3:.4};
const GROUPES_DEPART={budget:BUDGET_DEF[1],v:2,pente:20,astro:1,budget2:1,
  niv:{1:{budget:40,part:{bati:50,ext:50,tunnel:0},gr:["Ferailleurs","Crabots","Ferrail-soud"]},
    2:{budget:38,part:{bati:18,ext:80,tunnel:2},gr:["Ferailleurs","Crabots","Ferrail-soud"]},
    3:{budget:45,part:{bati:60,ext:35,tunnel:5},gr:["Ferailleurs","Crabots","Ferrail-soud"]}},liste:[
  {"cout":3,"f":2,"lieux":["ext"],"m":[{"k":"cafar","max":3,"min":3}],"n":"Ferailleurs","on":1,"pats":["voyage"],"role":"ferraille"},
  {"cout":6,"f":1,"lieux":["bati","tunnel"],"m":[{"k":"crabos","max":4,"min":2},{"k":"paralyzor","max":1,"min":1}],"n":"Crabots","on":1,"pats":["garde","voyage"],"role":""},
  {"cout":4,"f":1,"lieux":["ext"],"m":[{"k":"cafar","max":3,"min":3},{"k":"soudeur","max":1,"min":1}],"n":"Ferrail-soud","on":1,"pats":["voyage"],"role":"ferraille"}]};
return {PATS,LIEUX,GR_ROLES,GR_ROLES_UI,GR_ASTRO,BUDGET_DEF,BUDGET2,GROUPES_DEPART};
});
