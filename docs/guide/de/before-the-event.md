<!-- translated-from: 37c76db6 -->

# Vor der Veranstaltung <a id="before-the-event"></a>

Erledigen Sie das in der Woche vor der Veranstaltung zu Hause, in dieser Reihenfolge. Jeder
Schritt ist eine Seite in der Liste **Vor der Veranstaltung** links.

## Veranstaltung einrichten <a id="event-setup"></a>

[▶ Video: Ein Trial einrichten und die Nennliste importieren](https://youtu.be/SGuD8sDebBY)
(knapp 3 Minuten, auf Englisch, bei YouTube: braucht Internet).

Alles andere (Etiketten, Karten, Ergebnisse) ergibt sich aus dieser Seite. Legen Sie mit **Neue
Veranstaltung** auf der Startseite eine neue Veranstaltung an; ändern Sie sie später unter
**Einrichtung**.

Eine neue Veranstaltung beginnt auf eine von zwei Arten:

- **Mit der Nennliste beginnen** (am besten, wenn es eine gibt). Füllen Sie den Teil
  **Veranstaltung** aus, wählen Sie dann **Mit der Nennliste beginnen …** und den Export. Die
  Importseite zeigt die Klassen und Fahrer darin (siehe
  [Nennliste importieren](#import-the-entry-list)); wählen Sie **Importieren**, und die
  Veranstaltung wird mit genau diesen Klassen angelegt, in der Reihenfolge der Ergebnisse. Danach
  kommen Sie hierher zurück, um für jede Klasse **Sektionen pro Runde** und **Runden** festzulegen.
- **Fahrer von Hand eintragen**, für eine Veranstaltung ohne Nennsystem: Fügen Sie unten die
  **Klassen** hinzu und wählen Sie **Veranstaltung anlegen**. Fahrer kommen unter
  [Fahrer](#riders) hinzu.

Nimmt Ihr Verein Nennungen über Entry Place an, wählen Sie zuerst oben **Aus Entry Place
ausfüllen …** und dann die Veranstaltung. tScore trägt Name, Code, Verein, Daten und
den Kartentyp des Vereins ein. Prüfen Sie alles und wählen Sie dann **Fahrer aus Entry Place
holen**, statt einen Export zu wählen. Die Anmeldung läuft wie unter
[Aus Entry Place importieren](#import-from-entry-place). Sie brauchen Entry Place nie: Alles auf
dieser Seite lässt sich eintippen.

So oder so hat die Veranstaltung nur die Klassen, in denen jemand fährt oder die jemand hinzufügt:
keine ungenutzten Klassen in den Ergebnissen oder auf den Etiketten.

**Veranstaltung**

- **Name der Veranstaltung** und **Veranstaltungscode**: ein kurzer Code aus dem Namen. Er steht
  im QR-Code jedes Kartenetiketts; legen Sie ihn also vor dem Drucken der Etiketten fest.
- **Verein**.
- **Datum** jedes Tages, **Start Runde 1** und die Zahl der **Tage**. Fahrer mit eigener Startzeit
  behalten sie.
- **Kartentyp**: die Punktekarte, die Ihre Punktrichter benutzen, mit ihrem Bild zum Vergleich mit
  der Karte in Ihrer Hand. tScore trägt ihn ein, wenn es die Karte des **Vereins** kennt. Sonst
  wählen Sie ihn einmal selbst: tScore merkt ihn sich für die nächste Veranstaltung dieses Vereins
  auf diesem Laptop. Die Liste zeigt zuerst die Karte des Vereins, dann auf diesem Laptop
  hinzugefügte Kartentypen, dann die jedes Landes. Tippen Sie einen Teil des Namens, um einen zu
  finden. Ihre Karte fehlt? Fügen Sie sie unter [Kartentypen](card-types.md) hinzu.
- **Weiteren Kartentyp hinzufügen**: nur für eine Veranstaltung, deren Punktrichter mehr als eine
  Karte benutzen. tScore unterscheidet sie beim Scannen. Passt eine Karte gleich gut zu zwei Typen,
  nimmt tScore **Kartentyp 1**, und die Manuelle Eingabe beginnt mit ihm. Ähneln sich zwei davon für
  die Kamera, sagt tScore es hier: siehe
  [Kartentypen, die sich ähneln](event-day.md#card-types-that-look-alike). Jeder Kartentyp braucht
  eine Zeile pro Sektion; die Karte mit den wenigsten Zeilen begrenzt also die **Sektionen pro
  Runde**.
- **Zwei Runden auf einer Karte**: Nur ankreuzen, wenn die Karte jedes Fahrers zwei Runden
  trägt und Runde 2 in den Zeilen nach Runde 1 gelocht wird (auf einer 20-zeiligen Karte bei
  Runden mit 10 Sektionen ist Sektion 1 von Runde 2 Zeile 11). Nicht ankreuzen für eine Karte
  pro Runde, wie bei den meisten Veranstaltungen. Es gilt für jede Klasse an jedem Tag, und jede
  Karte bekommt ein Etikett. Eine Klasse mit einer ungeraden Zahl von Runden, etwa Trial 1 mit
  3 Runden, während die anderen 4 fahren, bekommt eine letzte Karte nur für Runde 3. Zwei Runden
  müssen auf die Karte passen. Ist eine Runde kürzer als die halbe Karte, fragt tScore, wo
  Sektion 1 von Runde 2 gelocht wird: direkt nach Runde 1 oder in der ersten Zeile der zweiten
  Kartenhälfte. Fragen Sie den Club, wie es seine Punktrichter machen. Siehe
  [Zwei Runden auf einer Karte](event-day.md#two-laps-on-one-card).
- **Weitere Einstellungen**: die, die die meisten Clubs nie ändern, zusammengefasst in einer Zeile,
  die sagt, wie sie eingestellt sind. Mit **Ändern** öffnen Sie sie.

Unter **Weitere Einstellungen**:

- **Erste Startnummer**: wo die Nummerierung beim Import der Nennliste beginnt.
- **Art des Trials**: ein normales Trial (niedrigste Summe gewinnt) oder ein Tor-Trial, bei dem
  jede Sektion die Summe der durchfahrenen Tore zählt und die höchste Summe gewinnt (siehe
  [Tor-Trials](event-day.md#gate-trials)). Sobald eine Karte da ist, lässt sich die Art nicht mehr
  ändern.
- **Überfällig nach (Minuten)**: wie lange ein Fahrer über der durchschnittlichen Rundenzeit
  seiner Klasse liegen darf, bevor [Fortschritt](event-day.md#progress) ihn als überfällig zeigt.
  Überfällig setzt nie jemanden auf DNF.
- **Sprache der Ergebnisse**: die Sprache von Ergebnis-PDF und -CSV, vom großen Bildschirm mit
  den Live-Ergebnissen und von den Kartenetiketten. **Wie die Bildschirme** folgt der
  Sprachauswahl des Laptops. Stellen Sie sie ein, wenn die Auswertung in einer Sprache arbeitet
  und die Veranstaltung in einer anderen veröffentlicht.
- **Druckregion**: die Region, deren Format Ergebnis-PDF, Fahrerblätter und andere Ausdrucke
  für Datum und Uhrzeit verwenden, zum Beispiel „Sa., 6. Feb. 2027" in Deutschland. Eine neue
  Veranstaltung übernimmt die Region des Laptops und wird auf jedem Laptop gleich gedruckt. Die
  Bildschirme folgen immer der Regionseinstellung des Laptops selbst.

**Klassen**

Eine neue Veranstaltung beginnt ohne Klassen. Fügen Sie sie auf drei Arten hinzu:

- **Übliche Klassen hinzufügen** fügt die Klassen hinzu, die die meisten Veranstaltungen fahren:
  Trial 1, Trial 2, Trial 3, Trial 4 Plus, Trial 4, Trial 5, Masters, Veterans, Twinshock,
  Classic, Juniors und Sub Junior. Entfernen Sie die, die Sie nicht fahren.
- **Klasse aus der Liste hinzufügen** fügt eine Klasse nach der anderen hinzu: zuerst die
  üblichen, dann die anderen (Post Classic, Sidecar, Women, **Minder** und mehr). Minder kommen
  ohne Runden, werden also nicht gewertet.
- **Klasse hinzufügen** fügt eine leere Zeile für eine Klasse mit dem eigenen Namen Ihres Clubs
  hinzu.

Jede Klasse aus der Liste kommt in die Reihenfolge der Ergebnisse, mit den Sektionen und Runden,
die die meisten anderen Klassen haben.

Eine Zeile pro Klasse: ihr Name, und ihre **Sektionen pro Runde** und **Runden** für jeden Tag.
Kreuzen Sie **Jugendklasse** für Jugendklassen an: Die Ergebnisse, die Sie weitergeben, können
die Nachnamen dieser Fahrer als Initiale zeigen (siehe
[Ergebnisse zum Weitergeben speichern](results.md#saving-results-to-share)).

**Alle Klassen**, die oberste Zeile, setzt jede Klasse auf einmal. Für 8 Sektionen und 5 Runden
geben Sie 8 unter **Sektionen pro Runde** ein, drücken Tab und geben 5 unter **Runden** ein. Dann
ändern Sie einzelne Klassen in ihrer eigenen Zeile, etwa Trial 1 mit einer Runde weniger. Das Feld
wird hervorgehoben, und die oberste Zeile sagt, welche Klassen abweichen. Setzen Sie wieder alle
Klassen, ändern sich auch diese; **Rückgängig** stellt wieder her, was jede Klasse hatte. Bei
mehreren Tagen hat jeder Tag eigene Felder. Klassen mit 0 Runden bleiben unverändert.

- Setzen Sie **Runden** auf 0 für eine Klasse, die nicht gewertet wird, etwa Betreuer. Sie werden
  trotzdem genannt, bekommen aber keine Etiketten und keine Wertungen.
- **Klasse hinzufügen** fügt eine Zeile hinzu. Eine Klasse mit Fahrern kann nicht entfernt oder
  umbenannt werden: Verschieben Sie zuerst ihre Fahrer.
- Sobald Fahrer da sind, zeigt die Tabelle, wie viele Fahrer und Etiketten jede Klasse hat.
- **Farbe** ist die Farbe der Linie (Pfeile und Startnummernschilder), die die Klasse fährt; sie
  steht als kleines Quadrat mit ihrem Namen neben dem Klassennamen in den Ergebnissen. Jede
  Klasse beginnt mit ihrer üblichen Linie (Trial 1 grün, Trial 2 rot, Trial 3 gelb, Trial 4
  blau (Trial 4 Plus blau mit weißem Plus), Trial 5 weiß, Sub Junior schwarz); wählen Sie eine andere, wenn Ihre Veranstaltung sie
  auf einer anderen Linie fährt, oder **Keine**.
  - **Weitere Farben…** am Ende der Liste bietet ein Dutzend mehr, etwa Lila und Rosa. Ein Klick
    genügt. Für jede andere Farbe wählen Sie **Eigene Farbe mischen…**, stellen den Farbton ein oder
    geben den Farbcode ein und geben ihr einen Namen. Der Name wird neben der Farbe gedruckt. Eine
    Farbe, die eine Klasse schon hat, steht dann auch für die anderen in der Liste.
  - Fahren Ihre Klassen keine farbigen Linien, schalten Sie **Klassenfarben verwenden** über der
    Tabelle aus. Die Spalte verschwindet, und weder die Ergebnisse noch der große Bildschirm zeigen
    Farben. Die Farbe jeder Klasse bleibt erhalten, falls Sie sie wieder einschalten.

Wählen Sie **Veranstaltung anlegen** (oder **Änderungen speichern**). Fehlt etwas, listet ein
roter Kasten jedes Problem auf, und das betroffene Feld ist markiert.

Änderungen bleiben nur erhalten, wenn Sie speichern. Solange es ungespeicherte Änderungen gibt,
steht **Ungespeicherte Änderungen** neben dem Knopf. Wenn Sie die Seite verlassen (eine andere
Seite im Seitenmenü, **← Alle Veranstaltungen**, oder tScore schließen), fragt tScore zuerst:
**Speichern** speichert und geht weiter, **Nicht speichern** verwirft die Änderungen, und
**Weiter bearbeiten** (oder Esc) bleibt mit allem, wie es eingegeben ist. Ist noch etwas nicht in
Ordnung, bleibt **Speichern** auf der Seite und zeigt, was zu beheben ist.

### Sektionen und Offizielle <a id="sections-and-officials"></a>

Freiwillig. Geben Sie unter **Sektionen und Offizielle** jeder Sektion einen kurzen Namen oder
Ort („Bachbett“) und den oder die Punktrichter, für jeden Tag, und fügen Sie weitere Offizielle
wie den Fahrtleiter hinzu. Sobald Namen eingetragen sind, endet das Ergebnis-PDF mit **Danke an
unsere Punktrichter und Offiziellen** und ihrer Liste. Nehmen Sie das Häkchen bei
**Punktrichtern und Offiziellen am Ende des Ergebnis-PDFs danken** weg, um das wegzulassen. Die
Namen bleiben in der Veranstaltungsdatei und werden nie ins Protokoll von tScore geschrieben.

### Logos <a id="logos"></a>

Unter **Logos** auf der Seite **Einrichtung** hat jedes Logo eine Kachel: **Vereinslogo**,
**Veranstaltungslogo**, eine pro Sponsor (bis zu 8) und **+ Sponsor hinzufügen**. Klicken Sie auf
eine Kachel, um ein Bild zu wählen, oder ziehen Sie ein Bild aus Ihren Dateien darauf. Das
Veranstaltungslogo steht neben dem Namen der Veranstaltung im Ergebnis-PDF und auf dem großen
Bildschirm; Sponsorenlogos stehen am Ende des PDFs unter „Unterstützt von“ und am unteren Rand
des großen Bildschirms, in der Reihenfolge ihrer Kacheln.

Um ein Logo zu ändern, zeigen Sie auf seine Kachel und wählen **Ersetzen …** oder **×**, oder
klicken Sie auf die Kachel (oder gehen Sie mit Tab dorthin und drücken Sie Enter) für ihr Menü:
**Ersetzen …**, **Entfernen** und bei Sponsoren **Nach links** und **Nach rechts**. Sie können
die Kachel eines Sponsors auch auf den Platz eines anderen ziehen.

Das Vereinslogo wird auf diesem Laptop für den unter **Veranstaltung** genannten Verein gemerkt
(seine Kachel zeigt **↻ für** den Verein); die nächsten Veranstaltungen des Vereins bekommen es
also automatisch.

Logos müssen PNG- oder JPEG-Bilder sein, je höchstens 1 MB; ein Problem erscheint auf der Kachel,
etwa „Über 1 MB“. Logos erscheinen auf Weiß, so wie sie gedruckt werden. Sie liegen in der
Veranstaltungsdatei; Sicherungen und eine auf einen anderen Laptop gebrachte Kopie haben sie also
auch.

## Die Nennliste importieren <a id="import-the-entry-list"></a>

[▶ Video: Ein Trial einrichten und die Nennliste importieren](https://youtu.be/SGuD8sDebBY)
(knapp 3 Minuten, auf Englisch, bei YouTube: braucht Internet).

Wählen Sie unter **Fahrer** **Aus Nennliste importieren …** und wählen Sie den Export aus Ihrem
Nennsystem. tScore liest Exporte von **Entryplace** und **Ridernet** so, wie sie kommen;
bearbeiten Sie sie vorher nicht in Excel. Für jede andere Quelle übertragen Sie die Fahrer
zuerst in eine [tScore-Fahrerliste](#tscore-rider-list).

Nichts wird gespeichert, bevor Sie **Importieren** wählen. Dann werden die Fahrer und alle
Klassen, die sie mitbringen, zusammen gespeichert: Ein Import bleibt nie auf halbem Weg stehen.

- **Klassen.** Jede Klasse in der Nennliste wird eine Klasse der Veranstaltung. Die Tabelle
  **Klassen** zeigt jede davon: **Schon vorhanden** oder **Neu**. Eine neue Klasse kommt in der
  Reihenfolge der Ergebnisse zwischen die anderen, mit denselben Sektionen und Runden. Verzierte
  Namen werden bereinigt („Trial 4+ (C+ Grade)“ wird zu Trial 4 Plus), aber Namen, die Clubs
  wählen, bleiben: „A Grade“, „Veterans 55 Plus“ und „Twinshock A“, „Twinshock B“ bleiben, wie
  sie geschrieben sind. Stimmt eine Klasse nicht:
  - tippen Sie einen neuen **Namen** ein;
  - wählen Sie **Zusammenführen mit …** einer anderen Klasse, etwa Mini Trial Small Wheel mit
    Juniors;
  - oder wählen Sie **Diese Fahrer weglassen**.

  Ein Name, der nur ein oder zwei Buchstaben von einer anderen Klasse abweicht („Twinshok“), wird
  für Sie mit ihr zusammengeführt, mit einem Hinweis: Wählen Sie **Eigene Klasse**, um sie
  getrennt zu halten. Eine Klasse mit nur 1 Fahrer wird markiert, falls sie zu einer anderen
  gehört. Kreuzen Sie **Für künftige Veranstaltungen behalten** an, um eine Zusammenführung zu
  merken.

- **Mehrfach genannt.** Oft eine doppelte Nennung, die niemand bereinigt hat; manchmal fährt ein
  Fahrer wirklich eine zweite Klasse. Wählen Sie **Nur** eine Klasse oder die Klasse **mit**
  einer zweiten Klasse.
- **Startnummern.** tScore nummeriert die Fahrer in der Reihenfolge der Klassen, dann nach
  Nachnamen, ab der **Ersten Startnummer**. Hat die Datei eigene Nummern und sind alle brauchbar,
  behält es sie.

Die Seitenleiste zeigt, was aus der Datei kam, und was **Nicht importiert** wurde:
Geburtsdaten, Adressen, Telefonnummern, medizinische Angaben und Notfallkontakte bleiben im
Nennsystem.

> [!TIP]
> Wenn weitere Nennungen kommen, importieren Sie den neuen Export erneut. Fahrer, die schon in
> der Veranstaltung sind, bleiben, wie sie sind, und nur die neuen kommen hinzu, mit neuen
> Nummern. Eine Klasse, die vorher niemand genannt hatte, kommt ebenfalls hinzu, mit einem Hinweis
> („Klasse Twinshock hinzugefügt, 5 Fahrer.“).

### Aus Entry Place importieren <a id="import-from-entry-place"></a>

Nimmt Ihr Club die Nennungen über Entry Place an, kann tScore die Fahrer selbst abrufen, ohne Datei zum Herunterladen. Dafür braucht es Internet, also erledigen Sie es vor der Veranstaltung. Schaltflächen, die zu Entry Place führen, zeigen das Entry-Place-Logo.

1. Wählen Sie unter **Fahrer** **Aus Entry Place importieren …**.
2. Beim ersten Mal wählen Sie **Bei Entry Place anmelden**. Ihr Webbrowser öffnet sich: Melden Sie sich als jemand an, der die Veranstaltungen des Clubs betreut, und kehren Sie dann zu tScore zurück. tScore sieht Ihr Passwort nie und bleibt auf diesem Laptop angemeldet, bis Sie **Von Entry Place abmelden** wählen.
3. Wählen Sie die Veranstaltung und dann **Fahrer importieren**.

Die Fahrer durchlaufen dann dieselben Prüfungen wie eine Exportdatei: Klassen, Doppelnennungen und Nummern, wie oben. tScore übernimmt von jedem Fahrer nur Name, Klasse, Club, Motorrad, Wertungsstatus und Lizenznummer.

> [!TIP]
> Kein Internet, oder Entry Place ist nicht erreichbar? Laden Sie den Fahrer-Export auf einem beliebigen Gerät aus Entry Place herunter und wählen Sie stattdessen **Aus Nennliste importieren …**. Am Veranstaltungstag braucht nichts Entry Place.

### tScore-Fahrerliste <a id="tscore-rider-list"></a>

Für ein Nennsystem, das tScore nicht liest, oder eine von Hand getippte Liste. Es ist eine
Tabelle, gespeichert als **CSV UTF-8**, mit einem Fahrer pro Zeile und diesen Überschriften (auf
Englisch) in der ersten Zeile, in beliebiger Reihenfolge:

| Überschrift          | Nötig?  | Beispiel     | Hinweise                                                               |
| -------------------- | ------- | ------------ | ---------------------------------------------------------------------- |
| `Given name`         | Pflicht | Avery        | Vorname                                                                |
| `Family name`        | Pflicht | Stone        | Nachname                                                               |
| `Class`              | Pflicht | Trial 4 Plus | Der Klassenname der Veranstaltung                                      |
| `Club`               | Frei    | Example MCC  | Verein                                                                 |
| `Licence`            | Frei    | 123456       | Erkennt einen doppelt genannten Fahrer, auch bei einem späteren Import |
| `Number`             | Frei    | 42           | Bleibt, wenn jeder Fahrer eine andere Nummer hat                       |
| `Competition status` | Frei    | NC           | `NC` = außer Wertung, `NA` = Ohne Preis                                |
| `Machine`            | Frei    | Beta Evo 300 | Marke und Modell                                                       |

Zum Beispiel:

```csv
Given name,Family name,Class,Club,Licence,Number,Competition status,Machine
Avery,Stone,Trial 1,Example MCC,100001,,,Beta Evo 300
Drew,Field,Trial 2,Sample Trials Club,100004,,NC,Sherco ST 300
```

Am einfachsten: Wählen Sie unter **Fahrer** **Beispiel-Fahrerliste speichern …** (sobald die
Veranstaltung Fahrer hat, unter **⋯**). Das speichert
eine Liste mit zehn erfundenen Fahrern in den Standardklassen, ohne Internet. Öffnen Sie sie in
Excel, ersetzen Sie die Fahrer durch Ihre, dann **Datei → Speichern unter** und wählen Sie
**CSV UTF-8 (durch Trennzeichen getrennt)**. Einfaches „CSV“ kann Namen mit Akzenten
verstümmeln.

Die [vollständige Beschreibung der Fahrerliste](https://github.com/offdarecord/tScore/blob/main/docs/interop/rider-list.md)
auf GitHub (auf Englisch) hat die Einzelheiten.

## Fahrer <a id="riders"></a>

**Fahrer** listet alle Genannten. Tippen Sie in **Suchen**, um nach Nummer oder Name zu suchen.

- **Ändern** Sie Name, Verein, Motorrad, Klasse, **Zweite Klasse**, **Wertungsstatus** oder
  **Fahrstatus** (DNS oder DNF) eines Fahrers. Jede Änderung wird protokolliert.
- Wechselt ein Fahrer, von dem schon Karten da sind, in eine Klasse mit weniger Runden oder
  Sektionen, sagt tScore vor dem Speichern, welche Runden und Wertungen nicht mehr zählen. Die
  Karten bleiben erhalten und zählen wieder, wenn Sie die Klasse zurückstellen. Eine Strafe auf
  einer dieser Runden zählt weiter: tScore kann sie auf die letzte verbleibende Runde verschieben,
  oder Sie machen es selbst unter Manuelle Eingabe.
- **Nachnennung …** fügt einen Fahrer hinzu. Er bekommt die nächste freie Nummer; vergebene
  Nummern ändern sich nie, und Nummern von Fahrern, die zurückziehen, werden nie wieder vergeben.
- Fährt ein Fahrer eine zweite Klasse, nutzen Sie **Ändern** und setzen die **Zweite Klasse**: Er
  behält eine Nummer. Fügen Sie ihn nicht noch einmal hinzu.

**Wertungsstatus**

| Status                 | In den Ergebnissen                                                          |
| ---------------------- | --------------------------------------------------------------------------- |
| **In Wertung**         | In seiner Klasse platziert.                                                 |
| **Ohne Preis** (NA)    | Gewertet und untereinander nach der Klasse gereiht, nie platziert.          |
| **Außer Wertung (NC)** | Nach der Klasse nur mit Zählungen aufgeführt; Wertungen werden nie gezeigt. |

Nach einer Namensänderung oder Nachnennung sagt tScore, welche Etiketten zu drucken oder
nachzudrucken sind.

## Kartenetiketten <a id="card-labels"></a>

[▶ Video: Kartenetiketten drucken](https://youtu.be/D4n14EzcsxQ)
(knapp 2 Minuten, auf Englisch, bei YouTube: braucht Internet).

Ein Klebeetikett pro Fahrer für jede Runde, die seine Klasse fährt. Es kommt auf den Kopf der
Karte, über das Raster, damit die Auswertung sieht, wessen Karte es ist und welche Runde. Mit
angekreuztem [Zwei Runden auf einer Karte](#event-setup) gibt es ein Etikett pro Karte, mit
**RDN 1–2**.

1. Wählen Sie **Welche Etiketten**: **Alle Fahrer**, **Nur noch nicht gedruckte Etiketten**
   (Nachnennungen und seit dem letzten Druck hinzugekommene Runden) oder **Ein Fahrer
   (Nachdruck)**.
2. Wählen Sie die **Anordnung**, und **Beginnen bei Etikett**, um einen angefangenen Bogen
   aufzubrauchen.
3. Lassen Sie **QR-Code auf jedem Etikett** angekreuzt: Der Scanplatz liest daraus Fahrer und
   Runde. Der Code steht etwa 2,5 mm vom linken Etikettenrand entfernt: Läuft ein Bogen leicht
   schräg ein, landet er trotzdem ganz auf dem Etikett.
   Etiketten haben jetzt einen leichter lesbaren QR-Code, den **tScore
   0.9.17 und älter nicht lesen kann**: Aktualisieren Sie zuerst jeden Laptop, der scannt. Bereits
   gedruckte Etiketten funktionieren weiter. Ohne QR-Code stehen Nummer, Name und
   Klasse mittig auf jedem Etikett, mit freiem Rand rundum: Läuft ein Bogen leicht versetzt oder
   schräg ein, landet der Druck trotzdem auf dem Etikett.
4. **Betreuer weglassen** ist angekreuzt: Betreuer werden nicht gewertet. Nehmen Sie das Häkchen
   weg, um auch ihre Etiketten zu drucken.
5. Wählen Sie **Word-Dokument speichern …**. tScore erinnert Sie daran, wie Sie drucken sollten;
   wählen Sie **In Word öffnen**.
6. Drucken Sie in Word mit diesen Einstellungen auf die Etikettenbögen:
   - **Qualität: Beste** (oder Hoch), nie Entwurf oder Tonersparmodus. Einen QR-Code mit weißen
     Punkten oder Streifen kann der Scanplatz oft nicht lesen.
   - **Papiertyp: Etiketten**, oder schweres Papier, wenn es „Etiketten“ nicht gibt.
   - **Größe: 100 % (tatsächliche Größe)**, damit jeder Druck auf seinem Etikett landet.

   Unter Windows finden Sie Qualität und Papiertyp unter **Datei → Drucken → Druckereigenschaften**.
   Auf einem Mac suchen Sie im Druckfenster nach **Medien & Qualität**. Jeder Drucker nennt sie etwas
   anders.

7. Prüfen Sie den ersten Bogen: Die schwarzen Quadrate müssen satt schwarz sein, ohne weiße Punkte.

Die Vorschau zeigt jeden Bogen. Gestrichelte Umrisse zeigen die Etikettenränder und werden nicht
gedruckt; graue Etiketten werden übersprungen.

**Druckerausrichtung (einmal pro Drucker).** Wählen Sie **Ausrichtungs-Testseite speichern …**,
drucken Sie sie auf Normalpapier, halten Sie sie gegen das Licht an einen Etikettenbogen und
messen Sie, wie weit die Umrisse daneben liegen. Tragen Sie das bei **Nach rechts verschieben
(mm)** und **Nach unten verschieben (mm)** ein und wählen Sie **Verschiebung speichern**. Sie
wird für diesen Laptop gespeichert.

## Vorab-Prüfung <a id="pre-event-check"></a>

[▶ Video: Die Vorab-Prüfung machen](https://youtu.be/krSYoRvtaeE)
(knapp 2 Minuten, auf Englisch, bei YouTube: braucht Internet).

Machen Sie die **Vorab-Prüfung**, wenn Sie am Veranstaltungsort ankommen, bevor die erste Karte
kommt. Sie prüft:

- **Veranstaltung einrichten** ist vollständig, mit Tagen, Klassen und Startzeit von Runde 1.
- **Fahrer** sind genannt, alle in Klassen, die die Einrichtung hat.
- **Kartenetiketten** sind alle gedruckt.
- **Uhr**: Das Datum des Laptops ist ein Veranstaltungstag. Prüfen Sie auch die Uhrzeit:
  Rundenzeiten und „überfällig“ hängen davon ab.
- **Sicherungen**: Eine zweite Kopie ist gewählt, und der USB-Stick steckt.
- **Nicht in einem synchronisierten Ordner**: Die Veranstaltung ist nicht in OneDrive, Dropbox,
  Google Drive oder iCloud Drive gespeichert, die eine Veranstaltungsdatei während des Auswertens
  beschädigen können (siehe
  [Veranstaltungen und OneDrive](backups.md#events-and-onedrive-and-other-synced-folders)).

Jeder Punkt ist abgehakt, oder mit **Ansehen** oder **Beheben** markiert, mit einem Knopf zur
Seite, die es behebt. Wählen Sie nach dem Beheben **Erneut prüfen**.

**Kamera und Unterlage**: Räumen Sie die Unterlage frei, wählen Sie die Dokumentenkamera und
wählen Sie **Leere Unterlage ansehen**. Die dunkle Unterlage sollte das ganze Bild der Kamera
füllen, denn tScore liest ein Loch als die Unterlage, die durchscheint. Sieht ein Teil des Bildes
über die Unterlage hinaus, sagt tScore, auf welcher Seite: Nehmen Sie eine größere Unterlage
oder setzen Sie die Kamera tiefer.

Die Unterlage sollte auch gleichmäßig beleuchtet sein. tScore sieht über die eigene Struktur der
Unterlage hinweg (eine Gitterunterlage zeigt ein Wabenmuster, wenn die Kamera nah ist) und warnt
vor einer dunklen Stelle oder einem starken Verlauf: **auf der Unterlage liegt ein Schatten**. Es
sagt, wo die Unterlage am dunkelsten ist, und zeigt das Bild mit diesem Teil umrandet.
Beleuchten Sie sie gleichmäßig: die eigene Lampe der Kamera, oder eine Lampe niedrig auf einer
Seite, nicht ein einzelnes Licht direkt darüber (das wirft den runden Schatten des Kamerakopfes
auf die Unterlage, und auf jede Karte).

Dieser Schritt sieht nur die Unterlage an. Für eine Kamera, die auf diesem Laptop noch nicht
geprüft ist, machen Sie auch [**Kamera einrichten**](cameras.md#camera-setup) (der Schritt hat
einen Knopf **Kamera einrichten**): Das prüft außerdem eine leere Karte und die Testkarte und
stellt die Kamera ein.
