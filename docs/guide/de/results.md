<!-- translated-from: ee68c645 -->

# Ergebnisse <a id="results"></a>

[▶ Video: Ergebnisse prüfen und weitergeben](https://youtu.be/cGECzBAWNVk)
(knapp 2 Minuten, auf Englisch, bei YouTube: braucht Internet).

**Ergebnisse** zeigt jede Klasse auf einem eigenen Reiter, berechnet aus allen Karten, die bisher
da sind. Die Seite aktualisiert sich, sobald Karten gespeichert werden; Sie können also zusehen,
wie sie sich im Lauf des Tages füllt.

## Vorläufig und endgültig <a id="provisional-and-final"></a>

Solange eine Karte fehlt oder eine Wertung offen ist, sind die Ergebnisse **vorläufig**. Oben
auf der Seite steht, was fehlt (zum Beispiel „Noch 2 Karten fehlen. Platzierungen können sich
ändern.“): Wählen Sie **Fehlendes zeigen** für die Liste. Fahrer, bei denen eine Runde fehlt,
haben einen Hinweis in ihrer Zeile.

Wenn alle Karten da sind, steht dort **Alle Karten sind da**. Prüfen Sie die Ergebnisse und
[markieren Sie sie dann als endgültig](#mark-results-final), bevor Sie sie zum Teilen speichern.

## Rangfolge und Gleichstand <a id="ranking-and-ties"></a>

Innerhalb jeder Klasse:

1. Fahrer **in Wertung** werden zuerst platziert, dann Fahrer **Ohne Preis** (NA), untereinander
   gereiht, dann Fahrer **außer Wertung** (NC), die nur mit ihren Zählungen aufgeführt werden.
2. Die niedrigste Summe gewinnt (die höchste bei einem Tor-Trial). Strafpunkte sind in der Summe
   enthalten.
3. Gleiche Summen werden nach den meisten Nullern getrennt, dann den meisten Einsern, Zweiern und
   Dreiern, dann den wenigsten Fünfern. Bei einem Tor-Trial zählen die meisten 11er, dann 10er und
   so weiter bis zu den 1ern. Die Zeile unter jeder Tabelle nennt die Regel dieser Veranstaltung.
4. Fahrer, die danach immer noch gleich sind, teilen sich den Platz, außer auf dem Podium: Dann
   entscheidet ein Stechen (siehe [Stechen](#ride-offs)).

Ein nach Gleichstand entschiedener Platz (Fahrer mit gleicher Summe, getrennt durch Schritt 3)
bekommt ein Sternchen, z. B. **2.\***, im PDF und bei den
Live-Ergebnissen. Unter der Tabelle jeder Klasse erklärt das PDF, wie jeder Gleichstand entschieden
wurde, z. B. „2. und 3. waren mit 14 gleichauf: 2. hatte mehr 0er (9 zu 7).“ Das erscheint,
sobald alle Fahrer im Gleichstand alle Karten abgegeben haben, auch bevor die Ergebnisse endgültig
sind. Fahrer, die sich
einen Platz teilen, behalten das **=** und bekommen kein Sternchen.

Solange die Ergebnisse vorläufig sind, stehen Fahrer mit allen Karten vorn. Es folgen Fahrer mit
einem Teil ihrer Karten, gereiht nach abgegebenen Runden (mehr Runden vorn), dann nach Summe und
denselben Trennregeln. Fahrer, von denen noch keine Karte da ist, bekommen keinen Platz: Sie stehen
nach Startnummer hinter allen mit Wertung, mit **Noch keine Karte**. Danach Fahrer mit DNF (nicht
beendet): Wer mindestens eine Runde gefahren ist, steht vor denen ohne Karte, und jede Gruppe ist
nach den meisten Nullen, dann 1ern, 2ern und 3ern, dann den wenigsten 5ern gereiht (nicht nach
Summe, da sie nicht jede Runde gefahren sind). Fahrer mit DNS (nicht gestartet) stehen am Ende. Bei einer mehrtägigen Veranstaltung steht ein Fahrer, der an
einem Tag ausgefallen ist, bei den DNF-Fahrern und wird in der Gesamtwertung nicht platziert, aber
seine Wertungen aller Tage bleiben sichtbar (siehe [DNF und DNS](event-day.md#dnf-and-dns)); die
Tabelle nennt die Tage, z. B. „DNF Tag 1“.

Ein Fahrer in einer zweiten Klasse erscheint in beiden, mit „Auch in“.

## Ergebnisse zum Weitergeben speichern <a id="saving-results-to-share"></a>

Wählen Sie **Ergebnisse speichern … (Strg+S)** (**Cmd+S** auf dem Mac). Es speichert alles
zum Weitergeben der Ergebnisse in einem Ordner, in einem Rutsch: Drücken Sie **Eingabe**
(**Alles speichern**).

```text
DEMO1 Ergebnisse 2027-02-06\
  DEMO1 Ergebnisse 2027-02-06.pdf
  DEMO1 Ergebnisübersicht 2027-02-06.pdf
  DEMO1 Fahrerblätter 2027-02-06.pdf
  Fahrerblätter\
  HTML\
  Bilder\
  CSV\
```

Im Ordner liegen das PDF mit den vollständigen Ergebnissen, das PDF mit der Übersicht und die
Blätter aller Fahrer in einem PDF zum Drucken; im Unterordner **Fahrerblätter** ein PDF je Fahrer
(„004 Sam Example.pdf“), im Unterordner **CSV** die CSV-Dateien und die Ergebnisdatei. Die
Datei- und Ordnernamen folgen der Sprache der Ergebnisse.

Der Ordner liegt im Ordner `exports` der Veranstaltung; **Ändern …** speichert woanders, etwa auf
einem USB-Stick. Der Dialog zeigt, was gespeichert wird und wie viele Fahrerblätter. Erneutes
Speichern ersetzt die Dateien, die tScore dort zuletzt geschrieben hat, sodass das alte Blatt
eines zurückgezogenen Fahrers nicht liegen bleibt; eigene Dateien bleiben unberührt. Bei einer
großen Veranstaltung dauert es etwas: **Alles speichern** wird zu einem Balken, der den Fortschritt
und die ungefähre Restzeit zeigt, und **Stopp** behält, was schon geschrieben ist. Danach heißt
dieselbe Schaltfläche **Ordner öffnen**: Drücken Sie noch einmal **Eingabe**, um die Dateien zu
sehen, oder **Esc**, um das Fenster zu schließen.

Vorläufige Ergebnisse tragen oben **VORLÄUFIG** mit dem, was fehlt; endgültige tragen
**ENDGÜLTIG** und kommen in einen eigenen Ordner („DEMO1 Ergebnisse FINAL 2027-02-06“, nach
einer Korrektur „… FINAL rev 2 …“), sodass ein vorläufiges Speichern nie ein endgültiges
überschreibt.

**Auswählen, was gespeichert wird** zeigt ein Häkchen für jede Datei. Entfernen Sie, was Sie
nicht brauchen, dann **Auswahl speichern**; tScore merkt sich die Wahl für diese Veranstaltung,
und **Alle ankreuzen** stellt alles wieder her.

Das PDF zeigt die Wertung jeder Sektion. Jeder Fahrer bekommt einen Block, eine Zeile pro Runde
(**R1**, **R2** …, oder **T1 R1** … bei einer mehrtägigen Veranstaltung), mit der Rundensumme in
Fett und der Tagessumme neben den Runden eines mehrtägigen Fahrers (**DNF** an einem Tag, an dem er
ausgefallen ist). Ein Nuller (0) ist grau und ein Fünfer fett. Eine für die Klasse gestrichene
Sektion zeigt „-“, mit einem Hinweis unter der Klasse, und eine Runde, deren Karte noch nicht da
ist, zeigt **Noch keine Karte**. Das Motorrad des Fahrers steht unter seinem Namen.
Seine Startnummer nicht, und auch nicht sein Club, weder in den Ergebnissen
noch auf dem Bildschirm Ergebnisse (der Wertungsbogen des Fahrers enthält ihn): Eine
Nennliste gibt jedem Fahrer nur einen Club, oft nicht den, für den er fährt. Die CSV-Datei und
die Ergebnisdatei enthalten ihn weiterhin. Der Block eines Fahrers wird nie auf zwei Seiten geteilt; rechnen Sie also mit
mehr Seiten als bei einer reinen Summenliste.

Unter jedem Klassennamen zählt eine Zeile die Fahrer: wie viele **genannt**, **gestartet** (eine
Karte abgegeben oder als DNF markiert), **ausgefallen**, **im Ziel** (jede Runde) und
**platziert** sind, dazu in Klammern die Fahrer mit Keine Auszeichnung oder außer Konkurrenz, die
ins Ziel kamen, aber nicht platziert sind, z. B. „12 genannt · 11 gestartet · 1 ausgefallen ·
10 im Ziel · 9 platziert (1 Keine Auszeichnung)“. Bei vorläufigen Ergebnissen steht auch da, wie
viele **noch unterwegs** sind (eine Karte da, aber noch nicht jede Runde).

Es gibt zwei Ergebnis-PDFs. Die **vollständigen Ergebnisse** drucken die Wertung jeder
Sektion, wie oben. Die **Übersicht** druckt eine Zeile pro Fahrer: die Summe jeder Runde, Strafen,
die Gesamtsumme und die Anzahl jeder Wertung, mit denselben Klassenüberschriften, Platzierungen
und Hinweisen. Eine Klasse braucht viel weniger Papier, gut für den Aushang und die Siegerehrung.

Der Ordner **CSV** enthält zwei CSV-Dateien: die Übersicht (eine Zeile pro Fahrer, mit den
Rundensummen und, bei einer mehrtägigen Veranstaltung, den Tagen, an denen ein DNF-Fahrer
ausgefallen ist, z. B. „DNF Tag 1“), und eine „… sections.csv“ mit einer Zeile pro Fahrer und
Runde und der Wertung jeder Sektion. Keine von beiden enthält Startnummern.

Daneben enthält die **Ergebnisdatei** (`.json`) die Ergebnisse im
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (eine `.json`-Datei),
dem offenen Format, das Ergebnis-Websites lesen: Die Seite **Results** von Entry Place übernimmt
sie unverändert. Sie enthält dieselben Ergebnisse wie das PDF, mit jeder Sektionswertung, den
Strafen und dem Grund, warum punktgleiche Fahrer getrennt wurden. Wie das PDF enthält sie nie
Lizenznummern, und von Fahrern außer Wertung nur die Zählungen. Jede endgültige Revision ist in
der Datei nummeriert, sodass eine Website die frühere ersetzt.

Der Ordner **HTML** enthält die vollständigen Ergebnisse und die Übersicht als je eine Seite, zum
Versenden per WhatsApp, Facebook oder E-Mail. Jede ist eine einzelne Datei, die sich in jedem
Handy-Browser ohne Internet öffnet: Die Logos stecken darin, sie lädt und startet nichts, und eine
breite Klasse lässt sich seitlich verschieben, statt zu schrumpfen. Links oben springen zu jeder
Klasse.

Der Ordner **Bilder** enthält ein Bild je Klasse („DEMO1 Ergebnisse 2027-02-06 Trial 2.png“) im
Übersichtslayout, groß genug für das Handy, mit Name, Datum der Veranstaltung und VORLÄUFIG oder
ENDGÜLTIG. Ein Bild erscheint direkt im Chat, ohne PDF zu öffnen. Eine Klasse mit mehr als 20
Fahrern bekommt zwei oder mehr Bilder („… Trial 2 (2 von 2).png“).

Seiten und Bilder enthalten genau, was das PDF enthält: Fahrer außer Wertung nur mit Zählungen,
und Nachnamen von Jugendfahrern folgen dem Schalter unten.

Schalten Sie **Nachnamen von Jugendfahrern als Initiale zeigen („Riley M.“)** ein, um
für Fahrer in Jugendklassen „Riley M.“ zu drucken. Das ändert nur gespeicherte Dateien: Auf
diesem Laptop zeigen die Ergebnisse immer volle Namen.

Die Überschrift jeder Klasse beginnt mit einem kleinen Quadrat in der Farbe ihrer Linie und
nennt sie („Trial 1 · Grüne Linie · …“), damit die Farbe auch auf einem Schwarzweißdrucker lesbar
bleibt. Die Linie einer Klasse ändern oder die Farben abschalten: in der Veranstaltungseinrichtung
(siehe [Veranstaltung einrichten](before-the-event.md#event-setup)). Der große Bildschirm zeigt
dasselbe Quadrat.

Das PDF endet mit einem Dank an die Punktrichter und Offiziellen, wenn ihre Namen unter
Einrichtung eingetragen sind (siehe
[Sektionen und Offizielle](before-the-event.md#sections-and-officials)).

## Fahrerblätter <a id="rider-score-sheets"></a>

Ein Fahrer, der seine eigenen Wertungen verfolgen möchte, kann ein **Fahrerblatt** bekommen: eine
A4-Seite mit seinen Wertungen oben und dem Foto jeder seiner Karten vom Scanplatz darunter.

- **Ein Fahrer:** Wählen Sie **Blatt** in der Zeile des Fahrers. Der Dialog zeigt, wer es ist,
  seinen Platz und wie viele Karten da sind; geben Sie eine andere Startnummer ein, um den
  Fahrer zu wechseln. **PDF speichern …** (Eingabe) speichert es, dann **Öffnen**, um es zu
  drucken.
- **Alle Fahrer:** **Ergebnisse speichern …** speichert das Blatt jedes Fahrers, je ein PDF im
  Ordner **Fahrerblätter**, und dazu alle in einem PDF (jeder Fahrer auf einer neuen Seite), um
  sie in einem Rutsch zu drucken. Fahrer ohne abgegebene Karte fehlen.

Das Blatt zeigt die Sektionswertungen jeder Runde mit Tagessummen, den Platz des Fahrers in
seiner Klasse (und wie viele Fahrer platziert sind), die Gesamtwertung und die Nuller. Darunter
folgen die Kartenfotos, gerade gerichtet und nie größer als in Wirklichkeit. Ein oder zwei Tage
passen auf eine Seite: bis 3 Runden pro Tag stehen die Tage nebeneinander, ab 4 Runden hat jeder
Tag eine eigene Reihe. Eine dreitägige Veranstaltung braucht zwei Seiten.

- Weicht eine Wertung von dem ab, was das Kartenfoto zeigt, ist sie umrandet, mit einer Zeile
  darunter, die den Grund nennt, damit Foto und Blatt nie scheinbar widersprechen: die Kamera hat
  eine Wertung gelesen und der Platz hat sie geändert, eine Sektion ohne Lochung wurde gewertet
  (eine ausgelassene Sektion mit 5), mehr als eine Lochung wurde auf eine Wertung festgelegt, oder
  auf einer Karte mit zwei Runden war eine Lochung in der Zeile der anderen Runde.
- Das Korrigieren der eigenen Eingabe erscheint nie: eine bei der manuellen Eingabe eingetippte
  Runde oder eine Karte, die die Kamera nicht lesen konnte, zeigt nur ihre endgültigen Wertungen.
  Jede Änderung bleibt im Verlauf der Veranstaltung gespeichert.
- Eine Runde, die bei der manuellen Eingabe von Hand eingegeben wurde, hat kein Foto; an ihrer
  Stelle steht ein gestrichelter Rahmen.
- Das Blatt eines Fahrers außer Wertung zeigt nur seine Anzahlen, ohne Wertungen oder Fotos, wie
  im Ergebnis.
- Der Nachname eines Jugendfahrers steht als Initiale („Riley M.“), wenn **Nachnamen von
  Jugendfahrern als Initiale zeigen** eingeschaltet ist, wie im gespeicherten Ergebnis.
- Vor dem Klassennamen steht das Quadrat in der Farbe ihrer Linie, dahinter z. B. „Grüne Linie“,
  wie im Ergebnis-PDF, außer die Linienfarben sind in der Einrichtung abgeschaltet.
- Die Logos von Club und Veranstaltung stehen über dem Namen der Veranstaltung, die Logos der
  Sponsoren unten auf der letzten Seite des Fahrers, mit dem Hinweis auf tScore, wie im
  Ergebnis-PDF.

> [!TIP]
> Drucken Sie die Blätter nach dem Endergebnis, sonst kann ein Platz von der Aushangliste
> abweichen.

## Hinweise in den Ergebnissen <a id="notes-on-the-results"></a>

Um etwas zu den Ergebnissen einer Klasse zu sagen, wählen Sie darüber **Notiz hinzufügen…** (**Notiz
ändern…**, sobald es eine gibt). Die Notiz steht auf diesem Bildschirm unter der Klasse. Sie
wird im PDF grau unter der Überschrift der Klasse gedruckt, und in der CSV in einer Zeile
**Hinweise**. Lassen Sie es leer für keinen Hinweis. Auf dem großen Bildschirm erscheint es
nicht.

Wenn eine Klasse [vorzeitig beendet](event-day.md#calling-an-event-early) wurde, füllt tScore
die Notiz aus, zum Beispiel „Tag 1 von 4 Runden auf 3 gekürzt. Die Veranstaltung wurde am Ende
von Runde 3 beendet (Wetter, So 29. Nov, 13:42). Die Ergebnisse verwenden die Runden 1–3 für
Tag 1.“ Solange Sie sie nicht bearbeiten, hält sie sich selbst aktuell. Nach dem Bearbeiten
behält tScore Ihren Wortlaut; ändern sich die Angaben später, sagt es Ihnen das, und
**Vorgeschlagenen Text verwenden** holt den Text von tScore zurück.

**Notiz ändern…** bietet außerdem:

- Nehmen Sie das Häkchen bei **„(gekürzt von 4)“ in der Überschrift zeigen** weg, um den
  Vermerk wegzulassen.
- **Keine gekürzte Veranstaltung (Einrichtungsfehler)** nimmt Vermerk, Notiz und die Angaben zur
  Kürzung aus den Ergebnissen. **Als vorzeitig beendet markieren** setzt sie wieder ein.

Notizen werden mit der Veranstaltung und ihren Sicherungen gespeichert, und jede Änderung wird
protokolliert. Endgültige Ergebnisse behalten die Notiz so, wie sie beim Markieren als endgültig
war; öffnen Sie sie wieder, um sie zu ändern.

## Live-Ergebnisse auf einem großen Bildschirm <a id="live-scores-on-a-big-screen"></a>

Für einen Fernseher oder Monitor am Laptop der Auswertung (HDMI), damit Fahrer und Zuschauer die
Wertungen eintreffen sehen.

1. Schließen Sie den Fernseher an und schalten Sie ihn ein.
2. Wählen Sie unter **Ergebnisse** **Live-Ergebnisse zeigen**. Sie öffnen sich im Vollbild auf
   dem Fernseher; die Auswertung arbeitet auf dem Laptopbildschirm weiter. Findet tScore den
   Fernseher nicht, öffnet es ein Fenster: Ziehen Sie es auf den Fernseher und drücken Sie
   **F11** für Vollbild.
3. Lassen Sie es laufen. Es aktualisiert sich, sobald Karten gespeichert werden, und wechselt von
   selbst durch die Klassen, seitenweise, wenn eine Klasse nicht auf eine Seite passt.

Es zeigt für jede Klasse Platz, Startnummer und Name, eine Summe für jede Runde (**R1**, **R2**…
so viele Runden, wie die Klasse fährt) und die bisherige Summe, mit **VORLÄUFIG**, bis die
Ergebnisse endgültig sind. Eine Runde, deren Karte noch fehlt, bleibt leer. Am 2. oder 3. Tag
einer mehrtägigen Veranstaltung erscheint jeder frühere Tag als eine Summe (**T1**, **T2**), dann
eine Linie, dann die Runden des Tages. Es folgt denselben Regeln wie das PDF: Nachnamen von
Jugendlichen als Initiale, und Fahrer außer Wertung nur mit Zählungen, nie mit Rundensumme oder
Summe. Fahrer ohne Preis und außer Wertung zeigen **(Ohne Preis)** oder **(Außer Wertung)** neben
dem Namen, und wer nicht ins Ziel kam, DNF statt eines Platzes. Bei einer mehrtägigen
Veranstaltung steht in der Spalte eines früheren, nicht beendeten Tages DNF.
Sobald alle Fahrer im Gleichstand da sind, bekommt ein nach Gleichstand entschiedener Platz ein
Sternchen (**1\***), und die Klassenüberschrift sagt „\* Platz nach Gleichstand entschieden“.

Um den großen Bildschirm zwischen Vollbild und Fenster umzuschalten, klicken Sie darauf und
drücken **F11**, oder doppelklicken Sie darauf. Beim Öffnen und immer, wenn die Maus darüber
fährt, erscheint ein Hinweis in seiner Ecke und verblasst dann. **Live-Ergebnisse schließen**
unter Ergebnisse schließt ihn, oder das ✕ des großen Bildschirms, wenn er nicht im Vollbild ist.
**Esc** bewirkt auf dem großen Bildschirm nichts, sodass ihn eine versehentlich gedrückte Taste
nicht schließen kann.

### Eine Nachricht auf dem großen Bildschirm <a id="a-message-on-the-big-screen"></a>

Nutzen Sie dies für Durchsagen, z. B. „Siegerehrung um 15:30 Uhr im Klubhaus. Danke an alle
Punktrichter!“

1. Wählen Sie unter **Ergebnisse**, wenn der große Bildschirm offen ist, **Bildschirmnachricht**
   neben **Live-Ergebnisse schließen**. Ein Kasten klappt auf.
2. Geben Sie die Nachricht unter **Nachricht auf dem großen Bildschirm** ein: eine Zeile, bis zu
   90 Zeichen.
3. Wählen Sie **Nachricht zeigen** (oder drücken Sie **Eingabe**). Nach wenigen Sekunden steht sie
   in einem farbigen Band unten auf dem großen Bildschirm und bleibt dort, während die Seiten
   wechseln. Im Kasten steht **Wird gezeigt** und die Nachricht.
4. Wählen Sie **Nachricht entfernen**, um sie wegzunehmen. Der Text bleibt im Kasten, bis Sie
   Ergebnisse verlassen; **Nachricht zeigen** holt ihn zurück.

Um die Nachricht zu ändern, überschreiben Sie sie und wählen erneut **Nachricht zeigen**. Sie wird
mit der Veranstaltung gespeichert und ist wieder da, wenn Sie den großen Bildschirm schließen oder
tScore neu starten: Entfernen Sie sie, wenn sie nicht mehr stimmt. Sie gehört nicht zu den
Ergebnissen, steht also nie im PDF oder in den gespeicherten Dateien, und Sie können sie auch
ändern, wenn die Ergebnisse endgültig sind.

## Stechen <a id="ride-offs"></a>

Wenn alle Karten da sind und Fahrer auf einem Podiumsplatz (1., 2. oder 3.) nach allen
Gleichstandsregeln noch gleich sind (gleiche Summe und gleich viele 0er, 1er, 2er, 3er und 5er),
zeigt Ergebnisse einen roten Kasten **STECHEN NÖTIG**. Ihre Zeilen sind mit **Stechen**
markiert, ebenso der Reiter der Klasse. Fahrer mit gleicher Summe, die durch die
Gleichstandsregeln getrennt werden, brauchen keins: Sie werden wie üblich platziert, mit einem
Sternchen. Fahrer, die auf Platz 4 oder dahinter gleich sind, teilen sich einfach den Platz, z.
B. „5.=“.

Tragen Sie das Stechen aus und wählen Sie dann **Stechen erfassen…** (oder drücken Sie **R**):

1. Bei zwei Fahrern wählen Sie den Sieger (drücken Sie **1** oder **2**). Bei drei oder mehr
   bringen Sie sie mit **Hoch** und **Runter** in die Reihenfolge, in der sie ankamen.
2. Unter **Wie wurde es entschieden?** beschreiben Sie, was passiert ist, z. B. „Stechen in
   Sektion 3: 21 fuhr null, 24 bekam 2“. Es wird mit der Änderung im Verlauf der Veranstaltung
   gespeichert.
3. Wählen Sie **Stechen speichern** (oder drücken Sie **Eingabe**).

Die Fahrer bekommen dann ihre Plätze mit Sternchen, z. B. **2.\*** und **3.\***, und das PDF
erklärt, dass der Platz im Stechen entschieden wurde. Das Stechen und sein Grund stehen unter der
Tabelle der Klasse, mit **Ändern…** und **Rückgängig**.

Wenn der Club kein Stechen will, wählen Sie **Platz geteilt lassen…** und geben Sie den Grund
an. Die Fahrer behalten den geteilten Platz („2.=“).

Die Ergebnisse können erst endgültig gemacht werden, wenn jedes Stechen erfasst oder der Platz
geteilt gelassen ist. Wird eine Wertung korrigiert und die Fahrer sind nicht mehr gleich, gilt
das Stechen nicht mehr; sind andere Fahrer gleich, fragt der rote Kasten erneut.

> [!TIP]
> Endgültige Ergebnisse können sich nicht ändern. Um danach ein Stechen zu erfassen, öffnen Sie
> sie zuerst mit einem Grund wieder (siehe [Zum Korrigieren wieder öffnen](#reopen-to-correct-something)).

## Ergebnisse als endgültig markieren <a id="mark-results-final"></a>

Waren Karten zu prüfen, sagt das Feld **Alle Karten sind da**, wie viele. **Ansehen** öffnet
[die schon geprüften Karten](event-day.md#review-queue), falls jemand sie vorher durchsehen möchte.

Wenn die Ergebnisse geprüft sind, wählen Sie **Ergebnisse als endgültig markieren …** und dann
**Als endgültig markieren**. Das erzeugt einen nummerierten Stand (Stand 1, dann 2, wenn später
korrigiert wird). Solange die Ergebnisse endgültig sind, können sich Karten, Strafpunkte, Fahrer
und Einrichtung nicht ändern; nichts kann also versehentlich einen Platz verschieben. Speichern
Sie das PDF danach erneut: Es zeigt jetzt ENDGÜLTIG.

Endgültige Ergebnisse können Sie weiterhin weitergeben:
[Speichern Sie die Veranstaltung als eine Datei](backups.md#share-or-move-this-event) für die
verantwortliche Person der Meisterschaft oder einen anderen Club, ohne die Ergebnisse wieder zu
öffnen.

## Zum Korrigieren wieder öffnen <a id="reopen-to-correct-something"></a>

Wenn nach dem Endergebnis ein Fehler auftaucht:

1. Wählen Sie **Wieder öffnen …**, geben Sie an, was korrigiert werden muss, und wählen Sie
   **Ergebnisse wieder öffnen**. Der Grund wird protokolliert und auf den nächsten Stand
   gedruckt.
2. Korrigieren Sie (zum Beispiel unter [Manuelle Eingabe](event-day.md#correct-a-card)). tScore
   zeigt, welche Plätze sich seit dem letzten Stand geändert haben.
3. Markieren Sie die Ergebnisse erneut als endgültig. Sie werden zum nächsten Stand.

## Eine Ergebnisdatei importieren <a id="import-a-results-file"></a>

Die Ergebnisse einer früheren Veranstaltung, gespeichert im
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (eine
`.json`-Datei mit dem Protokoll `trials-result/0.1`), können zu einer tScore-Veranstaltung
werden, damit ihre Ergebnisse auf die Art von tScore aufbewahrt, geprüft und gedruckt werden
können. (Unsicher, ob öffnen, wiederherstellen oder importieren? Siehe
[Erste Schritte](getting-started.md#open-restore-or-import).)

1. Wählen Sie auf der Startseite **Ergebnisdatei importieren …** und wählen Sie die Datei.
2. tScore macht daraus eine neue Veranstaltung: ihre Tage, Klassen, Runden und Sektionen, die
   Fahrer, die Wertung jeder Sektion und etwaige Strafpunkte. Die Karten werden als importiert
   markiert.
3. Wenn alle Wertungen da sind, werden die Ergebnisse als endgültig markiert. tScore listet dann
   auf, was es weggelassen hat (zum Beispiel Spurfarben, Zeiten oder Meisterschaftspunkte), und
   jeden Fahrer, dessen Platz oder Summe in tScore von der Datei abweicht, etwa wenn die
   Veranstaltung eine Trennregel nutzte, die tScore nicht hat.

Eine Datei mit nur Summen oder Platzierungen, Zeitwertungen, Teams, oder einem Fahrer im Ziel mit
einer Sektion ohne Wertung kann nicht importiert werden: tScore sagt, warum, und nichts wird
gespeichert.

## Die Veranstaltung abschließen <a id="closing-the-event"></a>

Wenn [Noch auf der Strecke](event-day.md#still-on-course) zeigt, dass alle zurück sind, und die
Ergebnisse endgültig sind, ist die Veranstaltung fertig. Gehen Sie mit **← Alle
Veranstaltungen** zurück: Hat sich seit der letzten Sicherung etwas geändert, macht tScore beim
Schließen der Veranstaltung noch eine. Nehmen Sie den USB-Stick mit der zweiten Kopie mit nach
Hause.
