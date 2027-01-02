<!-- translated-from: 5114cba0 -->

# Le jour J <a id="event-day"></a>

Faites le [Contrôle préalable](before-the-event.md#pre-event-check) en arrivant. Ensuite, à mesure
que les pilotes rendent leurs cartons, saisissez chacun d'eux. Les écrans de **Le jour J** servent
à cela.

## Poste de scan <a id="scan-desk"></a>

[▶ Vidéo : Scanner les cartons au poste de scan](https://youtu.be/euJlGKdN6Wo)
(moins de 3 minutes, en anglais, sur YouTube : il faut Internet).

Lisez les cartons avec une caméra de documents USB pointée vers le bas sur un tapis noir mat.
tScore lit un trou comme le tapis vu à travers : le tour de chaque carton doit donc être le tapis
sombre : sur une surface claire, colorée ou à motifs, le poste dit **Posez le carton sur le tapis
noir**. Quand seule une partie de l'image est hors du tapis (une image 4:3 peut montrer la table
sous un petit tapis), il indique plutôt de quel côté, par exemple **Sur l'image, en bas n'est pas
sur le tapis**, et seulement quand aucun carton n'est en cours de lecture : utilisez un tapis plus
grand, ou déplacez la caméra pour que le tapis remplisse l'image. Le tapis est jugé par rapport
au blanc du carton lui-même : une caméra qui éclaircit l'image d'elle-même et montre le tapis gris
convient donc ; une table claire ne convient toujours pas.

La première fois que vous ouvrez **Poste de scan** après chaque ouverture de tScore, une fenêtre vous
rappelle d'ombrager le tapis, puis de baisser la luminosité de la caméra : appuyez sur le petit
soleil, sur le dessus de la caméra, jusqu'à ce que l'impression soit nette et les trous sombres.
**Échap** ou **Commencer à scanner** la ferme. Rien n'est lu tant qu'elle est ouverte.

Éclairez le tapis de façon égale, d'abord avec la lumière de la caméra éteinte : elle peut se
refléter sur le carton. S'il fait trop sombre, prenez une lampe basse sur un côté, ou la lumière de
la caméra, pas une seule lumière juste au-dessus, qui met l'ombre de la tête de la caméra sur les
cartons. Quand un carton est lu avec une ombre sur son papier, le poste dit **Il y a une ombre sur
le carton** avec la lecture (et sous **Dernier carton enregistré**). Les trous dans l'ombre
peuvent être lus moins sûrement : égalisez donc la lumière avant le carton suivant.

À mesure que la lumière change dans la journée, le poste garde la caméra adaptée : avec **Adapter
la caméra à la lumière** activé (dans la partie Caméra, activé par défaut), il ajuste un peu la
luminosité de la caméra entre deux cartons quand les cartons sortent sans cesse trop clairs ou
trop sombres, et l'indique sous la caméra. Si la caméra ne peut pas aller plus loin, il vous
demande d'appuyer sur le bouton de luminosité de la caméra elle-même. Voir
[Caméras, tapis et lumière](cameras.md#when-the-light-changes-during-the-day).

1. Dans **Poste de scan**, choisissez la caméra sous **Caméra**, sous la vue de la caméra et la
   lecture. tScore la mémorise sur cet ordinateur.
2. Posez un carton sur le tapis, à la verticale, à peu près au milieu. Restez immobile un instant.
   Gardez les autres cartons hors du champ de la caméra : avec deux cartons, ou deux étiquettes,
   dans le champ, tScore dit **Un carton à la fois** et ne lit ni l'un ni l'autre, pour qu'un
   carton ne soit jamais enregistré sous l'étiquette d'un autre.
3. tScore lit le carton. Un carton avec une étiquette imprimée est rattaché au pilote par le code
   QR de l'étiquette. Pour un carton sans étiquette, trouvez d'abord le pilote : tapez son numéro
   ou une partie de son nom, comme dans l'écran Pilotes, et choisissez-le dans la liste. Choisissez
   ensuite le tour : tScore dit quel est le prochain pas encore rendu, mais n'enregistre jamais un
   tour que vous n'avez pas choisi. **Quand le code QR n'est pas lu** (reflet, pli, tache),
   tScore lit le grand numéro imprimé à côté, et le tour qui le suit, et demande : **Ce carton
   est-il celui de 26 · Alex Marsh, tour 2 ?** Il n'enregistre jamais seul
   un tel carton, aussi nets que soient ses trous. Pendant qu'il demande, il cherche encore le
   code QR et l'utilise dès qu'il se lit. Appuyez
   sur **Entrée** pour l'enregistrer pour ce pilote, ou trouvez le bon pilote dans la case
   ci-dessous et le carton est relu pour lui. Il ne propose qu'un numéro qui est celui d'un pilote
   de cette épreuve, et seulement quand chaque chiffre est net : sinon il montre les
   scores lus et demande **À qui est ce carton ?**, avec un bip grave et le curseur dans la case du
   pilote. Tapez le numéro et appuyez sur **Entrée**. Les chiffres sont comparés à
   l'Arial de cet ordinateur, la police dans laquelle les étiquettes sont imprimées.
   Le tour est imprimé plus petit et ne se lit pas toujours. Aucun tour n'est alors choisi et
   tScore demande en ambre : **Choisissez le tour : il n'a pas été lu.** Regardez l'étiquette et
   appuyez sur le numéro du tour, ou sur **L** pour le prochain pas encore rendu. Rien n'est
   enregistré avant. **L** change aussi un tour déjà choisi.
4. **Un carton net montre ce que tScore a lu** : comparez avec le carton et appuyez sur
   **Enregistrer cette lecture** (Entrée), ou sur **Échap** pour le relire. Il s'enregistre avec
   un bip aigu, et l'encadré gris sous la vue de la caméra et la lecture dit **Dernier carton
   enregistré : 31 · Alex Marsh · Tour 1** (avec le jour, pour une épreuve de plus d'un jour), et
   ses scores en dessous. Avec l'[enregistrement automatique](#automatic-saving) activé, un carton
   net s'enregistre seul après un court compte à rebours.
   **Un carton qui demande un coup d'œil** (un trou manqué, deux trous sur une ligne, ou un trou
   déchiré) fait un bip grave. Appuyez sur **Entrée** pour l'envoyer dans À vérifier avec sa
   photo, ou sur **Échap** pour le relire (par exemple après l'avoir redressé).
   **Un carton avec un trou décentré** (sur le bord de son cercle, ou à moitié déchiré) peut
   montrer le score probable de cette zone **en ambre, dans un cadre en pointillé**, et dire
   **Vérifiez la zone 2 sur le carton : son score est probable, pas net**, à côté d'un triangle
   d'avertissement. Le carton dessiné montre la même zone en ambre, avec une case de score en
   pointillé et un triangle. Regardez le carton : si le score est juste, appuyez sur **Entrée**
   pour l'enregistrer ; sinon, appuyez sur **Échap** pour le relire, ou enregistrez-le et
   modifiez-le dans la Saisie manuelle. Quand les pilotes attendent, appuyez sur **R** (**Envoyer dans À vérifier**) pour le vérifier plus tard : le carton part dans À vérifier avec sa photo, et les zones probables restent à choisir par une personne. tScore ne propose un score probable que quand une case
   ressort nettement et que le reste de la ligne est vide ; deux marques, ou un trou entre deux
   cases, demandent toujours un coup d'œil. Un carton avec une zone probable ne s'enregistre jamais
   seul, et l'encadré gris dit **Z2 probable(s), confirmé(s)** une fois enregistré. **Voir les
   statistiques** compte les lectures probables, et combien ont été changées ensuite par une
   personne.
   **Un 0 ou un 5 poinçonné sur le bord du carton** (une demi-lune mordue dans le bord gauche pour
   0, ou dans le bord droit pour 5) est proposé de la même façon, comme score probable, et la
   lecture dit aussi **Lu sur une demi-lune au bord du carton : zone 2**. Il n'est proposé que
   quand c'est la seule marque de la ligne. Un bord déchiré, mâchonné ou plié n'est jamais lu
   comme un score : ses lignes vont dans À vérifier comme **bord du carton abîmé**.
   **Un carton dont les seules zones non lues n'ont aucun trou** (généralement une zone oubliée)
   propose aussi **Noter les zones 6 et 7 comme oubliées : 5**, en ambre, ou appuyez sur **5**.
   Les zones vides affichent **5?** en ambre jusqu'à votre choix. tScore ne note jamais un oubli
   de lui-même : ce choix enregistre le carton avec 5 dans ces zones, le journal d'audit inscrit
   chacune comme oubliée au poste de scan, et l'encadré gris dit **Z6, Z7 oubliée(s) (5)** avec un
   bord ambre jusqu'au carton suivant. Si une zone est douteuse (une marque pâle, deux trous),
   seuls Entrée et Échap sont proposés.
   **Annuler (Ctrl+Z)**, dans l'encadré gris, reprend la dernière action du poste, et dit
   exactement ce qu'il va annuler, par exemple **Annuler : pilote 12, tour 1 enregistré 14:32**.
   Un carton enregistré est retiré, comme s'il n'avait jamais été scanné : rescannez-le ou
   saisissez-le à la main. Un carton envoyé dans À vérifier en ressort, et un carton avec des zones
   notées comme oubliées perd ses 5 ; les deux reviennent comme lecture, pour choisir de nouveau.
   Appuyez encore pour remonter les 10 dernières actions du poste (des 10 dernières minutes). Rien
   n'est supprimé : l'historique du carton et le journal d'audit gardent l'enregistrement et
   l'annulation. Annuler s'arrête à un carton modifié depuis sur un autre écran (Saisie manuelle,
   À vérifier, une correction) : modifiez celui-là dans la Saisie manuelle.
5. Retirez le carton, et posez le suivant. Si vous le posez directement à la place du précédent,
   tScore reconnaît à son code QR que c'est un autre carton. Si son code QR est illisible,
   retirez-le d'abord un instant.

Une lecture qui attend **Entrée** peut s'afficher comme la **Ligne** de cases de score, le
**Carton** dessiné tel qu'il est imprimé (seulement les zones que roule le pilote, chaque score à
l'endroit de son trou, les lignes douteuses en rouge), ou **Les deux** : tenez le vrai carton à
côté du dessin pour vérifier les trous d'un coup d'œil. Sur un écran d'ordinateur portable ou
plus grand, le carton dessiné se tient juste à côté de l'image de la caméra, aussi haut qu'elle,
toutes les zones visibles : passez des trous de l'image au dessin sans défiler. Dans une fenêtre
étroite, ou avec l'Aide ouverte, il passe sous les boutons de la lecture. Le sélecteur est à côté du numéro du pilote, et cet ordinateur mémorise le choix. Un écran large commence
avec les deux ; un écran étroit, avec la ligne. La case pour un carton sans étiquette est sous
la lecture.

Si les cartons sortent sans cesse petits dans l'image, le Poste de scan propose de les agrandir.
Un carton haut dans une image large n'en occupe qu'une bande étroite : choisissez **Rotation**,
**90° à droite** (ou **90° à gauche**) sous **Caméra** pour que le carton suive le grand côté de
l'image, ou baissez la caméra ou zoomez. tScore mémorise la rotation de chaque caméra sur cet
ordinateur, et l'utilise aussi pour régler un type de carton. tScore relit un petit carton dans l'image
complète de la caméra, mais un carton qui remplit davantage l'image lit ses trous plus sûrement.

Sous **Caméra**, tScore montre la taille d'image que la caméra envoie (par exemple
**3264 × 2448 · tournée de 90°**). Utilisez la Rotation de tScore plutôt que le réglage de rotation
de la caméra ou de l'ordinateur : la **Rotation vidéo** de Windows (Paramètres, Bluetooth et
appareils, Caméras) coupe le haut et le bas de l'image, et tScore avertit quand il voit l'image
tournée.

Si la caméra envoie une image d'une autre forme, comme un **2560 × 1440** panoramique depuis une
caméra dont l'image complète est en 4:3, les bouts du carton peuvent être coupés. Cela veut
généralement dire qu'une autre application a ouvert la caméra dans son propre format (comme la page
de la caméra dans les Paramètres de Windows, Teams ou l'application Caméra). tScore redemande
l'image à la caméra de lui-même une fois ; si la forme est encore fausse, il le dit, avec
**Réessayer** : fermez l'autre application, puis appuyez dessus.

tScore demande à la caméra sa plus grande image. Si une caméra s'ouvre à cette taille mais n'envoie
pas d'image (une vue noire, et une taille minuscule comme **2 × 2**), tScore essaie des tailles
plus petites tour à tour : 2592 × 1944, puis 1920 × 1080, puis ce que la caméra donne d'elle-même.
La taille affichée sous **Caméra** est celle qui a marché. Si aucune ne donne d'image, tScore dit
**Cette caméra s'est ouverte mais n'envoie pas d'image** : fermez les autres applications qui
utilisent la caméra (comme l'application Caméra de Windows ou un appel vidéo), ou branchez-la sur
un autre port USB, puis choisissez de nouveau la caméra.

Une correction poinçonnée sous forme de toutes les valeurs sauf la bonne est lue comme cette
valeur. tScore ne devine jamais : tout ce qui est douteux va à une personne. Un pilote inconnu ou
un tour que la catégorie ne roule pas est refusé avec la raison ; utilisez la **Saisie manuelle**
pour ces cas.

Un carton déjà enregistré, scanné de nouveau, affiche un encadré ambre avec un panneau
d'avertissement : **Déjà enregistré : pilote 32, tour 1**, et un double bip différent. Rien n'est
enregistré. Si la lecture correspond à ce qui est enregistré, il le dit : retirez le carton. Sinon,
les scores enregistrés et cette lecture s'affichent l'un au-dessus de l'autre, avec les zones qui
diffèrent marquées. Pour garder cette lecture, choisissez **Remplacer les scores enregistrés par
cette lecture…** et confirmez : elle est enregistrée comme une modification, et les anciens scores
restent dans l'historique du carton, comme pour une modification dans la Saisie manuelle.
**Entrée** ne remplace jamais un carton enregistré. **Relire** (Échap) le relit, et **Ouvrir en
Saisie manuelle** y ouvre le carton.

Quand un carton est sur le tapis et que tScore ne peut pas le lire, le poste dit **Un carton est là
mais il ne peut pas être lu** (il dit **Posez un carton sur le tapis** seulement quand le tapis est
vide) : tenez le carton immobile, à plat et bien face à la caméra. tScore ne prend quelque chose
pour un carton que quand cela a la forme d'un carton (une forme claire, longue et étroite,
entièrement dans l'image) et est resté immobile un instant : le tapis vide (avec une ombre dessus,
ou la trame d'un tapis maillé), un carton qu'on glisse ou qu'on retire, et une main au-dessus du
carton ne comptent donc jamais. Tant qu'une main est au-dessus du carton, le poste dit **Retirez
votre main**. Après quelques secondes avec un carton immobile, la photo est gardée dans le dossier
de l'épreuve, sous `cards/unread`, avec une note de la raison (les 200 dernières) et de ce que
montrait la caméra (à quel point le tapis et la colonne étaient sombres par rapport au papier, la
taille du carton et la netteté de l'image), pour que le problème puisse être étudié plus tard. Le
carton n'est pas perdu non plus : si son étiquette est lue, il va dans À vérifier comme
**Illisible : à saisir à la main**, avec sa photo, et Avancement le montre comme rendu mais pas
noté. Si l'étiquette n'est pas lue non plus, le poste propose **Tapez le numéro du pilote**, puis
**Envoyer dans À vérifier**. Un carton envoyé ainsi, puis rescanné et lu, remplace l'élément. Les
cartons envoyés ainsi dans À vérifier sont ce que compte **Cartons pas lus du tout** dans les
statistiques du poste.

Le poste reste calme pendant qu'on pose un carton : un message ne change qu'après s'être maintenu
environ une seconde, et tant qu'une main ou un carton qui glisse est dans le champ, il dit
seulement **Attente que le carton soit immobile**. Le contour autour de l'image montre la même
chose de l'autre bout de la table : gris pendant la recherche d'un carton, ambre pendant que le
carton se stabilise, vert une fois lu. Tant qu'une lecture attend **Entrée** ou **Échap**, rien
d'autre n'est dit avant qu'elle soit réglée.

### Enregistrement automatique <a id="automatic-saving"></a>

Par défaut, une personne confirme chaque carton, comme ci-dessus : rien n'est enregistré avant que
vous appuyiez sur **Enregistrer cette lecture** (Entrée). **Enregistrement automatique**, sous la
vue de la caméra au Poste de scan, change cela pour cette épreuve :

- **Enregistrer automatiquement les cartons nets** : désactivé pour chaque nouvelle épreuve.
- **Après un délai de (secondes)** : 3 au départ, n'importe quelle valeur de 0 à 10. Pendant le
  compte à rebours, la lecture dit **Enregistrement dans 3… (Entrée pour enregistrer tout de
  suite, Échap pour arrêter)** au-dessus d'une barre. **Entrée** enregistre aussitôt, **Échap**
  l'arrête pour que le carton vous attende comme avec l'enregistrement désactivé, et retirer le
  carton du tapis l'arrête aussi, sans rien enregistrer.

Le réglage est gardé avec l'épreuve, et chaque changement figure dans son journal d'audit. Un
carton avec une zone douteuse va toujours dans À vérifier, quel que soit le réglage.

Une fois l'interrupteur activé, tous les types de carton peuvent s'enregistrer seuls : c'est le poste qui décide, pas le type de carton. Même alors, un carton lu avec un autre nombre de lignes que son type, et un pilote proposé d'après le numéro imprimé sur l'étiquette, attendent toujours Entrée. C'est aussi le cas des cartons de deux types qui [se ressemblent pour la caméra](#card-types-that-look-alike).
[Ce qui se passe quand un carton est lu](card-types.md#what-happens-when-a-card-is-read) le
présente dans un tableau.

tScore compare chaque case avec l'aspect du carton vierge : le chiffre imprimé n'est donc jamais
pris pour une marque. Cela lui permet de lire des cartons marqués d'un stylo enfoncé à travers le
chiffre, ou d'encre par-dessus, aussi bien que des cartons poinçonnés. Sur un type de carton
marqué à l'encre, tScore lit aussi un cercle tracé autour d'un chiffre et un trait fin qui le
barre. Un cercle peu net, ou qui entoure deux chiffres, va à une personne.

### Épreuves avec plusieurs types de carton <a id="events-with-more-than-one-card-type"></a>

Une épreuve peut accepter plusieurs types de carton, par exemple quand un club a deux stocks de
cartons, l'un à 15 lignes et l'autre à 16 (voir
[Réglages de l'épreuve](before-the-event.md#event-setup)). Posez n'importe lequel sur le tapis :
tScore lit chaque carton comme le type auquel il correspond (ses lignes, l'emplacement de ses cases
de score, et sa taille) et affiche **Lu comme** avec le nom du type de carton, sur le carton et
sous **Dernier carton**. Si un carton correspond autant à deux types, le type de carton par défaut
de l'épreuve est utilisé. S'il ne correspond à aucun, il n'est pas lu : saisissez-le dans la
**Saisie manuelle**.

Chaque carton s'enregistre seul ou attend Entrée selon le réglage d'enregistrement automatique du poste, quel que soit le type sous lequel il a été lu.

#### Types de carton qui se ressemblent <a id="card-types-that-look-alike"></a>

Certains cartons se ressemblent tellement que la caméra pourrait lire l'un comme l'autre : les mêmes
lignes, avec des cases de score placées un peu différemment. Un trou serait alors lu comme le
mauvais score, et chaque zone semblerait nette. Quand deux de ces types sont cochés pour une
épreuve, leurs cartons ne s'enregistrent jamais seuls, même avec l'enregistrement automatique. Les
autres types de l'épreuve, si.

- **Réglages de l'épreuve** affiche **L'enregistrement automatique est désactivé pour…** sous
  **Types de carton**, avec leurs noms. Si vos commissaires n'en utilisent qu'un, choisissez
  **Utiliser seulement…** avec son nom, puis enregistrez. Gardez celui que vos commissaires
  utilisent vraiment.
- Le **poste de scan** affiche la même chose sous **Enregistrement automatique**, avec **Aller à
  Réglages de l'épreuve**. Chacun de ces cartons affiche aussi **Peut aussi être…** avec le nom de
  l'autre type : vérifiez chaque score sur le carton avant d'appuyer sur **Entrée**. Si tScore l'a lu
  comme le mauvais type, saisissez le carton dans la **Saisie manuelle**.

Un type de carton que vous avez réglé ou importé est lu par rapport au carton vierge gardé avec
lui.

### Un type de carton absent de cet ordinateur <a id="a-card-type-that-isnt-on-this-laptop"></a>

Une épreuve déplacée avec **Enregistrer en un seul fichier…** emporte ses types de carton (depuis
tScore 0.9.15). Ce qui suit concerne donc une sauvegarde restaurée, un dossier copié à la main ou
un fichier d'une version plus ancienne.

Une épreuve réglée sur un ordinateur peut accepter un type de carton qui y a été appris ou
importé. Quand l'épreuve est ouverte sur un ordinateur qui ne l'a pas, les Réglages de l'épreuve,
le Contrôle préalable, le Poste de scan, la Saisie manuelle et À vérifier le disent tous, en
nommant le type de carton. Tant qu'il n'est pas importé, ses cartons ne peuvent pas être lus avec
la caméra : saisissez-les dans la **Saisie manuelle** (**Aller à la Saisie manuelle**), qui marche
comme d'habitude. Pour régler cela, obtenez le fichier `.tscore-card` du type de carton auprès de
la personne qui a réglé l'épreuve (elle peut en enregistrer un avec **Partager…** dans **Types de
carton**), puis choisissez **Importer un type de carton…** sur l'avis.

Pour vous entraîner, utilisez le [kit du trial d'essai](test-trial.md) : poinçonnez ses
scores sur les cartons de votre propre club, ou sur les cartons d'entraînement fournis à imprimer, et
scannez-les sous la vraie caméra.

En haut à droite du poste, **Son** active ou coupe le bip du poste (l'écran dit toujours ce qui
s'est passé), et **Voir les statistiques** montre où en est le poste pour cette épreuve : cartons
scannés, combien ont été lus sans aide, la part du poste de scan et celle de la Saisie manuelle,
pourquoi des zones sont allées en vérification, combien de lectures une personne a changées,
combien de cartons avaient une ombre dessus, et comment le pilote de chaque carton a été trouvé :
par le code QR de l'étiquette, par le numéro imprimé sur l'étiquette (confirmé au poste), ou
saisi. Les deux sont mémorisés sur cet ordinateur.

Chaque carton scanné garde la façon dont son pilote a été trouvé, pour que vous puissiez le
vérifier plus tard : À vérifier et la liste des cartons de la Saisie manuelle disent **Pilote
d'après le code QR**, **Pilote d'après le numéro imprimé (confirmé)** ou **Pilote saisi**. Les
cartons scannés avant tScore 0.9.4 ne le disent pas.

Le haut du poste s'en tient à ce que vous utilisez pour chaque carton : la vue de la caméra et, à
côté, la case du pilote, la lecture et ses boutons. **Dernier carton enregistré**, avec **Annuler**
et le compte de À vérifier, est sous les deux, sur toute la largeur ; sur un petit écran
d'ordinateur portable, il faudra peut-être faire défiler un peu pour le voir. Les réglages de la
caméra (la caméra, **Rotation**, la taille de l'image et le résultat de son Réglage de la caméra)
sont dans la partie **Caméra** plus bas. Quand la caméra a besoin de quelque chose, une courte
ligne le dit au-dessus de la vue de la caméra, avec un bouton **Réglages de la caméra** : aucune
caméra trouvée, la caméra du poste débranchée (tScore la reprend quand elle est rebranchée), pas
encore de caméra choisie, ou une caméra qui n'envoie pas d'image. Une caméra pas encore vérifiée y
affiche aussi l'offre de la vérifier.

tScore mémorise la caméra du poste par son nom et son identifiant USB ainsi que par l'identifiant
que Windows lui donne : une caméra qui revient d'un court débranchement USB avec un nouvel
identifiant (les caméras bon marché peuvent le faire, après un changement de leurs réglages) est
donc reprise sans rien demander. La ligne nomme la caméra quand elle n'est pas branchée, et si
deux caméras du même modèle sont branchées, elle demande laquelle. **Réglages de la caméra** vous
emmène dans la partie Caméra, l'entoure de rouge un instant, et vous place dans la liste des
caméras. Le Réglage de la caméra remarque aussi une caméra branchée ou débranchée pendant qu'il est
ouvert.

### Un carton que la caméra ne trouve pas <a id="a-card-the-camera-cant-find"></a>

Si la caméra ne peut pas trouver ou lire un carton, le poste le dit, avec **Le carton n'est pas
trouvé ? Placez-le au milieu du tapis, ou saisissez-le.** et un bouton **Saisie manuelle** à côté.
Avec le numéro du pilote tapé dans la case du pilote, la Saisie manuelle s'ouvre prête pour le
tour suivant de ce pilote. La ligne apparaît et disparaît avec le message au-dessus, et garde sa
place quand elle est masquée : rien en dessous ne bouge. Sur un tapis vide, le poste dit **Posez un
carton sur le tapis**, même sur un tapis clair avec une ombre ou une bande sombre au bord du champ.

Certains types de carton n'ont aucun repère que tScore puisse trouver de lui-même. Le poste ne peut
pas les lire ; saisissez-les dans la Saisie manuelle.

## À vérifier <a id="review-queue"></a>

[▶ Vidéo : Trancher les cartons « À vérifier »](https://youtu.be/-WuCOvIQuhc)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

Les cartons scannés avec un score que le lecteur n'a pas pu trancher attendent ici avec leur
photo. Tant qu'il y en a en attente, un compteur rouge s'affiche sur **À vérifier** dans le menu
latéral et à côté du dernier message du poste de scan, pour que vous les voyiez s'accumuler sans
quitter le poste. Pour chacun :

1. Regardez la ligne en doute, montrée en grand à côté de la photo avec les lignes au-dessus et
   au-dessous (ou le carton lui-même).
2. Appuyez sur le chiffre du score (**0**, **1**, **2**, **3** ou **5**), ou cliquez dessus. Un
   autre chiffre le change.
3. Si plusieurs zones sont en doute, elles viennent une par une : noter l'une affiche la suivante.
   Les scores choisis restent visibles au-dessus. Choisissez-en un pour le changer, ou appuyez sur
   **Retour arrière** pour revenir à la précédente.
4. Appuyez sur **Entrée** ou choisissez **Enregistrer les scores**. Rien n'est enregistré tant que
   chaque zone en doute n'a pas de score.

Avec plusieurs cartons en attente, les touches notent le premier, ou le dernier sur lequel vous avez
cliqué. Un carton scanné avant tScore 0.9.0 n'a pas de gros plan, et dans un
[trial à portes](#gate-trials) on clique sur le score, car il peut être de 10 ou 11. Seuls les scores
que le type du
carton peut contenir sont proposés ; sur une épreuve avec plusieurs types de carton, chaque carton
dit comme quel type il a été lu. Les résultats restent provisoires tant que la liste n'est pas
vide.
[Cas particuliers des cartons](card-exceptions.md) liste chaque sorte de carton qui arrive ici, et
pourquoi. La photo montre le carton lui-même, redressé, avec les zones à trancher entourées en ambre
et
numérotées. Cliquez dessus pour l'agrandir ; **Afficher toute la photo** y montre l'image complète
de la caméra. (Les cartons scannés avant tScore 0.9.0 montrent la photo entière.) Un carton qui ne
peut pas être lu du tout est plus vite saisi : **Aller à la Saisie manuelle**, en bas de la liste,
vous y emmène. Un carton dont les zones à trancher n'ont aucun trou propose aussi **Noter les
zones … comme oubliées : 5**, le même choix qu'au Poste de scan. Un carton que le poste de scan
n'a pas pu lire montre sa photo et **Saisir à la main**, qui ouvre ce carton dans la Saisie
manuelle ; y enregistrer ses scores le retire de la liste.

Un carton mal lu (bougé, gondolé, mal éclairé, ou lu comme le mauvais type de carton) est souvent
plus vite rescanné : choisissez **Écarter et rescanner**, puis **L'écarter**. Ce qui avait été lu
est mis de côté (gardé dans l'historique du carton, et le journal d'audit inscrit l'écart), le
carton quitte la liste, et sa photo est gardée. Rescannez-le ensuite au Poste de scan, qui le
prend comme un nouveau carton. Seuls les cartons encore dans la liste peuvent être écartés ; un
carton réglé se modifie dans la Saisie manuelle.

Si vous changez le nombre de **Zones par tour** d'une classe alors que des cartons sont déjà
rentrés, la liste ne demande jamais une zone que la classe ne fait plus, ni un carton pour un tour
ou un jour qui ne compte plus. Remettez le tour ou le jour et elle redemande. Pour une zone ajoutée,
choisissez **Modifier** à côté du carton dans la Saisie manuelle et retapez toutes ses notes ;
d'ici là, l'Avancement affiche **…** pour ce tour.

**Déjà vérifiés**, replié en bas, garde tous les cartons passés par À vérifier. Choisissez
**Afficher** pour les voir : à qui est le carton, ce qui était douteux, le score donné et quand. La
personne qui l'a décidé, ou un officiel, peut revoir n'importe lequel :

- **Revoir** ouvre un carton, avec sa photo et son score. **Entrée** le garde. Pour le changer,
  appuyez sur un autre chiffre, puis sur **Entrée**. **Échap** revient à la liste.
- **Tous les revoir** les montre l'un après l'autre.

Un score changé compte tout de suite dans les résultats, et l'historique du carton garde l'ancien.
Quand tous les cartons sont rendus, les Résultats disent aussi combien sont passés par À vérifier,
avec un bouton pour [les revoir](results.md#mark-results-final). C'est là pour les clubs qui le
souhaitent : rien n'attend que ce soit fait, et les résultats peuvent être marqués définitifs sans.

**Annuler (Ctrl+Z)**, à côté du dernier message, reprend le dernier enregistrement, la dernière
note « oubliée » ou le dernier carton écarté, et dit exactement ce qu'il annulera, par exemple
**Annuler : pilote 19, tour 3 enregistré 14:32**. Le carton revient à vérifier tel qu'il a été
lu, pour décider à nouveau ; appuyez encore pour le précédent (jusqu'à 10, des 10 dernières
minutes). Un score changé revient au précédent. L'historique du carton et le journal d'audit gardent le choix et l'annulation.
Annuler s'arrête à un carton modifié depuis sur un autre écran (Saisie manuelle, une correction
ou un nouveau scan) : modifiez-le en Saisie manuelle. Ctrl+Z dans une case où vous écrivez
annule la saisie, comme d'habitude.

## Saisie manuelle <a id="manual-entry"></a>

[▶ Vidéo : Saisir les cartons à la main](https://youtu.be/38kvxLbUa8g)
(2 minutes 30, en anglais, sur YouTube : il faut Internet).

Saisissez un carton à la main. C'est rapide au clavier seul :

1. Tapez le **numéro** du pilote (ou une partie de son nom) et appuyez sur **Entrée**. Son nom, sa
   catégorie et son tour s'affichent, avec le prochain tour qu'il n'a pas rendu.
2. Vérifiez le **Jour** et le **Tour**. Si les cartons d'un pilote arrivent dans le désordre,
   appuyez sur **L** pour passer au tour suivant (après le dernier, retour au tour 1) ; le curseur
   reste dans les scores et la lettre n'est pas tapée. Sur un pavé numérique, **+** fait de même et
   **−** revient au tour précédent. **Carton rendu à** est l'heure de l'ordinateur : ne la
   changez que pour un carton rendu plus tôt.
   Si ce tour est déjà saisi, la case des scores est fermée et le curseur passe à **Modifier
   plutôt ce carton** : appuyez sur **Entrée** pour modifier ce carton, ou sur **L** (ou **+** et
   **−**) pour aller à un autre tour. C'est ce qui arrive quand tous les cartons d'un pilote sont
   rendus.
3. Tapez les **scores**, à partir de la zone 1. Avec des scores à un chiffre, tapez un chiffre par
   zone (`0010352000`) ; les espaces sont ignorés. Le total du tour et l'**Aperçu du carton** se
   remplissent pendant la saisie : tenez l'aperçu contre le carton que vous avez en main, et les
   trous doivent être aux mêmes endroits.
4. Appuyez sur **Entrée** (**Enregistrer le carton**). tScore dit « Enregistré pilote 12 tour 2 :
   total 7. Carton suivant. » et est prêt pour le suivant.
5. Enregistré au mauvais pilote ? Appuyez tout de suite sur **Ctrl+Z**, ou choisissez **Annuler** à
   côté de ce message. Le carton est repris, et vous pouvez le saisir à nouveau pour le bon
   pilote. Annuler reste là jusqu'au choix du pilote suivant ; ensuite, [retirez le
   carton](#remove-a-card-entered-by-mistake).

**Échap** (**Effacer**) vide le formulaire sans enregistrer.

Sur une épreuve avec plusieurs types de carton, choisissez le **Type de carton** que vous avez en
main avant de taper les scores : l'Aperçu du carton montre ses lignes, et seuls les scores que
ses cases contiennent sont acceptés. Modifier un carton scanné utilise le type sous lequel il a été
lu.

Si ce tour est déjà rendu, tScore le dit, et l'**Aperçu du carton** montre ce carton tel
qu'enregistré (marqué **Lecture seule**, avec la date de son scan ou de sa saisie ; les zones qui
attendent encore une personne affichent **?** en ambre). Choisissez **Modifier plutôt ce carton**
pour le changer.

### Corriger un carton <a id="correct-a-card"></a>

Les cartons précédents sont listés à côté du formulaire (tous les tours du pilote une fois un pilote
choisi). **Modifier** charge un carton dans le formulaire ; changez les scores et appuyez sur
**Entrée** (**Enregistrer la modification**), ou sur **Échap** pour le laisser tel quel. Dans les
deux cas, le curseur revient dans la case du pilote, prêt pour le carton suivant. Un carton dont des
zones attendent encore une personne (**?**) s'ouvre avec la case des scores vide, prête pour tout le
carton, et ce que la caméra a lu en dessous. Les anciens scores, qui les a changés et quand sont
gardés dans le journal d'audit. Si les résultats sont déjà définitifs, rouvrez-les d'abord (voir
[Résultats](results.md#reopen-to-correct-something)).

### Retirer un carton saisi par erreur <a id="remove-a-card-entered-by-mistake"></a>

En saisissant machinalement, il est facile de taper un score dans la case du pilote : vous tapez
`5`, appuyez sur **Entrée**, et les scores du pilote suivant vont au pilote 5. Si vous le voyez
juste après l'enregistrement, appuyez sur **Ctrl+Z**. Plus tard, quand un carton est
au mauvais pilote, tour ou jour, ou est saisi deux fois, retirez-le :

1. **Modifiez** le carton, puis choisissez **Retirer ce carton…**.
2. Choisissez pourquoi il est retiré : **Saisi au mauvais pilote**, **Saisi au mauvais tour ou
   jour**, **Saisi deux fois** ou **Autre chose** (dites quoi). **Retirer le carton** reste grisé
   tant que vous n'avez pas choisi.
3. Si ce tour a une pénalité, la fenêtre indique qu'elle est retirée aussi. Si le pilote la
   mérite toujours, ajoutez-la de nouveau à un autre tour avec **Ajouter une pénalité…**.

Ce tour n'est alors plus là : Avancement l'affiche comme manquant jusqu'à ce que le bon carton
soit scanné ou saisi. Saisissez ensuite les scores retirés au bon pilote. **Annuler (Ctrl+Z)**
remet le carton tout de suite. Plus tard, **Cartons retirés**, sous la liste des cartons, montre
chacun avec quand et pourquoi, et **Remettre** rend ses scores et pénalités tant que ce tour est
encore vide.

Rien n'est effacé : les scores restent dans l'historique du carton, et le journal note qui l'a
retiré, quand et pourquoi, et s'il a été remis.

### Pénalités <a id="penalties"></a>

Un dépassement des 90 secondes dans une zone, c'est juste un 5 sur le carton. Pour tout le reste,
choisissez le pilote et choisissez **Ajouter une pénalité…** : les **Points**, le **Motif**
(temps, contestation, aide extérieure, coupe du parcours, ou autre avec une remarque qui dit
pourquoi), et le tour s'il en concerne un. Les pénalités s'ajoutent au total du pilote dans les
résultats (elles sont retirées, en [trial à portes](#gate-trials)). Retirez-en une depuis **Pénalités de ce pilote** ; ajout et retrait sont tous deux
inscrits au journal.

## Trials à portes <a id="gate-trials"></a>

Dans un trial à portes, chaque zone a des portes qui valent 1, 2, 3 et 5, marquées sur le carton
habituel. Le contrôleur poinçonne chaque porte franchie par le pilote, et la zone compte leur
somme, de 0 à 11. Le total le plus haut gagne. Choisissez **Trial à portes** comme **Type de
trial**, sous **Autres réglages** dans les [Réglages de l'épreuve](before-the-event.md#event-setup). Toute l'épreuve est d'un
seul type : pour un week-end avec un jour normal et un jour à portes, créez deux épreuves et
réunissez-les dans un [championnat](series.md).

- **Poste de scan :** chaque ligne se lit comme la somme de ses portes poinçonnées, par exemple
  1 + 3 + 5 = 9. Un carton à portes attend toujours que vous le vérifiiez et appuyiez sur
  **Entrée**, même avec l'enregistrement automatique, car un trou mal lu change la somme sans que
  rien ne paraisse anormal. Une ligne sans poinçon propose **0** pour une zone oubliée (appuyez
  sur **0**), jamais 5.
- **Saisie manuelle :** tapez la somme de chaque zone. tScore ajoute le `.` entre les zones
  pendant la frappe, comme pour une adresse IP : après 0 ou de 2 à 9, la zone est finie. Après un
  **1**, tapez **0** ou **1** pour 10 ou 11, ou `.` pour garder le 1. Par exemple, taper 6, 0, 1 1,
  3 affiche `6.0.11.3`. Un pavé numérique suffit.
- **À vérifier :** chaque zone propose tous les scores de 0 à 11.
- **Résultats :** les ex aequo sont départagés au plus grand nombre de 11, puis de 10, et ainsi
  de suite jusqu'aux 1, puis par un barrage. Les colonnes de décompte montrent les 11 jusqu'aux 1.
- **Pénalités :** retirées du total du pilote, puisque le total le plus haut gagne. Elles
  s'affichent comme −3 en saisie manuelle et dans la colonne **Pén.** des résultats.

> [!TIP]
> Sur un carton à portes, les contrôleurs ne corrigent pas un mauvais poinçon : chaque porte
> poinçonnée compte. Si un carton est faux, corrigez la zone dans À vérifier ou en saisie
> manuelle.

## Deux tours sur un carton <a id="two-laps-on-one-card"></a>

Certains clubs donnent à chaque pilote un carton pour deux tours : le tour 1 est poinçonné sur
les premières lignes du carton, et le tour 2, qui reprend les mêmes zones, sur les lignes
suivantes. Sur un carton de 20 lignes avec des tours de 10 zones, la zone 3 du tour 2 est la
ligne 13. Cochez **Deux tours sur un carton** dans les
[Réglages de l'épreuve](before-the-event.md#event-setup) ; décoché, tScore lit les cartons comme
toujours.

- **Étiquettes :** une par carton, qui indique **TRS 1–2**. Une catégorie qui roule 3 tours
  quand les autres en roulent 4 reçoit un second carton pour le tour 3 seul, poinçonné sur ses
  premières lignes.
- **Poste de scan :** un seul scan lit les deux tours et les enregistre ensemble, ou aucun. La
  lecture montre **Tour 1** et **Tour 2** séparément, et la ligne du dernier carton indique
  **Tour 1–2**, avec les scores de chaque tour de part et d'autre d'une **|**. L'enregistrement
  automatique n'enregistre un carton que si les deux tours sont nets. Annuler retire les deux
  tours.
- **Le poinçon du tour 2 sur la ligne du tour 1 :** quand la ligne d'une zone au tour 1 a deux
  poinçons et que la ligne de la même zone au tour 2 n'en a aucun, le commissaire a sans doute
  poinçonné le tour 2 sur la ligne du tour 1. Le poste le dit, et Entrée envoie le carton dans
  [À vérifier](#review-queue), où vous décidez les scores des deux tours pour cette zone d'après
  le carton. tScore ne le corrige jamais tout seul.
- **Le tour 2 sans aucun poinçon**, par exemple un pilote qui a abandonné après le tour 1 : seul
  le tour 1 est lu. Vérifiez-le et appuyez sur **Entrée** pour n'enregistrer que le tour 1 ; le
  tour 2 reste attendu. tScore ne note jamais le tour 2 comme manqué tout seul.
- Le carton arrive une seule fois, après les deux tours. Scanné à nouveau, il apparaît comme déjà
  rendu. Pour changer un score, utilisez la Saisie manuelle ou À vérifier, comme pour tout
  carton.
- **Saisie manuelle :** tapez chaque tour comme d'habitude.
- **Avancement :** le premier carton d'un pilote est attendu après le temps de deux tours, et non
  d'un seul.
- **Feuilles de score par pilote :** la photo du carton apparaît avec chaque tour qu'il porte.

## Engagements tardifs <a id="late-entries"></a>

[▶ Vidéo : Engagements tardifs et pilotes qui ne terminent pas](https://youtu.be/LzfZW37Uk4U)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

Ajoutez un pilote qui se présente le jour même avec **Engagement tardif…** dans **Pilotes** (voir
[Pilotes](before-the-event.md#riders)), puis imprimez ses étiquettes : dans **Étiquettes de
carton**, choisissez **Seulement les étiquettes pas encore imprimées**.

## DNF et DNS <a id="dnf-and-dns"></a>

[▶ Vidéo : Engagements tardifs et pilotes qui ne terminent pas](https://youtu.be/LzfZW37Uk4U)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

Dans **Pilotes**, choisissez **Modifier** et réglez **État en course** sur **Abandon** (DNF) ou
**Non partant** (DNS). Vous pouvez aussi marquer un pilote DNF depuis **Avancement** ou **Encore
en piste**, avec **Annuler** juste après. Tant qu'un pilote n'a rendu aucun carton, quel que soit
le jour, ces écrans proposent aussi **Marquer DNS…** : un pilote qui n'a jamais rendu de carton n'a
peut-être pas pris le départ. Un DNS vaut pour toute l'épreuve, et le poste de scan refuse le
carton d'un pilote DNS. Chaque changement est inscrit au journal.

Sur une épreuve de plus d'un jour, un abandon vaut pour un jour : un pilote qui abandonne le jour 1
peut encore rouler le jour 2. Sous **État en course**, cochez chaque jour d'abandon (**Marquer DNF**
dans Avancement ou Encore en piste marque le jour affiché). Ses scores de tous les jours comptent
toujours et figurent dans les résultats, et chaque jour d'abandon indique **DNF** à la place du
total de ce jour. Il n'est pas classé au général : il est listé avec les pilotes DNF, après tous
ceux qui ont fini chaque jour. Un jour où il roule encore, ses cartons sont attendus comme
d'habitude et Encore en piste les surveille.

Les pilotes DNF et DNS ressortent partout où les pilotes sont listés (Pilotes, Avancement et
Encore en piste) : la ligne est teintée, avec une barre sur son bord gauche et l'état dans un
badge. **Ambre**, c'est Abandon ; **ardoise**, c'est Non partant. Au-dessus de la liste des
pilotes, Pilotes les compte, par exemple « 2 non partants, 1 abandon ».

## Arrêter une épreuve plus tôt <a id="calling-an-event-early"></a>

Si le directeur de course arrête le trial plus tôt (mauvais temps, incident), réduisez les tours
des catégories concernées dans les **Réglages de l'épreuve** et enregistrez. Le secrétariat a le
dernier mot : les résultats n'utilisent que les tours qu'indiquent les Réglages de l'épreuve.

- Si des cartons sont déjà rendus pour les tours que vous supprimez, tScore nomme les pilotes et
  demande d'abord. Ces cartons sont **gardés mais pas comptés**, avec leurs photos, pour les
  réclamations et le directeur de course. La Saisie manuelle les liste comme « Non compté : tour
  annulé ». Remettez les tours et ils comptent de nouveau.
- Dès qu'une catégorie a un carton rendu pour ce jour-là, tScore demande aussi **pourquoi les
  tours changent** :
  - **L'épreuve a été arrêtée plus tôt** : le PDF des résultats dit « (réduite de 4) » dans le
    titre de la catégorie, avec une remarque en dessous. Ajoutez une raison (par exemple « météo »)
    si vous le souhaitez ; elle va dans la remarque.
  - **Corriger une erreur de réglage** : les résultats se lisent comme si les nouveaux tours
    avaient toujours été réglés.
- Un carton scanné pour un tour annulé n'est pas enregistré : le poste est informé que le tour a
  été annulé. Gardez le carton papier pour le directeur de course.
- Supprimer un jour entier marche de la même façon : les cartons de ce jour sont gardés mais pas
  comptés.
- Une pénalité donnée sur un tour que vous supprimez compte toujours. tScore les énumère et propose
  de **les déplacer pour vous** au dernier tour qui reste ce jour-là ; ou choisissez **Je le ferai
  moi-même** et changez-les dans la Saisie manuelle, qui signale chacune tant qu'elle n'est pas
  déplacée. Si le jour entier est supprimé, vous seul pouvez le faire.

Vous pouvez changer la remarque, ou passer de « arrêtée plus tôt » à « erreur de réglage », dans
[Résultats](results.md#notes-on-the-results). Chaque changement figure dans le journal de
l'épreuve.

## Avancement <a id="progress"></a>

Quels cartons sont rendus, pour chaque pilote et chaque tour, mis à jour à chaque enregistrement
de carton et toutes les 30 secondes.

- Les compteurs en haut : **Cartons rendus**, **En retard**, **Encore en piste**, et **DNF /
  DNS**. **Cartons rendus** dit aussi combien il en reste. **En retard** passe en rouge plein dès qu'un
  pilote l'est.
- Affichez **Tous les pilotes**, seulement les **Tours manquants**, ou seulement les pilotes **En
  retard**.
- Chaque tour affiche son total dès que le carton est rendu, ou **…** tant qu'il manque un score. **Retard** veut dire en retard : le
  pilote a dépassé le tour moyen de sa catégorie de plus que la marge réglée dans les Réglages de
  l'épreuve. Les pilotes en retard sont aussi listés au-dessus des tours.
- Chaque pilote encore en piste a **Marquer DNF…** sur sa ligne, et aussi **Marquer DNS…** tant
  qu'il n'a rendu aucun carton, quel que soit le jour. Cliquez dessus, puis appuyez
  sur **Entrée** pour le marquer, ou sur **Échap** pour annuler. tScore ne marque jamais personne
  DNF ou DNS de lui-même : c'est le secrétariat qui décide.

## Encore en piste <a id="still-on-course"></a>

Qui est encore dehors, pour clôturer l'épreuve en toute sécurité. Un pilote est en piste depuis le
départ jusqu'à ce que le carton de chaque tour du jour soit rendu, ou qu'il soit marqué DNF ou
DNS. Les cartons peuvent arriver dans n'importe quel ordre : un pilote dont le dernier tour est
rendu mais à qui il manque un tour précédent reste en piste, et c'est le tour manquant qui est
surveillé pour le retard. Ce n'est calculé qu'à partir des cartons rendus et de ces marques.

- Les pilotes encore en piste sont listés en premier, avec leur dernier carton rendu et le temps
  écoulé depuis. Les pilotes en retard sont en haut en rouge plein, celui qui est dehors depuis le
  plus longtemps en premier. Les autres encore dehors ont un contour rouge.
- Quand **Tout le monde est rentré ou compté**, choisissez **Clôturer l'épreuve : vérifier et
  marquer les résultats définitifs** pour aller à [Résultats](results.md).

> [!IMPORTANT]
> Avant de clôturer, assurez-vous que chaque pilote affiché en piste est vraiment rentré. Demandez
> au directeur de course pour toute personne dont vous ne savez pas où elle est.
