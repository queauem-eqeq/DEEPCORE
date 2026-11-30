/* DONNÉES — les règles chiffrées (REGLES), la table des niveaux (NIVEAUX : un niveau = une ligne) et les tailles de carte.
   Rien que des tables : aucune règle du jeu, aucun appel au moteur (contrôlé par outils/verifier.py). Une donnée peut lire une
   autre donnée (mD…) et le nom de l'unité (ET.NOM_FOREUSE). Les réglages du joueur passent par-dessus : 00r-reglages-joueur.js.
   Voir docs/refonte.md, « Les données à part du code ». */
NP.module('dNiveaux',function(NP,ET,ACC){
const REGLES={
  ENCODAGE_HACKS:50,       // terminal : % de chances que l'ENCODAGE soit un choix de 3 hacks (sinon un blueprint), tiré une fois
  ANT_PORTEE:8,            // antenne : rayon du disque mis en vue (et de la détection)
  FUEL_MAX:100,            // jauge de fuel : maximum, et plein au départ
  FUEL_BAISSE_BAT:12,      // −1 de fuel tous les 12 battements, en permanence
  SEC_PERTE_BAT:5,         // à sec : −1 de vie tous les 5 battements
  FUEL_ALERTE:.25,         // alerte (jauge, journal, fin du repos) sous 25 % du maximum
  FUEL_ECLATS:[0,15,20,25],// éclats de métal ramassés : fuel selon la densité (petits, moyens, gros)
  FUEL_GISEMENTS:4,        // gisements d'éclats de métal par carte, quelle que soit sa taille
  FUEL_CELLULE:30,         // cellule de fuel (consommable)
  FUEL_DESCENTE:30,        // chaque descente rend du fuel
  VIE_MARCHE_BAT:20,       // +1 de vie tous les 20 battements en marche (même en combat)
  VIE_REPOS_BAT:4,         // +1 de vie tous les 4 battements au repos (à l'arrêt, un tour passé)
  REPOS_MAX:600,           // bouton REPOS : garde-fou, battements d'affilée au plus
  REPARO_POIDS:2,          // réparobots dans le butin (poids parmi les capsules ; 5 jusqu'au 28 novembre 2026)
  FORAGE_ENERGIE:5,        // énergie d'un coup de foreuse sur la roche (10 jusqu'au 28 novembre 2026)
  COURSE_ENERGIE:5,        // énergie d'un pas de course
  MODULE_VIE_MAX:10,       // Module de puissance : vie maximale en plus (la vie courante monte d'autant)
  SYMB_VIE:2,              // hack SYMBIOSE : récupération de vie multipliée
  SYMB_FUEL:1.5,           // hack SYMBIOSE : baisse du fuel multipliée
  MATIERE_MAX:300,         // plafond de la réserve de Matière (affiché depuis le 29 novembre 2026, appliqué à la refonte)
  MATIERE_DEPART:10,       // Matière au début d'une partie
  TIR_MATIERE:1,           // Matière brûlée par un tir, en plus de l'énergie
};
// Taille de la carte : réglage « Taille » de Génération, de 1 à 5 ; 4 = la taille d'origine (96 × 64)
const SIZES=[null,[32,22],[48,32],[72,48],[96,64],[144,96]];
const NIVEAUX=[null,
  {recette:'atterrissage',part:{ext:75,bati:20,tunnel:5},taille:4,nom:'Astroport',
   // chaque élément avec ses chiffres réglables (fenêtre LIFE) ; FABLAB garanti et rapport de mission sont des règles de tous les niveaux
   briques:[{id:'fosses-epaves',parEpave:110,epavesMin:10,epavesMax:32},{id:'butin-epaves',eventree:80,squelette:25,boite:50}],
   mecaniques:[{id:'ferrailleurs',ouvrage:60,alerte:3,recidive:20}],
   histoire:[{id:'recit-astroport'},{id:'registre-port',lignes:6}]},
  {recette:'cavernes',part:{ext:80,bati:18,tunnel:2},taille:3,nom:'Cavernes',briques:[],mecaniques:[],histoire:[]},
  {recette:'base',part:{ext:35,bati:60,tunnel:5},taille:3,nom:'Base',briques:[],mecaniques:[],histoire:[]}];
// la descente prévue par l'histoire : 10 niveaux (Astroport → Deepcore). Les modules se cochent déjà pour chacun (Lab → Modules),
// même pour un niveau qui n'a pas encore sa ligne dans NIVEAUX.
const NIV_PREVUS=10;
return {REGLES,SIZES,NIVEAUX,NIV_PREVUS};
});
