<!-- translated-from: d81eba26 -->

# Types de carton <a id="card-types"></a>

tScore lit avec la caméra de documents les cartons de pointage poinçonnés des commissaires.
Chaque modèle de carton est un **type de carton** : sa taille, son nombre de lignes de zone, la
colonne qui correspond à chaque score, et la façon dont tScore le lit. Ouvrez **Types de carton**
sur l'écran d'accueil pour voir ceux que connaît cet ordinateur.

- **Intégrés à tScore** : les types de carton fournis avec tScore : **VIC 16 sections** (le carton
  du Victoria), **TAS 15 sections** (le carton à 15 lignes de Tasmanie), **TAS small 15
  sections** (le petit carton à 15 lignes de Tasmanie, aux lignes plus basses) et **NZ South Island
  15 sections** (un carton poinçonné sans colonne noire, trouvé par sa forme et son impression). Si
  une version antérieure de tScore a importé le carton de Tasmanie, ou si vous avez réglé le petit
  carton de Tasmanie ou le carton néo-zélandais à partir d'une photo, sur cet ordinateur, le carton intégré prend sa place, et les
  épreuves réglées avec votre copie s'ouvrent et se lisent comme avant.
- **Ajouter un type de carton à partir d'une photo** : réglez le carton de votre club, quel que soit
  son modèle (voir
  [Ajouter un type de carton à partir d'une photo](#add-a-card-type-from-one-photo)).
- **Importés sur cet ordinateur** : les types de carton réglés sur cet ordinateur ou venant d'un
  fichier `.tscore-card`.

> [!IMPORTANT]
> **tScore ne lit que les cartons poinçonnés.** Les cartons marqués au stylo (un trou fait au stylo,
> de l'encre sur un chiffre, un cercle autour ou un trait en travers) ne sont pas lus par la caméra :
> saisissez-les dans **Saisie manuelle**. Un type de carton réglé pour les marques au stylo dans une
> version précédente, comme **ACT 10 sections**, reste sur l'ordinateur pour qu'une épreuve déjà
> réglée avec lui s'ouvre encore. Il n'est pas proposé pour les nouvelles épreuves, ne peut pas être
> importé de nouveau, et le poste de scan indique d'utiliser la Saisie manuelle.

Tous les types de carton, intégrés à tScore ou ajoutés sur cet ordinateur, s'enregistrent de la même façon au Poste de scan : une personne confirme chaque carton, sauf si le poste active l'[enregistrement automatique](event-day.md#automatic-saving). C'est le poste qui décide, pas le type de carton.

## Utiliser un type de carton pour une épreuve <a id="use-a-card-type-at-an-event"></a>

Chaque type de carton de cet ordinateur est proposé dans les
[Réglages de l'épreuve](before-the-event.md#event-setup), sous **Types de carton**. Une nouvelle
épreuve commence avec les types de carton de son club cochés, quand tScore connaît le club (ou VIC
16 sections sinon), et tous ceux réglés ou importés sur cet ordinateur. tScore retient vos
changements pour la prochaine épreuve de ce club. Pour tout autre club, cochez **TAS 15 sections**, **TAS small 15 sections** ou **NZ South Island 15
sections** pour une épreuve qui l'utilise. Une épreuve peut en accepter plusieurs, par exemple les
deux cartons de Tasmanie quand un club écoule deux stocks de cartons : le Poste de scan lit chaque carton comme le type auquel il correspond (voir
[Épreuves avec plusieurs types de carton](event-day.md#events-with-more-than-one-card-type)).

Un type de carton appris ou importé est lu par rapport à son propre carton vierge.

Le Poste de scan trouve un carton à sa colonne noire des zones ou, si son type n'en a pas, à sa forme
et à ce qui y est imprimé. Un type de carton que la caméra ne trouve d'aucune des deux façons le
signale dans les Réglages de l'épreuve et dans Types de carton : _« La caméra ne trouve pas seule ce
type de carton. »_ Ses cartons se tapent dans la saisie manuelle. Pour réessayer, choisissez **Le
configurer à nouveau** et prenez une nouvelle photo d'un carton vierge (voir
[Ajouter un type de carton à partir d'une photo](#add-a-card-type-from-one-photo)).

Une épreuve déplacée avec **Enregistrer en un seul fichier…** emporte ses types de carton appris ou
importés (voir [Partager ou déplacer cette épreuve](backups.md#share-or-move-this-event)). Une
sauvegarde restaurée, ou un dossier d'épreuve copié à la main, ne fait que les nommer : importez-les
aussi sur l'autre ordinateur. En attendant, tScore dit lequel manque, et ses cartons sont saisis dans la Saisie manuelle (voir
[Un type de carton absent de cet ordinateur](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## Ce qui se passe quand un carton est lu <a id="what-happens-when-a-card-is-read"></a>

La caméra lit tous les cartons, quel que soit leur type. Ce qui change, c'est la suite : par
défaut une personne confirme chaque carton, et
l'[enregistrement automatique](event-day.md#automatic-saving), activé au Poste de scan, laisse
les cartons nets de tous les types s'enregistrer seuls.

| Le carton…                                                                                                                                              | Enregistrement automatique activé                                                                               | Enregistrement automatique désactivé                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| est net : chaque zone que roule le pilote est lue, et rien n'est poinçonné au-delà                                                                      | **Enregistré après le délai.** Un compte à rebours s'affiche ; Entrée enregistre tout de suite, Échap l'arrête. | **Affiché avec ce que tScore a lu.** Vérifiez-le et appuyez sur **Enregistrer cette lecture** (Entrée). Rien n'est enregistré avant. |
| a une zone que tScore ne peut pas lire avec certitude (pas de trou, deux trous, un trou pâle ou déchiré), ou des trous après la dernière zone du pilote | **Affiché au Poste de scan.** Appuyez sur **Envoyer dans À vérifier** (Entrée).                                 | Pareil.                                                                                                                              |
| ne peut pas être rattaché (pilote absent de l'épreuve, tour déjà rendu, mauvais jour ou mauvais tour)                                                   | **Pas enregistré.** Le Poste de scan dit pourquoi ; corrigez l'étiquette ou l'engagement et relisez-le.         | Pareil.                                                                                                                              |

**Envoyer un carton dans À vérifier l'enregistre.** Le carton et sa **photo** y sont enregistrés
sur-le-champ. Les zones que tScore a lues nettement sont gardées ; les zones douteuses restent
vides. Dans À vérifier, une personne regarde la photo et remplit les vides, et le tour du pilote
est complet dès qu'elle l'a fait. Rien n'est jeté, et il n'est pas nécessaire de garder le carton
papier dans une pile à part.

**Chaque carton enregistré garde sa photo**, quelle que soit la façon dont il a été enregistré :
automatiquement, confirmé avec Entrée, ou envoyé dans À vérifier. Les photos sont dans le dossier
`cards` de l'épreuve et peuvent être ouvertes plus tard depuis les cartons du pilote, pour une
réclamation ou une vérification. Les cartons saisis dans la Saisie manuelle n'ont pas de photo.

**Échap** au Poste de scan jette la lecture en cours sans rien enregistrer, pour que vous
puissiez relire le carton.

**Quels types de carton peuvent s'enregistrer seuls ?** Tous, dès que le poste active l'[enregistrement automatique](event-day.md#automatic-saving) : c'est le poste qui décide, pas le type de carton. Il est désactivé pour chaque nouvelle épreuve, donc une personne confirme chaque carton jusqu'à ce que le poste l'active. Même activé, un carton avec une zone incertaine, un carton lu avec un autre nombre de lignes que son type, et un pilote proposé d'après le numéro imprimé sur l'étiquette attendent toujours une personne, tout comme un carton de deux types cochés qui [se ressemblent pour la caméra](event-day.md#card-types-that-look-alike). Un score faux enregistré sans rien dire est l'erreur la plus coûteuse que le scanner puisse faire.

[Cas particuliers des cartons](card-exceptions.md) explique, cas par cas, ce que fait tScore d'une
correction, d'une zone oubliée, d'un trou déchiré, d'une étiquette illisible, et plus.

## Ajouter un type de carton à partir d'une photo <a id="add-a-card-type-from-one-photo"></a>

Si le carton de votre club n'est pas intégré à tScore et qu'aucun autre club ne vous a envoyé de
fichier `.tscore-card`, réglez-le à partir d'une photo d'un carton vierge. tScore trouve le carton sur
la photo et place un cercle sur chaque score imprimé. Vous faites glisser les cercles décalés. Il n'y a
pas de coins à marquer ni rien à mesurer avec une règle.

1. Ouvrez **Types de carton**, puis choisissez **Ajouter un type de carton à partir d'une
   photo…**. (Le Poste de scan le propose aussi, une fois, quand il voit un carton avec une
   colonne noire auquel ne correspond aucun des types de carton de l'épreuve.)
2. Posez un carton vierge sur le tapis noir, en-tête en haut, et choisissez **Photographier le
   carton vierge**. Le carton entier doit être sur la photo. Si le tour du carton n'est pas le tapis
   sombre, tScore dit **Posez le carton sur le tapis noir** ; sur une table ou un papier clairs, il
   n'utilise pas la photo, car un fond clair gâche l'image du carton vierge.
3. Vérifiez que chaque cercle rouge se trouve **sur un score imprimé**, là où va la marque, et pas dans
   un espace entre deux. Le numéro de zone de chaque ligne s'affiche à côté d'elle : une ligne qui
   commence au mauvais endroit se voit tout de suite. Si les cercles sont décalés :
   - **Chiffres orange**, au-dessus des colonnes : faites glisser chacun sur le côté jusqu'à son
     score imprimé. Toute sa colonne suit. Glisser un chiffre vers le haut ou le bas déplace la ligne
     du haut.
   - **Poignée bleue Zone 1**, à côté de la ligne du haut : faites glisser la ligne du haut sur la
     zone 1.
   - **Poignée bleue de la dernière zone**, à côté de la ligne du bas : faites glisser la ligne du
     bas sur la dernière zone. tScore répartit également les lignes entre les deux.

   Quand vous pointez une poignée, la ligne ou la colonne qu'elle déplace s'éclaire. Vous pouvez
   aussi faire glisser n'importe quel cercle rouge : sur le côté, il déplace sa colonne ; vers le
   haut ou le bas sur la première ou la dernière ligne, cette ligne ; sur une autre ligne, toutes
   les lignes ensemble.

   **Comment placer les cercles** s'ouvre tout seul la première fois que vous réglez un carton sur
   un ordinateur : une courte animation d'une main qui fait ces étapes. **Montrez-moi** la rejoue.
   **Zoom avant** agrandit l'image. Au clavier, appuyez sur Tab jusqu'au chiffre d'une colonne ou à
   la poignée d'une ligne, puis utilisez les flèches (avec Maj pour de plus grands pas).

4. Vérifiez le reste à côté de l'image :
   - **Nom du type de carton** : remplacez-le par le nom de votre carton.
   - **Zones** : combien de lignes de scores a le carton.
   - **Scores, de gauche à droite** : ce que vaut chaque colonne. tScore lit les chiffres imprimés,
     quel que soit leur ordre. S'il ne peut pas en lire un, il indique la colonne et propose un score :
     vérifiez-le sur le carton. Les chiffres entourés d'un cercle imprimé sont souvent illisibles. **Retirer** enlève une colonne et **Ajouter une colonne** en met
     une ; un carton doit en avoir de 3 à 10.
   - **Comment les commissaires corrigent une erreur**. Un trou faible, ou une ligne avec deux trous,
     va à une personne, tout comme le carton entier quand trois lignes ou plus ont deux trous.
5. Choisissez **Enregistrer le type de carton**. Il apparaît sous **Importés sur cet ordinateur** et
   est proposé dans les Réglages de l'épreuve dès lors.

Quand tScore trouve le carton mais pas ses scores, il dit **Faites glisser les cercles sur les
scores** et commence avec des cercles répartis également sur le carton. Si tScore voit aux chiffres que le carton était à l'envers, il
tourne l'image et le dit. S'il est encore à l'envers ou sur le côté, choisissez **Tourner le carton d'un quart de tour** jusqu'à ce qu'il soit droit. tScore a
besoin d'une ligne par zone, avec les scores en colonnes.

**Un carton sans colonne noire des zones** se règle de la même façon. Au Poste de scan, la caméra le
trouve à sa forme et à ce qui y est imprimé : gardez donc le carton entier dans l'image, sur le tapis
noir, sans bord coupé ni caché. Quand vous enregistrez le type de carton, tScore vérifie qu'il trouve
ainsi le carton vierge. S'il n'y arrive pas, il le dit, et les cartons de ce type se tapent dans la
saisie manuelle.

Une photo ne peut pas mesurer des millimètres, et tScore n'en a pas besoin : il mesure tout d'après
l'impression du carton lui-même, si bien que sa taille ne change jamais la lecture.

Sur un carton avec une colonne noire des zones, tScore place les lignes sur les traits imprimés entre
elles, et s'accommode donc de :

- **Des numéros de zone qui remplissent la colonne**, comme un 15 à deux chiffres d'un bord à
  l'autre.
- **Une ligne d'en-tête plus basse ou plus haute qu'une ligne de score**, d'environ 0,4 à 1,2
  ligne de haut. Au Poste de scan, l'étiquette d'un pilote peut couvrir presque tout l'en-tête,
  tant que le trait de la première ligne reste visible.
- **Une colonne noire qui sort gris foncé** à la caméra.
- **Une colonne gris clair sur du carton de couleur**. tScore affiche
  comme probables les scores qu’il y lit, et vous confirmez chacun.
- **Une colonne des zones sur le côté du carton**, tant qu'une bande de carton se voit de chaque
  côté. Vérifiez les scores sur le carton.
- **Une colonne sans case d'en-tête** au-dessus de la zone 1.
- **Une caméra qui n'est pas d'équerre avec le carton** : tScore admet des lignes qui paraissent
  jusqu'à environ un cinquième plus courtes à un bout du carton qu'à l'autre (le carton un peu
  plus étroit à ce bout), comme les montre une caméra de documents inclinée d'environ 15° par
  rapport à la verticale. Au-delà, remettez la caméra d'équerre au-dessus du tapis et reprenez la
  photo. La même tolérance s'applique au Poste de scan.

Un type de carton n'est lu qu'avec son propre nombre de lignes. Un carton avec plus ou moins de
lignes (par exemple un carton à 15 lignes avec un type à 16 lignes) n'est pas lu du tout comme ce
type : réglez un type de carton pour lui à partir d'un carton vierge.

Si un reflet cache une partie de la colonne des zones, tScore le dit au lieu de ne compter que
certaines lignes : déplacez la lumière ou le carton jusqu'à ce que toute la colonne paraisse sombre,
et reprenez la photo.

Si la photo ne montre aucun carton, ou si le carton est coupé, trop petit ou trop tourné, tScore
le dit : reprenez la photo. Rien n'est jamais enregistré sans que vous choisissiez de l'enregistrer.

tScore garde chaque photo qu'il lit de cette façon, que la lecture ait marché ou non, pour qu'un
problème puisse être étudié sans reprendre la photo. Il garde les 20 dernières, dans le dossier
`card-setup` du dossier de données de tScore (à côté du dossier `logs`), chacune avec une note de
ce qui a été trouvé. Quand une lecture échoue, **Enregistrer cette photo…** enregistre la photo à
l'endroit choisi, pour l'envoyer avec un signalement de problème. Pour les envoyer toutes, cochez
**Inclure les photos de cartons** dans [Signaler un problème](troubleshooting.md#get-help).

## L'essayer sur des cartons remplis <a id="try-it-on-marked-cards"></a>

Vous pouvez sauter cette partie. Avant d'enregistrer un nouveau type de carton, choisissez **L'essayer
sur des cartons remplis…** pour voir si tScore le lit bien et adapter ses réglages de lecture à vos
propres marques. Il vous faut au moins 3 cartons remplis ; 5 à 10 c'est mieux, avec une ou deux lignes
corrigées (des scores inventés conviennent).

1. Montrez à tScore les cartons remplis un par un. Il note ce qu'il a lu : comparez chaque ligne avec
   le carton et corrigez ce qui est faux, en choisissant **Aucune marque** pour une ligne vide.
2. Choisissez **Étape suivante** pour voir, carton par carton, combien de lignes il a bien lues,
   combien il a laissées à une personne et combien il a mal lues. Si peu de lignes sont bien lues, les
   cercles ne sont sans doute pas sur les scores : choisissez **Revenir aux cercles** pour les
   déplacer. Vos cartons et réponses sont gardés.
3. Choisissez **Utiliser ces réglages**, puis **Enregistrer le type de carton**.

Seule la photo du carton vierge est gardée avec le type de carton ; les cartons remplis ne sont jamais
enregistrés ni partagés.

> [!TIP]
> Pour essayer tout cela sans caméra, choisissez **S'entraîner avec un carton dessiné** et **Ajouter un
> carton rempli dessiné** : tScore vous dessine le carton régional (16 lignes).

## Utiliser des photos à la place de la caméra <a id="use-photos-instead-of-the-camera"></a>

Chaque étape avec image propose aussi **Utiliser une photo…** : ouvrez un JPEG ou un PNG du carton au
lieu de prendre une image avec la caméra. Servez-vous-en pour régler le carton d'une autre région à
partir des photos qu'un club envoie par e-mail, ou pour essayer tScore avec un téléphone ou un scanner
à plat avant d'acheter la caméra. Cela marche sans caméra branchée, et on peut mélanger photos et
images de la caméra. Photographiez le carton sur un fond sombre, le carton entier sur la photo. Les
grandes photos sont réduites à la taille de travail de la caméra. Les photos restent sur cet
ordinateur.

Une photo de téléphone n'a pas la même lumière, la même netteté ni le même angle que la caméra de
documents sur son pied. Un type de carton réglé seulement à partir de photos indique **Appris à partir
de photos : vérifiez-le avec votre caméra avant une épreuve** dans Types de carton : scannez avec lui
quelques cartons remplis au Poste de scan, et réglez-le à nouveau avec une image de la caméra si
beaucoup de lignes vont à une personne.

Pour prendre de bonnes photos, voyez [Your club's card](https://offdarecord.github.io/tScore/cards.html) (en anglais) sur le site de
tScore : une feuille d'une page à imprimer ou à transmettre, avec une bonne photo à côté des
erreurs courantes.

Les photos de cartons peuvent montrer des noms de pilotes. Les photos envoyées par e-mail aux
responsables de tScore restent privées et ne sont jamais partagées ni publiées. Ne les publiez
nulle part en public, par exemple dans un ticket GitHub.

## Importer un type de carton <a id="import-a-card-type"></a>

Quand un autre club vous envoie un fichier `.tscore-card` (par e-mail ou sur une clé USB) :

1. Ouvrez **Types de carton**, puis choisissez **Importer un type de carton…**.
2. Choisissez le fichier. tScore le vérifie, puis le range sous **Importés sur cet ordinateur**.

Importer un fichier plus récent pour le même type de carton remplace l'ancien. Un fichier qui
n'est pas un type de carton, ou qui a été endommagé ou modifié, est refusé et rien ne change (voir
[TS-CARD-009](errors.md#ts-card-009)). Un type de carton intégré à tScore ne peut pas être
remplacé par un fichier ([TS-CARD-010](errors.md#ts-card-010)).

Les types de carton importés sont gardés dans les réglages de tScore sur cet ordinateur : importez
donc le fichier sur chaque ordinateur qui lit des cartons.

## Renommer un type de carton <a id="rename-a-card-type"></a>

Choisissez **Renommer…** à côté d'un type de carton sous **Importés sur cet ordinateur** et
saisissez son nouveau nom. Seul le nom change : la façon dont tScore lit le carton, et toutes les
épreuves qui l'utilisent, restent les mêmes. Un nom ne peut pas être vide, et chaque type de
carton de cet ordinateur doit avoir le sien. Les types de carton intégrés à tScore gardent leurs
noms d'origine.

Un fichier partagé porte le nom qu'a le type de carton au moment du partage. Importer un fichier
plus récent pour un type de carton que vous avez déjà garde le nom que vous lui avez donné ici.

## Partager le type de carton de votre club <a id="share-your-clubs-card-type"></a>

Si le type de carton de votre club n'est pas encore intégré à tScore, partagez-le avec les
responsables de tScore pour qu'une version ultérieure l'intègre pour tous les clubs.

1. Ouvrez **Types de carton**, puis choisissez **Partager…** à côté du type de carton.
2. Vérifiez **Ce que contient le fichier** : les réglages du type de carton et une image d'un
   carton vierge, et rien d'autre. Aucun pilote, score ni détail d'épreuve n'est jamais dans le
   fichier.
3. Si vous le souhaitez, saisissez votre **Club** et votre **Région**, pour que les responsables
   puissent vous citer.
4. Choisissez **Enregistrer le fichier…** et choisissez où l'enregistrer.
5. Choisissez **L'envoyer par e-mail…**. Votre propre logiciel de messagerie s'ouvre avec un
   e-mail aux responsables déjà rempli. **Joignez vous-même le fichier enregistré**, puis envoyez.
   **Afficher le fichier** ouvre le dossier où il se trouve.

tScore n'envoie jamais rien de lui-même : vous pouvez donc enregistrer le fichier sur le lieu de
l'épreuve et l'envoyer plus tard de chez vous. Si vous utilisez une messagerie en ligne,
choisissez **Copier l'adresse** et collez-la dans un nouvel e-mail. Si vous avez un compte
GitHub, vous pouvez utiliser à la place le formulaire **New card type** (en anglais). Pas de tScore
ni de caméra sous la main ? Envoyez plutôt des photos du carton (voir
[Your club's card](https://offdarecord.github.io/tScore/cards.html)).

> [!TIP]
> En attendant qu'une version intègre votre type de carton, passez le fichier `.tscore-card`
> directement aux autres clubs : ils peuvent l'importer de la même façon.
