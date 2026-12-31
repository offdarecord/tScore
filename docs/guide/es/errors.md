<!-- Generated from packages/core/src/errors.ts and errors.json beside it by `npm run gen:errors`. Do not edit: translate errors.json. -->

# Códigos de error <a id="error-codes"></a>

Cuando tScore muestra un problema, el mensaje termina con un código como **TS-DB-003**. Busca el código abajo para ver qué significa y qué hacer. En tScore, elige **Qué hacer** en el mensaje para venir directamente aquí.

Si un problema se repite, consulta [Solución de problemas](troubleshooting.md).

## General <a id="general"></a>

### TS-APP-001

**Algo ha salido mal.** tScore ha tenido un problema para el que no tiene un mensaje claro. Todo lo guardado antes de que ocurriera sigue guardado.

**Qué hacer:** Inténtalo otra vez. Si vuelve a pasar, cierra tScore y ábrelo de nuevo. Si sigue pasando, díselo a los responsables del proyecto en <https://github.com/offdarecord/tScore/issues> (en inglés): cuenta qué estabas haciendo, da el código y adjunta el archivo de registro: Acerca de → Abrir la carpeta junto a Registro abre su carpeta (contiene dorsales, nunca nombres).

### TS-APP-002

**Falta algo en el formulario.** Se dejó un campo vacío o no se hizo una elección, así que no se guardó nada.

**Qué hacer:** El mensaje dice qué campo. Rellénalo e inténtalo otra vez.

### TS-APP-003

**No hay ninguna prueba abierta.** La pantalla necesitaba una prueba abierta, pero no hay ninguna, o el archivo de la prueba no contiene ninguna.

**Qué hacer:** Elige **Todas las pruebas** y vuelve a abrir la prueba. Si el propio archivo de la prueba no tiene ninguna prueba dentro, está dañado: restáuralo desde una copia de seguridad (consulta [Copias de seguridad y restauración](backups.md)).

### TS-APP-004

**Esa prueba no está en la lista de recientes.** La prueba se quitó de la lista de la pantalla de inicio, o se movió.

**Qué hacer:** Elige **Abrir archivo de prueba…** y busca el archivo de la prueba (`event.sqlite`) en su carpeta.

### TS-APP-005

**No se pudo abrir el archivo.** Windows no pudo abrir el archivo guardado (por ejemplo un PDF de resultados) con su programa habitual.

**Qué hacer:** El archivo está guardado. Ábrelo desde su carpeta, o instala un programa para ese tipo de archivo (un lector de PDF para los PDF).

### TS-APP-006

**No se pudo guardar el archivo.** Windows no dejó a tScore escribir el archivo allí (puede que la carpeta sea de solo lectura, esté llena o ya no exista).

**Qué hacer:** Elige otra carpeta, como Documentos, y vuelve a guardar.

### TS-APP-007

**Eso no es una clave de respuestas del trial de prueba.** Comprobar un trial de prueba necesita el archivo `answer-key.json` del kit del trial de prueba, y el archivo elegido no lo es.

**Qué hacer:** Elige `answer-key.json` del kit del trial de prueba descomprimido (descárgalo de la última versión publicada).

## Archivos de prueba <a id="event-files"></a>

### TS-DB-001

**No hay ninguna prueba de tScore en esta carpeta.** La carpeta o el archivo elegido no es una prueba de tScore.

**Qué hacer:** Cada prueba tiene su propia carpeta con un archivo `event.sqlite` dentro. Elige ese archivo. Las pruebas se guardan en `Documents\tScore` salvo que se guardaran en otro sitio.

### TS-DB-002

**Guardada por un tScore más nuevo.** La prueba se guardó con una versión más nueva de tScore. Abrirla con esta versión podría perder datos, así que tScore no lo hace.

**Qué hacer:** Actualiza tScore en este portátil (consulta [Primeros pasos](getting-started.md)) y después abre la prueba.

### TS-DB-003

**El archivo de la prueba está dañado.** El archivo de la prueba no pasó su comprobación al abrirse, así que tScore se detuvo antes de usarlo.

**Qué hacer:** Restaura la prueba desde su copia de seguridad más reciente (consulta [Copias de seguridad y restauración](backups.md)).

### TS-DB-004

**La carpeta de una prueba nueva debe estar vacía.** Una prueba nueva necesita una carpeta propia, y la elegida ya tiene archivos.

**Qué hacer:** Elige una carpeta nueva y vacía, o deja que tScore cree una en su carpeta de pruebas (se muestra al pie de la pantalla de inicio).

### TS-DB-005

**Esa copia de la prueba no se puede abrir.** El archivo guardado para pasar una prueba a otro portátil no está completo o se ha dañado (por ejemplo, se sacó la memoria USB mientras se guardaba), o no es un archivo de prueba de tScore.

**Qué hacer:** En el primer portátil, vuelve a elegir **Guardar como un solo archivo…** en **Compartir o mover esta prueba**, espera a «Guardado y comprobado» y abre la copia nueva (consulta [Compartir o mover esta prueba](backups.md#share-or-move-this-event)).

### TS-DB-006

**Escribe el código de la prueba para borrarla.** Borrar una prueba exige escribir su código, para que nadie borre la que no es por accidente. Lo escrito no coincide.

**Qué hacer:** Escribe el código que muestra el mensaje (por ejemplo `ECT`) y vuelve a elegir **Borrar**.

### TS-DB-007

**Esa prueba no se puede ordenar mientras está abierta.** No se pueden quitar los escaneos de tarjetas, ni borrar una prueba, mientras es la prueba abierta.

**Qué hacer:** Cierra la prueba (**← Todas las pruebas**) y usa **Gestionar pruebas** en la pantalla de inicio.

### TS-DB-008

**Esa carpeta no es una de las pruebas de este portátil.** Gestionar pruebas solo ordena las carpetas de prueba que enumera: las de la carpeta de pruebas de tScore o las de la lista de recientes. Puede que la carpeta se haya movido o borrado después de mostrarse la lista.

**Qué hacer:** Cierra **Gestionar pruebas** y vuelve a abrirlo para actualizar la lista.

### TS-DB-009

**No se pueden mover las pruebas con una abierta.** Sacar las pruebas de una carpeta sincronizada (como OneDrive) copia y comprueba cada archivo de prueba, así que no puede haber ninguna prueba abierta mientras tanto.

**Qué hacer:** Cierra la prueba (**← Todas las pruebas**) y elige **Mover las pruebas** en **Gestionar pruebas**.

### TS-DB-010

**Las pruebas no se movieron.** No se pudo copiar una prueba fuera de la carpeta sincronizada, o su copia no pasó la comprobación (el mensaje dice cuál). Todas las copias hechas se volvieron a quitar, así que todas las pruebas siguen donde estaban y no se perdió nada.

**Qué hacer:** Sigue puntuando como hasta ahora: las pruebas se siguen abriendo desde donde estaban. Vuelve a probar **Mover las pruebas** en **Gestionar pruebas** más tarde (si la carpeta sincronizada solo guarda los archivos en línea, deja antes que se descarguen). Si sigue fallando, envía el registro a los responsables del proyecto (consulta [Copias de seguridad y restauración](backups.md)).

### TS-DB-011

**Ese archivo es demasiado grande para ser una prueba de tScore.** Una prueba guardada como un solo archivo (`.tscore`) puede contener hasta 2 GB, suficiente para 250 pilotos durante 3 días de 5 vueltas con una foto de cada tarjeta. Este contiene más, o uno de los archivos que lleva dentro es mucho más grande que cualquier foto de una tarjeta, así que tScore lo rechazó antes de abrirlo. No se cambió nada en este portátil.

**Qué hacer:** Comprueba que es el archivo correcto. Si lo es, pide una copia nueva, guardada con **Guardar como un solo archivo…** en el portátil de origen (consulta [Compartir o mover esta prueba](backups.md#share-or-move-this-event)).

### TS-DB-012

**Esta prueba es demasiado grande para guardarla en un solo archivo.** Un solo archivo puede contener hasta 2 GB y 10 000 archivos, sin ninguna foto ni otro archivo de más de 25 MB, para que cualquier portátil pueda abrirlo. Esta prueba tiene más. La prueba en sí está bien: sigue puntuando; sus copias de seguridad siguen funcionando.

**Qué hacer:** Si el mensaje nombra un archivo, seguramente alguien puso en la carpeta de la prueba algo que no es de tScore: sácalo de ahí y vuelve a intentarlo. Si no, lo que ocupa son las fotos de las tarjetas: cierra la prueba, elige **Borrar los escaneos de tarjetas…** para ella en **Gestionar pruebas** (se conserva una copia pequeña de cada tarjeta) y guárdala desde ahí como un solo archivo.

## Configuración de la prueba <a id="event-setup"></a>

### TS-SET-001

**La configuración de la prueba no es válida.** Algo en Configuración falta o contradice otra cosa, así que no se guardó.

**Qué hacer:** Cada problema está marcado en la pantalla de Configuración. Corrígelos y vuelve a guardar.

### TS-SET-002

**Esa categoría tiene pilotos.** Una categoría no se puede quitar ni renombrar mientras tenga pilotos inscritos.

**Qué hacer:** En **Pilotos**, pasa antes sus pilotos a otra categoría, y después cambia la categoría.

### TS-SET-003

**Hay tarjetas que ya usan esa zona.** No se puede quitar una zona a una categoría mientras una tarjeta ya recibida tenga puntuaciones en ella. (Las vueltas sí se pueden reducir con tarjetas ya recibidas: consulta Terminar una prueba antes, en El día de la prueba.)

**Qué hacer:** Comprueba que la configuración es correcta. Si la tarjeta está mal, corrígela primero en **Entrada manual** y después cambia la configuración.

### TS-SET-004

**Un día no tiene fecha.** Cada día de la prueba necesita una fecha antes de poder calcular los resultados.

**Qué hacer:** Pon la fecha de cada día en **Configuración**.

### TS-SET-005

**Esa imagen no puede ser un logotipo.** Los logotipos deben ser imágenes PNG o JPEG.

**Qué hacer:** Guarda el logotipo como PNG o JPEG (la mayoría de los programas de imagen pueden) y vuelve a elegirlo.

### TS-SET-006

**Ese logotipo es demasiado grande.** Los logotipos pueden ocupar hasta 1 MB cada uno, para que las copias de seguridad y el PDF de resultados sigan siendo pequeños.

**Qué hacer:** Guarda una copia más pequeña (unos 1000 píxeles de ancho bastan para imprimir) y vuelve a elegirla.

### TS-SET-007

**Demasiados logotipos de patrocinadores.** Los resultados tienen sitio para hasta 8 logotipos de patrocinadores.

**Qué hacer:** Quita uno antes de añadir otro.

### TS-SET-008

**Di por qué cambian las vueltas.** Ya hay tarjetas recibidas de vueltas que este cambio quita, así que tScore necesita saber si la prueba se terminó antes o si la configuración estaba mal.

**Qué hacer:** Vuelve a guardar **Configuración** y responde a la pregunta sobre las vueltas.

### TS-SET-009

**El tipo de trial ya no se puede cambiar.** Ya hay tarjetas recibidas. Los mismos agujeros de una tarjeta significan puntuaciones distintas en un trial normal y en un trial de puertas, así que cambiar el tipo cambiaría todos los resultados.

**Qué hacer:** Vuelve a poner **Tipo de trial** como estaba y guarda. Si el tipo está realmente mal, crea una prueba nueva con el correcto y vuelve a introducir las tarjetas.

## Pilotos <a id="riders"></a>

### TS-RID-001

**Ese dorsal ya está ocupado.** Cada número pertenece a un piloto durante toda la prueba, y este ya está en uso.

**Qué hacer:** Usa otro número. **Inscripción tardía…** muestra el siguiente libre.

### TS-RID-002

**No hay ningún piloto con ese dorsal.** No hay ningún piloto inscrito con el número indicado.

**Qué hacer:** Comprueba el número en la tarjeta o en la lista. Si es nuevo, añádelo en **Pilotos** con **Inscripción tardía…**.

### TS-RID-003

**Falta un dato del piloto o es demasiado largo.** Un piloto necesita un nombre o un apellido, y los nombres, clubes y motos tienen un límite de longitud.

**Qué hacer:** El mensaje dice qué dato. Acórtalo o rellénalo, y vuelve a guardar.

### TS-RID-004

**No hay ninguna categoría con ese nombre.** La categoría indicada no es una de las categorías de la prueba.

**Qué hacer:** Elige una categoría de la lista, o añade antes la categoría en **Configuración**.

### TS-RID-005

**Un piloto debe estar en una o dos categorías.** Cada piloto corre una categoría, y también puede inscribirse en una segunda categoría con el mismo número.

**Qué hacer:** Elige una categoría, o dos como máximo.

### TS-RID-006

**Elige los días que no terminó.** En un evento de más de un día, un piloto marcado como No terminó necesita al menos uno de los días del evento que no terminó.

**Qué hacer:** En **Pilotos**, elige **Cambiar**, marca cada día que no terminó bajo **Estado en carrera** y guarda.

## Importar inscripciones <a id="importing-entries"></a>

### TS-IMP-001

**No es una hoja de cálculo.** Una lista de inscritos debe ser un libro de Excel (.xlsx o .xls) o un archivo CSV.

**Qué hacer:** Vuelve a descargar la lista de inscritos del sistema de inscripciones como Excel o CSV, y elige ese archivo.

### TS-IMP-002

**No se encontró ese archivo.** El archivo se movió, se renombró o se borró después de elegirlo, o está en una memoria USB que se ha sacado.

**Qué hacer:** Vuelve a elegir el archivo desde donde está ahora.

### TS-IMP-003

**Ese archivo es demasiado grande para ser una lista de inscritos.** El archivo es mucho más grande que cualquier lista de inscritos, así que probablemente no es el archivo correcto.

**Qué hacer:** Comprueba que elegiste la exportación de la lista de inscritos y no otro archivo.

### TS-IMP-004

**No se pudo leer ese archivo.** tScore no pudo leer el archivo como hoja de cálculo. A menudo sigue abierto en Excel.

**Qué hacer:** Si el archivo está abierto en Excel, guárdalo, cierra Excel e inténtalo otra vez. Si no, vuelve a descargarlo.

### TS-IMP-005

**tScore no reconoce este archivo.** La hoja de cálculo no es una exportación de Entryplace ni de Ridernet, ni una lista en el formato de lista de pilotos de tScore.

**Qué hacer:** Vuelve a descargar del sistema de inscripciones la exportación de pilotos, sin cambios. Para cualquier otra lista, cópiala al formato de lista de pilotos de tScore (consulta [Lista de pilotos de tScore](before-the-event.md#tscore-rider-list)).

### TS-IMP-006

**Es otra exportación.** tScore reconoció el archivo, pero es otro informe del sistema de inscripciones, no la exportación de pilotos.

**Qué hacer:** El mensaje nombra el archivo que hay que elegir en su lugar. Descarga ese e impórtalo.

### TS-IMP-007

**Falta una columna.** A la lista de inscritos le falta una columna que tScore necesita: nombre, apellido o categoría.

**Qué hacer:** Vuelve a descargar la exportación sin quitar columnas. No la edites en Excel antes de importarla.

### TS-IMP-008

**Quedan elecciones por decidir.** Alguien de la lista está inscrito en más de una categoría y aún no se ha decidido qué categoría corre.

**Qué hacer:** Revisa los puntos marcados en la pantalla de importación y vuelve a elegir **Importar**.

### TS-IMP-009

**Vuelve a elegir la lista de inscritos.** tScore ya no tiene la lista que se estaba importando, por ejemplo después de cambiar de prueba.

**Qué hacer:** En **Pilotos**, elige **Importar de la lista de inscritos…** y vuelve a elegir el archivo.

### TS-IMP-010

**Eso no es un archivo de resultados.** **Importar un archivo de resultados…** lee resultados guardados en el Trial Result Protocol (un archivo JSON cuyo protocolo es `trials-result/0.1`). Este archivo no lo es, o no se pudo leer.

**Qué hacer:** Vuelve a elegir el archivo de resultados. Las hojas de resultados guardadas como PDF o como hoja de cálculo hay que convertirlas antes al protocolo.

### TS-IMP-011

**Ese archivo de resultados no se puede importar.** El archivo de resultados contiene algo que tScore no puede guardar como prueba, como totales sin la puntuación de cada zona, pruebas cronometradas, equipos, o una zona sin puntuar de un piloto que terminó. El mensaje enumera cada problema.

**Qué hacer:** No se guardó nada. Si el archivo se puede corregir, corrígelo e impórtalo otra vez. Consulta [Importar un archivo de resultados](results.md#import-a-results-file).

### TS-IMP-012

**Esta copia de tScore no puede conectarse a Entry Place.** Importar desde Entry Place necesita una copia de tScore descargada de su página de versiones. Las copias compiladas desde el código fuente y las hechas por otras personas no lo incluyen.

**Qué hacer:** Instala tScore desde su [página de versiones](https://github.com/offdarecord/tScore/releases), o descarga la exportación de pilotos de Entry Place y elige **Importar de la lista de inscritos…**.

### TS-IMP-013

**El inicio de sesión en Entry Place no terminó.** El navegador no volvió a tScore con una sesión: se cerró, se rechazó el inicio de sesión o tardó más de 5 minutos.

**Qué hacer:** Vuelve a elegir **Iniciar sesión en Entry Place** y termina de iniciar sesión en el navegador. Si otro programa usa la misma conexión, ciérralo e inténtalo de nuevo.

### TS-IMP-014

**Vuelve a iniciar sesión en Entry Place.** Entry Place ya no acepta la sesión de este portátil, por ejemplo tras mucho tiempo sin usarla o tras cerrar sesión en otro sitio.

**Qué hacer:** Elige **Iniciar sesión en Entry Place** y vuelve a iniciar sesión. Nada de la prueba ha cambiado.

### TS-IMP-015

**No se puede conectar con Entry Place.** tScore no pudo conectarse a Entry Place. Puede que este portátil no tenga internet.

**Qué hacer:** Conéctate a internet e inténtalo de nuevo. Sin internet, descarga la exportación de pilotos de Entry Place en otro dispositivo y elige **Importar de la lista de inscritos…**.

### TS-IMP-016

**Entry Place no responde.** Entry Place está ocupado o caído por el momento.

**Qué hacer:** Inténtalo de nuevo en unos minutos, o descarga la exportación de pilotos y elige **Importar de la lista de inscritos…**.

### TS-IMP-017

**Con esta sesión no se ve esa prueba.** La persona con sesión en Entry Place no organiza las pruebas de ese club, o Entry Place ya no tiene la prueba.

**Qué hacer:** Cierra sesión e inicia sesión como alguien que organiza las pruebas del club en Entry Place. O pídele la exportación de pilotos.

### TS-IMP-018

**Entry Place envió algo que tScore no entiende.** La respuesta de Entry Place no tenía la forma que tScore espera, así que no se importó nada.

**Qué hacer:** Por ahora usa la exportación de pilotos e **Importar de la lista de inscritos…**, y avisa a los mantenedores en <https://github.com/offdarecord/tScore/issues> con el código.

## Tarjetas y puntuaciones <a id="cards-and-scores"></a>

### TS-CARD-001

**Esa tarjeta ya está.** Ya se introdujo una tarjeta de este piloto, día y vuelta.

**Qué hacer:** Comprueba el dorsal y la vuelta en la tarjeta. Para cambiar las puntuaciones, abre la tarjeta y edítala.

### TS-CARD-002

**Aún no hay tarjeta.** No hay ninguna tarjeta de este piloto, día y vuelta, así que no hay nada que cambiar.

**Qué hacer:** Introduce primero la tarjeta.

### TS-CARD-003

**El número de puntuaciones no coincide.** La tarjeta tiene un número de puntuaciones distinto de las zonas que corre la categoría del piloto.

**Qué hacer:** Comprueba que cada zona tenga puntuación. Si las zonas de la categoría están mal, corrígelas en **Configuración**.

### TS-CARD-004

**Eso no es una puntuación.** Una zona tiene un valor que la puntuación de la prueba no permite.

**Qué hacer:** El mensaje enumera las puntuaciones permitidas. Corrige esa zona.

### TS-CARD-005

**La categoría del piloto no corre ese día.** El día indicado no es uno de los que corre la categoría del piloto.

**Qué hacer:** Comprueba el día en la tarjeta, y los días de la categoría en **Configuración**.

### TS-CARD-006

**No existe esa vuelta.** La vuelta indicada es mayor que las que corre la categoría del piloto ese día.

**Qué hacer:** Comprueba la vuelta en la tarjeta, y las vueltas de la categoría en **Configuración**.

### TS-CARD-007

**Esa zona no está en esta tarjeta.** La zona indicada es mayor que las que corre la categoría del piloto.

**Qué hacer:** Comprueba el número de la zona.

### TS-CARD-008

**Eso no es una hora.** No se pudo entender una hora.

**Qué hacer:** Escribe la hora en horas y minutos, por ejemplo 09:30.

### TS-CARD-009

**Eso no es un perfil de tarjeta que tScore pueda usar.** El archivo elegido no es un archivo `.tscore-card`, o está dañado o incompleto, o se cambió después de guardarlo. El mensaje dice qué le pasa. No se importó nada.

**Qué hacer:** Pide a quien lo envió que vuelva a compartir el tipo de tarjeta desde tScore (**Tipos de tarjeta** y después **Compartir…** en su menú) y que envíe el archivo nuevo. Ábrelo directamente desde el correo o la memoria USB, sin cambiarlo.

### TS-CARD-010

**Ese tipo de tarjeta viene incluido en tScore.** El archivo es de un tipo de tarjeta que ya trae tScore. Un tipo de tarjeta incluido nunca se sustituye por un archivo, así que no se importó nada.

**Qué hacer:** No hay que hacer nada: elige el tipo de tarjeta incluido. Si sus lecturas parecen incorrectas, díselo a los responsables del proyecto.

### TS-CARD-011

**El tipo de tarjeta no está terminado.** Falta algo que el tipo de tarjeta necesita, así que no se guardó. El mensaje dice qué falta.

**Qué hacer:** Vuelve al paso que indica el mensaje, rellénalo y vuelve a guardar.

### TS-CARD-012

**No se pudo conservar la imagen de la tarjeta en blanco.** tScore no pudo convertir la imagen de la tarjeta en blanco en un archivo para guardarlo con el tipo de tarjeta, así que el tipo de tarjeta no se guardó.

**Qué hacer:** Vuelve a elegir guardar. Si vuelve a pasar, haz otra vez la foto de la tarjeta en blanco, o cierra tScore, ábrelo de nuevo y empieza otra vez el tipo de tarjeta.

### TS-CARD-013

**Esa vuelta se anuló.** La prueba se acortó en **Configuración**, así que esta vuelta ya no cuenta para la categoría del piloto. La tarjeta no se guardó.

**Qué hacer:** Guarda la tarjeta de papel para el director de carrera. Si la vuelta debe contar, vuelve a poner las vueltas en **Configuración**.

### TS-CARD-014

**Esa tarjeta no está esperando en la Cola de revisión.** Solo una tarjeta con una zona aún por decidir se puede descartar y volver a escanear. Esta tiene todas las puntuaciones, así que está cerrada.

**Qué hacer:** Para cambiar una tarjeta cerrada, ábrela en **Entrada manual** y edítala.

### TS-CARD-015

**Esa tarjeta cambió después de escanearse.** **Deshacer** en la mesa de escaneo solo retira una tarjeta tal como la guardó la mesa. Esta tarjeta se ha cambiado desde entonces, en **Entrada manual**, en la **Cola de revisión** o con una corrección, así que no se deshizo.

**Qué hacer:** Abre la tarjeta en **Entrada manual** y cámbiala allí.

### TS-CARD-017

**Esa tarjeta cambió después de guardarse en la Cola de revisión.** **Deshacer** en la Cola de revisión solo retira una tarjeta tal como la dejó la cola. Esta tarjeta se ha cambiado desde entonces, en **Entrada manual**, con una corrección o al escanearla otra vez, así que no se deshizo.

**Qué hacer:** Abre la tarjeta en **Entrada manual** y cámbiala allí.

### TS-CARD-019

**Di por qué se quita la tarjeta.** Quitar una tarjeta en **Entrada manual** necesita un motivo (piloto equivocado, vuelta o día equivocados, introducida dos veces u otra cosa), para que el registro muestre por qué se quitó. Con "Otra cosa", di qué.

**Qué hacer:** Elige un motivo y vuelve a elegir **Quitar tarjeta**.

### TS-CARD-020

**Esa tarjeta no se puede reponer.** **Reponer** solo devuelve una tarjeta quitada mientras su vuelta sigue vacía. Desde entonces se ha escaneado o tecleado una tarjeta para esa vuelta, así que la quitada se queda fuera.

**Qué hacer:** Compara las dos en **Entrada manual** y edita la tarjeta que está, si hace falta.

### TS-CARD-021

**Esa tarjeta cambió después de teclearse.** **Deshacer** justo después de guardar en **Entrada manual** solo retira una tarjeta tal como se tecleó. Esta tarjeta se ha cambiado desde entonces, así que no se deshizo.

**Qué hacer:** Busca la tarjeta en **Tarjetas anteriores**, en **Entrada manual**, y edítala o elige **Quitar esta tarjeta…**.

### TS-CARD-016

**No se pudo cambiar el guardado automático.** El guardado automático en la mesa de escaneo está activado o desactivado, con una espera de 0 a 10 segundos enteros. El ajuste pedido estaba fuera de eso, así que se dejó como estaba.

**Qué hacer:** Elige una espera de 0 a 10 segundos en **Guardado automático**, en la Mesa de escaneo.

### TS-CARD-018

**tScore solo lee tarjetas perforadas.** El tipo de tarjeta se marca con bolígrafo (un agujero hecho con bolígrafo o una marca de tinta). El puesto de escaneo no puede leer las marcas de bolígrafo de forma fiable, así que tScore ya no añade esos tipos de tarjeta. No se importó nada.

**Qué hacer:** Teclea estas tarjetas en **Entrada manual**. Si los comisarios del club pueden perforar sus tarjetas, configura el tipo de tarjeta de nuevo a partir de una tarjeta en blanco.

## Resultados y penalizaciones <a id="results-and-penalties"></a>

### TS-RES-001

**Los resultados son definitivos.** Los resultados se han marcado como definitivos, así que no se puede guardar nada que los cambie.

**Qué hacer:** Para corregir algo, reabre los resultados en **Resultados** con un motivo, haz el cambio y vuelve a marcarlos como definitivos (consulta [Resultados](results.md#reopen-to-correct-something)).

### TS-RES-002

**Los resultados no son definitivos.** Esto necesita resultados definitivos, y aún son provisionales.

**Qué hacer:** Marca primero los resultados como definitivos en **Resultados**.

### TS-RES-003

**Aún no hay resultados.** No hay resultados que marcar como definitivos, porque no ha llegado ninguna tarjeta.

**Qué hacer:** Introduce primero las tarjetas.

### TS-RES-004

**Di por qué.** Reabrir unos resultados definitivos necesita un motivo, para que el registro muestre por qué cambiaron.

**Qué hacer:** Escribe el motivo y vuelve a elegir **Reabrir los resultados**.

### TS-RES-005

**Los resultados cambiaron.** Algo cambió los resultados mientras se hacía esto, por ejemplo en otra pantalla.

**Qué hacer:** Vuelve a mirar los resultados e inténtalo otra vez.

### TS-RES-006

**No existe esa revisión.** Esa versión de los resultados definitivos no existe.

**Qué hacer:** Elige una revisión de la lista en **Resultados**.

### TS-RES-007

**Esa penalización no está en vigor.** La penalización ya se había quitado.

**Qué hacer:** No hay que hacer nada. La lista de penalizaciones muestra las que están en vigor.

### TS-RES-008

**Di por qué es la penalización.** Una penalización con el motivo «Otro» necesita una nota, para que los resultados digan por qué fue.

**Qué hacer:** Escribe una nota corta y vuelve a añadir la penalización.

### TS-RES-009

**Esa nota es demasiado larga.** Una nota en los resultados puede tener hasta 500 caracteres.

**Qué hacer:** Acorta la nota y vuelve a guardarla.

### TS-RES-010

**No hay hojas de piloto que imprimir.** Con las opciones elegidas no hay ningún piloto para el que imprimir una hoja: ningún piloto de la clase ha entregado aún una tarjeta, o el piloto no está en ninguna clase puntuada.

**Qué hacer:** Revisa la clase o el dorsal, y que sus tarjetas estén entregadas (consulta [Resultados](results.md#rider-score-sheets)).

### TS-RES-011

**Hace falta un desempate en zona.** Hay pilotos en un puesto del podio (1.º a 3.º) que siguen empatados tras todos los criterios de desempate: el mismo total y el mismo número de 0, 1, 2, 3 y 5. Los resultados esperan a que se decida el puesto.

**Qué hacer:** Haga el desempate en zona y luego elija **Anotar desempate en zona** en el recuadro rojo de **Resultados**. Si el club decide no hacerlo, elija **Dejar el puesto compartido** e indique por qué (vea [Resultados](results.md#ride-offs)).

### TS-RES-012

**Indique cómo se decidió el desempate en zona.** El resultado de un desempate en zona, o un puesto que queda compartido, necesita un motivo, para que el registro muestre cómo se decidió el puesto.

**Qué hacer:** Escriba cómo se decidió el desempate en zona (o por qué se comparte el puesto) y vuelva a guardar.

### TS-RES-013

**Esos pilotos ya no están empatados.** El desempate en zona era para pilotos que ya no están empatados en un puesto del podio, por ejemplo porque se corrigió una puntuación con la ventana abierta.

**Qué hacer:** Vuelva a mirar los resultados. El recuadro rojo de **Resultados** muestra los desempates en zona que aún hacen falta.

### TS-RES-014

**No se pudieron guardar los resultados en esa carpeta.** tScore no pudo crear la carpeta de resultados ni escribir un archivo en ella: puede que la carpeta sea de solo lectura, esté en una memoria USB que se quitó, o que un archivo esté abierto en otro programa (como un visor de PDF).

**Qué hacer:** Cierre cualquier archivo de resultados abierto y vuelva a guardar. Si sigue fallando, elija **Cambiar…** y guarde en otra carpeta, como Documentos.

### TS-RES-015

**El disco se llenó al guardar los resultados.** El portátil o la memoria USB se quedó sin espacio a mitad del guardado. Los archivos escritos antes se conservan; el resto no se guarda.

**Qué hacer:** Libere espacio (vacíe la Papelera o quite fotos de tarjetas antiguas en **Gestionar pruebas**), o elija **Cambiar…** y guarde en una unidad con más espacio; luego vuelva a guardar.

### TS-RES-016

**No se pudieron dibujar las imágenes de las clases.** La gráfica del portátil no pudo dibujar las imágenes de las clases (PNG) para compartir en chats. Los archivos guardados antes de las imágenes se conservan; los de después no se guardaron.

**Qué hacer:** Elige **Elegir qué guardar**, desmarca **Imágenes** y vuelve a guardar: se guarda todo lo demás. Actualizar el controlador gráfico del portátil también puede hacer que las imágenes funcionen. Avisa a los responsables, con el archivo de registro, para que se pueda corregir.

### TS-RES-017

**Ese mensaje es demasiado largo para la pantalla grande.** Un mensaje en la pantalla grande puede tener hasta 90 caracteres, para que se lea desde el otro lado de la sala.

**Qué hacer:** Acorta el mensaje y vuelve a elegir **Mostrar mensaje**.

### TS-RES-018

**tScore todavía está guardando resultados.** Los resultados se guardan de carpeta en carpeta, y el último **Guardar resultados…** todavía está en marcha.

**Qué hacer:** Espera a que termine, o elige **Detener**, y vuelve a guardar. Lo que ya se ha escrito se conserva.

## Etiquetas de tarjeta <a id="card-labels"></a>

### TS-LBL-001

**No hay etiquetas que imprimir.** Con los ajustes elegidos, no hay pilotos para los que imprimir etiquetas.

**Qué hacer:** Comprueba que los pilotos están inscritos y que las categorías o números elegidos los incluyen.

## Puntos del campeonato <a id="series-points"></a>

### TS-SER-001

**El campeonato necesita un nombre.** Un campeonato se guarda con su nombre, así que necesita uno.

**Qué hacer:** Escribe un nombre, por ejemplo «Campeonato de invierno 2027», y vuelve a guardar.

### TS-SER-002

**Ese campeonato ya no está en este portátil.** El archivo del campeonato se borró o se movió mientras la pantalla estaba abierta.

**Qué hacer:** Vuelve a **Puntos del campeonato** y elígelo otra vez, o vuelve a crearlo.

### TS-SER-003

**Esas dos categorías no pueden contar como una.** Una prueba tuvo las dos categorías a la vez, así que cada una tiene sus propios puestos y su propio ganador. Contadas como una sola categoría, esa prueba tendría dos ganadores.

**Qué hacer:** Deja las dos categorías separadas en el campeonato. Si el nombre de la categoría de una prueba simplemente estaba mal, el club puede corregirlo en esa prueba y volver a enviarla.
