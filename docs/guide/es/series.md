<!-- translated-from: 4b0befb2 -->

# Puntos del campeonato <a id="series-points"></a>

Muchos clubes organizan sus trials como un campeonato y publican una tabla de puntos después de
cada prueba. tScore la calcula a partir de los resultados **definitivos** de cada prueba, así
nadie tiene que copiar resultados en una hoja de cálculo.

## Crear un campeonato <a id="make-a-series"></a>

1. En Inicio, elige **Puntos del campeonato**.
2. Escribe el nombre del campeonato (por ejemplo "Campeonato de invierno 2027") y elige
   **Crear el campeonato**.
3. En **Pruebas**, añade la prueba de cada fecha: elígela en **Añadir una prueba de tus
   pruebas**, o elige **Añadir desde un archivo…** y busca su `event.sqlite`. Las pruebas se
   numeran por fecha.

Los campeonatos se guardan en la carpeta **Series**, dentro de la carpeta de pruebas de tScore
(consulta [Dónde se guardan tus pruebas](getting-started.md#where-your-events-are-kept)), un
archivo pequeño por campeonato. Quitar una prueba o un campeonato nunca cambia las pruebas en
sí.

**¿Pruebas organizadas por otros clubes?** Cuando varios clubes comparten un campeonato, cada
prueba se puntúa en un portátil distinto. Consulta
[Un campeonato organizado por varios clubes](series-across-clubs.md) para reunir todas las
pruebas en un mismo portátil y calcular la tabla.

## Reglas <a id="rules"></a>

- **Puntos para el 1.º, 2.º, 3.º…**: la escala habitual es 25, 22, 20, 18, 16, y luego de 15 a 1.
  Escribe la escala de tu club y elige **Guardar los puntos**. Los puestos más allá del final
  suman 0.
- **Pruebas que cuentan**: todas, o solo las mejores pruebas de cada piloto (por ejemplo, las 3
  mejores de 4). Con las mejores pruebas, la tabla muestra el total completo y el total de las
  mejores pruebas.
- **Totales iguales**: compartir el puesto (1, 2, 2, 4), o desempatar por más victorias en pruebas y,
  después, por el mejor resultado en la prueba más reciente.

Los pilotos DNF (no terminó) y **Sin premio** suman 0 en esa prueba (un piloto que no terminó un día
de una prueba de varios días es DNF en esa prueba). Una prueba que el piloto no corrió queda en
blanco. Los pilotos fuera de competición no suman puntos del campeonato y no aparecen en la tabla.

Cada categoría tiene su propia tabla, emparejada por el nombre de la categoría (consulta [Categorías](#classes) para una categoría con otro nombre en una prueba). Los pilotos se
emparejan por **número de licencia**, o por nombre cuando no lo hay, así que un dorsal nuevo en
una prueba posterior no importa. Los números de licencia vienen de la lista de inscritos de cada
prueba (las exportaciones de Ridernet y Entryplace los incluyen). Los pilotos de sidecar se
emparejan por licencia cuando ambos la tienen y, si no, por sus nombres. Los nombres se emparejan
sin tener en cuenta mayúsculas, espacios ni acentos. Un piloto que cambia de categoría tiene una
línea en cada categoría.

Los números de licencia solo se usan para emparejar. Nunca aparecen en la tabla, el PDF ni el
CSV.

### Revisar estos pilotos <a id="check-these-riders"></a>

tScore no adivina. Cuando una categoría tiene uno de estos casos, la pantalla del campeonato lo
muestra en **Revisa estos pilotos en las listas de inscritos**:

- **Un número de licencia con dos nombres** (por ejemplo "Sam Stone" en una prueba y "Samuel
  Stone" en otra): cuenta como un solo piloto, con el nombre de la prueba más reciente. Comprueba
  que no sea un número de licencia mal escrito.
- **Un nombre con dos números de licencia**: cuentan como pilotos distintos. Pueden ser dos
  pilotos con el mismo nombre; si son la misma persona, pide al club que organizó la prueba que
  revise su lista de inscritos.

Una prueba registrada sin número de licencia para un piloto se une al piloto con ese nombre,
salvo que dos números de licencia compartan el nombre; entonces queda en una línea propia.

### ¿Mismo piloto? <a id="same-rider"></a>

Un piloto sin número de licencia se empareja solo por el nombre, así que "Sam Stone" en una prueba
y "Samuel Stone" en otra forman dos líneas y se reparten los puntos. La pantalla de la serie
muestra parejas así en **¿Mismo piloto?**: dos líneas de la misma categoría que nunca corrieron la
misma prueba, en las que el nombre está abreviado en una (Sam y Samuel, Bill y William), una tiene
segundo nombre o los nombres se diferencian en una letra (Jon y John).

Para cada pareja, elige **Mismo piloto** para contarlas como una sola línea, con el nombre de la
última prueba, o **Pilotos distintos** para mantenerlas separadas y no volver a preguntar. No se
une nada hasta que elijas. Tu respuesta se guarda con la serie y cambia la tabla, el PDF y el CSV,
pero nunca las pruebas. Cada respuesta aparece en **Tus respuestas**, con **Deshacer**.

**Pilotos distintos** también separa un número de licencia con dos nombres, cuando de verdad son
dos personas.

## Categorías <a id="classes"></a>

La lista **Categorías** muestra cada nombre de categoría de las pruebas que cuentan, y las pruebas
en que aparece, por ejemplo "Masters 35+: Prueba 3". Un nombre que solo está en una prueba destaca.

Cuando un club llamó de otra forma a una categoría (por ejemplo "Masters 35+" en una prueba y
"Masters" en las demás), elige **Cuenta como** junto al nombre raro y escoge la categoría del
campeonato, aquí "Masters". La tabla muestra entonces una sola categoría Masters, en el lugar de
Masters, con cada piloto en una línea a lo largo de todas las pruebas. Las mejores pruebas, los
empates y los apellidos de juveniles funcionan como en cualquier categoría: si alguno de los dos
nombres era una categoría juvenil, los apellidos se muestran como inicial en toda la categoría.

> [!TIP]
> Corrige aquí los nombres de categoría raros, no cambiando el nombre de la categoría en la prueba.
> "Cuenta como" se guarda en el archivo del campeonato y nunca cambia las pruebas, así que sigue
> valiendo cuando un club envía una prueba corregida. Elige **Ella misma** para que la categoría
> vuelva a contar por separado.

tScore nunca cuenta por sí mismo una categoría como otra: nombres distintos pueden significar
reglas distintas, por ejemplo "Veterans 55 Plus" y "Veterans 60+".

Una prueba que corrió **las dos** categorías no puede contarlas como una: cada una tiene su propio
1.er puesto, así que esa prueba tendría dos ganadores. tScore se niega y dice qué prueba, por
ejemplo "La prueba 2 tuvo Masters y Masters 35+: sus puestos no se pueden juntar." Si una
prueba enviada más tarde corre las dos, las dos categorías vuelven a sumarse por separado y la
lista dice por qué.

## Qué pruebas cuentan <a id="which-rounds-count"></a>

Solo cuentan las pruebas con resultados **definitivos** (consulta
[Marcar los resultados como definitivos](results.md#mark-results-final)). Una prueba que aún no es
definitiva, o que se ha reabierto para una corrección, aparece en **Aún no cuentan** hasta que se
marque de nuevo como definitiva.

## Guardar la tabla para compartirla <a id="save-the-tally-to-share"></a>

Elige **Guardar PDF…** o **Guardar CSV…**. Activa **Apellidos de juveniles como inicial** para
aplicar esa regla a las categorías juveniles de todas las pruebas, como en los resultados de una
prueba.
