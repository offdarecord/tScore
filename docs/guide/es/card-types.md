<!-- translated-from: 40c86751 -->

# Tipos de tarjeta <a id="card-types"></a>

tScore lee con la cámara de documentos las tarjetas perforadas de los comisarios. Cada diseño de
tarjeta es un **tipo de tarjeta**: su tamaño, cuántas filas de zona tiene, qué columna
corresponde a cada puntuación y cómo la lee tScore. Abre **Tipos de tarjeta** en la pantalla de
inicio para ver los que conoce este portátil.

- **Incluidos en tScore**: los tipos de tarjeta que trae tScore: **VIC 16 sections** (la tarjeta de
  Victoria) y **TAS 15 sections** (la tarjeta de 15 filas de Tasmania). VIC 16 sections se ha probado
  con suficientes tarjetas reales como para guardar sola las tarjetas claras cuando la mesa
  activa el [guardado automático](event-day.md#automatic-saving). TAS 15 sections es nueva, así que
  una persona confirma cada tarjeta leída con ella hasta que se haya probado con suficientes
  tarjetas reales. Si un tScore anterior importó la tarjeta de Tasmania en este portátil, la
  incluida ocupa su lugar, y las pruebas configuradas con la copia importada se abren y se leen
  como antes.
- **Añadir un tipo de tarjeta con una foto** y **Enseñar una tarjeta**: configura la tarjeta
  propia de tu club (consulta
  [Añadir un tipo de tarjeta con una foto](#add-a-card-type-from-one-photo) y
  [Enseñar tu tarjeta a tScore](#teach-tscore-your-card)).
- **Importados en este portátil**: tipos de tarjeta configurados en este portátil o desde un
  archivo `.tscore-card`. tScore propone las puntuaciones de cada tarjeta y una persona confirma
  cada tarjeta, incluso con el guardado automático activado, diga lo que diga un archivo. Después
  de una serie de tarjetas confirmadas sin cambios, tScore ofrece confiar en uno en este portátil
  (consulta [Confiar en un tipo de tarjeta](#trusting-a-card-type)); nunca lo hace solo.

## Usar un tipo de tarjeta en una prueba <a id="use-a-card-type-at-an-event"></a>

Cada tipo de tarjeta de este portátil se ofrece en
[Configuración](before-the-event.md#event-setup), en **Tipos de tarjeta**. Una prueba nueva
acepta de entrada VIC 16 sections y todos los tipos de tarjeta configurados o importados en este
portátil; marca **TAS 15 sections** para una prueba que la use. Una prueba puede aceptar más de uno:
la Mesa de escaneo lee cada tarjeta como el tipo al que corresponde (consulta
[Pruebas con más de un tipo de tarjeta](event-day.md#events-with-more-than-one-card-type)).

Un tipo de tarjeta enseñado o importado se lee frente a su propia tarjeta en blanco, y una
persona confirma cada tarjeta leída con él hasta que se confíe en él en este portátil.

La Mesa de escaneo encuentra las tarjetas por su columna negra. Un tipo de tarjeta configurado de
otra forma (por ejemplo marcando sus esquinas, como se hizo con algunos tipos enseñados) nunca lo
prueba la mesa, así que sus tarjetas pueden leerse como otro tipo. Configuración y Tipos de
tarjeta lo dicen a su lado: _«La cámara no puede encontrar sola este tipo de tarjeta.»_ Elige
**Configurarlo otra vez** y haz una foto de una tarjeta en blanco (consulta
[Añadir un tipo de tarjeta con una foto](#add-a-card-type-from-one-photo)).

El archivo de la prueba nombra sus tipos de tarjeta pero no los contiene. Si pasas una prueba a
otro portátil, importa allí también sus tipos de tarjeta enseñados o importados. Hasta que lo
hagas, tScore dice cuál falta y sus tarjetas se escriben en Entrada manual (consulta
[Un tipo de tarjeta que no está en este portátil](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## Qué pasa cuando se lee una tarjeta <a id="what-happens-when-a-card-is-read"></a>

La cámara lee todas las tarjetas, sea cual sea su tipo. Lo que cambia es lo que pasa después: por
defecto una persona confirma cada tarjeta, y el
[guardado automático](event-day.md#automatic-saving), activado en la Mesa de escaneo, deja que
las tarjetas claras de un tipo probado se guarden solas.

| La tarjeta…                                                                                                                                                            | Guardado automático activado y un tipo de tarjeta probado                                                  | Guardado automático desactivado, o un tipo de tarjeta aún no probado                                                            |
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

**¿Qué tipos de tarjeta pueden guardarse solos?** Ninguno, salvo que la mesa active el
[guardado automático](event-day.md#automatic-saving), y aun así solo los tipos incluidos en
tScore que se han probado con suficientes tarjetas reales sin guardar nunca una puntuación
errónea: la tarjeta de Victoria se probó con 464 filas de zona sin ninguna puntuación errónea. Un
tipo de tarjeta que configuras o importas empieza pidiéndote que confirmes cada tarjeta. Después
de una serie de tarjetas confirmadas que no necesitaron cambios, tScore **ofrece** confiar en él
en este portátil; hasta que aceptes, sigue preguntando. Una puntuación errónea guardada sin avisar
es el error más caro que puede cometer el escáner.

[Excepciones de tarjeta](card-exceptions.md) explica, caso por caso, qué hace tScore con una
corrección, una zona no hecha, una perforación rota, una etiqueta que no se lee y más.

## Añadir un tipo de tarjeta con una foto <a id="add-a-card-type-from-one-photo"></a>

Si la tarjeta de tu club no viene incluida en tScore y ningún otro club te ha enviado un archivo
`.tscore-card`, configúrala con una foto de una tarjeta en blanco. Casi todo lo que tScore
necesita está impreso en la tarjeta, así que lo lee de lo impreso: la columna negra de zonas,
cuántas filas hay, dónde están las casillas de puntuación de cada fila y la forma de la tarjeta.
Tarda un minuto.

1. Abre **Tipos de tarjeta** y elige **Añadir un tipo de tarjeta con una foto…**. (La Mesa de
   escaneo también lo ofrece, una vez, cuando ve una tarjeta con columna negra a la que no
   corresponde ninguno de los tipos de tarjeta de la prueba.)
2. Pon una tarjeta en blanco sobre el tapete negro, con la cabecera arriba, y elige **Hacer una
   foto de la tarjeta en blanco**. Si lo que rodea la tarjeta no es el tapete oscuro, tScore dice
   **Pon la tarjeta sobre el tapete negro**; sobre una mesa o un papel claros no usa la foto, porque
   un fondo claro estropea la imagen de la tarjeta en blanco.
3. tScore muestra la tarjeta con lo que encontró dibujado encima (las filas en azul, un círculo
   rojo en cada casilla de puntuación, la puntuación de cada casilla encima) y una línea como
   _15 zonas · puntuaciones 0 1 | 2 3 5 · perforada. ¿Es correcto?_ Compárala con la tarjeta:
   - **Nombre del tipo de tarjeta**: cámbialo por el nombre de tu tarjeta.
   - **Puntuaciones, de izquierda a derecha**: tScore propone las puntuaciones de la tarjeta
     regional, 0 y 1 a la izquierda de la columna y 2, 3 y 5 a la derecha. Si las casillas de tu
     tarjeta corresponden a otras puntuaciones, escríbelas. tScore no lee los números impresos,
     así que avisa cuando las casillas no coinciden con la tarjeta regional y sus puntuaciones son
     una suposición.
   - **Cómo marcan los comisarios una puntuación** (agujero perforado, agujero hecho con un
     bolígrafo o tinta) y **Cómo corrigen los comisarios un error**: un clic cada uno.
4. Elige **Sí, guardarlo**. El tipo de tarjeta aparece en **Importados en este portátil**. O
   elige **No del todo** para abrir [Enseñar una tarjeta](#teach-tscore-your-card) con todo lo
   encontrado hasta ahora ya puesto, y cambia allí lo que no esté bien.

Una foto no puede medir milímetros, así que tScore muestra la forma de la tarjeta (cuántas veces
es más alta que ancha) en lugar de un tamaño. Mide todo lo que lee en anchos de la columna negra
de la tarjeta, así que el tamaño de la tarjeta nunca cambia cómo se leen las tarjetas. Si quieres
que el tipo de tarjeta guarde el tamaño real de la tarjeta, elige **No del todo** y escríbelo en
Enseñar una tarjeta, medido con una regla.

tScore coloca las filas sobre las líneas impresas que las separan, así que se las arregla con:

- **Números de zona que llenan la columna**, como un 15 de dos cifras de lado a lado.
- **Una fila de cabecera más baja o más alta que una fila de puntuación**, de unas 0,4 a 1,2
  filas de alto. En la Mesa de escaneo la etiqueta de un piloto puede tapar casi toda la
  cabecera, siempre que se vea la línea de la primera fila.
- **Una columna negra que sale gris oscuro** en la cámara.
- **Una cámara que no está a escuadra con la tarjeta**: tScore admite filas que se ven hasta una
  quinta parte más cortas en un extremo de la tarjeta que en el otro (la tarjeta un poco más
  estrecha en ese extremo), como las muestra una cámara de documentos inclinada unos 15° respecto
  a la vertical. Más allá de eso, pon la cámara a escuadra sobre el tapete y vuelve a hacer la
  foto. El mismo margen se aplica en la Mesa de escaneo.

Un tipo de tarjeta solo se lee con su propio número de filas. Una tarjeta con más o menos filas
(por ejemplo, una tarjeta de 15 filas con un tipo de 16 filas) no se lee como ese tipo en
absoluto: configura un tipo de tarjeta para ella a partir de una tarjeta en blanco.

Si la foto no muestra ninguna tarjeta, o la tarjeta sale cortada, demasiado pequeña o demasiado
girada, tScore lo dice: vuelve a hacer la foto. Si tScore ve la tarjeta pero no puede leer su
disposición (no tiene columna negra, o no se encuentran las filas o las casillas de puntuación),
Enseñar una tarjeta se abre con lo que encontró. Nunca se guarda nada sin que elijas guardarlo.

tScore guarda cada foto que lee de esta forma, haya funcionado la lectura o no, para que se pueda
estudiar un problema sin volver a hacer la foto. Guarda las 20 últimas, en la carpeta
`card-setup` de la carpeta de datos de tScore (junto a la carpeta `logs`), cada una con una nota
de lo encontrado. Cuando una lectura falla, **Guardar esta foto…** guarda la foto donde elijas,
para enviarla con un informe de problema. Para enviarlas todas, marca **Incluir fotos de
tarjetas** en [Informar de un problema](troubleshooting.md#get-help).

## Enseñar tu tarjeta a tScore <a id="teach-tscore-your-card"></a>

**Enseñar una tarjeta** es el camino paso a paso, para una tarjeta que una foto no puede
describir (por ejemplo, una tarjeta sin columna negra de zonas), o para cambiar lo que encontró la
foto. Tarda unos diez minutos y necesita una tarjeta en blanco, de 5 a 10 tarjetas marcadas
(valen puntuaciones inventadas), una regla y la cámara de documentos sobre su tapete negro, o
fotos de las tarjetas (consulta [Enseñar a partir de fotos](#teach-from-photos)).

Abre **Tipos de tarjeta** y elige **Enseñar una tarjeta…**. El asistente tiene nueve pasos
cortos; **Paso anterior** vuelve a uno anterior en cualquier momento.

1. **Tarjeta en blanco.** Pon una tarjeta en blanco sobre el tapete, con la cabecera arriba, y
   elige **Hacer una foto de la tarjeta en blanco**. Marca sus cuatro esquinas: haz clic en cada
   una por orden, empezando arriba a la izquierda y siguiendo en el sentido de las agujas del
   reloj, o mueve la cruz con las flechas y pulsa Intro en cada esquina.
2. **Tamaño y filas.** Escribe un nombre para el tipo de tarjeta, el ancho y el alto de la
   tarjeta en milímetros (medidos con una regla) y cuántas filas de zona tiene.
3. **Encontrar la tarjeta.** Si la tarjeta tiene una columna negra continua por el centro, tScore
   encuentra cada tarjeta solo. Si no, la mesa de escaneo no puede leerla, y sus tarjetas se
   escriben en Entrada manual.
4. **Columnas.** La tarjeta en blanco se muestra enderezada, con guías dibujadas encima: las
   filas en azul, la columna de cada puntuación en naranja y el círculo que se lee en cada casilla
   en rojo. Cambia los números hasta que las guías queden sobre las filas y las casillas de
   puntuación de tu tarjeta, y pon la puntuación que corresponde a cada columna. Una tarjeta
   necesita de 3 a 10 columnas de puntuación. Cada círculo rojo va **sobre un número de puntuación
   impreso**, donde cae la perforación, no en el hueco entre dos números: el paso muestra un
   ejemplo dibujado de cómo debe quedar, y el error que hay que evitar.
5. **Marcado.** Cómo marcan los comisarios una puntuación: un agujero perforado, un agujero hecho
   con un bolígrafo o tinta.
6. **Correcciones.** Cómo corrigen los comisarios un error: marcando todas las puntuaciones menos
   la correcta, de ninguna forma, o tachando la marca errónea.
7. **Tarjetas marcadas.** Enseña a tScore al menos 3 tarjetas marcadas, una a una; mejor de 5 a
   10, con una o dos filas corregidas. tScore lee cada tarjeta y pone lo que leyó: compara cada
   fila con la tarjeta y corrige lo que esté mal, eligiendo **sin marca** para una fila vacía.
8. **Cómo lee.** tScore propone sus ajustes de lectura (el **umbral de marca** y el **margen de
   confianza**) a partir de tus tarjetas, y después muestra cuántas filas leyó bien, cuántas dejó
   a una persona y cuántas leyó mal, tarjeta a tarjeta. Puedes cambiar los ajustes y ver cómo
   cambian los resultados; **Usar la propuesta de tScore** los devuelve a su valor.
9. **Guardar.** Elige **Guardar el tipo de tarjeta**. Aparece en **Importados en este portátil**,
   y se ofrece en Configuración desde entonces.

Un tipo de tarjeta que enseñas siempre se lee con ayuda: tScore propone las puntuaciones de cada
tarjeta y una persona confirma cada tarjeta. Con él solo se guarda la imagen de la tarjeta en
blanco; las tarjetas marcadas nunca se guardan ni se comparten.

Después de guardarlo, elige **Compartir con los responsables…** para guardar un archivo
`.tscore-card` y enviarlo por correo a los responsables de tScore, como en
[Compartir el tipo de tarjeta de tu club](#share-your-clubs-card-type), para que una versión
posterior incluya tu tarjeta para todos los clubes.

> [!TIP]
> Para probar el asistente sin cámara, elige **Practicar con una tarjeta dibujada** y **Añadir
> una tarjeta marcada dibujada**: tScore dibuja la tarjeta regional (43 × 145 mm, 16 filas) para
> que la enseñes.

### Enseñar a partir de fotos <a id="teach-from-photos"></a>

Cada paso con foto ofrece también **Usar una foto…**: abre un JPEG o PNG de la tarjeta en lugar
de hacer una foto con la cámara. Úsalo para enseñar la tarjeta de otra región a partir de las
fotos que envíe un club por correo, para probar tScore con un móvil o un escáner plano antes de
comprar la cámara, o para volver a enseñar con las mismas imágenes. Funciona sin cámara
conectada, y se pueden mezclar fotos e imágenes de la cámara. Marca las cuatro esquinas como en
una imagen de la cámara: así también se endereza una foto hecha en ángulo. Las fotos grandes se
reducen al tamaño de trabajo de la cámara. Las fotos se quedan en este portátil.

Una foto de móvil tiene otra luz, otra nitidez y otro ángulo que la cámara de documentos en su
soporte. La forma de la tarjeta se traslada bien, pero puede que los ajustes de lectura no. Un
tipo de tarjeta enseñado solo con fotos dice **Aprendido de fotos: compruébalo con tu cámara** en
Tipos de tarjeta: antes de la prueba, escanea con él unas cuantas tarjetas marcadas en la Mesa de
escaneo, y vuelve a enseñarlo con imágenes de la cámara si muchas filas van a una persona. Se
sigue leyendo con ayuda en todo caso, así que un ajuste un poco desviado significa más tarjetas
que revisar, nunca una puntuación errónea guardada.

Las fotos de tarjetas pueden mostrar nombres de pilotos. Tapa o borra los nombres antes de hacer
o enviar una foto siempre que puedas.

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

## Confiar en un tipo de tarjeta <a id="trusting-a-card-type"></a>

Un tipo de tarjeta configurado en este portátil, o importado, empieza con una persona confirmando
cada tarjeta. En la Mesa de escaneo, tScore cuenta las tarjetas de ese tipo confirmadas seguidas
sin ningún cambio, cada una con todas sus filas leídas con claridad. Al llegar a 20, pregunta
**¿Confiar en …?**: elige **Confiar** para que sus tarjetas leídas con claridad se guarden solas
en este portátil cuando el [guardado automático](event-day.md#automatic-saving) esté activado,
como puede VIC 16 sections, o **Ahora no** para empezar la cuenta de nuevo. Una tarjeta que necesita
revisión, o que vuelves a leer, también empieza la cuenta de nuevo.

tScore nunca confía en un tipo de tarjeta por su cuenta. Los tipos de tarjeta marcados con
bolígrafo o tinta siguen confirmados por una persona hasta que se ajusten con tarjetas reales.
Volver a guardar el tipo de tarjeta (enseñado otra vez, o un archivo más nuevo) lo hace empezar de
nuevo.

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
type** (en inglés).

> [!TIP]
> Hasta que una versión incluya tu tipo de tarjeta, pasa el archivo `.tscore-card` directamente a
> otros clubes: pueden importarlo de la misma forma.
