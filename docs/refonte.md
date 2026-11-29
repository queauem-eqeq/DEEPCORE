# Refonte du moteur (commencée le 29 novembre 2026)

Décision du joueur : repartir sur un moteur neuf, sur une branche à part, en y reportant les mécaniques ; les remarques « modifs TODO »
(`claude/refonte-remarques.md` dans le projet) sont intégrées au fil de l'eau. Le tri de ce qu'on garde est dans `claude/refonte-tri.md`.
**Ce document dit où en est le chantier : le mettre à jour à chaque étape.**

## Le nouveau moteur, en cinq règles

1. **Un seul nom global : `NP`** (`00a-noyau.js`). Chaque fichier de `src/js` est un module fermé :
   `NP.module('nom', function(NP, ET, ACC){ … return {ce qu'il offre}; })`. Un nom d'un autre fichier se lit par son module
   (`mBase.idx`) ; les besoins sont déclarés en tête de fichier. Offrir deux fois le même nom arrête le chargement avec un message
   (avant : la seconde définition écrasait la première en silence, comme `termData`).
2. **Un état unique : `ET`** (`NP.etat`). Tout ce qui change en cours de route y vit (`ET.G` est la partie, `ET.W`, `ET.GEN`…).
   Les modules sont scellés à la fin du chargement (`NP.fin`, `99-fin.js`) : rien d'autre ne peut changer.
3. **Des points d'accroche déclarés : `ACC`**. Une fonction qu'un autre module ou un outil a le droit de remplacer ou d'envelopper
   (`ACC.render`, `ACC.side`, `ACC.etape`…) est listée en tête de son module. En déclarer une : `outils/refonte/accrocher.js`.
4. **Un niveau = une ligne de données** (`NIVEAUX`, `00-base.js`) : recette, taille, **briques** de génération, **mécaniques**.
   La carte se fait en deux temps : génération commune (recette + menu Monde), puis surcouche du niveau, brique par brique, chacune
   contrôlée et refaite si elle rate (`briquesJoue`). Le moteur demande `mecaActive('ferrailleurs')`, jamais « est-on au niveau 1 ? ».
5. **Une partie enregistrée porte un numéro de version** (`G.ver`, `SAUVE_VERSION`). Une partie à jour est reprise telle quelle à chaque
   publication ; une plus ancienne passe une seule fois par `SAUVE_CONV` (`15-intro.js`).

**Mode d'essai** : dans un navigateur piloté par les outils (ou avec `?essai` dans l'adresse), `NP.exposer()` rend les noms lisibles
dans la page, pour que `outils/scripts/*.js` et le banc marchent comme avant. En jeu, rien n'est exposé.
Interrupteurs du moteur pour les mesures, **tous déclarés dans `00-base.js`** (une phrase chacun) : `ET.MUET` (ni dessin ni effets), `ET.SANS_FIN`
(pas d'écran de fin), `ET.SANS_VAISSEAU`, `ET.DECOR_OFF`, `ET.FG_ROCHE_OFF` (dessin direct, sans cache). Un nouvel interrupteur s'ajoute là.

## Fait

| Étape | Preuve |
|---|---|
| 39 fichiers portés en modules fermés (1 563 noms globaux → 1), 162 variables dans `ET` | empreinte identique, tous les essais |
| Doublons morts des terminaux retirés ; variables `sx`, `sy` non déclarées de la génération corrigées | empreinte identique |
| Table des niveaux : briques `fosses-epaves`, `butin-epaves`, `fablab-garanti` ; mécaniques `ferrailleurs`, `recit-astroport`, `registre-port`, `rapport-mission` | `test-niveaux.js` |
| Partie enregistrée versionnée, conversions rangées dans `SAUVE_CONV` | `test-niveaux.js` |
| Banc et outils de mesure rebranchés sur des accroches déclarées ; `animation_cavernes.py` écoute `ACC.etape` au lieu de réécrire `07e` | outils relancés |
| `verifier.py` : un essai qui plante compte comme un échec (il passait pour réussi ; `test-ennemis` plantait ainsi depuis avant la refonte) | |
| **Tir** (modifs TODO) : canon portée 8, 1 Matière par tir, 10 Matière au départ, plafond de 300 appliqué | `test-tir.js` |
| **Tir, fin** : le tir se voit résolu avant que quiconque ne bouge — image figée pendant le vol du projectile, et le temps d'un trait ennemi vu (`vueGel`, 10-rendu) ; logique inchangée | `test-tir.js`, empreinte identique |
| **Restes morts** : cri d'alerte, poison de la foreuse, commentaires de la purge, compteur `TIR_STATS` retirés (la glu de l'Englueur reste) ; interrupteurs d'essai réunis dans `00-base` ; partie enregistrée en version 3 | empreinte identique, tous les essais |
| **Données à part du code** : cinq fichiers `d-*.js` ; réglages du joueur versionnés, un seul ordre de priorité, fin de `BEST_CODE_LE` | `test-reglages.js`, empreinte identique |

## Reste à faire (une conversation par ligne, dans cet ordre)

1. **Lab** : la liste des briques et des mécaniques du niveau, activables et réglables (fenêtre LIFE) ; Lab isolé dans son module.
   Cadrage du 29 novembre 2026 (16 h 35) avec le joueur :
   - LIFE, par niveau : budget et groupes, artefacts (déjà là), puis **Briques**, **Mécaniques**, **Histoire** (trois titres séparés).
   - **Histoire** = les contenus narratifs du niveau, aujourd'hui rangés à tort avec les mécaniques : `recit-astroport` (journal de
     la foreuse) et `registre-port` (un terminal liste les unités précédentes).
   - **Modules** : ils restent affectés à un niveau depuis leur page (chantier suivant) ; LIFE n'affiche qu'un rappel du nombre
     (décidé). Une brique n'est pas un module : étape de génération écrite dans le code, que LIFE active et règle.
   - **À confirmer en ouvrant le chantier** (idée du joueur, pas encore validée noir sur blanc) : `fablab-garanti` et
     `rapport-mission` deviennent des **règles de base de tous les niveaux** et sortent de la ligne du niveau 1 ; le texte du rapport
     reste propre à chaque niveau. Le niveau 1 garderait : briques `fosses-epaves`, `butin-epaves` ; mécanique `ferrailleurs`.
2. **Lab → Modules** (modifs TODO) : sélecteur de niveau, modules affectés à un niveau, bouton Supprimer, antenne extérieure.
3. **Terminaux** (modifs TODO) : fenêtre de connexion au noyau, ÉVEIL, réseau local, encodage « blueprint ou 3 hacks », antenne portée 8.
4. **Menu Monde** (modifs TODO) : niveau, recette, archétypes, preset, réglages ; le niveau N tiré parmi ses presets.
5. **Niveau 1** (modifs TODO) : proportions, rôle « ferrailleur » de groupe, dépôt, trieuse, zones de surveillance, cavernes jamais
   vides. Chacun est une **brique** ou une **mécanique** nouvelle, citée dans la ligne du niveau 1.
6. **Fin de niveau** (modifs TODO) : rapport de mission qui défile, « Pressez Entrée ».
7. **Rendu en couches** conçues avec leur cache ; génération découpée en étapes nommées (les accroches de `animation_niveau.py`
    deviendront des `ACC.etape`).
9. Niveaux 2 et 3 en lignes de données complètes, puis jusqu'aux 10 de l'histoire.

## Les données à part du code (chantier 3)

Les tables du jeu sont dans cinq fichiers de données, `src/js/d-*.js`, qui ne contiennent **aucune règle et aucun appel au moteur** :

| Fichier | Module | Ce qu'il contient |
|---|---|---|
| `d-niveaux.js` | `dNiveaux` | `REGLES` (les règles chiffrées), `NIVEAUX` (un niveau = une ligne), `SIZES` |
| `d-especes.js` | `dEspeces` | `SPECIES` (la Puce), `BEASTS` (stats et dessins des robots) |
| `d-recettes.js` | `dRecettes` | `RECETTES` et leurs réglages, `AMB_MONDE`, `AMBIANCES` (archétypes), libellés du menu Monde |
| `d-groupes.js` | `dGroupes` | `GROUPES_DEPART`, `BUDGET_DEF`, styles de patrouille, lieux, rôles |
| `d-objets.js` | `dObjets` | `ITEMS` (tous les objets), `ITEM_VAL_DEF`, `FAB_PRIX`, `DROPS_DEF`, `CONSO`, butin, Sonar, `HACKS`, armes de tir |

- Le moteur les lit par leur module (`mDEspeces.BEASTS`) ; dans les scripts d'essai, les noms restent nus (`BEASTS`).
- Une donnée peut lire une autre donnée (`mDNiveaux.REGLES`) et le nom de l'unité (`ET.NOM_FOREUSE`, pour les textes) ; rien d'autre :
  `verifier.py` le contrôle. Les petites formules d'un objet ou d'un hack (`plein`, `mod`, `eff`) y restent tant qu'elles ne lisent
  que leurs arguments ; un effet qui appelle le moteur se pose dans le code (le fumigène, `14-inventaire.js`).
- **Ajouter une espèce, un objet, une recette, un groupe ou un niveau = ajouter une entrée dans son fichier de données.** Les règles
  d'avant tiennent : une espèce s'ajoute à la fin de `BEASTS`, une clé ne se renomme pas.
- `outils/refonte/deplacer.js` déplace une table d'un module vers un fichier de données et réécrit toutes ses lectures.
- Restent dans le moteur, à sortir quand on y touchera : les motifs des tuiles (`PAT`, 03), les machines (07f), les artefacts (07c),
  les textes (14j) et la banque de modules (14f).

**Réglages du joueur** (`00r-reglages-joueur.js`) : un seul ordre de priorité (données, puis réglages enregistrés), un numéro de
version (`REGL_VERSION`, conversions dans `REGL_CONV`, déclarées par `reglConv` dans le module qui lit le réglage), et pour les stats
et les objets une reprise valeur par valeur (`reglFusion`) : le réglage du joueur tient tant que le code n'a pas changé cette
valeur-là depuis. Les migrations au cas par cas (`BEST_CODE_LE`, `np-best-le`, `np-mig`, `np-mig-pow`, `np-mondes-v`, `canon8`) sont
devenues la conversion depuis la version 0. **Quand la forme d'un réglage change : avancer `REGL_VERSION` et ajouter la conversion.**
Bestiaire, objets, groupes et presets passent par là ; palettes, tuiles, artefacts, modules et génération n'ont jamais eu de
conversion et gardent leur lecture directe : ils y entreront le jour où leur forme changera (`reglLocal` / `reglEcrit`).

## Outils de la refonte (`outils/refonte/`)

- `porter.js` : a porté les scripts globaux en modules (usage unique, gardé pour mémoire ; `manifeste.json` : ce que chaque module offre).
- `accrocher.js src/js nom…` : fait d'une fonction un point d'accroche (`ACC.nom`), partout où elle est appelée.
- `analyse.js` : recense les noms d'un dossier de scripts globaux (sert sur une ancienne branche).
