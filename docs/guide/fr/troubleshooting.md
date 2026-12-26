<!-- translated-from: cd85eabb -->

# Dépannage <a id="troubleshooting"></a>

Quand tScore signale un problème, le message se termine par un code comme **TS-DB-003**.
Choisissez **Que faire** sur le message, ou cherchez le code dans
[Codes d'erreur](errors.md).

## Problèmes courants <a id="common-problems"></a>

### Le numéro d'un pilote est introuvable <a id="a-riders-number-isnt-found"></a>

Vérifiez le numéro sur le carton. S'il s'est engagé le jour même, ajoutez-le avec **Engagement
tardif…** dans **Pilotes**. S'il roule dans une deuxième catégorie, il garde son premier numéro.

### Un carton ne s'enregistre pas : "déjà rentré" <a id="a-card-wont-save-that-card-is-already-in"></a>

Le tour de ce pilote est déjà saisi : peut-être le mauvais tour, ou le carton a été saisi deux
fois. Choisissez **Modifier plutôt ce carton** pour le vérifier, ou changez le tour.

### Le nombre de scores ne correspond pas <a id="the-number-of-scores-doesnt-match"></a>

La catégorie fait un autre nombre de zones que les scores saisis. Vérifiez que chaque zone est
saisie, un score chacune. Si les zones ou les tours de la catégorie sont faux, corrigez-les dans
**Réglages de l'épreuve**.

### Les résultats semblent faux <a id="the-results-look-wrong"></a>

- Vérifiez que l'onglet de la catégorie indique **Tous les cartons sont rendus** : les résultats
  provisoires peuvent encore bouger.
- Vérifiez les pénalités dans **Saisie manuelle** pour les pilotes concernés.
- Vérifiez la catégorie et le statut de compétition de chaque pilote dans **Pilotes**.
- Si les résultats sont définitifs, rien ne change tant que vous ne les rouvrez pas (voir
  [Résultats](results.md#reopen-to-correct-something)).

### "En retard" ou les temps de tour semblent faux <a id="overdue-or-lap-times-look-wrong"></a>

Ils dépendent de l'horloge de l'ordinateur et de l'heure de départ du tour 1. Vérifiez la date et
l'heure de l'ordinateur, et l'heure de départ dans **Réglages de l'épreuve**.

### La liste des engagés ne s'importe pas <a id="the-entry-list-wont-import"></a>

Utilisez l'export tel que le système d'engagement le fournit : ne l'ouvrez pas et ne
l'enregistrez pas d'abord dans Excel. Si Excel a le fichier ouvert, fermez Excel. Le message
indique le problème ; voir [Codes d'erreur](errors.md#importing-entries).

### Les étiquettes s'impriment au mauvais endroit <a id="labels-print-in-the-wrong-place"></a>

Imprimez à **100 % (taille réelle)** dans Word, jamais "ajuster à la page". Puis réglez une fois
l'alignement de l'imprimante (voir [Étiquettes de carton](before-the-event.md#card-labels)).

### L'image de la caméra se brouille <a id="the-cameras-picture-is-breaking-up"></a>

Le poste de scan le dit quand les images continuent d'arriver abîmées depuis la caméra : un carton
immobile saute de côté un instant, ou une ligne descend le long de l'image. tScore ignore ces
images, mais les cartons sont lus lentement pendant ce temps. C'est presque toujours la
connexion : vérifiez que le câble de la caméra est bien enfoncé aux deux bouts, branchez-la
directement sur l'ordinateur plutôt que par un hub ou une rallonge, et essayez un autre port USB.
Les images abîmées sont comptées dans le journal de tScore, qui fait partie d'un rapport de
problème.

### Le poste de scan ralentit <a id="the-scan-desk-slows-down"></a>

L'ordinateur est-il sur batterie ? Beaucoup d'ordinateurs portables ralentissent pour économiser
l'énergie, et chaque image de la caméra met alors plus de temps à être lue. Les cartons sont lus
de la même façon, vous pouvez donc continuer. Fermer tScore et le rouvrir n'y change rien. Pour
aller plus vite :

- Branchez l'ordinateur si vous le pouvez.
- Sans courant sur place, réglez Windows sur **Meilleures performances** (Paramètres, Système,
  Alimentation et batterie, Mode d'alimentation). La batterie se vide plus vite.

Si l'ordinateur est branché et toujours lent, fermez les autres programmes, puis fermez tScore et
rouvrez-le entre deux cartons. Tous les cartons enregistrés sont conservés.

### Pas de courant sur place <a id="no-power-at-the-venue"></a>

Scanner use plus la batterie que taper, car la caméra est aussi alimentée par l'ordinateur. Pour
qu'elle dure :

- Arrivez avec l'ordinateur complètement chargé, et essayez d'abord chez vous de scanner longtemps
  pour voir combien de temps tient le vôtre.
- Quittez le **Poste de scan** quand aucun carton n'attend : la caméra s'arrête, et redémarre à
  votre retour.
- Laissez **Se reposer quand rien ne bouge** activé, dans la partie **Caméra** du poste de scan. Quand
  le tapis est vide, ou qu'un carton lu n'est pas encore retiré, tScore ne jette qu'un coup d'œil
  à l'image jusqu'à ce que quelque chose bouge. La lecture des cartons ne change pas. Si les
  cartons sont remarqués trop tard, désactivez-le : tScore lit alors toutes les images, tout le
  temps. Le choix est retenu sur cet ordinateur.
- Apportez une réserve : une batterie externe pour ordinateurs portables, un chargeur de voiture
  pour ordinateurs portables ou un groupe électrogène. Rechargez dans les moments calmes.

### Les cartons sont lus lentement par vent fort <a id="cards-read-slowly-in-the-wind"></a>

En extérieur, le vent peut faire osciller la caméra de documents sur son bras. tScore distingue
l'oscillation de toute l'image d'une main au-dessus du carton, il ne répète donc pas « Attente
que le carton soit immobile… », et il écarte de la lecture les images floues : il lit le carton
dans les moments calmes entre les rafales. Par vent fort, cela peut prendre quelques secondes.
Pour aider, serrez le bras de la caméra, abaissez-la plus près du tapis ou abritez le poste du
vent. Les épisodes de vent sont notés dans le journal de tScore, qui fait partie d'un rapport de
problème.

### La clé USB n'est pas disponible <a id="the-usb-stick-isnt-available"></a>

Rebranchez-la. Le pointage continue quoi qu'il arrive ; la prochaine sauvegarde ira de nouveau
sur la clé.

### L'épreuve ne s'ouvre pas <a id="the-event-wont-open"></a>

Si tScore dit que le fichier de l'épreuve est abîmé ou n'est pas une épreuve, utilisez
**Restaurer une sauvegarde…** (voir [Sauvegardes et restauration](backups.md)).
Vos sauvegardes sont dans le dossier `backups` de l'épreuve et sur la clé USB.

### tScore ne répond plus <a id="tscore-stops-responding"></a>

Fermez-le et rouvrez-le, puis ouvrez l'épreuve depuis **Épreuves récentes**. Tout jusqu'au
dernier changement est enregistré. Si cela ne suffit pas, redémarrez l'ordinateur.

## Obtenir de l'aide <a id="get-help"></a>

tScore est un logiciel libre entretenu par des bénévoles. Pour signaler un problème ou poser une
question :

1. Notez le code d'erreur, et ce que vous faisiez quand c'est arrivé.
2. Choisissez **À propos → Signaler un problème…**, puis **Enregistrer le rapport…**. Cela
   enregistre un fichier avec le journal de tScore (numéros de pilote, jamais de noms) et les
   versions de tScore et de l'ordinateur. Votre nom d'utilisateur de l'ordinateur est retiré des
   noms de dossiers du journal. Cochez **Inclure les photos de cartons** seulement pour
   un problème de lecture de cartons : cela ajoute les photos lues en réglant un type de carton
   d'après une photo, et les cartons de l'épreuve ouverte que le poste de scan n'a pas pu lire :
   ouvrez donc d'abord l'épreuve. Une photo peut montrer le nom d'un pilote. (Pour voir le journal lui-même, **À propos →
   Ouvrir le dossier** à côté de **Journal** ouvre son dossier, ou dans l'Explorateur de fichiers tapez
   `%APPDATA%\tScore\logs` dans la barre d'adresse.)
3. Ouvrez un ticket sur <https://github.com/offdarecord/tScore/issues> avec le code, ce qui
   s'est passé, et le rapport joint (en anglais si possible).

Si le rapport contient des photos de cartons, envoyez-le par e-mail à `tscoreapp@outlook.com` au lieu
de le joindre à un ticket, que tout le monde peut voir. S'il est trop gros pour un e-mail,
mettez-le dans Dropbox, Google Drive ou OneDrive et envoyez un lien.

Ne joignez jamais le fichier de l'épreuve ni la liste des engagés à un ticket public : ils
contiennent les noms des pilotes.
