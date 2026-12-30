<!-- translated-from: ee68c645 -->

# Resultados <a id="results"></a>

[▶ Vídeo: Revisar y compartir los resultados](https://youtu.be/cGECzBAWNVk)
(menos de 2 minutos, en inglés, en YouTube: necesita internet).

**Resultados** muestra cada categoría en su propia pestaña, calculada a partir de todas las
tarjetas recibidas hasta el momento. Se actualiza al guardar las tarjetas, así que puedes verla
completarse durante el día.

## Provisionales y definitivos <a id="provisional-and-final"></a>

Mientras falte alguna tarjeta o haya alguna puntuación sin decidir, los resultados son
**provisionales**. La parte superior de la pantalla dice lo que falta (por ejemplo "Faltan 2
tarjetas. Las posiciones pueden cambiar."): elige **Ver lo que falta** para ver la lista. Los
pilotos a los que les falta una vuelta lo indican en su fila.

Cuando han llegado todas las tarjetas, dice **Todas las tarjetas han llegado**. Revisa los
resultados y después [márcalos como definitivos](#mark-results-final) antes de guardarlos para
compartirlos.

## Clasificación y empates <a id="ranking-and-ties"></a>

Dentro de cada categoría:

1. Primero se clasifican los pilotos que **compiten**, después los pilotos **Sin premio** (NA),
   clasificados entre ellos, y después los pilotos **no competitivos** (NC), que aparecen solo
   con sus recuentos.
2. Gana el total más bajo (el más alto, en un trial de puertas). Las penalizaciones están
   incluidas en el total.
3. Los empates se deshacen por más ceros (0), después por más 1, 2 y 3, y después por menos 5.
   En un trial de puertas se deshacen por más 11, después más 10, y así hasta los 1. La línea
   bajo cada tabla indica la regla de esta prueba.
4. Los pilotos que siguen empatados después de todo eso comparten el puesto, salvo en el podio:
   entonces lo decide un desempate en zona (vea [Desempates en zona](#ride-offs)).

Un puesto decidido por desempate (pilotos con el mismo total, separados por el paso 3) lleva un asterisco, como **2.º\***, en el PDF y en los resultados
en directo. Bajo la tabla de cada categoría, el PDF explica cómo se decidió cada desempate, por
ejemplo "2.º y 3.º empataron a 14: 2.º tuvo más 0 (9 a 7)." Se muestra en cuanto todos los
pilotos del empate tienen todas sus tarjetas, sin esperar a marcar los resultados como definitivos.
Los pilotos que comparten puesto
mantienen el **=** y no llevan asterisco.

Mientras los resultados son provisionales, primero van los pilotos con todas las tarjetas. Les
siguen los pilotos con algunas tarjetas, ordenados por vueltas recibidas (más vueltas delante),
después por total y por los mismos desempates. Los pilotos que aún no tienen ninguna tarjeta no
ocupan puesto: aparecen por dorsal después de todos los que tienen puntuación, marcados **Aún sin
tarjeta**. Después, los pilotos DNF (no terminó): los que dieron al menos una vuelta van antes
que los que no tienen ninguna tarjeta, y cada grupo se ordena por más ceros, luego más 1, 2 y 3,
luego menos 5 (no por total, porque no dieron todas las vueltas). Los pilotos DNS (no salió) van al
final. En una prueba de varios días, un
piloto que no terminó algún día aparece con los pilotos DNF y no tiene puesto en la general, pero
sus puntuaciones de todos los días se siguen mostrando (ver [DNF y DNS](event-day.md#dnf-and-dns));
la tabla indica qué días, p. ej. "DNF día 1".

Un piloto inscrito en una segunda categoría aparece en las dos, marcado "También en".

## Guardar los resultados para compartirlos <a id="saving-results-to-share"></a>

Elige **Guardar resultados… (Ctrl+S)** (**Cmd+S** en un Mac). Guarda todo lo necesario para
compartir los resultados en una carpeta, de una vez: pulsa **Intro** (**Guardar todo**).

```text
DEMO1 resultados 2027-02-06\
  DEMO1 resultados 2027-02-06.pdf
  DEMO1 resumen de resultados 2027-02-06.pdf
  DEMO1 hojas de piloto 2027-02-06.pdf
  Hojas de piloto\
  HTML\
  Imágenes\
  CSV\
```

En la carpeta van el PDF de resultados completos, el PDF de resumen y las hojas de todos los
pilotos en un PDF para imprimir; en la subcarpeta **Hojas de piloto**, un PDF por piloto ("004
Sam Example.pdf"), y en la subcarpeta **CSV**, los archivos CSV y el archivo de resultados. Los
nombres de archivos y carpetas siguen el idioma de los resultados.

La carpeta está dentro de la carpeta `exports` de la prueba; **Cambiar…** guarda en otro sitio,
como una memoria USB. El diálogo muestra qué se guardará y cuántas hojas de piloto. Al volver a
guardar se reemplazan los archivos que tScore escribió allí la última vez, así que la hoja
antigua de un piloto retirado no se queda; los archivos que pongas tú no se tocan. Una prueba
grande tarda un poco: **Guardar todo** se convierte en una barra que muestra cuánto lleva y cuánto
falta más o menos, y **Detener** conserva lo ya escrito. Después, el mismo botón es **Abrir
carpeta**: pulsa **Intro** otra vez para ver los archivos, o **Esc** para cerrar la ventana.

Los resultados provisionales llevan **PROVISIONALES** arriba con lo que falta; los definitivos
dicen **DEFINITIVOS** y van a una carpeta propia ("DEMO1 resultados FINAL 2027-02-06" y, tras
una corrección, "… FINAL rev 2 …"), así que guardar unos provisionales nunca sobrescribe unos
definitivos.

**Elegir qué guardar** muestra una casilla para cada archivo. Desmarca lo que no necesites y
luego **Guardar lo elegido**; tScore recuerda la elección para esta prueba, y **Marcar todo**
vuelve a marcarlo todo.

El PDF muestra la puntuación de cada zona. Cada piloto tiene un bloque, una línea por vuelta
(**V1**, **V2**…, o **D1 V1**… en una prueba de varios días), con el total de la vuelta en negrita y
el total del día junto a las vueltas de un piloto de varios días (**DNF** un día que no terminó). Un
cero (0) va en gris y un 5 en negrita. Una zona anulada para la categoría muestra "-", con una nota
bajo la categoría, y una vuelta cuya tarjeta aún no ha llegado dice **Aún sin tarjeta**. La moto
del piloto se imprime bajo su nombre. Su dorsal no, ni tampoco su club, ni en los resultados ni en
la pantalla Resultados (la hoja de cada piloto sí lo lleva): una lista de inscritos da a cada piloto un solo club, a menudo no el suyo. El CSV y el
archivo de resultados sí lo incluyen. El bloque de un piloto nunca se
parte entre dos páginas, así que habrá más páginas que en una hoja solo con totales.

Bajo el nombre de cada categoría, una línea cuenta sus pilotos: cuántos están **inscritos**,
cuántos **salieron** (entregaron una tarjeta o están marcados DNF), los **abandonos**, cuántos
**terminaron** cada vuelta y cuántos están **clasificados**, con los pilotos Sin premio o no
competitivos que terminaron sin clasificarse entre paréntesis, p. ej. «12 inscritos · 11 salieron
· 1 abandono · 10 terminaron · 9 clasificados (1 Sin premio)». En resultados provisionales dice
también cuántos están **aún en carrera** (con una tarjeta entregada, pero no todas las vueltas).

Hay dos PDF de resultados. Los **resultados completos** imprimen la puntuación de cada
zona, como arriba. El **resumen** imprime una línea por piloto: el total de cada vuelta, las
penalizaciones, el total y el recuento de cada puntuación, con los mismos títulos de categoría,
puestos y notas. Una categoría ocupa mucho menos papel, ideal para el tablón y la entrega de
premios.

La carpeta **CSV** tiene dos archivos CSV: el resumen (una fila por piloto, con los totales de
cada vuelta y, en una prueba de varios días, los días que un piloto DNF no terminó, p. ej. "DNF
día 1") y un "… sections.csv" con una fila por piloto y vuelta y la puntuación de cada zona.
Ninguno lleva dorsales.

A su lado, el **archivo de resultados** (`.json`) guarda los resultados en el
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (un archivo `.json`),
el formato abierto que leen las webs de resultados: la página **Results** de Entry Place lo acepta
tal cual. Tiene los mismos resultados que el PDF, con la puntuación de cada zona, las
penalizaciones y por qué se desempató a los pilotos igualados. Como el PDF, nunca lleva números
de licencia, y de un piloto no competitivo solo lleva sus recuentos. Cada revisión final va
numerada en el archivo, así que una web reemplaza la anterior.

La carpeta **HTML** tiene los resultados completos y el resumen en una página cada uno, para
enviar por WhatsApp, Facebook o correo. Cada uno es un solo archivo que se abre en el navegador de
cualquier móvil sin internet: los logotipos van dentro, no carga ni ejecuta nada, y una categoría
ancha se desplaza de lado en vez de encogerse. Los enlaces de arriba llevan a cada categoría.

La carpeta **Imágenes** tiene una imagen por categoría ("DEMO1 resultados 2027-02-06 Trial
2.png"), con el formato de resumen, lo bastante grande para leerla en el móvil, con el nombre y la
fecha de la prueba y PROVISIONALES o DEFINITIVOS. Una imagen se ve directamente en el chat, sin
abrir ningún PDF. Una categoría con más de 20 pilotos ocupa dos o más imágenes ("… Trial 2 (2 de
2).png").

Las páginas y las imágenes tienen exactamente lo que tiene el PDF: un piloto no competitivo solo
lleva sus recuentos, y los apellidos juveniles siguen el interruptor de abajo.

Activa **Mostrar el apellido de los pilotos juveniles como inicial («Riley M.»)** para imprimir
"Riley M." en los pilotos de categorías juveniles. Solo cambia los archivos guardados: en este
portátil los resultados siempre muestran el nombre completo.

El encabezado de cada categoría empieza con un cuadrado pequeño del color de su línea, y la
nombra («Trial 1 · Línea verde · …»), así que el color se entiende también en una impresora en
blanco y negro. Cambia la línea de una categoría, o quita los colores, en la configuración de la
prueba (consulta [Configuración de la prueba](before-the-event.md#event-setup)). La pantalla
grande muestra el mismo cuadrado.

El PDF termina con un agradecimiento a los comisarios y oficiales cuando sus nombres están en
Configuración (consulta [Zonas y oficiales](before-the-event.md#sections-and-officials)).

## Hojas de piloto <a id="rider-score-sheets"></a>

Un piloto que quiera seguir sus propios resultados puede tener una **hoja de piloto**: una página
A4 con sus puntuaciones arriba y debajo la foto de cada una de sus tarjetas tomada en la mesa de
escaneo.

- **Un piloto:** elige **Hoja** en la fila del piloto. El diálogo muestra quién es, su puesto y
  cuántas tarjetas se han entregado; escribe otro dorsal para cambiar de piloto. **Guardar PDF…**
  (Intro) la guarda; luego **Abrir** para imprimirla.
- **Todos los pilotos:** **Guardar resultados…** guarda la hoja de cada piloto, un PDF por piloto
  en la carpeta **Hojas de piloto**, y además todas en un PDF (cada piloto en una página nueva)
  para imprimirlas de una vez. Los pilotos sin ninguna tarjeta entregada se omiten.

La hoja muestra las puntuaciones de cada zona en cada vuelta con los totales del día, el puesto
del piloto en su clase (y cuántos pilotos tienen puesto), el total y los ceros. Después van las
fotos de las tarjetas, enderezadas y nunca más grandes que el tamaño real. Uno o dos días caben
en una página: hasta 3 vueltas al día, los días van uno al lado del otro; a partir de 4 vueltas,
cada día tiene su propia fila. Una prueba de tres días ocupa dos páginas.

- Cuando una puntuación no coincide con lo que muestra la foto de la tarjeta, aparece recuadrada,
  con una línea debajo que explica por qué, para que la foto y la hoja nunca parezcan
  contradecirse: la cámara leyó una puntuación y la mesa la cambió, una zona sin perforación se
  puntuó (una zona no hecha puntuada con 5), más de una perforación se resolvió en una sola
  puntuación, o en una tarjeta con dos vueltas una perforación estaba en la fila de la otra vuelta.
- Corregir lo que se tecleó nunca aparece: una vuelta introducida en la entrada manual, o una
  tarjeta que la cámara no pudo leer, muestra solo sus puntuaciones finales. Cada cambio sigue
  guardado en el historial del evento.
- Una vuelta introducida a mano en la entrada manual no tiene foto, así que en su lugar hay un
  recuadro discontinuo.
- La hoja de un piloto no competitivo solo tiene sus recuentos, sin puntuaciones ni fotos, como
  en los resultados.
- El apellido de un piloto juvenil aparece como inicial («Riley M.») si está activado **Mostrar el
  apellido de los pilotos juveniles como inicial**, igual que en los resultados guardados.
- El nombre de la clase lleva el cuadrado del color de su línea y, por ejemplo, «Línea verde»,
  como en el PDF de resultados, salvo que los colores de línea estén desactivados en la
  configuración.
- Los logotipos del club y de la prueba van sobre el nombre de la prueba, y los de los
  patrocinadores al pie de la última página del piloto, con el crédito de tScore, como en el PDF
  de resultados.

> [!TIP]
> Imprime las hojas después de marcar los resultados como definitivos, o el puesto de un piloto
> puede no coincidir con el tablón.

## Notas en los resultados <a id="notes-on-the-results"></a>

Para decir algo sobre los resultados de una categoría, elige **Añadir una nota…** encima de ellos
(**Cambiar la nota…** cuando ya hay una). La nota se ve debajo de la categoría en esta pantalla. Se imprime en gris bajo el título de la categoría en el PDF, y en una línea **Notas** en el
CSV. Déjalo vacío si no quieres nota. No se muestra en la pantalla grande.

Cuando una categoría se [terminó antes](event-day.md#calling-an-event-early), tScore rellena la
nota, por ejemplo "Día 1 acortado de 4 vueltas a 3. La prueba se dio por terminada al final de la
vuelta 3 (tiempo, dom 29 nov, 13:42). Los resultados usan las vueltas 1–3 del día 1." Mientras no
la edites, se mantiene al día sola. Una vez editada, tScore conserva tu texto; si los datos
cambian después te lo dice, y **Usar el texto sugerido** recupera el texto de tScore.

**Cambiar la nota…** ofrece también:

- Desmarca **Mostrar «(acortada de 4)» en el título** para no poner la marca.
- **No es una prueba acortada (error de configuración)** quita de los resultados la marca, la
  nota y los datos de "acortada". **Marcar como terminada antes** los vuelve a poner.

Las notas se guardan con la prueba y sus copias de seguridad, y cada cambio queda registrado.
Los resultados definitivos conservan la nota tal como estaba al marcarlos como definitivos;
reábrelos para cambiarla.

## Resultados en directo en una pantalla grande <a id="live-scores-on-a-big-screen"></a>

Para una tele o un monitor conectado al portátil de la mesa (HDMI), para que pilotos y público
vean llegar las puntuaciones.

1. Conecta la tele y enciéndela.
2. En **Resultados**, elige **Mostrar resultados en directo**. Se abre a pantalla completa en la
   tele; la mesa sigue trabajando en la pantalla del portátil. Si tScore no encuentra la tele,
   abre una ventana: arrástrala a la tele y pulsa **F11** para ponerla a pantalla completa.
3. Déjala. Se actualiza al guardar las tarjetas y va pasando sola por las categorías, una página
   cada vez si una categoría no cabe.

Muestra de cada categoría el puesto, el dorsal y el nombre, un total por vuelta (**V1**, **V2**…
tantas vueltas como haga la categoría) y el total hasta el momento, marcado **PROVISIONALES**
hasta que los resultados sean definitivos. Una vuelta cuya tarjeta aún no ha llegado queda en
blanco. El día 2 o 3 de una prueba de varios días, cada día anterior aparece como un solo total
(**D1**, **D2**), luego una línea y luego las vueltas del día. Sigue las mismas reglas que el PDF:
apellidos de juveniles como inicial, y pilotos no competitivos solo con recuentos, nunca con total
de vuelta ni total. Los pilotos sin premio y no competitivos muestran **(Sin premio)** o **(No
competitivo)** junto al nombre, y quien no terminó, DNF en lugar del puesto. En una prueba de
varios días, un día anterior que no terminó dice DNF en su columna.
Un puesto decidido por desempate lleva un asterisco (**1\***) en cuanto todos los pilotos del empate tienen sus tarjetas,
y el título de la categoría dice "\* puesto decidido por desempate".

Para pasar la pantalla grande de pantalla completa a ventana, haz clic en ella y pulsa **F11**,
o haz doble clic. Un recordatorio aparece en su esquina al abrirse y cada vez que el ratón pasa
por encima, y luego se desvanece. **Cerrar resultados en directo** en Resultados la cierra, o la
✕ de la pantalla grande cuando no está a pantalla completa. **Esc** no hace nada en la pantalla
grande, así que una tecla pulsada sin querer no la cierra.

### Un mensaje en la pantalla grande <a id="a-message-on-the-big-screen"></a>

Sirve para los avisos, por ejemplo «Entrega de premios a las 15:30 en el club. ¡Gracias a todos los
comisarios!»

1. En **Resultados**, con la pantalla grande abierta, elige **Mensaje en pantalla** junto a
   **Cerrar resultados en directo**. Se despliega un recuadro.
2. Escribe el mensaje en **Mensaje en la pantalla grande**: una línea, hasta 90 caracteres.
3. Elige **Mostrar mensaje** (o pulsa **Intro**). En unos segundos aparece en una banda de color
   al pie de la pantalla grande, y se queda ahí mientras pasan las páginas. El recuadro dice
   **Se muestra ahora** y el mensaje.
4. Elige **Ocultar mensaje** para retirarlo. El texto sigue en el recuadro hasta que salgas de
   Resultados, así que **Mostrar mensaje** lo vuelve a poner.

Para cambiar el mensaje, escribe encima y elige otra vez **Mostrar mensaje**. Se guarda con la
prueba, así que vuelve si cierras la pantalla grande o reinicias tScore: ocúltalo cuando ya no
valga. No forma parte de los resultados, así que nunca sale en el PDF ni en los archivos
guardados, y puedes cambiarlo aunque los resultados sean definitivos.

## Desempates en zona <a id="ride-offs"></a>

Cuando todas las tarjetas han llegado y hay pilotos en un puesto del podio (1.º, 2.º o 3.º) que
siguen empatados tras todos los criterios de desempate (el mismo total y el mismo número de 0, 1,
2, 3 y 5), Resultados muestra un recuadro rojo **HACE FALTA UN DESEMPATE EN ZONA**. Sus filas
llevan la marca **Desempate**, igual que la pestaña de la categoría. Los pilotos con el mismo
total pero separados por los criterios de desempate no lo necesitan: se clasifican como siempre,
con un asterisco. Los pilotos empatados en el 4.º puesto o más abajo simplemente comparten el
puesto, por ejemplo «5.º=».

Haga el desempate en zona y luego elija **Anotar desempate en zona…** (o pulse **R**):

1. Con dos pilotos, elija quién ganó (pulse **1** o **2**). Con tres o más, póngalos en el orden
   en que terminaron con **Subir** y **Bajar**.
2. En **¿Cómo se decidió?**, escriba lo que pasó, por ejemplo «Desempate en la zona 3: el 21 hizo
   cero, el 24 hizo 2». Se guarda con el cambio en el historial de la prueba.
3. Elija **Guardar el desempate en zona** (o pulse **Intro**).

Los pilotos pasan entonces a sus puestos con un asterisco, como **2.º\*** y **3.º\***, y el PDF
explica que el puesto se decidió por desempate en zona. El desempate y su motivo aparecen bajo la
tabla de la categoría, con **Cambiar…** y **Deshacer**.

Si el club decide no hacerlo, elija **Dejar el puesto compartido…** e indique por qué. Los pilotos
mantienen el puesto compartido («2.º=»).

Los resultados no se pueden marcar como definitivos hasta que se anote cada desempate en zona o
el puesto quede compartido. Si se corrige una puntuación y los pilotos ya no están empatados, el
desempate deja de aplicarse; si quedan empatados otros pilotos, el recuadro rojo vuelve a pedirlo.

> [!TIP]
> Los resultados definitivos no pueden cambiar. Para anotar un desempate en zona después,
> reábralos primero con un motivo (vea [Reabrir para corregir algo](#reopen-to-correct-something)).

## Marcar los resultados como definitivos <a id="mark-results-final"></a>

Si alguna tarjeta pasó por la Cola de revisión, el recuadro **Todas las tarjetas han llegado** dice
cuántas. **Repasarlas** abre [las tarjetas ya revisadas](event-day.md#review-queue), por si alguien
quiere mirarlas antes.

Cuando los resultados estén revisados, elige **Marcar los resultados como definitivos…** y
después **Marcar como definitivos**. Así se crea una revisión numerada (revisión 1, y después 2
si se corrigen más tarde). Mientras los resultados son definitivos, no pueden cambiar tarjetas,
penalizaciones, pilotos ni configuración, así que nada puede mover un puesto por accidente.
Vuelve a guardar el PDF después: ahora dice DEFINITIVOS.

Los resultados definitivos se pueden seguir compartiendo:
[guarda la prueba como un solo archivo](backups.md#share-or-move-this-event) para el
responsable del campeonato o para otro club, sin necesidad de reabrirlos.

## Reabrir para corregir algo <a id="reopen-to-correct-something"></a>

Si aparece un error después de que los resultados sean definitivos:

1. Elige **Reabrir…**, di qué hay que corregir y elige **Reabrir los resultados**. El motivo
   queda registrado y se imprime en la revisión siguiente.
2. Haz la corrección (por ejemplo en [Entrada manual](event-day.md#correct-a-card)). tScore
   muestra qué puestos han cambiado desde la última revisión.
3. Vuelve a marcar los resultados como definitivos. Pasan a ser la revisión siguiente.

## Importar un archivo de resultados <a id="import-a-results-file"></a>

Los resultados de una prueba pasada, guardados en el
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (un archivo
`.json` cuyo protocolo es `trials-result/0.1`), pueden convertirse en una prueba de tScore, para
guardar, revisar e imprimir sus resultados a la manera de tScore. (¿No sabes si abrir, restaurar o
importar? Consulta [¿Abrir, restaurar o importar?](getting-started.md#open-restore-or-import).)

1. En la pantalla de inicio, elige **Importar un archivo de resultados…** y elige el archivo.
2. tScore crea con él una prueba nueva: sus días, categorías, vueltas y zonas, los pilotos, la
   puntuación de cada zona y las penalizaciones. Las tarjetas quedan marcadas como importadas.
3. Si están todas las puntuaciones, los resultados se marcan como definitivos. Después tScore
   enumera lo que ha dejado fuera (por ejemplo colores de recorrido, tiempos o puntos de
   campeonato) y cualquier piloto cuyo puesto o total en tScore difiera del archivo, como cuando
   la prueba usó un desempate que tScore no tiene.

No se puede importar un archivo que solo tenga totales o puestos, pruebas cronometradas,
equipos, o un piloto que terminó con una zona sin puntuar: tScore dice por qué, y no se guarda
nada.

## Cerrar la prueba <a id="closing-the-event"></a>

Cuando [Aún en el recorrido](event-day.md#still-on-course) muestra a todos localizados y los
resultados son definitivos, la prueba ha terminado. Vuelve con **← Todas las pruebas**: si algo
ha cambiado desde la última copia de seguridad, tScore hace una más al cerrarse la prueba.
Llévate a casa la memoria USB con la segunda copia.
