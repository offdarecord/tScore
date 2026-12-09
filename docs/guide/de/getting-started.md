# Erste Schritte <a id="getting-started"></a>

## tScore installieren <a id="install-tscore"></a>

1. Laden Sie `tScore-Setup-<version>.exe` von der
   [neuesten Version](https://github.com/offdarecord/tScore/releases/latest) herunter.
2. Führen Sie die Datei aus. tScore wird nur für Sie installiert (keine Administratorrechte
   nötig) und startet.
3. Zeigt Windows **Der Computer wurde durch Windows geschützt**, wählen Sie **Weitere
   Informationen** und dann **Trotzdem ausführen**. Das erscheint, bis das Installationsprogramm
   signiert ist.

### Auf einem Mac (Beta) <a id="on-a-mac-beta"></a>

tScore für Mac ist eine Beta: auf Macs getestet, aber weniger genutzt als die Windows-Version. Es
ist noch nicht von Apple signiert, daher fragt macOS beim ersten Mal nach.

1. Laden Sie von der [neuesten Version](https://github.com/offdarecord/tScore/releases/latest)
   `tScore-<version>-mac-arm64.dmg` für einen Mac mit Apple-Chip (M1 oder neuer) oder
   `tScore-<version>-mac-x64.dmg` für einen älteren Intel-Mac herunter. (Apple-Menü → **Über
   diesen Mac** zeigt, welcher.)
2. Öffnen Sie die `.dmg` und ziehen Sie **tScore** in **Programme**.
3. Öffnen Sie tScore aus Programme. macOS meldet, es könne die App nicht auf Schadsoftware
   prüfen: wählen Sie **Fertig** (nicht In den Papierkorb legen).
4. Öffnen Sie **Systemeinstellungen → Datenschutz & Sicherheit**, scrollen Sie zu **Sicherheit**
   und wählen Sie **Dennoch öffnen** neben "tScore wurde blockiert". Bestätigen Sie mit Passwort
   oder Touch ID, dann noch einmal **Dennoch öffnen**. (Rechtsklick → Öffnen geht ab macOS 15
   nicht mehr.)
5. Erlauben Sie tScore beim ersten Scannen von Karten, die Kamera zu verwenden.

macOS merkt sich Ihre Wahl, das ist also nur beim ersten Mal nötig. Die Mac-Version aktualisiert
sich noch nicht selbst: laden Sie jede neue Version herunter und ziehen Sie sie erneut in
Programme. Ihre Veranstaltungen bleiben erhalten, im Ordner **tScore** (siehe
[Wo Ihre Veranstaltungen liegen](#where-your-events-are-kept)).

Installieren und probieren Sie tScore zu Hause, mit Internet, lange vor der Veranstaltung. Am
Veranstaltungstag braucht es überhaupt kein Internet.

## Was Sie brauchen <a id="what-you-need"></a>

| Teil               | Was                                                                                                                                                                                                               | Ca. Kosten (Nov. 2026)                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Laptop             | Windows 10 oder 11, 64 Bit. Oder ein Mac (Beta) mit aktuellem macOS.                                                                                                                                              | Der des Vereins                               |
| Dokumentenkamera   | Eine USB-Dokumentenkamera auf einem festen Ständer, senkrecht nach unten auf den Tisch gerichtet (siehe unten).                                                                                                   | 140–200 A$                                    |
| Kartenetiketten    | Avery **L7651** / J8651: A4, 65 pro Bogen, 38,1 × 21,2 mm. Mit 100 % (Originalgröße) gedruckt.                                                                                                                    | Eine Packung reicht für viele Veranstaltungen |
| Drucker            | Jeder A4-Drucker, der Etikettenbögen nimmt.                                                                                                                                                                       | Der des Vereins                               |
| Schwarze Unterlage | Ein A4-Bogen **matter** schwarzer EVA-Schaumstoff oder schwarzer Karton unter der Kamera. Gelochte Löcher erscheinen darauf schwarz, sodass tScore sie lesen kann. Nicht glänzend: Spiegelungen verdecken Löcher. | 5–10 A$                                       |

Der Scanplatz kostet etwa **150–220 A$** zusätzlich zum Laptop. Die Kamera ist nur für den
**Scanplatz**: ohne Kamera tippen Sie die Karten unter **Manuelle Eingabe** ein.

### Eine Dokumentenkamera auswählen <a id="choosing-a-document-camera"></a>

Wir probieren Kameras noch bei echten Veranstaltungen aus, bevor wir bestimmte Modelle empfehlen.
Vorerst sollte jede Kamera funktionieren, die Folgendes erfüllt:

- **Plug and Play über USB:** sie erscheint in der Windows-Kamera-App ohne Treiber, App, Konto
  oder Internet.
- **Auf einem festen Ständer**, senkrecht nach unten aus etwa 25–40 cm, mindestens eine ganze
  Karte mit Rand im Bild (etwa 10 × 18 cm). Handkameras, Klemm- und Schwanenhalskameras wackeln
  und taugen nicht.
- **Full-HD-Video (1920 × 1080) oder besser**, mit 15 Bildern pro Sekunde oder mehr.
  8-MP-Modelle geben zusätzlichen Spielraum.
- **Eine eingebaute, regelbare LED-Leuchte**, oder eine kleine USB-LED-Leiste daneben: Zelte
  sind dunkel oder ungleichmäßig beleuchtet.
- **Ein Fokus, der sich schnell einstellt** und nicht zwischen den Karten ständig sucht.
- **Stromversorgung über den USB des Laptops**, ohne Netzteil.

Meiden Sie Einzugsscanner (nasse, schlammige, gelochte Karten verklemmen sie), WLAN- oder
Handy-App-Kameras und reine HDMI-Visualizer.

Getestet und Karten lesend mit tScore 0.9.3: **Gawervan KB-700** und **INSWAN INS-1** (eingebaute
Leuchte; die Helligkeitstaste − an der Kamera drücken). Siehe
[Kameras, Unterlage und Licht](../cameras.md) (auf Englisch) für die bisher probierten Kameras,
die passende Unterlage und Beleuchtung und worauf man beim Kauf achtet.

### Wenn die Kamera kommt: eine 15-Minuten-Prüfung <a id="when-the-camera-arrives-a-15-minute-check"></a>

1. Schließen Sie sie an. Sie erscheint in der Windows-App **Kamera**, ohne dass etwas zu
   installieren ist.
2. Legen Sie eine Karte auf die schwarze Unterlage. Die ganze Karte ist mit Rand im Bild, und der
   QR-Code des Etiketts ist scharf.
3. Gelochte Löcher erscheinen deutlich schwarz, ohne Spiegelung der Leuchte. Ein Schatten über
   einem Teil der Karte ist in Ordnung (tScore liest jeden Teil gegenüber dem Papier drumherum),
   ebenso eine Kamera, die die schwarze Spalte grau zeigt: tScore liest die Karte gegenüber ihrem
   eigenen Papier.
4. Wechseln Sie ein paar Mal die Karte. Die Schärfe stellt sich in etwa einer Sekunde ein.
5. Üben Sie dann eine ganze Veranstaltung mit dem [Probe-Trial-Paket](test-trial.md): es
   vergleicht, was tScore liest, mit dem, was Sie gelocht haben.

Beim ersten Öffnen auf einem Laptop schlägt tScore das Probe-Trial vor (**Probe-Trial starten**
öffnet seine Anleitung; **Überspringen** zeigt es nie wieder). Bis ein Probe-Trial auf diesem
Laptop **Probe-Trial prüfen …** bestanden hat, zeigt **Veranstaltung einrichten** bei einer
echten Veranstaltung einen kurzen Hinweis; **Nicht mehr erinnern** schaltet ihn ab. **Über** →
**Probe-Trial durchführen** öffnet die Anleitung jederzeit.

## Updates <a id="updates"></a>

Wenn der Laptop online ist und keine Veranstaltung offen ist, sucht tScore beim Start nach einer
neuen Version, und alle paar Stunden, solange es offen ist. Es lädt sie im Hintergrund herunter
und installiert sie beim nächsten Schließen von tScore. Während einer Veranstaltung sucht und
lädt es nie, und es startet nie von selbst neu.

- **Start** zeigt den Download und seinen Fortschritt, dann, dass die neue Version bereit ist und
  beim Schließen von tScore installiert wird. Beim nächsten Öffnen sagt Start, welche Version es
  jetzt ist.
- **Über** zeigt die Version, wann tScore zuletzt gesucht hat, und **Nach Updates suchen**. Ist
  der Download beim Schließen von tScore noch nicht fertig, beginnt er beim nächsten Mal neu.

Auf einem Mac sagt Über, dass Updates vorerst von Hand gehen, mit einem Link zur neuesten
Version.

## Sich zurechtfinden <a id="find-your-way-around"></a>

- **Start** listet Ihre letzten Veranstaltungen. Von hier: **Neue Veranstaltung**,
  **Veranstaltungsdatei öffnen …** und **Aus Sicherung wiederherstellen …**.
- Bei offener Veranstaltung hat die Liste links die Bildschirme in der Reihenfolge, in der Sie
  sie brauchen: **Vor der Veranstaltung** (Vorab-Prüfung, Veranstaltung einrichten, Fahrer,
  Kartenetiketten), dann **Am Veranstaltungstag** (Scanplatz, Manuelle Eingabe, Zu prüfen,
  Fortschritt, Noch auf der Strecke, Ergebnisse). **← Alle Veranstaltungen** führt zurück zu
  Start.
- **Hilfe** (oder **F1**) oben öffnet dieses Handbuch neben dem aktuellen Bildschirm. **Hilfe
  durchsuchen** oben im Handbuch findet Wörter auf allen Seiten: tippen Sie ein Wort wie
  "Sicherung" oder "F11" und wählen Sie eine Seite oder Überschrift aus der Liste. **Strg+F**
  (**Cmd+F** auf einem Mac) im Handbuch setzt den Cursor dorthin. Wörter auf der offenen Seite
  werden hervorgehoben; **Eingabe** und **Umschalt+Eingabe** springen durch sie, und **Esc**
  löscht die Suche (ein zweites **Esc** schließt die Hilfe).
- **Hell / Dunkel / Wie Windows** oben legt die Farben fest. Hell ist bei Tageslicht am
  deutlichsten; Dunkel schont die Augen im dämmrigen Vereinsheim oder Anhänger. Die Wahl bleibt
  auf diesem Laptop.
- **Sprache** oben legt die Sprache der Bildschirme fest. **Wie Windows** nimmt die Sprache des
  Laptops, wenn tScore sie hat, sonst Englisch. Die Wahl bleibt auf diesem Laptop und gilt
  sofort. Gedruckte Ergebnisse folgen stattdessen der **Sprache der Ergebnisse** der
  Veranstaltung (siehe [Veranstaltung einrichten](../before-the-event.md), auf Englisch).
  Ausdrucke, PDFs und Etiketten sind immer hell.
- Graue Schaltflächen mit "Kommt in einer späteren Version von tScore" sind noch nicht gebaute
  Funktionen.
- **Über → Funktion vorschlagen** stellt ein paar Fragen zu einer Idee und lässt Sie sie dann
  per E-Mail senden, kopieren oder speichern. Funktioniert ohne Internet.

## Ihre erste Veranstaltung <a id="your-first-event"></a>

1. Wählen Sie auf Start **Neue Veranstaltung**.
2. Füllen Sie Veranstaltung, Klassen und Runden aus (siehe
   [Veranstaltung einrichten](../before-the-event.md#event-setup), auf Englisch), dann
   **Veranstaltung anlegen**.
3. Importieren Sie die Nennliste unter **Fahrer** (siehe
   [Nennliste importieren](../before-the-event.md#import-the-entry-list)).
4. Drucken Sie die Kartenetiketten (siehe
   [Kartenetiketten](../before-the-event.md#card-labels)).

## Wo Ihre Veranstaltungen liegen <a id="where-your-events-are-kept"></a>

Jede Veranstaltung hat einen eigenen Ordner in einem Ordner **tScore**, benannt nach Datum und
Veranstaltungscode. Die Veranstaltung ist eine Datei darin, `event.sqlite`, die bei jeder
Änderung gespeichert wird: es gibt keine Schaltfläche **Speichern**, und nichts geht verloren,
wenn der Akku leer ist.

Der Ordner **tScore** liegt in **Dokumente**, außer Dokumente wird mit der Cloud synchronisiert
(OneDrive, iCloud Drive und ähnliche): dann liegt er in Ihrem Benutzerordner neben Dokumente. Der
Fuß des Startbildschirms zeigt, wo. Siehe
[Veranstaltungen und OneDrive](../backups.md#events-and-onedrive-and-other-synced-folders) (auf
Englisch) zum Warum.

Sicherungen kommen in den Ordner `backups` der Veranstaltung und auf einen USB-Stick, wenn Sie
einen wählen. Siehe [Sicherung und Wiederherstellung](../backups.md) (auf Englisch).

Um eine Veranstaltung zu teilen oder auf einen anderen Laptop zu bringen, siehe
[Diese Veranstaltung teilen oder verschieben](../backups.md#share-or-move-this-event) (auf
Englisch).

## Veranstaltungen verwalten: alte aufräumen <a id="manage-events-tidy-up-old-events"></a>

Kartenfotos belegen den meisten Platz. Nach einer Saison listet **Veranstaltungen verwalten** auf
dem Startbildschirm jede Veranstaltung auf diesem Laptop mit dem Platz für Kartenfotos und alles
andere, ob die Ergebnisse endgültig sind und wann sie zuletzt den zweiten Sicherungsort (USB)
erreicht hat. Haken Sie Veranstaltungen an, dann:

- **Kartenscans entfernen …** verkleinert jedes Kartenfoto auf eine kleine Kopie und entfernt die
  Fotos von Karten, die der Scanplatz nicht lesen konnte. Fahrer, jede Wertung, das
  Änderungsprotokoll, Ergebnisse und Sicherungen bleiben, und Ergebnisse lassen sich weiter
  wieder öffnen. Wird ein Ergebnis später angezweifelt, haben Sie nur die kleine Kopie zum
  Ansehen; markieren Sie die Ergebnisse daher vorher als endgültig.
- **Veranstaltung löschen …** verschiebt den ganzen Veranstaltungsordner in den Windows-
  **Papierkorb**, aus dem er zurückgeholt werden kann, bis der Papierkorb geleert wird. Geben Sie
  zum Bestätigen den Code der Veranstaltung ein. **Zuerst eine Kopie speichern …** behält die
  ganze Veranstaltung als eine Datei. Sicherungen auf einem USB-Stick bleiben unberührt.
- **Behalten** sorgt dafür, dass tScore diese Veranstaltung nicht mehr zum Aufräumen anbietet.

Die offene Veranstaltung lässt sich erst nach dem Schließen aufräumen. Sind Veranstaltungen älter
als einen Monat, bietet der Startbildschirm sie einmal an; **Später erinnern** fragt nach 30
Tagen wieder. An einem Veranstaltungstag fragt er nie. Das Menü **⋯** jeder letzten
Veranstaltung hat auch **Im Ordner zeigen** und dieselben Aufräum-Möglichkeiten.
