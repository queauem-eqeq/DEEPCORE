# Noyau Profond — conception : Interface et rendu

Partie du document de conception (sommaire et règles à ne pas casser : `conception.md`). Les règles telles qu'elles sont aujourd'hui ; l'historique est dans `historique.md`, les chiffres dans `mesures.md`.

## 2. Direction visuelle

- Tuiles pixel art 16 × 16, affichées en 32 × 32 ; fond quasi noir. Pas d'effet d'écran.
- **Un objet au sol ne se voit jamais sous la foreuse ni sous une créature** (24 novembre 2026) : sa tuile n'est pas dessinée, et il
  reste invisible tant que la case n'est pas libérée (créature partie ou tuée). Sous une **créature**, un petit **+ blanc de 3 × 3
  pixels de tuile** dans le coin bas droit de la case dit qu'il y a quelque chose ; **sous la foreuse, rien du tout**. La règle vaut
  aussi pour les clés au sol.
- **Palette à cinq couleurs** (trois avant), dans cet ordre dans le menu : **#1 Monde** (sol, rochers,
  montagnes), **#2 Bio**, **#3 Accent**, **#4 Danger** (lasers, dégâts, alertes : l'ancien rouge fixe), **#5 Bâti** (murs, sols,
  portes et piliers des bâtiments, pour que l'intérieur ne se confonde plus avec la montagne). Le blanc reste fixe. Dans le
  code les clés sont `3` monde, `2` bio, `1` accent, `4` danger, `5` bâti ; les encres `r` et `L` des tuiles se lisent en
  couleur danger, et l'encre `3` se lit en couleur bâti sur les tuiles de `BATI_TUILES` (`02-palette.js`).
- **Un visuel et un son propres à chaque objet** (26 novembre 2026, demande de l'utilisateur). Avant, le Module de puissance
  empruntait les flèches et le bruit d'analyse d'un autre objet, le Surrégime le bruit des coups critiques, le Camouflage celui
  du fumigène et le Court-circuit celui des lasers ; Surrégime et Camouflage n'avaient aucune animation. Désormais, chaque
  consommable a son animation **et** son bruit, et aucun n'est partagé avec un autre (`10-rendu.js`, `01-sons.js`) :

  | Objet | Animation | Son |
  |---|---|---|
  | Réparobots | petites croix qui montent (`soin`) | `repair` |
  | Batterie | flèches bio qui montent (`ener`) ; sur un ennemi, éclat (`flash`) | `battery` |
  | Fumigène | tuiles de nuage | `smoke` |
  | Charge sismique | explosion sur toute la zone (`boom`) + secousse | `explode` |
  | **Module de puissance** | **`boost`** : des grains d'accent tombent d'un anneau vers la case, puis son cadre s'allume | **`boost`** |
  | **Surrégime** | **`fury`** : huit dards en couleur danger battent autour de la case | **`fury`** |
  | **Camouflage optique** | **`veil`** : un rideau tramé en couleur monde descend sur la case | **`veil`** |
  | Balise | la tuile vole jusqu'à la case (`jet`) + secousse | `alarme` |
  | **Court-circuit** | **`zap`** : un éclair blanc brisé, quatre tronçons, coudes renouvelés douze fois par seconde ; sur la foreuse, deux éclairs croisent sa case | **`zap`** |
  | **Phaseur** | **`phase`** : la tuile se démonte (ou se reforme) pixel par pixel, dans un ordre fixe ; **`onde`** : deux anneaux bio s'ouvrent au départ et à l'arrivée | **`phase`** |

  Tout cela reste du pixel art strict : calé sur la grille des pixels de tuile, opaque, sans dégradé ni transparence.
  L'ordre de dissolution du phaseur est tiré **sans `Math.random`** (générateur à graine fixe, `PHASE_ORD`) : l'empreinte des
  cartes ne bouge pas. Contrôle : poser les effets avec une durée très longue et un `t0` reculé les fige à mi-course le temps
  d'une capture.
- **Réglages du joueur, versionnés** (29 novembre 2026, `00r-reglages-joueur.js`) : un seul ordre de priorité, les fichiers de
  données (`d-*.js`) puis les réglages enregistrés par le joueur. Les réglages portent un numéro de version (`REGL_VERSION` ; `np-regl-v`
  dans le navigateur, champ `v` du document `reglages/courant`) ; un plus ancien passe une fois par `REGL_CONV`.
  **Stats du bestiaire et objets, valeur par valeur** : l'enregistrement garde les valeurs du joueur (`val`) et celles du code à ce
  moment-là (`code` ; `bestiaireCode` et `itemsCode` dans la base). Une valeur que le joueur a changée tient tant que le code n'a pas
  changé cette valeur-là depuis ; sinon c'est la valeur du code. Il n'y a plus de date à avancer (`BEST_CODE_LE` a disparu) après un
  changement de stats dans le code. Essai : `test-reglages.js`.
- **Réglages du joueur adoptés le 28 novembre 2026** (base de l'artefact, enregistrés à 2 h 10) : **Braise** est la palette de départ
  (`PRESET_ACTIVE`), **toujours, sauf demande contraire** : la palette active enregistrée dans la base ne se recopie pas, et
  le jeu ne reprend plus au lancement la dernière palette choisie (ni `np-preset-active`, ni la base) : on en change en jeu ; dix dessins retouchés (bz9r, mach5, o_accu, o_batterie, o_repar, siteUnknown, vitre dans `TUILES_JOUEUR` ;
  levier, levierOn, o_camo dans `TUILES_JOUEUR_B`) ; banque de modules de départ à 13 modules (`MODULES_DEF`). Stats : `conception-faune.md`.
- **Réglages du joueur adoptés le 23 novembre 2026** : les dessins retouchés dans l'artefact (`reglages/courant`) sont recopiés dans
  `TUILES_JOUEUR` (`03-tuiles.js`) et `TUILES_JOUEUR_B` (`03b-tuiles-machines.js`) — bz6r, bz7r, mach5, robot_u, siteUnknown, niche,
  stationOff, chargeur, o_capsule, o_plan — et la palette **Désert** retouchée dans `PRESETS` ; **Désert** devient la palette de départ
  (`PRESET_ACTIVE`). La recopie **fusionne** : les tuiles déjà adoptées et absentes de la base sont gardées telles quelles.
- **Une palette par niveau** (23 novembre 2026) : à chaque niveau suivant, la palette est tirée au hasard parmi les prédéfinies (jamais la
  même deux fois de suite) ; la palette choisie par le joueur n'est pas modifiée et revient au niveau 1. Voir `conception-descente.md`.
- **Menu Palette** (24 novembre 2026, de haut en bas) : les **cinq teintes**, le **nuancier**, le **nom de la palette en cours**
  dans un champ modifiable, puis **Rétablir** et **Enregistrer**, enfin la liste des palettes. Cliquer une teinte (Bio, par
  exemple) ouvre le nuancier à sa place fixe ; choisir une couleur l'applique aussitôt ; recliquer la même teinte le referme
  (Échap aussi). Le nuancier fait **4 rangées de 16 cases**, deux fois plus petites qu'avant.
- Le nuancier se cache par l'attribut `hidden`, qu'une règle `.cgrid[hidden]{display:none}` doit rendre effective : sans elle, le
  `display:grid` de la classe l'emporte et le nuancier reste affiché, simplement inerte.
- **Le nuancier est sous les teintes, pas au-dessus** : placé au-dessus, il faisait descendre les cinq pastilles de 55 px en
  s'ouvrant ; le second clic, au même endroit, tombait sur la teinte voisine et le nuancier ne se refermait jamais.
- **Un seul ordre partout** : **#1 Monde, #2 Bâti, #3 Bio, #4 Accent, #5 Danger** — les cinq teintes du menu, les pastilles des
  palettes et les encres du Tile editor suivent le même, avec les mêmes numéros (24 novembre 2026).
- Le cadre de la teinte sélectionnée déborde de 3 px : la pastille garde cette marge à droite, sinon la colonne défilante le coupait.
- **Le nom d'une palette se modifie** : il est enregistré avec ses couleurs (`np-presets`, `{n, c}`), et les palettes relues depuis
  l'artefact sont retrouvées **par rang** et non par nom, qui n'est plus fixe.
- **Toutes les couleurs viennent de LACKING64** (lospec.com/palette-list/lacking64) : 8 palettes neuves, toutes modifiables
  (Braise, Lagon, Désert, Jungle, Améthyste, Cendre, Glacier, Magma ; Braise par défaut, la plus proche de l'ancienne
  Rouille), et le **sélecteur de teinte montre les 64 couleurs de LACKING64**. Il reste ouvert après un choix ; on le ferme
  en recliquant sur la pastille ou avec Échap. Bouton « Rétablir ». Un réglage enregistré à trois couleurs est ignoré.
- Polices : Chakra Petch (titres), JetBrains Mono (interface).
- **Les dessins par défaut sont ceux de l'utilisateur**, retouchés au Tile editor et recopiés dans le code : bloc `TUILES_JOUEUR` à la fin de `03-tuiles.js` (il passe après toutes les autres définitions) et `TUILES_JOUEUR_B` à la fin de `03b-tuiles-machines.js` pour les tuiles définies là. Dernière recopie : 22 novembre 2026, 16 h 33.

### Rendu des terrains particuliers

- **Gouffres** : fond noir ; **lèvre irrégulière couleur sol** (1 à 3 pixels, ondulation lente, petits éperons dans
  les coins) sur chaque côté qui touche le sol, pas du côté des ponts, sans rebord ambré. Sous **chaque pixel de
  bord tourné vers le nord**, **paroi en dégradé plein de 7 teintes sur 7 pixels**, de la couleur monde atténuée
  (60 %) jusqu'au noir ; rien sous les bords tournés vers le sud. L'inconnu reste en noir plat. Calculé une fois par
  planète et par palette (image de 16 pixels par case), utilisé aussi par la cinématique.
- **Texture du sol** : sur le voile de couleur monde à 8 % posé sur chaque case s'ajoutent des **nuances par
  plages** (teinte ±9°, clarté ±4,5 %, saturation ±29 %, par un bruit lisse d'une dizaine de cases) et un **grain à
  densité variable** (0 à 20 pixels par case, opacité 72 contre 20 sur 255, second bruit d'échelle 5 cases).
  Calculé une fois par planète et par palette, dans une image de 16 pixels par case ; la cinématique utilise la
  même, donc le raccord est exact. Réglage dans `SOL_REG` (`10-rendu.js`) : `teinte`, `clarte`, `satu`, `grainMax`,
  `fond`, `grain`, `echPlage`, `echGrain`. La planche `planches/sol-grain.js` sert à comparer d'autres réglages.
- **Aucune case bâtie ne porte cette texture** (sols, portes, piliers, murs, ponts de bâtiment) : fond uni à
  l'intérieur.
- **Traces de chenilles** : deux pointillés qui suivent une courbe (64 combinaisons entrée/sortie), effacement
  pixel par pixel en **10 tours** (5 étapes de deux tours ; 5 tours jusqu'au 25 novembre 2026).
- **Viseur** (curseur souris et inspection) : blanc avec contour noir automatique ; ses pixels blancs passent en
  gris quand la case est inexplorée ou hors d'atteinte.

## 9. Interface

### Bureau et fenêtres (29 novembre 2026, `14n-cadres.js`)
Tout l'écran est un fond noir où chaque fenêtre est un cadre. La tablette est mise de côté pour l'instant.

**Forme d'une fenêtre**
- Une barre de titre sur toute la largeur, avec un filet dessous.
- Un corps qui seul défile : la barre de défilement ne touche jamais le titre.

**Les fenêtres**

| Fenêtre | Contenu |
|---|---|
| **Vue** | |
| **Journal** | |
| **F467** | titre = numéro d’unité ; jauges, Stats (repliable), boutons, statuts |
| **Créatures en vue** | |
| **Carte** | niveau · profondeur · taille, la mini-carte sur toute la largeur (sans cadre intérieur), puis les deux archétypes sur une ligne |
| **Inspection** | fiche de la case visée (X, phaseur, tir, capsule), sinon de la case survolée, écrite directement dans la fenêtre |
| **Inventaire** | |
| **Lab** | petits boutons à la suite, fer à gauche : REGEN, MONDE, LIFE, Niv1-3 (couleur accent), Interface, puis les outils |
| **Palette** | |
| **Contrôles** | |
| **Options** | vide pour l'instant |

**Autres menus**
- **Lab → Interface** est une fenêtre de menu, comme Modules ou Groupes : SAVE HUD, LOAD HUD, ORIGIN HUD, PLEIN ÉCRAN.
- **F11** fait le même plein écran que le bouton.
- **Débloquer** et **Effacer** (journal de bord, essais) sont dans la fenêtre du Journal de bord, à gauche de Fermer.
- **Largeur commune** : les menus du Lab (Bestiaire, Discrétion, Tile editor, Monde, LIFE, Items, Modules, Artefacts,
  Groupes, Interface), l'Équipement, le Journal de bord et le terminal (donc Hacks et Blueprints) ont tous la largeur du
  menu Modules, 945 px.

**Manipuler une fenêtre**
- **Déplacer** : on la saisit n'importe où sur sa barre de titre.
- **Replier ou déplier** : un simple clic sur le titre (sauf la Vue).
- **Redimensionner** : par le coin bas droit.
- **Premier plan** : un clic sur une fenêtre l'y passe, toujours sous les menus.

**Disposition d'origine** (`FEN_DEFAUT`)
- C'est le HUD que le joueur a enregistré le 29 novembre 2026 à 3 h 46 (relu dans la base, `hud/joueur`), bords alignés sur 8 px.
- Pour 1920 × 1200, mise à l'échelle sur un autre écran.
- **À gauche** : F467, Créatures en vue.
- **Au centre** : Vue (977 × 840), Journal dessous.
- **Colonne de droite 1** : Contrôles (replié), Carte, Inspection.
- **Colonne de droite 2** : Options et Palette (repliés), Inventaire, Lab.

**Journal** : bouton « Ouvrir » (le journal en grand) en haut à droite, à 8 px du haut et du bord droit.

**Menus** : jamais plus de 70 % de la hauteur de l'écran ; au-delà, leur contenu défile.

**Mémoire**
- **En cours** : dès qu'on déplace, redimensionne ou replie une fenêtre, la disposition est retenue (`np-fenetres`).
- **Enregistrée** : SAVE HUD la garde à part (`np-fenetres-mienne`).
- **Retour** : LOAD HUD revient à la disposition enregistrée, ORIGIN HUD à celle d'origine.
- **Base de l'artefact** : la disposition en cours et l'enregistrée y partent aussi (`hud/joueur`), au chargement et à chaque SAVE HUD.
- **Au chargement** : la disposition en cours, sinon l'enregistrée, sinon celle d'origine.

**Contenu de F467**
- **Jauges** : Vie (bio), Énergie (blanc), Fuel (monde), Matière (accent, sur 300). Le plafond de 300 est appliqué (`matierePlus`, 29 novembre 2026).
- **Alignement** : le chiffre suit la barre ; stats et boutons sur la même largeur (480 px au plus).
- **Ligne CANON** : retirée. « TIR a-b » rejoint les stats.

**Créatures en vue** : colonnes ramenées à gauche.

**Sélecteur** : le sélecteur habituel (souris) ne fait plus défiler la vue au bord du cadre (29 novembre 2026,
`SEL_DEFILE`) ; le viseur du phaseur défile toujours.

- **« Matière {µ} »** : partout où le jeu parle de la ressource (colonne, fabricateur, journal, objets,
  inspection, sonar, Lab → Items, descente), elle s'écrit « Matière {µ} ». Le « MATIÈRE » du tableau de bord des descentes
  désigne la roche traversée (argile, filon…) et garde son nom.

- **Pas d'écran d'accueil** : la partie commence directement, foreuse dans la soute. Le son s'active à la première
  touche ou au premier clic.
- **Barres de défilement** : 4 pixels, sans fond, couleur du texte secondaire (`--dim`), plus
  claires au survol ; « thin » sous Firefox. Ne pas poser `scrollbar-width` ou `scrollbar-color` sur un élément :
  Chrome les préférerait et rendrait la barre épaisse.
- Plein écran ; colonne noire à droite. **Son haut reste fixe** : barres Vie, Énergie, Fuel, Matière,
  boutons, effets en cours et **Inventaire**. **Seul ce qui suit défile**, à la molette ou au doigt, sans barre de
  défilement. 
  Journal
  de bord sous la carte (5 lignes visibles, numéro de tour, ×N pour les répétitions). **Il défile** :
molette ou fine barre pour remonter jusqu'aux 200 derniers messages ; un nouveau message le ramène tout en bas. Un message
  trop long passe à la ligne, aligné après le numéro de tour.
  **Un bloc par tour** (26 novembre 2026) : le numéro de tour est écrit **une seule fois**, à gauche, et tous les
  événements de ce tour sont rangés à sa droite, dans l'ordre où ils sont arrivés, **sur la même ligne, séparés
  par ║**. Chaque message est une boîte en ligne : s'il ne tient pas au bout de la ligne il descend **en entier**
  sur la suivante, et il n'est coupé que s'il est à lui seul plus large que la colonne. Le séparateur est collé à
  la fin du message qu'il suit, pour ne jamais se retrouver seul en début de ligne. **Les tours passés
  s'assombrissent** avec l'âge — l'opacité perd `LOG_PAS` (0,13) par tour d'âge et ne descend pas sous `LOG_SOMBRE`
  (0,40) : le tour en cours reste franc, les anciens s'effacent sans disparaître. Chaque événement garde sa couleur
  (avertissement, information, bonne nouvelle). Mesuré sur cinq tours : 1 · 0,87 · 0,74 · 0,61 · 0,48.
- **Statistiques de la foreuse** (25 novembre 2026, rangées dans un sous-menu le 26) : sous les boutons EXPLORER et REPOS, le repli **STATS** (`#fd-stats`, ouvert la première fois, son état est retenu comme les autres replis ; **5 px** sous le bloc des boutons, comme Inventaire, Carte, Palette et Contrôles sous ce qui les précède) contient dix statistiques (`#hstats`), valeurs du moment, terrain compris, dans l'ordre **POW, EYE, DEG, PRE, DEF, CRIT, PAS, COUP, DIS, DET** (`HSTATS_ORDRE` dans `11-interface.js`, indépendant de l'ordre de la fenêtre Équipement ; VIE et ÉNER retirées le 25 novembre, les barres les donnent déjà). **Un encadré par statistique** (« VIE 100 », un espace entre le nom et la valeur), rangés à gauche, **à la ligne quand la place manque**. **Au survol** (ou au clavier) : une infobulle (`#stip`, `statInfo` dans `14-inventaire.js`) donne la **définition** et le **détail des modificateurs en cours** — base, chaque pièce d'équipement portée, bonus permanents, puis POW requis, terrain, action (forage, arrêt, course, parois) — et la valeur du moment.
- **Barres** (l'ancien Statut) : barres ASCII `█`/`░` — Vie en bio, Énergie en blanc, **Fuel** en couleur monde (28 novembre 2026,
  sous l'Énergie, même style ; **sous 25 %** la barre et le chiffre passent en rouge danger, **à sec** le chiffre devient « À SEC »
  en gras et le libellé rougit ; statuts « À SEC » et « Repos » sur la ligne des statuts) — suivies de leur valeur chiffrée. Le
  remplissage est un **calque de `█` découpé à la largeur exacte** posé sur un fond de `░`, donc juste à toute
  largeur de colonne et à toute taille de police.
- **En vue** (sous la Carte) : la fiche d'inspection de la case survolée, puis les créatures visibles (icône,
  barre de vie ASCII, colonnes TOUCHER / SUBIR colorées). Une créature **en chasse** porte un cadre couleur monde autour de son
  icône. La colonne de l'icône fait 20 px, pas 16 : le cadre déborde de 2 px de chaque côté et la colonne défilante
  (`overflow-y:auto`) lui coupait son bord gauche (24 novembre 2026).
  **Ferrailleuses (28 novembre 2026, soir)** : la liste est en deux parties — d'abord les menaces actives (ferrailleuses
  alertées comprises, avec « ALERTÉE » en accent), puis un intertitre « À L'OUVRAGE » (petites capitales, couleur atténuée, filet
  au-dessus) et les ferrailleuses indifférentes, en couleur neutre (`.an.ouvr`). Six lignes en tout ; les menaces gardent au
  moins quatre lignes quand il y a des ouvrières ; « + N autres » par partie.
- **Périmètre de découpe au sol (28 novembre 2026, soir)** : quand la foreuse est à 6 cases ou moins (`OUVR_CONTOUR`) d'une
  épave où travaille une équipe, le bord du périmètre (emprise + 3 cases) est tracé : pointillé d'un pixel de tuile (4 pleins,
  2 vides, continu d'une case à l'autre), couleur accent ; **rouge danger** quand l'équipe est en alerte ou en chasse. Opaque,
  seulement sur les cases en vue et praticables, sous les créatures (`ouvrContour`, `10-rendu.js`, appelé dans `render()` après
  le décor : hors du cache du décor, et dans l'image que `fxInstantane` fige). Rien autour d'une épave sans ouvriers.
- **Marques des ferrailleuses** : « ? » fixe en alerte ; « ! » fixe en chasse (même dessin que le « ! » du repérage) ; rien à
  l'ouvrage (on voit l'éclat de la découpe) ; en route vers le quai, la pièce portée (bloc couleur bâti cerné de noir). Fiche de
  survol, première ligne : « INDIFFÉRENT TANT QUE : PAS D'ATTAQUE, PAS D'INTRUSION DANS SON PÉRIMÈTRE. ».
- **En tête de colonne, au-dessus de Vie**  : trois lignes en capitales couleur monde, sans étiquette — `NIVEAU 2 · −1564 M · 96×64` (le niveau, sa profondeur et la taille de la carte ; la
  profondeur vaut 0 au niveau 1, puis la fin de chaque descente, les mêmes chiffres que le compteur PROFONDEUR des
  cinématiques de forage, qui part de la profondeur du niveau quitté : `profNiv`, 14b), puis l'**archétype monde** et
  l'**archétype bâti** de la carte (« Personnalisé » s'il n'y en a pas).
- **Carte** (sous-menu repliable sous l'Inventaire) : la mini-carte. Elle **s'ouvre d'elle-même en mode
  carte (M)** et se referme en sortant, sauf si elle était déjà ouverte avant.
- **Mini-carte** pleine largeur ; ennemis en points rouges ; un clic recentre la vue ; bouton maintenu + glisser =
  défilement en temps réel. Saisie à l'intérieur, le cadre suit le pointeur sans sauter ; à l'extérieur, il se
  centre d'abord sous le pointeur.
- **Tile editor, pipette de remplacement** (24 novembre 2026) : choisir une couleur, cliquer **Pipette**, puis cliquer
  dans la tuile sur la couleur à remplacer : **tous les pixels de cette couleur** prennent la couleur choisie (le
  transparent compte comme une couleur, dans les deux sens). La pipette se désarme après un remplacement ; un clic
  droit l'annule. « Rétablir » revient au dessin de référence.
- **Tile editor** (Lab) : encres sur deux lignes — les cinq couleurs de la palette (**#1 Monde, #2 Bâti, #3 Bio, #4 Accent,
  #5 Danger**, le même ordre et les mêmes numéros que le menu Palette depuis le 24 novembre 2026), puis Blanc, Noir, **Rouge fixe** (`R`, #d8180b, le même avec toutes les palettes) et Transparent.
  S'ajoute **Monde foncé** (`d`), l'encre de la roche dure (24 novembre 2026).
  Nouveaux codes de tuile : `5` (bâti), `R` (rouge fixe) et `d` (monde foncé).
- **Montagne dure** (`hardBody`) et **Crête dure** (`hardTop`) sont retouchables depuis le 24 novembre 2026 : sans retouche elles
  suivent la montagne tendre en encre foncée, avec retouche elles vivent leur vie ; le fond de crête (`hardTopBg`) suit la crête dure.
  **Rocher 3** (`rock3`) s'ajoute aux deux premiers.
- **Les barres de vie des ennemis** sont en **rouge fixe** (`ROUGE_FIXE`, #d8180b), jamais la couleur danger de la palette : elles se
  lisent pareil quelle que soit la palette (24 novembre 2026).
- **Les menus ne se sélectionnent pas** : deux clics rapides sur un titre le surlignaient en bleu (`user-select:none` sur la
  colonne ; le journal et les champs de saisie restent sélectionnables). 
- Sous **REGEN · MONDE · LIFE**, une rangée **NIV1 · NIV2 · NIV3** .
- Sous-menus repliables : **Inventaire**, **Carte**, **Lab** (Bestiaire, Groupes, Artefacts, Items, Discrétion, Tile editor, **Combat** : un lien qui ouvre le banc dans un autre onglet), **Palette**, **Contrôles** (l'aide des touches, une commande par ligne : la touche, puis ce qu'elle fait ; trois groupes : Se déplacer, Objets, Voir).

### Tablette : vue plafonnée à 21 cases (26 novembre 2026)
Sur un écran tactile sans souris, la vue montre **au plus 21 cases** sur son plus grand côté (21 = la portée de vue de la
foreuse, capteur 10, de part et d'autre) ; le petit côté en montre moins selon la forme de l'écran (iPad en paysage :
environ 19 × 15 ; en portrait : 11 × 20). Les cases sont agrandies d'un facteur entier, pour rester nettes au pixel près.
Le canevas est dessiné à la résolution de l'ordinateur puis agrandi par le navigateur : même image, trois fois moins de
calcul qu'à pleine résolution. Sur ordinateur, rien ne change (autant de cases que la fenêtre en permet). **À régler plus
tard** : le Téléobjectif (capteur 13) voit au-delà de ce qui est affiché.

### Rythme des animations et effets de surface (26 novembre 2026)
- **30 images par seconde partout** (effets, fumée, explosion, intro, descentes ; 20 du 26 au 28 novembre 2026, jugé saccadé) : `FPS` et `raf20()` dans `00-base.js`,
  au lieu du rythme du navigateur (60 ou plus). Les animations suivent l'horloge : leur durée ne change pas.
- **Sauf le combat (28 novembre 2026)** : l'élan d'un coup, la secousse et les chiffres de dégâts s'animent à
  **60 images par seconde** (`FX_VIF`, `10-rendu.js`) ; à 20, un élan de 200 ms ne faisait que 4 images et le combat
  paraissait saccadé (« le jeu rame »). La boucle repasse à 30 dès que ces effets sont finis.
- **Secousse adoucie (28 novembre 2026)** : la vue ne saute plus au hasard à chaque image ; elle oscille une fois et demie,
  en s'amortissant, dans une direction tirée une fois. Foreuse touchée : 3 px pendant 150 ms (critique : 5 px, 220 ms), au
  lieu de 5 px / 220 ms (9 px / 320 ms). Les explosions gardent leur force.
- Les coups étalés puis les attaques combinées du 28 novembre 2026 ont été **retirés** le même jour (`historique.md`) :
  tous les effets d'un tour partent ensemble, comme avant.
- **Effets de surface** : la plupart des effets (dégâts, soins, énergie, lasers, glu, braises, alertes, ondes, boost,
  fureur, voile, éclairs) se posent par-dessus le décor. Pendant qu'ils jouent, le décor n'est plus redessiné : une copie
  est recollée et seuls les effets sont repeints (`fxRapide`, `10-rendu.js`). Dès qu'un effet touche le décor (secousse,
  élan, éclair sur une bête, phaseur, sonar, balise en vol) ou que le décor s'anime seul (mine armée, balise, pont, antenne,
  rayons du Bloqueur, explosion), tout est redessiné comme avant. Contrôle : `outils/scripts/test-fx-surface.js` (chaque
  effet, image identique au pixel près entre les deux chemins).

### Décor de la vue en cache (26 novembre 2026)
Le décor (sol, roches, montagnes, murs, machines, eau, gouffres, brouillard) est gardé dans un canevas de la taille de la vue
(`decorVue`, `caseDecor`, `10-rendu.js`). À chaque rendu, chaque case enregistre ce qu'elle dessinerait ; elle n'est repeinte
que si cette liste a changé. Quand la caméra bouge, l'image est décalée et seules les cases nouvelles (et celles que le bord
coupait) sont peintes. Créatures, objets, traces, effets et curseur se dessinent par-dessus, comme avant. Si une case ne tombe
pas sur un nombre entier de pixels, le dessin se fait directement, sans cache. `DECOR_OFF = true` revient au dessin direct.
Contrôle : `outils/scripts/test-decor-cache.js` (quatre recettes, cache contre dessin direct, au pixel près).

### Plein écran (26 novembre 2026)
Bouton **PLEIN ÉCRAN** sous Niv1 · Niv2 · Niv3 : met toute la page en plein écran (Échap ou le même bouton, devenu
« QUITTER LE PLEIN ÉCRAN », pour en sortir) ; le jeu se redimensionne seul. Dans l'artefact claude.ai, le jeu est dans un
cadre : si le site hôte refuse, le journal propose d'ouvrir le jeu dans un onglet à part ou d'appuyer sur F11.

### Souris et inspection

- Le curseur système est masqué sur la carte ; le **viseur** est dessiné sur la case survolée. Dès qu'on appuie sur
  une touche, viseur, fiche et trajet disparaissent jusqu'au prochain mouvement de souris.
- **Fiche en mode viseur (28 novembre 2026)** : en inspection (X), au viseur du phaseur et à la visée d'une capsule, la
  fiche de la case visée passe dans la colonne, sous les statuts, et remplace tout ce qui suit (Stats, Inventaire,
  Carte, En vue, boutons) ; seul le pavé tactile reste. Elle n'a pas de ligne d'action au phaseur ni à la visée.
  Avant, elle disparaissait au phaseur (`busy()`). `viseCible()`, `12-souris.js`.
- **Textes des fiches (28 novembre 2026)** : relevés de F467 en jargon machine, sans règle chiffrée ni mode d'emploi
  (`TDESC`, `BEHAV`, gisements, sites, objets, clés). Les chiffres restent dans les stats (PV, DÉG, Toucher…) et dans la
  ligne d'action. Les douze espèces ont leur texte (avant, huit n'en avaient pas).
- **Survol** : fiche complète dans « En vue » — terrain et ses effets, distance, créature (état, PV, DÉG, PRE, DEF
  modifiée, durées du pas et du coup, chances Toucher / Subir, comportement), site, roche fissurée, bord indestructible, objets posés,
  « souvenir » si la case est hors de vue, et l'action du clic (« y aller · N tours », « frapper », « forer »).
- **Trajet** : le plus court chemin (Dijkstra, 8 directions, cases connues seulement, eau profonde évitée,
  créatures visibles contournées), montré par un petit rond blanc (4 × 4 pixels de tuile, opacité 70 %) au centre
  de chaque case intermédiaire.
- **Clic** : case voisine = action immédiate ; case lointaine = déplacement automatique, un pas toutes les 90 ms.
  Si la destination est une roche ou une créature, la dernière étape est un coup de foreuse.
- **Clic dans le brouillard** : une case inexplorée est une destination valide. Le trajet suppose franchissables
  les cases jamais vues et **se recalcule à chaque pas**. La foreuse ne fore jamais pendant un tel trajet : elle
  **s'arrête** quand plus aucun passage ne mène à la destination, ou quand celle-ci se révèle infranchissable.
- **Arrêt du trajet** : nouvel ennemi en vue, foreuse attaquée, nouveau site repéré, passage sur un site, dérive
  dans l'eau profonde, passage bloqué, énergie insuffisante, ou toute touche. Le motif s'affiche dans le journal.
- **Touche X** : inspection au clavier (Maj = 5 cases, Entrée = y aller). **Écran tactile** : premier appui =
  inspection, second appui sur la même case = déplacement.

### Tile editor (Lab → Tile editor)

Liste des tuiles éditables par groupe : Viseur ; Foreuse et faune ; Terrain ; Objets au sol ; Objets ; Artefacts ;
Machines ; Vaisseau (édité d'un bloc, 80 × 96 pixels) ; **FX** : les trois temps de
l'explosion (`boom0`, `boom1`, `boom2`), le rayon laser (`laserV`, l'horizontal en est la rotation), la case d'une croix
laser (`laserX`), puis les nuages de l'intro. Le rouge `r` des rayons s'affiche en jeu en rouge vif `#ff2a2a`, comme
avant. Le trait du laser des sentinelles, en biais, reste dessiné en code. Pas de barre de défilement horizontale. Les variantes suivent la tuile de base (4 orientations de la foreuse,
animaux tournés à gauche, 2ᵉ image de l'eau profonde).

Éditeur 16 × 16 : encres en pastilles (voir plus haut), Gomme ; clic droit = effacer ; Miroir ↔ et ↕ (les deux = symétrie ×4) ; Contour auto, Vider,
**Rétablir l'enregistré**. Aperçu : la tuile en grand, puis en pavage ou posée sur le sol. Retouches mémorisées
dans `np-tiles` ; « Enregistrer » les écrit dans la base et en fait la nouvelle référence (`np-tiles-base`).
Codes des motifs : `CLAUDE.md`.

### Visée de l'arme de tir (28 novembre 2026)

G ou le bouton **TIR** (à côté de JOURNAL) ouvre la visée sur l'ennemi le plus proche ; Tab / Maj+Tab changent de cible, les
flèches déplacent le viseur, Entrée ou G tire, Échap annule ; la souris vise et un clic tire ; au doigt, un appui vise, un second
sur la même case tire. Viseur habituel couleur accent et pointillé blanc **opaque** jusqu'à la cible ; case impossible : viseur rouge
barré du phaseur. Le bouton TIR est allumé pendant la visée ; la fiche de la case visée s'affiche dans la colonne. Sous les boutons,
une ligne « CANON · DÉG 4–8 · ÉNER 20 · PORTÉE VUE » (rouge si l'énergie manque). Détail : `conception-joueur.md`, « Arme de tir ».

### Touches

ZQSD / flèches / pavé numérique : déplacer · A E W C : diagonales · Souris : survol = inspection, clic = y aller ·
X : inspection au clavier · R : courir / marcher · T : équipement · I : inventaire · O : exploration automatique ·
J : journal de bord · G : tir (viser, Tab, Entrée) · F : forer · Espace / 5 : attendre · P : repos · V : portée de discrétion · B : brouillard · ! : son · M : mode
carte (déplacements = défilement, Maj = plus vite, Échap ou M pour revenir ; Espace / 5 y attendent toujours, pour les
essais, sans bouger la vue ).

Le panneau **Contrôles** met la touche et ce qu'elle fait **sur la même ligne**, le texte repassant à la ligne normalement
(24 novembre 2026 ; avant, la touche était seule sur sa ligne). Il a une section **Réglages** pour F6.

**F6** : enregistre **tout** dans la base de l'artefact (bestiaire, tuiles, palettes, stats de la foreuse, LIFE, Monde, objets,
artefacts, groupes) — le même enregistrement que les boutons « Enregistrer » du Lab (24 novembre 2026). **F9** : un exemplaire de
chaque consommable dans l'inventaire.

### Journal de bord (`14k-journal.js`, 28 novembre 2026)

Fenêtre « JOURNAL DE BORD » (bouton JOURNAL sous MARCHE / ÉQUIPEMENT / EXPLORER / REPOS, touche J ; rien à voir avec le
journal des messages en bas de l'écran). Six onglets en haut, chacun avec son compteur (« ROBOTS 3/12 ») ; fiche à gauche,
liste défilante à droite (entrées inconnues en pointillé : « — INCONNU — », « — PAGE NON LUE — ») ; jamais plus haute que
l'écran. Pastille (carré de l'accent) sur une entrée acquise et pas encore ouverte, sur son onglet et sur le bouton JOURNAL.
Clavier : ← → onglets, ↑ ↓ entrées, Échap ou J ferme. Boutons et lignes de 44 px (tablette).
Pages générées (28 novembre 2026, `14l-histoire.js`) : le **registre du port** (Documents, tel qu'à la dernière lecture) et le
**rapport de mission** envoyé à la descente du niveau 1 (Journaux, le dernier envoyé), listés d'office (« PAGE NON LUE » avant).
Format : `pg[id] = {t, l, a, o, d}` ; `JN.u` (numéro d'unité) et `JN.reg` (registre) voyagent avec le journal, et un effacement
(Lab) les garde.

- **Robots** (une fiche par espèce, Puce comprise) : tuile de l'espèce agrandie (6 ×, pixels nets), puis quatre paliers l'un
  sous l'autre ; un palier non acquis affiche « [DONNÉES MANQUANTES] ». 0 Contact (vue une fois) ; 1 Stats (10 destructions
  cumulées d'une partie à l'autre, ou une DATA : vie, dégâts, précision, défense, pas, coup, lus dans le jeu en cours,
  bestiaire du joueur compris) ; 2 Comportement (DATA : rôle, comportement, butin) ; 3 Origine (DATA lue à un niveau au moins
  égal à l'éveil requis de la fiche ; acquise ensuite pour toujours, même au niveau 1). Une destruction compte comme pour
  RECYCLAGE (coup, laser, mine abattue, capsule ; pas une mine qui saute d'elle-même). Passage de palier : une ligne au journal
  du jeu (« FICHE MISE À JOUR : CRABOT — STATS. »).
- **Objets** : fiche complète (illustration ASCII, effet, chiffres, prix au FABLAB, description) dès que l'objet est connu :
  porté, identifié, plan appris, ou DATA. Les capsules gardent leur nom de code en partie tant qu'elles n'y sont pas identifiées.
- **Journaux**, **Documents** : pages lues aux terminaux (texte et ligne d'analyse). **Hacks** : sortes proposées ou portées,
  effet à chaque rang (les rangs au-delà du plus haut vu en gris). **Tutoriel** : trois pages d'office, les autres par DATA.
- **Gardé d'une partie à l'autre** : `np-journal` (navigateur) et, dans l'artefact claude.ai, le document `journal/courant` de
  la base (pas `reglages/courant`), fusionnés au chargement (union ; un effacement plus récent l'emporte). Lab : « Journal :
  tout débloquer », « Journal : effacer » (un second clic confirme, dans les 4 secondes).

## 10. Sauvegarde des réglages

Les réglages du joueur vivent dans le **`localStorage`** du navigateur (clés `np-*` : palettes, tuiles retouchées,
génération, groupes, artefacts, intro déjà vue) et dans la **base de l'artefact** (`reglages/courant`). **Ne pas
renommer ces clés.**

Au chargement, la base n'est relue que si elle est **plus récente que les retouches locales** (horodatage
`np-maj`, mis à jour à chaque changement). Sinon les réglages locaux sont conservés.

**L'utilisateur règle ses tuiles et ses stats dans l'artefact**, seule version dont la session peut relire les réglages (pas de base sur GitHub Pages ni dans la copie du disque). Procédure de recopie dans le code : `CLAUDE.md`.

### Lab → Modules : la banque de morceaux de carte (24 novembre 2026)

**But** : des salles, couloirs, agencements de murs ou de montagne **dessinés à la main**, que chaque recette tirera dans
sa liste et posera **en priorité**, avant de générer le reste. **Branché sur le niveau 1 depuis le 24 novembre 2026** (voir « Modules » dans
`conception-carte.md`) ; depuis le 29 novembre 2026, chaque module est affecté à des niveaux.

- **Un module** : de 3 × 3 à **16 × 16** cases, un nom, deux couches.
  - **Terrain**, une case à la fois : Libre (laissée au choix de la génération, ce qui permet des formes non
    rectangulaires), Sol, Rocher, Montagne, Roche dure, Eau, Eau profonde, Herbes hautes, Herbes basses, Mur, Mur vitré, Sol bâti, Sol (pont), Gouffre,
    Porte, Pilier.
  - **Emplacements**, que le jeu remplira lui-même : **Entrée** (par où le module se raccorde au reste de la carte),
    **Machine**, **Butin**, **Ennemi**. Un emplacement ne tient que sur une case praticable (sol, herbes, sol bâti,
    pont, porte) : posé ailleurs, la case devient du sol ; recouvert d'un terrain plein, il disparaît.
- **Pose** : rotations et miroirs autorisés, soit jusqu'à **8 variantes** par module (la fenêtre ne les montre plus).
- **Par niveau** (chantier Lab → Modules, 29 novembre 2026 ; avant : par recette) : chaque module coche les **niveaux 1 à 10**
  de la descente qui peuvent le tirer (un niveau qui n'a pas encore sa ligne dans `NIVEAUX` ne tire rien : avertissement) ;
  « Nombre de modules par carte » fixe combien de modules de bâtiment poser (0 à 6) pour chaque niveau. Une banque enregistrée
  par recette est convertie à la lecture (la recette donne les niveaux qui l'utilisent ; « classique » aucun).
- **Filtre** au-dessus de la banque : « Tous les niveaux » ou « Niveau N (nombre) ». Il ne fait que cacher : l'ordre de la
  banque reste celui de la banque entière. « Nouveau » sous un filtre coche ce niveau. Chaque module de la liste dit ses
  niveaux (« niv. 1, 2 ») et « ext. » s'il est d'extérieur.
- **Supprimer** (deux clics, « Confirmer ? ») est à côté de Nouveau et Dupliquer, en haut de la banque.
- **Extérieur (sol naturel)** : le module est posé dehors (fosse de l'Astroport). Une **antenne** (A) d'un module d'extérieur
  est une antenne d'extérieur, dessinée sur le sol naturel, dans l'éditeur comme en jeu (`G.antExt`) ; dans un module de
  bâtiment, elle est sur le sol bâti.
- **Avertissements** sous la grille : module vide, aucune entrée, entrée qui ne touche ni le bord ni une case libre,
  aucun niveau coché.
- **Disposition** (24 novembre 2026, à la demande du joueur) : pas de texte d'introduction. À gauche la banque ; au
  centre le dessin, dans une colonne large de **16 cases pile**, puis les avertissements, et **tout en bas de la colonne** un petit encadré
  « Nombre de modules par carte » (sélecteur de niveau et champ nombre) ; à droite, colonne étroite : nom, taille, les
  pinceaux en **tuiles seules** (nom au survol), les niveaux qui tirent le module, Supprimer.
- **Liste** : miniatures toutes dans le même carré de 40 px ; le nom passe sur deux lignes quand il est long (coupé
  au-delà) ; **on range la banque en glissant un module** au-dessus ou au-dessous d'un autre (un filet montre où il ira).
- **Gestes** : cliquer ou glisser pour peindre ; « Tout remplir » ; Nouveau, Dupliquer, Supprimer (deux clics).
- **Enregistrement** : dans le navigateur à chaque modification (`np-modules`) ; « Enregistrer » l'envoie dans la base
  de l'artefact (champ `modules` de `reglages/courant` : `liste` et `nb`). Code : `14f-modules.js`.
- **Reste à faire** : brancher les niveaux 2 (cavernes), 3 (grande base) et la recette classique.

- **Journal en grand (28 novembre 2026).** Le bouton **+** en haut à droite du journal du bas ouvre une grande fenêtre qui en montre une **copie figée** : rien ne la refait toute seule (ni nouveau message, ni assombrissement par tour), si bien que l'on peut lire et **sélectionner le texte** sans qu'il se décale. Pas de bouton d'actualisation : on ferme (Échap, Fermer ou un clic à côté) et on rouvre pour voir les messages récents. Le jeu ignore les touches tant qu'elle est ouverte.

**Nom du modèle dans le journal (28 novembre 2026)** : les messages du journal disent « F.467 mkIV » (constante `NOM_FOREUSE`, `00-base.js`) au lieu de « la foreuse ». Les descriptions d'objets et le Lab gardent « la foreuse ». Le journal en grand n'a plus de bouton Actualiser : fermer puis rouvrir.

**Nom « F467 » partout (28 novembre 2026)** : le modèle s'appelle F467 (le prochain sera F468, jamais « mkIV »), dans le journal, les descriptions d'objets, les fiches et le Lab (constante `NOM_FOREUSE`, `00-base.js`). Le « + » du journal est de la couleur d'interface (`--c1`).
**Sélecteur à la souris** (défilement arrêté le 29 novembre 2026, voir « Disposition de l’écran et cadres ») : comme le viseur du phaseur, la vue défile d'une case toutes les 70 ms quand le pointeur reste à 2 cases du cadre (`selSouris`, `12-souris.js`) ; elle revient sur la foreuse à la sortie du pointeur, au clic ou à la première touche.
