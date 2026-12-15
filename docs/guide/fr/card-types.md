<!-- translated-from: 40c86751 -->

# Types de carton <a id="card-types"></a>

tScore lit avec la caméra de documents les cartons de pointage poinçonnés des commissaires.
Chaque modèle de carton est un **type de carton** : sa taille, son nombre de lignes de zone, la
colonne qui correspond à chaque score, et la façon dont tScore le lit. Ouvrez **Types de carton**
sur l'écran d'accueil pour voir ceux que connaît cet ordinateur.

- **Intégrés à tScore** : les types de carton fournis avec tScore : **VIC 16 sections** (le carton
  du Victoria) et **TAS 15 sections** (le carton à 15 lignes de Tasmanie). Si une version antérieure de tScore a importé le carton de Tasmanie sur cet
  ordinateur, le carton intégré prend sa place, et les épreuves réglées avec la copie importée
  s'ouvrent et se lisent comme avant.
- **Ajouter un type de carton à partir d'une photo** et **Apprendre un carton** : réglez le carton
  de votre club (voir
  [Ajouter un type de carton à partir d'une photo](#add-a-card-type-from-one-photo) et
  [Apprendre votre carton à tScore](#teach-tscore-your-card)).
- **Importés sur cet ordinateur** : les types de carton réglés sur cet ordinateur ou venant d'un
  fichier `.tscore-card`.

Tous les types de carton, intégrés à tScore ou ajoutés sur cet ordinateur, s'enregistrent de la même façon au Poste de scan : une personne confirme chaque carton, sauf si le poste active l'[enregistrement automatique](event-day.md#automatic-saving). C'est le poste qui décide, pas le type de carton.

## Utiliser un type de carton pour une épreuve <a id="use-a-card-type-at-an-event"></a>

Chaque type de carton de cet ordinateur est proposé dans les
[Réglages de l'épreuve](before-the-event.md#event-setup), sous **Types de carton**. Une nouvelle
épreuve accepte d'office VIC 16 sections et tous les types de carton réglés ou importés sur cet
ordinateur ; cochez **TAS 15 sections** pour une épreuve qui l'utilise. Une épreuve peut en accepter
plusieurs : le Poste de scan lit chaque carton comme le type auquel il correspond (voir
[Épreuves avec plusieurs types de carton](event-day.md#events-with-more-than-one-card-type)).

Un type de carton appris ou importé est lu par rapport à son propre carton vierge.

Le Poste de scan trouve les cartons par leur colonne noire. Un type de carton réglé autrement (par
exemple en marquant ses coins, comme certains types appris l'ont été) n'est jamais essayé par le
poste : ses cartons peuvent donc être lus comme un autre type. Les Réglages de l'épreuve et Types
de carton le signalent à côté : _« La caméra ne trouve pas seule ce type de carton. »_ Choisissez
**Le configurer à nouveau** et prenez une photo d'un carton vierge (voir
[Ajouter un type de carton à partir d'une photo](#add-a-card-type-from-one-photo)).

Le fichier d'épreuve nomme ses types de carton mais ne les contient pas. Si vous passez une
épreuve sur un autre ordinateur, importez-y aussi ses types de carton appris ou importés. En
attendant, tScore dit lequel manque, et ses cartons sont saisis dans la Saisie manuelle (voir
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

**Quels types de carton peuvent s'enregistrer seuls ?** Tous, dès que le poste active l'[enregistrement automatique](event-day.md#automatic-saving) : c'est le poste qui décide, pas le type de carton. Il est désactivé pour chaque nouvelle épreuve, donc une personne confirme chaque carton jusqu'à ce que le poste l'active. Même activé, un carton avec une zone incertaine, un carton lu avec un autre nombre de lignes que son type, et un pilote proposé d'après le numéro imprimé sur l'étiquette attendent toujours une personne. Un score faux enregistré sans rien dire est l'erreur la plus coûteuse que le scanner puisse faire.

[Cas particuliers des cartons](card-exceptions.md) explique, cas par cas, ce que fait tScore d'une
correction, d'une zone oubliée, d'un trou déchiré, d'une étiquette illisible, et plus.

## Ajouter un type de carton à partir d'une photo <a id="add-a-card-type-from-one-photo"></a>

Si le carton de votre club n'est pas intégré à tScore et qu'aucun autre club ne vous a envoyé de
fichier `.tscore-card`, réglez-le à partir d'une photo d'un carton vierge. L'essentiel de ce dont
tScore a besoin est imprimé sur le carton : il le lit donc dans l'impression : la colonne noire
des zones, le nombre de lignes, l'emplacement des cases de score sur chaque ligne, et la forme du
carton. Cela prend une minute.

1. Ouvrez **Types de carton**, puis choisissez **Ajouter un type de carton à partir d'une
   photo…**. (Le Poste de scan le propose aussi, une fois, quand il voit un carton avec une
   colonne noire auquel ne correspond aucun des types de carton de l'épreuve.)
2. Posez un carton vierge sur le tapis noir, en-tête en haut, et choisissez **Photographier le
   carton vierge**. Si le tour du carton n'est pas le tapis sombre, tScore dit **Posez le carton
   sur le tapis noir** ; sur une table ou un papier clairs, il n'utilise pas la photo, car un fond
   clair gâche l'image du carton vierge.
3. tScore montre le carton avec ce qu'il a trouvé dessiné dessus (les lignes en bleu, un cercle
   rouge sur chaque case de score, le score de chaque case au-dessus) et une ligne comme
   _15 zones · scores 0 1 | 2 3 5 · poinçonné. Est-ce juste ?_ Comparez avec le carton :
   - **Nom du type de carton** : remplacez-le par le nom de votre carton.
   - **Scores, de gauche à droite** : tScore propose les scores du carton régional, 0 et 1 à
     gauche de la colonne et 2, 3 et 5 à droite. Si les cases de votre carton correspondent à
     d'autres scores, saisissez-les. tScore ne lit pas les chiffres imprimés : il signale donc
     quand les cases ne correspondent pas au carton régional et que ses scores sont une
     supposition.
   - **Comment les commissaires marquent un score** (trou poinçonné, trou fait au stylo, ou
     encre) et **Comment les commissaires corrigent une erreur** : un clic chacun.
4. Choisissez **Oui, enregistrer**. Le type de carton apparaît sous **Importés sur cet
   ordinateur**. Ou choisissez **Pas tout à fait** pour ouvrir
   [Apprendre un carton](#teach-tscore-your-card) avec tout ce qui a été trouvé déjà rempli, et y
   changer ce qui ne va pas.

Une photo ne peut pas mesurer des millimètres : tScore montre donc la forme du carton (combien de
fois il est plus haut que large) plutôt qu'une taille. Il mesure tout ce qu'il lit en largeurs de
la colonne noire du carton : la taille du carton ne change donc jamais la lecture des cartons. Si
vous voulez que le type de carton garde la taille réelle du carton, choisissez **Pas tout à
fait** et saisissez-la dans Apprendre un carton, mesurée avec une règle.

tScore place les lignes sur les traits imprimés qui les séparent ; il s'en sort donc avec :

- **Des numéros de zone qui remplissent la colonne**, comme un 15 à deux chiffres d'un bord à
  l'autre.
- **Une ligne d'en-tête plus basse ou plus haute qu'une ligne de score**, d'environ 0,4 à 1,2
  ligne de haut. Au Poste de scan, l'étiquette d'un pilote peut couvrir presque tout l'en-tête,
  tant que le trait de la première ligne reste visible.
- **Une colonne noire qui sort gris foncé** à la caméra.
- **Une colonne des zones sur le côté du carton**, tant qu'une bande de carton se voit de chaque
  côté. Les scores sont alors une supposition : vérifiez-les sur le carton.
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
le dit : reprenez la photo. Si tScore voit le carton mais ne peut pas lire sa disposition (il n'a
pas de colonne noire, ou les lignes ou les cases de score sont introuvables), Apprendre un carton
s'ouvre avec ce qu'il a trouvé. Rien n'est jamais enregistré sans que vous choisissiez de
l'enregistrer.

tScore garde chaque photo qu'il lit de cette façon, que la lecture ait marché ou non, pour qu'un
problème puisse être étudié sans reprendre la photo. Il garde les 20 dernières, dans le dossier
`card-setup` du dossier de données de tScore (à côté du dossier `logs`), chacune avec une note de
ce qui a été trouvé. Quand une lecture échoue, **Enregistrer cette photo…** enregistre la photo à
l'endroit choisi, pour l'envoyer avec un signalement de problème. Pour les envoyer toutes, cochez
**Inclure les photos de cartons** dans [Signaler un problème](troubleshooting.md#get-help).

## Apprendre votre carton à tScore <a id="teach-tscore-your-card"></a>

**Apprendre un carton** est la méthode pas à pas, pour un carton qu'une photo ne peut pas décrire
(par exemple un carton sans colonne noire des zones), ou pour changer ce que la photo a trouvé.
Cela prend une dizaine de minutes et demande un carton vierge, 5 à 10 cartons remplis (des scores
inventés conviennent), une règle et la caméra de documents sur son tapis noir, ou des photos des
cartons (voir [Apprendre à partir de photos](#teach-from-photos)).

Ouvrez **Types de carton**, puis choisissez **Apprendre un carton…**. L'assistant compte neuf
étapes courtes ; **Étape précédente** revient à une étape antérieure à tout moment.

1. **Carton vierge.** Posez un carton vierge sur le tapis, en-tête en haut, et choisissez
   **Photographier le carton vierge**. Marquez ses quatre coins : cliquez sur chacun à tour de
   rôle, en commençant en haut à gauche et en tournant dans le sens des aiguilles d'une montre,
   ou déplacez la croix avec les flèches et appuyez sur Entrée à chaque coin.
2. **Taille et lignes.** Saisissez un nom pour le type de carton, la largeur et la hauteur du
   carton en millimètres (mesurées avec une règle) et son nombre de lignes de zone.
3. **Trouver le carton.** Si le carton a une colonne noire pleine au milieu, tScore trouve chaque
   carton de lui-même. Sinon, le poste de scan ne peut pas le lire, et ses cartons sont saisis
   dans la Saisie manuelle.
4. **Colonnes.** Le carton vierge est montré redressé, avec des repères dessinés dessus : les
   lignes en bleu, la colonne de chaque score en orange et le cercle lu dans chaque case en rouge.
   Changez les nombres jusqu'à ce que les repères tombent sur les lignes et les cases de score de
   votre carton, et réglez le score de chaque colonne. Un carton demande de 3 à 10 colonnes de
   score. Chaque cercle rouge se place **sur un chiffre de score imprimé**, là où tombe le trou,
   pas dans l'espace entre deux chiffres : l'étape montre un exemple dessiné du bon placement, et
   l'erreur à éviter.
5. **Marquage.** Comment les commissaires marquent un score : un trou poinçonné, un trou fait au
   stylo, ou de l'encre. Avec de l'encre, tScore compare chaque nombre au même nombre sur les autres
   lignes du carton, si bien qu'un trait fin se remarque. Une marque pâle, ou une ligne avec deux
   marques, va à une personne, tout comme le carton entier quand trois lignes ou plus ont deux
   marques.
6. **Corrections.** Comment les commissaires corrigent une erreur : en marquant tous les scores
   sauf le bon, pas du tout, ou en barrant la mauvaise marque.
7. **Cartons remplis.** Montrez à tScore au moins 3 cartons remplis, un par un ; 5 à 10 c'est
   mieux, avec une ou deux lignes corrigées. tScore lit chaque carton et remplit ce qu'il a lu :
   comparez chaque ligne avec le carton et corrigez ce qui est faux, en choisissant **aucune
   marque** pour une ligne vide.
8. **Comment il lit.** tScore propose ses réglages de lecture (le **seuil de marque** et
   l'**écart de confiance**) d'après vos cartons, puis montre combien de lignes il a bien lues,
   combien il a laissées à une personne et combien il a mal lues, carton par carton. Vous pouvez
   changer les réglages et voir les résultats changer ; **Utiliser la proposition de tScore** les
   remet.
9. **Enregistrer.** Choisissez **Enregistrer le type de carton**. Il apparaît sous **Importés sur
   cet ordinateur**, et est proposé dans les Réglages de l'épreuve dès lors.

Un type de carton que vous apprenez est toujours lu avec aide : tScore propose les scores de
chaque carton et une personne confirme chaque carton. Seule l'image du carton vierge est gardée
avec lui ; les cartons remplis ne sont jamais enregistrés ni partagés.

Après l'enregistrement, choisissez **Partager avec les responsables…** pour enregistrer un
fichier `.tscore-card` et l'envoyer par e-mail aux responsables de tScore, comme dans
[Partager le type de carton de votre club](#share-your-clubs-card-type), pour qu'une version
ultérieure intègre votre carton pour tous les clubs.

> [!TIP]
> Pour essayer l'assistant sans caméra, choisissez **S'entraîner avec un carton dessiné** et
> **Ajouter un carton rempli dessiné** : tScore dessine le carton régional (43 × 145 mm,
> 16 lignes) pour que vous l'appreniez.

### Apprendre à partir de photos <a id="teach-from-photos"></a>

Chaque étape avec image propose aussi **Utiliser une photo…** : ouvrez un JPEG ou un PNG du carton
au lieu de prendre une image avec la caméra. Servez-vous-en pour apprendre le carton d'une autre
région à partir des photos qu'un club envoie par e-mail, pour essayer tScore avec un téléphone ou
un scanner à plat avant d'acheter la caméra, ou pour réapprendre à partir des mêmes images. Cela
marche sans caméra branchée, et on peut mélanger photos et images de la caméra. Marquez les quatre
coins comme pour une image de la caméra : cela redresse aussi une photo prise de biais. Les
grandes photos sont réduites à la taille de travail de la caméra. Les photos restent sur cet
ordinateur.

Une photo de téléphone n'a pas la même lumière, la même netteté ni le même angle que la caméra de
documents sur son pied. La forme du carton se transpose bien, mais pas forcément les réglages de
lecture. Un type de carton appris seulement à partir de photos indique **Appris à partir de
photos : vérifiez-le avec votre caméra** dans Types de carton : avant l'épreuve, scannez avec lui
quelques cartons remplis au Poste de scan, et réapprenez-le avec des images de la caméra si
beaucoup de lignes vont à une personne. Il reste lu avec aide de toute façon : un réglage un peu
décalé veut dire plus de cartons à vérifier, jamais un score faux enregistré.

Les photos de cartons peuvent montrer des noms de pilotes. Masquez ou effacez les noms avant de
prendre ou d'envoyer une photo chaque fois que c'est possible.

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
GitHub, vous pouvez utiliser à la place le formulaire **New card type** (en anglais).

> [!TIP]
> En attendant qu'une version intègre votre type de carton, passez le fichier `.tscore-card`
> directement aux autres clubs : ils peuvent l'importer de la même façon.
