<!-- translated-from: afc80210 -->

# Cas particuliers des cartons <a id="card-exceptions"></a>

La plupart des cartons sont simples : un trou dans chaque zone, et une étiquette dont le code QR
se lit. Cette page explique ce que fait tScore de tous les autres : une correction, une zone
oubliée, un trou déchiré, une étiquette illisible, un carton scanné deux fois. C'est une bonne
page à montrer au comité du club.

tScore suit une règle : **un score erroné enregistré sans que personne ne le regarde est la pire
erreur possible, et un carton à regarder coûte quelques secondes.** Donc, dès que tScore n'est pas
sûr, une personne décide. Il ne devine jamais.

## Qui enregistre un carton <a id="who-saves-a-card"></a>

Par défaut, une personne enregistre chaque carton : tScore montre ce qu'il a lu, et rien n'est
enregistré tant que quelqu'un n'a pas appuyé sur **Enregistrer cette lecture** (Entrée).

Un carton ne s'enregistre seul que si tout ceci est vrai :

- le poste a activé l'[enregistrement automatique](event-day.md#automatic-saving) pour l'épreuve
  (il est désactivé pour chaque nouvelle épreuve) ;
- chaque zone que fait le pilote est lue nettement, sans rien de poinçonné après la dernière ;
- le carton a autant de lignes que son type de carton ;
- le pilote a été trouvé par le code QR de l'étiquette, ou saisi ;
- l'épreuve n'est pas un [trial à portes](event-day.md#gate-trials), où une personne confirme chaque carton.

C'est pareil pour tous les types de carton : intégrés, appris ou importés. Tout le reste attend une personne, quel que soit le réglage.

## Lire une ligne <a id="reading-a-row"></a>

Chaque ligne du carton est lue séparément. L'image montre des lignes inventées d'un carton
VIC 16 (scores 0, 1, 2, 3 et 5, de part et d'autre de la colonne noire des zones) et ce que
tScore en tire :

![Onze lignes de carton inventées, de A à K, chacune avec une flèche vers un badge : une coche verte avec le score lu, un cadre ambre en pointillé avec un score probable, ou un point d'interrogation rouge pour qu'une personne décide](../images/card-row-exceptions.svg)

- **Coche verte** : lu nettement.
- **Cadre ambre avec un triangle** : probable. Le score probable est affiché en ambre, pour
  qu'une personne le vérifie sur le carton et le confirme avec Entrée. Il ne s'enregistre jamais
  seul. Si une autre zone du carton a un point d'interrogation rouge, le score en ambre reste
  affiché, mais Entrée envoie le carton dans À vérifier, où une personne choisit les deux.
- **Point d'interrogation rouge** : une personne décide. Appuyez sur Entrée pour envoyer le carton
  dans [À vérifier](event-day.md#review-queue) avec sa photo.

|     | Sur le carton                                                                                       | Ce que fait tScore                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | Un trou                                                                                             | Lit ce score.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| B   | Tous les trous sauf un : la façon dont le commissaire corrige une erreur                            | Lit le seul score non poinçonné. Un type de carton dont les commissaires ne corrigent pas ainsi le lit comme plus d'une marque ; tous les types fournis avec tScore corrigent ainsi.                                                                                                                                                                                                                                              |
| C   | Deux ou trois trous                                                                                 | **Plus d'une marque** : une personne décide. tScore n'en choisit jamais un.                                                                                                                                                                                                                                                                                                                                                       |
| D   | Tous les trous poinçonnés                                                                           | **Plus d'une marque** : une personne décide.                                                                                                                                                                                                                                                                                                                                                                                      |
| E   | Aucun trou, en général une zone oubliée                                                             | **Aucune marque** : une personne décide. Sur un carton poinçonné, avec un trou n'importe où sur la ligne, c'est **Pas net**, ou ce score si c'est un trou entier nettement sur un seul nombre. Une zone oubliée n'est jamais notée seule. Quand toutes les zones pas nettes du carton sont sans marque, le poste propose **Noter les zones … comme oubliées : 5** (touche **5**), et une personne le choisit ou envoie le carton. |
| F   | Un trou déchiré ou à moitié fait, ou trop loin de son nombre, le reste de la ligne vide             | **Probable** : le score probable, pour qu'une personne le confirme. Proposé seulement quand un score ressort nettement et que le reste de la ligne est vide.                                                                                                                                                                                                                                                                      |
| G   | Un trou entre deux scores                                                                           | **Pas net** : une personne décide.                                                                                                                                                                                                                                                                                                                                                                                                |
| H   | Un trou, et à côté une marque légère ou à moitié faite                                              | **Pas net** : une personne décide. Une tache très légère est ignorée, car chaque case est comparée au carton vierge.                                                                                                                                                                                                                                                                                                              |
| I   | Une demi-lune poinçonnée au bord du carton (0 à gauche, 5 à droite), sans autre marque sur la ligne | **Probable** : une personne le confirme. Le poste dit aussi **Lu sur une demi-lune au bord du carton**.                                                                                                                                                                                                                                                                                                                           |
| J   | Le bord du carton déchiré, mâchonné ou plié à côté d'une ligne                                      | **Bord du carton abîmé** : une personne décide. Un dommage n'est jamais lu comme un score.                                                                                                                                                                                                                                                                                                                                        |

Lors d'une épreuve avec [deux tours sur un carton](event-day.md#two-laps-on-one-card), une ligne
du tour 1 avec deux poinçons et la ligne de la même zone au tour 2 sans aucun sont lues comme le
poinçon du tour 2 sur la ligne du tour 1 : une personne décide les deux d'après le carton.

Sur un carton VIC 16, les commissaires poinçonnent souvent un 1 ou un 2 tout contre la colonne
noire des zones (ligne K de l'image). tScore y cherche aussi le trou et le lit comme ce score quand
c'est le seul trou de la ligne. Une ligne avec un autre trou va quand même à une personne, tout comme
un trou situé en grande partie sur la colonne.

La caméra prend plusieurs images de chaque carton pendant qu'il est immobile. Si elles ne
s'accordent pas sur une zone (le carton a bougé, ou la lumière a vacillé), cette zone va à une
personne.

## Trouver le pilote <a id="finding-the-rider"></a>

| Situation                                                                                                    | Ce que fait tScore                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le code QR de l'étiquette se lit                                                                             | Le pilote, le jour et le tour viennent du code QR.                                                                                                                                                                                                                                                                |
| Le code QR ne se lit pas (reflet, ou trop de boue ou de dégâts)                                              | tScore lit le grand numéro imprimé sur l'étiquette, et le tour qui le suit, et demande **Ce carton est-il celui de 26 · Alex Marsh, tour 2 ?** Le carton ne s'enregistre jamais seul. Il ne propose qu'un pilote de cette épreuve, et seulement si chaque chiffre est net et lu deux fois de suite à l'identique. |
| Le numéro se lit mais pas le tour imprimé                                                                    | Aucun tour n'est choisi, et rien n'est enregistré avant que vous en choisissiez un : appuyez sur le numéro du tour, ou sur **L** pour le prochain pas encore rendu.                                                                                                                                               |
| Pas d'étiquette, rien de lisible sur l'étiquette, ou une étiquette d'une autre épreuve                       | Les scores s'affichent, avec **À qui est ce carton ?** Saisissez le numéro ou le nom du pilote, puis choisissez le tour.                                                                                                                                                                                          |
| Le pilote n'est pas sur la liste des engagés, est marqué DNS, ou sa catégorie ne fait pas ce jour ou ce tour | Pas enregistré. Le poste dit pourquoi. Utilisez la Saisie manuelle si le carton est juste.                                                                                                                                                                                                                        |
| Ce tour est déjà enregistré                                                                                  | **Déjà enregistré**, avec un autre bip. Rien n'est enregistré. Si la lecture correspond, retirez le carton ; sinon, les zones qui diffèrent sont marquées. Entrée ne remplace jamais un carton enregistré : c'est un choix à part, gardé dans l'historique du carton.                                             |

## Quand le problème vient du carton <a id="when-the-card-itself-is-a-problem"></a>

| Situation                                                        | Ce que fait tScore                                                                                                                                                                                                            |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deux cartons, ou deux étiquettes, dans le champ                  | **Un carton à la fois**. Aucun n'est lu, donc un carton n'est jamais enregistré sous l'étiquette d'un autre.                                                                                                                  |
| Le carton est penché, coupé, trop petit dans l'image ou flou     | Le poste dit quoi corriger. Au bout de quelques secondes, la photo est gardée. Si l'étiquette a été lue, le carton va dans À vérifier comme **Illisible : à saisir à la main** ; sinon, saisissez le pilote et envoyez-le là. |
| Un type de carton que cette épreuve n'accepte pas                | **Un carton que tScore ne reconnaît pas**. Configurez le type de carton, ou saisissez le carton dans la Saisie manuelle.                                                                                                      |
| Un carton de deux types cochés qui se ressemblent pour la caméra | **Peut aussi être…** : il vous attend, même avec l'enregistrement automatique. Vérifiez chaque score sur le carton. Voir [Types de carton qui se ressemblent](event-day.md#card-types-that-look-alike).                       |
| Un trou après la dernière zone de la catégorie                   | Le carton va à une personne : **Poinçonné au-delà des zones de la catégorie**. Vérifiez le carton et la catégorie du pilote.                                                                                                  |
| Le carton a moins de lignes que de zones dans la catégorie       | Les zones qui lui manquent sont laissées à une personne, jamais notées.                                                                                                                                                       |

Chaque carton enregistré depuis le Poste de scan garde sa photo, quelle que soit la façon dont il
a été enregistré, et chaque changement fait ensuite par une personne est gardé dans l'historique
du carton et dans le journal d'audit.
