<!-- translated-from: ca4bba80 -->

# Sicherungen und Wiederherstellung <a id="backups-and-restore"></a>

## Was tScore für Sie erledigt <a id="what-tscore-does-for-you"></a>

- **Speichern.** Jede Änderung wird gespeichert, sobald sie gemacht ist. Es gibt keinen
  Speichern-Knopf, und nichts geht verloren, wenn der Akku des Laptops leer ist oder tScore sich
  schließt.
- **Automatische Sicherungen.** Innerhalb von fünf Minuten nach einer Änderung, und wenn die
  Veranstaltung geschlossen wird, kopiert tScore die Veranstaltung in deren Ordner `backups`. Die
  neuesten 20 werden aufbewahrt.
- **Eine Kopie außerhalb dieses Laptops.** Jede Sicherung wird außerdem auf einen USB-Stick oder
  ein anderes Laufwerk Ihrer Wahl kopiert, und in einen synchronisierten Cloud-Ordner, wenn
  dieser Laptop einen hat (siehe unten). So nimmt ein defekter oder gestohlener Laptop die
  Veranstaltung nicht mit. Eines davon genügt; beides ist besser.

**Kopien dieser Veranstaltung** auf der Seite **Einrichtung** beantwortet eine Frage: Ist diese
Veranstaltung sicher? Neben der Überschrift heißt **Außerhalb dieses Laptops kopiert** ja.
**Bitte ansehen** heißt, dass noch nichts außerhalb des Laptops ist, oder dass ein gewählter
USB-Stick nicht eingesteckt ist. **Eine Kopie ist fehlgeschlagen** nennt den Grund, mit
**Erneut versuchen**. Darunter steht eine Zeile für jede Kopie:

- **Auf diesem Laptop**: die Veranstaltung, laufend gespeichert, und wie viele Sicherungen es
  gibt.
- **Außerhalb dieses Laptops**: jede Kopie außerhalb des Laptops, mit der Zeit der letzten.
  tScore nennt einen Cloud-Dienst (OneDrive, Dropbox, Google Drive oder iCloud Drive) nur, wenn
  es einen findet.

Halten Sie den Mauszeiger auf den Namen einer Zeile, um ihren Ordner zu sehen. **Ordner öffnen**
öffnet ihn im Dateimanager; das Menü **⋯** kopiert seinen Pfad und öffnet den Sicherungsordner.
Das **ⓘ** neben einem Namen erklärt ihn. **Jetzt sichern** neben der Überschrift macht sofort
eine Sicherung, überall, zum Beispiel kurz bevor Sie etwas Größeres ändern.

## Einen USB-Stick oder ein Laufwerk hinzufügen <a id="add-a-usb-stick-or-drive"></a>

1. Stecken Sie einen USB-Stick ein.
2. Wählen Sie unter **Einrichtung**, im Abschnitt **Kopien dieser Veranstaltung**, **USB oder
   Laufwerk hinzufügen …** und wählen Sie einen Ordner auf dem Stick. tScore macht dort sofort
   eine Sicherung.
3. Lassen Sie den Stick während der ganzen Veranstaltung stecken.

Der USB-Stick gehört zum Laptop, nicht zur Veranstaltung: Er bleibt für Ihre nächste
Veranstaltung eingestellt. Sein Menü **⋯** hat **Anderen USB-Stick oder anderes Laufwerk nehmen
…** und **Nicht mehr auf dieses Laufwerk kopieren**.

Wird der Stick abgezogen, sagen das die [Vorab-Prüfung](before-the-event.md#pre-event-check)
und **Kopien dieser Veranstaltung**. Auswerten geht weiter, aber auf dem Stick gibt es keine
Kopie, bis er wieder steckt.

Das **⚙** neben **Außerhalb dieses Laptops** hat **Kartenfotos auch kopieren**, für jede Kopie
außerhalb des Laptops. Anfangs ist es aus: Fotos brauchen den meisten Platz, und sie zeigen die
Namen der Fahrer.

## Veranstaltungen und OneDrive und andere synchronisierte Ordner <a id="events-and-onedrive-and-other-synced-folders"></a>

Eine geöffnete Veranstaltung ist eine Datenbank aus drei Dateien, die zusammenarbeiten:
`event.sqlite` und, solange sie offen ist, `event.sqlite-wal` (die neuesten Karten) und
`event.sqlite-shm`. Ein Synchronisierungsdienst wie OneDrive, Dropbox, Google Drive oder iCloud
Drive lädt jede Datei zu ihrem eigenen Zeitpunkt hoch, daher:

- die Kopie in der Cloud kann aus zwei Zeitpunkten gemischt sein und sich nicht öffnen lassen;
- zwei Laptops mit demselben Konto (eine gemeinsame Club-Anmeldung) können sich gegenseitig
  Karten überschreiben;
- ein Hochladen kann eine Datei genau dann sperren, wenn tScore eine Karte speichert;
- Namen der Fahrer und Kartenfotos gehen an das Konto, mit dem der Laptop angemeldet ist.

Deshalb hält tScore laufende Veranstaltungen aus synchronisierten Ordnern heraus:

- **Wo Veranstaltungen gespeichert werden.** Auf vielen neuen Windows-Laptops legt die
  „Ordnersicherung“ von OneDrive die Dokumente in OneDrive. Wenn die Dokumente synchronisiert
  werden, speichert tScore Veranstaltungen stattdessen in einem Ordner **tScore** in Ihrem
  Benutzerordner (zum Beispiel `C:\Users\Sam\tScore`), den OneDrive nicht anrührt. Wenn die
  Dokumente nicht synchronisiert werden, bleiben Veranstaltungen wie bisher in den Dokumenten.
- **Sicherungen kommen trotzdem in die Cloud.** Jede Sicherung ist eine einzige vollständige,
  stimmige Datei und kann daher gefahrlos synchronisiert werden. Wenn Veranstaltungen außerhalb
  der Dokumente liegen, wird jede Sicherung außerdem nach **tScore backups** in den Dokumenten
  kopiert, wo OneDrive (oder iCloud Drive) eine Kopie außerhalb des Laptops hält. Kartenfotos
  werden nur kopiert, wenn Sie **Kartenfotos auch kopieren** ankreuzen (das **⚙** neben
  **Außerhalb dieses Laptops**): Sie brauchen den meisten Platz und zeigen die Namen der Fahrer.
- **Vorhandene Veranstaltungen verschieben.** Wenn tScore zum ersten Mal mit Veranstaltungen
  startet, die noch in den Dokumenten liegen, fragt es, ob sie verschoben werden sollen. Wählen
  Sie **Veranstaltungen verschieben** (keine Veranstaltung darf geöffnet sein). Jede
  Veranstaltung wird kopiert, die Kopie wird geprüft, und erst dann wird die alte entfernt (in
  den Papierkorb). Die Liste der letzten Veranstaltungen und Ihre Meisterschaften ziehen mit.
  Geht etwas schief, wird nichts verschoben, und tScore sagt es: Ihre Veranstaltungen bleiben
  genau, wo sie waren. **Jetzt nicht** wird gemerkt; **Veranstaltungen verwalten** bietet
  **Veranstaltungen verschieben** jederzeit wieder an.
- **Eine Veranstaltung in einem synchronisierten Ordner öffnet sich trotzdem**, mit einer
  Warnung, und die [Vorab-Prüfung](before-the-event.md#pre-event-check) meldet sie. Um sie auf
  diesem Laptop zu halten, schließen Sie sie, verschieben ihren Ordner in den Veranstaltungsordner
  von tScore (unten auf der Startseite angezeigt) und öffnen sie dort mit **Veranstaltungsdatei
  öffnen …**.

## Wo tScore Dinge ablegt <a id="where-tscore-keeps-things"></a>

**Über** (oben rechts) listet jeden der folgenden Orte mit seinem echten Pfad auf diesem Laptop
und einer Schaltfläche **Ordner öffnen**. Die Pfade hier sind Beispiele für einen
Windows-Benutzer namens Sam.

- **Veranstaltungen**: ein Ordner je Veranstaltung, mit ihren Kartenfotos und ihrem Ordner
  `backups`. Meisterschaftspunkte liegen darin im Ordner `Series`. Das ist `C:\Users\Sam\tScore`,
  wenn Dokumente synchronisiert wird (OneDrive und so weiter), sonst `Dokumente\tScore`.
- **Cloud-Sicherungen**: eine Kopie jeder Sicherung in **tScore backups** in Dokumente, damit
  OneDrive oder iCloud Drive eine Kopie außerhalb dieses Laptops aufbewahrt. Nur aufgeführt,
  wenn Dokumente synchronisiert wird.
- **Einstellungen dieses Laptops**: Sprache, Kamera, USB-Stick, eingelernte Kartentypen und
  Fotos der Karteneinrichtung. Unter Windows ist das `C:\Users\Sam\AppData\Roaming\tScore`,
  ein versteckter Ordner; auf einem Mac `Library/Application Support/tScore` in Ihrem
  Benutzerordner.
- **Protokoll**: was tScore getan hat und was ihm passiert ist (die Kamera, der Ruhezustand,
  Fehler), um ein Problem zu finden, in `logs\main.log` im Einstellungsordner. Ältere Tage
  bleiben daneben als `main.1.log` bis `main.3.log`. Es enthält nur Nummern, nie Namen von
  Fahrern.

Heruntergeladene Updates liegen in einem eigenen Ordner (`AppData\Local\tscore-updater` unter
Windows). tScore verwaltet ihn, und Sie müssen ihn nie öffnen, daher wird er nicht aufgeführt.

**Warum Veranstaltungen nicht in Dokumente liegen.** Auf vielen Laptops wird Dokumente mit der
Cloud synchronisiert, und eine laufende Veranstaltung in einem synchronisierten Ordner kann
beschädigt oder überschrieben werden (siehe
[Veranstaltungen und OneDrive und andere synchronisierte Ordner](#events-and-onedrive-and-other-synced-folders)).
Die Sicherungen erreichen die Cloud trotzdem, jeweils als eine vollständige Datei.

**Warum Einstellungen auf jedem Laptop bleiben.** Kamera und USB-Stick gehören zum Laptop am
Scanplatz, nicht zu einer Veranstaltung. Eine Veranstaltung wiederherzustellen oder auf einen
anderen Laptop zu verschieben, bringt nie Kamera oder USB-Stick eines anderen Laptops mit.
Kartentypen sind die Ausnahme: Eine als eine Datei gespeicherte Veranstaltung nimmt die
Kartentypen mit, die sie verwendet (siehe [Diese Veranstaltung teilen oder verschieben](#share-or-move-this-event)).
Eine wiederhergestellte Sicherung tut das nicht: Importieren Sie dann die `.tscore-card`-Datei
auf dem anderen Laptop (siehe [Einen Kartentyp importieren](card-types.md#import-a-card-type)).

## Eine Veranstaltung aus einer Sicherung wiederherstellen <a id="restore-an-event-from-a-backup"></a>

Nutzen Sie das, wenn die Veranstaltungsdatei beschädigt ist, der Laptop ausgefallen ist oder Sie
zu einem früheren Zeitpunkt zurückmüssen. (Unsicher, ob öffnen, wiederherstellen oder
importieren? Siehe
[Erste Schritte](getting-started.md#open-restore-or-import).)

1. Wählen Sie auf der Startseite **Aus Sicherung wiederherstellen …**.
2. Wählen Sie eine Sicherung: aus dem Ordner `backups` der Veranstaltung oder vom USB-Stick.
   Sicherungen sind nach der Zeit benannt, zu der sie gemacht wurden.
3. tScore öffnet sie als **neuen Veranstaltungsordner** mit dem Namen „… restored …“. Nichts
   Vorhandenes wird geändert oder überschrieben.

Prüfen Sie die wiederhergestellte Veranstaltung (Fahrer, Fortschritt und Ergebnisse) und werten
Sie darin weiter aus. Karten, die nach dieser Sicherung eingegeben wurden, müssen erneut
eingegeben werden.

> [!TIP]
> Auf einem neuen Laptop: tScore installieren, den USB-Stick einstecken und **Aus Sicherung
> wiederherstellen …** mit der neuesten Sicherung auf dem Stick wählen.

## Diese Veranstaltung teilen oder verschieben <a id="share-or-move-this-event"></a>

Kartentypen, die die Datei mitbringt, werden diesem Laptop hinzugefügt; ein Hinweis nennt sie.
Hat dieser Laptop schon einen gleichnamigen, anders eingerichteten Kartentyp, bleibt sein eigener.

Um eine Veranstaltung an jemand anderen zu schicken (einen anderen Club, die verantwortliche
Person der Meisterschaft, eine Hilfe mit einem Ersatz-Laptop) oder auf einem anderen Laptop
weiter auszuwerten, speichern Sie sie als eine Datei. Kopieren Sie nicht die Dateien im Ordner
der Veranstaltung: Das sind die Arbeitsdateien von tScore, und die neuesten Karten sind
vielleicht noch nicht darin.

1. Wählen Sie unter **Einrichtung**, im Abschnitt **Diese Veranstaltung teilen oder
   verschieben**, **Als eine Datei speichern …**, lesen Sie den Hinweis und wählen Sie
   **Speicherort wählen …**. (Unter **Veranstaltungen verwalten** macht **Als eine Datei
   speichern …** dasselbe für jede Veranstaltung, ohne sie zu öffnen.) Der vorgeschlagene Name
   enthält Datum, Kürzel und Namen der Veranstaltung, zum Beispiel
   `2027-02-06 ECT Example Club Trial.tscore`. Die Datei enthält die ganze Veranstaltung mit
   ihren Kartenfotos in einer `.tscore`-Datei, und tScore prüft sie nach dem Speichern: Eine
   Meldung nennt Namen und Größe, mit **Im Ordner zeigen**. Schicken Sie sie per USB-Stick,
   E-Mail oder Freigabelink.
2. **Auf einen anderen Laptop wechseln** (der Laptop am Auswertungstisch macht Probleme, oder
   eine andere Person übernimmt): Wählen Sie auf dem anderen Laptop auf der Startseite
   **Veranstaltungsdatei öffnen …** und wählen Sie die `.tscore`-Datei. tScore prüft, ob die
   Kopie vollständig und unbeschädigt ist, und öffnet sie dann als neuen Veranstaltungsordner.
   Nichts, was schon auf diesem Laptop ist, wird geändert.
   Eine `.tscore`-Datei kann bis zu 2 GB enthalten, genug für 250 Fahrer an 3 Tagen mit je
   5 Runden und einem Foto jeder Karte. Eine größere lehnt tScore ab, ohne etwas zu ändern.
3. Werten Sie **nur auf diesem Laptop** weiter aus. Karten, die auf dem ersten Laptop nach dem
   Speichern der Kopie eingegeben wurden, sind nicht darin.

**Eine Kopie weitergeben** (zum Ansehen oder als Reserve) ist in Ordnung, aber nur ein Laptop
sollte weiter Karten eingeben: Kopien lassen sich nicht zusammenführen. Die Datei enthält Namen
der Fahrer und Kartenfotos; schicken Sie sie also nur an Personen, die sie haben sollen.

Sicherungen und gespeicherte Ergebnisse sind nicht in der Datei: Der andere Laptop macht seine
eigenen.
