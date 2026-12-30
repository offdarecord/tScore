<!-- translated-from: ee68c645 -->

# Résultats <a id="results"></a>

[▶ Vidéo : Vérifier et partager les résultats](https://youtu.be/cGECzBAWNVk)
(moins de 2 minutes, en anglais, sur YouTube : il faut Internet).

**Résultats** montre chaque catégorie dans son propre onglet, calculée à partir de tous les
cartons rendus jusque-là. L'écran se met à jour à chaque carton enregistré : vous le voyez se
remplir au fil de la journée.

## Provisoires et définitifs <a id="provisional-and-final"></a>

Tant qu'un carton manque ou qu'un score n'est pas tranché, les résultats sont **provisoires**.
Le haut de l'écran dit ce qui manque (par exemple « Il manque encore 2 cartons. Les places
peuvent changer. ») : choisissez **Voir ce qui manque** pour la liste. Les pilotes qui attendent
un tour l'indiquent sur leur ligne.

Quand tous les cartons sont là, l'écran affiche **Tous les cartons sont rendus**. Vérifiez les
résultats, puis [marquez-les définitifs](#mark-results-final) avant de les enregistrer pour les
partager.

## Classement et ex aequo <a id="ranking-and-ties"></a>

Dans chaque catégorie :

1. Les pilotes **classés** passent en premier, puis les pilotes **Sans récompense** (NA),
   classés entre eux, puis les pilotes **hors classement** (NC), listés avec leurs décomptes
   seulement.
2. Le plus petit total gagne (le plus grand, pour un trial à portes). Les pénalités sont
   comprises dans le total.
3. Les ex aequo sont départagés au plus grand nombre de zéros, puis de 1, 2 et 3, puis au plus
   petit nombre de 5. Dans un trial à portes, ils le sont au plus grand nombre de 11, puis de 10,
   et ainsi de suite jusqu'aux 1. La ligne sous chaque tableau donne la règle de cette épreuve.
4. Les pilotes encore à égalité après tout cela partagent la place, sauf sur le podium : un
   barrage les départage alors (voir [Barrages](#ride-offs)).

Une place départagée (pilotes au même total, séparés par l'étape 3) porte un astérisque, comme **2e\***, sur le PDF et sur les résultats en direct. Sous le
tableau de chaque catégorie, le PDF explique comment chaque égalité a été départagée, par exemple
« 2e et 3e étaient à égalité à 14 : 2e avait plus de 0 (9 contre 7). » Cela s'affiche dès que tous
les pilotes à égalité ont rendu toutes leurs cartes, sans attendre que les résultats soient
définitifs. Les pilotes qui partagent
une place gardent le **=** et n'ont pas d'astérisque.

Tant que les résultats sont provisoires, les pilotes dont tous les cartons sont rendus passent en
premier. Viennent ensuite les pilotes avec une partie de leurs cartons, classés par nombre de tours
rendus (plus de tours devant), puis par total et avec les mêmes règles de départage. Les pilotes
sans aucun carton rendu n'ont pas de place : ils sont listés par numéro après tous ceux qui ont un
score, avec **Pas encore de carton**. Puis les pilotes DNF (abandon) : ceux qui ont fait au moins un tour passent avant
ceux sans aucun carton, et chaque groupe est classé par le plus de zéros, puis de 1, 2 et 3, puis
le moins de 5 (pas par total, puisqu'ils n'ont pas fait tous les tours). Les pilotes DNS (non
partant) viennent en dernier. Sur une
épreuve de plusieurs jours, un pilote qui a abandonné un jour est listé avec les pilotes DNF et
n'est pas classé au général, mais ses scores de tous les jours restent affichés (voir [DNF et
DNS](event-day.md#dnf-and-dns)) ; le tableau indique quels jours, par ex. « DNF jour 1 ».

Un pilote engagé dans une deuxième catégorie apparaît dans les deux, avec « Aussi en ».

## Enregistrer les résultats pour les partager <a id="saving-results-to-share"></a>

Choisissez **Enregistrer les résultats… (Ctrl+S)** (**Cmd+S** sur Mac). Tout ce qu'il faut
pour partager les résultats est enregistré dans un seul dossier, en une fois : appuyez sur
**Entrée** (**Tout enregistrer**).

```text
DEMO1 résultats 2027-02-06\
  DEMO1 résultats 2027-02-06.pdf
  DEMO1 résumé des résultats 2027-02-06.pdf
  DEMO1 fiches pilote 2027-02-06.pdf
  Fiches pilote\
  HTML\
  Images\
  CSV\
```

Le dossier contient le PDF des résultats complets, le PDF du résumé et les fiches de tous les
pilotes dans un PDF à imprimer ; le sous-dossier **Fiches pilote** contient un PDF par pilote
(« 004 Sam Example.pdf ») et le sous-dossier **CSV** les fichiers CSV et le fichier de
résultats. Les noms des fichiers et dossiers suivent la langue des résultats.

Le dossier se trouve dans le dossier `exports` de l'épreuve ; **Changer…** enregistre ailleurs,
par exemple sur une clé USB. La fenêtre indique ce qui sera enregistré et combien de fiches
pilote. Enregistrer à nouveau remplace les fichiers que tScore y a écrits la dernière fois, pour
que l'ancienne fiche d'un pilote retiré ne traîne pas ; les fichiers que vous y avez mis ne sont
pas touchés. Une grande épreuve prend un moment : **Tout enregistrer** devient une barre qui montre
l'avancement et le temps restant environ, et **Arrêter** garde ce qui est déjà écrit. Ensuite, le
même bouton devient **Ouvrir le dossier** : appuyez encore sur **Entrée** pour voir les fichiers, ou
sur **Échap** pour fermer la fenêtre.

Les résultats provisoires portent **PROVISOIRES** en haut, avec ce qui manque ; les définitifs
indiquent **DÉFINITIFS** et vont dans leur propre dossier (« DEMO1 résultats FINAL 2027-02-06 »,
puis « … FINAL rev 2 … » après une correction), pour qu'un enregistrement provisoire n'écrase
jamais un définitif.

**Choisir quoi enregistrer** affiche une case pour chaque fichier. Décochez ce dont vous n'avez
pas besoin, puis **Enregistrer la sélection** ; tScore retient ce choix pour cette épreuve, et
**Tout cocher** remet tout.

Le PDF montre le score de chaque zone. Chaque pilote a un bloc, une ligne par tour (**T1**, **T2**…,
ou **J1 T1**… pour une épreuve sur plusieurs jours), avec le total du tour en gras et le total du
jour à côté des tours d'un pilote sur plusieurs jours (**DNF** un jour d'abandon). Un zéro (0) est
en gris et un 5 en gras. Une zone annulée pour la catégorie affiche « - », avec une note sous la
catégorie, et un tour dont le carton n'est pas encore rendu indique **Pas encore de carton**. La
moto du pilote est imprimée sous son nom. Son numéro de course ne l'est pas, ni son club, ni sur
les résultats ni à l'écran Résultats (la feuille de chaque pilote l'indique) : une liste d'engagés donne à chaque pilote un seul club, souvent pas celui
pour lequel il roule. Le CSV et le fichier de résultats l'indiquent toujours. Le bloc
d'un pilote n'est jamais coupé sur deux pages : comptez plus de pages qu'une feuille de totaux
seuls.

Sous le nom de chaque catégorie, une ligne compte ses pilotes : combien sont **engagés**,
**partis** (une carte rendue, ou marqués DNF), en **abandon**, **arrivés** (chaque tour) et
**classés**, avec entre parenthèses les pilotes Pas de prix ou non compétitifs arrivés mais non
classés, par ex. « 12 engagés · 11 partis · 1 abandon · 10 arrivés · 9 classés (1 Pas de prix) ».
Sur des résultats provisoires, elle dit aussi combien sont **encore en course** (une carte
rendue, mais pas encore chaque tour).

Il y a deux PDF de résultats. Les **résultats complets** impriment le score de
chaque zone, comme ci-dessus. Le **résumé** imprime une ligne par pilote : le total de chaque tour,
les pénalités, le total et le nombre de chaque score, avec les mêmes titres de catégorie, places
et notes. Une catégorie prend beaucoup moins de papier, idéal pour le tableau d'affichage et la
remise des prix.

Le dossier **CSV** contient deux fichiers CSV : le résumé (une ligne par pilote, avec les
totaux des tours et, sur une épreuve de plusieurs jours, les jours d'abandon d'un pilote DNF, par
ex. « DNF jour 1 »), et un « … sections.csv » avec une ligne par pilote et par tour et le score de
chaque zone. Aucun des deux ne contient les numéros de course.

À côté, le **fichier de résultats** (`.json`) contient les résultats au format
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (un fichier `.json`),
le format ouvert que lisent les sites de résultats : la page **Results** d'Entry Place l'accepte
tel quel. Il contient les mêmes résultats que le PDF, avec la note de chaque zone, les pénalités
et la raison du départage des pilotes à égalité. Comme le PDF, il ne contient jamais de numéro de
licence, et d'un pilote hors classement seulement ses décomptes. Chaque révision définitive est
numérotée dans le fichier, pour qu'un site remplace la précédente.

Le dossier **HTML** contient les résultats complets et le résumé, chacun en une page, à envoyer
par WhatsApp, Facebook ou e-mail. Chacun est un seul fichier qui s'ouvre dans le navigateur de
n'importe quel téléphone, sans internet : les logos sont dedans, il ne charge et n'exécute rien,
et une catégorie large défile sur le côté au lieu de rétrécir. Des liens en haut mènent à chaque
catégorie.

Le dossier **Images** contient une image par catégorie (« DEMO1 résultats 2027-02-06 Trial 2.png »),
au format résumé, assez grande pour être lue sur un téléphone, avec le nom et la date de l'épreuve
et PROVISOIRES ou DÉFINITIFS. Une image s'affiche directement dans la discussion, sans PDF à
ouvrir. Une catégorie de plus de 20 pilotes prend deux images ou plus (« … Trial 2 (2 sur
2).png »).

Les pages et les images contiennent exactement ce que contient le PDF : un pilote hors classement
n'a que ses décomptes, et les noms des jeunes suivent l'interrupteur ci-dessous.

Activez **Afficher le nom des jeunes pilotes en initiale (« Riley M. »)** pour imprimer
« Riley M. » pour les pilotes des catégories jeunes. Cela ne change que les fichiers
enregistrés : sur cet ordinateur, les résultats montrent toujours les noms complets.

L'en-tête de chaque catégorie commence par un petit carré de la couleur de sa ligne, et la
nomme (« Trial 1 · Ligne verte · … »), pour que la couleur se lise aussi sur une imprimante noir
et blanc. Changez la ligne d'une catégorie, ou retirez les couleurs, dans les réglages de
l'épreuve (voir [Réglages de l'épreuve](before-the-event.md#event-setup)). Le grand écran
montre le même carré.

Le PDF se termine par un remerciement aux commissaires et officiels quand leurs noms sont saisis
dans les Réglages de l'épreuve (voir
[Zones et officiels](before-the-event.md#sections-and-officials)).

## Fiches pilote <a id="rider-score-sheets"></a>

Un pilote qui veut suivre ses propres résultats peut avoir une **fiche pilote** : une page A4
avec ses points en haut et, en dessous, la photo de chacun de ses cartons prise au poste de scan.

- **Un pilote :** choisissez **Fiche** sur la ligne du pilote. La fenêtre indique de qui il
  s'agit, sa place et combien de cartons sont reçus ; tapez un autre numéro pour changer de
  pilote. **Enregistrer le PDF…** (Entrée) l'enregistre, puis **Ouvrir** pour l'imprimer.
- **Tous les pilotes :** **Enregistrer les résultats…** enregistre la fiche de chaque pilote, un
  PDF par pilote dans le dossier **Fiches pilote**, et en plus toutes dans un PDF (chaque pilote
  sur une nouvelle page) pour les imprimer en une fois. Les pilotes sans carton reçu sont omis.

La fiche montre les points de chaque zone à chaque tour avec les totaux du jour, la place du
pilote dans sa catégorie (et combien de pilotes sont classés), son total et ses zéros. Viennent
ensuite les photos des cartons, redressées et jamais plus grandes que nature. Un ou deux jours
tiennent sur une page : jusqu'à 3 tours par jour, les jours sont côte à côte ; à partir de 4
tours, chaque jour a sa propre rangée. Une épreuve de trois jours prend deux pages.

- Quand un point diffère de ce que montre la photo du carton, il est encadré, avec une ligne
  dessous qui dit pourquoi, pour que la photo et la fiche ne semblent jamais se contredire : la
  caméra a lu un point et le poste l’a changé, une zone sans poinçon a été notée (une zone oubliée
  notée 5), plusieurs poinçons ont été ramenés à un seul point, ou, sur un carton à deux tours, un
  poinçon était sur la ligne de l’autre tour.
- Corriger sa propre saisie n’apparaît jamais : un tour saisi en saisie manuelle, ou un carton que
  la caméra n’a pas pu lire, ne montre que ses points finaux. Chaque changement reste dans
  l’historique de l’épreuve.
- Un tour saisi à la main en saisie manuelle n'a pas de photo : sa place est un cadre en
  pointillés.
- La fiche d'un pilote hors compétition n'a que ses totaux par note, sans points ni photos, comme
  dans les résultats.
- Le nom d'un jeune pilote est en initiale (« Riley M. ») si **Afficher le nom des jeunes
  pilotes en initiale** est activé, comme dans les résultats enregistrés.
- Le nom de la catégorie porte le carré de la couleur de sa ligne et, par exemple, « Ligne verte »,
  comme sur le PDF des résultats, sauf si les couleurs de ligne sont désactivées dans la
  configuration.
- Les logos du club et de l'épreuve sont au-dessus du nom de l'épreuve, et ceux des sponsors en
  bas de la dernière page du pilote, avec la mention de tScore, comme sur le PDF des résultats.

> [!TIP]
> Imprimez les fiches après avoir déclaré les résultats définitifs, sinon la place d'un pilote
> peut différer du tableau.

## Remarques dans les résultats <a id="notes-on-the-results"></a>

Pour dire quelque chose sur les résultats d'une catégorie, choisissez **Ajouter une remarque…**
au-dessus (**Modifier la remarque…** quand il y en a une). La remarque s'affiche sous la catégorie sur
cet écran. Elle est imprimée en gris sous le titre de la catégorie dans le PDF, et sur une ligne
**Notes** dans le CSV. Laissez-la vide pour ne pas mettre de remarque. Elle n'apparaît pas sur le
grand écran.

Quand une catégorie a été [arrêtée plus tôt](event-day.md#calling-an-event-early), tScore remplit
la remarque, par exemple « Jour 1 réduit de 4 tours à 3. L'épreuve a été arrêtée à la fin du tour
3 (météo, dim. 29 nov., 13 h 42). Les résultats utilisent les tours 1 à 3 pour le jour 1. » Tant
que vous ne la modifiez pas, elle se tient à jour d'elle-même. Une fois modifiée, tScore garde
votre texte ; si les détails changent ensuite, il vous le signale, et **Utiliser le texte
proposé** remet le texte de tScore.

**Modifier la remarque…** propose aussi :

- Décochez **Afficher « (réduite de 4) » dans le titre** pour ne pas mettre la mention.
- **Pas une épreuve raccourcie (erreur de réglage)** retire des résultats la mention, la
  remarque et les détails « réduite ». **Marquer comme arrêtée plus tôt** les remet.

Les remarques sont enregistrées avec l'épreuve et ses sauvegardes, et chaque modification est
journalisée. Les résultats définitifs gardent la remarque telle qu'elle était au moment où ils
ont été marqués définitifs ; rouvrez-les pour la changer.

## Les résultats en direct sur un grand écran <a id="live-scores-on-a-big-screen"></a>

Pour une télé ou un moniteur branché sur l'ordinateur du secrétariat (HDMI), afin que pilotes et
spectateurs voient arriver les scores.

1. Branchez la télé et allumez-la.
2. Dans **Résultats**, choisissez **Afficher les résultats en direct**. L'affichage s'ouvre en
   plein écran sur la télé ; le secrétariat continue de travailler sur l'écran de l'ordinateur.
   Si tScore ne trouve pas la télé, il ouvre une fenêtre : faites-la glisser sur la télé et
   appuyez sur **F11** pour le plein écran.
3. Laissez-le tourner. Il se met à jour à chaque carton enregistré et passe de lui-même d'une
   catégorie à l'autre, une page à la fois si une catégorie ne tient pas.

Il montre, pour chaque catégorie, la place, le numéro et le nom, un total par tour (**T1**,
**T2**… autant de tours que la catégorie en fait) et le total jusque-là, avec **PROVISOIRES** tant
que les résultats ne sont pas définitifs. Un tour dont le carton n'est pas encore arrivé reste
vide. Le 2e ou 3e jour d'une épreuve sur plusieurs jours, chaque jour précédent apparaît en un
seul total (**J1**, **J2**), puis une ligne, puis les tours du jour. Il suit les mêmes règles que
le PDF : noms des jeunes en initiale, et pilotes hors classement avec leurs décomptes seulement,
jamais de total de tour ni de total. Les pilotes sans récompense et hors classement affichent
**(Sans récompense)** ou **(Hors classement)** à côté du nom, et un pilote qui n'a pas terminé,
DNF à la place du classement. Sur une épreuve de plusieurs jours, un jour
précédent non terminé indique DNF dans sa colonne.
Une place départagée porte un astérisque (**1\***) dès que tous les pilotes à égalité sont rentrés, et le titre
de la catégorie indique « \* place départagée ».

Pour passer le grand écran du plein écran à une fenêtre, cliquez dessus et appuyez sur **F11**,
ou double-cliquez dessus. Un rappel apparaît dans son coin à l'ouverture et chaque fois que la
souris passe dessus, puis s'efface. **Fermer les résultats en direct** dans Résultats le ferme,
ou le ✕ du grand écran quand il n'est pas en plein écran. **Échap** ne fait rien sur le grand
écran : une touche pressée par erreur ne peut pas le fermer.

### Un message sur le grand écran <a id="a-message-on-the-big-screen"></a>

Pour les annonces, par exemple « Remise des prix à 15 h 30 au club. Merci à tous les
commissaires ! »

1. Dans **Résultats**, quand le grand écran est ouvert, choisissez **Message à l'écran** à côté de
   **Fermer les résultats en direct**. Un encadré se déroule.
2. Tapez le message sous **Message sur le grand écran** : une ligne, 90 caractères maximum.
3. Choisissez **Afficher le message** (ou appuyez sur **Entrée**). En quelques secondes, il apparaît
   dans un bandeau de couleur au bas du grand écran, et y reste pendant que les pages défilent.
   L'encadré indique **Affiché en ce moment** et le message.
4. Choisissez **Effacer le message** pour le retirer. Le texte reste dans l'encadré jusqu'à ce que
   vous quittiez Résultats : **Afficher le message** le remet.

Pour changer le message, tapez par-dessus et choisissez de nouveau **Afficher le message**. Il est
gardé avec l'épreuve, donc il revient si vous fermez le grand écran ou redémarrez tScore :
effacez-le quand il n'est plus d'actualité. Il ne fait pas partie des résultats : il n'est jamais
sur le PDF ni dans les fichiers enregistrés, et vous pouvez le changer même quand les résultats
sont définitifs.

## Barrages <a id="ride-offs"></a>

Quand tous les cartons sont rendus et que des pilotes sur une place du podium (1re, 2e ou 3e)
restent à égalité après tous les départages (même total et même nombre de 0, 1, 2, 3 et 5),
Résultats affiche un encadré rouge **BARRAGE NÉCESSAIRE**. Leurs lignes portent la mention
**Barrage**, tout comme l'onglet de la catégorie. Les pilotes au même total mais départagés n'en
ont pas besoin : ils sont classés comme d'habitude, avec un astérisque. Les pilotes à égalité à
la 4e place ou plus loin partagent simplement la place, par exemple « 5e= ».

Organisez le barrage, puis choisissez **Noter le barrage…** (ou appuyez sur **R**) :

1. Pour deux pilotes, choisissez le vainqueur (appuyez sur **1** ou **2**). Pour trois ou plus,
   classez-les dans l'ordre d'arrivée avec **Monter** et **Descendre**.
2. Sous **Comment a-t-il été décidé ?**, décrivez ce qui s'est passé, par exemple « Barrage sur
   la zone 3 : le 21 a fait zéro, le 24 a fait 2 ». C'est conservé avec la modification dans
   l'historique de l'épreuve.
3. Choisissez **Enregistrer le barrage** (ou appuyez sur **Entrée**).

Les pilotes prennent alors leur place avec un astérisque, comme **2e\*** et **3e\***, et le PDF
explique que la place a été décidée au barrage. Le barrage et sa raison s'affichent sous le
tableau de la catégorie, avec **Modifier…** et **Annuler la modification**.

Si le club décide de ne pas organiser de barrage, choisissez **Laisser la place partagée…** et
indiquez pourquoi. Les pilotes gardent la place partagée (« 2e= »).

Les résultats ne peuvent pas être déclarés définitifs tant que chaque barrage n'est pas noté ou la
place laissée partagée. Si un score est corrigé et que les pilotes ne sont plus à égalité, le
barrage ne s'applique plus ; si d'autres pilotes se retrouvent à égalité, l'encadré rouge
réapparaît.

> [!TIP]
> Des résultats définitifs ne peuvent plus changer. Pour noter un barrage ensuite, rouvrez-les
> d'abord avec une raison (voir [Rouvrir pour corriger quelque chose](#reopen-to-correct-something)).

## Marquer les résultats définitifs <a id="mark-results-final"></a>

Si des cartons sont passés par À vérifier, le cadre **Tous les cartons sont rendus** dit combien.
**Les revoir** ouvre [les cartons déjà vérifiés](event-day.md#review-queue), si quelqu'un veut les
revoir avant.

Une fois les résultats vérifiés, choisissez **Marquer les résultats définitifs…**, puis
**Marquer définitifs**. Cela crée une révision numérotée (révision 1, puis 2 s'ils sont corrigés
plus tard). Tant que les résultats sont définitifs, les cartons, pénalités, pilotes et réglages
ne peuvent pas changer : rien ne peut modifier une place par accident. Enregistrez de nouveau le
PDF ensuite : il indique maintenant DÉFINITIFS.

Les résultats définitifs peuvent toujours être partagés :
[enregistrez l'épreuve en un seul fichier](backups.md#share-or-move-this-event) pour le
responsable du championnat ou un autre club, sans avoir à les rouvrir.

## Rouvrir pour corriger quelque chose <a id="reopen-to-correct-something"></a>

Si une erreur apparaît après que les résultats sont définitifs :

1. Choisissez **Rouvrir…**, indiquez ce qu'il faut corriger, et choisissez **Rouvrir les
   résultats**. La raison est journalisée et imprimée sur la révision suivante.
2. Faites la correction (par exemple dans la [Saisie manuelle](event-day.md#correct-a-card)).
   tScore montre quelles places ont changé depuis la dernière révision.
3. Marquez de nouveau les résultats définitifs. Ils deviennent la révision suivante.

## Importer un fichier de résultats <a id="import-a-results-file"></a>

Les résultats d'une épreuve passée, enregistrés au format
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (un fichier
`.json` dont le protocole est `trials-result/0.1`), peuvent devenir une épreuve tScore, pour
garder, vérifier et imprimer ses résultats à la manière de tScore. (Vous hésitez entre ouvrir,
restaurer et importer ? Voir
[Ouvrir, restaurer ou importer ?](getting-started.md#open-restore-or-import).)

1. Sur l'écran d'accueil, choisissez **Importer un fichier de résultats…** et choisissez le
   fichier.
2. tScore en fait une nouvelle épreuve : ses jours, catégories, tours et zones, les pilotes, le
   score de chaque zone et les éventuelles pénalités. Les cartons sont marqués comme importés.
3. Si tous les scores sont là, les résultats sont marqués définitifs. tScore liste ensuite ce
   qu'il a laissé de côté (par exemple les couleurs de parcours, les temps ou les points de
   championnat) et tout pilote dont la place ou le total dans tScore diffère du fichier, par
   exemple quand l'épreuve utilisait une règle de départage que tScore n'a pas.

Un fichier qui ne contient que des totaux ou des places, des épreuves chronométrées, des équipes,
ou un pilote arrivé avec une zone sans score ne peut pas être importé : tScore dit pourquoi, et
rien n'est enregistré.

## Clore l'épreuve <a id="closing-the-event"></a>

Quand [Encore en piste](event-day.md#still-on-course) montre que tout le monde est rentré et que
les résultats sont définitifs, l'épreuve est terminée. Revenez avec **← Toutes les épreuves** :
si quelque chose a changé depuis la dernière sauvegarde, tScore en fait une de plus à la
fermeture de l'épreuve. Emportez chez vous la clé USB avec la deuxième copie.
