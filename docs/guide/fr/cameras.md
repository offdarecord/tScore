<!-- translated-from: 82d3793a -->

# Caméras, tapis et lumière <a id="cameras-mat-and-light"></a>

Les caméras de documents essayées avec tScore, le matériel que nous recommandons, et ce qu'il
faut regarder à l'achat. Pour installer la caméra, voir
[Prise en main](getting-started.md#what-you-need) et [Réglage de la caméra](#camera-setup)
ci-dessous.

## Réglage de la caméra <a id="camera-setup"></a>

Vérifiez chaque caméra une fois sur chaque ordinateur, chez vous avant la première épreuve :
**Réglage de la caméra** sur l'écran d'accueil. Le poste de scan le propose aussi, au-dessus de
la vue de la caméra, pour une caméra pas encore vérifiée (**Vérifier cette caméra**, ou **Pas
maintenant**). Cela prend quelques minutes, en trois étapes :

1. **Tapis vide.** D'abord, évitez que trop de lumière efface l'image, comme le montre l'image
   animée à côté des conseils : ombragez le tapis, appuyez sur le petit soleil, sur le dessus de
   la caméra, jusqu'à ce que le tapis paraisse noir à l'image, et laissez la lumière de la caméra
   éteinte. Dégagez ensuite le tapis. tScore vérifie que le tapis remplit la vue, qu'il est assez
   sombre (les trous apparaissent comme le tapis à travers le carton), qu'il est mat et uni (pas
   de zone brillante, pas de trame claire), et qu'il est éclairé de façon régulière (pas
   d'ombre). Un tapis noir compte comme noir même quand la couleur de la caméra le montre bleu
   foncé ou orangé ; un tissu bleu foncé ou rouge échoue quand même. Quand l'image a une forte
   dominante de couleur, tScore le dit et propose **Remettre cette caméra sur ses propres
   réglages** : une telle dominante vient généralement d'un réglage resté sur la caméra, comme la
   balance des blancs à sa valeur la plus froide.
2. **Carton vierge.** Posez un carton de pointage vierge sur le tapis, à la verticale, comme les
   cartons sont lus au secrétariat. tScore trouve le carton et mesure ce que montre la caméra : à
   quel point la colonne noire est sombre par rapport au papier, à quel point le tapis est sombre
   par rapport au papier, la longueur du carton en pixels, la netteté de l'image, et les reflets.
   Il cherche aussi le papier saturé (blanc pur) et une ombre sur le carton. Ensuite, quand la
   caméra le permet, **tScore règle la caméra** : il essaie la taille d'image, l'exposition, la
   luminosité, le contraste, la netteté et la balance des blancs de la caméra, et garde les
   réglages qui montrent la colonne la plus sombre par rapport au papier et le carton le plus
   net. Chaque réglage est jugé sur plusieurs images, et gardé seulement s'il est nettement
   meilleur que celui de la caméra ; une caméra n'est jamais laissée moins bonne qu'au départ. Cela peut
   prendre une minute ou deux : ne bougez pas le carton. Une barre montre où il en est, et les
   mots dessous disent ce qui est essayé.
   La balance des blancs est jugée à la neutralité du papier du carton. Quand des réglages lisent
   le carton aussi bien, tScore garde l'exposition et la balance des blancs automatiques (elles
   suivent la lumière au fil de la journée), une valeur éloignée de l'extrémité de la plage de
   chaque réglage, et la plus grande taille d'image. Entre deux expositions fixes qui montrent
   toutes deux la colonne nettement sombre, il garde la plus courte : une exposition courte fige
   une caméra qui oscille au vent au lieu de rendre l'image floue. S'il garde une exposition
   fixe, il l'indique avec **Exposition fixée pour cette lumière** : revérifiez si la lumière
   change, par exemple en extérieur ou dans une autre salle. Une caméra qui fait sa propre mise
   au point garde son autofocus. Seule une caméra sans autofocus voit sa distance de mise au point réglée,
   lentement et finement. Une caméra sans réglage que tScore puisse modifier reçoit plutôt des
   conseils : quels réglages de caméra Windows changer (Paramètres, Bluetooth et appareils,
   Caméras), comme augmenter le Contraste. Quand le réglage laisse la luminosité tout au bout de
   sa plage, tScore le dit : certaines caméras ont leurs propres boutons de luminosité, distincts
   de la luminosité que règlent tScore et Windows, et si les cartons sortent encore trop clairs
   (ou trop sombres), appuyez sur le bouton **−** (ou **+**) de la caméra elle-même.
3. **Carton de test.** Imprimez le carton de test de tScore (**Enregistrer le carton de test
   (PDF)…**) en taille réelle (100 %, pas « Ajuster à la page »), découpez-le aux repères des
   coins et posez-le sur le tapis, en-tête en haut. Ses points noirs tiennent lieu de trous
   poinçonnés, un dans chaque zone : pas besoin de poinçonner. Ou poinçonnez un carton VIC 16
   vierge selon le motif montré. tScore le lit et indique chaque ligne juste ou fausse. Le carton
   de test imprimé porte aussi une étiquette de pilote en haut, un code QR et le numéro 123, et
   tScore dit si chacun a été lu, comme le poste de scan lit les étiquettes des pilotes. Ce n'est
   qu'un conseil : seules les lignes décident de la réussite de l'étape. Si l'étiquette n'est pas
   lue, il faudra peut-être, avec cette caméra, saisir le pilote pour les étiquettes des
   pilotes ; vérifiez qu'il n'y a pas de reflet sur l'étiquette et que l'image est nette.

![Le carton de test de tScore : un carton VIC 16 avec un point noir dans chaque zone, et une étiquette de pilote avec un code QR et le numéro 123](../images/test-card.svg)

Les seuils sont les limites de ce que gère le lecteur de tScore, telles que les mesure son banc
de test des caméras : ils bougent quand le lecteur s'améliore ; la vérification montre chaque
mesure à côté de son seuil. Elle refuse une caméra, avec la raison, quand :

| Mesure                          | Échoue quand                                                               |
| ------------------------------- | -------------------------------------------------------------------------- |
| Colonne ÷ papier                | la colonne noire apparaît trop grise pour que le lecteur la trouve         |
| Tapis ÷ papier                  | le tapis est trop clair par rapport au papier (un tapis gris moyen échoue) |
| Longueur du carton dans l'image | le carton est trop petit (moins d'environ 260 pixels de long)              |
| Netteté (bords de la colonne)   | l'image est floue (environ 2 pixels de flou ou plus)                       |
| Reflets                         | un point brillant sur le carton, ou un reflet sur la colonne noire         |
| Blanc saturé                    | une partie du papier apparaît en blanc pur                                 |

Une ombre sur le carton fait échouer la vérification si le lecteur ne peut pas lire à travers un
bord d'ombre net ; quand il le peut, la vérification signale l'ombre sans échouer, car une
lumière régulière reste plus sûre. Une mesure à moins de 15 % de sa limite passe encore, avec
**Passe, près de la limite**.

Le résultat et les réglages choisis sont gardés pour cette caméra sur cet ordinateur (par son nom
et son identifiant USB). Dès que l'étape du carton vierge réussit, les réglages qu'elle a choisis
sont appliqués à chaque fois que la caméra est choisie, même après un redémarrage de tScore, et
même si l'étape du tapis vide ou du carton de test échoue ensuite : ni l'une ni l'autre ne
concerne la netteté, le contraste ou la couleur de l'image. Si l'étape du carton vierge échoue,
rien ne change : la caméra reste sur ses propres réglages. Le résultat et le tableau **Caméras
vérifiées sur cet ordinateur** disent quelle étape a échoué et pourquoi, par exemple « Non
réussi : tapis vide (une partie de la vue n'est pas sur le tapis) ». Le poste de scan indique
sous la caméra si la vérification a réussi et, sinon, quelle étape a échoué, comme « le carton
vierge était flou », avec **Vérifier à nouveau** à côté. Quand les réglages sont appliqués mais
qu'une étape suivante a échoué, il dit les deux, comme « Caméra réglée le 8 déc. 2026 ;
vérification non réussie : le carton de test n'a pas été bien lu ». **Ignorer** masque cette
ligne pour cette caméra sur cet ordinateur jusqu'à la prochaine vérification (le résultat reste
dans le tableau du Réglage de la caméra), et **Pas maintenant**, en réponse à l'offre de vérifier
une caméra, est mémorisé de la même façon.

La caméra se choisit une seule fois sur chaque ordinateur. Quel que soit l'écran où vous la
choisissez (le Réglage de la caméra, le poste de scan, le Contrôle préalable ou la
configuration d'un type de carton), les autres commencent avec elle, avec sa rotation et ses
réglages.

**Remettre cette caméra sur ses propres réglages**, à côté du nom de la caméra dans le Réglage de
la caméra, efface sa vérification et ses réglages, et réactive son autofocus, son exposition
automatique et sa balance des blancs automatique. Passer cette étape ne pose pas de problème : le
poste fonctionne toujours, et les cartons douteux vont toujours dans À vérifier.

### Quand la lumière change dans la journée <a id="when-the-light-changes-during-the-day"></a>

La lumière sur le tapis change au fil d'une épreuve : le soleil tourne sur une tente, des nuages
passent, une lampe s'allume. Avec **Adapter la caméra à la lumière** activé (dans la partie
Caméra du poste de scan, activé par défaut), tScore surveille le papier, le tapis et la colonne
sur chaque carton qu'il lit. Quand les derniers cartons sont restés trop clairs ou trop sombres,
il ajuste un peu la compensation d'exposition de la caméra (ou sa luminosité), seulement entre
deux cartons et avec le tapis dégagé, et l'indique sous la caméra, par exemple **Luminosité de la
caméra adaptée à la lumière (−8)**. Chaque changement est inscrit dans le journal.

Si le papier est si clair qu'il est brûlé en blanc, tScore n'attend pas : un seul carton comme
cela suffit pour baisser d'un cran. Si un carton posé ne peut pas être lu à cause de cela, tScore
baisse la caméra pendant que le carton est encore sur le tapis, d'un cran par seconde environ,
jusqu'à ce qu'il soit lu. Laissez le carton en place.

Quand le réglage de tScore est déjà au bout de sa plage, il demande le bouton de la caméra
elle-même : **Les cartons sortent trop clairs, et tScore ne peut pas baisser davantage cette
caméra. Appuyez sur le bouton de luminosité − de la caméra elle-même.** Désactiver l'interrupteur
remet la caméra comme le poste l'a trouvée, telle que l'a laissée le Réglage de la caméra. Rien
de tout cela ne change la façon dont un carton est lu : chaque carton est toujours lu par rapport
à son propre papier, et les lignes douteuses vont toujours dans À vérifier.

### Reflets de la lumière de la caméra <a id="glare-from-the-cameras-own-light"></a>

Commencez avec la lumière de la caméra **éteinte**, et ne l'allumez que si l'image est trop sombre
ou inégale. La lumière se trouve presque juste au-dessus du carton : elle peut donc se refléter
vers la caméra en une tache grise, le plus souvent sur la colonne noire. Les signes : une lueur
claire près du centre de l'image, ou des zones qui partent sans cesse en vérification sur des
cartons pourtant bien perforés.

Essayez dans l'ordre, avec le même carton à chaque fois :

1. Éteignez la lumière de la caméra.
2. Si l'image est maintenant trop sombre, augmentez la luminosité : refaites le **Réglage de la
   caméra**.
3. Éteignez un plafonnier placé juste au-dessus du tapis, ou tournez la table pour qu'une fenêtre
   lumineuse ne se reflète pas dans le carton.

## Caméras essayées <a id="tested-cameras"></a>

Essayées avec de vrais cartons poinçonnés sur un tapis noir, au poste de scan.

| Caméra          | tScore | Résultat                                                                                                                                                                                                                                                                                                                                                                                                       | Réglages nécessaires              |
| --------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| INSWAN INS-1    | 0.9.0  | **Lit.** La colonne noire apparaît sombre (environ un quart de la luminosité du papier).                                                                                                                                                                                                                                                                                                                       | Aucun                             |
| Gawervan KB-700 | 0.9.0  | **Ne lit pas : aucun carton trouvé.** Elle montre la colonne noire en gris brunâtre (environ 0,6 fois la luminosité du papier) et ajoute une fine texture en nid d'abeille. tScore ne trouve pas la colonne.                                                                                                                                                                                                   | Aucun trouvé pour l'instant       |
| Gawervan KB-700 | 0.9.3  | **Lit.** Essayée avec de vrais cartons poinçonnés.                                                                                                                                                                                                                                                                                                                                                             | Son propre bouton de luminosité − |
| INSWAN INS-1    | 0.9.3  | **Lit, après avoir appuyé sur le bouton de luminosité − de la caméra elle-même.** Elle a deux réglages de luminosité qui s'additionnent : ses propres boutons (tScore et Windows ne peuvent ni les voir ni les régler) et le curseur Luminosité de Windows, que règle tScore. Le Réglage de la caméra a laissé la luminosité de Windows au bas de sa plage : seuls les boutons pouvaient la baisser davantage. | Son propre bouton de luminosité − |

Une caméra qui ne lit pas ne donne jamais de scores faux : les cartons restent non lus, et vous
les saisissez dans la **Saisie manuelle**. Depuis tScore 0.9.1, le lecteur juge la colonne par
rapport au papier du carton lui-même
([#275](https://github.com/offdarecord/tScore/issues/275)) : les caméras qui la montrent grise
lisent ; la KB-700 lit avec tScore 0.9.3.

Les deux caméras testées sont un bon achat. Chacune a un **bouton luminosité** sur le dessus et une
**lumière LED** éteinte au départ. Au branchement, appuyez sur le bouton luminosité jusqu'à ce que
les cartons ne soient plus surexposés : le **Réglage de la caméra** indique quand c'est bon. Allumez
la lumière si l'éclairage est faible ou inégal ; les deux lisent les cartons lumière allumée ou
éteinte. Le col plus solide de la KB-700 tient mieux au vent ; l'INS-1 convient à une table à
l'abri. Où les acheter, et les caméras qui devraient fonctionner mais n'ont pas encore été
essayées : [Matériel recommandé](https://offdarecord.github.io/tScore/hardware.html) sur le site de tScore (en anglais).

> [!TIP]
> Vous avez essayé une autre caméra ? Dites-nous comment ça s'est passé
> ([ouvrir un ticket](https://github.com/offdarecord/tScore/issues/new), en anglais) : la marque
> et le modèle de la caméra, la version de tScore, et si les cartons ont été lus. Le plus utile :
> des photos de cartons vierges ou poinçonnés pour le test, sans noms (voir les
> [captures réelles](https://github.com/offdarecord/tScore/tree/main/fixtures/cards/captures)).

## Matériel recommandé <a id="recommended-kit"></a>

- **Caméra :** une caméra de documents USB sur un pied rigide, comme dans
  [Choisir une caméra de documents](getting-started.md#choosing-a-document-camera). De
  préférence une de la liste des caméras essayées qui lit.
- **Tapis :** une feuille de mousse EVA noire **mate** ou un carton noir, A4 ou plus grand. Tout
  tapis mat **plus sombre qu'un gris moyen foncé** convient : dans l'image de la caméra, le tapis
  ne doit pas paraître plus d'environ un quart aussi clair que le papier blanc du carton.
  Anthracite, bleu marine, vert foncé et brun foncé conviennent ; un tapis gris moyen est trop
  clair, car les trous ne ressortent plus. Pas brillant, et sans motif.
- **Lumière :** une **lumière diffuse et régulière** venant de plus d'un côté : la lumière LED de
  la caméra elle-même, ou une lampe de chaque côté. **Pas une seule lampe au-dessus** : une seule
  lumière au-dessus ou derrière vous projette sur le carton une ombre nette de votre tête, de
  votre main ou de la caméra. Au banc de test, une ombre nette sur le carton envoie environ la
  moitié de ses lignes en vérification, que son bord soit doux ou net ; une baisse douce de la
  lumière d'un bout à l'autre du carton ne pose pas de problème. **Rien de brillant** : un tapis
  brillant, des cartons plastifiés ou glacés et un bureau brillant renvoient la lumière en
  reflets. Un léger reflet ne pose pas de problème ; un reflet plus fort sur les trous envoie
  des lignes en vérification. La colonne noire du carton VIC est elle-même brillante : sous la
  lumière de la caméra, une bande grise de reflet la traverse souvent. C'est normal, et tScore
  trouve et lit quand même le carton.

## Ce qu'il faut regarder à l'achat <a id="what-to-look-for-when-buying"></a>

Le banc de test de tScore fait subir à des cartons dessinés ce que les caméras font à leur image.
Avec tScore 0.9.1, sur ce banc :

- **Des noirs qui paraissent noirs.** La colonne est lue tant qu'elle apparaît jusqu'à environ
  0,8 fois la luminosité du papier : les caméras qui « remontent » les noirs vers le gris (comme
  la KB-700) lisent. Plus sombre reste plus sûr : regardez un carton noir sur les photos
  d'exemple du magasin ou du vendeur.
- **Assez nette.** Les cartons sont lus avec un léger flou (environ 1,5 pixel), mais pas avec une
  mise au point molle. Un autofocus qui se stabilise, ou une mise au point fixe réglée pour le
  bureau.
- **Assez grande dans l'image.** Un carton a été lu jusqu'à environ 260 pixels de long, mais plus
  grand est plus sûr : Full HD (1920 × 1080) ou mieux, avec le carton remplissant une bonne partie
  de la vue.
- **Des réglages d'image modifiables** dans Windows (Paramètres, Bluetooth et appareils,
  Caméras) : contraste, netteté et luminosité. Au banc, une forte accentuation envoie un tiers
  des lignes en vérification.
- **Peu ou pas de traitement « HDR » ou « WDR »**, ou un moyen de le désactiver : il éclaircit
  les zones sombres, y compris la colonne.
- **Une lumière diffuse :** une lumière intégrée qui diffuse, pas un point lumineux nu au-dessus
  du carton.

Ce que le banc montre que les caméras supportent en général : les dominantes de couleur, le bruit
ordinaire, la compression JPEG, le carton tourné jusqu'à environ 35°, et la caméra un peu
inclinée.
