<!-- translated-from: ca4bba80 -->

# Copias de seguridad y restauración <a id="backups-and-restore"></a>

## Lo que tScore hace por ti <a id="what-tscore-does-for-you"></a>

- **Guardar.** Cada cambio se guarda en cuanto se hace. No hay botón de guardar, y no se pierde
  nada si el portátil se queda sin batería o tScore se cierra.
- **Copias de seguridad automáticas.** En los cinco minutos siguientes a un cambio, y al cerrar
  la prueba, tScore copia la prueba en la carpeta `backups` de la prueba. Se guardan las 20 más
  recientes.
- **Una copia fuera de este portátil.** Cada copia de seguridad se copia también a una memoria
  USB u otra unidad que elijas, y a una carpeta en la nube sincronizada cuando este portátil
  tiene una (ver más abajo), para que un portátil averiado o robado no se lleve la prueba
  consigo. Cualquiera de las dos basta; las dos es mejor.

**Copias de esta prueba**, en la pantalla de **Configuración**, responde a una pregunta: ¿está
segura esta prueba? Junto a su título, **Copiada fuera de este portátil** significa que sí.
**Hay que mirarlo** significa que todavía no hay nada fuera del portátil, o que la memoria USB
elegida no está conectada. **Falló una copia** da el motivo, con **Reintentar**. Debajo hay una
línea por cada copia:

- **En este portátil**: la prueba, guardada sobre la marcha, y cuántas copias de seguridad hay.
- **Fuera de este portátil**: cada copia fuera del portátil, con la hora de la última. tScore
  nombra un servicio en la nube (OneDrive, Dropbox, Google Drive o iCloud Drive) solo cuando
  encuentra uno.

Deja el puntero sobre el nombre de una línea para ver su carpeta. **Abrir la carpeta** la abre
en el explorador de archivos; el menú **⋯** copia su ruta y abre la carpeta de copias de
seguridad. La **ⓘ** junto a un nombre lo explica. **Hacer copia ahora**, junto al título, hace
una copia de seguridad en el momento, en todas partes, por ejemplo justo antes de cambiar algo
importante.

## Añadir una memoria USB o una unidad <a id="add-a-usb-stick-or-drive"></a>

1. Conecta una memoria USB.
2. En **Configuración**, en **Copias de esta prueba**, elige **Añadir USB o unidad…** y elige
   una carpeta de la memoria. tScore hace una copia de seguridad allí en el momento.
3. Deja la memoria conectada durante toda la prueba.

La memoria USB pertenece al portátil, no a la prueba: sigue configurada para tu próxima prueba.
Su menú **⋯** tiene **Usar otra memoria USB o unidad…** y **Dejar de copiar a esta unidad**.

Si se quita la memoria, la [Revisión previa](before-the-event.md#pre-event-check) y **Copias de
esta prueba** lo indican. Se puede seguir puntuando, pero no hay copia en la memoria hasta que
vuelva.

El **⚙** junto a **Fuera de este portátil** tiene **Copiar también las fotos de las tarjetas**,
para todas las copias fuera del portátil. Al principio está desactivado: las fotos son lo que
más espacio ocupa, y muestran los nombres de los pilotos.

## Las pruebas y OneDrive y otras carpetas sincronizadas <a id="events-and-onedrive-and-other-synced-folders"></a>

Una prueba abierta es una base de datos formada por tres archivos que trabajan juntos:
`event.sqlite` y, mientras está abierta, `event.sqlite-wal` (las tarjetas más recientes) y
`event.sqlite-shm`. Un servicio de sincronización como OneDrive, Dropbox, Google Drive o iCloud
Drive sube cada archivo a su propio ritmo, así que:

- la copia en la nube puede mezclar dos momentos distintos, y puede no abrirse;
- dos portátiles con la misma cuenta (un usuario compartido del club) pueden sobrescribir las
  tarjetas el uno del otro;
- una subida puede bloquear un archivo justo cuando tScore guarda una tarjeta;
- los nombres de los pilotos y las fotos de las tarjetas van a la cuenta con la que esté
  conectado el portátil.

Por eso tScore mantiene las pruebas en curso fuera de las carpetas sincronizadas:

- **Dónde se guardan las pruebas.** En muchos portátiles nuevos con Windows, la "copia de
  seguridad de carpetas" de OneDrive pone Documentos dentro de OneDrive. Cuando Documentos está
  sincronizado, tScore guarda las pruebas en una carpeta **tScore** de tu carpeta personal (por
  ejemplo `C:\Users\Sam\tScore`), que OneDrive no toca. Cuando Documentos no está sincronizado,
  las pruebas siguen en Documentos, como antes.
- **Las copias de seguridad siguen llegando a la nube.** Cada copia de seguridad es un único
  archivo completo y coherente, así que se puede sincronizar sin riesgo. Cuando las pruebas están
  fuera de Documentos, cada copia de seguridad se copia también a **tScore backups** en
  Documentos, donde OneDrive (o iCloud Drive) guarda una copia fuera del portátil. Las fotos de
  las tarjetas no se copian salvo que marques **Copiar también las fotos de las tarjetas** (el
  **⚙** junto a **Fuera de este portátil**): son lo que más espacio ocupa y muestran los nombres
  de los pilotos.
- **Mover las pruebas que ya tienes.** La primera vez que tScore se abre con pruebas todavía en
  Documentos, pregunta si quieres moverlas. Elige **Mover las pruebas** (no puede haber ninguna
  prueba abierta). Cada prueba se copia, se comprueba la copia y solo entonces se quita la
  antigua (a la Papelera de reciclaje, o a la Papelera en un Mac). La lista de recientes y tus
  campeonatos las siguen. Si algo sale mal, no se mueve nada y tScore lo dice: tus pruebas se
  quedan exactamente donde estaban. **Ahora no** se recuerda; **Gestionar pruebas** sigue
  ofreciendo **Mover las pruebas** cuando quieras.
- **Una prueba en una carpeta sincronizada se sigue abriendo**, con un aviso, y la
  [Revisión previa](before-the-event.md#pre-event-check) lo señala. Para mantenerla en este
  portátil, ciérrala, mueve su carpeta a la carpeta de pruebas de tScore (se muestra al pie de la
  pantalla de inicio) y ábrela desde allí con **Abrir archivo de prueba…**.

## Dónde guarda tScore las cosas <a id="where-tscore-keeps-things"></a>

**Acerca de** (arriba a la derecha) muestra cada lugar de esta lista con su ruta real en este
portátil y un botón **Abrir la carpeta**. Las rutas son ejemplos para un usuario de Windows
llamado Sam.

- **Pruebas**: una carpeta por prueba, con sus fotos de tarjetas y su carpeta `backups`. Los
  puntos del campeonato están en la carpeta `Series` que hay dentro. Es `C:\Users\Sam\tScore`
  cuando Documentos se sincroniza (OneDrive y similares) y, si no, `Documentos\tScore`.
- **Copias en la nube**: una copia de cada copia de seguridad en **tScore backups** dentro de
  Documentos, para que OneDrive o iCloud Drive la guarde fuera de este portátil. Solo aparece
  cuando Documentos se sincroniza.
- **Ajustes de este portátil**: idioma, cámara, memoria USB, tipos de tarjeta enseñados y fotos
  de ajuste de tarjetas. En Windows es `C:\Users\Sam\AppData\Roaming\tScore`, una carpeta
  oculta; en un Mac, `Library/Application Support/tScore` dentro de tu carpeta de inicio.
- **Registro**: lo que hizo tScore y lo que le pasó (la cámara, la suspensión, los errores), para
  entender un problema, en `logs\main.log` dentro de la carpeta de ajustes. Los días anteriores
  se guardan al lado como `main.1.log` a `main.3.log`. Solo tiene números, nunca nombres de
  pilotos.

Las actualizaciones descargadas van a una carpeta propia (`AppData\Local\tscore-updater` en
Windows). tScore se ocupa de ella y nunca necesitas abrirla, así que no aparece.

**Por qué las pruebas no están en Documentos.** En muchos portátiles, Documentos se sincroniza
con la nube, y una prueba abierta en una carpeta sincronizada puede dañarse o sobrescribirse
(ver
[Las pruebas y OneDrive y otras carpetas sincronizadas](#events-and-onedrive-and-other-synced-folders)).
Las copias de seguridad llegan igualmente a la nube, cada una como un archivo completo.

**Por qué los ajustes se quedan en cada portátil.** La cámara y la memoria USB son del portátil
de la mesa, no de una prueba. Restaurar una prueba, o moverla a otro portátil, nunca trae la
cámara ni la memoria USB de otro portátil. Los tipos de tarjeta son la excepción: una prueba
guardada como un solo archivo lleva los tipos de tarjeta que usa (ver
[Compartir o mover esta prueba](#share-or-move-this-event)). Una copia de seguridad restaurada
no: en ese caso, importa su archivo `.tscore-card` en el otro portátil (ver
[Importar un tipo de tarjeta](card-types.md#import-a-card-type)).

## Restaurar una prueba desde una copia de seguridad <a id="restore-an-event-from-a-backup"></a>

Usa esto si el archivo de la prueba está dañado, el portátil se ha estropeado o necesitas volver
a un momento anterior. (¿No sabes si abrir, restaurar o importar? Consulta
[¿Abrir, restaurar o importar?](getting-started.md#open-restore-or-import).)

1. En Inicio, elige **Restaurar una copia de seguridad…**.
2. Elige una copia de seguridad: de la carpeta `backups` de la prueba, o de la memoria USB. Las
   copias se nombran por la hora en que se hicieron.
3. tScore la abre como una **carpeta de prueba nueva** llamada "… restored …". No se cambia ni
   se sobrescribe nada de lo que ya existe.

Revisa la prueba restaurada (Pilotos, Progreso y Resultados) y sigue puntuando en ella. Las
tarjetas introducidas después de hacerse esa copia hay que volver a introducirlas.

> [!TIP]
> En un portátil nuevo: instala tScore, conecta la memoria USB y usa **Restaurar una copia de
> seguridad…** con la copia más reciente de la memoria.

## Compartir o mover esta prueba <a id="share-or-move-this-event"></a>

Los tipos de tarjeta que trae el archivo se añaden a este portátil, y un aviso dice cuáles. Si
este portátil ya tiene uno con el mismo nombre configurado de otra forma, se conserva el suyo.

Para enviar una prueba a otra persona (otro club, el responsable del campeonato, un ayudante con
un portátil de reserva) o para seguir puntuando en otro portátil, guárdala como un solo archivo.
No copies los archivos de la carpeta de la prueba: son los archivos de trabajo de tScore, y puede
que las tarjetas más recientes aún no estén en ellos.

1. En **Configuración**, en **Compartir o mover esta prueba**, elige **Guardar como un solo
   archivo…**, lee la nota y elige **Elegir dónde guardar…**. (En **Gestionar pruebas**,
   **Guardar como un solo archivo…** hace lo mismo con cualquier prueba, sin abrirla.) El nombre
   propuesto lleva la fecha, el código y el nombre de la prueba, por ejemplo
   `2027-02-06 ECT Example Club Trial.tscore`. Contiene toda la prueba, con las fotos de sus
   tarjetas, en un único archivo `.tscore`, y tScore lo comprueba una vez guardado: un aviso da
   su nombre y tamaño, con **Mostrar en la carpeta**. Envíalo en una memoria USB, por correo
   electrónico o con un enlace para compartir.
2. **Pasar a otro portátil** (el portátil de la mesa está fallando, u otra persona toma el
   relevo): en el otro portátil, elige **Abrir archivo de prueba…** en Inicio y elige el archivo
   `.tscore`. tScore comprueba que la copia está completa y sin daños, y la abre como una carpeta
   de prueba nueva. No se cambia nada de lo que ya hay en ese portátil.
   Un archivo `.tscore` puede contener hasta 2 GB, suficiente para 250 pilotos durante 3 días de
   5 vueltas con una foto de cada tarjeta. Si es más grande, tScore lo rechaza y no cambia nada.
3. Sigue puntuando **solo en ese portátil**. Las tarjetas introducidas en el primer portátil
   después de guardar la copia no estarán en ella.

**Compartir una copia** (para que alguien la vea, o como reserva) está bien, pero solo un
portátil debe seguir introduciendo tarjetas: las copias no se pueden fusionar. El archivo
contiene los nombres de los pilotos y las fotos de las tarjetas, así que envíalo solo a quien
deba tenerlo.

Las copias de seguridad y los resultados guardados no van en el archivo: el otro portátil hace
los suyos.
