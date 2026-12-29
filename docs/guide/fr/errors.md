<!-- Generated from packages/core/src/errors.ts and errors.json beside it by `npm run gen:errors`. Do not edit: translate errors.json. -->

# Codes d'erreur <a id="error-codes"></a>

Quand tScore signale un problème, le message se termine par un code comme **TS-DB-003**. Cherchez le code ci-dessous pour savoir ce qu'il veut dire et que faire. Dans tScore, choisissez **Que faire** sur le message pour arriver directement ici.

Si un problème revient, voir [Dépannage](troubleshooting.md).

## Général <a id="general"></a>

### TS-APP-001

**Quelque chose s'est mal passé.** tScore a rencontré un problème pour lequel il n'a pas de message clair. Tout ce qui était enregistré avant reste enregistré.

**Que faire:** Réessayez. Si cela se reproduit, fermez tScore et rouvrez-le. Si cela continue, prévenez les responsables du projet sur <https://github.com/offdarecord/tScore/issues> (en anglais) : dites ce que vous faisiez, donnez le code, et joignez le fichier journal : À propos → Ouvrir le dossier à côté de Journal ouvre son dossier (il contient des numéros de pilote, jamais de noms).

### TS-APP-002

**Il manque quelque chose dans le formulaire.** Un champ est resté vide ou un choix n'a pas été fait : rien n'a été enregistré.

**Que faire:** Le message indique quel champ. Remplissez-le et réessayez.

### TS-APP-003

**Aucune épreuve n'est ouverte.** L'écran avait besoin d'une épreuve ouverte, mais aucune ne l'est, ou le fichier d'épreuve n'en contient pas.

**Que faire:** Choisissez **Toutes les épreuves** et rouvrez l'épreuve. Si le fichier d'épreuve lui-même ne contient aucune épreuve, il est endommagé : restaurez-le depuis une sauvegarde (voir [Sauvegardes et restauration](backups.md)).

### TS-APP-004

**Cette épreuve n'est pas dans la liste des épreuves récentes.** L'épreuve a été retirée de la liste de l'écran d'accueil, ou déplacée.

**Que faire:** Choisissez **Ouvrir un fichier d'épreuve…** et trouvez le fichier de l'épreuve (`event.sqlite`) dans son dossier.

### TS-APP-005

**Impossible d'ouvrir le fichier.** Windows n'a pas pu ouvrir le fichier enregistré (par exemple un PDF de résultats) dans son programme habituel.

**Que faire:** Le fichier est enregistré. Ouvrez-le depuis son dossier, ou installez un programme pour ce type de fichier (un lecteur PDF pour les PDF).

### TS-APP-006

**Impossible d'enregistrer le fichier.** Windows n'a pas laissé tScore écrire le fichier à cet endroit (le dossier est peut-être en lecture seule, plein ou disparu).

**Que faire:** Choisissez un autre dossier, comme Documents, et enregistrez de nouveau.

### TS-APP-007

**Ce n'est pas un corrigé du trial d'essai.** Vérifier un trial d'essai demande le fichier `answer-key.json` du kit du trial d'essai, et le fichier choisi n'en est pas un.

**Que faire:** Choisissez `answer-key.json` dans le kit du trial d'essai décompressé (téléchargez-le depuis la dernière version publiée).

## Fichiers d'épreuve <a id="event-files"></a>

### TS-DB-001

**Aucune épreuve tScore dans ce dossier.** Le dossier ou le fichier choisi n'est pas une épreuve tScore.

**Que faire:** Chaque épreuve a son propre dossier, avec un fichier `event.sqlite` dedans. Choisissez ce fichier. Les épreuves sont rangées dans `Documents\tScore`, sauf si elles ont été enregistrées ailleurs.

### TS-DB-002

**Enregistrée par un tScore plus récent.** L'épreuve a été enregistrée par une version plus récente de tScore. L'ouvrir avec cette version pourrait perdre des données : tScore refuse donc.

**Que faire:** Mettez tScore à jour sur cet ordinateur (voir [Prise en main](getting-started.md)), puis ouvrez l'épreuve.

### TS-DB-003

**Le fichier d'épreuve est endommagé.** Le fichier d'épreuve n'a pas passé sa vérification à l'ouverture : tScore s'est arrêté avant de l'utiliser.

**Que faire:** Restaurez l'épreuve depuis sa sauvegarde la plus récente (voir [Sauvegardes et restauration](backups.md)).

### TS-DB-004

**Le dossier d'une nouvelle épreuve doit être vide.** Une nouvelle épreuve a besoin de son propre dossier, et celui choisi contient déjà des fichiers.

**Que faire:** Choisissez un nouveau dossier vide, ou laissez tScore en créer un dans son dossier des épreuves (indiqué en bas de l'écran d'accueil).

### TS-DB-005

**Cette copie de l'épreuve ne peut pas être ouverte.** Le fichier enregistré pour passer une épreuve sur un autre ordinateur n'est pas complet ou a été endommagé (par exemple la clé USB a été retirée pendant l'enregistrement), ou ce n'est pas un fichier d'épreuve tScore.

**Que faire:** Sur le premier ordinateur, choisissez de nouveau **Enregistrer en un seul fichier…** sous **Partager ou déplacer cette épreuve**, attendez « Enregistré et vérifié », puis ouvrez la nouvelle copie (voir [Partager ou déplacer cette épreuve](backups.md#share-or-move-this-event)).

### TS-DB-006

**Saisissez le code de l'épreuve pour la supprimer.** Supprimer une épreuve demande de saisir son code, pour que personne ne supprime la mauvaise par accident. Ce qui a été saisi ne correspond pas.

**Que faire:** Saisissez le code indiqué dans le message (par exemple `ECT`), puis choisissez de nouveau **Supprimer**.

### TS-DB-007

**Cette épreuve ne peut pas être rangée tant qu'elle est ouverte.** On ne peut pas retirer les scans de cartons, ni supprimer une épreuve, tant que c'est l'épreuve ouverte.

**Que faire:** Fermez l'épreuve (**← Toutes les épreuves**), puis utilisez **Gérer les épreuves** sur l'écran d'accueil.

### TS-DB-008

**Ce dossier ne fait pas partie des épreuves de cet ordinateur.** Gérer les épreuves ne range que les dossiers d'épreuve qu'il liste : ceux du dossier des épreuves de tScore ou de la liste des épreuves récentes. Le dossier a peut-être été déplacé ou supprimé depuis l'affichage de la liste.

**Que faire:** Fermez **Gérer les épreuves** et rouvrez-le pour actualiser la liste.

### TS-DB-009

**Impossible de déplacer les épreuves quand l'une d'elles est ouverte.** Sortir les épreuves d'un dossier synchronisé (comme OneDrive) copie et vérifie chaque fichier d'épreuve : aucune épreuve ne doit être ouverte pendant ce temps.

**Que faire:** Fermez l'épreuve (**← Toutes les épreuves**), puis choisissez **Déplacer les épreuves** dans **Gérer les épreuves**.

### TS-DB-010

**Les épreuves n'ont pas été déplacées.** Une épreuve n'a pas pu être copiée hors du dossier synchronisé, ou sa copie n'a pas passé sa vérification (le message dit laquelle). Toutes les copies faites ont été retirées : toutes les épreuves sont toujours à leur place et rien n'est perdu.

**Que faire:** Continuez à pointer comme avant : les épreuves s'ouvrent toujours depuis leur emplacement. Réessayez **Déplacer les épreuves** dans **Gérer les épreuves** plus tard (si le dossier synchronisé ne garde les fichiers qu'en ligne, laissez-les d'abord se télécharger). Si cela échoue encore, envoyez le journal aux responsables du projet (voir [Sauvegardes et restauration](backups.md)).

### TS-DB-011

**Ce fichier est trop gros pour être une épreuve tScore.** Une épreuve enregistrée en un seul fichier (`.tscore`) peut contenir jusqu'à 2 Go, assez pour 250 pilotes sur 3 jours de 5 tours avec une photo de chaque carton. Celui-ci en contient plus, ou l'un des fichiers qu'il renferme est bien plus gros que n'importe quelle photo de carton : tScore l'a donc refusé avant de l'ouvrir. Rien n'a été modifié sur cet ordinateur.

**Que faire:** Vérifiez que c'est le bon fichier. Si oui, demandez une nouvelle copie, enregistrée avec **Enregistrer en un seul fichier…** sur l'ordinateur d'origine (voir [Partager ou déplacer cette épreuve](backups.md#share-or-move-this-event)).

### TS-DB-012

**Cette épreuve est trop grosse pour être enregistrée en un seul fichier.** Un seul fichier peut contenir jusqu'à 2 Go et 10 000 fichiers, sans photo ni autre fichier de plus de 25 Mo, pour que n'importe quel ordinateur puisse l'ouvrir. Cette épreuve en a plus. L'épreuve elle-même va bien : continuez à saisir les scores, ses sauvegardes fonctionnent toujours.

**Que faire:** Si le message nomme un fichier, quelqu'un a sans doute mis dans le dossier de l'épreuve quelque chose qui ne vient pas de tScore : sortez-le du dossier et réessayez. Sinon, ce sont les photos des cartons qui prennent la place : fermez l'épreuve, choisissez pour elle **Supprimer les scans de cartons…** dans **Gérer les épreuves** (une petite copie de chaque carton est conservée), puis enregistrez-la de là en un seul fichier.

## Réglages de l'épreuve <a id="event-setup"></a>

### TS-SET-001

**Les réglages de l'épreuve ne sont pas valides.** Quelque chose dans les Réglages de l'épreuve manque ou en contredit autre chose : rien n'a été enregistré.

**Que faire:** Chaque problème est signalé sur l'écran des Réglages de l'épreuve. Corrigez-les, puis enregistrez de nouveau.

### TS-SET-002

**Cette catégorie a des pilotes.** Une catégorie ne peut être ni retirée ni renommée tant que des pilotes y sont engagés.

**Que faire:** Dans **Pilotes**, déplacez d'abord ses pilotes vers une autre catégorie, puis modifiez la catégorie.

### TS-SET-003

**Des cartons utilisent déjà cette zone.** On ne peut pas retirer une zone à une catégorie tant qu'un carton déjà rendu a des scores pour elle. (On peut réduire les tours après le retour des cartons : voir Arrêter une épreuve plus tôt, dans Le jour J.)

**Que faire:** Vérifiez que les réglages sont justes. Si le carton est faux, corrigez-le d'abord dans la **Saisie manuelle**, puis modifiez les réglages.

### TS-SET-004

**Un jour n'a pas de date.** Chaque jour de l'épreuve doit avoir une date avant que les résultats puissent être calculés.

**Que faire:** Réglez la date de chaque jour dans les **Réglages de l'épreuve**.

### TS-SET-005

**Cette image ne peut pas servir de logo.** Les logos doivent être des images PNG ou JPEG.

**Que faire:** Enregistrez le logo en PNG ou JPEG (la plupart des logiciels d'image le font), puis choisissez-le de nouveau.

### TS-SET-006

**Ce logo est trop lourd.** Les logos peuvent peser jusqu'à 1 Mo chacun, pour que les sauvegardes et le PDF des résultats restent légers.

**Que faire:** Enregistrez une copie plus petite (environ 1000 pixels de large suffisent pour l'impression), puis choisissez-la de nouveau.

### TS-SET-007

**Trop de logos de partenaires.** Les résultats ont de la place pour 8 logos de partenaires au plus.

**Que faire:** Retirez-en un avant d'en ajouter un autre.

### TS-SET-008

**Indiquez pourquoi les tours changent.** Des cartons sont déjà rendus pour des tours que ce changement supprime : tScore doit savoir si l'épreuve a été arrêtée plus tôt ou si les réglages étaient faux.

**Que faire:** Enregistrez de nouveau les **Réglages de l'épreuve** et répondez à la question sur les tours.

### TS-SET-009

**Le type de trial ne peut plus changer.** Des cartons sont déjà rendus. Les mêmes trous d'un carton donnent des scores différents dans un trial classique et dans un trial à portes : changer le type changerait tous les résultats.

**Que faire:** Remettez **Type de trial** comme avant, puis enregistrez. Si le type est vraiment faux, créez une nouvelle épreuve avec le bon et saisissez de nouveau les cartons.

## Pilotes <a id="riders"></a>

### TS-RID-001

**Ce numéro de pilote est déjà pris.** Chaque numéro appartient à un seul pilote pour toute l'épreuve, et celui-ci est déjà utilisé.

**Que faire:** Utilisez un autre numéro. **Engagement tardif…** indique le prochain libre.

### TS-RID-002

**Aucun pilote avec ce numéro.** Aucun pilote n'est engagé avec le numéro indiqué.

**Que faire:** Vérifiez le numéro sur le carton ou la liste. S'il s'agit d'un nouveau pilote, ajoutez-le dans **Pilotes** avec **Engagement tardif…**.

### TS-RID-003

**Une information du pilote manque ou est trop longue.** Un pilote doit avoir un prénom ou un nom, et les noms, clubs et motos ont une longueur maximale.

**Que faire:** Le message indique quelle information. Raccourcissez-la ou remplissez-la, puis enregistrez de nouveau.

### TS-RID-004

**Aucune catégorie de ce nom.** La catégorie indiquée ne fait pas partie des catégories de l'épreuve.

**Que faire:** Choisissez une catégorie dans la liste, ou ajoutez d'abord la catégorie dans les **Réglages de l'épreuve**.

### TS-RID-005

**Un pilote doit être dans une ou deux catégories.** Chaque pilote roule dans une catégorie, et peut aussi s'engager dans une deuxième catégorie avec le même numéro.

**Que faire:** Choisissez une catégorie, ou deux au plus.

### TS-RID-006

**Choisissez les jours d'abandon.** Sur une épreuve de plusieurs jours, un pilote marqué Abandon doit avoir au moins un des jours de l'épreuve où il a abandonné.

**Que faire:** Dans **Pilotes**, choisissez **Modifier**, cochez chaque jour d'abandon sous **État en course**, puis enregistrez.

## Import des engagés <a id="importing-entries"></a>

### TS-IMP-001

**Ce n'est pas une feuille de calcul.** Une liste des engagés doit être un classeur Excel (.xlsx ou .xls) ou un fichier CSV.

**Que faire:** Téléchargez de nouveau la liste des engagés depuis le système d'engagement, en Excel ou en CSV, et choisissez ce fichier.

### TS-IMP-002

**Ce fichier est introuvable.** Le fichier a été déplacé, renommé ou supprimé après avoir été choisi, ou il est sur une clé USB qui a été retirée.

**Que faire:** Choisissez de nouveau le fichier là où il se trouve maintenant.

### TS-IMP-003

**Ce fichier est trop gros pour être une liste des engagés.** Le fichier est bien plus gros que n'importe quelle liste des engagés : ce n'est probablement pas le bon fichier.

**Que faire:** Vérifiez que vous avez choisi l'export de la liste des engagés, et pas un autre fichier.

### TS-IMP-004

**Ce fichier n'a pas pu être lu.** tScore n'a pas pu lire le fichier comme une feuille de calcul. Souvent, il est encore ouvert dans Excel.

**Que faire:** Si le fichier est ouvert dans Excel, enregistrez-le, fermez Excel et réessayez. Sinon, téléchargez-le de nouveau.

### TS-IMP-005

**tScore ne reconnaît pas ce fichier.** La feuille de calcul n'est ni un export Entryplace ou Ridernet, ni une liste au format de liste de pilotes tScore.

**Que faire:** Téléchargez de nouveau l'export des pilotes depuis le système d'engagement, sans le modifier. Pour toute autre liste, copiez-la au format de liste de pilotes tScore (voir [Liste de pilotes tScore](before-the-event.md#tscore-rider-list)).

### TS-IMP-006

**C'est un autre export.** tScore a reconnu le fichier, mais c'est un autre rapport du système d'engagement, pas l'export des pilotes.

**Que faire:** Le message nomme le fichier à choisir à la place. Téléchargez celui-là et importez-le.

### TS-IMP-007

**Il manque une colonne.** Il manque à la liste des engagés une colonne dont tScore a besoin : prénom, nom ou catégorie.

**Que faire:** Téléchargez de nouveau l'export sans retirer de colonnes. Ne le modifiez pas dans Excel avant l'import.

### TS-IMP-008

**Des choix restent à faire.** Quelqu'un dans la liste est engagé dans plus d'une catégorie, et la catégorie dans laquelle il roule n'a pas encore été choisie.

**Que faire:** Traitez les points signalés sur l'écran d'import, puis choisissez de nouveau **Importer**.

### TS-IMP-009

**Choisissez de nouveau la liste des engagés.** tScore n'a plus la liste en cours d'import, par exemple après un changement d'épreuve.

**Que faire:** Dans **Pilotes**, choisissez **Importer la liste des engagés…** et choisissez de nouveau le fichier.

### TS-IMP-010

**Ce n'est pas un fichier de résultats.** **Importer un fichier de résultats…** lit les résultats enregistrés au format Trial Result Protocol (un fichier JSON dont le protocole est `trials-result/0.1`). Ce fichier n'en est pas un, ou n'a pas pu être lu.

**Que faire:** Choisissez de nouveau le fichier de résultats. Les feuilles de résultats enregistrées en PDF ou en tableur doivent d'abord être converties au protocole.

### TS-IMP-011

**Ce fichier de résultats ne peut pas être importé.** Le fichier de résultats contient quelque chose que tScore ne peut pas garder comme épreuve, comme des totaux sans le score de chaque zone, des épreuves chronométrées, des équipes, ou une zone manquée pour un pilote arrivé. Le message liste chaque problème.

**Que faire:** Rien n'a été enregistré. Si le fichier peut être corrigé, corrigez-le et importez-le de nouveau. Voir [Importer un fichier de résultats](results.md#import-a-results-file).

### TS-IMP-012

**Cette copie de tScore ne peut pas se connecter à Entry Place.** L'import depuis Entry Place nécessite une copie de tScore téléchargée depuis sa page des versions. Les copies compilées depuis le code source, et celles faites par d'autres personnes, ne l'ont pas.

**Que faire:** Installez tScore depuis sa [page des versions](https://github.com/offdarecord/tScore/releases), ou téléchargez l'export des pilotes depuis Entry Place et choisissez **Importer la liste des engagés…**.

### TS-IMP-013

**La connexion à Entry Place n'a pas abouti.** Le navigateur n'est pas revenu à tScore avec une connexion : il a été fermé, la connexion a été refusée, ou elle a pris plus de 5 minutes.

**Que faire:** Choisissez de nouveau **Se connecter à Entry Place** et terminez la connexion dans le navigateur. Si un autre programme utilise la même connexion, fermez-le et réessayez.

### TS-IMP-014

**Reconnectez-vous à Entry Place.** Entry Place n'accepte plus la connexion de cet ordinateur, par exemple après une longue période sans utilisation ou une déconnexion ailleurs.

**Que faire:** Choisissez **Se connecter à Entry Place** et reconnectez-vous. Rien n'a changé dans l'épreuve.

### TS-IMP-015

**Impossible de joindre Entry Place.** tScore n'a pas pu se connecter à Entry Place. Cet ordinateur n'a peut-être pas internet.

**Que faire:** Connectez-vous à internet et réessayez. Sans internet, téléchargez l'export des pilotes depuis Entry Place sur un autre appareil et choisissez **Importer la liste des engagés…**.

### TS-IMP-016

**Entry Place ne répond pas.** Entry Place est occupé ou indisponible pour le moment.

**Que faire:** Réessayez dans quelques minutes, ou téléchargez l'export des pilotes et choisissez **Importer la liste des engagés…**.

### TS-IMP-017

**Cette connexion ne voit pas cette épreuve.** La personne connectée à Entry Place ne gère pas les épreuves de ce club, ou Entry Place n'a plus l'épreuve.

**Que faire:** Déconnectez-vous, puis connectez-vous en tant que personne qui gère les épreuves du club dans Entry Place. Ou demandez-lui l'export des pilotes.

### TS-IMP-018

**Entry Place a envoyé quelque chose que tScore ne comprend pas.** La réponse d'Entry Place n'avait pas la forme attendue par tScore, donc rien n'a été importé.

**Que faire:** Utilisez pour l'instant l'export des pilotes et **Importer la liste des engagés…**, et signalez-le aux mainteneurs sur <https://github.com/offdarecord/tScore/issues> avec le code.

## Cartons et scores <a id="cards-and-scores"></a>

### TS-CARD-001

**Ce carton est déjà rendu.** Un carton pour ce pilote, ce jour et ce tour a déjà été saisi.

**Que faire:** Vérifiez le numéro du pilote et le tour sur le carton. Pour changer les scores, ouvrez plutôt le carton et modifiez-le.

### TS-CARD-002

**Pas encore de carton.** Aucun carton n'est rendu pour ce pilote, ce jour et ce tour : il n'y a rien à modifier.

**Que faire:** Saisissez d'abord le carton.

### TS-CARD-003

**Le nombre de scores ne correspond pas.** Le carton n'a pas autant de scores que de zones dans la catégorie du pilote.

**Que faire:** Vérifiez que chaque zone a un score. Si les zones de la catégorie sont fausses, corrigez-les dans les **Réglages de l'épreuve**.

### TS-CARD-004

**Ce n'est pas un score.** Une zone a une valeur que le pointage de l'épreuve n'autorise pas.

**Que faire:** Le message liste les scores autorisés. Corrigez cette zone.

### TS-CARD-005

**La catégorie du pilote ne roule pas ce jour-là.** Le jour indiqué ne fait pas partie des jours de la catégorie du pilote.

**Que faire:** Vérifiez le jour sur le carton, et les jours de la catégorie dans les **Réglages de l'épreuve**.

### TS-CARD-006

**Ce tour n'existe pas.** Le tour indiqué dépasse le nombre de tours de la catégorie du pilote ce jour-là.

**Que faire:** Vérifiez le tour sur le carton, et les tours de la catégorie dans les **Réglages de l'épreuve**.

### TS-CARD-007

**Cette zone n'est pas sur ce carton.** La zone indiquée dépasse le nombre de zones de la catégorie du pilote.

**Que faire:** Vérifiez le numéro de la zone.

### TS-CARD-008

**Ce n'est pas une heure.** Une heure n'a pas pu être comprise.

**Que faire:** Saisissez l'heure en heures et minutes, par exemple 09:30.

### TS-CARD-009

**Ce n'est pas un profil de carton que tScore peut utiliser.** Le fichier choisi n'est pas un fichier `.tscore-card`, ou il est endommagé ou incomplet, ou il a été modifié après son enregistrement. Le message dit ce qui ne va pas. Rien n'a été importé.

**Que faire:** Demandez à la personne qui l'a envoyé de partager de nouveau le type de carton depuis tScore (**Types de carton**, puis **Partager…** dans son menu) et d'envoyer le nouveau fichier. Ouvrez-le directement depuis l'e-mail ou la clé USB, sans le modifier.

### TS-CARD-010

**Ce type de carton est intégré à tScore.** Le fichier concerne un type de carton déjà fourni avec tScore. Un type de carton intégré n'est jamais remplacé par un fichier : rien n'a été importé.

**Que faire:** Rien à faire : choisissez le type de carton intégré. Si ses lectures semblent fausses, prévenez les responsables du projet.

### TS-CARD-011

**Le type de carton n'est pas terminé.** Il manque quelque chose dont le type de carton a besoin : il n'a pas été enregistré. Le message dit ce qui manque.

**Que faire:** Revenez à l'étape que nomme le message, complétez-la, puis enregistrez de nouveau.

### TS-CARD-012

**L'image du carton vierge n'a pas pu être gardée.** tScore n'a pas pu transformer l'image du carton vierge en fichier à garder avec le type de carton : le type de carton n'a pas été enregistré.

**Que faire:** Choisissez de nouveau d'enregistrer. Si cela se reproduit, reprenez la photo du carton vierge, ou fermez tScore, rouvrez-le et recommencez le type de carton.

### TS-CARD-013

**Ce tour a été annulé.** L'épreuve a été réduite dans les **Réglages de l'épreuve** : ce tour ne compte plus pour la catégorie du pilote. Le carton n'a pas été enregistré.

**Que faire:** Gardez le carton papier pour le directeur de course. Si le tour doit compter, remettez les tours dans les **Réglages de l'épreuve**.

### TS-CARD-014

**Ce carton n'attend pas dans À vérifier.** Seul un carton avec une zone encore à trancher peut être écarté et scanné de nouveau. Celui-ci a tous ses scores : il est réglé.

**Que faire:** Pour modifier un carton réglé, ouvrez-le dans la **Saisie manuelle** et modifiez-le.

### TS-CARD-015

**Ce carton a changé depuis son scan.** **Annuler** au poste de scan ne reprend un carton que tel que le poste l'a enregistré. Ce carton a été modifié depuis, dans la **Saisie manuelle**, dans **À vérifier** ou par une correction : il n'a pas été annulé.

**Que faire:** Ouvrez le carton dans la **Saisie manuelle** et modifiez-le là.

### TS-CARD-017

**Ce carton a changé depuis son enregistrement dans À vérifier.** **Annuler** dans **À vérifier** ne reprend un carton que tel que l'écran l'a laissé. Ce carton a été modifié depuis, dans la **Saisie manuelle**, par une correction ou en le scannant à nouveau : il n'a pas été annulé.

**Que faire:** Ouvrez le carton dans la **Saisie manuelle** et modifiez-le là.

### TS-CARD-019

**Dites pourquoi le carton est retiré.** Retirer un carton dans **Saisie manuelle** demande une raison (mauvais pilote, mauvais tour ou jour, saisi deux fois, ou autre chose), pour que l'historique montre pourquoi il est parti. Avec « Autre chose », dites quoi.

**Que faire:** Choisissez une raison, puis choisissez de nouveau **Retirer le carton**.

### TS-CARD-020

**Ce carton ne peut pas être remis.** **Remettre** ne rend un carton retiré que tant que son tour est encore vide. Un carton pour ce tour a été scanné ou saisi depuis, donc le carton retiré reste dehors.

**Que faire:** Comparez les deux dans **Saisie manuelle** et modifiez le carton enregistré si besoin.

### TS-CARD-021

**Ce carton a changé depuis sa saisie.** **Annuler** juste après un enregistrement dans la **Saisie manuelle** ne reprend un carton que tel qu'il a été saisi. Ce carton a été modifié depuis : il n'a pas été annulé.

**Que faire:** Trouvez le carton sous **Cartons précédents** dans la **Saisie manuelle**, puis modifiez-le ou choisissez **Retirer ce carton…**.

### TS-CARD-016

**L'enregistrement automatique n'a pas pu être modifié.** L'enregistrement automatique au poste de scan est activé ou désactivé, avec un délai de 0 à 10 secondes entières. Le réglage demandé sortait de ces limites : il est resté tel quel.

**Que faire:** Choisissez un délai de 0 à 10 secondes sous **Enregistrement automatique**, au Poste de scan.

### TS-CARD-018

**tScore ne lit que les cartons poinçonnés.** Ce type de carton se marque au stylo (un trou fait au stylo ou une marque d'encre). Le poste de scan ne peut pas lire les marques de stylo de façon fiable ; tScore n'ajoute donc plus ces types de carton. Rien n'a été importé.

**Que faire:** Saisissez ces cartons en **Saisie manuelle**. Si les commissaires du club peuvent perforer leurs cartons, configurez de nouveau le type de carton à partir d'un carton vierge.

## Résultats et pénalités <a id="results-and-penalties"></a>

### TS-RES-001

**Les résultats sont définitifs.** Les résultats ont été marqués définitifs : rien de ce qui les modifierait ne peut être enregistré.

**Que faire:** Pour corriger quelque chose, rouvrez les résultats dans **Résultats** en donnant une raison, faites la modification, puis marquez-les de nouveau définitifs (voir [Résultats](results.md#reopen-to-correct-something)).

### TS-RES-002

**Les résultats ne sont pas définitifs.** Cela demande des résultats définitifs, et ils sont encore provisoires.

**Que faire:** Marquez d'abord les résultats définitifs dans **Résultats**.

### TS-RES-003

**Pas encore de résultats.** Il n'y a pas de résultats à marquer définitifs, car aucun carton n'est rendu.

**Que faire:** Saisissez d'abord les cartons.

### TS-RES-004

**Indiquez pourquoi.** Rouvrir des résultats définitifs demande une raison, pour que l'historique montre pourquoi ils ont changé.

**Que faire:** Saisissez la raison, puis choisissez de nouveau **Rouvrir les résultats**.

### TS-RES-005

**Les résultats ont changé.** Quelque chose a modifié les résultats pendant l'opération, par exemple sur un autre écran.

**Que faire:** Regardez de nouveau les résultats, puis réessayez.

### TS-RES-006

**Cette révision n'existe pas.** Cette version des résultats définitifs n'existe pas.

**Que faire:** Choisissez une révision dans la liste de **Résultats**.

### TS-RES-007

**Cette pénalité n'est pas en vigueur.** La pénalité avait déjà été retirée.

**Que faire:** Rien à faire. La liste des pénalités montre celles qui sont en vigueur.

### TS-RES-008

**Indiquez la raison de la pénalité.** Une pénalité avec la raison « Autre » demande une remarque, pour que les résultats disent à quoi elle correspond.

**Que faire:** Saisissez une courte remarque, puis ajoutez de nouveau la pénalité.

### TS-RES-009

**Cette remarque est trop longue.** Une remarque dans les résultats peut contenir jusqu'à 500 caractères.

**Que faire:** Raccourcissez la remarque, puis enregistrez-la de nouveau.

### TS-RES-010

**Aucune fiche pilote à imprimer.** Avec ces choix, il n'y a aucun pilote pour qui imprimer une fiche : aucun pilote de la catégorie n'a encore rendu de carton, ou le pilote n'est dans aucune catégorie classée.

**Que faire:** Vérifiez la catégorie ou le numéro, et que ses cartons sont reçus (voir [Résultats](results.md#rider-score-sheets)).

### TS-RES-011

**Un barrage est nécessaire.** Des pilotes sur une place du podium (1re à 3e) restent à égalité après tous les départages : même total et même nombre de 0, 1, 2, 3 et 5. Les résultats attendent que la place soit décidée.

**Que faire:** Organisez le barrage, puis choisissez **Noter le barrage** dans l'encadré rouge de **Résultats**. Si le club décide de ne pas en organiser, choisissez **Laisser la place partagée** et indiquez pourquoi (voir [Résultats](results.md#ride-offs)).

### TS-RES-012

**Indiquez comment le barrage a été décidé.** Le résultat d'un barrage, ou une place laissée partagée, demande une raison, pour que l'historique montre comment la place a été décidée.

**Que faire:** Saisissez comment le barrage a été décidé (ou pourquoi la place est partagée), puis enregistrez de nouveau.

### TS-RES-013

**Ces pilotes ne sont plus à égalité.** Le barrage concernait des pilotes qui ne sont plus à égalité sur une place du podium, par exemple parce qu'un score a été corrigé pendant que la fenêtre était ouverte.

**Que faire:** Regardez de nouveau les résultats. L'encadré rouge de **Résultats** liste les barrages encore nécessaires.

### TS-RES-014

**Impossible d’enregistrer les résultats dans ce dossier.** tScore n’a pas pu créer le dossier des résultats ni y écrire un fichier : le dossier est peut-être en lecture seule, sur une clé USB retirée, ou un fichier y est ouvert dans un autre programme (comme un lecteur PDF).

**Que faire:** Fermez tout fichier de résultats ouvert, puis enregistrez à nouveau. Si cela échoue encore, choisissez **Changer…** et enregistrez dans un autre dossier, comme Documents.

### TS-RES-015

**Le disque s’est rempli pendant l’enregistrement des résultats.** L’ordinateur ou la clé USB a manqué d’espace en cours de route. Les fichiers écrits avant sont conservés ; le reste n’est pas enregistré.

**Que faire:** Libérez de l’espace (videz la Corbeille, ou supprimez d’anciennes photos de cartons dans **Gérer les épreuves**), ou choisissez **Changer…** et enregistrez sur un disque avec plus de place, puis enregistrez à nouveau.

### TS-RES-016

**Impossible de dessiner les images des classes.** La carte graphique de l'ordinateur n'a pas pu dessiner les images des classes (PNG) à partager dans les messageries. Les fichiers enregistrés avant les images sont gardés ; ceux d'après n'ont pas été enregistrés.

**Que faire:** Choisissez **Choisir quoi enregistrer**, décochez **Images**, puis enregistrez à nouveau : tout le reste est enregistré. Mettre à jour le pilote graphique de l'ordinateur peut aussi rétablir les images. Signalez-le aux responsables, avec le fichier journal, pour que ce soit corrigé.

### TS-RES-017

**Ce message est trop long pour le grand écran.** Un message sur le grand écran peut contenir jusqu'à 90 caractères, pour rester lisible de l'autre bout de la salle.

**Que faire:** Raccourcissez le message, puis choisissez de nouveau **Afficher le message**.

### TS-RES-018

**tScore enregistre encore des résultats.** Les résultats s'enregistrent un dossier à la fois, et le dernier **Enregistrer les résultats…** est encore en cours.

**Que faire:** Attendez la fin, ou choisissez **Arrêter**, puis enregistrez à nouveau. Ce qui est déjà écrit est conservé.

## Étiquettes de carton <a id="card-labels"></a>

### TS-LBL-001

**Aucune étiquette à imprimer.** Avec les réglages choisis, il n'y a aucun pilote pour qui imprimer des étiquettes.

**Que faire:** Vérifiez que les pilotes sont saisis et que les catégories ou numéros choisis les incluent.

## Points du championnat <a id="series-points"></a>

### TS-SER-001

**Le championnat a besoin d'un nom.** Un championnat est enregistré sous son nom : il lui en faut un.

**Que faire:** Saisissez un nom, par exemple « Championnat d'hiver 2027 », puis enregistrez de nouveau.

### TS-SER-002

**Ce championnat n'est plus sur cet ordinateur.** Le fichier du championnat a été supprimé ou déplacé pendant que l'écran était ouvert.

**Que faire:** Revenez à **Points du championnat** et choisissez-le de nouveau, ou recréez-le.

### TS-SER-003

**Ces deux catégories ne peuvent pas compter comme une seule.** Une manche a fait courir les deux catégories côte à côte : chacune a ses propres places et son propre vainqueur. Comptées comme une seule catégorie, cette manche aurait deux vainqueurs.

**Que faire:** Laissez les deux catégories séparées dans le championnat. Si le nom de catégorie d'une manche était simplement faux, le club peut le corriger dans cette manche et l'envoyer de nouveau.
