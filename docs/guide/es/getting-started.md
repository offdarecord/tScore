<!-- translated-from: fad9fbd2 -->

# Primeros pasos <a id="getting-started"></a>

## Instalar tScore <a id="install-tscore"></a>

1. Descarga `tScore-Setup-<version>.exe` de la
   [última versión](https://github.com/offdarecord/tScore/releases/latest).
2. Ejecútalo. tScore se instala solo para ti (no hace falta ser administrador) y se abre.
3. Si Windows muestra **Windows protegió su PC**, elige **Más información** y luego **Ejecutar de
   todas formas**. Windows lo dice porque el instalador de tScore no tiene firma de código, así
   que Windows no puede nombrar a quien lo publica.

### En un Mac (beta) <a id="on-a-mac-beta"></a>

tScore para Mac es una beta: está probado en Mac, pero se usa menos que la versión de Windows.
Apple aún no lo ha firmado, así que macOS te pide que lo confirmes la primera vez.

1. Descarga de la [última versión](https://github.com/offdarecord/tScore/releases/latest):
   `tScore-<version>-mac-arm64.dmg` para un Mac con Apple silicon (M1 o posterior), o
   `tScore-<version>-mac-x64.dmg` para un Mac Intel más antiguo. (Menú Apple → **Acerca de este
   Mac** dice cuál tienes.)
2. Abre el `.dmg` y arrastra **tScore** a **Aplicaciones**.
3. Abre tScore desde Aplicaciones. macOS dice que no puede comprobar si tiene software
   malicioso: elige **OK** (no Trasladar a la Papelera).
4. Abre **Ajustes del Sistema → Privacidad y seguridad**, baja hasta **Seguridad** y elige
   **Abrir igualmente** junto a "Se ha bloqueado tScore". Confirma con tu contraseña o Touch ID
   y vuelve a elegir **Abrir igualmente**. (Clic derecho → Abrir ya no sirve en macOS 15 y
   posteriores.)
5. La primera vez que escanees tarjetas, permite que tScore use la cámara.

macOS recuerda tu elección, así que esto solo pasa la primera vez. La versión de Mac aún no se
actualiza sola: descarga cada versión nueva y arrástrala de nuevo a Aplicaciones. Tus pruebas se
conservan, en la carpeta **tScore** (consulta
[Dónde se guardan tus pruebas](#where-your-events-are-kept)).

### Comprobar la descarga (opcional) <a id="check-your-download-optional"></a>

GitHub compila los instaladores de tScore a partir del código fuente público y los adjunta a la
[página de la versión](https://github.com/offdarecord/tScore/releases/latest). Descárgalos solo
de ahí o de la [web de tScore](https://offdarecord.github.io/tScore/). Para comprobar que un
archivo es exactamente el que compiló GitHub, compara su código SHA-256 con el que aparece junto
al archivo en la página de la versión (empieza por `sha256:`):

- **Windows:** abre **PowerShell** y ejecuta `Get-FileHash $HOME\Downloads\tScore-Setup-<version>.exe`.
- **Mac:** abre **Terminal** y ejecuta `shasum -a 256 ~/Downloads/tScore-<version>-mac-arm64.dmg`
  (o `-mac-x64.dmg`).

Los dos códigos deben coincidir (da igual si las letras son mayúsculas o minúsculas). Si no
coinciden, borra el archivo y vuelve a descargarlo de la página de la versión.

Instala y prueba tScore en casa, con internet, mucho antes de la prueba. El día de la prueba no
necesita internet para nada.

## Qué necesitas <a id="what-you-need"></a>

| Elemento             | Qué                                                                                                                                                                                                  | Coste aprox. (nov. 2026)          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Portátil             | Windows 10 u 11, de 64 bits. O un Mac (beta) con un macOS reciente.                                                                                                                                  | El del club                       |
| Cámara de documentos | Una cámara de documentos USB sobre un soporte rígido, mirando hacia abajo a la mesa (ver abajo).                                                                                                     | 140–200 A$                        |
| Etiquetas de tarjeta | Avery **L7651** / J8651: A4, 65 por hoja, 38,1 × 21,2 mm. Impresas al 100 % (tamaño real).                                                                                                           | Un paquete da para muchas pruebas |
| Impresora            | Cualquier impresora A4 que admita hojas de etiquetas.                                                                                                                                                | La del club                       |
| Tapete negro         | Una hoja A4 de goma EVA negra **mate** o cartulina negra, bajo la cámara. Los agujeros perforados se ven negros sobre ella, así tScore puede leerlos. Que no brille: el reflejo oculta los agujeros. | 5–10 A$                           |

La mesa de escaneo cuesta unos **150–220 A$** además del portátil. La cámara solo sirve para la
**Mesa de escaneo**: sin ella, escribe las tarjetas en **Entrada manual**.

### Elegir una cámara de documentos <a id="choosing-a-document-camera"></a>

Hay dos cámaras probadas y recomendadas (más abajo). Cualquier otra cámara que cumpla esto
debería funcionar:

- **Conectar y usar por USB:** aparece en la aplicación Cámara de Windows sin controladores,
  aplicaciones, cuentas ni internet.
- **Sobre un soporte rígido**, mirando hacia abajo desde unos 25–40 cm, viendo al menos una
  tarjeta entera con margen (unos 10 × 18 cm). Las cámaras de mano o de pinza se mueven y no
  sirven, y tampoco un cuello fino que se balancea; un cuello firme que se queda en su sitio sirve.
- **Vídeo Full HD (1920 × 1080) o mejor**, a 15 imágenes por segundo o más. Los modelos de 8 MP
  dan margen extra.
- **Una luz LED regulable incorporada**, o una pequeña barra LED USB al lado: las carpas son
  oscuras o tienen luz desigual.
- **Un enfoque que se estabilice** rápido y no siga buscando entre tarjetas.
- **Alimentada por el USB del portátil**, sin adaptador de corriente.

Evita los escáneres con alimentador de hojas (las tarjetas mojadas, con barro y perforadas los
atascan), las cámaras Wi-Fi o con aplicación de móvil, y los presentadores solo HDMI.

Probadas y leyendo tarjetas con tScore 0.9.3: **Gawervan KB-700** e **INSWAN INS-1** (las dos
tienen arriba un botón de brillo para oscurecer la imagen al conectarlas, y una luz incorporada con
su propio botón). Consulta
[Cámaras, tapete y luz](cameras.md) para las cámaras probadas hasta ahora, el tapete y la luz que
usar, y qué mirar al comprar. Dónde comprarlas, y las etiquetas y el tapete:
[Hardware recomendado](https://offdarecord.github.io/tScore/hardware.html) en la web de tScore (en inglés).

### Cuando llegue la cámara: una comprobación de 15 minutos <a id="when-the-camera-arrives-a-15-minute-check"></a>

1. Conéctala. Aparece en la aplicación **Cámara** de Windows sin instalar nada.
2. Pon una tarjeta sobre el tapete negro. La tarjeta entera se ve, con margen, y el código QR de
   la etiqueta está nítido.
3. Los agujeros perforados se ven claramente negros, sin reflejos de la luz. Una sombra sobre
   parte de la tarjeta no es problema (tScore lee cada parte respecto al papel que la rodea), y
   tampoco que la cámara muestre la columna negra en gris: tScore lee la tarjeta respecto a su
   propio papel.
4. Cambia de tarjeta varias veces. El enfoque se estabiliza en un segundo más o menos.
5. Luego ensaya una prueba entera con el [kit de trial de prueba](test-trial.md): compara lo que
   lee tScore con lo que perforaste.

La primera vez que tScore se abre en un portátil, propone el trial de prueba (**Empezar el trial
de prueba** abre su guía; **Omitir** no lo vuelve a mostrar). Hasta que un trial de prueba pase
**Comprobar un trial de prueba…** en ese portátil, la **Configuración de la prueba** de una
prueba real muestra un breve recordatorio; **No recordármelo** lo desactiva. **Acerca de** →
**Hacer un trial de prueba** abre la guía cuando quieras.

## Actualizaciones <a id="updates"></a>

Cuando el portátil tiene internet y no hay ninguna prueba abierta, tScore busca una versión nueva
al arrancar, y cada pocas horas mientras está abierto. La descarga en segundo plano y la instala
la próxima vez que se cierra tScore. Nunca busca ni descarga durante una prueba, y nunca se
reinicia solo.

- **Inicio** muestra la descarga y cuánto lleva, y luego que la nueva versión está lista.
  Elige **Reiniciar y actualizar** para instalarla ahora, o sigue con lo tuyo: se instala la próxima
  vez que cierres tScore. La primera vez que tScore se abre después, Inicio dice qué versión es
  ahora; **×** cierra el mensaje.
- **Acerca de** muestra la versión, cuándo buscó tScore por última vez y **Buscar
  actualizaciones**. Cuando hay una versión nueva lista, el botón es **Reiniciar** (cierra antes la
  prueba si hay una abierta). Si la descarga no terminó cuando cierras tScore, empieza de nuevo la
  próxima vez.
- **Recibir novedades por correo**, en Acerca de y junto al mensaje de Inicio tras una
  actualización, abre el sitio web de tScore (en inglés) en tu navegador. Allí puedes apuntarte para
  recibir un correo sobre cada versión importante, como mucho una vez al mes. Necesita internet, y
  tScore nunca te pide tu dirección.

En un Mac, Acerca de dice que por ahora las actualizaciones son a mano, con un enlace a la última
versión.

## Moverte por tScore <a id="find-your-way-around"></a>

- **Inicio** muestra tus pruebas recientes, con **Nueva prueba** y **Abrir archivo de prueba…**
  (consulta [Abrir un archivo de prueba](#open-an-event-file)) encima. Las tareas ocasionales están
  debajo, en grupos: **Después de la prueba** (puntos de la serie, un archivo de resultados),
  **Este portátil** (tipos de tarjeta, configuración de la cámara) y **Archivos de pruebas**
  (ordenar y restaurar una copia de seguridad).
- Con una prueba abierta, la lista de la izquierda tiene las pantallas en el orden en que las
  necesitas: **Antes de la prueba** (Configuración, Pilotos, Etiquetas de
  tarjeta, Revisión previa), luego **El día de la prueba** (Mesa de escaneo, Entrada manual, Cola de
  revisión, Progreso, Aún en el recorrido, Resultados). **← Todas las pruebas** vuelve a Inicio.
  Antes de la prueba, una marca señala cada paso hecho, y **Etiquetas de tarjeta** dice cuántas faltan
  por imprimir. Si tu club no usa etiquetas, déjalo.
- **Ayuda** (o **F1**) arriba abre esta guía junto a la pantalla en la que estás. **Buscar en la
  ayuda**, arriba en la guía, encuentra palabras en todas las páginas: escribe una palabra como
  "copia" o "F11" y elige una página o un apartado de la lista. **Ctrl+F** (**Cmd+F** en un Mac)
  en la guía pone el cursor ahí. Las palabras de la página abierta se resaltan; **Intro** y
  **Mayús+Intro** pasan por ellas, y **Esc** borra la búsqueda (un segundo **Esc** cierra la
  ayuda).
- **Pantalla**, arriba, tiene las tres cosas que se ajustan una vez en un portátil. Se quedan
  en este portátil.
  - **Idioma** fija el idioma de las pantallas y se aplica al momento. **Como Windows** (**Como el
    sistema** en un Mac) usa el idioma del portátil cuando tScore lo tiene, e inglés cuando no. Los
    resultados impresos siguen en cambio el **Idioma de los resultados** y la **Región de
    impresión** de la prueba (consulta [Configuración de la prueba](before-the-event.md)). Las fechas
    y horas en pantalla siguen la región del portátil.
  - **Tamaño** es lo grandes que se ven las pantallas. **Ajustado** va bien en casi todos los portátiles:
    en una pantalla pequeña lo muestra todo un poco más pequeño, para que se vea lo que hace falta con
    cada tarjeta. Elige **Más grande** si cuesta leer el texto, o **Más pequeño** para ver más a la vez.
    **Ctrl** y **+**, **-** o **0** (**Cmd** en un Mac) hacen lo mismo.
  - **Colores** es **Claro**, **Oscuro** o **Como Windows**. Claro se ve mejor a la luz del día;
    Oscuro cansa menos la vista en un local o remolque con poca luz. Las impresiones, los PDF y las
    etiquetas siempre son claros.
- **Acerca de → Sugerir una función** hace unas preguntas sobre una idea y luego te deja
  enviarla por correo, copiarla o guardarla. Funciona sin internet.
- **Acerca de → Licencias de código abierto** abre las licencias de las bibliotecas con las que está
  hecho tScore.

## Tu primera prueba <a id="your-first-event"></a>

1. En Inicio, elige **Nueva prueba** y rellena la prueba (consulta
   [Configuración de la prueba](before-the-event.md#event-setup)).
2. Con una lista de inscritos, elige **Empezar con la lista de inscritos…** y escógela: las
   categorías de la prueba salen de ella (consulta
   [Importar la lista de inscritos](before-the-event.md#import-the-entry-list)). Después
   define las zonas y vueltas de cada categoría en **Configuración**.

   Sin lista de inscritos, elige **Añadir las categorías habituales** (o añádelas una a una),
   define las vueltas, elige **Crear la prueba** y añade
   los pilotos en **Pilotos**.

3. Imprime las etiquetas de tarjeta (consulta
   [Etiquetas de tarjeta](before-the-event.md#card-labels)).

## Dónde se guardan tus pruebas <a id="where-your-events-are-kept"></a>

Cada prueba tiene su propia carpeta dentro de una carpeta **tScore**, con su fecha y su código
de prueba en el nombre. La prueba es un solo archivo dentro, `event.sqlite`, que se guarda con
cada cambio: no hay botón **Guardar**, y no se pierde nada si el portátil se queda sin batería.

La carpeta **tScore** está en **Documentos**, salvo que Documentos se sincronice con la nube
(OneDrive, iCloud Drive y similares): entonces está en tu carpeta personal, junto a Documentos.
El pie de la pantalla de inicio dice dónde. Consulta
[Las pruebas y OneDrive](backups.md#events-and-onedrive-and-other-synced-folders)
para saber por qué.

Las copias de seguridad van a la carpeta `backups` de la prueba, y a una memoria USB si eliges
una. Consulta [Copias de seguridad y restauración](backups.md).

Para compartir una prueba o moverla a otro portátil, consulta
[Compartir o mover esta prueba](backups.md#share-or-move-this-event).

## Abrir un archivo de prueba <a id="open-an-event-file"></a>

**Abrir archivo de prueba…** en Inicio abre una prueba que no está en **Pruebas recientes**.
Elige uno de dos tipos de archivo:

- **`event.sqlite`, en la carpeta de una prueba.** tScore abre la prueba donde está, no copia
  nada y la vuelve a poner en **Pruebas recientes**. Sirve para una prueba que quitaste con
  **Quitar de la lista**, una cuya carpeta moviste o cambiaste de nombre (Inicio dice **No se
  encuentra su carpeta**), o una guardada en un USB o en otra carpeta.
- **Un archivo `.tscore`, guardado en otro portátil** con **Guardar como un solo archivo…**.
  tScore comprueba que el archivo está completo y sin daños, y lo abre como una carpeta de prueba
  nueva en este portátil, con sus fotos de tarjetas y los tipos de tarjeta que usa (un aviso dice cuáles se añadieron). No cambia nada de lo que ya hay en este
  portátil. Sirve para seguir puntuando en este portátil (consulta
  [Compartir o mover esta prueba](backups.md#share-or-move-this-event)) o, si
  llevas la serie, para traer la prueba de un club (consulta
  [En el portátil del responsable del campeonato](series-across-clubs.md#on-the-series-keepers-laptop)).

Un archivo `.tscore` siempre se abre como una copia aparte: nunca se junta con una prueba que ya
esté en este portátil.

### ¿Abrir, restaurar o importar? <a id="open-restore-or-import"></a>

Inicio tiene tres formas de traer una prueba. Se diferencian en aquello con lo que empiezas:

- **Abrir archivo de prueba…**: eliges el `event.sqlite` de una prueba o un archivo `.tscore`.
  Obtienes la prueba tal como está ahora. Úsalo cuando la prueba está bien pero no aparece en
  Pruebas recientes, o cuando **la llevas a otro portátil** a propósito.
- **Restaurar una copia de seguridad…**: eliges una copia de seguridad de la prueba, de su
  carpeta `backups` o del USB. Obtienes la prueba tal como estaba cuando se hizo esa copia, en
  una carpeta nueva llamada «… restored …». No cambia nada de lo que ya existe; las tarjetas
  introducidas después de esa copia hay que volver a introducirlas. Úsalo cuando algo ha ido mal
  (el archivo de la prueba está dañado, el portátil ha muerto) o **necesitas volver a un punto
  anterior**.
- **Importar un archivo de resultados…**: eliges los resultados de una prueba pasada, guardados
  como archivo `.json` del Trial Result Protocol (no una prueba de tScore). Obtienes una prueba
  nueva de tScore hecha con esos resultados, con sus tarjetas marcadas como importadas. tScore
  indica lo que dejó fuera y cualquier puesto que no coincida con el archivo. Úsalo para traer
  resultados de fuera de tScore, por ejemplo para **la clasificación de una serie**.

En resumen: **Abrir** es la prueba tal como está ahora, **Restaurar** es la prueba tal como
estaba en una copia de seguridad, e **Importar** convierte resultados de fuera de tScore en una
prueba nueva. Los pasos están en
[Restaurar una prueba desde una copia de seguridad](backups.md#restore-an-event-from-a-backup) e
[Importar un archivo de resultados](results.md#import-a-results-file).

## Gestionar pruebas: ordenar las pruebas antiguas <a id="manage-events-tidy-up-old-events"></a>

Las fotos de las tarjetas ocupan casi todo el espacio. Después de una temporada, **Gestionar
pruebas** en la pantalla de inicio muestra cada prueba de este portátil con el espacio que
ocupan sus fotos de tarjetas y todo lo demás, si sus resultados son definitivos, y cuándo llegó
por última vez al segundo lugar de copias (USB). Marca pruebas y luego:

- **Borrar los escaneos de tarjetas…** reduce cada foto de tarjeta a una copia pequeña y quita
  las fotos de las tarjetas que la mesa de escaneo no pudo leer. Los pilotos, cada puntuación, el
  registro de cambios, los resultados y las copias de seguridad se quedan, y los resultados se
  pueden seguir reabriendo. Si más tarde se discute un resultado, solo tendrás la copia pequeña
  para mirar, así que marca antes los resultados como definitivos.
- **Borrar la prueba…** mueve toda la carpeta de la prueba a la **Papelera de reciclaje** de
  Windows, de donde se puede recuperar hasta que se vacíe. Escribe el código de la prueba para
  confirmar. **Guardar antes una copia…** guarda la prueba entera en un solo archivo. Las copias
  de una memoria USB no se tocan.
- **Conservar** hace que tScore deje de ofrecer esa prueba para ordenar.

La prueba abierta no se puede ordenar hasta que se cierre. Cuando hay pruebas de más de un mes,
lo dice una línea debajo de **Pruebas recientes**: **Ordenar** abre Gestionar pruebas con ellas
marcadas, y **Recordármelo en 30 días** oculta la línea hasta entonces. Nunca aparece un día de
prueba. El menú **⋯** de cada prueba reciente también tiene
**Mostrar en la carpeta** y las mismas opciones para ordenar.
