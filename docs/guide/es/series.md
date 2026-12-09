<!-- translated-from: edb9a205 -->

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
- **Empates**: compartir el puesto (1, 2, 2, 4), o desempatar por más victorias en pruebas y,
  después, por el mejor resultado en la prueba más reciente.

Los pilotos DNF (no terminó) y **Sin premio** suman 0 en esa prueba. Una prueba que el piloto
no corrió queda en blanco. Los pilotos fuera de competición no suman puntos del campeonato y no
aparecen en la tabla.

Cada categoría tiene su propia tabla, emparejada por el nombre de la categoría. Los pilotos se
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

## Qué pruebas cuentan <a id="which-rounds-count"></a>

Solo cuentan las pruebas con resultados **definitivos** (consulta
[Marcar los resultados como definitivos](results.md#mark-results-final)). Una prueba que aún no es
definitiva, o que se ha reabierto para una corrección, aparece en **Aún no cuentan** hasta que se
marque de nuevo como definitiva.

## Guardar la tabla para compartirla <a id="save-the-tally-to-share"></a>

Elige **Guardar PDF…** o **Guardar CSV…**. Marca **Apellidos de juveniles como inicial** para
aplicar esa regla a las categorías juveniles de todas las pruebas, como en los resultados de una
prueba.
