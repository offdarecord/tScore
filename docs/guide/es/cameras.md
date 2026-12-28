<!-- translated-from: 82d3793a -->

# Cámaras, tapete y luz <a id="cameras-mat-and-light"></a>

Qué cámaras de documentos se han probado con tScore, el equipo que recomendamos y qué buscar al
comprar. Para montar la cámara, consulta [Primeros pasos](getting-started.md#what-you-need) y
[Ajuste de la cámara](#camera-setup) más abajo.

## Ajuste de la cámara <a id="camera-setup"></a>

Comprueba cada cámara una vez en cada portátil, en casa antes de la primera prueba: **Ajuste de
la cámara** en la pantalla de inicio. La mesa de escaneo también lo ofrece, encima de la vista de
la cámara, para una cámara que no se ha comprobado (**Comprobar esta cámara**, o **Ahora no**).
Tarda unos minutos, en tres pasos:

1. **Tapete vacío.** Primero, evita que demasiada luz borre la imagen, como muestra la imagen en
   movimiento junto a los consejos: da sombra al tapete, pulsa el sol pequeño que hay encima de
   la cámara hasta que el tapete se vea negro en la imagen, y deja apagada la luz de la cámara.
   Después despeja el tapete. tScore comprueba que el tapete llena la vista, que es lo
   bastante oscuro (los agujeros se ven como el tapete a través de la tarjeta), que es mate y
   liso (sin zonas brillantes ni trama clara), y que está iluminado de forma uniforme (sin
   sombra). Un tapete negro cuenta como negro aunque el color de la cámara lo muestre azul
   oscuro o naranja; una tela azul oscuro o roja sigue sin pasar. Cuando la imagen tiene una
   dominante de color fuerte, tScore lo dice y ofrece **Devolver esta cámara a sus propios
   ajustes**: una dominante así suele ser un ajuste que quedó en la cámara de antes, como el
   balance de blancos en su valor más frío.
2. **Tarjeta en blanco.** Pon una tarjeta de puntuación en blanco sobre el tapete, en vertical
   como se leen las tarjetas en la mesa. tScore encuentra la tarjeta y mide lo que muestra la
   cámara: lo oscura que se ve la columna negra frente al papel, lo oscuro que se ve el tapete
   frente al papel, la longitud de la tarjeta en píxeles, la nitidez de la imagen y los reflejos.
   También busca papel saturado (blanco puro) y una sombra sobre la tarjeta. Después, si la
   cámara lo permite, **tScore ajusta la cámara**: prueba el tamaño de imagen, la exposición, el
   brillo, el contraste, la nitidez y el balance de blancos de la cámara, y se queda con los
   ajustes que muestran la columna más oscura frente al papel y la tarjeta más nítida. Cada
   ajuste se juzga con varias imágenes, y solo se conserva si es claramente mejor que el de la
   propia cámara; una cámara nunca queda peor de lo que empezó. Puede tardar uno o dos
   minutos: no muevas la tarjeta. Una barra muestra cuánto lleva, y las palabras de debajo dicen
   qué se está probando. El balance de blancos se juzga
   por lo neutro que se ve el papel de la tarjeta. Cuando varios ajustes leen la tarjeta igual
   de bien, tScore se queda con la exposición y el balance de blancos automáticos (siguen la
   luz a lo largo del día), un valor alejado del extremo del rango de cada control y el tamaño
   de imagen más grande. Entre dos exposiciones fijas que muestran la columna claramente oscura,
   se queda con la más corta: una exposición corta congela una cámara que se balancea con el
   viento en vez de emborronar la imagen. Si se queda con una exposición fija, dice
   **Exposición fijada para esta luz**: vuelve a comprobar si cambia la luz, por ejemplo al
   aire libre o en otra sala. Una
   cámara que enfoca sola conserva su enfoque automático. Solo a una sin enfoque automático se
   le ajusta la distancia de enfoque, despacio y con precisión. Una cámara sin ajustes que
   tScore pueda cambiar recibe consejos en su lugar: qué ajustes de cámara de Windows cambiar
   (Configuración, Bluetooth y dispositivos, Cámaras), como subir el Contraste. Cuando el ajuste
   deja el brillo en el extremo de su rango, tScore lo dice: algunas cámaras tienen sus propios
   botones de brillo, aparte del brillo que ajustan tScore y Windows, y si las tarjetas siguen
   saliendo demasiado claras (o demasiado oscuras), pulsa el botón **−** (o **+**) de la propia
   cámara.
3. **Tarjeta de prueba.** Imprime la tarjeta de prueba de tScore (**Guardar la tarjeta de prueba
   (PDF)…**) a tamaño real (100 %, no "Ajustar a la página"), recórtala por las marcas de las
   esquinas y ponla sobre el tapete, con la cabecera arriba. Sus puntos negros hacen de agujeros
   perforados, uno en cada zona, así que no hace falta perforar. O perfora una tarjeta VIC 16 en
   blanco con el dibujo que se muestra. tScore la lee y muestra cada fila como correcta o
   incorrecta. La tarjeta de prueba impresa también tiene una etiqueta de piloto arriba, con un
   código QR y el número 123, y tScore dice si leyó cada uno, igual que la mesa de escaneo lee
   las etiquetas de los pilotos. Eso es solo un consejo: solo las filas deciden si el paso pasa
   o no. Si la etiqueta no se lee, con esta cámara puede que haya que escribir el piloto en las
   etiquetas de los pilotos; comprueba que no haya reflejos en la etiqueta y que la imagen sea
   nítida.

![La tarjeta de prueba de tScore: una tarjeta VIC 16 con un punto negro en cada zona, y una etiqueta de piloto con un código QR y el número 123](../images/test-card.svg)

Los umbrales son los límites de lo que maneja el lector de tScore, tal como los mide su banco de
pruebas de cámaras, así que cambian cuando el lector mejora; la comprobación muestra cada medida
junto a su umbral. Una cámara no pasa, con el motivo, cuando:

| Medida                              | No pasa cuando                                                              |
| ----------------------------------- | --------------------------------------------------------------------------- |
| Columna ÷ papel                     | la columna negra se ve demasiado gris para que el lector la encuentre       |
| Tapete ÷ papel                      | el tapete es demasiado claro frente al papel (un tapete gris medio no pasa) |
| Longitud de la tarjeta en la imagen | la tarjeta es demasiado pequeña (menos de unos 260 píxeles de largo)        |
| Nitidez (bordes de la columna)      | la imagen está borrosa (unos 2 píxeles de desenfoque o más)                 |
| Reflejos                            | un punto brillante en la tarjeta, o reflejos sobre la columna negra         |
| Blanco saturado                     | parte del papel se ve blanco puro                                           |

Una sombra sobre la tarjeta hace que no pase si el lector no puede leer a través de un borde de
sombra marcado; cuando sí puede, la comprobación señala la sombra sin hacer fallar el paso,
porque una luz uniforme sigue siendo más segura. Una medida a menos del 15 % de su límite
sigue pasando, marcada **Pasa, cerca del límite**.

El resultado y los ajustes elegidos se guardan para esa cámara en ese portátil (por su nombre y
su id USB). En cuanto pasa el paso de la tarjeta en blanco, los ajustes que eligió se aplican
cada vez que se elige la cámara, también después de reiniciar tScore, aunque luego falle el paso
del tapete vacío o el de la tarjeta de prueba: ninguno de los dos tiene que ver con la nitidez,
el contraste o el color de la imagen. Si el paso de la tarjeta en blanco no pasa, no cambia nada:
la cámara se queda con sus propios ajustes. El resultado y la tabla **Cámaras comprobadas en este
portátil** dicen qué paso no pasó y por qué, por ejemplo "No pasada: tapete vacío (parte de la
vista no está sobre el tapete)". La mesa de escaneo dice bajo la cámara si la comprobación pasó
y, si no, qué paso falló, como "la tarjeta en blanco estaba borrosa", con **Comprobar otra vez**
al lado. Cuando los ajustes se aplican pero un paso posterior falló, dice las dos cosas, como
"Cámara ajustada el 8 dic 2026; comprobación no pasada: la tarjeta de prueba no se leyó bien".
**Descartar** oculta esa línea para esa cámara en ese portátil hasta que se vuelva a comprobar
(el resultado sigue en la tabla del Ajuste de la cámara), y **Ahora no** en la oferta de
comprobar una cámara se recuerda de la misma manera.

La cámara se elige una sola vez en cada portátil. La elijas en la pantalla que la elijas (el Ajuste
de la cámara, la mesa de escaneo, la Revisión previa o al configurar un tipo de tarjeta), las
demás empiezan con ella, con su giro y sus ajustes.

**Devolver esta cámara a sus propios ajustes**, junto al nombre de la cámara en el Ajuste de la
cámara, borra su comprobación y sus ajustes y vuelve a activar su enfoque automático, su
exposición automática y su balance de blancos automático. Saltárselo no es problema: la mesa
sigue funcionando, y las tarjetas dudosas siguen yendo a la Cola de revisión.

### Cuando la luz cambia durante el día <a id="when-the-light-changes-during-the-day"></a>

La luz sobre el tapete cambia a lo largo de una prueba: el sol se mueve sobre una carpa, pasan
nubes, se enciende una lámpara. Con **Ajustar la cámara a la luz** activado (en la sección
Cámara de la mesa de escaneo, activado por defecto), tScore vigila el papel, el tapete y la
columna en cada tarjeta que lee. Cuando las últimas tarjetas han salido seguidas demasiado
claras o demasiado oscuras, cambia un poco la compensación de exposición de la cámara (o su
brillo), solo entre tarjetas y con el tapete despejado, y lo dice bajo la cámara, por ejemplo
**Brillo de la cámara ajustado a la luz (−8)**. Cada cambio queda en el registro.

Si el papel sale tan claro que queda quemado en blanco, tScore no espera: basta una tarjeta así
para bajar un paso. Si hay una tarjeta que no se puede leer por eso, tScore baja la cámara con la
tarjeta todavía en el tapete, más o menos un paso por segundo, hasta que se lee. Deja la tarjeta
donde está.

Cuando el control de tScore ya está en el extremo de su rango, pide el botón de la propia
cámara: **Las tarjetas salen demasiado claras, y tScore no puede bajar más esta cámara. Pulsa el
botón de brillo − de la propia cámara.** Desactivar el interruptor devuelve la cámara a como la
encontró la mesa, tal como la dejó el Ajuste de la cámara. Nada de esto cambia cómo se lee una
tarjeta: cada tarjeta se sigue leyendo frente a su propio papel, y las filas dudosas siguen
yendo a la Cola de revisión.

### Reflejos de la luz de la propia cámara <a id="glare-from-the-cameras-own-light"></a>

Empieza con la luz de la cámara **apagada**, y enciéndela solo si la imagen sale demasiado oscura
o desigual. La luz está casi justo encima de la tarjeta, así que puede reflejarse hacia la cámara
como una mancha gris, sobre todo en la columna negra. Señales de ello: un resplandor claro cerca
del centro de la imagen, o zonas que van a revisión una y otra vez en tarjetas bien perforadas.

Prueba esto en orden, con la misma tarjeta cada vez:

1. Apaga la luz de la cámara.
2. Si ahora la imagen sale demasiado oscura, sube el brillo: repite el **Ajuste de la cámara**.
3. Apaga una luz del techo que esté justo encima del tapete, o gira la mesa para que una ventana
   luminosa no se refleje en la tarjeta.

## Cámaras probadas <a id="tested-cameras"></a>

Probadas con tarjetas perforadas reales sobre un tapete negro, en la mesa de escaneo.

| Cámara          | tScore | Resultado                                                                                                                                                                                                                                                                                                                                                                       | Ajustes necesarios          |
| --------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| INSWAN INS-1    | 0.9.0  | **Lee.** La columna negra se ve oscura (más o menos una cuarta parte del brillo del papel).                                                                                                                                                                                                                                                                                     | Ninguno                     |
| Gawervan KB-700 | 0.9.0  | **No lee: no encuentra tarjetas.** Muestra la columna negra gris parduzca (unas 0,6 veces el brillo del papel) y añade una fina textura de panal. tScore no encuentra la columna.                                                                                                                                                                                               | Aún no se han encontrado    |
| Gawervan KB-700 | 0.9.3  | **Lee.** Probada con tarjetas perforadas reales.                                                                                                                                                                                                                                                                                                                                | Su propio botón de brillo − |
| INSWAN INS-1    | 0.9.3  | **Lee, después de pulsar el botón de brillo − de la propia cámara.** Tiene dos controles de brillo que se suman: sus propios botones (tScore y Windows no pueden verlos ni ajustarlos) y el control deslizante de Brillo de Windows, que ajusta tScore. El Ajuste de la cámara dejó el brillo de Windows en el mínimo de su rango, así que solo los botones podían bajarlo más. | Su propio botón de brillo − |

Una cámara que no lee nunca da puntuaciones erróneas: las tarjetas se quedan sin leer, y las
escribes en **Entrada manual**. Desde tScore 0.9.1 el lector juzga la columna frente al propio
papel de la tarjeta ([#275](https://github.com/offdarecord/tScore/issues/275)), así que las
cámaras que la muestran gris leen: la KB-700 lee con tScore 0.9.3.

Las dos cámaras probadas son buena compra. Cada una tiene un **botón de brillo** arriba y una **luz
LED** que empieza apagada. Al conectarla, pulsa su botón de brillo hasta que las tarjetas no salgan
sobreexpuestas: el **Ajuste de la cámara** muestra cuándo está bien. Enciende la luz si hay poca luz
o es desigual; las dos leen tarjetas con la luz encendida o apagada. El cuello más firme de la
KB-700 aguanta mejor el viento; la INS-1 va bien en una mesa a cubierto. Dónde comprarlas, y
cámaras que deberían funcionar pero aún no se han probado: [Hardware recomendado](https://offdarecord.github.io/tScore/hardware.html) en la web
de tScore (en inglés).

> [!TIP]
> ¿Has probado otra cámara? Cuéntanos cómo fue
> ([abre una incidencia](https://github.com/offdarecord/tScore/issues/new), en inglés): la marca
> y el modelo de la cámara, la versión de tScore y si se leyeron las tarjetas. Lo que más ayuda
> son fotos de tarjetas en blanco o perforadas de prueba sin nombres (consulta las
> [capturas reales](https://github.com/offdarecord/tScore/tree/main/fixtures/cards/captures)).

## Equipo recomendado <a id="recommended-kit"></a>

- **Cámara:** una cámara de documentos USB sobre un soporte rígido, como en
  [Elegir una cámara de documentos](getting-started.md#choosing-a-document-camera). Mejor una de
  la lista de probadas que lea.
- **Tapete:** una lámina de goma EVA negra **mate** o una cartulina negra, A4 o más grande.
  Sirve cualquier tapete mate **más oscuro que un gris medio oscuro**: en la imagen de la cámara,
  el tapete no debe verse más que una cuarta parte de claro que el papel blanco de la tarjeta.
  Gris marengo, azul marino, verde oscuro y marrón oscuro sirven; un tapete gris medio es
  demasiado claro, porque los agujeros ya no destacan. Que no brille ni tenga dibujo.
- **Luz:** **luz difusa y uniforme** desde más de un lado: la luz LED propia de la cámara, o una
  lámpara a cada lado. **No una sola lámpara encima**: una sola luz encima o detrás de ti proyecta
  sobre la tarjeta una sombra de borde marcado de tu cabeza, tu mano o la cámara. En el banco de
  pruebas, una sombra marcada sobre la tarjeta manda a revisión más o menos la mitad de sus filas,
  sea su borde suave o nítido; una caída suave de luz a lo largo de la tarjeta no es problema.
  **Nada brillante**: un tapete brillante, tarjetas plastificadas o satinadas y una mesa
  brillante reflejan la luz. Un reflejo tenue no es problema; un reflejo más fuerte sobre los
  agujeros manda filas a revisión. La columna negra de la tarjeta VIC es brillante de por sí, así
  que bajo la luz de la cámara suele verse una franja gris de reflejo sobre ella: es normal, y
  tScore encuentra y lee la tarjeta igualmente.

## Qué buscar al comprar <a id="what-to-look-for-when-buying"></a>

El banco de pruebas de tScore somete tarjetas dibujadas a lo que las cámaras hacen a su imagen.
Con tScore 0.9.1, en ese banco:

- **Negros que se vean negros.** La columna se lee cuando se ve hasta unas 0,8 veces el brillo
  del papel, así que leen las cámaras que "levantan" los negros a gris (como la KB-700). Más
  oscuro sigue siendo más seguro: mira una tarjeta negra en las fotos de muestra de la tienda o
  del vendedor.
- **Bastante nítida.** Las tarjetas se leen con un ligero desenfoque (unos 1,5 píxeles), pero no
  con un enfoque suave. Un enfoque automático que se estabilice, o un enfoque fijo ajustado para
  la mesa.
- **Bastante grande en la imagen.** Una tarjeta se leyó con apenas unos 260 píxeles de largo,
  pero más grande es más seguro: Full HD (1920 × 1080) o mejor, con la tarjeta ocupando buena
  parte de la vista.
- **Ajustes de imagen que puedas cambiar** en Windows (Configuración, Bluetooth y dispositivos,
  Cámaras): contraste, nitidez y brillo. En el banco, un enfoque fuerte manda a revisión una
  tercera parte de las filas.
- **Poco o ningún procesado "HDR" o "WDR"**, o una forma de desactivarlo: aclara las zonas
  oscuras, incluida la columna.
- **Una luz difusa:** una luz integrada que reparta su luz, no un punto brillante desnudo sobre
  la tarjeta.

Lo que el banco muestra que las cámaras suelen aguantar: dominantes de color, ruido normal,
compresión JPEG, la tarjeta girada hasta unos 35° y la cámara un poco inclinada.
