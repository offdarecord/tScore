<!-- translated-from: 37c76db6 -->

# Avant l'épreuve <a id="before-the-event"></a>

Faites ceci chez vous dans la semaine qui précède l'épreuve, dans cet ordre. Chaque étape est un
écran de la liste **Avant l'épreuve**, à gauche.

## Réglages de l'épreuve <a id="event-setup"></a>

[▶ Vidéo : Préparer un trial et importer la liste des engagés](https://youtu.be/SGuD8sDebBY)
(moins de 3 minutes, en anglais, sur YouTube : il faut Internet).

Tout le reste (étiquettes, cartons, résultats) découle de cette page. Créez une nouvelle épreuve
avec **Nouvelle épreuve** sur l'Accueil ; modifiez-la ensuite dans les **Réglages de
l'épreuve**.

Une nouvelle épreuve commence de l'une de deux façons :

- **Partir de la liste des engagés** (le mieux quand il y en a une). Remplissez la partie
  **Épreuve**, puis choisissez **Partir de la liste des engagés…** et prenez l'export. L'écran
  d'import montre les catégories et les pilotes qu'il contient (voir
  [Importer la liste des engagés](#import-the-entry-list)) ; choisissez **Importer** et l'épreuve
  est créée avec exactement ces catégories, dans l'ordre des résultats. Vous revenez ici pour
  régler les **Zones par tour** et les **Tours** de chaque catégorie.
- **Ajouter les pilotes à la main**, pour une épreuve sans système d'engagement : ajoutez les
  **Catégories** ci-dessous et choisissez **Créer l'épreuve**. Les pilotes s'ajoutent dans
  [Pilotes](#riders).

Si votre club prend ses engagements sur Entry Place, choisissez d'abord **Remplir depuis Entry
Place…** en haut, puis l'épreuve. tScore remplit son nom, son code, son club, ses dates et le
type de carton du club. Vérifiez-les, puis choisissez **Récupérer les pilotes d'Entry Place**
au lieu de prendre un export. La connexion se fait comme dans
[Importer depuis Entry Place](#import-from-entry-place). Entry Place n'est jamais nécessaire : tout
sur cette page peut se saisir à la main.

Dans les deux cas, l'épreuve n'a que les catégories dans lesquelles quelqu'un roule ou que
quelqu'un ajoute : aucune catégorie inutilisée dans les résultats ou sur les étiquettes.

**Épreuve**

- **Nom de l'épreuve**, et **Code de l'épreuve** : un code court tiré du nom. Il figure dans le
  code QR de chaque étiquette de carton : fixez-le donc avant d'imprimer les étiquettes.
- **Club**.
- **Date** de chaque jour, **Départ du tour 1**, et le nombre de **Jours**. Les pilotes qui ont leur
  propre heure de départ la gardent.
- **Type de carton** : le carton de pointage de vos commissaires, avec son image à comparer au carton
  que vous avez en main. tScore le remplit quand il connaît le carton du **Club**. Sinon,
  choisissez-le vous-même, une fois : tScore le retient pour la prochaine épreuve de ce club sur cet
  ordinateur. La liste montre d'abord le carton du club, puis les types ajoutés sur cet ordinateur,
  puis ceux de chaque pays. Tapez une partie du nom pour en trouver un. Votre carton n'y est pas ?
  Ajoutez-le dans [Types de carton](card-types.md).
- **Ajouter un autre type de carton** : seulement pour une épreuve dont les commissaires utilisent
  plusieurs cartons. tScore les distingue quand vous les scannez. Si un carton correspond aussi bien
  à deux types, tScore utilise le **Type de carton 1**, et la Saisie manuelle commence avec lui. Si
  deux d'entre eux se ressemblent pour la caméra, tScore le dit ici : voir
  [Types de carton qui se ressemblent](event-day.md#card-types-that-look-alike). Chaque type doit
  avoir une ligne par zone : le carton qui a le moins de lignes limite donc les **Zones par tour**.
- **Deux tours sur un carton** : cochez seulement quand le carton de chaque pilote porte deux
  tours, le tour 2 poinçonné sur les lignes qui suivent le tour 1 (sur un carton de 20 lignes
  avec des tours de 10 zones, la zone 1 du tour 2 est la ligne 11). Laissez décoché pour un
  carton par tour, comme pour la plupart des épreuves. Cela vaut pour toutes les catégories et
  tous les jours, et chaque carton reçoit une étiquette. Une catégorie qui roule un nombre impair
  de tours, comme Trial 1 sur 3 tours quand les autres en roulent 4, reçoit un dernier carton
  pour le tour 3 seul. Deux tours doivent tenir sur le carton. Si un tour fait moins de la
  moitié du carton, tScore demande où la zone 1 du tour 2 est poinçonnée : juste après le
  tour 1, ou sur la première ligne de la seconde moitié du carton. Demandez au club ce que font
  ses commissaires. Voir [Deux tours sur un carton](event-day.md#two-laps-on-one-card).
- **Autres réglages** : ceux que la plupart des clubs ne changent jamais, résumés en une ligne qui dit
  comment ils sont réglés. Choisissez **Modifier** pour les ouvrir.

Dans **Autres réglages** :

- **Premier numéro de pilote** : le point de départ de la numérotation à l'import de la liste des
  engagés.
- **Type de trial** : un trial normal (le plus petit total gagne) ou un trial à portes, où chaque
  zone compte la somme des portes franchies et le plus grand total gagne (voir
  [Trials à portes](event-day.md#gate-trials)). Dès qu'un carton est rendu, le type ne peut plus
  être changé.
- **En retard après (minutes)** : de combien un pilote peut dépasser le tour moyen de sa
  catégorie avant que l'[Avancement](event-day.md#progress) l'indique en retard. « En retard » ne
  met jamais personne DNF.
- **Langue des résultats** : la langue du PDF et du CSV des résultats, du grand écran des
  résultats en direct et des étiquettes de carton. **Comme les écrans** suit la langue choisie
  sur l'ordinateur. Réglez-la quand le secrétariat travaille dans une langue et que l'épreuve
  publie dans une autre.
- **Région d'impression** : la région dont le PDF des résultats, les feuilles de pilote et les
  autres impressions suivent le format pour les dates et heures, par exemple « sam. 6 févr. 2027 »
  en France. Une nouvelle épreuve prend la région de l'ordinateur, et s'imprime de la même façon
  sur tout ordinateur où on la déplace. Les écrans suivent toujours la région de l'ordinateur.

**Catégories**

Une nouvelle épreuve commence sans catégorie. Ajoutez-les de trois façons :

- **Ajouter les catégories habituelles** ajoute les catégories que courent la plupart des
  épreuves : Trial 1, Trial 2, Trial 3, Trial 4 Plus, Trial 4, Trial 5, Masters, Veterans,
  Twinshock, Classic, Juniors et Sub Junior. Retirez celles que vous ne courez pas.
- **Ajouter une catégorie de la liste** ajoute une catégorie à la fois : d'abord les habituelles,
  puis les autres (Post Classic, Sidecar, Women, **Minder** et d'autres). Les Minder viennent sans
  tours : ils ne sont donc pas notés.
- **Ajouter une catégorie** ajoute une ligne vide pour une catégorie au nom propre à votre club.

Chaque catégorie de la liste prend sa place dans l'ordre des résultats, avec les zones et les
tours de la plupart des autres catégories.

Une ligne par catégorie : son nom, et ses **Zones par tour** et **Tours** pour chaque jour.
Cochez **Catégorie jeunes** pour les catégories jeunes : les résultats que vous partagez peuvent
alors montrer le nom de ces pilotes en initiale (voir
[Enregistrer les résultats pour les partager](results.md#saving-results-to-share)).

**Toutes les catégories**, la première ligne, les règle toutes d'un coup. Pour 8 zones et 5 tours,
saisissez 8 sous **Zones par tour**, appuyez sur Tab et saisissez 5 sous **Tours**. Changez ensuite
la catégorie qui diffère sur sa propre ligne, comme Trial 1 avec un tour de moins. Sa case est mise
en couleur, et la première ligne dit quelles catégories diffèrent. Régler à nouveau toutes les
catégories change aussi celles-là ; **Annuler** rend à chacune ce qu'elle avait. Sur plusieurs
jours, chaque jour a ses cases. Les catégories à 0 tour ne changent pas.

- Mettez **Tours** à 0 pour une catégorie qui n'est pas pointée, comme les accompagnateurs. Ils
  sont quand même engagés, mais n'ont ni étiquettes ni scores.
- **Ajouter une catégorie** ajoute une ligne. Une catégorie qui a des pilotes ne peut être ni
  retirée ni renommée : déplacez d'abord ses pilotes.
- Une fois les pilotes saisis, le tableau montre combien de pilotes et d'étiquettes a chaque
  catégorie.
- **Couleur** est la couleur de la ligne (flèches et plaques) que suit la catégorie, imprimée en
  petit carré avec son nom à côté du nom de la catégorie dans les résultats. Chaque catégorie
  part de sa ligne habituelle (Trial 1 verte, Trial 2 rouge, Trial 3 jaune, Trial 4 bleue (Trial 4 Plus bleue avec un plus blanc),
  Trial 5 blanche, sub juniors noire) ; choisissez-en une autre si votre épreuve la fait rouler
  sur une autre ligne, ou **Aucune**.
  - **Plus de couleurs…**, à la fin de la liste, en propose une douzaine d'autres, comme violette et
    rose. Un clic suffit. Pour toute autre couleur, choisissez **Créer une couleur…**, réglez la
    nuance ou saisissez son code, et donnez-lui un nom. Le nom est imprimé à côté de la couleur. Une
    couleur déjà utilisée par une catégorie figure ensuite dans la liste des autres.
  - Si vos catégories ne suivent pas de lignes de couleur, désactivez **Utiliser les couleurs de
    catégorie** au-dessus du tableau. La colonne disparaît, et ni les résultats ni le grand écran
    n'affichent de couleurs. La couleur de chaque catégorie est gardée si vous les réactivez.

Choisissez **Créer l'épreuve** (ou **Enregistrer**). S'il manque quelque chose, un cadre rouge
liste chaque problème, et le champ concerné est signalé.

Les modifications ne sont gardées que lorsque vous enregistrez. Tant que des modifications ne
sont pas enregistrées, **Modifications non enregistrées** s'affiche à côté du bouton. Si vous
quittez la page (un autre écran du menu latéral, **← Toutes les épreuves**, ou en fermant
tScore), tScore demande d'abord : **Enregistrer** enregistre et continue, **Ne pas
enregistrer** abandonne les modifications, et **Continuer à modifier** (ou Échap) reste avec
tout tel que saisi. Si quelque chose ne va pas encore, **Enregistrer** reste sur la page et
montre ce qu'il faut corriger.

### Zones et officiels <a id="sections-and-officials"></a>

Facultatif. Sous **Zones et officiels**, donnez à chaque zone un nom court ou un lieu (« Lit du
ruisseau ») et le ou les commissaires, pour chaque jour, et ajoutez d'autres officiels comme le
Directeur de course. Quand des noms sont saisis, le PDF des résultats se termine par **Merci à
nos commissaires et officiels**, avec leur liste. Décochez **Remercier les commissaires et
officiels à la fin du PDF des résultats** pour ne pas l'inclure. Les noms sont gardés dans le
fichier de l'épreuve et jamais écrits dans le journal de tScore.

### Logos <a id="logos"></a>

Sous **Logos**, dans les **Réglages de l'épreuve**, chaque logo a une vignette : **Logo du
club**, **Logo de l'épreuve**, une par partenaire (jusqu'à 8), et **+ Ajouter un partenaire**.
Cliquez sur une vignette pour choisir une image, ou faites glisser une image depuis vos fichiers
dessus. Le logo de l'épreuve se place à côté du nom de l'épreuve sur le PDF des résultats et le
grand écran ; les logos des partenaires vont à la fin du PDF, sous « Avec le soutien de », et en
bas du grand écran, dans l'ordre de leurs vignettes.

Pour changer un logo, pointez sa vignette et choisissez **Remplacer…** ou **×**, ou cliquez sur
la vignette (ou atteignez-la avec Tab et appuyez sur Entrée) pour son menu : **Remplacer…**,
**Retirer** et, pour les partenaires, **Déplacer à gauche** et **Déplacer à droite**. Vous pouvez
aussi faire glisser la vignette d'un partenaire à la place d'un autre.

Le logo du club est mémorisé sur cet ordinateur pour le club indiqué sous **Épreuve** (sa
vignette indique **↻ pour** le club) : les prochaines épreuves du club l'ont automatiquement.

Les logos doivent être des images PNG ou JPEG, de 1 Mo au plus chacune ; un problème s'affiche
sur la vignette, par exemple « Plus de 1 Mo ». Les logos s'affichent sur fond blanc, comme ils
s'impriment. Ils sont gardés dans le fichier de l'épreuve : les sauvegardes et une copie passée
sur un autre ordinateur les ont aussi.

## Importer la liste des engagés <a id="import-the-entry-list"></a>

[▶ Vidéo : Préparer un trial et importer la liste des engagés](https://youtu.be/SGuD8sDebBY)
(moins de 3 minutes, en anglais, sur YouTube : il faut Internet).

Dans **Pilotes**, choisissez **Importer la liste des engagés…** et choisissez l'export de votre
système d'engagement. tScore lit les exports **Entryplace** et **Ridernet** tels quels ; ne les
modifiez pas d'abord dans Excel. Pour toute autre source, copiez d'abord les pilotes dans une
[liste de pilotes tScore](#tscore-rider-list).

Rien n'est enregistré avant que vous choisissiez **Importer**. Les pilotes, et les catégories
qu'ils apportent, sont alors enregistrés ensemble : un import ne s'arrête jamais à mi-chemin.

- **Catégories.** Chaque catégorie de la liste des engagés devient une catégorie de l'épreuve. Le
  tableau **Catégories** montre chacune : **Déjà dans cette épreuve**, ou **Nouvelle**. Une
  nouvelle catégorie prend sa place dans l'ordre des résultats parmi les autres, avec les mêmes
  zones et tours. Les noms décorés sont simplifiés (« Trial 4+ (C+ Grade) » devient Trial 4 Plus),
  mais les noms choisis par les clubs sont gardés : « A Grade », « Veterans 55 Plus » et
  « Twinshock A », « Twinshock B » restent tels qu'écrits. Si une catégorie ne convient pas :
  - tapez un nouveau **nom** ;
  - choisissez **Fusionner avec…** une autre catégorie, par exemple fusionner Mini Trial Small
    Wheel avec Juniors ;
  - ou choisissez **Laisser ces pilotes de côté**.

  Un nom à une ou deux lettres d'une autre catégorie (« Twinshok ») est fusionné avec elle pour
  vous, avec une note : choisissez **Catégorie à part** pour la garder séparée. Une catégorie avec
  un seul pilote est signalée, au cas où elle irait avec une autre. Cochez **Garder pour les
  prochaines épreuves** pour mémoriser une fusion.

- **Engagés plus d'une fois.** Souvent un engagement en double que personne n'a nettoyé ;
  parfois un pilote roule vraiment dans une deuxième catégorie. Choisissez **Seulement** une
  catégorie, ou la catégorie **avec** une deuxième catégorie.
- **Numéros des pilotes.** tScore numérote les pilotes par ordre de catégorie, puis par nom, à
  partir du **Premier numéro de pilote**. Si le fichier a ses propres numéros et qu'ils sont
  tous utilisables, il les garde.

Le panneau latéral montre ce qui vient du fichier, et ce qui est **Non importé** : dates de
naissance, adresses, téléphones, informations médicales et d'urgence restent dans le système
d'engagement.

> [!TIP]
> Si d'autres engagements arrivent, importez de nouveau le nouvel export. Les pilotes déjà dans
> l'épreuve restent tels quels, et seuls les nouveaux sont ajoutés, avec de nouveaux numéros. Une
> catégorie que personne n'avait encore engagée est ajoutée aussi, avec une note (« Catégorie
> Twinshock ajoutée, 5 pilotes. »).

### Importer depuis Entry Place <a id="import-from-entry-place"></a>

Si votre club prend les engagements sur Entry Place, tScore peut récupérer les pilotes lui-même, sans fichier à télécharger. Il faut internet : faites-le avant l'épreuve. Les boutons qui mènent à Entry Place affichent le logo d'Entry Place.

1. Dans **Pilotes**, choisissez **Importer depuis Entry Place…**.
2. La première fois, choisissez **Se connecter à Entry Place**. Votre navigateur s'ouvre : connectez-vous en tant que personne qui gère les épreuves du club, puis revenez à tScore. tScore ne voit jamais votre mot de passe, et reste connecté sur cet ordinateur jusqu'à ce que vous choisissiez **Se déconnecter d'Entry Place**.
3. Choisissez l'épreuve, puis **Importer les pilotes**.

Les pilotes passent ensuite par les mêmes vérifications qu'un fichier d'export : catégories, doubles engagements et numéros, comme ci-dessus. tScore ne prend de chaque pilote que le nom, la catégorie, le club, la moto, le statut de compétition et le numéro de licence.

> [!TIP]
> Pas d'internet, ou Entry Place ne répond pas ? Téléchargez l'export des pilotes depuis Entry Place sur n'importe quel appareil et choisissez plutôt **Importer la liste des engagés…**. Rien le jour de l'épreuve n'a besoin d'Entry Place.

### Liste de pilotes tScore <a id="tscore-rider-list"></a>

Pour un système d'engagement que tScore ne lit pas, ou une liste tapée à la main. C'est une
feuille de calcul enregistrée en **CSV UTF-8**, avec un pilote par ligne et ces en-têtes (en
anglais) sur la première ligne, dans n'importe quel ordre :

| En-tête              | Requis ?    | Exemple      | Remarques                                                        |
| -------------------- | ----------- | ------------ | ---------------------------------------------------------------- |
| `Given name`         | Obligatoire | Avery        | Prénom                                                           |
| `Family name`        | Obligatoire | Stone        | Nom                                                              |
| `Class`              | Obligatoire | Trial 4 Plus | Le nom de la catégorie dans l'épreuve                            |
| `Club`               | Facultatif  | Example MCC  |                                                                  |
| `Licence`            | Facultatif  | 123456       | Repère un pilote engagé deux fois, et lors d'un import ultérieur |
| `Number`             | Facultatif  | 42           | Gardé quand chaque pilote a un numéro différent                  |
| `Competition status` | Facultatif  | NC           | `NC` = hors classement, `NA` = Sans récompense                   |
| `Machine`            | Facultatif  | Beta Evo 300 | Marque et modèle                                                 |

Par exemple :

```csv
Given name,Family name,Class,Club,Licence,Number,Competition status,Machine
Avery,Stone,Trial 1,Example MCC,100001,,,Beta Evo 300
Drew,Field,Trial 2,Sample Trials Club,100004,,NC,Sherco ST 300
```

Le plus simple : dans **Pilotes**, choisissez **Enregistrer un exemple de liste de pilotes…**
(dès que l'épreuve a des pilotes, c'est sous **⋯**).
Une liste de dix pilotes inventés dans les catégories par défaut est enregistrée, sans besoin
d'internet. Ouvrez-la dans Excel, remplacez les pilotes par les vôtres, puis **Fichier →
Enregistrer sous** et choisissez **CSV UTF-8 (délimité par des virgules)**. Le « CSV » simple
peut abîmer les noms accentués.

La [référence complète de la liste de pilotes](https://github.com/offdarecord/tScore/blob/main/docs/interop/rider-list.md)
sur GitHub (en anglais) donne les détails.

## Pilotes <a id="riders"></a>

**Pilotes** liste tous les engagés. Tapez dans **Chercher** pour chercher par numéro ou par nom.

- **Modifier** le nom, le club, la moto, la catégorie, la **Deuxième catégorie**, le **Statut de
  compétition** ou l'**État en course** (DNS ou DNF) d'un pilote. Chaque modification est
  journalisée.
- Si un pilote dont des cartons sont déjà rendus passe dans une catégorie avec moins de tours ou de
  zones, tScore dit avant l'enregistrement quels tours et quels scores ne compteront plus. Les
  cartons sont gardés et compteront à nouveau si vous remettez l'ancienne catégorie. Une pénalité
  sur l'un de ces tours compte toujours : tScore peut la déplacer au dernier tour qui reste, ou
  vous pouvez le faire vous-même dans la Saisie manuelle.
- **Engagement tardif…** ajoute un pilote. Il reçoit le prochain numéro libre ; les numéros déjà
  attribués ne changent jamais, et les numéros des pilotes qui se retirent ne sont jamais
  réutilisés.
- Si un pilote roule dans une deuxième catégorie, utilisez **Modifier** et réglez la **Deuxième
  catégorie** : il garde un seul numéro. Ne l'ajoutez pas une deuxième fois.

**Statut de compétition**

| Statut                   | Dans les résultats                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| **Classé**               | Classé dans sa catégorie.                                                                  |
| **Sans récompense** (NA) | Pointé et classé entre eux après la catégorie, jamais placé.                               |
| **Hors classement (NC)** | Listé après la catégorie avec ses décomptes seulement ; les scores ne sont jamais montrés. |

Après un changement de nom ou un engagement tardif, tScore indique quelles étiquettes imprimer ou
réimprimer.

## Étiquettes de carton <a id="card-labels"></a>

[▶ Vidéo : Imprimer les étiquettes de carton](https://youtu.be/D4n14EzcsxQ)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

Une étiquette autocollante par pilote pour chaque tour que roule sa catégorie. Elle se colle sur
l'en-tête du carton, au-dessus de la grille, pour que le secrétariat voie à qui est le carton et
de quel tour il s'agit. Avec
[Deux tours sur un carton](#event-setup) coché, c'est une étiquette par carton, qui indique
**TRS 1–2**.

1. Choisissez **Quelles étiquettes** : **Tous les pilotes**, **Seulement les étiquettes pas
   encore imprimées** (engagements tardifs et tours ajoutés depuis la dernière impression) ou
   **Un pilote (réimpression)**.
2. Choisissez la **Disposition**, et **Commencer à l'étiquette** pour finir une planche déjà
   entamée.
3. Laissez **Code QR sur chaque étiquette** coché : le poste de scan y lira le pilote et le tour.
   Le code est placé à environ 2,5 mm du bord gauche de l'étiquette : une feuille engagée un peu
   de travers l'imprime quand même en entier sur l'étiquette.
   Les étiquettes ont maintenant un code QR plus facile à lire, que **tScore 0.9.17 et
   les versions antérieures ne peuvent pas lire** : mettez d'abord à jour chaque ordinateur qui
   scanne. Les étiquettes déjà imprimées marchent toujours. Sans code QR, le numéro, le nom et la catégorie sont centrés sur chaque étiquette avec une
   marge libre tout autour : une feuille engagée un peu décalée ou de travers s'imprime quand
   même sur l'étiquette.
4. **Laisser de côté les accompagnateurs** est coché : les accompagnateurs ne sont pas pointés.
   Décochez-le pour imprimer aussi leurs étiquettes.
5. Choisissez **Enregistrer le document Word…**. tScore vous rappelle comment les imprimer ;
   choisissez **Ouvrir dans Word**.
6. Dans Word, imprimez sur les planches d'étiquettes avec ces réglages :
   - **Qualité : supérieure** (ou élevée), jamais Brouillon ni économie de toner. Souvent, le poste de
     scan ne peut pas lire un code QR imprimé avec des points ou des traits blancs.
   - **Type de papier : étiquettes**, ou papier épais s'il n'y a pas de choix Étiquettes.
   - **Taille : 100 % (taille réelle)**, pour que chaque impression tombe sur son étiquette.

   Sous Windows, la qualité et le type de papier sont sous **Fichier → Imprimer → Propriétés de
   l'imprimante**. Sur un Mac, cherchez **Support et qualité** dans la fenêtre d'impression. Chaque
   imprimante les nomme un peu différemment.

7. Vérifiez la première planche : les carrés noirs doivent être pleins, sans points blancs.

L'aperçu montre chaque planche. Les contours en pointillés montrent les bords des étiquettes et
ne s'impriment pas ; les étiquettes grises sont sautées.

**Alignement de l'imprimante (une fois par imprimante).** Choisissez **Enregistrer la page
d'alignement…**, imprimez-la sur du papier ordinaire, posez-la contre une planche d'étiquettes
face à la lumière, et mesurez le décalage des contours. Saisissez-le dans **Décaler à droite
(mm)** et **Décaler vers le bas (mm)**, puis **Enregistrer le décalage**. Il est enregistré pour
cet ordinateur.

## Contrôle préalable <a id="pre-event-check"></a>

[▶ Vidéo : Faire le contrôle préalable](https://youtu.be/krSYoRvtaeE)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

Lancez le **Contrôle préalable** en arrivant sur place, avant que le premier carton arrive. Il
vérifie :

- **Réglages de l'épreuve** complets, avec les jours, les catégories et l'heure de départ du tour 1.
- **Pilotes** saisis, tous dans des catégories que prévoient les réglages.
- **Étiquettes de carton** toutes imprimées.
- **Horloge** : la date de l'ordinateur est un jour de l'épreuve. Vérifiez aussi son heure : les
  temps de tour et le « en retard » en dépendent.
- **Sauvegardes** : une deuxième copie est choisie, et la clé USB est branchée.
- **Hors d'un dossier synchronisé** : l'épreuve n'est pas enregistrée dans OneDrive, Dropbox,
  Google Drive ou iCloud Drive, qui peuvent endommager un fichier d'épreuve pendant le pointage
  (voir [Les épreuves et OneDrive](backups.md#events-and-onedrive-and-other-synced-folders)).

Chaque point est coché, ou marqué **À regarder** ou **À corriger**, avec un bouton vers l'écran
qui le règle. Choisissez **Vérifier à nouveau** après correction.

**Caméra et tapis** : dégagez le tapis, choisissez la caméra de documents et choisissez
**Regarder le tapis vide**. Le tapis sombre doit remplir toute la vue de la caméra, car tScore lit
un trou comme le tapis vu au travers. Si une partie de la vue dépasse le tapis, tScore dit de
quel côté : prenez un tapis plus grand, ou descendez la caméra.

Le tapis doit aussi être éclairé de façon régulière. tScore fait abstraction de la texture du
tapis lui-même (un tapis maillé montre un motif en nid d'abeille quand la caméra est proche) et
signale une zone sombre ou un fort dégradé : **il y a une ombre sur le tapis**. Il dit où le
tapis est le plus sombre, et montre l'image avec cette partie entourée. Éclairez-le
régulièrement : la lampe de la caméra elle-même, ou une lampe basse sur un côté, pas une seule
lumière juste au-dessus (elle projette l'ombre ronde de la tête de la caméra sur le tapis, et sur
chaque carton).

Cette étape ne regarde que le tapis. Pour une caméra pas encore vérifiée sur cet ordinateur,
faites aussi le [**Réglage de la caméra**](cameras.md#camera-setup) (l'étape a un bouton
**Réglage de la caméra**) : il vérifie aussi un carton vierge et le carton de test, et règle la
caméra.
