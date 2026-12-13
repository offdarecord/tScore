<!-- translated-from: 40c86751 -->

# Kartentypen <a id="card-types"></a>

tScore liest die gelochten Punktekarten der Punktrichter mit der Dokumentenkamera. Jede
Kartengestaltung ist ein **Kartentyp**: ihre Größe, wie viele Sektionszeilen sie hat, welche
Spalte für welche Wertung steht und wie tScore sie liest. Öffnen Sie **Kartentypen** auf der
Startseite, um die Typen zu sehen, die dieser Laptop kennt.

- **In tScore enthalten**: Kartentypen, die mit tScore kommen: **VIC 16 sections** (die Karte
  aus Victoria) und **TAS 15 sections** (die 15-zeilige Karte aus Tasmanien). VIC 16 sections
  wurde an genug echten Karten getestet, um eindeutige Karten selbst zu speichern, wenn der
  Scanplatz das [automatische Speichern](event-day.md#automatic-saving) einschaltet. TAS 15 sections ist neu; daher bestätigt eine Person jede damit gelesene Karte, bis er an genug
  echten Karten getestet ist. Hat ein früheres tScore die Karte aus Tasmanien auf diesem Laptop
  importiert, tritt die enthaltene an ihre Stelle, und Veranstaltungen, die mit der importierten
  Kopie eingerichtet wurden, öffnen und lesen wie bisher.
- **Kartentyp aus einem Foto hinzufügen** und **Karte anlernen**: Richten Sie die eigene Karte
  Ihres Vereins ein (siehe
  [Einen Kartentyp aus einem Foto hinzufügen](#add-a-card-type-from-one-photo) und
  [tScore Ihre Karte anlernen](#teach-tscore-your-card)).
- **Auf diesem Laptop importiert**: Kartentypen, die auf diesem Laptop oder aus einer
  `.tscore-card`-Datei eingerichtet wurden. tScore schlägt die Wertungen jeder Karte vor, und eine
  Person bestätigt jede Karte, auch bei eingeschaltetem automatischem Speichern, egal was eine
  Datei sagt. Nach einer Reihe ohne Änderung bestätigter Karten bietet tScore an, einem auf
  diesem Laptop zu vertrauen (siehe [Einem Kartentyp vertrauen](#trusting-a-card-type)); von
  selbst tut es das nie.

## Einen Kartentyp bei einer Veranstaltung verwenden <a id="use-a-card-type-at-an-event"></a>

Jeder Kartentyp auf diesem Laptop wird in der [Einrichtung](before-the-event.md#event-setup)
unter **Kartentypen** angeboten. Eine neue Veranstaltung nimmt anfangs VIC 16 sections und jeden
auf diesem Laptop eingerichteten oder importierten Kartentyp an; haken Sie **TAS 15 sections**
für eine Veranstaltung an, die ihn nutzt. Eine Veranstaltung kann mehr als einen annehmen: Der
Scanplatz liest jede Karte als den Typ, zu dem sie passt (siehe
[Veranstaltungen mit mehr als einem Kartentyp](event-day.md#events-with-more-than-one-card-type)).

Ein angelernter oder importierter Kartentyp wird gegen seine eigene leere Karte gelesen, und eine
Person bestätigt jede damit gelesene Karte, bis ihm auf diesem Laptop vertraut wird.

Der Scanplatz findet Karten an ihrer schwarzen Spalte. Ein auf andere Weise eingerichteter
Kartentyp (zum Beispiel durch Markieren seiner Ecken, wie bei manchen angelernten Kartentypen)
wird vom Scanplatz nie ausprobiert; seine Karten können also als ein anderer Typ gelesen werden.
Einrichtung und Kartentypen sagen das daneben: _„Die Kamera findet diesen Kartentyp nicht von
selbst.“_ Wählen Sie **Neu einrichten** und machen Sie ein Foto einer leeren Karte (siehe
[Einen Kartentyp aus einem Foto hinzufügen](#add-a-card-type-from-one-photo)).

Die Veranstaltungsdatei nennt ihre Kartentypen, enthält sie aber nicht. Bringen Sie eine
Veranstaltung auf einen anderen Laptop, importieren Sie dort auch ihre angelernten oder
importierten Kartentypen. Bis dahin sagt tScore, welcher fehlt, und seine Karten werden unter
Manuelle Eingabe eingetippt (siehe
[Ein Kartentyp, der nicht auf diesem Laptop ist](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## Was passiert, wenn eine Karte gelesen wird <a id="what-happens-when-a-card-is-read"></a>

Die Kamera liest jede Karte, egal welchen Kartentyps. Unterschiedlich ist, was danach passiert:
Standardmäßig bestätigt eine Person jede Karte, und das
[automatische Speichern](event-day.md#automatic-saving), am Scanplatz eingeschaltet, lässt
eindeutige Karten eines getesteten Kartentyps sich selbst speichern.

| Die Karte …                                                                                                                                                              | Automatisches Speichern an und ein getesteter Kartentyp                                                          | Automatisches Speichern aus oder ein noch nicht getesteter Kartentyp                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ist eindeutig: jede Sektion, die der Fahrer fährt, ist gelesen, und dahinter ist nichts gelocht                                                                          | **Nach der Wartezeit gespeichert.** Sie zählt herunter; Eingabe speichert sofort, Esc hält an.                   | **Mit dem Gelesenen angezeigt.** Prüfen Sie sie und drücken Sie **Diese Lesung speichern** (Eingabe). Bis dahin wird nichts gespeichert. |
| hat eine Sektion, die tScore nicht sicher lesen kann (kein Loch, zwei Löcher, ein schwaches oder eingerissenes Loch), oder Löcher hinter der letzten Sektion des Fahrers | **Am Scanplatz angezeigt.** Drücken Sie **Zu „Zu prüfen“ schicken** (Eingabe).                                   | Ebenso.                                                                                                                                  |
| lässt sich nicht zuordnen (Fahrer nicht in der Veranstaltung, Runde schon da, falscher Tag oder falsche Runde)                                                           | **Nicht gespeichert.** Der Scanplatz sagt, warum; berichtigen Sie Etikett oder Nennung und lesen Sie sie erneut. | Ebenso.                                                                                                                                  |

**Eine Karte nach Zu prüfen zu schicken speichert sie.** Die Karte und ihr **Foto** werden sofort
gespeichert. Die Sektionen, die tScore eindeutig gelesen hat, bleiben; die unsicheren bleiben
leer. Unter Zu prüfen sieht sich eine Person das Foto an und füllt die Lücken, und die Runde des
Fahrers ist vollständig, sobald sie das getan hat. Nichts wird weggeworfen, und Sie brauchen die
Papierkarte nicht auf einem eigenen Stapel aufzuheben.

**Jede gespeicherte Karte behält ihr Foto**, egal auf welchem Weg sie gespeichert wurde:
automatisch, mit Eingabe bestätigt oder nach Zu prüfen geschickt. Die Fotos liegen im Ordner
`cards` der Veranstaltung und lassen sich später über die Karten des Fahrers öffnen, für Proteste
oder zur Kontrolle. Unter Manuelle Eingabe eingetippte Karten haben kein Foto.

**Esc** am Scanplatz verwirft die aktuelle Lesung, ohne etwas zu speichern, damit Sie die Karte
erneut lesen können.

**Welche Kartentypen können sich selbst speichern?** Keiner, solange der Scanplatz das
[automatische Speichern](event-day.md#automatic-saving) nicht einschaltet, und dann nur in tScore
enthaltene Kartentypen, die an genug echten Karten getestet wurden, ohne je eine falsche Wertung
zu speichern: Die Karte aus Victoria wurde an 464 Sektionszeilen ohne falsche Wertung getestet.
Ein Kartentyp, den Sie einrichten oder importieren, verlangt anfangs, dass Sie jede Karte
bestätigen. Nach einer Reihe bestätigter Karten, die keine Änderung brauchten, **bietet** tScore
an, ihm auf diesem Laptop zu vertrauen; bis Sie annehmen, fragt es weiter. Eine still
gespeicherte falsche Wertung ist der teuerste Fehler, den der Scanner machen kann.

[Sonderfälle bei Karten](card-exceptions.md) zeigt Fall für Fall, was tScore mit einer Korrektur,
einer ausgelassenen Sektion, einem ausgerissenen Loch, einem unlesbaren Etikett und mehr macht.

## Einen Kartentyp aus einem Foto hinzufügen <a id="add-a-card-type-from-one-photo"></a>

Ist die Karte Ihres Vereins nicht in tScore enthalten und hat Ihnen kein anderer Verein eine
`.tscore-card`-Datei geschickt, richten Sie sie aus einem Foto einer leeren Karte ein. Das meiste,
was tScore braucht, ist auf die Karte gedruckt; es liest es also aus dem Druck: die schwarze
Sektionsspalte, wie viele Zeilen es gibt, wo die Wertungsfelder in jeder Zeile liegen, und die
Form der Karte. Es dauert eine Minute.

1. Öffnen Sie **Kartentypen** und wählen Sie **Kartentyp aus einem Foto hinzufügen …**. (Der
   Scanplatz bietet das auch an, einmal, wenn er eine Karte mit schwarzer Spalte sieht, zu der
   keiner der Kartentypen der Veranstaltung passt.)
2. Legen Sie eine leere Karte auf die schwarze Unterlage, Kopf nach oben, und wählen Sie **Leere
   Karte fotografieren**. Ist die Fläche um die Karte nicht die dunkle Unterlage, sagt tScore
   **Legen Sie die Karte auf die schwarze Unterlage**; auf einem hellen Tisch oder Papier nimmt es
   das Foto nicht, weil ein heller Hintergrund das Bild der leeren Karte verdirbt.
3. tScore zeigt die Karte mit dem, was es gefunden hat, darauf gezeichnet (die Zeilen in Blau, ein
   roter Kreis auf jedem Wertungsfeld, die Wertung jedes Feldes darüber) und eine Zeile wie
   _15 Sektionen · Wertungen 0 1 | 2 3 5 · gelocht. Stimmt das?_ Vergleichen Sie mit der Karte:
   - **Name des Kartentyps**: Ändern Sie ihn in den Namen Ihrer Karte.
   - **Wertungen, von links nach rechts**: tScore schlägt die Wertungen der regionalen Karte vor,
     0 und 1 links der Spalte und 2, 3 und 5 rechts davon. Stehen die Felder Ihrer Karte für
     andere Wertungen, tippen Sie diese ein. tScore liest die gedruckten Ziffern nicht; es sagt
     daher, wenn die Felder nicht zur regionalen Karte passen und ihre Wertungen geraten sind.
   - **Wie Punktrichter eine Wertung markieren** (gelochtes Loch, mit einem Stift gemachtes Loch
     oder Tinte) und **Wie Punktrichter einen Fehler korrigieren**: je ein Klick.
4. Wählen Sie **Ja, speichern**. Der Kartentyp steht dann unter **Auf diesem Laptop importiert**.
   Oder wählen Sie **Nicht ganz**, um [Karte anlernen](#teach-tscore-your-card) mit allem bisher
   Gefundenen schon ausgefüllt zu öffnen, und ändern Sie dort, was nicht stimmt.

Ein Foto kann keine Millimeter messen; tScore zeigt daher die Form der Karte (wie viele Male so
hoch wie breit) statt einer Größe. Es misst alles, was es liest, in Breiten der schwarzen Spalte
der Karte; die Größe der Karte ändert also nie, wie Karten gelesen werden. Soll der Kartentyp die
echte Größe der Karte enthalten, wählen Sie **Nicht ganz** und tippen Sie sie unter Karte
anlernen ein, mit einem Lineal gemessen.

tScore setzt die Zeilen auf die gedruckten Linien dazwischen; es kommt daher zurecht mit:

- **Sektionsnummern, die die Spalte füllen**, etwa einer zweistelligen 15 über die ganze Breite.
- **Einer Kopfzeile, die niedriger oder höher ist als eine Wertungszeile**, von etwa 0,4 bis 1,2
  Zeilen Höhe. Am Scanplatz darf das Etikett eines Fahrers den größten Teil des Kopfes verdecken,
  solange die Linie der obersten Zeile sichtbar ist.
- **Einer schwarzen Spalte, die in der Kamera dunkelgrau herauskommt**.
- **Einer Kamera, die nicht rechtwinklig zur Karte steht**: tScore lässt Zeilen zu, die an einem
  Ende der Karte bis zu etwa einem Fünftel kürzer aussehen als am anderen (die Karte an diesem Ende
  etwas schmaler), wie eine etwa 15° aus der Senkrechten geneigte Dokumentenkamera sie zeigt.
  Darüber hinaus stellen Sie die Kamera rechtwinklig über die Unterlage und machen das Foto neu.
  Derselbe Spielraum gilt am Scanplatz.

Ein Kartentyp wird nur mit seiner eigenen Zeilenzahl gelesen. Eine Karte mit mehr oder weniger
Zeilen (zum Beispiel eine 15-zeilige Karte unter einem 16-zeiligen Kartentyp) wird überhaupt nicht
als dieser Typ gelesen: Richten Sie für sie einen Kartentyp aus einer leeren Karte ein.

Zeigt das Foto keine Karte, oder ist die Karte abgeschnitten, zu klein oder zu weit gedreht, sagt
tScore das: Machen Sie das Foto neu. Sieht tScore die Karte, kann aber ihren Aufbau nicht lesen
(sie hat keine schwarze Spalte, oder die Zeilen oder Wertungsfelder sind nicht zu finden), öffnet
sich Karte anlernen mit dem, was es gefunden hat. Nichts wird je gespeichert, ohne dass Sie
Speichern wählen.

tScore behält jedes Foto, das es auf diese Weise liest, ob die Lesung geklappt hat oder nicht,
damit ein Problem untersucht werden kann, ohne das Foto neu zu machen. Es behält die letzten 20,
im Ordner `card-setup` im Datenordner von tScore (neben dem Ordner `logs`), jedes mit einer Notiz,
was gefunden wurde. Schlägt eine Lesung fehl, speichert **Dieses Foto speichern …** das Foto an
einem Ort Ihrer Wahl, um es mit einer Problemmeldung zu schicken. Um alle zu schicken, haken Sie
**Kartenfotos beifügen** unter [Problem melden](troubleshooting.md#get-help) an.

## tScore Ihre Karte anlernen <a id="teach-tscore-your-card"></a>

**Karte anlernen** ist der Weg Schritt für Schritt, für eine Karte, die ein Foto nicht beschreiben
kann (zum Beispiel eine Karte ohne schwarze Sektionsspalte), oder um zu ändern, was das Foto
gefunden hat. Es dauert etwa zehn Minuten und braucht eine leere Karte, 5 bis 10 ausgefüllte
Karten (erfundene Wertungen gehen), ein Lineal und die Dokumentenkamera auf ihrer schwarzen
Unterlage, oder Fotos der Karten (siehe [Aus Fotos anlernen](#teach-from-photos)).

Öffnen Sie **Kartentypen** und wählen Sie **Karte anlernen …**. Der Assistent hat neun kurze
Schritte; **Vorheriger Schritt** geht jederzeit zu einem früheren zurück.

1. **Leere Karte.** Legen Sie eine leere Karte auf die Unterlage, Kopf nach oben, und wählen Sie
   **Leere Karte fotografieren**. Markieren Sie ihre vier Ecken: Klicken Sie nacheinander auf
   jede, oben links beginnend und im Uhrzeigersinn herum, oder bewegen Sie das Kreuz mit den
   Pfeiltasten und drücken Sie an jeder Ecke die Eingabetaste.
2. **Größe und Zeilen.** Tippen Sie einen Namen für den Kartentyp ein, Breite und Höhe der Karte
   in Millimetern (mit einem Lineal gemessen) und wie viele Sektionszeilen sie hat.
3. **Die Karte finden.** Hat die Karte eine durchgehende schwarze Spalte in der Mitte, findet
   tScore jede Karte selbst. Sonst kann der Scanplatz sie nicht lesen, und ihre Karten werden
   unter Manuelle Eingabe eingetippt.
4. **Spalten.** Die leere Karte wird gerade gerückt gezeigt, mit Hilfslinien darauf: die Zeilen
   in Blau, die Spalte jeder Wertung in Orange und der in jedem Feld gelesene Kreis in Rot. Ändern
   Sie die Zahlen, bis die Hilfslinien auf den Zeilen und Wertungsfeldern Ihrer Karte sitzen, und
   stellen Sie die Wertung ein, für die jede Spalte steht. Eine Karte braucht 3 bis 10
   Wertungsspalten. Jeder rote Kreis gehört **auf eine gedruckte Wertungsziffer**, wo das Loch
   hinkommt, nicht in die Lücke zwischen zwei Ziffern: Der Schritt zeigt ein gezeichnetes
   Beispiel, wie es richtig aussieht, und den Fehler, den es zu vermeiden gilt.
5. **Markieren.** Wie Punktrichter eine Wertung markieren: ein gelochtes Loch, ein mit einem Stift
   gemachtes Loch oder Tinte.
6. **Korrekturen.** Wie Punktrichter einen Fehler korrigieren: indem sie jede Wertung außer der
   richtigen markieren, gar nicht, oder indem sie die falsche Markierung durchstreichen.
7. **Ausgefüllte Karten.** Zeigen Sie tScore mindestens 3 ausgefüllte Karten, eine nach der
   anderen; 5 bis 10 sind besser, mit ein oder zwei korrigierten Zeilen. tScore liest jede Karte
   und trägt ein, was es gelesen hat: Vergleichen Sie jede Zeile mit der Karte und berichtigen Sie
   alles Falsche; für eine leere Zeile wählen Sie **keine Markierung**.
8. **Wie es liest.** tScore schlägt aus Ihren Karten seine Leseeinstellungen vor (die
   **Markierungsschwelle** und den **Sicherheitsabstand**) und zeigt dann Karte für Karte, wie
   viele Zeilen es richtig gelesen hat, wie viele es einer Person überlassen hat und wie viele es
   falsch gelesen hat. Sie können die Einstellungen ändern und sehen, wie sich die Ergebnisse
   ändern; **Vorschlag von tScore übernehmen** stellt sie zurück.
9. **Speichern.** Wählen Sie **Kartentyp speichern**. Er steht dann unter **Auf diesem Laptop
   importiert** und wird von da an in der Einrichtung angeboten.

Ein Kartentyp, den Sie anlernen, wird immer mit Hilfe gelesen: tScore schlägt die Wertungen jeder
Karte vor, und eine Person bestätigt jede Karte. Nur das Bild der leeren Karte wird mit ihm
aufbewahrt; die ausgefüllten Karten werden nie gespeichert oder geteilt.

Wählen Sie nach dem Speichern **Mit den Betreuern teilen …**, um eine `.tscore-card`-Datei zu
speichern und an die Betreuer von tScore zu mailen, wie unter
[Den Kartentyp Ihres Vereins teilen](#share-your-clubs-card-type), damit eine spätere Version
Ihre Karte für jeden Verein enthält.

> [!TIP]
> Um den Assistenten ohne Kamera auszuprobieren, wählen Sie **Mit einer gezeichneten Karte üben**
> und **Gezeichnete ausgefüllte Karte hinzufügen**: tScore zeichnet die regionale Karte
> (43 × 145 mm, 16 Zeilen) zum Anlernen.

### Aus Fotos anlernen <a id="teach-from-photos"></a>

Jeder Bildschritt bietet auch **Foto verwenden …**: Öffnen Sie ein JPEG oder PNG der Karte, statt
mit der Kamera ein Bild zu machen. Nutzen Sie das, um die Karte einer anderen Region aus Fotos
anzulernen, die ein Verein mailt, um tScore vor dem Kauf der Kamera mit einem Handy oder
Flachbettscanner auszuprobieren, oder um aus denselben Bildern erneut anzulernen. Es geht ohne
angeschlossene Kamera, und Fotos und Kamerabilder lassen sich mischen. Markieren Sie die vier
Ecken wie bei einem Kamerabild: Das richtet auch ein schräg aufgenommenes Foto gerade. Große Fotos
werden auf die Arbeitsgröße der Kamera verkleinert. Fotos bleiben auf diesem Laptop.

Ein Handyfoto hat anderes Licht, andere Schärfe und einen anderen Winkel als die
Dokumentenkamera auf ihrem Ständer. Die Form der Karte überträgt sich gut, die Leseeinstellungen
vielleicht nicht. Ein nur aus Fotos angelernter Kartentyp zeigt unter Kartentypen **Aus Fotos
angelernt: mit Ihrer Kamera prüfen**: Scannen Sie vor der Veranstaltung ein paar ausgefüllte
Karten damit am Scanplatz, und lernen Sie ihn mit Kamerabildern neu an, wenn viele Zeilen an eine
Person gehen. Er wird so oder so mit Hilfe gelesen; eine leicht danebenliegende Einstellung
bedeutet also mehr Karten zum Prüfen, nie eine gespeicherte falsche Wertung.

Kartenfotos können Namen von Fahrern zeigen. Decken Sie die Namen ab oder machen Sie sie
unkenntlich, bevor Sie ein Foto machen oder verschicken, wo immer Sie können.

## Einen Kartentyp importieren <a id="import-a-card-type"></a>

Wenn Ihnen ein anderer Verein eine `.tscore-card`-Datei schickt (per E-Mail oder auf einem
USB-Stick):

1. Öffnen Sie **Kartentypen** und wählen Sie **Kartentyp importieren …**.
2. Wählen Sie die Datei. tScore prüft sie und führt sie dann unter **Auf diesem Laptop
   importiert**.

Eine neuere Datei für denselben Kartentyp zu importieren ersetzt die alte. Eine Datei, die kein
Kartentyp ist oder beschädigt oder verändert wurde, wird abgelehnt, und nichts ändert sich (siehe
[TS-CARD-009](errors.md#ts-card-009)). Ein in tScore enthaltener Kartentyp kann nicht durch eine
Datei ersetzt werden ([TS-CARD-010](errors.md#ts-card-010)).

Importierte Kartentypen liegen in den Einstellungen von tScore auf diesem Laptop; importieren Sie
die Datei also auf jedem Laptop, der Karten liest.

## Einen Kartentyp umbenennen <a id="rename-a-card-type"></a>

Wählen Sie **Umbenennen …** neben einem Kartentyp unter **Auf diesem Laptop importiert** und
tippen Sie seinen neuen Namen ein. Nur der Name ändert sich: Wie tScore die Karte liest, und jede
Veranstaltung, die ihn nutzt, bleiben, wie sie sind. Namen dürfen nicht leer sein, und jeder
Kartentyp auf diesem Laptop braucht einen eigenen. In tScore enthaltene Kartentypen behalten ihre
mitgelieferten Namen.

Eine geteilte Datei trägt den Namen des Kartentyps zum Zeitpunkt des Teilens. Eine neuere Datei
für einen Kartentyp zu importieren, den Sie schon haben, behält den Namen, den Sie ihm hier
gegeben haben.

## Einem Kartentyp vertrauen <a id="trusting-a-card-type"></a>

Ein auf diesem Laptop eingerichteter oder importierter Kartentyp beginnt damit, dass eine Person
jede Karte bestätigt. Am Scanplatz zählt tScore die Karten dieses Typs, die hintereinander ohne
Änderung bestätigt wurden, jede mit allen Zeilen eindeutig gelesen. Nach 20 fragt es **… vertrauen?**:
Wählen Sie **Vertrauen**, damit seine eindeutig gelesenen Karten sich auf diesem Laptop selbst
speichern, wenn das [automatische Speichern](event-day.md#automatic-saving) eingeschaltet ist,
wie es VIC 16 sections kann, oder **Jetzt nicht**, um die Zählung neu zu beginnen. Eine Karte,
die einen Blick braucht oder die Sie erneut lesen, beginnt die Zählung ebenfalls neu.

tScore vertraut einem Kartentyp nie von selbst. Mit Stift oder Tinte markierte Kartentypen
bleiben von einer Person bestätigt, bis sie an echten Karten abgestimmt sind. Den Kartentyp erneut
zu speichern (neu angelernt oder eine neuere Datei) lässt ihn von vorn beginnen.

## Den Kartentyp Ihres Vereins teilen <a id="share-your-clubs-card-type"></a>

Ist der Kartentyp Ihres Vereins noch nicht in tScore enthalten, teilen Sie ihn mit den Betreuern
von tScore, damit eine spätere Version ihn für jeden Verein enthält.

1. Öffnen Sie **Kartentypen** und wählen Sie **Teilen …** neben dem Kartentyp.
2. Prüfen Sie **Was die Datei enthält**: die Einstellungen des Kartentyps und ein Bild einer
   leeren Karte, sonst nichts. Fahrer, Wertungen oder Angaben zur Veranstaltung sind nie in der
   Datei.
3. Tippen Sie, wenn Sie möchten, Ihren **Verein** und Ihr **Bundesland** ein, damit die Betreuer
   Sie nennen können.
4. Wählen Sie **Datei speichern …** und wählen Sie, wo sie gespeichert wird.
5. Wählen Sie **Per E-Mail senden …**. Ihr eigenes E-Mail-Programm öffnet sich mit einer schon
   ausgefüllten E-Mail an die Betreuer. **Hängen Sie die gespeicherte Datei selbst an** und
   senden Sie sie. **Datei zeigen** öffnet den Ordner, in dem sie liegt.

tScore sendet nie selbst etwas; Sie können die Datei also am Veranstaltungsort speichern und
später von zu Hause mailen. Nutzen Sie Webmail, wählen Sie **Adresse kopieren** und fügen Sie sie
in eine neue E-Mail ein. Haben Sie ein GitHub-Konto, können Sie stattdessen das Formular **New
card type** (auf Englisch) nutzen.

> [!TIP]
> Bis eine Version Ihren Kartentyp enthält, geben Sie die `.tscore-card`-Datei direkt an andere
> Vereine weiter: Sie können sie genauso importieren.
