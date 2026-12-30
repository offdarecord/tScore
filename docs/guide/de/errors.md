<!-- Generated from packages/core/src/errors.ts and errors.json beside it by `npm run gen:errors`. Do not edit: translate errors.json. -->

# Fehlercodes <a id="error-codes"></a>

Wenn tScore ein Problem meldet, endet die Meldung mit einem Code wie **TS-DB-003**. Suchen Sie den Code unten, um zu sehen, was er bedeutet und was zu tun ist. Wählen Sie in tScore **Was tun** bei der Meldung, um direkt hierher zu kommen.

Wenn ein Problem immer wieder auftritt, siehe [Fehlerbehebung](troubleshooting.md).

## Allgemein <a id="general"></a>

### TS-APP-001

**Etwas ist schiefgegangen.** tScore ist auf ein Problem gestoßen, für das es keine verständliche Meldung hat. Alles, was vorher gespeichert war, ist weiterhin gespeichert.

**Was tun:** Versuchen Sie es erneut. Passiert es wieder, schließen Sie tScore und öffnen Sie es neu. Passiert es weiterhin, melden Sie es den Verantwortlichen unter <https://github.com/offdarecord/tScore/issues> (auf Englisch): Sagen Sie, was Sie gerade gemacht haben, nennen Sie den Code und hängen Sie die Protokolldatei an: Über → Ordner öffnen neben Protokoll öffnet ihren Ordner (sie enthält Startnummern, nie Namen).

### TS-APP-002

**Im Formular fehlt etwas.** Ein Feld wurde leer gelassen oder eine Auswahl nicht getroffen; daher wurde nichts gespeichert.

**Was tun:** Die Meldung sagt, welches Feld. Füllen Sie es aus und versuchen Sie es erneut.

### TS-APP-003

**Keine Veranstaltung geöffnet.** Die Seite brauchte eine geöffnete Veranstaltung, aber keine ist geöffnet, oder die Veranstaltungsdatei enthält keine.

**Was tun:** Wählen Sie **Alle Veranstaltungen** und öffnen Sie die Veranstaltung erneut. Enthält die Veranstaltungsdatei selbst keine Veranstaltung, ist sie beschädigt: Stellen Sie sie aus einer Sicherung wieder her (siehe [Sicherungen und Wiederherstellung](backups.md)).

### TS-APP-004

**Diese Veranstaltung steht nicht in der Liste der letzten Veranstaltungen.** Die Veranstaltung wurde aus der Liste auf der Startseite entfernt oder verschoben.

**Was tun:** Wählen Sie **Veranstaltungsdatei öffnen …** und suchen Sie die Veranstaltungsdatei (`event.sqlite`) in ihrem Ordner.

### TS-APP-005

**Die Datei ließ sich nicht öffnen.** Windows konnte die gespeicherte Datei (zum Beispiel ein Ergebnis-PDF) nicht mit dem üblichen Programm öffnen.

**Was tun:** Die Datei ist gespeichert. Öffnen Sie sie aus ihrem Ordner, oder installieren Sie ein Programm für diese Art Datei (einen PDF-Reader für PDFs).

### TS-APP-006

**Die Datei ließ sich nicht speichern.** Windows ließ tScore die Datei dort nicht schreiben (der Ordner ist vielleicht schreibgeschützt, voll oder nicht mehr da).

**Was tun:** Wählen Sie einen anderen Ordner, etwa Dokumente, und speichern Sie erneut.

### TS-APP-007

**Das ist kein Lösungsschlüssel für das Probe-Trial.** Ein Probe-Trial zu prüfen braucht die Datei `answer-key.json` aus dem Probe-Trial-Paket, und die gewählte Datei ist keine.

**Was tun:** Wählen Sie `answer-key.json` aus dem entpackten Probe-Trial-Paket (laden Sie es aus der neuesten Version herunter).

## Veranstaltungsdateien <a id="event-files"></a>

### TS-DB-001

**Keine tScore-Veranstaltung in diesem Ordner.** Der gewählte Ordner oder die gewählte Datei ist keine tScore-Veranstaltung.

**Was tun:** Jede Veranstaltung hat einen eigenen Ordner mit einer Datei `event.sqlite` darin. Wählen Sie diese Datei. Veranstaltungen liegen in `Documents\tScore`, außer sie wurden woanders gespeichert.

### TS-DB-002

**Von einem neueren tScore gespeichert.** Die Veranstaltung wurde von einer neueren Version von tScore gespeichert. Sie in dieser Version zu öffnen, könnte Daten verlieren; daher tut tScore es nicht.

**Was tun:** Aktualisieren Sie tScore auf diesem Laptop (siehe [Erste Schritte](getting-started.md)) und öffnen Sie dann die Veranstaltung.

### TS-DB-003

**Die Veranstaltungsdatei ist beschädigt.** Die Veranstaltungsdatei hat beim Öffnen ihre Prüfung nicht bestanden; daher hat tScore angehalten, bevor es sie benutzt.

**Was tun:** Stellen Sie die Veranstaltung aus ihrer neuesten Sicherung wieder her (siehe [Sicherungen und Wiederherstellung](backups.md)).

### TS-DB-004

**Der Ordner für eine neue Veranstaltung muss leer sein.** Eine neue Veranstaltung braucht einen eigenen Ordner, und im gewählten liegen schon Dateien.

**Was tun:** Wählen Sie einen neuen, leeren Ordner, oder lassen Sie tScore einen in seinem Veranstaltungsordner anlegen (unten auf der Startseite angezeigt).

### TS-DB-005

**Diese Kopie der Veranstaltung lässt sich nicht öffnen.** Die Datei, mit der eine Veranstaltung auf einen anderen Laptop gebracht werden sollte, ist unvollständig oder beschädigt (zum Beispiel wurde der USB-Stick beim Speichern abgezogen), oder sie ist keine tScore-Veranstaltungsdatei.

**Was tun:** Wählen Sie auf dem ersten Laptop unter **Diese Veranstaltung teilen oder verschieben** erneut **Als eine Datei speichern …**, warten Sie auf „Gespeichert und geprüft“ und öffnen Sie dann die neue Kopie (siehe [Diese Veranstaltung teilen oder verschieben](backups.md#share-or-move-this-event)).

### TS-DB-006

**Geben Sie zum Löschen den Veranstaltungscode ein.** Zum Löschen einer Veranstaltung muss ihr Code eingetippt werden, damit niemand versehentlich die falsche löscht. Das Eingetippte stimmt nicht.

**Was tun:** Tippen Sie den in der Meldung gezeigten Code (zum Beispiel `ECT`) und wählen Sie dann erneut **Löschen**.

### TS-DB-007

**Diese Veranstaltung kann nicht aufgeräumt werden, solange sie geöffnet ist.** Kartenscans können nicht entfernt und eine Veranstaltung nicht gelöscht werden, solange sie die geöffnete Veranstaltung ist.

**Was tun:** Schließen Sie die Veranstaltung (**← Alle Veranstaltungen**) und nutzen Sie dann **Veranstaltungen verwalten** auf der Startseite.

### TS-DB-008

**Dieser Ordner gehört nicht zu den Veranstaltungen dieses Laptops.** Veranstaltungen verwalten räumt nur Veranstaltungsordner auf, die es auflistet: die im Veranstaltungsordner von tScore oder in der Liste der letzten Veranstaltungen. Der Ordner wurde vielleicht verschoben oder gelöscht, seit die Liste angezeigt wurde.

**Was tun:** Schließen Sie **Veranstaltungen verwalten** und öffnen Sie es erneut, um die Liste zu aktualisieren.

### TS-DB-009

**Veranstaltungen können nicht verschoben werden, solange eine geöffnet ist.** Veranstaltungen aus einem synchronisierten Ordner (etwa OneDrive) zu verschieben, kopiert und prüft jede Veranstaltungsdatei; dabei darf keine Veranstaltung geöffnet sein.

**Was tun:** Schließen Sie die Veranstaltung (**← Alle Veranstaltungen**) und wählen Sie dann **Veranstaltungen verschieben** unter **Veranstaltungen verwalten**.

### TS-DB-010

**Die Veranstaltungen wurden nicht verschoben.** Eine Veranstaltung konnte nicht aus dem synchronisierten Ordner kopiert werden, oder ihre Kopie hat die Prüfung nicht bestanden (die Meldung sagt, welche). Jede angelegte Kopie wurde wieder entfernt; alle Veranstaltungen sind also noch, wo sie waren, und nichts ist verloren.

**Was tun:** Werten Sie weiter aus wie bisher: Die Veranstaltungen öffnen sich weiter dort, wo sie waren. Versuchen Sie **Veranstaltungen verschieben** unter **Veranstaltungen verwalten** später noch einmal (hält der synchronisierte Ordner Dateien nur online, lassen Sie sie zuerst herunterladen). Schlägt es weiter fehl, schicken Sie das Protokoll an die Verantwortlichen (siehe [Sicherungen und Wiederherstellung](backups.md)).

### TS-DB-011

**Diese Datei ist zu groß für eine tScore-Veranstaltung.** Eine als eine Datei gespeicherte Veranstaltung (`.tscore`) kann bis zu 2 GB enthalten, genug für 250 Fahrer an 3 Tagen mit je 5 Runden und einem Foto jeder Karte. Diese enthält mehr, oder eine einzelne Datei darin ist viel größer als jedes Kartenfoto. Deshalb hat tScore sie vor dem Öffnen abgelehnt. Auf diesem Laptop wurde nichts geändert.

**Was tun:** Prüfen Sie, ob es die richtige Datei ist. Wenn ja, bitten Sie um eine neue Kopie, die auf dem ursprünglichen Laptop mit **Als eine Datei speichern …** gespeichert wurde (siehe [Diese Veranstaltung teilen oder verschieben](backups.md#share-or-move-this-event)).

### TS-DB-012

**Diese Veranstaltung ist zu groß, um sie als eine Datei zu speichern.** Eine Datei kann bis zu 2 GB und 10.000 Dateien enthalten, und kein Foto und keine andere Datei darf größer als 25 MB sein, damit jeder Laptop sie öffnen kann. Diese Veranstaltung hat mehr. Der Veranstaltung selbst fehlt nichts: Werten Sie weiter, auch ihre Sicherungen funktionieren weiterhin.

**Was tun:** Nennt die Meldung eine Datei, liegt im Ordner der Veranstaltung wahrscheinlich etwas, das nicht von tScore stammt: Verschieben Sie es an einen anderen Ort und versuchen Sie es erneut. Sonst brauchen die Kartenfotos den Platz: Schließen Sie die Veranstaltung, wählen Sie für sie unter **Veranstaltungen verwalten** die Option **Kartenscans entfernen …** (eine kleine Kopie jeder Karte bleibt erhalten) und speichern Sie sie dann dort als eine Datei.

## Veranstaltung einrichten <a id="event-setup"></a>

### TS-SET-001

**Die Einrichtung der Veranstaltung ist ungültig.** In der Einrichtung fehlt etwas oder widerspricht etwas anderem; daher wurde nicht gespeichert.

**Was tun:** Jedes Problem ist auf der Seite Einrichtung markiert. Beheben Sie es und speichern Sie erneut.

### TS-SET-002

**Diese Klasse hat Fahrer.** Eine Klasse kann nicht entfernt oder umbenannt werden, solange Fahrer darin genannt sind.

**Was tun:** Verschieben Sie unter **Fahrer** zuerst ihre Fahrer in eine andere Klasse und ändern Sie dann die Klasse.

### TS-SET-003

**Karten nutzen diese Sektion schon.** Eine Sektion kann einer Klasse nicht weggenommen werden, solange eine schon abgegebene Karte Wertungen dafür hat. (Runden können nach Abgabe von Karten verringert werden: siehe Eine Veranstaltung vorzeitig beenden, unter Am Veranstaltungstag.)

**Was tun:** Prüfen Sie, ob die Einrichtung stimmt. Ist die Karte falsch, korrigieren Sie sie zuerst unter **Manuelle Eingabe** und ändern Sie dann die Einrichtung.

### TS-SET-004

**Ein Tag hat kein Datum.** Jeder Tag der Veranstaltung braucht ein Datum, bevor Ergebnisse berechnet werden können.

**Was tun:** Tragen Sie unter **Einrichtung** das Datum für jeden Tag ein.

### TS-SET-005

**Dieses Bild kann kein Logo sein.** Logos müssen PNG- oder JPEG-Bilder sein.

**Was tun:** Speichern Sie das Logo als PNG oder JPEG (die meisten Bildprogramme können das) und wählen Sie es dann erneut.

### TS-SET-006

**Dieses Logo ist zu groß.** Logos dürfen je bis zu 1 MB groß sein, damit Sicherungen und das Ergebnis-PDF klein bleiben.

**Was tun:** Speichern Sie eine kleinere Kopie (etwa 1000 Pixel breit reicht für den Druck) und wählen Sie sie dann erneut.

### TS-SET-007

**Zu viele Sponsorenlogos.** Die Ergebnisse haben Platz für bis zu 8 Sponsorenlogos.

**Was tun:** Entfernen Sie eines, bevor Sie ein weiteres hinzufügen.

### TS-SET-008

**Sagen Sie, warum sich die Runden ändern.** Für Runden, die diese Änderung wegnimmt, sind schon Karten da; tScore muss daher wissen, ob die Veranstaltung vorzeitig beendet wurde oder die Einrichtung falsch war.

**Was tun:** Speichern Sie die **Einrichtung** erneut und beantworten Sie die Frage zu den Runden.

### TS-SET-009

**Die Art des Trials lässt sich jetzt nicht ändern.** Es sind schon Karten da. Dieselben Löcher in einer Karte bedeuten in einem normalen Trial und einem Tortrial verschiedene Wertungen; eine Änderung würde daher jedes Ergebnis ändern.

**Was tun:** Stellen Sie **Art des Trials** wieder zurück und speichern Sie. Ist die Art wirklich falsch, legen Sie eine neue Veranstaltung mit der richtigen an und geben Sie die Karten neu ein.

## Fahrer <a id="riders"></a>

### TS-RID-001

**Diese Startnummer ist vergeben.** Jede Nummer gehört für die ganze Veranstaltung einem Fahrer, und diese ist schon vergeben.

**Was tun:** Nehmen Sie eine andere Nummer. **Nachnennung …** zeigt die nächste freie.

### TS-RID-002

**Kein Fahrer mit dieser Nummer.** Es ist kein Fahrer mit der angegebenen Nummer genannt.

**Was tun:** Prüfen Sie die Nummer auf der Karte oder der Liste. Ist der Fahrer neu, fügen Sie ihn unter **Fahrer** mit **Nachnennung …** hinzu.

### TS-RID-003

**Eine Fahrerangabe fehlt oder ist zu lang.** Ein Fahrer braucht einen Vornamen oder einen Nachnamen, und Namen, Vereine und Motorräder haben eine Längenbegrenzung.

**Was tun:** Die Meldung sagt, welche Angabe. Kürzen oder ergänzen Sie sie und speichern Sie erneut.

### TS-RID-004

**Keine Klasse mit diesem Namen.** Die angegebene Klasse ist keine Klasse der Veranstaltung.

**Was tun:** Wählen Sie eine Klasse aus der Liste, oder fügen Sie die Klasse zuerst unter **Einrichtung** hinzu.

### TS-RID-005

**Ein Fahrer muss in einer oder zwei Klassen sein.** Jeder Fahrer fährt eine Klasse und kann mit derselben Nummer zusätzlich in einer zweiten Klasse genannt werden.

**Was tun:** Wählen Sie eine Klasse, höchstens zwei.

### TS-RID-006

**Wählen Sie die Tage, an denen der Fahrer ausgefallen ist.** Bei einer Veranstaltung über mehrere Tage braucht ein als Ausgefallen markierter Fahrer mindestens einen Veranstaltungstag, an dem er ausgefallen ist.

**Was tun:** Wählen Sie unter **Fahrer** **Ändern**, kreuzen Sie unter **Fahrstatus** jeden Tag an, an dem er ausgefallen ist, und speichern Sie.

## Nennungen importieren <a id="importing-entries"></a>

### TS-IMP-001

**Keine Tabelle.** Eine Nennliste muss eine Excel-Arbeitsmappe (.xlsx oder .xls) oder eine CSV-Datei sein.

**Was tun:** Laden Sie die Nennliste erneut aus dem Nennsystem als Excel oder CSV herunter und wählen Sie diese Datei.

### TS-IMP-002

**Diese Datei wurde nicht gefunden.** Die Datei wurde nach dem Auswählen verschoben, umbenannt oder gelöscht, oder sie liegt auf einem USB-Stick, der abgezogen wurde.

**Was tun:** Wählen Sie die Datei erneut dort, wo sie jetzt liegt.

### TS-IMP-003

**Diese Datei ist zu groß für eine Nennliste.** Die Datei ist weit größer als jede Nennliste; wahrscheinlich ist es die falsche Datei.

**Was tun:** Prüfen Sie, ob Sie den Export der Nennliste gewählt haben und nicht eine andere Datei.

### TS-IMP-004

**Diese Datei ließ sich nicht lesen.** tScore konnte die Datei nicht als Tabelle lesen. Oft ist sie noch in Excel geöffnet.

**Was tun:** Ist die Datei in Excel geöffnet, speichern Sie sie, schließen Sie Excel und versuchen Sie es erneut. Sonst laden Sie sie erneut herunter.

### TS-IMP-005

**tScore erkennt diese Datei nicht.** Die Tabelle ist kein Export von Entryplace oder Ridernet und keine Liste im Format der tScore-Fahrerliste.

**Was tun:** Laden Sie den Fahrerexport erneut unverändert aus dem Nennsystem herunter. Übertragen Sie jede andere Liste in das Format der tScore-Fahrerliste (siehe [tScore-Fahrerliste](before-the-event.md#tscore-rider-list)).

### TS-IMP-006

**Das ist ein anderer Export.** tScore hat die Datei erkannt, aber es ist ein anderer Bericht aus dem Nennsystem, nicht der Fahrerexport.

**Was tun:** Die Meldung nennt die Datei, die Sie stattdessen wählen sollen. Laden Sie diese herunter und importieren Sie sie.

### TS-IMP-007

**Eine Spalte fehlt.** In der Nennliste fehlt eine Spalte, die tScore braucht: Vorname, Nachname oder Klasse.

**Was tun:** Laden Sie den Export erneut herunter, ohne Spalten zu entfernen. Bearbeiten Sie ihn vor dem Import nicht in Excel.

### TS-IMP-008

**Einige Fragen sind noch offen.** Jemand in der Liste ist in mehr als einer Klasse genannt, und es ist noch nicht entschieden, welche Klasse er fährt.

**Was tun:** Arbeiten Sie die auf der Importseite markierten Punkte durch und wählen Sie dann erneut **Importieren**.

### TS-IMP-009

**Wählen Sie die Nennliste erneut.** tScore hat die Liste, die gerade importiert wurde, nicht mehr, zum Beispiel nach einem Wechsel der Veranstaltung.

**Was tun:** Wählen Sie unter **Fahrer** **Aus Nennliste importieren …** und wählen Sie die Datei erneut.

### TS-IMP-010

**Das ist keine Ergebnisdatei.** **Ergebnisdatei importieren …** liest Ergebnisse, die im Trial Result Protocol gespeichert sind (eine JSON-Datei mit dem Protokoll `trials-result/0.1`). Diese Datei ist keine oder ließ sich nicht lesen.

**Was tun:** Wählen Sie die Ergebnisdatei erneut. Ergebnislisten, die als PDF oder Tabelle gespeichert sind, müssen zuerst in das Protokoll umgewandelt werden.

### TS-IMP-011

**Diese Ergebnisdatei lässt sich nicht importieren.** Die Ergebnisdatei enthält etwas, das tScore nicht als Veranstaltung halten kann, etwa Summen ohne die Wertung jeder Sektion, Zeitwertungen, Teams oder eine ausgelassene Sektion bei einem Fahrer im Ziel. Die Meldung listet jedes Problem auf.

**Was tun:** Nichts wurde gespeichert. Lässt sich die Datei korrigieren, korrigieren Sie sie und importieren Sie sie erneut. Siehe [Eine Ergebnisdatei importieren](results.md#import-a-results-file).

### TS-IMP-012

**Diese tScore-Kopie kann sich nicht mit Entry Place verbinden.** Der Import aus Entry Place braucht eine tScore-Kopie von der Release-Seite. Aus dem Quellcode gebaute Kopien und Kopien anderer Leute haben ihn nicht.

**Was tun:** Installieren Sie tScore von der [Release-Seite](https://github.com/offdarecord/tScore/releases), oder laden Sie den Fahrer-Export aus Entry Place herunter und wählen Sie **Aus Nennliste importieren …**.

### TS-IMP-013

**Die Anmeldung bei Entry Place wurde nicht abgeschlossen.** Der Browser ist nicht mit einer Anmeldung zu tScore zurückgekehrt: Er wurde geschlossen, die Anmeldung wurde abgelehnt oder sie dauerte länger als 5 Minuten.

**Was tun:** Wählen Sie erneut **Bei Entry Place anmelden** und schließen Sie die Anmeldung im Browser ab. Nutzt ein anderes Programm dieselbe Verbindung, schließen Sie es und versuchen Sie es erneut.

### TS-IMP-014

**Melden Sie sich erneut bei Entry Place an.** Entry Place akzeptiert die Anmeldung dieses Laptops nicht mehr, zum Beispiel nach langer Zeit ohne Nutzung oder nach einer Abmeldung anderswo.

**Was tun:** Wählen Sie **Bei Entry Place anmelden** und melden Sie sich erneut an. An der Veranstaltung hat sich nichts geändert.

### TS-IMP-015

**Entry Place nicht erreichbar.** tScore konnte keine Verbindung zu Entry Place herstellen. Dieser Laptop hat vielleicht kein Internet.

**Was tun:** Verbinden Sie sich mit dem Internet und versuchen Sie es erneut. Ohne Internet laden Sie den Fahrer-Export auf einem anderen Gerät aus Entry Place herunter und wählen **Aus Nennliste importieren …**.

### TS-IMP-016

**Entry Place antwortet nicht.** Entry Place ist im Moment ausgelastet oder nicht erreichbar.

**Was tun:** Versuchen Sie es in ein paar Minuten erneut, oder laden Sie den Fahrer-Export herunter und wählen Sie **Aus Nennliste importieren …**.

### TS-IMP-017

**Mit dieser Anmeldung ist die Veranstaltung nicht sichtbar.** Die bei Entry Place angemeldete Person betreut die Veranstaltungen dieses Clubs nicht, oder Entry Place hat die Veranstaltung nicht mehr.

**Was tun:** Melden Sie sich ab und als jemand an, der die Veranstaltungen des Clubs in Entry Place betreut. Oder bitten Sie diese Person um den Fahrer-Export.

### TS-IMP-018

**Entry Place hat etwas geschickt, das tScore nicht versteht.** Die Antwort von Entry Place hatte nicht die Form, die tScore erwartet, daher wurde nichts importiert.

**Was tun:** Nutzen Sie vorerst den Fahrer-Export und **Aus Nennliste importieren …**, und melden Sie es den Maintainern unter <https://github.com/offdarecord/tScore/issues> mit dem Code.

## Karten und Wertungen <a id="cards-and-scores"></a>

### TS-CARD-001

**Diese Karte ist schon da.** Für diesen Fahrer, Tag und diese Runde wurde schon eine Karte eingegeben.

**Was tun:** Prüfen Sie Startnummer und Runde auf der Karte. Um die Wertungen zu ändern, öffnen Sie stattdessen die Karte und bearbeiten Sie sie.

### TS-CARD-002

**Noch keine Karte.** Für diesen Fahrer, Tag und diese Runde ist keine Karte da; es gibt also nichts zu ändern.

**Was tun:** Geben Sie zuerst die Karte ein.

### TS-CARD-003

**Die Zahl der Wertungen passt nicht.** Die Karte hat eine andere Zahl von Wertungen, als die Klasse des Fahrers Sektionen fährt.

**Was tun:** Prüfen Sie, ob jede Sektion eine Wertung hat. Sind die Sektionen der Klasse falsch, beheben Sie das unter **Einrichtung**.

### TS-CARD-004

**Das ist keine Wertung.** Eine Sektion hat einen Wert, den die Wertung der Veranstaltung nicht zulässt.

**Was tun:** Die Meldung listet die erlaubten Wertungen auf. Korrigieren Sie diese Sektion.

### TS-CARD-005

**Die Klasse des Fahrers fährt an diesem Tag nicht.** Der angegebene Tag ist keiner, an dem die Klasse des Fahrers fährt.

**Was tun:** Prüfen Sie den Tag auf der Karte und die Tage der Klasse unter **Einrichtung**.

### TS-CARD-006

**Diese Runde gibt es nicht.** Die angegebene Runde ist höher als die Zahl der Runden, die die Klasse des Fahrers an diesem Tag fährt.

**Was tun:** Prüfen Sie die Runde auf der Karte und die Runden der Klasse unter **Einrichtung**.

### TS-CARD-007

**Diese Sektion steht nicht auf dieser Karte.** Die angegebene Sektion ist höher als die Zahl der Sektionen, die die Klasse des Fahrers fährt.

**Was tun:** Prüfen Sie die Nummer der Sektion.

### TS-CARD-008

**Das ist keine Uhrzeit.** Eine Uhrzeit wurde nicht verstanden.

**Was tun:** Geben Sie die Zeit in Stunden und Minuten ein, zum Beispiel 09:30.

### TS-CARD-009

**Das ist kein Kartenprofil, das tScore nutzen kann.** Die gewählte Datei ist keine `.tscore-card`-Datei, oder sie ist beschädigt oder unvollständig, oder sie wurde nach dem Speichern geändert. Die Meldung sagt, was nicht stimmt. Nichts wurde importiert.

**Was tun:** Bitten Sie die Person, die sie geschickt hat, den Kartentyp erneut aus tScore zu teilen (**Kartentypen**, dann **Teilen …** in seinem Menü) und die neue Datei zu schicken. Öffnen Sie sie direkt aus der E-Mail oder vom USB-Stick, ohne sie zu ändern.

### TS-CARD-010

**Dieser Kartentyp ist in tScore eingebaut.** Die Datei ist für einen Kartentyp, der schon mit tScore kommt. Ein eingebauter Kartentyp wird nie durch eine Datei ersetzt; daher wurde nichts importiert.

**Was tun:** Nichts zu tun: Wählen Sie den eingebauten Kartentyp. Wirken seine Ablesungen falsch, melden Sie es den Verantwortlichen.

### TS-CARD-011

**Der Kartentyp ist nicht fertig.** Etwas, das der Kartentyp braucht, fehlt; daher wurde er nicht gespeichert. Die Meldung sagt, was fehlt.

**Was tun:** Gehen Sie zu dem Schritt zurück, den die Meldung nennt, ergänzen Sie ihn und speichern Sie erneut.

### TS-CARD-012

**Das Bild der leeren Karte ließ sich nicht behalten.** tScore konnte das Bild der leeren Karte nicht in eine Datei umwandeln, die mit dem Kartentyp aufbewahrt wird; daher wurde der Kartentyp nicht gespeichert.

**Was tun:** Wählen Sie erneut Speichern. Passiert es wieder, nehmen Sie das Bild der leeren Karte noch einmal auf, oder schließen Sie tScore, öffnen Sie es neu und beginnen Sie den Kartentyp von vorn.

### TS-CARD-013

**Diese Runde wurde gestrichen.** Die Veranstaltung wurde unter **Einrichtung** gekürzt; diese Runde zählt also für die Klasse des Fahrers nicht mehr. Die Karte wurde nicht gespeichert.

**Was tun:** Heben Sie die Papierkarte für den Fahrtleiter auf. Soll die Runde zählen, setzen Sie die Runden unter **Einrichtung** wieder herauf.

### TS-CARD-014

**Diese Karte wartet nicht unter Zu prüfen.** Nur eine Karte mit einer noch offenen Sektion kann verworfen und neu gescannt werden. Diese hat alle Wertungen und ist damit erledigt.

**Was tun:** Um eine erledigte Karte zu ändern, öffnen Sie sie unter **Manuelle Eingabe** und bearbeiten Sie sie.

### TS-CARD-015

**Diese Karte wurde seit dem Scannen geändert.** **Rückgängig** am Scanplatz nimmt eine Karte nur so zurück, wie der Scanplatz sie gespeichert hat. Diese Karte wurde seitdem geändert, unter **Manuelle Eingabe**, unter **Zu prüfen** oder durch eine Korrektur; daher wurde sie nicht rückgängig gemacht.

**Was tun:** Öffnen Sie die Karte unter **Manuelle Eingabe** und ändern Sie sie dort.

### TS-CARD-017

**Diese Karte wurde geändert, seit sie unter Zu prüfen gespeichert wurde.** **Rückgängig** unter **Zu prüfen** nimmt eine Karte nur so zurück, wie sie dort gelassen wurde. Diese Karte wurde seitdem geändert, unter **Manuelle Eingabe**, durch eine Korrektur oder durch erneutes Scannen; daher wurde sie nicht rückgängig gemacht.

**Was tun:** Öffnen Sie die Karte unter **Manuelle Eingabe** und ändern Sie sie dort.

### TS-CARD-019

**Geben Sie an, warum die Karte entfernt wird.** Das Entfernen einer Karte unter **Manuelle Eingabe** braucht einen Grund (falscher Fahrer, falsche Runde oder falscher Tag, doppelt eingegeben oder etwas anderes), damit das Protokoll zeigt, warum sie entfernt wurde. Bei „Etwas anderes“ sagen Sie, was.

**Was tun:** Wählen Sie einen Grund und dann erneut **Karte entfernen**.

### TS-CARD-020

**Diese Karte kann nicht zurückgeholt werden.** **Zurückholen** bringt eine entfernte Karte nur zurück, solange ihre Runde noch leer ist. Seitdem wurde für diese Runde eine Karte gescannt oder eingetippt, daher bleibt die entfernte draußen.

**Was tun:** Vergleichen Sie beide unter **Manuelle Eingabe** und bearbeiten Sie bei Bedarf die vorhandene Karte.

### TS-CARD-021

**Diese Karte wurde seit dem Eintippen geändert.** **Rückgängig** direkt nach dem Speichern unter **Manuelle Eingabe** nimmt eine Karte nur so zurück, wie sie eingetippt wurde. Diese Karte wurde seitdem geändert; daher wurde sie nicht rückgängig gemacht.

**Was tun:** Suchen Sie die Karte unter **Frühere Karten** auf **Manuelle Eingabe** und bearbeiten Sie sie oder wählen Sie **Diese Karte entfernen …**.

### TS-CARD-016

**Automatisches Speichern ließ sich nicht ändern.** Automatisches Speichern am Scanplatz ist an oder aus, mit einer Wartezeit von 0 bis 10 ganzen Sekunden. Die gewünschte Einstellung lag außerhalb davon; daher blieb sie, wie sie war.

**Was tun:** Wählen Sie am Scanplatz unter **Automatisches Speichern** eine Wartezeit von 0 bis 10 Sekunden.

### TS-CARD-018

**tScore liest nur gelochte Karten.** Der Kartentyp wird mit einem Stift markiert (ein mit dem Stift gestochenes Loch oder eine Tintenmarkierung). Der Scanplatz kann Stiftmarkierungen nicht zuverlässig lesen; daher fügt tScore solche Kartentypen nicht mehr hinzu. Nichts wurde importiert.

**Was tun:** Geben Sie diese Karten unter **Manuelle Eingabe** ein. Wenn die Punktrichter des Clubs ihre Karten stattdessen lochen können, richten Sie den Kartentyp neu von einer leeren Karte aus ein.

## Ergebnisse und Strafpunkte <a id="results-and-penalties"></a>

### TS-RES-001

**Die Ergebnisse sind endgültig.** Die Ergebnisse wurden als endgültig markiert; daher kann nichts gespeichert werden, was sie ändert.

**Was tun:** Um etwas zu korrigieren, öffnen Sie die Ergebnisse unter **Ergebnisse** mit einem Grund wieder, machen Sie die Änderung und markieren Sie sie dann erneut als endgültig (siehe [Ergebnisse](results.md#reopen-to-correct-something)).

### TS-RES-002

**Die Ergebnisse sind nicht endgültig.** Dafür braucht es endgültige Ergebnisse, und sie sind noch vorläufig.

**Was tun:** Markieren Sie die Ergebnisse zuerst unter **Ergebnisse** als endgültig.

### TS-RES-003

**Noch keine Ergebnisse.** Es gibt keine Ergebnisse, die als endgültig markiert werden können, weil keine Karten da sind.

**Was tun:** Geben Sie zuerst die Karten ein.

### TS-RES-004

**Sagen Sie, warum.** Endgültige Ergebnisse wieder zu öffnen braucht einen Grund, damit das Protokoll zeigt, warum sie sich geändert haben.

**Was tun:** Geben Sie den Grund ein und wählen Sie dann erneut **Ergebnisse wieder öffnen**.

### TS-RES-005

**Die Ergebnisse haben sich geändert.** Etwas hat die Ergebnisse geändert, während dies lief, zum Beispiel auf einer anderen Seite.

**Was tun:** Sehen Sie sich die Ergebnisse erneut an und versuchen Sie es dann noch einmal.

### TS-RES-006

**Diesen Stand gibt es nicht.** Diese Fassung der endgültigen Ergebnisse gibt es nicht.

**Was tun:** Wählen Sie einen Stand aus der Liste unter **Ergebnisse**.

### TS-RES-007

**Diese Strafe gilt nicht.** Die Strafe wurde schon entfernt.

**Was tun:** Nichts zu tun. Die Liste der Strafen zeigt die geltenden.

### TS-RES-008

**Sagen Sie, wofür die Strafe ist.** Eine Strafe mit dem Grund „Sonstiges“ braucht eine Notiz, damit die Ergebnisse sagen können, wofür sie war.

**Was tun:** Geben Sie eine kurze Notiz ein und fügen Sie die Strafe dann erneut hinzu.

### TS-RES-009

**Diese Notiz ist zu lang.** Eine Notiz in den Ergebnissen darf bis zu 500 Zeichen lang sein.

**Was tun:** Kürzen Sie die Notiz und speichern Sie sie dann erneut.

### TS-RES-010

**Keine Fahrerblätter zu drucken.** Mit der getroffenen Auswahl gibt es keinen Fahrer, für den ein Wertungsblatt gedruckt werden kann: In der Klasse hat noch kein Fahrer eine Karte abgegeben, oder der Fahrer ist in keiner gewerteten Klasse.

**Was tun:** Prüfen Sie die Klasse oder die Startnummer und ob die Karten da sind (siehe [Ergebnisse](results.md#rider-score-sheets)).

### TS-RES-011

**Ein Stechen ist nötig.** Fahrer auf einem Podiumsplatz (1. bis 3.) sind nach allen Gleichstandsregeln noch gleich: gleiche Summe und gleich viele 0er, 1er, 2er, 3er und 5er. Die Ergebnisse warten, bis der Platz entschieden ist.

**Was tun:** Tragen Sie das Stechen aus und wählen Sie dann **Stechen erfassen** im roten Kasten unter **Ergebnisse**. Wenn der Club kein Stechen will, wählen Sie **Platz geteilt lassen** und geben Sie den Grund an (siehe [Ergebnisse](results.md#ride-offs)).

### TS-RES-012

**Geben Sie an, wie das Stechen entschieden wurde.** Ein Stechen oder ein geteilt gelassener Platz braucht einen Grund, damit das Protokoll zeigt, wie der Platz entschieden wurde.

**Was tun:** Geben Sie an, wie das Stechen entschieden wurde (oder warum der Platz geteilt wird), und speichern Sie erneut.

### TS-RES-013

**Diese Fahrer sind nicht mehr gleich.** Das Stechen betraf Fahrer, die auf keinem Podiumsplatz mehr gleich sind, zum Beispiel weil eine Wertung korrigiert wurde, während das Fenster offen war.

**Was tun:** Sehen Sie sich die Ergebnisse noch einmal an. Der rote Kasten unter **Ergebnisse** listet die noch nötigen Stechen.

### TS-RES-014

**Ergebnisse konnten nicht in diesem Ordner gespeichert werden.** tScore konnte den Ergebnisordner nicht anlegen oder keine Datei darin schreiben: Der Ordner ist vielleicht schreibgeschützt, auf einem abgezogenen USB-Stick, oder eine Datei darin ist in einem anderen Programm geöffnet (etwa einem PDF-Betrachter).

**Was tun:** Schließen Sie geöffnete Ergebnisdateien und speichern Sie erneut. Klappt es weiterhin nicht, wählen Sie **Ändern …** und speichern Sie in einem anderen Ordner, etwa Dokumente.

### TS-RES-015

**Der Datenträger wurde beim Speichern der Ergebnisse voll.** Dem Laptop oder USB-Stick ging mittendrin der Platz aus. Die bis dahin geschriebenen Dateien bleiben erhalten; der Rest wird nicht gespeichert.

**Was tun:** Schaffen Sie Platz (Papierkorb leeren oder alte Kartenfotos unter **Veranstaltungen verwalten** entfernen), oder wählen Sie **Ändern …** und speichern Sie auf einem Laufwerk mit mehr Platz, dann speichern Sie erneut.

### TS-RES-016

**Die Klassenbilder konnten nicht gezeichnet werden.** Die Grafik des Laptops konnte die Klassenbilder (PNG) zum Teilen in Chats nicht zeichnen. Die vor den Bildern gespeicherten Dateien bleiben erhalten; die danach wurden nicht gespeichert.

**Was tun:** Wählen Sie **Auswählen, was gespeichert wird**, entfernen Sie das Häkchen bei **Bilder** und speichern Sie erneut: Alles andere wird gespeichert. Ein aktueller Grafiktreiber kann die Bilder ebenfalls wieder möglich machen. Melden Sie es den Verantwortlichen mit der Protokolldatei, damit es behoben werden kann.

### TS-RES-017

**Diese Nachricht ist zu lang für den großen Bildschirm.** Eine Nachricht auf dem großen Bildschirm darf bis zu 90 Zeichen lang sein, damit man sie quer durch den Raum lesen kann.

**Was tun:** Kürzen Sie die Nachricht und wählen Sie dann erneut **Nachricht zeigen**.

### TS-RES-018

**tScore speichert noch Ergebnisse.** Ergebnisse werden Ordner für Ordner gespeichert, und das letzte **Ergebnisse speichern …** läuft noch.

**Was tun:** Warten Sie, bis es fertig ist, oder wählen Sie **Stopp**, und speichern Sie dann erneut. Was schon geschrieben ist, bleibt erhalten.

## Kartenetiketten <a id="card-labels"></a>

### TS-LBL-001

**Keine Etiketten zu drucken.** Mit den gewählten Einstellungen gibt es keine Fahrer, für die Etiketten gedruckt werden.

**Was tun:** Prüfen Sie, ob die Fahrer genannt sind und die gewählten Klassen oder Nummern sie einschließen.

## Meisterschaftspunkte <a id="series-points"></a>

### TS-SER-001

**Die Meisterschaft braucht einen Namen.** Eine Meisterschaft wird unter ihrem Namen gespeichert; sie braucht also einen.

**Was tun:** Geben Sie einen Namen ein, zum Beispiel „Wintermeisterschaft 2027“, und speichern Sie erneut.

### TS-SER-002

**Diese Meisterschaft ist nicht mehr auf diesem Laptop.** Die Meisterschaftsdatei wurde gelöscht oder verschoben, während die Seite offen war.

**Was tun:** Gehen Sie zurück zu **Meisterschaftspunkte** und wählen Sie sie erneut, oder legen Sie sie neu an.

### TS-SER-003

**Diese zwei Klassen können nicht als eine zählen.** In einem Lauf wurden beide Klassen nebeneinander gefahren, also hat jede ihre eigenen Plätze und ihren eigenen Sieger. Als eine Klasse gezählt, hätte dieser Lauf zwei Sieger.

**Was tun:** Lassen Sie die beiden Klassen in der Meisterschaft getrennt. War der Klassenname eines Laufs einfach falsch, kann der Club ihn in diesem Lauf korrigieren und den Lauf erneut schicken.
