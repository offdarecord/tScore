<!-- translated-from: d4d90bda -->

# Fehlerbehebung <a id="troubleshooting"></a>

Wenn tScore ein Problem meldet, endet die Meldung mit einem Code wie **TS-DB-003**. Wählen Sie
**Was tun** in der Meldung, oder schlagen Sie den Code unter [Fehlercodes](errors.md) nach.

## Häufige Probleme <a id="common-problems"></a>

### Die Startnummer eines Fahrers wird nicht gefunden <a id="a-riders-number-isnt-found"></a>

Prüfen Sie die Nummer auf der Karte. Hat er am Tag selbst genannt, fügen Sie ihn mit
**Nachnennung …** unter **Fahrer** hinzu. Fährt er eine zweite Klasse, nutzt er seine erste
Nummer.

### Eine Karte lässt sich nicht speichern: "schon da" <a id="a-card-wont-save-that-card-is-already-in"></a>

Die Runde dieses Fahrers ist schon erfasst: vielleicht die falsche Runde, oder die Karte wurde
zweimal eingetippt. Wählen Sie **Stattdessen diese Karte bearbeiten**, um sie zu prüfen, oder
ändern Sie die Runde.

### Die Anzahl der Wertungen passt nicht <a id="the-number-of-scores-doesnt-match"></a>

Die Klasse fährt eine andere Zahl von Sektionen, als Wertungen eingetippt sind. Prüfen Sie, ob
jede Sektion eingetippt ist, eine Wertung pro Sektion. Sind Sektionen oder Runden der Klasse
falsch, korrigieren Sie sie unter **Einrichtung**.

### Die Ergebnisse sehen falsch aus <a id="the-results-look-wrong"></a>

- Prüfen Sie, ob oben unter **Ergebnisse** **Alle Karten sind da** steht: vorläufige Ergebnisse
  können sich noch bewegen.
- Prüfen Sie die Strafen der betroffenen Fahrer unter **Manuelle Eingabe**.
- Prüfen Sie Klasse und Wettbewerbsstatus jedes Fahrers unter **Fahrer**.
- Sind die Ergebnisse endgültig, ändert sich nichts, bis Sie sie wieder öffnen (siehe
  [Ergebnisse](results.md#reopen-to-correct-something)).

### "Überfällig" oder Rundenzeiten sehen falsch aus <a id="overdue-or-lap-times-look-wrong"></a>

Sie hängen von der Uhr des Laptops und der Startzeit von Runde 1 ab. Prüfen Sie Datum und
Uhrzeit des Laptops und die Startzeit unter **Einrichtung**.

### Die Nennliste lässt sich nicht importieren <a id="the-entry-list-wont-import"></a>

Nehmen Sie den Export genau so, wie das Nennsystem ihn liefert: nicht vorher in Excel öffnen und
speichern. Hat Excel die Datei offen, schließen Sie Excel. Die Meldung nennt das Problem; siehe
[Fehlercodes](errors.md#importing-entries).

### Etiketten werden an der falschen Stelle gedruckt <a id="labels-print-in-the-wrong-place"></a>

Drucken Sie in Word mit **100 % (Originalgröße)**, nie "An Seite anpassen". Stellen Sie dann
einmal die Druckerausrichtung ein (siehe
[Kartenetiketten](before-the-event.md#card-labels)).

### Das Kamerabild setzt aus <a id="the-cameras-picture-is-breaking-up"></a>

Der Scanplatz sagt das, wenn Bilder immer wieder beschädigt von der Kamera ankommen: Eine
ruhig liegende Karte springt kurz zur Seite, oder eine Linie läuft das Bild hinunter. tScore
überspringt diese Bilder, aber Karten werden währenddessen langsam gelesen. Fast immer liegt es an
der Verbindung: Prüfen Sie, ob das Kabel der Kamera an beiden Enden ganz eingesteckt ist, stecken
Sie die Kamera direkt am Laptop ein statt über einen Hub oder eine Verlängerung, und versuchen Sie
einen anderen USB-Anschluss. Beschädigte Bilder werden im Protokoll von tScore gezählt, das in
einem Problembericht enthalten ist.

### Der Scanplatz wird langsamer <a id="the-scan-desk-slows-down"></a>

Läuft der Laptop im Akkubetrieb? Viele Laptops werden dann langsamer, um Strom zu sparen, und jedes
Bild der Kamera braucht länger zum Lesen. Die Karten werden genauso gelesen, Sie können also
weitermachen. tScore zu schließen und wieder zu öffnen hilft dagegen nicht. So geht es schneller:

- Schließen Sie den Laptop an das Ladegerät an, wenn es geht.
- Gibt es vor Ort keinen Strom, stellen Sie Windows auf **Beste Leistung** (Einstellungen, System,
  Netzbetrieb und Akku, Energiemodus). Das verbraucht den Akku schneller.

Ist der Laptop angeschlossen und trotzdem langsam, schließen Sie andere Programme, und schließen
und öffnen Sie tScore dann zwischen zwei Karten. Jede gespeicherte Karte bleibt erhalten.

### Kein Strom vor Ort <a id="no-power-at-the-venue"></a>

Scannen verbraucht mehr Akku als Tippen, denn auch die Kamera läuft über den Laptop. Damit er
länger hält:

- Kommen Sie mit voll geladenem Laptop, und probieren Sie vorher zu Hause längeres Scannen aus, um
  zu sehen, wie lange Ihrer hält.
- Verlassen Sie den **Scanplatz**, wenn keine Karten warten: Die Kamera geht aus und startet
  wieder, wenn Sie zurückkommen.
- Lassen Sie **Ruhen, wenn sich nichts bewegt** an, im Bereich **Kamera** des Scanplatzes. Ist die
  Unterlage leer, oder liegt eine gelesene Karte noch da, wirft tScore nur einen kurzen Blick auf
  das Bild, bis sich etwas bewegt. Wie Karten gelesen werden, ändert sich nicht. Werden Karten zu
  spät bemerkt, schalten Sie es aus: Dann liest tScore ständig jedes Bild. Die Wahl bleibt auf
  diesem Laptop gespeichert.
- Bringen Sie eine Reserve mit: eine Powerbank für Laptops, ein Kfz-Ladegerät für Laptops oder
  einen Generator. Laden Sie in ruhigen Phasen.

### Karten werden im Wind langsam gelesen <a id="cards-read-slowly-in-the-wind"></a>

Im Freien kann der Wind die Dokumentenkamera an ihrem Arm schwanken lassen. tScore unterscheidet
das Schwanken des ganzen Bildes von einer Hand über der Karte, sagt also nicht ständig "Warten,
bis die Karte ruhig liegt …", und lässt verwischte Bilder beim Lesen weg: Es liest die Karte in
den ruhigen Momenten zwischen den Böen. Bei starkem Wind kann das einige Sekunden dauern. Zur
Hilfe ziehen Sie den Arm der Kamera fest, senken Sie die Kamera näher an die Matte, oder schützen
Sie den Scanplatz vor dem Wind. Windige Phasen werden im Protokoll von tScore vermerkt, das in
einem Problembericht enthalten ist.

### Der USB-Stick ist nicht verfügbar <a id="the-usb-stick-isnt-available"></a>

Stecken Sie ihn wieder ein. Die Wertung läuft trotzdem weiter; die nächste Sicherung geht wieder
auf den Stick.

### Die Veranstaltung lässt sich nicht öffnen <a id="the-event-wont-open"></a>

Meldet tScore, die Veranstaltungsdatei sei beschädigt oder keine Veranstaltung, nehmen Sie **Aus
Sicherung wiederherstellen …** (siehe [Sicherung und Wiederherstellung](backups.md)). Ihre Sicherungen liegen im Ordner `backups` der Veranstaltung und auf dem USB-Stick.

### tScore reagiert nicht mehr <a id="tscore-stops-responding"></a>

Schließen Sie es und öffnen Sie es wieder, dann öffnen Sie die Veranstaltung unter **Letzte
Veranstaltungen**. Alles bis zur letzten Änderung ist gespeichert. Hilft das nicht, starten Sie
den Laptop neu.

## Hilfe bekommen <a id="get-help"></a>

tScore ist freie Software, gepflegt von Freiwilligen. Um ein Problem zu melden oder eine Frage zu
stellen:

1. Notieren Sie den Fehlercode und was Sie gerade gemacht haben.
2. Wählen Sie **Über → Problem melden …**, dann **Bericht speichern …**. Das speichert eine
   Datei mit dem Protokoll von tScore (Startnummern, nie Namen) und den Versionen von tScore und
   des Computers. Ihr Benutzername am Computer wird aus den Ordnernamen im Protokoll entfernt.
   Haken Sie **Kartenfotos beifügen** nur bei einem Problem beim Lesen von Karten
   an: das fügt die Fotos hinzu, die beim Einrichten eines Kartentyps aus einem Foto gelesen
   wurden, und die Karten der offenen Veranstaltung, die der Scanplatz nicht lesen konnte;
   öffnen Sie also zuerst die Veranstaltung. Ein Foto kann den Namen eines Fahrers zeigen. (Um das Protokoll selbst zu sehen, öffnet **Über →
   Ordner öffnen** neben **Protokoll** seinen Ordner, oder tippen Sie im Datei-Explorer
   `%APPDATA%\tScore\logs` in die Adressleiste.)
3. Eröffnen Sie ein Issue unter <https://github.com/offdarecord/tScore/issues> mit dem Code, was
   passiert ist, und dem angehängten Bericht (möglichst auf Englisch).

Enthält der Bericht Kartenfotos, senden Sie ihn per E-Mail an `tscoreapp@outlook.com`, statt ihn an
ein Issue anzuhängen, das jeder sehen kann. Ist er zu groß für eine E-Mail, legen Sie ihn in
Dropbox, Google Drive oder OneDrive ab und senden Sie einen Link.

Hängen Sie nie die Veranstaltungsdatei oder die Nennliste an ein öffentliches Issue: sie
enthalten die Namen der Fahrer.
