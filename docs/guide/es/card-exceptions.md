<!-- translated-from: 1b1b8c65 -->

# Excepciones de tarjeta <a id="card-exceptions"></a>

La mayoría de las tarjetas son sencillas: una perforación en cada zona y una etiqueta cuyo código
QR se lee. Esta página explica qué hace tScore con todas las demás: una corrección, una zona no
hecha, una perforación rota, una etiqueta que no se lee, una tarjeta escaneada dos veces. Es una
buena página para enseñar a la directiva del club.

tScore sigue una regla: **una puntuación errónea guardada sin que nadie la mire es el peor error
que puede cometer, y una tarjeta que hay que mirar cuesta unos segundos.** Así que, siempre que
tScore no está seguro, decide una persona. Nunca adivina.

## Quién guarda una tarjeta <a id="who-saves-a-card"></a>

Por defecto, una persona guarda cada tarjeta: tScore muestra lo que ha leído y no se guarda nada
hasta que alguien pulsa **Guardar esta lectura** (Intro).

Una tarjeta solo se guarda sola cuando se cumple todo esto:

- la mesa ha activado el [guardado automático](event-day.md#automatic-saving) para la prueba
  (está desactivado en cada prueba nueva);
- cada zona que hace el piloto se lee con claridad, sin nada perforado después de la última;
- la tarjeta tiene tantas filas como su tipo de tarjeta;
- el piloto salió del código QR de la etiqueta, o se escribió a mano.

Es igual para cualquier tipo de tarjeta: incluido, enseñado o importado, perforado o marcado con
bolígrafo. Todo lo demás espera a una persona, sea cual sea el ajuste.

## Leer una fila <a id="reading-a-row"></a>

Cada fila de la tarjeta se lee por separado. La imagen muestra filas inventadas de una tarjeta
VIC 16 (puntuaciones 0, 1, 2, 3 y 5, a cada lado de la columna negra de zonas) y lo que tScore
saca de cada una:

![Once filas de tarjeta inventadas, de la A a la K, cada una con una flecha hacia una insignia: un visto verde con la puntuación leída, un recuadro ámbar discontinuo con una puntuación probable, o un signo de interrogación rojo para que decida una persona](../images/card-row-exceptions.svg)

- **Visto verde**: leída con claridad.
- **Recuadro ámbar con un triángulo**: probable. La puntuación probable aparece en ámbar para que
  una persona la compruebe con la tarjeta y la confirme con Intro. Nunca se guarda sola. Si otra zona de la tarjeta tiene una interrogación
  roja, la puntuación en ámbar se sigue viendo, pero Intro envía la tarjeta a la Cola de revisión,
  donde una persona elige las dos.
- **Interrogación roja**: decide una persona. Pulsa Intro para enviar la tarjeta a la
  [Cola de revisión](event-day.md#review-queue) con su foto.

|     | En la tarjeta                                                                                                                                   | Qué hace tScore                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | Una perforación                                                                                                                                 | Lee esa puntuación.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| B   | Todas las perforaciones menos una: la forma en que el comisario corrige un error                                                                | Lee la única puntuación sin perforar. Un tipo de tarjeta cuyos comisarios no corrigen así lo lee como más de una marca; todos los tipos incluidos en tScore corrigen así.                                                                                                                                                                                                                                                                    |
| C   | Dos o tres perforaciones                                                                                                                        | **Más de una marca**: decide una persona. tScore nunca elige una.                                                                                                                                                                                                                                                                                                                                                                            |
| D   | Todas perforadas                                                                                                                                | **Más de una marca**: decide una persona.                                                                                                                                                                                                                                                                                                                                                                                                    |
| E   | Ninguna perforación, normalmente una zona no hecha                                                                                              | **Sin marca**: decide una persona. En una tarjeta perforada, una perforación en cualquier parte de la fila la hace **No clara**, o se lee como esa puntuación si es una perforación entera claramente en un número. Una zona no hecha nunca se puntúa sola. Cuando todas las zonas dudosas de la tarjeta están sin marca, la mesa ofrece **Puntuar las zonas … como no hechas: 5** (tecla **5**), y una persona lo elige o envía la tarjeta. |
| F   | Una perforación rota o a medio hacer, o demasiado lejos de su número, con el resto de la fila en blanco                                         | **Probable**: la puntuación probable, para que una persona la confirme. Solo se ofrece cuando una puntuación destaca con claridad y el resto de la fila está en blanco.                                                                                                                                                                                                                                                                      |
| G   | Una perforación entre dos puntuaciones                                                                                                          | **No clara**: decide una persona.                                                                                                                                                                                                                                                                                                                                                                                                            |
| H   | Una perforación y, a su lado, una marca débil o a medio hacer                                                                                   | **No clara**: decide una persona. Una mancha muy leve se ignora, porque cada casilla se compara con la tarjeta en blanco.                                                                                                                                                                                                                                                                                                                    |
| I   | Una media luna perforada en el borde de la tarjeta (0 a la izquierda, 5 a la derecha), sin otra marca en la fila                                | **Probable**: una persona la confirma. La mesa también dice **Leída de una media luna en el borde de la tarjeta**.                                                                                                                                                                                                                                                                                                                           |
| J   | El borde de la tarjeta roto, mordido o doblado junto a una fila                                                                                 | **Borde de la tarjeta dañado**: decide una persona. Un daño nunca se lee como puntuación.                                                                                                                                                                                                                                                                                                                                                    |
| K   | Una tarjeta marcada con bolígrafo: tinta sobre una puntuación, un círculo alrededor, un trazo que la cruza, o un agujero hecho con el bolígrafo | Se lee igual que una tarjeta perforada. Un círculo poco claro, o que rodea dos puntuaciones, va a una persona.                                                                                                                                                                                                                                                                                                                               |

En una prueba con [dos vueltas en una tarjeta](event-day.md#two-laps-on-one-card), una fila de la
vuelta 1 con dos perforaciones y la fila de la misma zona en la vuelta 2 sin ninguna se lee como
la perforación de la vuelta 2 en la fila de la vuelta 1: una persona decide las dos mirando la
tarjeta.

En una tarjeta VIC 16, los comisarios suelen perforar un 1 o un 2 pegado a la columna negra de
zonas. tScore busca la perforación también ahí y la lee como esa puntuación cuando es la única de la
fila. Una fila con otra perforación sigue pasando a una persona.

La cámara toma varias imágenes de cada tarjeta mientras está quieta. Si no coinciden en una zona
(la tarjeta se movió, o la luz parpadeó), esa zona va a una persona.

## Encontrar al piloto <a id="finding-the-rider"></a>

| Situación                                                                                                 | Qué hace tScore                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El código QR de la etiqueta se lee                                                                        | El piloto, el día y la vuelta salen del código QR.                                                                                                                                                                                                          |
| El código QR no se lee (reflejos, un pliegue, una mancha)                                                 | tScore lee el número grande impreso en la etiqueta, y la vuelta que lo sigue, y pregunta **¿Es esta la tarjeta de 26 · Alex Marsh, vuelta 2?** La tarjeta nunca se guarda sola. Solo sugiere un piloto de esta prueba, y solo cuando cada cifra está clara. |
| El número se lee pero la vuelta impresa no                                                                | tScore toma la siguiente vuelta que falta y dice en ámbar: **La vuelta de la etiqueta no se leyó: compruébala.** Cámbiala con **L**.                                                                                                                        |
| Sin etiqueta, nada de la etiqueta se lee, o una etiqueta de otra prueba                                   | **Sin etiqueta**: escribe el dorsal o el nombre del piloto.                                                                                                                                                                                                 |
| El piloto no está en la lista de inscritos, está marcado DNS, o su categoría no hace ese día o esa vuelta | No se guarda. La mesa dice por qué. Usa Entrada manual si la tarjeta es correcta.                                                                                                                                                                           |
| Esa vuelta ya está guardada                                                                               | **Ya guardada**, con otro pitido. No se guarda nada. Si la lectura coincide, retira la tarjeta; si no, se marcan las zonas que difieren. Intro nunca reemplaza una tarjeta guardada: es una elección aparte, que queda en el historial de la tarjeta.       |

## Cuando el problema es la propia tarjeta <a id="when-the-card-itself-is-a-problem"></a>

| Situación                                                                    | Qué hace tScore                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dos tarjetas, o dos etiquetas, en la imagen                                  | **Una tarjeta cada vez**. No se lee ninguna, así que una tarjeta nunca se guarda con la etiqueta de otra.                                                                                                        |
| La tarjeta está inclinada, cortada, demasiado pequeña en la imagen o borrosa | La mesa dice qué corregir. A los pocos segundos se guarda la foto. Si la etiqueta se leyó, la tarjeta va a la Cola de revisión como **No se pudo leer: entrar a mano**; si no, escribe el piloto y envíala allí. |
| Un tipo de tarjeta que esta prueba no acepta                                 | **Una tarjeta que tScore no reconoce**. Configura el tipo de tarjeta, o escribe la tarjeta en Entrada manual.                                                                                                    |
| Una perforación después de la última zona de la categoría                    | La tarjeta va a una persona: **Perforada más allá de las zonas de la categoría**. Revisa la tarjeta y la categoría del piloto.                                                                                   |
| La tarjeta tiene menos filas que las zonas de la categoría                   | Las zonas que no tiene se dejan para una persona, nunca se puntúan.                                                                                                                                              |

Cada tarjeta guardada desde la Mesa de escaneo conserva su foto, se haya guardado como se haya
guardado, y cada cambio que una persona haga después queda en el historial de la tarjeta y en el
registro de auditoría, con un motivo.
