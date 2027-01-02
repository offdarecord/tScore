<!-- translated-from: d81eba26 -->

# Tipos de tarjeta <a id="card-types"></a>

tScore lee con la cámara de documentos las tarjetas perforadas de los comisarios. Cada diseño de
tarjeta es un **tipo de tarjeta**: su tamaño, cuántas filas de zona tiene, qué columna
corresponde a cada puntuación y cómo la lee tScore. Abre **Tipos de tarjeta** en la pantalla de
inicio para ver los que conoce este portátil.

- **Incluidos en tScore**: los tipos de tarjeta que trae tScore: **VIC 16 sections** (la tarjeta de
  Victoria), **TAS 15 sections** (la tarjeta de 15 filas de Tasmania), **TAS small 15
  sections** (la tarjeta pequeña de 15 filas de Tasmania, con filas más bajas) y **NZ South Island
  15 sections** (una tarjeta perforada sin columna negra, que se encuentra por su forma y su
  impresión). Si un tScore anterior importó la tarjeta de Tasmania, o configuraste la tarjeta
  pequeña de Tasmania o la neozelandesa con una foto, en este portátil, la incluida ocupa su lugar, y las pruebas configuradas con tu copia se
  abren y se leen como antes.
- **Añadir un tipo de tarjeta con una foto**: configura la tarjeta propia de tu club, sea cual sea
  su diseño (consulta
  [Añadir un tipo de tarjeta con una foto](#add-a-card-type-from-one-photo)).
- **Importados en este portátil**: tipos de tarjeta configurados en este portátil o desde un
  archivo `.tscore-card`.

> [!IMPORTANT]
> **tScore solo lee tarjetas perforadas.** Las tarjetas marcadas con bolígrafo (un agujero hecho con
> bolígrafo, tinta sobre un número, un círculo alrededor o un trazo que lo cruza) no se leen con la
> cámara: tecléalas en **Entrada manual**. Un tipo de tarjeta configurado para marcas de bolígrafo en
> una versión anterior, como **ACT 10 sections**, se queda en el portátil para que una prueba ya
> configurada con él se siga abriendo. No se ofrece para pruebas nuevas, no se puede volver a
> importar, y el puesto de escaneo indica usar Entrada manual.

Todos los tipos de tarjeta, incluidos en tScore o añadidos en este portátil, se guardan igual en la Mesa de escaneo: una persona confirma cada tarjeta, salvo que la mesa active el [guardado automático](event-day.md#automatic-saving). Lo decide la mesa, no el tipo de tarjeta.

## Usar un tipo de tarjeta en una prueba <a id="use-a-card-type-at-an-event"></a>

Cada tipo de tarjeta de este portátil se ofrece en
[Configuración](before-the-event.md#event-setup), en **Tipos de tarjeta**. Una prueba nueva
empieza con los tipos de tarjeta de su club marcados, cuando tScore conoce el club (o VIC 16
sections cuando no), y todos los configurados o importados en este portátil. tScore recuerda lo que
cambies para la próxima prueba de ese club. Para cualquier otro club, marca **TAS 15 sections**, **TAS small 15 sections** o **NZ South Island 15
sections** para una prueba que la use. Una prueba puede aceptar más de uno, por ejemplo las dos
tarjetas de Tasmania cuando un club gasta dos existencias de tarjetas: la Mesa de escaneo lee cada tarjeta como el tipo al que corresponde (consulta
[Pruebas con más de un tipo de tarjeta](event-day.md#events-with-more-than-one-card-type)).

Un tipo de tarjeta enseñado o importado se lee frente a su propia tarjeta en blanco.

La Mesa de escaneo encuentra una tarjeta por su columna negra de zonas o, si su tipo no la tiene, por
su forma y lo que lleva impreso. Un tipo de tarjeta que la cámara no puede encontrar de ninguna de las
dos formas lo dice en Configuración y en Tipos de tarjeta: _«La cámara no puede encontrar sola este
tipo de tarjeta.»_ Sus tarjetas se escriben en la entrada manual. Para intentarlo de nuevo, elige
**Configurarlo otra vez** y haz una foto nueva de una tarjeta en blanco (consulta
[Añadir un tipo de tarjeta con una foto](#add-a-card-type-from-one-photo)).

Una prueba que pasas a otro portátil con **Guardar como un solo archivo…** lleva consigo sus tipos de
tarjeta enseñados o importados (consulta
[Compartir o mover esta prueba](backups.md#share-or-move-this-event)). Una copia de seguridad
restaurada, o una carpeta de prueba copiada a mano, solo los nombra: impórtalos también en el otro
portátil. Hasta que lo
hagas, tScore dice cuál falta y sus tarjetas se escriben en Entrada manual (consulta
[Un tipo de tarjeta que no está en este portátil](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## Qué pasa cuando se lee una tarjeta <a id="what-happens-when-a-card-is-read"></a>

La cámara lee todas las tarjetas, sea cual sea su tipo. Lo que cambia es lo que pasa después: por
defecto una persona confirma cada tarjeta, y el
[guardado automático](event-day.md#automatic-saving), activado en la Mesa de escaneo, deja que
las tarjetas claras de todos los tipos se guarden solas.

| La tarjeta…                                                                                                                                                            | Guardado automático activado                                                                               | Guardado automático desactivado                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| es clara: se lee cada zona que corre el piloto, y no hay nada perforado después                                                                                        | **Se guarda tras la espera.** Hace una cuenta atrás; Intro la guarda ya, Esc la detiene.                   | **Se muestra con lo que leyó tScore.** Revísala y pulsa **Guardar esta lectura** (Intro). No se guarda nada hasta que lo hagas. |
| tiene una zona que tScore no puede leer con seguridad (sin perforar, dos perforaciones, un agujero tenue o roto), o perforaciones después de la última zona del piloto | **Se muestra en la Mesa de escaneo.** Pulsa **Enviar a la Cola de revisión** (Intro).                      | Lo mismo.                                                                                                                       |
| no se puede emparejar (piloto que no está en la prueba, vuelta ya recibida, día o vuelta equivocados)                                                                  | **No se guarda.** La Mesa de escaneo dice por qué; corrige la etiqueta o la inscripción y vuelve a leerla. | Lo mismo.                                                                                                                       |

**Enviar una tarjeta a la Cola de revisión la guarda.** La tarjeta y su **foto** se guardan en
ese momento. Las zonas que tScore leyó claramente se conservan; las dudosas se dejan en blanco.
En la Cola de revisión una persona mira la foto y rellena los huecos, y la vuelta del piloto
queda completa en cuanto lo hace. No se tira nada, y no hace falta guardar la tarjeta de papel
en un montón aparte.

**Cada tarjeta guardada conserva su foto**, se haya guardado como se haya guardado:
automáticamente, confirmada con Intro o enviada a la Cola de revisión. Las fotos están en la
carpeta `cards` de la prueba y se pueden abrir más tarde desde las tarjetas del piloto, para
reclamaciones o comprobaciones. Las tarjetas escritas en Entrada manual no tienen foto.

**Esc** en la Mesa de escaneo descarta la lectura actual sin guardar nada, para que puedas volver
a leer la tarjeta.

**¿Qué tipos de tarjeta pueden guardarse solos?** Todos, en cuanto la mesa activa el [guardado automático](event-day.md#automatic-saving): lo decide la mesa, no el tipo de tarjeta. Está desactivado en cada prueba nueva, así que una persona confirma cada tarjeta hasta que la mesa lo activa. Aun activado, una tarjeta con una zona dudosa, una tarjeta leída con un número de filas distinto del de su tipo y un piloto sugerido a partir del número impreso en la etiqueta siempre esperan a una persona, igual que una tarjeta de dos tipos marcados que [se parecen para la cámara](event-day.md#card-types-that-look-alike). Una puntuación errónea guardada sin avisar es el error más caro que puede cometer el escáner.

[Excepciones de tarjeta](card-exceptions.md) explica, caso por caso, qué hace tScore con una
corrección, una zona no hecha, una perforación rota, una etiqueta que no se lee y más.

## Añadir un tipo de tarjeta con una foto <a id="add-a-card-type-from-one-photo"></a>

Si la tarjeta de tu club no viene incluida en tScore y ningún otro club te ha enviado un archivo
`.tscore-card`, configúrala con una foto de una tarjeta en blanco. tScore encuentra la tarjeta en la
foto y pone un círculo en cada puntuación impresa. Tú arrastras los círculos que no estén en su sitio.
No hay esquinas que marcar ni nada que medir con una regla.

1. Abre **Tipos de tarjeta** y elige **Añadir un tipo de tarjeta con una foto…**. (La Mesa de
   escaneo también lo ofrece, una vez, cuando ve una tarjeta con columna negra a la que no
   corresponde ninguno de los tipos de tarjeta de la prueba.)
2. Pon una tarjeta en blanco sobre el tapete negro, con la cabecera arriba, y elige **Hacer una
   foto de la tarjeta en blanco**. Toda la tarjeta debe salir en la foto. Si lo que rodea la tarjeta
   no es el tapete oscuro, tScore dice **Pon la tarjeta sobre el tapete negro**; sobre una mesa o un
   papel claros no usa la foto, porque un fondo claro estropea la imagen de la tarjeta en blanco.
3. Comprueba que cada círculo rojo está **sobre una puntuación impresa**, donde va la marca, y no en
   un hueco entre dos. Junto a cada fila se ve su número de zona, así que una fila que empieza en
   mal sitio salta a la vista. Si los círculos no están bien:
   - **Números naranjas**, encima de las columnas: arrastra cada uno hacia los lados hasta su
     puntuación impresa. Lo sigue toda su columna. Arrastrar un número arriba o abajo mueve la fila
     de arriba.
   - **Asa azul Zona 1**, junto a la fila de arriba: arrastra la fila de arriba hasta la zona 1.
   - **Asa azul de la última zona**, junto a la fila de abajo: arrastra la fila de abajo hasta la
     última zona. tScore reparte por igual las filas intermedias.

   Al señalar un asa se ilumina la fila o la columna que mueve. También puedes arrastrar cualquier
   círculo rojo: hacia los lados mueve su columna; arriba o abajo en la primera o la última fila
   mueve esa fila, y en cualquier otra fila mueve todas las filas juntas.

   **Cómo colocar los círculos** se abre sola la primera vez que configuras una tarjeta en un
   portátil: una animación corta de una mano haciendo estos pasos. **Enséñame cómo** la vuelve a
   mostrar. **Acercar** agranda la imagen. Con el teclado, pulsa Tab hasta el número de una columna
   o el asa de una fila, y usa las flechas (con Mayús, pasos más grandes).

4. Comprueba lo demás junto a la imagen:
   - **Nombre del tipo de tarjeta**: cámbialo por el nombre de tu tarjeta.
   - **Zonas**: cuántas filas de puntuaciones tiene la tarjeta.
   - **Puntuaciones, de izquierda a derecha**: qué significa cada columna. tScore lee los números
     impresos, en el orden que sea. Si no puede leer alguno, dice en qué columna está y propone una
     puntuación: compruébala con la tarjeta. Los números con un círculo impreso alrededor muchas
     veces no se pueden leer. **Quitar** saca una columna y **Añadir una columna** pone
     otra; una tarjeta necesita de 3 a 10.
   - **Cómo corrigen los comisarios un error**. Un agujero débil, o una fila con dos agujeros, va a
     una persona, y también la tarjeta entera cuando tres o más filas tienen dos agujeros.
5. Elige **Guardar el tipo de tarjeta**. Aparece en **Importados en este portátil** y se ofrece en
   Configuración desde entonces.

Cuando tScore encuentra la tarjeta pero no sus puntuaciones, dice **Arrastra los círculos hasta las
puntuaciones** y empieza con ellos repartidos por igual sobre la tarjeta. Si tScore ve por los números que la tarjeta estaba boca
abajo, gira la imagen y lo dice. Si sigue boca abajo o de lado, elige **Girar la tarjeta un cuarto de vuelta** hasta que quede derecha. tScore
necesita una fila por zona, con las puntuaciones en columnas.

**Una tarjeta sin columna negra de zonas** se configura igual. En la Mesa de escaneo la cámara la
encuentra por su forma y lo que lleva impreso, así que deja toda la tarjeta dentro de la imagen, sobre
el tapete negro, sin ningún borde cortado ni tapado. Al guardar el tipo de tarjeta, tScore comprueba
que puede encontrar así la tarjeta en blanco. Si no puede, lo dice, y las tarjetas de ese tipo se
escriben en la entrada manual.

Una foto no puede medir milímetros, y tScore no los necesita: lo mide todo con lo impreso en la
propia tarjeta, así que su tamaño nunca cambia cómo se lee.

En una tarjeta con columna negra de zonas, tScore coloca las filas sobre las líneas impresas que las
separan, así que se las arregla con:

- **Números de zona que llenan la columna**, como un 15 de dos cifras de lado a lado.
- **Una fila de cabecera más baja o más alta que una fila de puntuación**, de unas 0,4 a 1,2
  filas de alto. En la Mesa de escaneo la etiqueta de un piloto puede tapar casi toda la
  cabecera, siempre que se vea la línea de la primera fila.
- **Una columna negra que sale gris oscuro** en la cámara.
- **Una columna gris claro en cartulina de color**. tScore muestra
  como probables las puntuaciones que lee en ellas, y tú confirmas cada una.
- **Una columna de zonas a un lado de la tarjeta**, siempre que se vea una franja de tarjeta a cada
  lado de ella. Comprueba las puntuaciones con la tarjeta.
- **Una columna sin casilla de cabecera** encima de la zona 1.
- **Una cámara que no está a escuadra con la tarjeta**: tScore admite filas que se ven hasta una
  quinta parte más cortas en un extremo de la tarjeta que en el otro (la tarjeta un poco más
  estrecha en ese extremo), como las muestra una cámara de documentos inclinada unos 15° respecto
  a la vertical. Más allá de eso, pon la cámara a escuadra sobre el tapete y vuelve a hacer la
  foto. El mismo margen se aplica en la Mesa de escaneo.

Un tipo de tarjeta solo se lee con su propio número de filas. Una tarjeta con más o menos filas
(por ejemplo, una tarjeta de 15 filas con un tipo de 16 filas) no se lee como ese tipo en
absoluto: configura un tipo de tarjeta para ella a partir de una tarjeta en blanco.

Si un reflejo tapa parte de la columna de zonas, tScore lo dice en vez de contar solo algunas filas:
mueve la luz o la tarjeta hasta que toda la columna se vea oscura y vuelve a hacer la foto.

Si la foto no muestra ninguna tarjeta, o la tarjeta sale cortada, demasiado pequeña o demasiado
girada, tScore lo dice: vuelve a hacer la foto. Nunca se guarda nada sin que elijas guardarlo.

tScore guarda cada foto que lee de esta forma, haya funcionado la lectura o no, para que se pueda
estudiar un problema sin volver a hacer la foto. Guarda las 20 últimas, en la carpeta
`card-setup` de la carpeta de datos de tScore (junto a la carpeta `logs`), cada una con una nota
de lo encontrado. Cuando una lectura falla, **Guardar esta foto…** guarda la foto donde elijas,
para enviarla con un informe de problema. Para enviarlas todas, marca **Incluir fotos de
tarjetas** en [Informar de un problema](troubleshooting.md#get-help).

## Probarlo con tarjetas marcadas <a id="try-it-on-marked-cards"></a>

Puedes saltarte esto. Antes de guardar un tipo de tarjeta nuevo, elige **Probarlo con tarjetas
marcadas…** para ver lo bien que lo lee tScore y adaptar los ajustes de lectura a vuestras propias
marcas. Necesitas al menos 3 tarjetas marcadas; mejor de 5 a 10, con alguna fila corregida (valen
puntuaciones inventadas).

1. Muestra a tScore las tarjetas marcadas de una en una. Rellena lo que leyó: compara cada fila con la
   tarjeta y corrige lo que esté mal, eligiendo **Sin marca** para una fila vacía.
2. Elige **Paso siguiente** para ver, tarjeta por tarjeta, cuántas filas leyó bien, cuántas dejó a una
   persona y cuántas leyó mal. Si leyó bien pocas, probablemente los círculos no están sobre las
   puntuaciones: elige **Volver a los círculos** para moverlos. Tus tarjetas y respuestas se
   conservan.
3. Elige **Usar estos ajustes** y luego **Guardar el tipo de tarjeta**.

Con el tipo de tarjeta solo se guarda la foto de la tarjeta en blanco; las tarjetas marcadas nunca se
guardan ni se comparten.

> [!TIP]
> Para probar todo esto sin cámara, elige **Practicar con una tarjeta dibujada** y **Añadir una
> tarjeta marcada dibujada**: tScore te dibuja la tarjeta regional (16 filas).

## Usar fotos en lugar de la cámara <a id="use-photos-instead-of-the-camera"></a>

Cada paso con imagen ofrece también **Usar una foto…**: abre un JPEG o PNG de la tarjeta en lugar de
hacer una foto con la cámara. Úsalo para configurar la tarjeta de otra región con las fotos que envíe
un club por correo, o para probar tScore con un móvil o un escáner plano antes de comprar la cámara.
Funciona sin cámara conectada, y se pueden mezclar fotos e imágenes de la cámara. Fotografía la
tarjeta sobre algo oscuro, con toda la tarjeta en la foto. Las fotos grandes se reducen al tamaño de
trabajo de la cámara. Las fotos se quedan en este portátil.

Una foto de móvil tiene otra luz, otra nitidez y otro ángulo que la cámara de documentos en su
soporte. Un tipo de tarjeta configurado solo con fotos dice **Aprendido de fotos: compruébalo con tu
cámara antes de una prueba** en Tipos de tarjeta: escanea con él unas cuantas tarjetas marcadas en la
Mesa de escaneo, y vuelve a configurarlo con una imagen de la cámara si muchas filas van a una
persona.

Para hacer buenas fotos, consulta [Your club's card](https://offdarecord.github.io/tScore/cards.html) (en inglés) en el sitio web de
tScore: una hoja de una página para imprimir o pasar a otros, con una foto buena junto a los
errores habituales.

Las fotos de tarjetas pueden mostrar nombres de pilotos. Las fotos que envíes por correo a los
responsables de tScore son privadas y nunca se comparten ni se publican. No las publiques en
ningún sitio público, como una incidencia de GitHub.

## Importar un tipo de tarjeta <a id="import-a-card-type"></a>

Cuando otro club te envía un archivo `.tscore-card` (por correo o en una memoria USB):

1. Abre **Tipos de tarjeta** y elige **Importar tipo de tarjeta…**.
2. Elige el archivo. tScore lo comprueba y lo pone en **Importados en este portátil**.

Importar un archivo más nuevo del mismo tipo de tarjeta sustituye al antiguo. Un archivo que no
es un tipo de tarjeta, o que se ha dañado o cambiado, se rechaza y no cambia nada (consulta
[TS-CARD-009](errors.md#ts-card-009)). Un tipo de tarjeta incluido en tScore no se puede
sustituir con un archivo ([TS-CARD-010](errors.md#ts-card-010)).

Los tipos de tarjeta importados se guardan en los ajustes de tScore de este portátil, así que
importa el archivo en cada portátil que lea tarjetas.

## Renombrar un tipo de tarjeta <a id="rename-a-card-type"></a>

Elige **Renombrar…** junto a un tipo de tarjeta en **Importados en este portátil** y escribe su
nombre nuevo. Solo cambia el nombre: cómo lee tScore la tarjeta, y todas las pruebas que lo usan,
siguen igual. Los nombres no pueden estar vacíos, y cada tipo de tarjeta de este portátil
necesita el suyo. Los tipos de tarjeta incluidos en tScore conservan los nombres con los que
vienen.

Un archivo compartido lleva el nombre que tiene el tipo de tarjeta cuando lo compartes. Importar
un archivo más nuevo de un tipo de tarjeta que ya tienes conserva el nombre que le diste aquí.

## Compartir el tipo de tarjeta de tu club <a id="share-your-clubs-card-type"></a>

Si el tipo de tarjeta de tu club aún no viene incluido en tScore, compártelo con los responsables
de tScore para que una versión posterior lo incluya para todos los clubes.

1. Abre **Tipos de tarjeta** y elige **Compartir…** junto al tipo de tarjeta.
2. Revisa **Qué contiene el archivo**: los ajustes del tipo de tarjeta y una imagen de una
   tarjeta en blanco, y nada más. En el archivo nunca hay pilotos, puntuaciones ni datos de la
   prueba.
3. Si quieres, escribe tu **Club** y tu **Región**, para que los responsables puedan
   reconocértelo.
4. Elige **Guardar archivo…** y elige dónde guardarlo.
5. Elige **Enviarlo por correo…**. Se abre tu propio programa de correo con un mensaje a los
   responsables ya preparado. **Adjunta tú el archivo guardado** y envíalo. **Mostrar el
   archivo** abre la carpeta donde está.

tScore nunca envía nada por sí mismo, así que puedes guardar el archivo en el lugar de la prueba
y enviarlo más tarde desde casa. Si usas correo web, elige **Copiar dirección** y pégala en un
mensaje nuevo. Si tienes cuenta de GitHub, puedes usar en su lugar el formulario **New card
type** (en inglés). ¿No tienes tScore ni cámara a mano? Envía fotos de la tarjeta en su lugar (consulta
[Your club's card](https://offdarecord.github.io/tScore/cards.html)).

> [!TIP]
> Hasta que una versión incluya tu tipo de tarjeta, pasa el archivo `.tscore-card` directamente a
> otros clubes: pueden importarlo de la misma forma.
