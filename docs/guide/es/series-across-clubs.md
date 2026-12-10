<!-- translated-from: 910b1daf -->

# Un campeonato organizado por varios clubes <a id="a-series-run-by-several-clubs"></a>

Es habitual que varios clubes compartan un campeonato: por ejemplo, tres clubes que organizan
entre ellos las cinco pruebas de un campeonato de invierno. Cada club puntúa sus propias pruebas
en su propio portátil, así que los resultados empiezan en tres portátiles distintos. Esta página
explica cómo reunirlos para los puntos del campeonato.

No hay conexión por internet entre portátiles: cada prueba viaja como un archivo, en una memoria
USB, por correo electrónico o en una unidad compartida.

## Acordar antes de la primera prueba <a id="agree-before-the-first-round"></a>

La tabla del campeonato empareja las categorías por nombre en todas las pruebas, y los pilotos
por número de licencia (o por nombre cuando no lo hay), así que los clubes tienen que usar las
mismas palabras:

- **Nombres de categoría exactamente iguales** en todas las pruebas: "Trial 4 Plus" en una
  prueba y "Trial 4+" en otra son dos categorías distintas en la tabla. Acordad la lista por
  escrito antes de la primera prueba. Un club que ha abierto el archivo de la prueba de otro club
  (más abajo) también puede usar **Copiar de una prueba anterior…** en Configuración para partir
  de sus categorías.
  Si aun así una prueba llega con un nombre de categoría raro, el responsable la cuenta como la
  categoría correcta en la pantalla del campeonato (consulta [Categorías](series.md#classes)). No
  cambies el nombre de la categoría en la prueba del club: el cambio se perdería cuando el club
  envíe una prueba corregida.
- **Los números de licencia de los pilotos en todas las listas de inscritos.** Los pilotos se
  emparejan por número de licencia, así que un piloto inscrito como "Sam" en una prueba y
  "Samuel" en otra sigue siendo una sola línea, siempre que ambas inscripciones tengan el número
  de licencia (las exportaciones de Ridernet y Entryplace lo incluyen). Los pilotos sin licencia
  se emparejan por nombre, así que "Sam" y "Samuel" tendrían dos líneas. Los dorsales pueden
  cambiar entre pruebas: no afectan a la tabla. Los números de licencia solo se usan para
  emparejar: nunca aparecen en la tabla, el PDF ni el CSV. Todo lo que el responsable deba
  revisar aparece en la pantalla del campeonato (consulta
  [Revisar estos pilotos](series.md#check-these-riders)).
- **Un responsable del campeonato**: la persona (y el portátil) que lleva el campeonato y publica
  la tabla. La escala de puntos, la regla de mejores pruebas y la regla de empates se fijan una
  vez, en el portátil del responsable (consulta [Puntos del campeonato](series.md#rules)).

## Después de cada prueba <a id="after-each-round"></a>

En el club que organizó la prueba:

1. Revisa los resultados y elige **Marcar los resultados como definitivos** (consulta
   [Marcar los resultados como definitivos](results.md#mark-results-final)). Solo cuentan las
   pruebas definitivas.
2. En **Configuración**, en **Compartir o mover esta prueba**, elige **Guardar como un solo
   archivo…**. Así se guarda toda la prueba como un archivo `.tscore`, que se comprueba al
   guardarlo. Ponle un nombre que permita al responsable distinguir las pruebas, por ejemplo
   `Campeonato de invierno P2 - Moto Club Ejemplo.tscore`.
3. Envía el archivo al responsable del campeonato, en una memoria USB, por correo electrónico o en
   una unidad compartida. Contiene los nombres, clubes y puntuaciones de los pilotos, y las fotos
   de las tarjetas, así que compártelo solo con los clubes que organizan el campeonato.

El club sigue puntuando y corrigiendo en su propio portátil: el archivo es una copia.

## En el portátil del responsable del campeonato <a id="on-the-series-keepers-laptop"></a>

1. En Inicio, elige **Abrir archivo de prueba…** y elige el archivo `.tscore` de la prueba.
   tScore comprueba que el archivo está completo y lo abre como una prueba en este portátil. No
   puntúes ni cambies nada en ella: es la prueba del club, que está aquí solo para la tabla.
2. Ve a **Puntos del campeonato**, abre el campeonato y añade la prueba desde **Añadir una prueba
   de tus pruebas**.
3. Guarda la tabla como PDF o CSV para publicarla (consulta
   [Guardar la tabla para compartirla](series.md#save-the-tally-to-share)).

Las pruebas propias del responsable se añaden igual, directamente desde **Añadir una prueba de
tus pruebas**.

## Cuando se corrige una prueba <a id="when-a-round-is-corrected"></a>

Si un club reabre una prueba para corregir algo y la vuelve a marcar como definitiva:

1. El club guarda y envía un archivo `.tscore` nuevo, como arriba.
2. El responsable lo abre. tScore lo abre como una prueba nueva junto a la copia antigua (con
   "(2)" después del nombre de su carpeta), así que no se sobrescribe nada.
3. En el campeonato, el responsable quita la copia antigua de la prueba y añade la nueva, y luego
   vuelve a guardar la tabla. Las categorías que cuentan como otra (consulta
   [Categorías](series.md#classes)) lo siguen haciendo: eso se guarda en el campeonato, no en la
   prueba.
4. Después, la copia antigua se puede borrar desde **Gestionar pruebas**.

## Conviene saber <a id="good-to-know"></a>

- **Todos los portátiles necesitan la misma versión de tScore**, o al menos una tan nueva como la
  del portátil que guardó el archivo. Un tScore más antiguo no puede abrir una prueba guardada
  por uno más nuevo, y pide que lo actualices.
- **Todos los clubes pueden llevar la tabla también.** El responsable envía el archivo de cada
  prueba a todos los clubes; cada club añade las pruebas a su propia copia del campeonato. Son
  los mismos pasos en todos los portátiles.
- **Enviar solo los resultados no basta.** La tabla lee los resultados definitivos de la prueba
  en la propia prueba, así que un PDF o CSV de resultados no se puede añadir como prueba.
