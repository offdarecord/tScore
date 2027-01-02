<!-- translated-from: fad9fbd2 -->

# Erste Schritte <a id="getting-started"></a>

## tScore installieren <a id="install-tscore"></a>

1. Laden Sie `tScore-Setup-<version>.exe` von der
   [neuesten Version](https://github.com/offdarecord/tScore/releases/latest) herunter.
2. Führen Sie die Datei aus. tScore wird nur für Sie installiert (keine Administratorrechte
   nötig) und startet.
3. Zeigt Windows **Der Computer wurde durch Windows geschützt**, wählen Sie **Weitere
   Informationen** und dann **Trotzdem ausführen**. Windows zeigt das, weil das
   Installationsprogramm von tScore keine Codesignatur hat und Windows den Herausgeber daher
   nicht nennen kann.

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

### Download prüfen (optional) <a id="check-your-download-optional"></a>

Die Installationsprogramme von tScore baut GitHub aus dem öffentlichen Quellcode und hängt sie an
die [Release-Seite](https://github.com/offdarecord/tScore/releases/latest) an. Laden Sie sie nur
dort oder von der [tScore-Website](https://offdarecord.github.io/tScore/) herunter. Um zu prüfen,
ob eine Datei genau die ist, die GitHub gebaut hat, vergleichen Sie ihren SHA-256-Code mit dem,
der auf der Release-Seite neben der Datei steht (er beginnt mit `sha256:`):

- **Windows:** Öffnen Sie **PowerShell** und führen Sie `Get-FileHash $HOME\Downloads\tScore-Setup-<version>.exe` aus.
- **Mac:** Öffnen Sie **Terminal** und führen Sie `shasum -a 256 ~/Downloads/tScore-<version>-mac-arm64.dmg`
  aus (oder `-mac-x64.dmg`).

Die beiden Codes müssen übereinstimmen (Groß- oder Kleinschreibung spielt keine Rolle). Wenn
nicht, löschen Sie die Datei und laden Sie sie erneut von der Release-Seite herunter.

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

Zwei Kameras sind getestet und empfohlen (siehe unten). Jede andere Kamera, die Folgendes erfüllt,
sollte funktionieren:

- **Plug and Play über USB:** sie erscheint in der Windows-Kamera-App ohne Treiber, App, Konto
  oder Internet.
- **Auf einem festen Ständer**, senkrecht nach unten aus etwa 25–40 cm, mindestens eine ganze
  Karte mit Rand im Bild (etwa 10 × 18 cm). Handkameras und Klemmkameras wackeln und taugen
  nicht, ebenso ein dünner Hals, der schwankt; ein stabiler Hals, der seine Stellung hält, ist in
  Ordnung.
- **Full-HD-Video (1920 × 1080) oder besser**, mit 15 Bildern pro Sekunde oder mehr.
  8-MP-Modelle geben zusätzlichen Spielraum.
- **Eine eingebaute, regelbare LED-Leuchte**, oder eine kleine USB-LED-Leiste daneben: Zelte
  sind dunkel oder ungleichmäßig beleuchtet.
- **Ein Fokus, der sich schnell einstellt** und nicht zwischen den Karten ständig sucht.
- **Stromversorgung über den USB des Laptops**, ohne Netzteil.

Meiden Sie Einzugsscanner (nasse, schlammige, gelochte Karten verklemmen sie), WLAN- oder
Handy-App-Kameras und reine HDMI-Visualizer.

Getestet und Karten lesend mit tScore 0.9.3: **Gawervan KB-700** und **INSWAN INS-1** (beide haben
oben eine Helligkeitstaste, mit der Sie das Bild beim Anschließen dunkler stellen, und eine
eingebaute Leuchte mit eigener Taste). Siehe
[Kameras, Unterlage und Licht](cameras.md) für die bisher probierten Kameras, die passende
Unterlage und Beleuchtung und worauf man beim Kauf achtet. Wo Sie sie, die Etiketten und die
Unterlage kaufen: [Empfohlene Hardware](https://offdarecord.github.io/tScore/hardware.html) auf der tScore-Website (Englisch).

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

- **Start** zeigt den Download und seinen Fortschritt, dann, dass die neue Version bereit ist.
  Wählen Sie **Neu starten und aktualisieren**, um sie jetzt zu installieren, oder machen Sie
  weiter: Sie wird beim nächsten Schließen von tScore installiert. Beim nächsten Öffnen sagt Start,
  welche Version es jetzt ist; **×** schließt die Meldung.
- **Über** zeigt die Version, wann tScore zuletzt gesucht hat, und **Nach Updates suchen**. Sobald
  eine neue Version bereit ist, heißt der Knopf **Neu starten** (schließen Sie vorher eine offene
  Veranstaltung). Ist der Download beim Schließen von tScore noch nicht fertig, beginnt er beim nächsten Mal neu.
- **Updates per E-Mail erhalten**, in Über und neben der Meldung auf Start nach einem Update, öffnet
  die tScore-Website (Englisch) in Ihrem Webbrowser. Dort können Sie sich für eine E-Mail zu jeder
  größeren Version anmelden, höchstens einmal im Monat. Das braucht Internet, und tScore selbst fragt
  nie nach Ihrer Adresse.

Auf einem Mac sagt Über, dass Updates vorerst von Hand gehen, mit einem Link zur neuesten
Version.

## Sich zurechtfinden <a id="find-your-way-around"></a>

- **Start** listet Ihre letzten Veranstaltungen, darüber **Neue Veranstaltung** und
  **Veranstaltungsdatei öffnen …** (siehe [Eine Veranstaltungsdatei öffnen](#open-an-event-file)).
  Seltenere Aufgaben stehen darunter, in Gruppen: **Nach der Veranstaltung** (Serienpunkte, eine
  Ergebnisdatei), **Dieser Laptop** (Kartentypen, Kameraeinrichtung) und **Veranstaltungsdateien**
  (aufräumen und aus einer Sicherung wiederherstellen).
- Bei offener Veranstaltung hat die Liste links die Bildschirme in der Reihenfolge, in der Sie
  sie brauchen: **Vor der Veranstaltung** (Einrichtung, Fahrer, Kartenetiketten,
  Vorab-Prüfung), dann **Am Veranstaltungstag** (Scanplatz, Manuelle Eingabe, Zu prüfen,
  Fortschritt, Noch auf der Strecke, Ergebnisse). **← Alle Veranstaltungen** führt zurück zu
  Start. Vor der Veranstaltung markiert ein Häkchen jeden erledigten Schritt, und
  **Kartenetiketten** zeigt, wie viele noch zu drucken sind. Wenn Ihr Club keine Etiketten benutzt,
  lassen Sie das aus.
- **Hilfe** (oder **F1**) oben öffnet dieses Handbuch neben dem aktuellen Bildschirm. **Hilfe
  durchsuchen** oben im Handbuch findet Wörter auf allen Seiten: tippen Sie ein Wort wie
  "Sicherung" oder "F11" und wählen Sie eine Seite oder Überschrift aus der Liste. **Strg+F**
  (**Cmd+F** auf einem Mac) im Handbuch setzt den Cursor dorthin. Wörter auf der offenen Seite
  werden hervorgehoben; **Eingabe** und **Umschalt+Eingabe** springen durch sie, und **Esc**
  löscht die Suche (ein zweites **Esc** schließt die Hilfe).
- **Anzeige** oben hat die drei Dinge, die Sie an einem Laptop einmal einstellen. Sie bleiben auf
  diesem Laptop.
  - **Sprache** legt die Sprache der Bildschirme fest und gilt sofort. **Wie Windows** (**Wie
    System** auf einem Mac) nimmt die Sprache des Laptops, wenn tScore sie hat, sonst Englisch.
    Gedruckte Ergebnisse folgen stattdessen der **Sprache der Ergebnisse** der Veranstaltung und
    ihrer **Druckregion** (siehe [Veranstaltung einrichten](before-the-event.md)). Datum und Uhrzeit
    auf den Bildschirmen folgen der Regionseinstellung des Laptops.
  - **Größe** legt fest, wie groß die Bildschirme gezeichnet werden. **Passend** ist für die meisten
    Laptops richtig: Auf einem kleinen Bildschirm wird alles etwas kleiner, damit alles für jede Karte
    zu sehen ist. Wählen Sie **Größer**, wenn die Schrift schwer zu lesen ist, oder **Kleiner**, um
    mehr auf einmal zu sehen. **Strg** und **+**, **-** oder **0** (**Cmd** auf einem Mac) tun dasselbe.
  - **Farben** ist **Hell**, **Dunkel** oder **Wie Windows**. Hell ist bei Tageslicht am
    deutlichsten; Dunkel schont die Augen im dämmrigen Vereinsheim oder Anhänger. Ausdrucke, PDFs
    und Etiketten sind immer hell.
- **Über → Funktion vorschlagen** stellt ein paar Fragen zu einer Idee und lässt Sie sie dann
  per E-Mail senden, kopieren oder speichern. Funktioniert ohne Internet.
- **Über → Open-Source-Lizenzen** öffnet die Lizenzen der Bibliotheken, mit denen tScore gebaut
  ist.

## Ihre erste Veranstaltung <a id="your-first-event"></a>

1. Wählen Sie auf Start **Neue Veranstaltung** und füllen Sie die Veranstaltung aus (siehe
   [Veranstaltung einrichten](before-the-event.md#event-setup)).
2. Mit einer Nennliste wählen Sie **Mit der Nennliste beginnen …** und wählen die Liste: Die
   Klassen der Veranstaltung kommen aus ihr (siehe
   [Nennliste importieren](before-the-event.md#import-the-entry-list)). Legen Sie dann unter
   **Einrichtung** Sektionen und Runden jeder Klasse fest.

   Ohne Nennliste wählen Sie **Übliche Klassen hinzufügen** (oder fügen Klassen einzeln hinzu),
   legen die Runden fest, wählen **Veranstaltung anlegen** und tragen
   die Fahrer unter **Fahrer** ein.

3. Drucken Sie die Kartenetiketten (siehe
   [Kartenetiketten](before-the-event.md#card-labels)).

## Wo Ihre Veranstaltungen liegen <a id="where-your-events-are-kept"></a>

Jede Veranstaltung hat einen eigenen Ordner in einem Ordner **tScore**, benannt nach Datum und
Veranstaltungscode. Die Veranstaltung ist eine Datei darin, `event.sqlite`, die bei jeder
Änderung gespeichert wird: es gibt keine Schaltfläche **Speichern**, und nichts geht verloren,
wenn der Akku leer ist.

Der Ordner **tScore** liegt in **Dokumente**, außer Dokumente wird mit der Cloud synchronisiert
(OneDrive, iCloud Drive und ähnliche): dann liegt er in Ihrem Benutzerordner neben Dokumente. Der
Fuß des Startbildschirms zeigt, wo. Siehe
[Veranstaltungen und OneDrive](backups.md#events-and-onedrive-and-other-synced-folders) zum Warum.

Sicherungen kommen in den Ordner `backups` der Veranstaltung und auf einen USB-Stick, wenn Sie
einen wählen. Siehe [Sicherung und Wiederherstellung](backups.md).

Um eine Veranstaltung zu teilen oder auf einen anderen Laptop zu bringen, siehe
[Diese Veranstaltung teilen oder verschieben](backups.md#share-or-move-this-event).

## Eine Veranstaltungsdatei öffnen <a id="open-an-event-file"></a>

**Veranstaltungsdatei öffnen …** auf dem Startbildschirm öffnet eine Veranstaltung, die nicht unter
**Letzte Veranstaltungen** steht. Wählen Sie eine von zwei Arten von Dateien:

- **`event.sqlite`, im Ordner einer Veranstaltung.** tScore öffnet die Veranstaltung dort, wo sie
  liegt, kopiert nichts und setzt sie wieder unter **Letzte Veranstaltungen**. Dafür gedacht: eine
  Veranstaltung, die Sie mit **Aus der Liste entfernen** von der Liste genommen haben, eine, deren
  Ordner Sie verschoben oder umbenannt haben (der Startbildschirm zeigt **Ordner nicht
  gefunden**), oder eine auf einem USB-Stick oder in einem anderen Ordner.
- **Eine `.tscore`-Datei, auf einem anderen Laptop gespeichert** mit **Als eine Datei
  speichern …**. tScore prüft, ob die Datei vollständig und unbeschädigt ist, und öffnet sie dann
  als neuen Veranstaltungsordner auf diesem Laptop, mit ihren Kartenfotos und den Kartentypen, die sie verwendet (ein Hinweis nennt die hinzugefügten). Nichts, was schon auf
  diesem Laptop ist, wird verändert. Dafür gedacht: auf diesem Laptop weiter werten (siehe
  [Diese Veranstaltung teilen oder verschieben](backups.md#share-or-move-this-event)), oder als Serienverwalter den Lauf eines Vereins hereinholen (siehe
  [Auf dem Laptop der verantwortlichen Person](series-across-clubs.md#on-the-series-keepers-laptop)).

Eine `.tscore`-Datei öffnet immer als eigene Kopie: Sie wird nie mit einer Veranstaltung
zusammengeführt, die schon auf diesem Laptop ist.

### Öffnen, wiederherstellen oder importieren? <a id="open-restore-or-import"></a>

Der Startbildschirm hat drei Wege, eine Veranstaltung hereinzuholen. Sie unterscheiden sich darin,
womit Sie anfangen:

- **Veranstaltungsdatei öffnen …**: Sie wählen die `event.sqlite` einer Veranstaltung oder eine
  `.tscore`-Datei. Sie bekommen die Veranstaltung, wie sie jetzt ist. Dafür gedacht: Die
  Veranstaltung ist in Ordnung, steht aber nicht unter Letzte Veranstaltungen, oder **Sie bringen
  sie bewusst auf einen anderen Laptop**.
- **Aus Sicherung wiederherstellen …**: Sie wählen eine Sicherung der Veranstaltung, aus ihrem
  Ordner `backups` oder vom USB-Stick. Sie bekommen die Veranstaltung, wie sie zum Zeitpunkt der
  Sicherung war, in einem neuen Ordner „… restored …“. Nichts Vorhandenes wird verändert; Karten,
  die nach der Sicherung eingegeben wurden, müssen neu eingegeben werden. Dafür gedacht: Etwas ist
  schiefgegangen (die Veranstaltungsdatei ist beschädigt, der Laptop ist kaputt), oder **Sie
  müssen zu einem früheren Stand zurück**.
- **Ergebnisdatei importieren …**: Sie wählen die Ergebnisse einer vergangenen Veranstaltung als
  `.json`-Datei im Trial Result Protocol (keine tScore-Veranstaltung). Sie bekommen eine neue
  tScore-Veranstaltung aus diesen Ergebnissen, ihre Karten als importiert markiert. tScore listet
  auf, was es weggelassen hat und wo eine Platzierung von der Datei abweicht. Dafür gedacht:
  Ergebnisse von außerhalb von tScore hereinholen, etwa für **eine Serienwertung**.

Kurz: **Öffnen** ist die Veranstaltung, wie sie jetzt ist, **Wiederherstellen** die
Veranstaltung, wie sie bei einer Sicherung war, und **Importieren** macht aus Ergebnissen von
außerhalb von tScore eine neue Veranstaltung. Die Schritte stehen unter
[Eine Veranstaltung aus einer Sicherung wiederherstellen](backups.md#restore-an-event-from-a-backup) und
[Eine Ergebnisdatei importieren](results.md#import-a-results-file).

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
als einen Monat, steht das in einer Zeile unter **Letzte Veranstaltungen**: **Aufräumen** öffnet
„Veranstaltungen verwalten“ mit diesen Veranstaltungen angekreuzt, und **In 30 Tagen erinnern**
blendet die Zeile so lange aus. An einem Veranstaltungstag erscheint sie nie. Das Menü **⋯** jeder letzten
Veranstaltung hat auch **Im Ordner zeigen** und dieselben Aufräum-Möglichkeiten.
