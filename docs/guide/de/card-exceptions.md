<!-- translated-from: 1b1b8c65 -->

# Sonderfälle bei Karten <a id="card-exceptions"></a>

Die meisten Karten sind einfach: ein Loch in jeder Sektion und ein Etikett, dessen QR-Code sich
lesen lässt. Diese Seite zeigt, was tScore mit allen anderen macht: eine Korrektur, eine
ausgelassene Sektion, ein ausgerissenes Loch, ein unlesbares Etikett, eine zweimal gescannte
Karte. Eine gute Seite, um sie dem Vereinsvorstand zu zeigen.

tScore folgt einer Regel: **Eine falsche Wertung, die gespeichert wird, ohne dass jemand
hinschaut, ist der schlimmste Fehler. Eine Karte, die angesehen werden muss, kostet ein paar
Sekunden.** Wann immer tScore nicht sicher ist, entscheidet deshalb ein Mensch. tScore rät nie.

## Wer eine Karte speichert <a id="who-saves-a-card"></a>

Standardmäßig speichert ein Mensch jede Karte: tScore zeigt, was es gelesen hat, und nichts wird
gespeichert, bis jemand **Diese Lesung speichern** (Eingabe) drückt.

Eine Karte speichert sich nur selbst, wenn all das zutrifft:

- der Scanplatz hat [automatisches Speichern](event-day.md#automatic-saving) für die
  Veranstaltung eingeschaltet (bei jeder neuen Veranstaltung ist es aus);
- jede Sektion, die der Fahrer fährt, ist eindeutig gelesen, und nach der letzten ist nichts
  gelocht;
- die Karte hat so viele Zeilen wie ihr Kartentyp;
- der Fahrer kam aus dem QR-Code des Etiketts oder wurde eingetippt.

Das gilt für jeden Kartentyp: enthalten, angelernt oder importiert, gelocht oder mit Stift
markiert. Alles andere wartet auf einen Menschen, egal wie es eingestellt ist.

## Eine Zeile lesen <a id="reading-a-row"></a>

Jede Zeile der Karte wird für sich gelesen. Das Bild zeigt erfundene Zeilen einer VIC-16-Karte
(Wertungen 0, 1, 2, 3 und 5, links und rechts der schwarzen Sektionsspalte) und was tScore daraus
macht:

![Elf erfundene Kartenzeilen, A bis K, jede mit einem Pfeil zu einem Abzeichen: ein grüner Haken mit der gelesenen Wertung, ein bernsteinfarbener gestrichelter Rahmen mit einer wahrscheinlichen Wertung oder ein rotes Fragezeichen, damit ein Mensch entscheidet](../images/card-row-exceptions.svg)

- **Grüner Haken**: eindeutig gelesen.
- **Bernsteinfarbener Rahmen mit Dreieck**: wahrscheinlich. Die wahrscheinliche Wertung steht in
  Bernstein da, damit ein Mensch sie an der Karte prüft und mit Eingabe bestätigt. Sie speichert
  sich nie selbst. Hat eine andere Sektion der Karte ein rotes Fragezeichen, bleibt die Wertung in
  Bernstein sichtbar, aber Eingabe schickt die Karte zu Zu prüfen, wo ein Mensch beide wählt.
- **Rotes Fragezeichen**: ein Mensch entscheidet. Mit Eingabe geht die Karte mit ihrem Foto zu
  [Zu prüfen](event-day.md#review-queue).

|     | Auf der Karte                                                                                                                          | Was tScore macht                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A   | Ein Loch                                                                                                                               | Liest diese Wertung.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| B   | Alle Löcher bis auf eins: so korrigiert der Punktrichter einen Fehler                                                                  | Liest die eine nicht gelochte Wertung. Ein Kartentyp, dessen Punktrichter nicht so korrigieren, liest das als mehr als eine Markierung; alle mitgelieferten Kartentypen korrigieren so.                                                                                                                                                                                                                                                                                                          |
| C   | Zwei oder drei Löcher                                                                                                                  | **Mehr als eine Markierung**: ein Mensch entscheidet. tScore wählt nie eine davon.                                                                                                                                                                                                                                                                                                                                                                                                               |
| D   | Alle Löcher gelocht                                                                                                                    | **Mehr als eine Markierung**: ein Mensch entscheidet.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| E   | Gar kein Loch, meist eine ausgelassene Sektion                                                                                         | **Keine Markierung**: ein Mensch entscheidet. Bei einer gelochten Karte gilt die Zeile mit einem Loch an beliebiger Stelle stattdessen als **Unklar**, oder als diese Wertung, wenn es ein ganzes Loch eindeutig bei einer Zahl ist. Eine ausgelassene Sektion wird nie selbst gewertet. Wenn alle unklaren Sektionen der Karte keine Markierung haben, bietet der Scanplatz **Sektionen … als ausgelassen werten: 5** (Taste **5**) an, und ein Mensch wählt das oder schickt die Karte weiter. |
| F   | Ein ausgerissenes oder halbes Loch, oder eines, das zu weit neben seiner Zahl liegt, der Rest der Zeile leer                           | **Wahrscheinlich**: die wahrscheinliche Wertung, zur Bestätigung durch einen Menschen. Nur angeboten, wenn eine Wertung klar heraussticht und der Rest der Zeile leer ist.                                                                                                                                                                                                                                                                                                                       |
| G   | Ein Loch zwischen zwei Wertungen                                                                                                       | **Unklar**: ein Mensch entscheidet.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| H   | Ein Loch und daneben eine schwache oder halbe Markierung                                                                               | **Unklar**: ein Mensch entscheidet. Ein ganz leichter Fleck wird übergangen, weil jedes Feld mit der leeren Karte verglichen wird.                                                                                                                                                                                                                                                                                                                                                               |
| I   | Ein Halbmond am Kartenrand gelocht (0 links, 5 rechts), sonst keine Markierung in der Zeile                                            | **Wahrscheinlich**: ein Mensch bestätigt sie. Der Scanplatz sagt außerdem **Aus einem Halbmond am Kartenrand gelesen**.                                                                                                                                                                                                                                                                                                                                                                          |
| J   | Der Kartenrand neben einer Zeile eingerissen, angekaut oder geknickt                                                                   | **Kartenrand beschädigt**: ein Mensch entscheidet. Ein Schaden wird nie als Wertung gelesen.                                                                                                                                                                                                                                                                                                                                                                                                     |
| K   | Eine mit Stift markierte Karte: Tinte über einer Wertung, ein Kreis darum, ein Strich hindurch oder ein mit dem Stift gestochenes Loch | Wird wie eine gelochte Karte gelesen. Ein unklarer Kreis oder einer um zwei Wertungen geht an einen Menschen.                                                                                                                                                                                                                                                                                                                                                                                    |

Bei einer Veranstaltung mit [zwei Runden auf einer Karte](event-day.md#two-laps-on-one-card)
wird eine Zeile in Runde 1 mit zwei Löchern, deren Sektion in Runde 2 kein Loch hat, als Loch
von Runde 2 in der Zeile von Runde 1 gelesen: Eine Person entscheidet beides anhand der Karte.

Auf einer VIC-16-Karte lochen Punktrichter eine 1 oder 2 oft direkt an der schwarzen
Sektionsspalte. tScore sucht das Loch auch dort und liest es als diese Wertung, wenn es das einzige
Loch in der Zeile ist. Eine Zeile mit einem weiteren Loch geht trotzdem an einen Menschen.

Die Kamera macht mehrere Bilder jeder Karte, während sie still liegt. Sind sie sich bei einer
Sektion nicht einig (die Karte hat sich bewegt oder das Licht geflackert), geht diese Sektion an
einen Menschen.

## Den Fahrer finden <a id="finding-the-rider"></a>

| Situation                                                                                                    | Was tScore macht                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Der QR-Code des Etiketts wird gelesen                                                                        | Fahrer, Tag und Runde kommen aus dem QR-Code.                                                                                                                                                                                                                                        |
| Der QR-Code wird nicht gelesen (Spiegelung, Knick, Fleck)                                                    | tScore liest die große aufgedruckte Nummer auf dem Etikett und die Runde danach und fragt **Ist das die Karte von 26 · Alex Marsh, Runde 2?** Die Karte speichert sich nie selbst. Es schlägt nur einen Fahrer dieser Veranstaltung vor, und nur, wenn jede Ziffer klar ist.         |
| Die Nummer wird gelesen, die aufgedruckte Runde nicht                                                        | tScore nimmt die nächste noch fehlende Runde und sagt in Bernstein: **Die Runde auf dem Etikett wurde nicht gelesen: bitte prüfen.** Mit **L** ändern.                                                                                                                               |
| Kein Etikett, nichts auf dem Etikett lesbar oder ein Etikett einer anderen Veranstaltung                     | **Kein Etikett**: Nummer oder Namen des Fahrers eintippen.                                                                                                                                                                                                                           |
| Der Fahrer steht nicht auf der Nennliste, ist DNS, oder seine Klasse fährt diesen Tag oder diese Runde nicht | Nicht gespeichert. Der Scanplatz sagt, warum. Ist die Karte richtig, Manuelle Eingabe verwenden.                                                                                                                                                                                     |
| Diese Runde ist schon gespeichert                                                                            | **Schon gespeichert**, mit einem anderen Piepton. Nichts wird gespeichert. Stimmt die Lesung überein, die Karte wegnehmen; sonst werden die abweichenden Sektionen markiert. Eingabe ersetzt nie eine gespeicherte Karte: das ist eine eigene Wahl, die im Verlauf der Karte bleibt. |

## Wenn die Karte selbst das Problem ist <a id="when-the-card-itself-is-a-problem"></a>

| Situation                                                           | Was tScore macht                                                                                                                                                                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zwei Karten oder zwei Etiketten im Bild                             | **Eine Karte nach der anderen**. Keine wird gelesen, so wird eine Karte nie unter dem Etikett einer anderen gespeichert.                                                                                                                    |
| Die Karte ist schief, abgeschnitten, zu klein im Bild oder unscharf | Der Scanplatz sagt, was zu tun ist. Nach ein paar Sekunden wird das Foto aufbewahrt. Wurde das Etikett gelesen, geht die Karte als **Nicht lesbar: von Hand eingeben** zu „Zu prüfen“; sonst den Fahrer eintippen und sie dorthin schicken. |
| Ein Kartentyp, den diese Veranstaltung nicht annimmt                | **Eine Karte, die tScore nicht kennt**. Den Kartentyp einrichten oder die Karte in der Manuellen Eingabe eintippen.                                                                                                                         |
| Ein Loch nach der letzten Sektion der Klasse                        | Die Karte geht an einen Menschen: **Über die Sektionen der Klasse hinaus gelocht**. Karte und Klasse des Fahrers prüfen.                                                                                                                    |
| Die Karte hat weniger Zeilen, als die Klasse Sektionen fährt        | Die fehlenden Sektionen bleiben einem Menschen überlassen und werden nie gewertet.                                                                                                                                                          |

Jede am Scanplatz gespeicherte Karte behält ihr Foto, egal wie sie gespeichert wurde, und jede
spätere Änderung durch einen Menschen steht mit Begründung im Verlauf der Karte und im
Prüfprotokoll.
