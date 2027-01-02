<!-- translated-from: fad9fbd2 -->

# Prise en main <a id="getting-started"></a>

## Installer tScore <a id="install-tscore"></a>

1. Téléchargez `tScore-Setup-<version>.exe` depuis la
   [dernière version](https://github.com/offdarecord/tScore/releases/latest).
2. Lancez-le. tScore s'installe pour vous seul (pas besoin d'être administrateur) et démarre.
3. Si Windows affiche **Windows a protégé votre ordinateur**, choisissez **Informations
   complémentaires**, puis **Exécuter quand même**. Windows affiche ce message parce que
   l'installeur de tScore n'a pas de signature de code : Windows ne peut donc pas nommer son
   éditeur.

### Sur un Mac (bêta) <a id="on-a-mac-beta"></a>

tScore pour Mac est une bêta : il est testé sur Mac, mais moins utilisé que la version Windows.
Il n'est pas encore signé par Apple, donc macOS vous demande de le confirmer la première fois.

1. Téléchargez depuis la [dernière version](https://github.com/offdarecord/tScore/releases/latest) :
   `tScore-<version>-mac-arm64.dmg` pour un Mac avec puce Apple (M1 ou plus récent), ou
   `tScore-<version>-mac-x64.dmg` pour un Mac Intel plus ancien. (Menu Pomme → **À propos de ce
   Mac** dit lequel.)
2. Ouvrez le `.dmg` et faites glisser **tScore** dans **Applications**.
3. Ouvrez tScore depuis Applications. macOS dit qu'il ne peut pas vérifier l'absence de logiciel
   malveillant : choisissez **Terminé** (pas Placer dans la corbeille).
4. Ouvrez **Réglages Système → Confidentialité et sécurité**, descendez jusqu'à **Sécurité** et
   choisissez **Ouvrir quand même** à côté de "tScore a été bloqué". Confirmez avec votre mot de
   passe ou Touch ID, puis **Ouvrir quand même** à nouveau. (Clic droit → Ouvrir ne le fait plus
   sur macOS 15 et ultérieur.)
5. La première fois que vous scannez des cartons, autorisez tScore à utiliser la caméra.

macOS retient votre choix, donc c'est seulement la première fois. La version Mac ne se met pas
encore à jour toute seule : téléchargez chaque nouvelle version et faites-la glisser à nouveau
dans Applications. Vos épreuves sont gardées, dans le dossier **tScore** (voir
[Où sont gardées vos épreuves](#where-your-events-are-kept)).

### Vérifier le téléchargement (facultatif) <a id="check-your-download-optional"></a>

Les installeurs de tScore sont compilés par GitHub à partir du code source public et joints à la
[page de la version](https://github.com/offdarecord/tScore/releases/latest). Téléchargez-les
uniquement depuis cette page ou depuis le [site de tScore](https://offdarecord.github.io/tScore/).
Pour vérifier qu'un fichier est exactement celui que GitHub a compilé, comparez son code SHA-256
avec celui affiché à côté du fichier sur la page de la version (il commence par `sha256:`) :

- **Windows :** ouvrez **PowerShell** et lancez `Get-FileHash $HOME\Downloads\tScore-Setup-<version>.exe`.
- **Mac :** ouvrez **Terminal** et lancez `shasum -a 256 ~/Downloads/tScore-<version>-mac-arm64.dmg`
  (ou `-mac-x64.dmg`).

Les deux codes doivent être identiques (majuscules ou minuscules, peu importe). Sinon, supprimez
le fichier et téléchargez-le de nouveau depuis la page de la version.

Installez et essayez tScore chez vous, avec internet, bien avant l'épreuve. Le jour J, il n'a
besoin d'aucun internet.

## Ce qu'il faut <a id="what-you-need"></a>

| Élément              | Quoi                                                                                                                                                                                                   | Coût approx. (nov. 2026)                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| Ordinateur portable  | Windows 10 ou 11, 64 bits. Ou un Mac (bêta) avec un macOS récent.                                                                                                                                      | Celui du club                              |
| Caméra de documents  | Une caméra de documents USB sur un support rigide, qui regarde la table bien d'aplomb (voir ci-dessous).                                                                                               | 140–200 A$                                 |
| Étiquettes de carton | Avery **L7651** / J8651 : A4, 65 par planche, 38,1 × 21,2 mm. Imprimées à 100 % (taille réelle).                                                                                                       | Un paquet sert pour de nombreuses épreuves |
| Imprimante           | N'importe quelle imprimante A4 qui accepte les planches d'étiquettes.                                                                                                                                  | Celle du club                              |
| Tapis noir           | Une feuille A4 de mousse EVA noire **mate** ou de carton noir, sous la caméra. Les trous poinçonnés ressortent en noir dessus, pour que tScore les lise. Pas brillant : les reflets cachent les trous. | 5–10 A$                                    |

Le poste de scan revient à environ **150–220 A$** en plus de l'ordinateur. La caméra ne sert
qu'au **Poste de scan** : sans caméra, saisissez les cartons dans **Saisie manuelle**.

### Choisir une caméra de documents <a id="choosing-a-document-camera"></a>

Deux caméras sont testées et recommandées (ci-dessous). Toute autre caméra qui remplit ces
conditions devrait fonctionner :

- **Prête à l'emploi en USB :** elle apparaît dans l'application Caméra de Windows sans pilote,
  application, compte ni internet.
- **Sur un support rigide**, qui regarde d'aplomb depuis environ 25–40 cm et voit au moins un
  carton entier avec une marge (environ 10 × 18 cm). Les caméras à main ou à pince bougent et ne
  conviennent pas, pas plus qu'un col fin qui oscille ; un col solide qui tient sa position convient.
- **Vidéo Full HD (1920 × 1080) ou mieux**, à 15 images par seconde ou plus. Les modèles 8 MP
  donnent de la marge.
- **Une lumière LED intégrée réglable**, ou une petite barre LED USB à côté : les tentes sont
  sombres ou inégalement éclairées.
- **Une mise au point qui se stabilise** vite et ne cherche pas sans cesse entre les cartons.
- **Alimentée par l'USB de l'ordinateur**, sans adaptateur secteur.

Évitez les scanners à chargeur (les cartons mouillés, boueux et poinçonnés les bloquent), les
caméras Wi-Fi ou à application mobile, et les visualiseurs uniquement HDMI.

Testées et lisant les cartons avec tScore 0.9.3 : **Gawervan KB-700** et **INSWAN INS-1**
(les deux ont, sur le dessus, un bouton luminosité pour assombrir l'image au branchement, et une
lumière intégrée avec son propre bouton). Voir [Caméras, tapis et lumière](cameras.md) pour les caméras essayées, le tapis et la
lumière à utiliser, et quoi regarder à l'achat. Où les acheter, ainsi que les étiquettes et le
tapis : [Matériel recommandé](https://offdarecord.github.io/tScore/hardware.html) sur le site de tScore (en anglais).

### À l'arrivée de la caméra : une vérification de 15 minutes <a id="when-the-camera-arrives-a-15-minute-check"></a>

1. Branchez-la. Elle apparaît dans l'application **Caméra** de Windows sans rien installer.
2. Posez un carton sur le tapis noir. Le carton entier est visible, avec une marge, et le code
   QR de l'étiquette est net.
3. Les trous poinçonnés apparaissent bien noirs, sans reflet de la lumière. Une ombre sur une
   partie du carton ne gêne pas (tScore lit chaque partie par rapport au papier autour), pas plus
   qu'une caméra qui montre la colonne noire en gris : tScore lit le carton par rapport à son
   propre papier.
4. Changez de carton plusieurs fois. La mise au point se stabilise en une seconde environ.
5. Ensuite, répétez une épreuve entière avec le [kit de trial d'essai](test-trial.md) : il
   compare ce que lit tScore avec ce que vous avez poinçonné.

La première fois que tScore s'ouvre sur un ordinateur, il propose le trial d'essai
(**Commencer le trial d'essai** ouvre son guide ; **Passer** ne le montre plus jamais). Tant
qu'un trial d'essai n'a pas réussi **Vérifier un trial d'essai…** sur cet ordinateur, les
**Réglages de l'épreuve** d'une vraie épreuve affichent un court rappel ; **Ne plus me le
rappeler** le désactive. **À propos** → **Faire un trial d'essai** ouvre le guide à tout moment.

## Mises à jour <a id="updates"></a>

Quand l'ordinateur est en ligne et qu'aucune épreuve n'est ouverte, tScore cherche une nouvelle
version au démarrage, puis toutes les quelques heures tant qu'il est ouvert. Il la télécharge en
arrière-plan, puis l'installe à la prochaine fermeture de tScore. Il ne cherche ni ne télécharge
jamais pendant une épreuve, et ne redémarre jamais tout seul.

- **Accueil** montre le téléchargement et où il en est, puis que la nouvelle version est prête.
  Choisissez **Redémarrer et mettre à jour** pour l'installer tout de suite, ou continuez : elle
  s'installera à la prochaine fermeture de tScore. La première fois que tScore s'ouvre ensuite, l'Accueil
  dit quelle version il est maintenant ; **×** ferme le message.
- **À propos** montre la version, quand tScore a cherché pour la dernière fois, et **Rechercher
  des mises à jour**. Quand une nouvelle version est prête, le bouton devient **Redémarrer** (fermez
  d'abord l'épreuve si une est ouverte). Si le téléchargement n'est pas fini quand vous fermez tScore, il reprend la
  fois suivante.
- **Recevoir les nouveautés par e-mail**, dans À propos et à côté du message de l'Accueil après une
  mise à jour, ouvre le site web de tScore (en anglais) dans votre navigateur. Vous pouvez y demander
  un e-mail sur chaque version importante, une fois par mois au plus. Il faut internet, et tScore
  lui-même ne demande jamais votre adresse.

Sur un Mac, À propos indique que les mises à jour se font à la main pour l'instant, avec un lien
vers la dernière version.

## S'y retrouver <a id="find-your-way-around"></a>

- **Accueil** liste vos épreuves récentes, avec **Nouvelle épreuve** et **Ouvrir un fichier
  d'épreuve…** (voir [Ouvrir un fichier d'épreuve](#open-an-event-file)) au-dessus. Les tâches
  occasionnelles sont en dessous, par groupes : **Après l'épreuve** (points de la série, un fichier
  de résultats), **Cet ordinateur** (types de carton, réglage de la caméra) et **Fichiers des
  épreuves** (faire le ménage et restaurer une sauvegarde).
- Avec une épreuve ouverte, la liste à gauche a les écrans dans l'ordre où vous en avez besoin :
  **Avant l'épreuve** (Réglages de l'épreuve, Pilotes, Étiquettes de carton, Contrôle
  préalable), puis **Le jour J** (Poste de scan, Saisie manuelle, À vérifier, Avancement, Encore
  en piste, Résultats). **← Toutes les épreuves** revient à l'Accueil.
  Avant l'épreuve, une coche marque chaque étape faite, et **Étiquettes de carton** dit combien il en
  reste à imprimer. Si votre club n'utilise pas d'étiquettes, laissez.
- **Aide** (ou **F1**) en haut ouvre ce guide à côté de l'écran où vous êtes. **Chercher dans
  l'aide**, en haut du guide, trouve des mots dans toutes les pages : tapez un mot comme
  "sauvegarde" ou "F11" et choisissez une page ou un titre dans la liste. **Ctrl+F** (**Cmd+F**
  sur un Mac) dans le guide y place le curseur. Les mots de la page ouverte sont surlignés ;
  **Entrée** et **Maj+Entrée** passent de l'un à l'autre, et **Échap** efface la recherche (un
  second **Échap** ferme l'aide).
- **Affichage** en haut a les trois choses qu'on règle une fois sur un ordinateur. Elles restent
  sur cet ordinateur.
  - **Langue** règle la langue des écrans et prend effet tout de suite. **Comme Windows** (**Comme le
    système** sur un Mac) utilise la langue de l'ordinateur quand tScore l'a, et l'anglais sinon. Les
    résultats imprimés suivent plutôt la **Langue des résultats** de l'épreuve et sa **Région
    d'impression** (voir [Réglages de l'épreuve](before-the-event.md)). Les dates et heures à l'écran
    suivent la région de l'ordinateur.
  - **Taille** règle la taille d'affichage des écrans. **Ajusté** convient à la plupart des
    ordinateurs : sur un petit écran, tout s'affiche un peu plus petit, pour garder en vue ce qui sert à
    chaque carton. Choisissez **Plus grand** si le texte est difficile à lire, ou **Plus petit** pour en
    voir plus à la fois. **Ctrl** et **+**, **-** ou **0** (**Cmd** sur un Mac) font la même chose.
  - **Couleurs** est **Clair**, **Sombre** ou **Comme Windows**. Clair se lit le mieux en plein jour ;
    Sombre repose les yeux dans un local ou une remorque peu éclairés. Les impressions, PDF et
    étiquettes sont toujours clairs.
- **À propos → Proposer une fonction** pose quelques questions sur une idée, puis vous laisse
  l'envoyer par e-mail, la copier ou l'enregistrer. Fonctionne sans internet.
- **À propos → Licences open source** ouvre les licences des bibliothèques avec lesquelles tScore
  est construit.

## Votre première épreuve <a id="your-first-event"></a>

1. Sur l'Accueil, choisissez **Nouvelle épreuve** et remplissez l'épreuve (voir
   [Réglages de l'épreuve](before-the-event.md#event-setup)).
2. Avec une liste des engagés, choisissez **Partir de la liste des engagés…** et prenez-la : les
   catégories de l'épreuve en viennent (voir
   [Importer la liste des engagés](before-the-event.md#import-the-entry-list)). Réglez ensuite
   les zones et les tours de chaque catégorie dans **Réglages de l'épreuve**.

   Sans liste des engagés, choisissez **Ajouter les catégories habituelles** (ou ajoutez-les une
   par une), réglez les tours, choisissez **Créer l'épreuve** et
   ajoutez les pilotes dans **Pilotes**.

3. Imprimez les étiquettes de carton (voir
   [Étiquettes de carton](before-the-event.md#card-labels)).

## Où sont gardées vos épreuves <a id="where-your-events-are-kept"></a>

Chaque épreuve a son propre dossier dans un dossier **tScore**, nommé avec sa date et son code
d'épreuve. L'épreuve est un seul fichier dedans, `event.sqlite`, enregistré à chaque
changement : il n'y a pas de bouton **Enregistrer**, et rien n'est perdu si la batterie se vide.

Le dossier **tScore** est dans **Documents**, sauf si Documents est synchronisé avec le cloud
(OneDrive, iCloud Drive et autres) : il est alors dans votre dossier personnel, à côté de
Documents. Le bas de l'écran d'accueil dit où. Voir
[Les épreuves et OneDrive](backups.md#events-and-onedrive-and-other-synced-folders) pour savoir pourquoi.

Les sauvegardes vont dans le dossier `backups` de l'épreuve, et sur une clé USB si vous en
choisissez une. Voir [Sauvegardes et restauration](backups.md).

Pour partager une épreuve ou la déplacer sur un autre ordinateur, voir
[Partager ou déplacer cette épreuve](backups.md#share-or-move-this-event).

## Ouvrir un fichier d'épreuve <a id="open-an-event-file"></a>

**Ouvrir un fichier d'épreuve…** sur l'accueil ouvre une épreuve qui n'est pas dans **Épreuves
récentes**. Choisissez l'un de deux types de fichier :

- **`event.sqlite`, dans le dossier d'une épreuve.** tScore ouvre l'épreuve là où elle est, ne
  copie rien et la remet dans **Épreuves récentes**. Pour une épreuve retirée avec **Retirer de
  la liste**, une dont vous avez déplacé ou renommé le dossier (l'accueil indique **Dossier
  introuvable**), ou une gardée sur une clé USB ou dans un autre dossier.
- **Un fichier `.tscore`, enregistré sur un autre ordinateur** avec **Enregistrer en un seul
  fichier…**. tScore vérifie que le fichier est complet et intact, puis l'ouvre comme un nouveau
  dossier d'épreuve sur cet ordinateur, avec ses photos de cartons et les types de carton qu'elle utilise (une note dit lesquels ont été ajoutés). Rien de ce qui est déjà sur
  cet ordinateur n'est modifié. Pour continuer le pointage sur cet ordinateur (voir
  [Partager ou déplacer cette épreuve](backups.md#share-or-move-this-event)), ou,
  pour qui tient la série, pour récupérer la manche d'un club (voir
  [Sur l'ordinateur du responsable du championnat](series-across-clubs.md#on-the-series-keepers-laptop)).

Un fichier `.tscore` s'ouvre toujours comme une copie séparée : il ne se fond jamais dans une
épreuve déjà présente sur cet ordinateur.

### Ouvrir, restaurer ou importer ? <a id="open-restore-or-import"></a>

L'accueil propose trois façons de faire entrer une épreuve. Elles diffèrent par ce dont vous
partez :

- **Ouvrir un fichier d'épreuve…** : vous choisissez le `event.sqlite` d'une épreuve ou un
  fichier `.tscore`. Vous obtenez l'épreuve telle qu'elle est maintenant. Quand l'épreuve va bien
  mais n'est pas dans Épreuves récentes, ou quand **vous la déplacez exprès sur un autre
  ordinateur**.
- **Restaurer une sauvegarde…** : vous choisissez une sauvegarde de l'épreuve, dans son dossier
  `backups` ou sur la clé USB. Vous obtenez l'épreuve telle qu'elle était au moment de cette
  sauvegarde, dans un nouveau dossier nommé « … restored … ». Rien d'existant n'est modifié ; les
  cartons saisis après cette sauvegarde sont à ressaisir. Quand quelque chose a mal tourné (le
  fichier de l'épreuve est abîmé, l'ordinateur est mort) ou quand **vous devez revenir à un point
  antérieur**.
- **Importer un fichier de résultats…** : vous choisissez les résultats d'une épreuve passée,
  enregistrés en fichier `.json` du Trial Result Protocol (pas une épreuve tScore). Vous obtenez
  une nouvelle épreuve tScore construite à partir de ces résultats, ses cartons marqués comme
  importés. tScore liste ce qu'il a laissé de côté et tout classement différent du fichier. Pour
  faire entrer des résultats venus d'ailleurs que tScore, par exemple pour **le classement d'une
  série**.

En bref : **Ouvrir**, c'est l'épreuve telle qu'elle est maintenant, **Restaurer**, l'épreuve
telle qu'elle était lors d'une sauvegarde, et **Importer** fait d'un fichier de résultats venu
d'ailleurs une nouvelle épreuve. Les étapes sont dans
[Restaurer une épreuve depuis une sauvegarde](backups.md#restore-an-event-from-a-backup) et
[Importer un fichier de résultats](results.md#import-a-results-file).

## Gérer les épreuves : faire le tri dans les anciennes <a id="manage-events-tidy-up-old-events"></a>

Les photos de cartons prennent presque toute la place. Après une saison, **Gérer les épreuves**
sur l'écran d'accueil liste chaque épreuve de cet ordinateur avec la place que prennent ses
photos de cartons et tout le reste, si ses résultats sont définitifs, et quand elle a atteint
pour la dernière fois le deuxième emplacement de sauvegarde (USB). Cochez des épreuves, puis :

- **Supprimer les scans de cartons…** réduit chaque photo de carton à une petite copie, et
  retire les photos des cartons que le poste de scan n'a pas pu lire. Les pilotes, chaque score,
  le journal d'audit, les résultats et les sauvegardes restent, et les résultats
  peuvent toujours être rouverts. Si un résultat est contesté plus tard, vous n'aurez que la
  petite copie à regarder : marquez donc d'abord les résultats définitifs.
- **Supprimer l'épreuve…** déplace tout le dossier de l'épreuve dans la **Corbeille** de
  Windows, d'où il peut être restauré tant qu'elle n'est pas vidée. Tapez le code de l'épreuve
  pour confirmer. **Enregistrer d'abord une copie…** garde toute l'épreuve dans un seul fichier.
  Les sauvegardes sur une clé USB ne sont pas touchées.
- **Garder** fait que tScore ne propose plus cette épreuve pour le tri.

L'épreuve ouverte ne peut pas être triée avant d'être fermée. Quand des épreuves ont plus d'un
mois, une ligne sous **Épreuves récentes** le signale : **Faire le tri** ouvre Gérer les épreuves
avec ces épreuves cochées, et **Me le rappeler dans 30 jours** masque la ligne jusque-là. Elle
n'apparaît jamais un jour d'épreuve. Le menu **⋯** de chaque épreuve récente a aussi
**Afficher dans le dossier** et les mêmes choix de tri.
