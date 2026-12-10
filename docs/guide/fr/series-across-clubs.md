<!-- translated-from: 910b1daf -->

# Un championnat organisé par plusieurs clubs <a id="a-series-run-by-several-clubs"></a>

Il est courant que quelques clubs partagent un championnat : par exemple, trois clubs qui
organisent entre eux les cinq manches d'un championnat d'hiver. Chaque club pointe ses propres
manches sur son propre ordinateur, donc les résultats sont au départ sur trois ordinateurs
différents. Cette page explique comment les réunir pour les points du championnat.

Il n'y a pas de liaison internet entre les ordinateurs : chaque manche voyage sous forme d'un
fichier, par clé USB, par e-mail ou sur un lecteur partagé.

## Se mettre d'accord avant la première manche <a id="agree-before-the-first-round"></a>

Le classement du championnat rapproche les catégories par leur nom à chaque manche, et les
pilotes par numéro de licence (ou par nom quand il n'y en a pas) : les clubs doivent donc
employer les mêmes mots.

- **Des noms de catégorie strictement identiques** à chaque manche : « Trial 4 Plus » à une
  manche et « Trial 4+ » à une autre donnent deux catégories différentes au classement. Fixez la
  liste par écrit avant la première manche. Un club qui a ouvert le fichier de manche d'un autre
  club (voir plus bas) peut aussi utiliser **Copier d'une épreuve précédente…** dans les Réglages
  de l'épreuve pour partir de ses catégories.
  Si une manche arrive quand même avec un nom de catégorie bizarre, le responsable la compte
  comme la bonne catégorie sur l'écran du championnat (voir [Catégories](series.md#classes)). Ne
  renommez pas la catégorie dans la manche du club : le changement serait perdu quand le club
  enverrait une manche corrigée.
- **Les numéros de licence des pilotes dans chaque liste des engagés.** Les pilotes sont
  rapprochés par numéro de licence : un pilote engagé comme « Sam » à une manche et « Samuel » à
  une autre reste une seule ligne, tant que les deux engagements portent le numéro de licence
  (les exports Ridernet et Entryplace le contiennent). Les pilotes sans licence sont rapprochés
  par le nom : « Sam » et « Samuel » auraient alors deux lignes. Les numéros de course peuvent
  changer d'une manche à l'autre : ils ne comptent pas pour le classement. Les numéros de licence
  servent seulement au rapprochement : ils n'apparaissent jamais dans le classement, le PDF ni le
  CSV. Tout ce que le responsable doit vérifier est signalé sur l'écran du championnat (voir
  [Vérifier ces pilotes](series.md#check-these-riders)).
- **Un responsable du championnat** : la personne (et l'ordinateur) qui tient le championnat et
  publie le classement. Le barème, la règle des meilleures manches et la règle des ex aequo sont
  réglés une fois, sur l'ordinateur du responsable (voir [Points du championnat](series.md#rules)).

## Après chaque manche <a id="after-each-round"></a>

Au club qui a organisé la manche :

1. Vérifiez les résultats et choisissez **Marquer les résultats définitifs** (voir
   [Marquer les résultats définitifs](results.md#mark-results-final)). Seules les manches
   définitives comptent.
2. Dans les **Réglages de l'épreuve**, sous **Partager ou déplacer cette épreuve**, choisissez
   **Enregistrer en un seul fichier…**. L'épreuve entière est enregistrée dans un fichier
   `.tscore`, vérifié à l'enregistrement. Nommez-le de façon que le responsable distingue les
   manches, par exemple `Championnat hiver M2 - MC Exemple.tscore`.
3. Envoyez le fichier au responsable du championnat, par clé USB, par e-mail ou sur un lecteur
   partagé. Il contient les noms, clubs et scores des pilotes, ainsi que les photos des cartons :
   ne le partagez qu'avec les clubs qui organisent le championnat.

Le club continue de pointer et de corriger sur son propre ordinateur : le fichier est une copie.

## Sur l'ordinateur du responsable du championnat <a id="on-the-series-keepers-laptop"></a>

1. Sur l'Accueil, choisissez **Ouvrir un fichier d'épreuve…** et choisissez le fichier `.tscore`
   de la manche. tScore vérifie que le fichier est complet et l'ouvre comme une épreuve sur cet
   ordinateur. N'y pointez et n'y modifiez rien : c'est la manche du club, là seulement pour le
   classement.
2. Allez dans **Points du championnat**, ouvrez le championnat et ajoutez la manche depuis
   **Ajouter une manche parmi vos épreuves**.
3. Enregistrez le classement en PDF ou en CSV pour le publier (voir
   [Enregistrer le classement pour le partager](series.md#save-the-tally-to-share)).

Les manches du responsable lui-même s'ajoutent de la même façon, directement depuis **Ajouter
une manche parmi vos épreuves**.

## Quand une manche est corrigée <a id="when-a-round-is-corrected"></a>

Si un club rouvre une manche pour corriger quelque chose et la marque de nouveau définitive :

1. Le club enregistre et envoie un nouveau fichier `.tscore`, comme ci-dessus.
2. Le responsable l'ouvre. tScore l'ouvre comme une nouvelle épreuve à côté de l'ancienne copie
   (avec « (2) » après le nom de son dossier) : rien n'est écrasé.
3. Dans le championnat, le responsable retire l'ancienne copie de la manche et ajoute la
   nouvelle, puis enregistre de nouveau le classement. Les catégories comptées comme une autre (voir
   [Catégories](series.md#classes)) le restent : c'est gardé dans le championnat, pas dans la
   manche.
4. L'ancienne copie peut ensuite être supprimée depuis **Gérer les épreuves**.

## Bon à savoir <a id="good-to-know"></a>

- **Chaque ordinateur a besoin de la même version de tScore**, ou au moins d'une version aussi
  récente que celle de l'ordinateur qui a enregistré le fichier. Un tScore plus ancien ne peut
  pas ouvrir une épreuve enregistrée par un plus récent, et demande de le mettre à jour.
- **Chaque club peut aussi tenir le classement.** Le responsable envoie le fichier de chaque
  manche à tous les clubs ; chaque club ajoute les manches à sa propre copie du championnat. Ce
  sont les mêmes étapes sur chaque ordinateur.
- **Envoyer seulement les résultats ne suffit pas.** Le classement lit les résultats définitifs
  de la manche dans l'épreuve elle-même : un PDF ou un CSV de résultats ne peut pas être ajouté
  comme manche.
