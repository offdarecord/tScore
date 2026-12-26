<!-- translated-from: cd85eabb -->

# Solución de problemas <a id="troubleshooting"></a>

Cuando tScore muestra un problema, el mensaje termina con un código como **TS-DB-003**. Elige
**Qué hacer** en el mensaje, o busca el código en [Códigos de error](errors.md).

## Problemas habituales <a id="common-problems"></a>

### No se encuentra el dorsal de un piloto <a id="a-riders-number-isnt-found"></a>

Comprueba el número de la tarjeta. Si se inscribió el mismo día, añádelo con **Inscripción
tardía…** en **Pilotos**. Si corre en una segunda categoría, usa su primer dorsal.

### Una tarjeta no se guarda: "ya está entregada" <a id="a-card-wont-save-that-card-is-already-in"></a>

La vuelta de ese piloto ya está entrada: quizá es la vuelta equivocada, o la tarjeta se escribió
dos veces. Elige **Editar esa tarjeta** para revisarla, o cambia la vuelta.

### El número de puntuaciones no coincide <a id="the-number-of-scores-doesnt-match"></a>

La categoría hace un número de zonas distinto de las puntuaciones escritas. Comprueba que cada
zona está escrita, una puntuación cada una. Si las zonas o vueltas de la categoría están mal,
corrígelas en **Configuración**.

### Los resultados parecen incorrectos <a id="the-results-look-wrong"></a>

- Comprueba que la pestaña de la categoría dice **Todas las tarjetas han llegado**: los
  resultados provisionales aún pueden moverse.
- Revisa las penalizaciones en **Entrada manual** de los pilotos afectados.
- Revisa la categoría y el estado de competición de cada piloto en **Pilotos**.
- Si los resultados son definitivos, nada cambia hasta que los reabras (consulta
  [Resultados](results.md#reopen-to-correct-something)).

### "Con retraso" o los tiempos de vuelta parecen incorrectos <a id="overdue-or-lap-times-look-wrong"></a>

Dependen del reloj del portátil y de la hora de inicio de la vuelta 1. Comprueba la fecha y hora
del portátil, y la hora de inicio en **Configuración**.

### La lista de inscritos no se importa <a id="the-entry-list-wont-import"></a>

Usa la exportación tal como la da el sistema de inscripciones: no la abras ni la guardes antes
en Excel. Si Excel tiene el archivo abierto, cierra Excel. El mensaje dice cuál es el problema;
consulta [Códigos de error](errors.md#importing-entries).

### Las etiquetas se imprimen descolocadas <a id="labels-print-in-the-wrong-place"></a>

Imprime al **100 % (tamaño real)** en Word, nunca "ajustar a la página". Luego ajusta la
alineación de la impresora una vez (consulta
[Etiquetas de tarjeta](before-the-event.md#card-labels)).

### La imagen de la cámara se está cortando <a id="the-cameras-picture-is-breaking-up"></a>

La mesa de escaneo lo dice cuando las imágenes siguen llegando dañadas desde la cámara: una
tarjeta quieta salta de lado un momento, o una línea baja por la imagen. tScore se salta esas
imágenes, pero las tarjetas se leen despacio mientras pasa. Casi siempre es la conexión: comprueba
que el cable de la cámara está bien metido en los dos extremos, conéctala directamente al portátil
en vez de a través de un hub o un alargador, y prueba otro puerto USB. Las imágenes dañadas se
cuentan en el registro de tScore, que va en un informe de problemas.

### La mesa de escaneo va más lenta <a id="the-scan-desk-slows-down"></a>

¿El portátil funciona con batería? Muchos portátiles van más lentos para ahorrar energía, y entonces
cada imagen de la cámara tarda más en leerse. Las tarjetas se leen igual, así que puedes seguir.
Cerrar tScore y volver a abrirlo no ayuda con esto. Para que vaya más rápido:

- Enchufa el portátil si puedes.
- Si no hay corriente en el lugar, pon Windows en **Máximo rendimiento** (Configuración, Sistema,
  Inicio/apagado y batería, Modo de energía). Gasta la batería más rápido.

Si el portátil está enchufado y sigue lento, cierra otros programas, y luego cierra tScore y
vuelve a abrirlo entre dos tarjetas. Todas las tarjetas guardadas se conservan.

### Sin corriente en el lugar <a id="no-power-at-the-venue"></a>

Escanear gasta más batería que teclear, porque la cámara también se alimenta del portátil. Para que
dure más:

- Llega con el portátil totalmente cargado, y prueba antes en casa a escanear un buen rato para ver
  cuánto dura el tuyo.
- Sal de la **Mesa de escaneo** cuando no haya tarjetas esperando: la cámara se apaga, y vuelve a
  encenderse cuando regresas.
- Deja activado **Descansar cuando nada se mueve**, en la sección **Cámara** de la mesa de escaneo.
  Con el tapete vacío, o con una tarjeta leída aún sin retirar, tScore solo echa un vistazo a la
  imagen hasta que algo se mueve. La forma de leer las tarjetas no cambia. Si tarda en ver las
  tarjetas, desactívalo: tScore lee entonces todas las imágenes, todo el tiempo. Se recuerda en
  este portátil.
- Lleva una reserva: una batería externa para portátiles, un cargador de coche para portátiles o un
  generador. Carga en los ratos tranquilos.

### Las tarjetas se leen despacio con viento <a id="cards-read-slowly-in-the-wind"></a>

Al aire libre, el viento puede hacer que la cámara de documentos se balancee en su brazo. tScore
distingue el balanceo de toda la imagen de una mano sobre la tarjeta, así que no repite "Esperando
a que la tarjeta se quede quieta…", y deja fuera de la lectura las imágenes movidas: lee la
tarjeta en los momentos de calma entre ráfagas. Con viento fuerte puede tardar unos segundos.
Para ayudar, aprieta el brazo de la cámara, bájala más cerca de la alfombrilla o protege la mesa
del viento. Los ratos de viento quedan anotados en el registro de tScore, que va en un informe de
problemas.

### La memoria USB no está disponible <a id="the-usb-stick-isnt-available"></a>

Vuelve a conectarla. La puntuación sigue igualmente; la siguiente copia vuelve a ir a la memoria.

### La prueba no se abre <a id="the-event-wont-open"></a>

Si tScore dice que el archivo de la prueba está dañado o no es una prueba, usa **Restaurar una
copia de seguridad…** (consulta [Copias de seguridad y restauración](backups.md)).
Tus copias están en la carpeta `backups` de la prueba y en la memoria USB.

### tScore deja de responder <a id="tscore-stops-responding"></a>

Ciérralo y vuelve a abrirlo, y abre la prueba desde **Pruebas recientes**. Todo hasta el último
cambio está guardado. Si no se arregla, reinicia el portátil.

## Conseguir ayuda <a id="get-help"></a>

tScore es software libre mantenido por voluntarios. Para informar de un problema o hacer una
pregunta:

1. Apunta el código de error, y qué estabas haciendo cuando pasó.
2. Elige **Acerca de → Informar de un problema…** y luego **Guardar el informe…**. Guarda un
   archivo con el registro de tScore (dorsales, nunca nombres) y las versiones de tScore y del
   ordenador. Tu nombre de usuario del ordenador se quita de los nombres de carpeta del registro.
   Marca **Incluir fotos de tarjetas** solo para un problema al leer tarjetas: añade
   las fotos leídas al configurar un tipo de tarjeta con una foto, y las tarjetas de la prueba
   abierta que la mesa de escaneo no pudo leer, así que abre primero la prueba. Una foto puede mostrar el nombre de un piloto.
   (Para ver el propio registro, **Acerca de → Abrir la carpeta** junto a **Registro** abre su
   carpeta, o en el Explorador de archivos escribe `%APPDATA%\tScore\logs` en la barra de
   direcciones.)
3. Abre una incidencia en <https://github.com/offdarecord/tScore/issues> con el código, qué pasó
   y el informe adjunto (en inglés si puedes).

Si el informe lleva fotos de tarjetas, envíalo por correo a `tscoreapp@outlook.com` en lugar de
adjuntarlo a una incidencia, que cualquiera puede ver. Si es demasiado grande para un correo,
ponlo en Dropbox, Google Drive u OneDrive y envía un enlace.

Nunca adjuntes el archivo de la prueba ni la lista de inscritos a una incidencia pública:
contienen los nombres de los pilotos.
