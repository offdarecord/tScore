<!-- translated-from: 02f08da6 -->

# Haz un trial de prueba <a id="try-a-test-trial"></a>

Antes de la primera prueba real con tScore, ensaya todo el día en casa con el **kit de trial de
prueba**. Lleva más o menos una hora y comprueba que el portátil, la cámara, la impresora y las
etiquetas funcionan juntos, sin nada real en juego.

Descarga `tScore-Test-Trial-<version>.zip` de la
[última versión](https://github.com/offdarecord/tScore/releases/latest) y descomprímelo.
Contiene:

- `README - start here.html`: los pasos, en una página, para imprimir o tener abierta (en
  inglés).
- `entry-list.xlsx`: 12 pilotos inventados en Trial 2, 3 y 4, en el formato de Entryplace.
- `practice-cards.pdf`: 24 tarjetas de práctica a tamaño real (43 × 145 mm), cuatro por página,
  con lo que hay que perforar en cada una debajo.
- `answer-key.json`: lo que se perforó, para que tScore lo compare.

## Los pasos <a id="the-steps"></a>

1. **Crea la prueba:** **Nueva prueba**, con el nombre `TEST TRIAL Practice Event` y el código
   `TEST`. Elige **Añadir las categorías habituales** y pon **Trial 2**, **Trial 3** y **Trial 4** a 6 zonas por vuelta y 2 vueltas.
2. **Importa** `entry-list.xlsx` en **Pilotos**.
3. **Imprime las etiquetas** en **Etiquetas de tarjeta** (Avery L7651, o papel normal para una
   prueba).
4. **Imprime las tarjetas de práctica** al **100 % (tamaño real)**, en cartulina fina si puedes,
   y comprueba la línea de 100 mm con una regla. Recórtalas.
5. **Perfora las puntuaciones** indicadas bajo las tarjetas de cada página, o rellena cada
   círculo por completo con un rotulador negro. Pega cada etiqueta de vuelta en la tarjeta que
   indica.
6. **Escanea las tarjetas** en **Mesa de escaneo**, y decide lo que haya en la **Cola de
   revisión**.
7. En **Resultados**, elige **Comprobar un trial de prueba…** y selecciona `answer-key.json`.
   tScore dice cuántas tarjetas leyó bien, nombra las puntuaciones erróneas y sugiere qué mirar:
   reflejos, enfoque, encuadre o la propia perforación. Luego marca los resultados como
   definitivos y guarda el PDF y el CSV.

**Comprobar un trial de prueba…** solo aparece en pruebas con "TEST TRIAL" en el nombre. Cuando
acabes, borra la prueba desde **Gestionar pruebas** en la pantalla de inicio.

Las tarjetas de práctica son una tarjeta genérica de tScore, no una copia de la tarjeta de
ningún club. Tienen el mismo diseño que lee tScore: la columna negra de zonas, filas de 1 a 16, y
0 1 | 2 3 5.
