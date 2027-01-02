<!-- translated-from: 55d810d9 -->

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
- `practice-cards.pdf`: las puntuaciones que hay que perforar para cada piloto y vuelta, debajo de
  24 tarjetas de práctica a tamaño real (43 × 145 mm) para imprimir si no puedes usar las de tu club.
- `answer-key.json`: lo que se perforó, para que tScore lo compare.

## Los pasos <a id="the-steps"></a>

1. **Crea la prueba:** **Nueva prueba**, con el nombre `TEST TRIAL Practice Event` y el código
   `TEST`. Elige **Añadir las categorías habituales** y pon **Trial 2**, **Trial 3** y **Trial 4** a 6 zonas por vuelta y 2 vueltas.
   En **Tipo de tarjeta**, elige la tarjeta que vas a usar y deja sin marcar **Dos vueltas en una tarjeta**.
2. **Importa** `entry-list.xlsx` en **Pilotos**.
3. **Imprime las etiquetas** en **Etiquetas de tarjeta** (Avery L7651, o papel normal para una
   prueba).
4. **Prepara 24 tarjetas en blanco**, una por cada vuelta de cada piloto. Si puedes, usa las de tu
   propio club, las mismas que usarás el día de la prueba. Si no puedes, imprime las tarjetas de
   práctica al **100 % (tamaño real)**, en cartulina fina si es posible, comprueba la línea de 100 mm
   con una regla y recórtalas. Consulta [Qué tarjetas usar](#which-cards-to-use).
5. **Pega las etiquetas y perfora las puntuaciones.** `practice-cards.pdf` indica, debajo de sus
   tarjetas, las puntuaciones de cada piloto y vuelta: perfóralas en la tarjeta que lleva la etiqueta
   de esa vuelta. Perfora las zonas 1 a 6 y deja en blanco las demás filas. En una tarjeta de práctica
   impresa también puedes rellenar el círculo por completo con un rotulador negro.
6. **Escanea las tarjetas** en **Mesa de escaneo**, y decide lo que haya en la **Cola de
   revisión**.
7. En **Resultados**, elige **Comprobar un trial de prueba…** y selecciona `answer-key.json`.
   tScore dice cuántas tarjetas leyó bien, nombra las puntuaciones erróneas y sugiere qué mirar:
   reflejos, enfoque, encuadre o la propia perforación. Luego marca los resultados como
   definitivos y guarda el PDF y el CSV.

**Comprobar un trial de prueba…** solo aparece en pruebas con "TEST TRIAL" en el nombre. Cuando
acabes, borra la prueba desde **Gestionar pruebas** en la pantalla de inicio.

## Qué tarjetas usar <a id="which-cards-to-use"></a>

Las tarjetas de tu propio club son la mejor prueba: la misma tarjeta, la misma impresión y la misma
perforación que verá la cámara el día de la prueba.

- **¿Aparece tu tarjeta en Tipo de tarjeta, en la configuración de la prueba?** Si no,
  [añádela primero con una foto](card-types.md#add-a-card-type-from-one-photo) y luego elígela.
- **¿No tienes suficientes tarjetas en blanco?** Usa las que tengas e imprime tarjetas de práctica
  para el resto. Elige también **Añadir otro tipo de tarjeta** y **VIC 16 sections**: tScore lee las tarjetas de práctica como ese tipo.
- **¿Tu club marca las tarjetas con bolígrafo, o la cámara no encuentra tu tarjeta?** Usa las
  tarjetas de práctica para probar la mesa de escaneo. El día de la prueba, escribe las tarjetas de
  tu club en **Entrada manual**.

Las tarjetas de práctica son una tarjeta genérica de tScore, no una copia de la tarjeta de
ningún club. Tienen el mismo diseño que lee tScore: la columna negra de zonas, filas de 1 a 16, y
0 1 | 2 3 5.
