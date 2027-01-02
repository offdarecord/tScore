<!-- translated-from: d81eba26 -->

# Kartentypen <a id="card-types"></a>

tScore liest die gelochten Punktekarten der Punktrichter mit der Dokumentenkamera. Jede
Kartengestaltung ist ein **Kartentyp**: ihre Größe, wie viele Sektionszeilen sie hat, welche
Spalte für welche Wertung steht und wie tScore sie liest. Öffnen Sie **Kartentypen** auf der
Startseite, um die Typen zu sehen, die dieser Laptop kennt.

- **In tScore enthalten**: Kartentypen, die mit tScore kommen: **VIC 16 sections** (die Karte
  aus Victoria), **TAS 15 sections** (die 15-zeilige Karte aus Tasmanien), **TAS small 15
  sections** (die kleinere 15-zeilige Karte aus Tasmanien, mit niedrigeren Zeilen) und **NZ South
  Island 15 sections** (eine gelochte Karte ohne schwarze Spalte, gefunden an ihrer Form und ihrem
  Druck). Hat ein früheres tScore die Karte aus Tasmanien importiert oder haben Sie die kleine
  tasmanische oder die neuseeländische Karte aus einem Foto eingerichtet, auf diesem Laptop, tritt die enthaltene an ihre Stelle, und
  Veranstaltungen, die mit Ihrer Kopie eingerichtet wurden, öffnen und lesen wie bisher.
- **Kartentyp aus einem Foto hinzufügen**: Richten Sie die eigene Karte Ihres Vereins ein, gleich
  welcher Gestaltung (siehe
  [Einen Kartentyp aus einem Foto hinzufügen](#add-a-card-type-from-one-photo)).
- **Auf diesem Laptop importiert**: Kartentypen, die auf diesem Laptop oder aus einer
  `.tscore-card`-Datei eingerichtet wurden.

> [!IMPORTANT]
> **tScore liest nur gelochte Karten.** Mit Stift markierte Karten (ein mit dem Stift gestochenes
> Loch, Tinte über einer Zahl, ein Kreis darum oder ein Strich hindurch) werden nicht mit der Kamera
> gelesen: Geben Sie sie unter **Manuelle Eingabe** ein. Ein in einer früheren Version für
> Stiftmarkierungen eingerichteter Kartentyp, etwa **ACT 10 sections**, bleibt auf dem Laptop, damit
> eine damit eingerichtete Veranstaltung weiter öffnet. Er wird für neue Veranstaltungen nicht
> angeboten, lässt sich nicht erneut importieren, und der Scanplatz verweist auf die Manuelle Eingabe.

Jeder Kartentyp, ob in tScore enthalten oder auf diesem Laptop hinzugefügt, wird am Scanplatz gleich gespeichert: Eine Person bestätigt jede Karte, außer der Scanplatz schaltet das [automatische Speichern](event-day.md#automatic-saving) ein. Das entscheidet der Scanplatz, nicht der Kartentyp.

## Einen Kartentyp bei einer Veranstaltung verwenden <a id="use-a-card-type-at-an-event"></a>

Jeder Kartentyp auf diesem Laptop wird in der [Einrichtung](before-the-event.md#event-setup)
unter **Kartentypen** angeboten. Bei einer neuen Veranstaltung sind anfangs die Kartentypen
ihres Vereins angekreuzt, wenn tScore den Verein kennt (sonst VIC 16 sections), und jeder auf
diesem Laptop eingerichtete oder importierte Kartentyp. tScore merkt sich Ihre Änderungen für die
nächste Veranstaltung dieses Vereins. Bei jedem anderen Verein haken Sie **TAS 15 sections**,
**TAS small 15 sections** oder **NZ South Island 15 sections** für eine Veranstaltung an, die ihn
nutzt. Eine Veranstaltung kann mehr als einen annehmen, etwa beide tasmanischen Karten, wenn ein
Verein zwei Kartenbestände aufbraucht: Der Scanplatz liest jede Karte als den Typ, zu dem sie passt (siehe
[Veranstaltungen mit mehr als einem Kartentyp](event-day.md#events-with-more-than-one-card-type)).

Ein angelernter oder importierter Kartentyp wird gegen seine eigene leere Karte gelesen.

Der Scanplatz findet eine Karte an ihrer schwarzen Sektionsspalte oder, wenn ihr Kartentyp keine hat,
an ihrer Form und ihrem Druck. Ein Kartentyp, den die Kamera auf keine der beiden Arten findet, sagt
das in der Einrichtung und unter Kartentypen: _„Die Kamera findet diesen Kartentyp nicht von
selbst.“_ Seine Karten werden über die manuelle Eingabe eingetippt. Um es noch einmal zu versuchen,
wählen Sie **Neu einrichten** und machen Sie ein neues Foto einer leeren Karte (siehe
[Einen Kartentyp aus einem Foto hinzufügen](#add-a-card-type-from-one-photo)).

Eine Veranstaltung, die Sie mit **Als eine Datei speichern …** auf einen anderen Laptop bringen,
nimmt ihre angelernten oder importierten Kartentypen mit (siehe
[Diese Veranstaltung teilen oder verschieben](backups.md#share-or-move-this-event)). Eine
wiederhergestellte Sicherung oder ein von Hand kopierter Veranstaltungsordner nennt sie nur:
Importieren Sie sie dann auch auf dem anderen Laptop. Bis dahin sagt tScore, welcher fehlt, und seine Karten werden unter
Manuelle Eingabe eingetippt (siehe
[Ein Kartentyp, der nicht auf diesem Laptop ist](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## Was passiert, wenn eine Karte gelesen wird <a id="what-happens-when-a-card-is-read"></a>

Die Kamera liest jede Karte, egal welchen Kartentyps. Unterschiedlich ist, was danach passiert:
Standardmäßig bestätigt eine Person jede Karte, und das
[automatische Speichern](event-day.md#automatic-saving), am Scanplatz eingeschaltet, lässt
eindeutige Karten jedes Kartentyps sich selbst speichern.

| Die Karte …                                                                                                                                                              | Automatisches Speichern an                                                                                       | Automatisches Speichern aus                                                                                                              |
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

**Welche Kartentypen können sich selbst speichern?** Jeder Kartentyp, sobald der Scanplatz das [automatische Speichern](event-day.md#automatic-saving) einschaltet: Das entscheidet der Scanplatz, nicht der Kartentyp. Bei jeder neuen Veranstaltung ist es aus, also bestätigt eine Person jede Karte, bis der Scanplatz es einschaltet. Auch dann warten eine Karte mit einer unsicheren Sektion, eine Karte, die mit einer anderen Zeilenzahl gelesen wurde, als ihr Kartentyp hat, und ein aus der gedruckten Nummer des Etiketts vorgeschlagener Fahrer immer auf eine Person, ebenso eine Karte zweier angehakter Typen, die [sich für die Kamera ähneln](event-day.md#card-types-that-look-alike). Eine still gespeicherte falsche Wertung ist der teuerste Fehler, den der Scanner machen kann.

[Sonderfälle bei Karten](card-exceptions.md) zeigt Fall für Fall, was tScore mit einer Korrektur,
einer ausgelassenen Sektion, einem ausgerissenen Loch, einem unlesbaren Etikett und mehr macht.

## Einen Kartentyp aus einem Foto hinzufügen <a id="add-a-card-type-from-one-photo"></a>

Ist die Karte Ihres Vereins nicht in tScore enthalten und hat Ihnen kein anderer Verein eine
`.tscore-card`-Datei geschickt, richten Sie sie aus einem Foto einer leeren Karte ein. tScore findet
die Karte auf dem Foto und setzt auf jede gedruckte Wertung einen Kreis. Kreise, die danebenliegen,
ziehen Sie an die richtige Stelle. Sie müssen keine Ecken markieren und nichts mit dem Lineal messen.

1. Öffnen Sie **Kartentypen** und wählen Sie **Kartentyp aus einem Foto hinzufügen …**. (Der
   Scanplatz bietet das auch an, einmal, wenn er eine Karte mit schwarzer Spalte sieht, zu der
   keiner der Kartentypen der Veranstaltung passt.)
2. Legen Sie eine leere Karte auf die schwarze Unterlage, Kopf nach oben, und wählen Sie **Leere
   Karte fotografieren**. Die ganze Karte muss im Bild sein. Ist die Fläche um die Karte nicht die
   dunkle Unterlage, sagt tScore **Legen Sie die Karte auf die schwarze Unterlage**; auf einem
   hellen Tisch oder Papier nimmt es das Foto nicht, weil ein heller Hintergrund das Bild der
   leeren Karte verdirbt.
3. Prüfen Sie, ob jeder rote Kreis **auf einer gedruckten Wertung** liegt, dort, wo markiert wird,
   und nicht in einer Lücke dazwischen. Neben jeder Zeile steht ihre Sektionsnummer, so fällt eine
   Zeile, die an der falschen Stelle beginnt, sofort auf. Liegen die Kreise daneben:
   - **Orange Zahlen** über den Spalten: Ziehen Sie jede seitwärts auf ihre gedruckte Wertung. Ihre
     ganze Spalte folgt. Nach oben oder unten gezogen, verschiebt eine Zahl die oberste Zeile.
   - **Blauer Griff Sek. 1** neben der obersten Zeile: Ziehen Sie die oberste Zeile auf Sektion 1.
   - **Blauer Griff der letzten Sektion** neben der untersten Zeile: Ziehen Sie die unterste Zeile
     auf die letzte Sektion. tScore verteilt die Zeilen dazwischen gleichmäßig.

   Zeigen Sie auf einen Griff, leuchtet die Zeile oder Spalte auf, die er bewegt. Sie können auch
   jeden roten Kreis ziehen: seitwärts verschiebt seine Spalte, nach oben oder unten in der obersten
   oder untersten Zeile diese Zeile, in jeder anderen Zeile alle Zeilen zusammen.

   **So platzieren Sie die Kreise** öffnet sich beim ersten Einrichten einer Karte auf einem Laptop
   von selbst: eine kurze Animation, in der eine Hand diese Schritte zeigt. **Zeig mir, wie** spielt
   sie erneut ab. **Heranzoomen** vergrößert das Bild. Mit der Tastatur erreichen Sie mit Tab die
   Zahl einer Spalte oder den Griff einer Zeile; dann bewegen die Pfeiltasten sie (mit Umschalt in
   größeren Schritten).

4. Prüfen Sie den Rest neben dem Bild:
   - **Name des Kartentyps**: Ändern Sie ihn in den Namen Ihrer Karte.
   - **Sektionen**: wie viele Wertungszeilen die Karte hat.
   - **Wertungen, von links nach rechts**: wofür jede Spalte steht. tScore liest die gedruckten Zahlen,
     egal in welcher Reihenfolge. Kann es eine nicht lesen, nennt es die Spalte und schlägt eine
     Wertung vor: Prüfen Sie sie an der Karte. Zahlen mit einem gedruckten Ring lassen sich oft nicht
     lesen. **Entfernen** nimmt eine Spalte heraus, **Spalte
     hinzufügen** setzt eine ein; eine Karte braucht 3 bis 10.
   - **Wie Punktrichter einen Fehler korrigieren**. Ein schwaches Loch oder eine Zeile mit zwei
     Löchern geht an eine Person, ebenso die ganze Karte, wenn drei oder mehr Zeilen zwei Löcher
     haben.
5. Wählen Sie **Kartentyp speichern**. Er steht dann unter **Auf diesem Laptop importiert** und wird
   ab jetzt in der Einrichtung angeboten.

Findet tScore die Karte, aber nicht ihre Wertungen, sagt es **Ziehen Sie die Kreise auf die
Wertungen** und verteilt sie zu Beginn gleichmäßig über die Karte. Erkennt tScore an den Zahlen, dass die Karte auf dem Kopf lag, dreht es das Bild
selbst und sagt es. Liegt sie noch auf dem Kopf oder auf der Seite, wählen Sie **Karte eine Vierteldrehung drehen**, bis sie aufrecht steht. tScore
braucht eine Zeile je Sektion, mit den Wertungen in Spalten.

**Eine Karte ohne schwarze Sektionsspalte** richten Sie genauso ein. Am Scanplatz findet die Kamera sie
an ihrer Form und ihrem Druck. Lassen Sie daher die ganze Karte im Bild, auf der schwarzen Unterlage,
ohne dass ein Rand abgeschnitten oder verdeckt ist. Beim Speichern des Kartentyps prüft tScore, ob es
die leere Karte so findet. Wenn nicht, sagt es das, und die Karten dieses Typs werden über die
manuelle Eingabe eingetippt.

Ein Foto kann keine Millimeter messen, und tScore braucht sie nicht: Es misst alles am Druck der
Karte selbst, die Größe der Karte ändert also nie, wie sie gelesen wird.

Bei einer Karte mit schwarzer Sektionsspalte legt tScore die Zeilen auf die gedruckten Linien
dazwischen und kommt daher zurecht mit:

- **Sektionsnummern, die die Spalte füllen**, etwa einer zweistelligen 15 über die ganze Breite.
- **Einer Kopfzeile, die niedriger oder höher ist als eine Wertungszeile**, von etwa 0,4 bis 1,2
  Zeilen Höhe. Am Scanplatz darf das Etikett eines Fahrers den größten Teil des Kopfes verdecken,
  solange die Linie der obersten Zeile sichtbar ist.
- **Einer schwarzen Spalte, die in der Kamera dunkelgrau herauskommt**.
- **Einer hellgrauen Spalte auf farbigem Karton**. tScore zeigt die
  dort gelesenen Wertungen als wahrscheinlich an, und Sie bestätigen jede einzelne.
- **Einer Sektionsspalte am Rand der Karte**, solange auf beiden Seiten davon ein Streifen Karte zu
  sehen ist. Prüfen Sie die Wertungen an der Karte.
- **Einer Spalte ohne Kopfzelle** über Sektion 1.
- **Einer Kamera, die nicht rechtwinklig zur Karte steht**: tScore lässt Zeilen zu, die an einem
  Ende der Karte bis zu etwa einem Fünftel kürzer aussehen als am anderen (die Karte an diesem Ende
  etwas schmaler), wie eine etwa 15° aus der Senkrechten geneigte Dokumentenkamera sie zeigt.
  Darüber hinaus stellen Sie die Kamera rechtwinklig über die Unterlage und machen das Foto neu.
  Derselbe Spielraum gilt am Scanplatz.

Ein Kartentyp wird nur mit seiner eigenen Zeilenzahl gelesen. Eine Karte mit mehr oder weniger
Zeilen (zum Beispiel eine 15-zeilige Karte unter einem 16-zeiligen Kartentyp) wird überhaupt nicht
als dieser Typ gelesen: Richten Sie für sie einen Kartentyp aus einer leeren Karte ein.

Verdeckt eine Spiegelung einen Teil der Sektionsspalte, sagt tScore das, statt nur einen Teil der
Zeilen zu zählen: Bewegen Sie das Licht oder die Karte, bis die ganze Spalte dunkel aussieht, und
fotografieren Sie erneut.

Zeigt das Foto keine Karte, oder ist die Karte abgeschnitten, zu klein oder zu weit gedreht, sagt
tScore das: Machen Sie das Foto neu. Nichts wird je gespeichert, ohne dass Sie Speichern wählen.

tScore behält jedes Foto, das es auf diese Weise liest, ob die Lesung geklappt hat oder nicht,
damit ein Problem untersucht werden kann, ohne das Foto neu zu machen. Es behält die letzten 20,
im Ordner `card-setup` im Datenordner von tScore (neben dem Ordner `logs`), jedes mit einer Notiz,
was gefunden wurde. Schlägt eine Lesung fehl, speichert **Dieses Foto speichern …** das Foto an
einem Ort Ihrer Wahl, um es mit einer Problemmeldung zu schicken. Um alle zu schicken, haken Sie
**Kartenfotos beifügen** unter [Problem melden](troubleshooting.md#get-help) an.

## An ausgefüllten Karten ausprobieren <a id="try-it-on-marked-cards"></a>

Das können Sie überspringen. Wählen Sie vor dem Speichern eines neuen Kartentyps **An ausgefüllten
Karten ausprobieren …**, um zu sehen, wie gut tScore ihn liest, und um die Leseeinstellungen an Ihre
eigenen Markierungen anzupassen. Sie brauchen mindestens 3 ausgefüllte Karten; besser sind 5 bis 10,
mit ein oder zwei korrigierten Zeilen (erfundene Wertungen genügen).

1. Zeigen Sie tScore die ausgefüllten Karten eine nach der anderen. Es trägt ein, was es gelesen hat:
   Vergleichen Sie jede Zeile mit der Karte und berichtigen Sie Falsches; für eine leere Zeile wählen
   Sie **Keine Markierung**.
2. Wählen Sie **Nächster Schritt**, um Karte für Karte zu sehen, wie viele Zeilen richtig gelesen
   wurden, wie viele an eine Person gehen und wie viele falsch gelesen wurden. Werden nur wenige
   richtig gelesen, liegen die Kreise wahrscheinlich nicht auf den Wertungen: Wählen Sie **Zurück zu
   den Kreisen**, um sie zu verschieben. Ihre Karten und Antworten bleiben erhalten.
3. Wählen Sie **Diese Einstellungen verwenden**, dann **Kartentyp speichern**.

Nur das Bild der leeren Karte wird beim Kartentyp behalten; die ausgefüllten Karten werden nie
gespeichert oder geteilt.

> [!TIP]
> Um das alles ohne Kamera auszuprobieren, wählen Sie **Mit einer gezeichneten Karte üben** und
> **Gezeichnete ausgefüllte Karte hinzufügen**: tScore zeichnet Ihnen die regionale Karte (16 Zeilen).

## Fotos statt der Kamera verwenden <a id="use-photos-instead-of-the-camera"></a>

Jeder Bildschritt bietet auch **Foto verwenden …**: Öffnen Sie ein JPEG oder PNG der Karte, statt mit
der Kamera ein Bild zu machen. Nutzen Sie das, um die Karte einer anderen Region aus Fotos
einzurichten, die ein Verein mailt, oder um tScore vor dem Kauf der Kamera mit einem Handy oder
Flachbettscanner auszuprobieren. Es geht ohne angeschlossene Kamera, und Fotos und Kamerabilder
lassen sich mischen. Fotografieren Sie die Karte auf etwas Dunklem, mit der ganzen Karte im Bild.
Große Fotos werden auf die Arbeitsgröße der Kamera verkleinert. Fotos bleiben auf diesem Laptop.

Ein Handyfoto hat anderes Licht, andere Schärfe und einen anderen Winkel als die Dokumentenkamera auf
ihrem Ständer. Ein nur aus Fotos eingerichteter Kartentyp zeigt unter Kartentypen **Aus Fotos
angelernt: vor einer Veranstaltung mit Ihrer Kamera prüfen**: Scannen Sie ein paar ausgefüllte Karten
damit am Scanplatz, und richten Sie ihn mit einem Kamerabild neu ein, wenn viele Zeilen an eine
Person gehen.

Wie gute Fotos gelingen, zeigt [Your club's card](https://offdarecord.github.io/tScore/cards.html) (auf Englisch) auf der tScore-Website:
ein einseitiges Blatt zum Ausdrucken oder Weitergeben, mit einem guten Foto neben den häufigen
Fehlern.

Kartenfotos können Namen von Fahrern zeigen. Fotos, die Sie den tScore-Betreuern mailen, bleiben
privat und werden nie weitergegeben oder veröffentlicht. Stellen Sie sie nirgends öffentlich ein,
etwa in ein GitHub-Issue.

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
card type** (auf Englisch) nutzen. Kein tScore oder keine Kamera zur Hand? Schicken Sie stattdessen
Fotos der Karte (siehe [Your club's card](https://offdarecord.github.io/tScore/cards.html)).

> [!TIP]
> Bis eine Version Ihren Kartentyp enthält, geben Sie die `.tscore-card`-Datei direkt an andere
> Vereine weiter: Sie können sie genauso importieren.
