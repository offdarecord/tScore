<!-- translated-from: 910b1daf -->

# Eine Meisterschaft mehrerer Clubs <a id="a-series-run-by-several-clubs"></a>

Oft teilen sich einige Clubs eine Meisterschaft: zum Beispiel drei Clubs, die die fünf Läufe
einer Wintermeisterschaft untereinander ausrichten. Jeder Club wertet seine eigenen Läufe auf
seinem eigenen Laptop aus; die Ergebnisse liegen also zuerst auf drei verschiedenen Laptops.
Diese Seite zeigt, wie sie für die Meisterschaftspunkte zusammenkommen.

Zwischen den Laptops gibt es keine Internetverbindung: Jeder Lauf reist als eine Datei, per
USB-Stick, E-Mail oder über ein gemeinsames Laufwerk.

## Vor dem ersten Lauf absprechen <a id="agree-before-the-first-round"></a>

Der Meisterschaftsstand ordnet Klassen in allen Läufen über ihren Namen zu, und Fahrer über die
Lizenznummer (oder über den Namen, wenn es keine gibt). Die Clubs müssen also dieselben Wörter
verwenden:

- **Genau gleiche Klassennamen** bei jedem Lauf: „Trial 4 Plus“ bei einem Lauf und „Trial 4+“
  bei einem anderen ergeben im Punktestand zwei verschiedene Klassen. Legen Sie die Liste vor dem
  ersten Lauf schriftlich fest. Ein Club, der die Laufdatei eines anderen Clubs geöffnet hat
  (siehe unten), kann unter Einrichtung auch **Von einer früheren Veranstaltung kopieren …**
  nutzen, um mit dessen Klassen zu beginnen.
  Kommt ein Lauf trotzdem mit einem seltsamen Klassennamen, zählt die verantwortliche Person ihn
  auf der Meisterschaftsseite als die richtige Klasse (siehe [Klassen](series.md#classes)).
  Benennen Sie die Klasse nicht im Lauf des Clubs um: Die Änderung ginge verloren, wenn der Club
  einen korrigierten Lauf schickt.
- **Die Lizenznummern der Fahrer in jeder Nennliste.** Fahrer werden über die Lizenznummer
  zugeordnet; ein Fahrer, der bei einem Lauf als „Sam“ und bei einem anderen als „Samuel“
  genannt ist, bleibt also eine Zeile, solange beide Nennungen die Lizenznummer haben (Exporte
  von Ridernet und Entryplace enthalten sie). Fahrer ohne Lizenznummer werden über den Namen
  zugeordnet; „Sam“ und „Samuel“ bekämen dann zwei Zeilen. Startnummern dürfen sich zwischen den
  Läufen ändern: Für den Punktestand spielen sie keine Rolle. Lizenznummern dienen nur der
  Zuordnung: Sie erscheinen nie im Punktestand, im PDF oder in der CSV. Alles, was die
  verantwortliche Person prüfen sollte, steht auf der Meisterschaftsseite (siehe
  [Diese Fahrer prüfen](series.md#check-these-riders)).
- **Eine verantwortliche Person für die Meisterschaft**: die Person (und der Laptop), die die
  Meisterschaft führt und den Punktestand veröffentlicht. Punktetabelle, Regel für die besten
  Läufe und Regel bei Gleichstand werden einmal festgelegt, auf deren Laptop (siehe
  [Meisterschaftspunkte](series.md#rules)).

## Nach jedem Lauf <a id="after-each-round"></a>

Beim Club, der den Lauf ausgerichtet hat:

1. Prüfen Sie die Ergebnisse und wählen Sie **Ergebnisse als endgültig markieren** (siehe
   [Ergebnisse als endgültig markieren](results.md#mark-results-final)). Nur endgültige Läufe
   zählen.
2. Wählen Sie unter **Einrichtung**, im Abschnitt **Diese Veranstaltung teilen oder
   verschieben**, **Als eine Datei speichern …**. So wird die ganze Veranstaltung als eine
   `.tscore`-Datei gespeichert und beim Speichern geprüft. Benennen Sie sie so, dass die
   verantwortliche Person die Läufe unterscheiden kann, zum Beispiel
   `Wintermeisterschaft Lauf 2 - MSC Beispiel.tscore`.
3. Senden Sie die Datei an die verantwortliche Person, per USB-Stick, E-Mail oder über ein
   gemeinsames Laufwerk. Sie enthält die Namen, Clubs und Wertungen der Fahrer sowie die
   Kartenfotos; geben Sie sie also nur an die Clubs der Meisterschaft weiter.

Der Club wertet und korrigiert weiter auf seinem eigenen Laptop: Die Datei ist eine Kopie.

## Auf dem Laptop der verantwortlichen Person <a id="on-the-series-keepers-laptop"></a>

1. Wählen Sie auf der Startseite **Veranstaltungsdatei öffnen …** und wählen Sie die
   `.tscore`-Datei des Laufs. tScore prüft, ob die Datei vollständig ist, und öffnet sie als
   Veranstaltung auf diesem Laptop. Werten und ändern Sie darin nichts: Es ist der Lauf des Clubs,
   nur für den Punktestand hier.
2. Gehen Sie zu **Meisterschaftspunkte**, öffnen Sie die Meisterschaft und fügen Sie den Lauf
   über **Lauf aus Ihren Veranstaltungen hinzufügen** hinzu.
3. Speichern Sie den Punktestand als PDF oder CSV zum Veröffentlichen (siehe
   [Den Punktestand zum Weitergeben speichern](series.md#save-the-tally-to-share)).

Die eigenen Läufe der verantwortlichen Person kommen genauso hinzu, direkt über **Lauf aus Ihren
Veranstaltungen hinzufügen**.

## Wenn ein Lauf korrigiert wird <a id="when-a-round-is-corrected"></a>

Wenn ein Club einen Lauf für eine Korrektur wieder öffnet und ihn erneut als endgültig markiert:

1. Der Club speichert und sendet eine neue `.tscore`-Datei, wie oben.
2. Die verantwortliche Person öffnet sie. tScore öffnet sie als neue Veranstaltung neben der
   alten Kopie (mit „(2)“ hinter dem Ordnernamen); nichts wird überschrieben.
3. In der Meisterschaft entfernt die verantwortliche Person die alte Kopie des Laufs, fügt die
   neue hinzu und speichert den Punktestand erneut. Klassen, die als eine andere zählen (siehe
   [Klassen](series.md#classes)), tun das weiterhin: Das steht in der Meisterschaft, nicht im
   Lauf.
4. Die alte Kopie kann danach unter **Veranstaltungen verwalten** gelöscht werden.

## Gut zu wissen <a id="good-to-know"></a>

- **Jeder Laptop braucht dieselbe Version von tScore**, oder mindestens eine so neue wie der
  Laptop, der die Datei gespeichert hat. Ein älteres tScore kann eine von einem neueren
  gespeicherte Veranstaltung nicht öffnen und sagt, dass Sie aktualisieren sollen.
- **Jeder Club kann den Punktestand auch führen.** Die verantwortliche Person schickt die Datei
  jedes Laufs an alle Clubs; jeder Club fügt die Läufe seiner eigenen Kopie der Meisterschaft
  hinzu. Auf jedem Laptop sind es dieselben Schritte.
- **Nur die Ergebnisse zu schicken reicht nicht.** Der Punktestand liest das Endergebnis des
  Laufs aus der Veranstaltung selbst; ein Ergebnis-PDF oder eine CSV kann nicht als Lauf
  hinzugefügt werden.
