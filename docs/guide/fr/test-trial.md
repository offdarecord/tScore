<!-- translated-from: 02f08da6 -->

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
- `practice-cards.pdf` : 24 cartons d'entraînement en taille réelle (43 × 145 mm), quatre par
  page, avec sous chacun ce qu'il faut poinçonner.
- `answer-key.json` : ce qui a été poinçonné, pour que tScore compare.

## Les étapes <a id="the-steps"></a>

1. **Créez l'épreuve :** **Nouvelle épreuve**, nommée `TEST TRIAL Practice Event` avec le code
   `TEST`. Choisissez **Ajouter les catégories habituelles**, puis réglez **Trial 2**, **Trial 3** et **Trial 4** sur 6 zones par tour et 2 tours.
2. **Importez** `entry-list.xlsx` dans **Pilotes**.
3. **Imprimez les étiquettes** dans **Étiquettes de carton** (Avery L7651, ou papier ordinaire
   pour un essai).
4. **Imprimez les cartons d'entraînement** à **100 % (taille réelle)**, sur carton fin si
   possible, et vérifiez la ligne de 100 mm avec une règle. Découpez-les.
5. **Poinçonnez les scores** indiqués sous les cartons de chaque page, ou remplissez chaque
   cercle entièrement au feutre noir. Collez chaque étiquette de tour sur le carton qu'elle
   indique.
6. **Scannez les cartons** au **Poste de scan**, et tranchez ce qui est dans **À vérifier**.
7. Dans **Résultats**, choisissez **Vérifier un trial d'essai…** et prenez `answer-key.json`.
   tScore dit combien de cartons il a bien lus, nomme les scores faux et suggère quoi regarder :
   reflets, mise au point, cadrage ou le poinçon lui-même. Puis marquez les résultats définitifs
   et enregistrez le PDF et le CSV.

**Vérifier un trial d'essai…** n'apparaît que pour les épreuves dont le nom contient "TEST
TRIAL". Quand vous avez fini, supprimez l'épreuve depuis **Gérer les épreuves** sur l'écran
d'accueil.

Les cartons d'entraînement sont un carton tScore générique, pas une copie du carton d'un club.
Ils ont la mise en page que lit tScore : la colonne noire des zones, les lignes 1 à 16, et
0 1 | 2 3 5.
