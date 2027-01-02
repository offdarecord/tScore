<!-- translated-from: 55d810d9 -->

# Faire un trial d'essai <a id="try-a-test-trial"></a>

Avant la première vraie épreuve avec tScore, répétez toute la journée chez vous avec le **kit de
trial d'essai**. Cela prend environ une heure et vérifie que votre ordinateur, votre caméra,
votre imprimante et vos étiquettes fonctionnent ensemble, sans enjeu réel.

Téléchargez `tScore-Test-Trial-<version>.zip` depuis la
[dernière version](https://github.com/offdarecord/tScore/releases/latest) et décompressez-le. Il
contient :

- `README - start here.html` : les étapes, sur une page, à imprimer ou à garder ouverte (en
  anglais).
- `entry-list.xlsx` : 12 pilotes inventés en Trial 2, 3 et 4, au format Entryplace.
- `practice-cards.pdf` : les scores à poinçonner pour chaque pilote et chaque tour, sous 24 cartons
  d'entraînement en taille réelle (43 × 145 mm) à imprimer si vous ne pouvez pas utiliser ceux de
  votre club.
- `answer-key.json` : ce qui a été poinçonné, pour que tScore compare.

## Les étapes <a id="the-steps"></a>

1. **Créez l'épreuve :** **Nouvelle épreuve**, nommée `TEST TRIAL Practice Event` avec le code
   `TEST`. Choisissez **Ajouter les catégories habituelles**, puis réglez **Trial 2**, **Trial 3** et **Trial 4** sur 6 zones par tour et 2 tours.
   Sous **Type de carton**, choisissez le carton que vous utiliserez et laissez **Deux tours sur un carton** décoché.
2. **Importez** `entry-list.xlsx` dans **Pilotes**.
3. **Imprimez les étiquettes** dans **Étiquettes de carton** (Avery L7651, ou papier ordinaire
   pour un essai).
4. **Préparez 24 cartons vierges**, un pour chaque tour de chaque pilote. Si possible, prenez ceux de
   votre propre club, les mêmes que le jour de l'épreuve. Sinon, imprimez les cartons d'entraînement à
   **100 % (taille réelle)**, sur carton fin si possible, vérifiez la ligne de 100 mm avec une règle et
   découpez-les. Voir [Quels cartons utiliser](#which-cards-to-use).
5. **Collez les étiquettes et poinçonnez les scores.** `practice-cards.pdf` indique, sous ses cartons,
   les scores de chaque pilote et de chaque tour : poinçonnez-les sur le carton qui porte l'étiquette de
   ce tour. Poinçonnez les zones 1 à 6 et laissez les autres lignes vides. Sur un carton d'entraînement
   imprimé, vous pouvez aussi remplir le cercle entièrement au feutre noir.
6. **Scannez les cartons** au **Poste de scan**, et tranchez ce qui est dans **À vérifier**.
7. Dans **Résultats**, choisissez **Vérifier un trial d'essai…** et prenez `answer-key.json`.
   tScore dit combien de cartons il a bien lus, nomme les scores faux et suggère quoi regarder :
   reflets, mise au point, cadrage ou le poinçon lui-même. Puis marquez les résultats définitifs
   et enregistrez le PDF et le CSV.

**Vérifier un trial d'essai…** n'apparaît que pour les épreuves dont le nom contient "TEST
TRIAL". Quand vous avez fini, supprimez l'épreuve depuis **Gérer les épreuves** sur l'écran
d'accueil.

## Quels cartons utiliser <a id="which-cards-to-use"></a>

Les cartons de votre propre club sont le meilleur essai : le même carton, la même impression et le
même poinçon que la caméra verra le jour de l'épreuve.

- **Votre carton figure-t-il sous Type de carton dans la configuration de l'épreuve ?** Sinon,
  [ajoutez-le d'abord à partir d'une photo](card-types.md#add-a-card-type-from-one-photo), puis
  choisissez-le.
- **Pas assez de cartons vierges ?** Utilisez ceux que vous avez et imprimez des cartons
  d'entraînement pour le reste. Choisissez aussi **Ajouter un autre type de carton** et **VIC 16 sections** : c'est le type sous lequel tScore lit
  les cartons d'entraînement.
- **Votre club marque ses cartons au stylo, ou la caméra ne trouve pas votre carton ?** Utilisez les
  cartons d'entraînement pour essayer le poste de scan. Le jour de l'épreuve, saisissez les cartons de
  votre club dans **Saisie manuelle**.

Les cartons d'entraînement sont un carton tScore générique, pas une copie du carton d'un club.
Ils ont la mise en page que lit tScore : la colonne noire des zones, les lignes 1 à 16, et
0 1 | 2 3 5.
