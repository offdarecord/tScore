<!-- translated-from: 468139f1 -->

# Meisterschaftspunkte <a id="series-points"></a>

Viele Clubs fahren ihre Trials als Meisterschaft und veröffentlichen nach jedem Lauf einen
Punktestand. tScore berechnet ihn aus dem **Endergebnis** jedes Laufs, sodass niemand Ergebnisse
in eine Tabellenkalkulation abschreiben muss.

## Eine Meisterschaft anlegen <a id="make-a-series"></a>

1. Wählen Sie auf der Startseite **Meisterschaftspunkte**.
2. Geben Sie den Namen der Meisterschaft ein (zum Beispiel „Wintermeisterschaft 2027“) und
   wählen Sie **Meisterschaft anlegen**.
3. Fügen Sie unter **Läufe** die Veranstaltung jedes Laufs hinzu: Wählen Sie sie unter **Lauf aus
   Ihren Veranstaltungen hinzufügen**, oder wählen Sie **Aus Datei hinzufügen …** und suchen Sie
   ihre `event.sqlite`. Die Läufe werden nach Datum nummeriert.

Meisterschaften liegen im Ordner **Series** im Veranstaltungsordner von tScore (siehe
[Wo Ihre Veranstaltungen liegen](getting-started.md#where-your-events-are-kept)), jede als eine
kleine Datei. Einen Lauf oder eine Meisterschaft zu entfernen, ändert nie die Veranstaltungen
selbst.

**Läufe anderer Clubs?** Wenn sich Clubs eine Meisterschaft teilen, wird jeder Lauf auf einem
anderen Laptop ausgewertet. Unter
[Eine Meisterschaft mehrerer Clubs](series-across-clubs.md) steht, wie alle Läufe für den
Punktestand auf einen Laptop kommen.

## Regeln <a id="rules"></a>

- **Punkte für 1., 2., 3. …**: Die übliche Tabelle ist 25, 22, 20, 18, 16, dann 15 abwärts bis 1.
  Geben Sie die Tabelle Ihres Clubs ein und wählen Sie **Punkte speichern**. Plätze nach dem Ende
  der Tabelle bekommen 0.
- **Gewertete Läufe**: alle Läufe, oder nur die besten Läufe jedes Fahrers (zum Beispiel die
  besten 3 von 4). Mit besten Läufen zeigt der Punktestand die volle Summe und die Summe der
  besten Läufe.
- **Gleiche Summen**: den Platz teilen (1, 2, 2, 4), oder nach den meisten Laufsiegen trennen,
  dann nach dem besseren Ergebnis im letzten Lauf.

Fahrer mit DNF (nicht beendet) und **Ohne Preis** bekommen 0 für den Lauf (ein Fahrer, der an einem
Tag eines mehrtägigen Laufs ausgefallen ist, ist für diesen Lauf DNF). Ein Lauf, den ein Fahrer
nicht gefahren ist, bleibt leer. Fahrer außer Konkurrenz bekommen keine Meisterschaftspunkte und
stehen nicht im Punktestand.

Jede Klasse hat ihren eigenen Punktestand, zugeordnet über den Klassennamen (siehe [Klassen](#classes) für eine Klasse, die bei einem Lauf anders heißt). Fahrer werden über
die **Lizenznummer** zugeordnet, oder über den Namen, wenn es keine gibt; eine neue Startnummer
bei einem späteren Lauf spielt also keine Rolle. Die Lizenznummern stammen aus der Nennliste
jedes Laufs (Exporte von Ridernet und Entryplace enthalten sie). Gespanne werden über die Lizenz
zugeordnet, wenn beide Fahrer eine haben, sonst über ihre Namen. Namen werden ohne Rücksicht auf
Groß- und Kleinschreibung, Leerzeichen und Akzente verglichen. Ein Fahrer, der die Klasse
wechselt, hat in jeder Klasse eine Zeile.

Lizenznummern dienen nur der Zuordnung. Sie erscheinen nie im Punktestand, im PDF oder in der
CSV.

### Diese Fahrer prüfen <a id="check-these-riders"></a>

tScore rät nicht. Wenn eine Klasse einen dieser Fälle hat, zeigt die Meisterschaftsseite ihn
unter **Diese Fahrer in den Nennlisten prüfen**:

- **Eine Lizenznummer unter zwei Namen** (zum Beispiel „Sam Stone“ bei einem Lauf und „Samuel
  Stone“ bei einem anderen): als ein Fahrer gezählt, mit dem Namen aus dem letzten Lauf. Prüfen
  Sie, ob die Lizenznummer nicht vertippt ist.
- **Ein Name unter zwei Lizenznummern**: als getrennte Fahrer gezählt. Es können zwei Fahrer mit
  gleichem Namen sein; ist es dieselbe Person, bitten Sie den Club, der den Lauf ausgerichtet
  hat, seine Nennliste zu prüfen.

Ein Lauf, in dem ein Fahrer ohne Lizenznummer steht, wird dem Fahrer mit diesem Namen
zugeschlagen, außer zwei Lizenznummern teilen sich den Namen; dann bleibt er eine eigene Zeile.

### Derselbe Fahrer? <a id="same-rider"></a>

Ein Fahrer ohne Lizenznummer wird nur über den Namen zugeordnet. „Sam Stone“ in einem Lauf und
„Samuel Stone“ in einem anderen ergeben also zwei Zeilen und teilen ihre Punkte. Die
Meisterschaftsansicht listet solche Paare unter **Derselbe Fahrer?**: zwei Zeilen derselben Klasse,
die nie im selben Lauf gefahren sind und bei denen der Vorname bei einem abgekürzt ist (Sam und
Samuel, Bill und William), einer einen zweiten Vornamen hat oder sich die Namen um einen
Buchstaben unterscheiden (Jon und John).

Wählen Sie für jedes Paar **Derselbe Fahrer**, um beide als eine Zeile zu zählen (mit dem Namen
aus dem letzten Lauf), oder **Verschiedene Fahrer**, um sie getrennt zu lassen und nicht mehr zu
fragen. Nichts wird zusammengeführt, bevor Sie wählen. Ihre Antwort wird mit der Meisterschaft
gespeichert und ändert den Punktestand, das PDF und die CSV-Datei, nie aber die Läufe selbst. Jede
Antwort steht unter **Ihre Antworten**, mit **Rückgängig**.

**Verschiedene Fahrer** trennt auch eine Lizenznummer unter zwei Namen, wenn es wirklich zwei
Personen sind.

## Klassen <a id="classes"></a>

Die Liste **Klassen** zeigt jeden Klassennamen in den gezählten Läufen und die Läufe, in denen er
vorkommt, zum Beispiel „Masters 35+: Lauf 3“. Ein Name, der nur in einem Lauf vorkommt, fällt auf.

Hat ein Club eine Klasse anders benannt (zum Beispiel „Masters 35+“ bei einem Lauf und „Masters“
bei den anderen), wählen Sie neben dem seltsamen Namen **Zählt als** und dann die Klasse der
Meisterschaft, hier „Masters“. Der Punktestand zeigt dann eine Klasse Masters, an der Stelle von
Masters, mit jedem Fahrer in einer Zeile über alle Läufe. Beste Läufe, Punktgleichheit und
Nachnamen von Jugendlichen funktionieren wie bei jeder Klasse: War einer der beiden Namen eine
Jugendklasse, erscheinen die Nachnamen in der ganzen Klasse als Initiale.

> [!TIP]
> Korrigieren Sie seltsame Klassennamen hier, nicht durch Umbenennen der Klasse in der
> Veranstaltung des Laufs. „Zählt als“ steht in der Meisterschaftsdatei und ändert die Läufe nie;
> es gilt also weiter, wenn ein Club einen korrigierten Lauf schickt. Wählen Sie **Sich selbst**,
> damit die Klasse wieder für sich zählt.

tScore zählt nie von selbst eine Klasse als eine andere: Verschiedene Namen können verschiedene
Regeln bedeuten, zum Beispiel „Veterans 55 Plus“ und „Veterans 60+“.

Ein Lauf, in dem **beide** Klassen gefahren wurden, kann sie nicht als eine zählen: Jede hat ihren
eigenen 1. Platz, der Lauf hätte also zwei Sieger. tScore lehnt ab und nennt den Lauf, zum Beispiel
„Lauf 2 hatte Masters und Masters 35+: Ihre Platzierungen lassen sich nicht zusammenlegen.“ Fährt
ein später geschickter Lauf beide, werden die zwei Klassen wieder getrennt gewertet, und die Liste
sagt, warum.

## Welche Läufe zählen <a id="which-rounds-count"></a>

Nur Läufe mit **Endergebnis** zählen (siehe
[Ergebnisse als endgültig markieren](results.md#mark-results-final)). Ein Lauf, der noch nicht
endgültig ist oder für eine Korrektur wieder geöffnet wurde, steht unter **Noch nicht gezählt**,
bis er wieder als endgültig markiert ist.

## Den Punktestand zum Weitergeben speichern <a id="save-the-tally-to-share"></a>

Wählen Sie **PDF speichern …** oder **CSV speichern …**. Setzen Sie ein Häkchen bei **Nachnamen
von Jugendlichen als Initiale**, um diese Regel auf die Jugendklassen jedes Laufs anzuwenden, wie
beim Ergebnis eines Laufs.
