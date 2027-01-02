<!-- translated-from: 55d810d9 -->

# Probe-Trial durchführen <a id="try-a-test-trial"></a>

Üben Sie vor der ersten echten Veranstaltung mit tScore den ganzen Tag zu Hause mit dem
**Probe-Trial-Paket**. Das dauert etwa eine Stunde und prüft, ob Laptop, Kamera, Drucker und
Etiketten zusammenarbeiten, ohne dass etwas auf dem Spiel steht.

Laden Sie `tScore-Test-Trial-<version>.zip` von der
[neuesten Version](https://github.com/offdarecord/tScore/releases/latest) herunter und entpacken
Sie es. Es enthält:

- `README - start here.html`: die Schritte auf einer Seite, zum Ausdrucken oder Offenlassen (auf
  Englisch).
- `entry-list.xlsx`: 12 erfundene Fahrer in Trial 2, 3 und 4, im Entryplace-Format.
- `practice-cards.pdf`: die zu lochenden Wertungen für jeden Fahrer und jede Runde, unter 24
  Übungskarten in Originalgröße (43 × 145 mm) zum Ausdrucken, falls Sie die Karten Ihres Vereins
  nicht verwenden können.
- `answer-key.json`: was gelocht wurde, damit tScore vergleichen kann.

## Die Schritte <a id="the-steps"></a>

1. **Veranstaltung anlegen:** **Neue Veranstaltung**, Name `TEST TRIAL Practice Event`, Code
   `TEST`. **Übliche Klassen hinzufügen** wählen, dann **Trial 2**, **Trial 3** und **Trial 4** auf 6 Sektionen pro Runde und 2 Runden
   stellen. Unter **Kartentyp** die Karte wählen, die Sie verwenden, und **Zwei Runden auf einer Karte** nicht
   ankreuzen.
2. **Importieren** Sie `entry-list.xlsx` unter **Fahrer**.
3. **Drucken Sie die Etiketten** unter **Kartenetiketten** (Avery L7651, oder Normalpapier für
   einen Test).
4. **Legen Sie 24 leere Karten bereit**, eine für jede Runde jedes Fahrers. Nehmen Sie möglichst die
   eigenen Karten Ihres Vereins, die Sie auch am Veranstaltungstag verwenden. Geht das nicht, drucken
   Sie die Übungskarten mit **100 % (Originalgröße)**, möglichst auf dünnen Karton, prüfen Sie die
   100-mm-Linie mit einem Lineal und schneiden Sie sie aus. Siehe
   [Welche Karten verwenden?](#which-cards-to-use).
5. **Kleben Sie die Etiketten auf und lochen Sie die Wertungen.** `practice-cards.pdf` nennt unter
   seinen Karten die Wertungen für jeden Fahrer und jede Runde: Lochen Sie sie auf der Karte mit dem
   passenden Rundenetikett. Lochen Sie die Sektionen 1 bis 6 und lassen Sie alle anderen Zeilen leer.
   Auf einer gedruckten Übungskarte können Sie den Kreis stattdessen mit schwarzem Filzstift voll
   ausmalen.
6. **Scannen Sie die Karten** am **Scanplatz** und entscheiden Sie, was unter **Zu prüfen**
   steht.
7. Wählen Sie unter **Ergebnisse** **Probe-Trial prüfen …** und dann `answer-key.json`. tScore
   sagt, wie viele Karten es richtig gelesen hat, nennt falsche Wertungen und schlägt vor, worauf
   zu achten ist: Spiegelungen, Schärfe, Bildausschnitt oder die Lochung selbst. Markieren Sie
   dann die Ergebnisse als endgültig und speichern Sie PDF und CSV.

**Probe-Trial prüfen …** erscheint nur bei Veranstaltungen mit "TEST TRIAL" im Namen. Wenn Sie
fertig sind, löschen Sie die Veranstaltung unter **Veranstaltungen verwalten** auf dem
Startbildschirm.

## Welche Karten verwenden? <a id="which-cards-to-use"></a>

Die eigenen Karten Ihres Vereins sind der bessere Test: dieselbe Karte, derselbe Druck und dieselbe
Lochung, die die Kamera am Veranstaltungstag sieht.

- **Steht Ihre Karte in der Veranstaltungseinrichtung unter Kartentyp?** Wenn nicht,
  [fügen Sie sie zuerst aus einem Foto hinzu](card-types.md#add-a-card-type-from-one-photo) und
  wählen Sie sie dann.
- **Nicht genug leere Karten?** Nehmen Sie, was Sie haben, und drucken Sie für den Rest Übungskarten.
  Wählen Sie dann **Weiteren Kartentyp hinzufügen** und **VIC 16 sections**: Als diesen Typ liest tScore die Übungskarten.
- **Markiert Ihr Verein die Karten mit einem Stift, oder findet die Kamera Ihre Karte nicht?** Nehmen
  Sie die Übungskarten, um den Scanplatz auszuprobieren. Am Veranstaltungstag geben Sie die Karten
  Ihres Vereins unter **Manuelle Eingabe** ein.

Die Übungskarten sind eine allgemeine tScore-Karte, keine Kopie der Karte eines Vereins. Sie
haben das Layout, das tScore liest: die schwarze Sektionsspalte, Zeilen 1 bis 16, und
0 1 | 2 3 5.
