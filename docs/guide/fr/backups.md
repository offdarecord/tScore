<!-- translated-from: ca4bba80 -->

# Sauvegardes et restauration <a id="backups-and-restore"></a>

## Ce que tScore fait pour vous <a id="what-tscore-does-for-you"></a>

- **Enregistrement.** Chaque modification est enregistrée dès qu'elle est faite. Il n'y a pas de
  bouton Enregistrer, et rien n'est perdu si l'ordinateur tombe en panne de batterie ou si
  tScore se ferme.
- **Sauvegardes automatiques.** Dans les cinq minutes qui suivent une modification, et à la
  fermeture de l'épreuve, tScore copie l'épreuve dans le dossier `backups` de l'épreuve. Les 20
  plus récentes sont gardées.
- **Une copie hors de cet ordinateur.** Chaque sauvegarde est aussi copiée sur une clé USB ou un
  autre disque de votre choix, et dans un dossier cloud synchronisé quand cet ordinateur en a un
  (voir plus bas) : un ordinateur en panne ou volé n'emporte pas l'épreuve avec lui. L'un ou
  l'autre suffit ; les deux, c'est mieux.

**Copies de cette épreuve**, sur l'écran **Réglages de l'épreuve**, répond à une question :
cette épreuve est-elle à l'abri ? À côté de son titre, **Copiée hors de cet ordinateur** veut
dire oui. **À vérifier** veut dire que rien n'est encore hors de l'ordinateur, ou qu'une clé USB
choisie n'est pas branchée. **Une copie a échoué** donne la raison, avec **Réessayer**. En
dessous, une ligne par copie :

- **Sur cet ordinateur** : l'épreuve, enregistrée au fil de l'eau, et le nombre de sauvegardes.
- **Hors de cet ordinateur** : chaque copie hors de l'ordinateur, avec l'heure de la dernière.
  tScore nomme un service cloud (OneDrive, Dropbox, Google Drive ou iCloud Drive) seulement
  quand il en trouve un.

Posez le pointeur sur le nom d'une ligne pour voir son dossier. **Ouvrir le dossier** l'ouvre
dans l'explorateur de fichiers ; le menu **⋯** copie son chemin et ouvre le dossier des
sauvegardes. Le **ⓘ** à côté d'un nom l'explique. **Sauvegarder maintenant**, à côté du titre,
fait une sauvegarde tout de suite, partout, par exemple juste avant de changer quelque chose
d'important.

## Ajouter une clé USB ou un disque <a id="add-a-usb-stick-or-drive"></a>

1. Branchez une clé USB.
2. Dans les **Réglages de l'épreuve**, sous **Copies de cette épreuve**, choisissez **Ajouter une
   clé USB ou un disque…** et choisissez un dossier sur la clé. tScore y fait aussitôt une
   sauvegarde.
3. Laissez la clé branchée pendant toute l'épreuve.

La clé USB appartient à l'ordinateur, pas à l'épreuve : elle reste réglée pour votre prochaine
épreuve. Son menu **⋯** propose **Utiliser une autre clé USB ou un autre disque…** et **Ne plus
copier vers ce disque**.

Si la clé est retirée, le [Contrôle préalable](before-the-event.md#pre-event-check) et **Copies
de cette épreuve** le signalent. Le pointage fonctionne toujours, mais il n'y a plus de copie sur
la clé jusqu'à son retour.

Le **⚙** à côté de **Hors de cet ordinateur** propose **Copier aussi les photos des cartons**,
pour toutes les copies hors de l'ordinateur. C'est désactivé au départ : les photos prennent le
plus de place, et elles montrent les noms des pilotes.

## Les épreuves, OneDrive et les autres dossiers synchronisés <a id="events-and-onedrive-and-other-synced-folders"></a>

Une épreuve ouverte est une base de données faite de trois fichiers qui fonctionnent ensemble :
`event.sqlite` et, tant qu'elle est ouverte, `event.sqlite-wal` (les cartons les plus récents) et
`event.sqlite-shm`. Un service de synchronisation comme OneDrive, Dropbox, Google Drive ou iCloud
Drive envoie chaque fichier à son propre rythme, donc :

- la copie dans le cloud peut mélanger deux moments, et peut ne pas s'ouvrir ;
- deux ordinateurs connectés au même compte (un identifiant partagé du club) peuvent écraser les
  cartons l'un de l'autre ;
- un envoi peut bloquer un fichier juste au moment où tScore enregistre un carton ;
- les noms des pilotes et les photos des cartons partent vers le compte auquel l'ordinateur est
  connecté.

C'est pourquoi tScore garde les épreuves en cours hors des dossiers synchronisés :

- **Où les épreuves sont enregistrées.** Sur beaucoup d'ordinateurs Windows récents, la
  « sauvegarde des dossiers » de OneDrive place Documents dans OneDrive. Quand Documents est
  synchronisé, tScore enregistre plutôt les épreuves dans un dossier **tScore** de votre dossier
  personnel (par exemple `C:\Users\Sam\tScore`), auquel OneDrive ne touche pas. Quand Documents
  n'est pas synchronisé, les épreuves restent dans Documents, comme avant.
- **Les sauvegardes vont quand même dans le cloud.** Chaque sauvegarde est un seul fichier
  complet et cohérent : on peut donc la synchroniser sans risque. Quand les épreuves sont hors de
  Documents, chaque sauvegarde est aussi copiée dans **tScore backups** dans Documents, où
  OneDrive (ou iCloud Drive) en garde une copie hors de l'ordinateur. Les photos des cartons ne
  sont copiées que si vous cochez **Copier aussi les photos des cartons** (le **⚙** à côté de
  **Hors de cet ordinateur**) : elles prennent le plus de place et montrent les noms des pilotes.
- **Déplacer les épreuves que vous avez déjà.** La première fois que tScore démarre avec des
  épreuves encore dans Documents, il propose de les déplacer. Choisissez **Déplacer les
  épreuves** (aucune épreuve ne doit être ouverte). Chaque épreuve est copiée, la copie est
  vérifiée, et seulement ensuite l'ancienne est retirée (vers la Corbeille). La liste des
  épreuves récentes et vos championnats suivent. Si quelque chose se passe mal, rien n'est
  déplacé et tScore le dit : vos épreuves restent exactement où elles étaient. **Pas
  maintenant** est mémorisé ; **Gérer les épreuves** propose toujours **Déplacer les épreuves**
  quand vous êtes prêt.
- **Une épreuve dans un dossier synchronisé s'ouvre quand même**, avec un avertissement, et le
  [Contrôle préalable](before-the-event.md#pre-event-check) la signale. Pour la garder sur cet
  ordinateur, fermez-la, déplacez son dossier dans le dossier des épreuves de tScore (indiqué en
  bas de l'écran d'accueil) et ouvrez-la depuis là avec **Ouvrir un fichier d'épreuve…**.

## Où tScore range ses fichiers <a id="where-tscore-keeps-things"></a>

**À propos** (en haut à droite) liste chacun des emplacements ci-dessous avec son vrai chemin
sur cet ordinateur et un bouton **Ouvrir le dossier**. Les chemins sont des exemples pour un
utilisateur Windows nommé Sam.

- **Épreuves** : un dossier par épreuve, avec ses photos de cartons et son dossier `backups`.
  Les points du championnat sont dans le dossier `Series` qu'il contient. C'est
  `C:\Users\Sam\tScore` quand Documents est synchronisé (OneDrive, etc.), sinon
  `Documents\tScore`.
- **Sauvegardes dans le cloud** : une copie de chaque sauvegarde dans **tScore backups** dans
  Documents, pour que OneDrive ou iCloud Drive en garde une copie hors de cet ordinateur.
  Affiché seulement quand Documents est synchronisé.
- **Réglages de cet ordinateur** : langue, caméra, clé USB, types de carton appris et photos
  de réglage des cartons. Sous Windows, c'est `C:\Users\Sam\AppData\Roaming\tScore`, un
  dossier caché ; sur Mac, `Library/Application Support/tScore` dans votre dossier personnel.
- **Journal** : ce que tScore a fait et ce qui lui est arrivé (la caméra, la mise en veille, les
  erreurs), pour comprendre un problème, dans `logs\main.log` dans le dossier des réglages. Les
  jours précédents sont gardés à côté, de `main.1.log` à `main.3.log`. Il ne contient que des
  numéros, jamais le nom des pilotes.

Les mises à jour téléchargées vont dans un dossier à part (`AppData\Local\tscore-updater` sous
Windows). tScore s'en occupe et vous n'avez jamais besoin de l'ouvrir, donc il n'est pas listé.

**Pourquoi les épreuves ne sont pas dans Documents.** Sur beaucoup d'ordinateurs, Documents est
synchronisé avec le cloud, et une épreuve ouverte dans un dossier synchronisé peut être
abîmée ou écrasée (voir
[Les épreuves, OneDrive et les autres dossiers synchronisés](#events-and-onedrive-and-other-synced-folders)).
Les sauvegardes arrivent quand même dans le cloud, chacune comme un fichier complet.

**Pourquoi les réglages restent sur chaque ordinateur.** La caméra et la clé USB appartiennent à
l'ordinateur du poste, pas à une épreuve. Restaurer une épreuve, ou la déplacer sur un autre
ordinateur, n'apporte jamais la caméra ou la clé USB d'un autre ordinateur. Les types de carton
sont l'exception : une épreuve enregistrée en un seul fichier emporte les types de carton
qu'elle utilise (voir [Partager ou déplacer cette épreuve](#share-or-move-this-event)). Une
sauvegarde restaurée ne le fait pas : importez alors son fichier `.tscore-card` sur l'autre
ordinateur (voir [Importer un type de carton](card-types.md#import-a-card-type)).

## Restaurer une épreuve depuis une sauvegarde <a id="restore-an-event-from-a-backup"></a>

À utiliser si le fichier de l'épreuve est endommagé, si l'ordinateur est hors service, ou s'il
faut revenir à un moment antérieur. (Vous hésitez entre ouvrir, restaurer et importer ? Voir
[Ouvrir, restaurer ou importer ?](getting-started.md#open-restore-or-import).)

1. Sur l'Accueil, choisissez **Restaurer une sauvegarde…**.
2. Choisissez une sauvegarde : dans le dossier `backups` de l'épreuve, ou sur la clé USB. Les
   sauvegardes sont nommées d'après l'heure où elles ont été faites.
3. tScore l'ouvre comme un **nouveau dossier d'épreuve** nommé « … restored … ». Rien de ce qui
   existe n'est modifié ni écrasé.

Vérifiez l'épreuve restaurée (Pilotes, Avancement et Résultats), puis continuez à pointer
dedans. Les cartons saisis après cette sauvegarde doivent être saisis de nouveau.

> [!TIP]
> Sur un nouvel ordinateur : installez tScore, branchez la clé USB et utilisez **Restaurer une
> sauvegarde…** avec la sauvegarde la plus récente de la clé.

## Partager ou déplacer cette épreuve <a id="share-or-move-this-event"></a>

Les types de carton que le fichier emporte sont ajoutés à cet ordinateur, et une note dit
lesquels. Si cet ordinateur en a déjà un du même nom réglé autrement, le sien est gardé.

Pour envoyer une épreuve à quelqu'un d'autre (un autre club, le responsable du championnat, un
bénévole avec un ordinateur de secours) ou pour continuer à pointer sur un autre ordinateur,
enregistrez-la en un seul fichier. Ne copiez pas les fichiers du dossier de l'épreuve : ce sont
les fichiers de travail de tScore, et les cartons les plus récents n'y sont peut-être pas
encore.

1. Dans les **Réglages de l'épreuve**, sous **Partager ou déplacer cette épreuve**, choisissez
   **Enregistrer en un seul fichier…**, lisez la note, et choisissez **Choisir où
   enregistrer…**. (Dans **Gérer les épreuves**, **Enregistrer en un seul fichier…** fait la même
   chose pour n'importe quelle épreuve, sans l'ouvrir.) Le nom proposé contient la date, le code
   et le nom de l'épreuve, par exemple `2027-02-06 ECT Example Club Trial.tscore`. Il contient
   toute l'épreuve, avec les photos des cartons, dans un seul fichier `.tscore`, et tScore le
   vérifie une fois enregistré : un message donne son nom et sa taille, avec **Afficher dans le
   dossier**. Envoyez-le par clé USB, par e-mail ou par un lien de partage.
2. **Passer sur un autre ordinateur** (l'ordinateur du secrétariat flanche, ou une autre personne
   prend le relais) : sur l'autre ordinateur, choisissez **Ouvrir un fichier d'épreuve…** sur
   l'Accueil et choisissez le fichier `.tscore`. tScore vérifie que la copie est complète et
   intacte, puis l'ouvre comme un nouveau dossier d'épreuve. Rien de ce qui est déjà sur cet
   ordinateur n'est modifié.
   Un fichier `.tscore` peut contenir jusqu'à 2 Go, assez pour 250 pilotes sur 3 jours de 5 tours
   avec une photo de chaque carton. S'il est plus gros, tScore le refuse et ne modifie rien.
3. Continuez à pointer **uniquement sur cet ordinateur**. Les cartons saisis sur le premier
   ordinateur après l'enregistrement de la copie n'y seront pas.

**Partager une copie** (pour que quelqu'un la consulte, ou en secours) ne pose pas de problème,
mais un seul ordinateur doit continuer à saisir des cartons : les copies ne peuvent pas être
fusionnées. Le fichier contient les noms des pilotes et les photos des cartons : ne l'envoyez
qu'aux personnes qui doivent l'avoir.

Les sauvegardes et les résultats enregistrés ne sont pas dans le fichier : l'autre ordinateur
fait les siens.
