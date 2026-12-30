<!-- translated-from: 4b0befb2 -->

# Points du championnat <a id="series-points"></a>

Beaucoup de clubs organisent leurs trials en championnat et publient un classement aux points
après chaque manche. tScore le calcule à partir des résultats **définitifs** de chaque manche :
personne n'a à recopier de résultats dans un tableur.

## Créer un championnat <a id="make-a-series"></a>

1. Sur l'Accueil, choisissez **Points du championnat**.
2. Saisissez le nom du championnat (par exemple « Championnat d'hiver 2027 ») et choisissez
   **Créer le championnat**.
3. Sous **Manches**, ajoutez l'épreuve de chaque manche : choisissez-la dans **Ajouter une manche
   parmi vos épreuves**, ou choisissez **Ajouter depuis un fichier…** et trouvez son
   `event.sqlite`. Les manches sont numérotées par date.

Les championnats sont rangés dans le dossier **Series**, dans le dossier des épreuves de tScore
(voir [Où sont gardées vos épreuves](getting-started.md#where-your-events-are-kept)), un petit
fichier chacun. Retirer une manche ou un championnat ne modifie jamais les épreuves elles-mêmes.

**Des manches organisées par d'autres clubs ?** Quand des clubs partagent un championnat, chaque
manche est pointée sur un ordinateur différent. Voir
[Un championnat organisé par plusieurs clubs](series-across-clubs.md) pour réunir toutes les
manches sur un seul ordinateur pour le classement.

## Règles <a id="rules"></a>

- **Points pour le 1er, 2e, 3e…** : le barème habituel est 25, 22, 20, 18, 16, puis de 15 à 1.
  Saisissez le barème de votre club et choisissez **Enregistrer les points**. Les places au-delà
  du barème marquent 0.
- **Manches qui comptent** : toutes, ou seulement les meilleures manches de chaque pilote (par
  exemple les 3 meilleures sur 4). Avec les meilleures manches, le classement montre le total
  complet et le total des meilleures manches.
- **Totaux égaux** : partager la place (1, 2, 2, 4), ou départager au plus grand nombre de victoires
  de manche, puis au meilleur résultat de la dernière manche.

Les pilotes DNF (abandon) et **Sans récompense** marquent 0 pour la manche (un pilote qui a
abandonné un jour d'une manche sur plusieurs jours est DNF pour cette manche). Une manche que le
pilote n'a pas courue reste vide. Les pilotes hors compétition ne marquent pas de points de
championnat et n'apparaissent pas.

Chaque catégorie a son propre classement, rapproché par le nom de la catégorie (voir [Catégories](#classes) pour une catégorie nommée autrement à une manche). Les pilotes sont
rapprochés par **numéro de licence**, ou par le nom quand il n'y en a pas : un nouveau numéro
de course à une manche suivante ne change donc rien. Les numéros de licence viennent de la liste
des engagés de chaque manche (les exports Ridernet et Entryplace les contiennent). Les équipages
de side-car sont rapprochés par licence quand les deux en ont une, sinon par leurs noms. Les
noms sont rapprochés sans tenir compte des majuscules, des espaces ni des accents. Un pilote qui
change de catégorie a une ligne dans chaque catégorie.

Les numéros de licence servent seulement au rapprochement. Ils n'apparaissent jamais dans le
classement, le PDF ni le CSV.

### Vérifier ces pilotes <a id="check-these-riders"></a>

tScore ne devine pas. Quand une catégorie présente l'un de ces cas, l'écran du championnat le
signale sous **Vérifiez ces pilotes dans les listes d'engagés** :

- **Un numéro de licence sous deux noms** (par exemple « Sam Stone » à une manche et « Samuel
  Stone » à une autre) : compté comme un seul pilote, affiché sous le nom de la dernière manche.
  Vérifiez qu'il ne s'agit pas d'un numéro de licence mal saisi.
- **Un nom sous deux numéros de licence** : comptés comme des pilotes différents. Ce peut être
  deux pilotes du même nom ; s'il s'agit d'une seule personne, demandez au club qui a organisé la
  manche de vérifier sa liste des engagés.

Une manche saisie sans numéro de licence pour un pilote rejoint le pilote de ce nom, sauf si
deux numéros de licence partagent ce nom ; elle reste alors sur une ligne à part.

### Même pilote ? <a id="same-rider"></a>

Un pilote sans numéro de licence est rapproché par son nom seulement : « Sam Stone » à une manche
et « Samuel Stone » à une autre font donc deux lignes et se partagent les points. L'écran de la
série liste ces paires sous **Même pilote ?** : deux lignes de la même catégorie qui n'ont jamais
couru la même manche, dont le prénom est abrégé dans l'une (Sam et Samuel, Bill et William), dont
l'une a un deuxième prénom, ou dont les noms diffèrent d'une lettre (Jon et John).

Pour chaque paire, choisissez **Même pilote** pour les compter sur une seule ligne, au nom de la
dernière manche, ou **Pilotes différents** pour les garder séparées et ne plus poser la question.
Rien n'est regroupé avant votre choix. Votre réponse est enregistrée avec la série et modifie le
classement, le PDF et le CSV, jamais les manches elles-mêmes. Chaque réponse figure sous **Vos
réponses**, avec **Annuler**.

**Pilotes différents** sépare aussi un numéro de licence porté par deux noms, quand il s'agit
vraiment de deux personnes.

## Catégories <a id="classes"></a>

La liste **Catégories** montre chaque nom de catégorie des manches retenues, et les manches où il
apparaît, par exemple « Masters 35+ : Manche 3 ». Un nom présent dans une seule manche se remarque.

Quand un club a nommé une catégorie autrement (par exemple « Masters 35+ » à une manche et
« Masters » aux autres), choisissez **Compte comme** à côté du nom bizarre et prenez la catégorie
du championnat, ici « Masters ». Le classement montre alors une seule catégorie Masters, à la place
de Masters, avec chaque pilote sur une ligne pour toutes les manches. Meilleures manches, égalités
et noms des jeunes fonctionnent comme pour toute catégorie : si l'un des deux noms était une
catégorie jeunes, les noms s'affichent en initiale pour toute la catégorie.

> [!TIP]
> Corrigez ici les noms de catégorie bizarres, pas en renommant la catégorie dans l'épreuve de la
> manche. « Compte comme » est gardé dans le fichier du championnat et ne change jamais les
> manches : il tient toujours quand un club envoie une manche corrigée. Choisissez **Elle-même**
> pour que la catégorie compte de nouveau seule.

tScore ne compte jamais de lui-même une catégorie comme une autre : des noms différents peuvent
vouloir dire des règles différentes, par exemple « Veterans 55 Plus » et « Veterans 60+ ».

Une manche qui a fait courir **les deux** catégories ne peut pas les compter comme une seule :
chacune a sa propre 1re place, et cette manche aurait deux vainqueurs. tScore refuse et dit quelle
manche, par exemple « La manche 2 avait Masters et Masters 35+ : leurs classements ne peuvent pas
être réunis. » Si une manche envoyée plus tard fait courir les deux, les deux catégories sont de
nouveau classées à part et la liste dit pourquoi.

## Manches retenues <a id="which-rounds-count"></a>

Seules les manches dont les résultats sont **définitifs** comptent (voir
[Marquer les résultats définitifs](results.md#mark-results-final)). Une manche pas encore
définitive, ou rouverte pour une correction, apparaît sous **Pas encore comptées** jusqu'à ce
qu'elle soit de nouveau marquée définitive.

## Enregistrer le classement pour le partager <a id="save-the-tally-to-share"></a>

Choisissez **Enregistrer le PDF…** ou **Enregistrer le CSV…**. Activez **Noms des jeunes en
initiale** pour appliquer cette règle aux catégories jeunes de toutes les manches, comme pour les
résultats d'une manche.
