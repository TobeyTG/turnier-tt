---
title: Die Turnierhalle
searchTitle: "Spiele aufrufen und Zeitplan erstellen"
summary: Spiele aufrufen, Ergebnisse eintragen, Zeitplan, Zettel
lead: Hier verbringst du den Turniertag. Links warten die Spiele, rechts stehen die Tische.
---

## Spiele aufrufen

Die **Warteschlange** zeigt alle Spiele, die jetzt gespielt werden können, aus allen Klassen. Über das Auswahlfeld darüber siehst du nur eine Klasse, das Suchfeld findet Spiele nach Spieler oder Verein. Steht bei einem Spiel `Spieler beschäftigt`, sitzt einer der Spieler gerade an einem anderen Tisch. Bei wartenden Spielen siehst du außerdem, wie lange die Spieler schon Pause haben, zum Beispiel „seit 4 min Pause“. So kommt niemand direkt nach einem Fünfsatzspiel wieder an den Tisch.

- **Einzeln:** Ziehe ein Spiel aus der Warteschlange auf einen freien Tisch.
- **Per Rechtsklick:** `An Tisch … aufrufen` ruft das Spiel an den nächsten freien Tisch. Im selben Menü trägst du ein Ergebnis direkt ein oder druckst den Schiedsrichterzettel.
- **Alle auf einmal:** `Freie Tische füllen` verteilt jedes Spiel, dessen Spieler frei sind, auf die freien Tische. Gesperrte Tische bleiben leer. Das Suchfeld spielt dabei keine Rolle.

Auf dem Tisch stehen dann die Namen beider Spieler, oben rechts läuft die Spielzeit mit. Kommt ein Nachname im Turnier mehrfach vor, steht im Doppel und auf schmalen Tischen der Anfang des Vornamens dabei, zum Beispiel „Müller T.“, oder „Müller To.“ und „Müller Ti.“. Den ganzen Namen zeigt der Tisch, wenn du mit der Maus darauf bleibst, bei gleichen Nachnamen mit Verein. Ist in den Einstellungen `Zettel beim Aufruf an den Tisch drucken` an, kommt der Schiedsrichterzettel automatisch. Ist er schon gedruckt, kommt kein zweiter, außer auf dem ersten steht ein anderer Tisch.

Hängt der Rechner an der Hallenlautsprecher-Anlage, schalte oben `Ansagen` ein: Dann liest der Rechner jeden neuen Aufruf vor, mit einem Gong davor, zum Beispiel „Tisch 4, Timo Boll, gegen Dang Qiu, Herren A“. Im Netzbetrieb gehören dazu auch die Aufrufe von anderen Rechnern, und du musst die Turnierhalle nicht geöffnet haben. Schalte `Ansagen` nur an einem Rechner in der Halle ein, sonst sprechen alle. Zieht ein Spiel an einen anderen Tisch um, sagt der Rechner den neuen Tisch an. Spiele, die beim Einschalten oder nach einer unterbrochenen Verbindung schon laufen, ruft er nicht nachträglich aus. Schaltest du `Ansagen` aus, verstummt der Rechner sofort. Nimmst du ein Spiel zurück, bevor es an der Reihe ist, wird es nicht mehr ausgerufen. Fehlt der Knopf, hat der Rechner keine Sprachausgabe: Lade dann in den Einstellungen die bessere Stimme herunter. Kommt jemand nicht, ruft `Noch einmal ausrufen` im Menü des Tisches ihn erneut auf, zu hören nur an dem Rechner, an dem du es anklickst. Stimme, Tempo und Gong wählst du in den Einstellungen unter **Ansagen** (siehe Kapitel 2). Das alles gilt für diesen Rechner. Liest die Stimme einen Namen falsch, trage beim Spieler die **Aussprache** ein (siehe Kapitel 4).

## Ergebnis eintragen

Klicke auf den Tisch. Es öffnet sich **Ergebnis eingeben**. Ins Feld **Sätze** schreibst du für jeden Satz nur die Punkte des Verlierers, getrennt mit Leerzeichen oder Komma. Positiv heißt, Spieler 1 hat den Satz gewonnen, negativ heißt, Spieler 2 hat ihn gewonnen. <kbd>Enter</kbd> speichert.

Der Tisch ist danach sofort wieder frei, die Tabelle ist aktualisiert.

<figure>
  <img src="/handbuch/result.png" alt="Dialog Ergebnis eingeben" class="narrow" />
  <figcaption>Die Kästchen oben zeigen beim Tippen, wie Turnier-TT die Eingabe versteht.</figcaption>
</figure>

| Eingabe                                 | Bedeutet                        | Ergebnis          |
| --------------------------------------- | ------------------------------- | ----------------- |
| <code class="raw">5 7 9</code>          | 11:5, 11:7, 11:9                | 3:0 für Spieler 1 |
| <code class="raw">4 -5 9 8</code>       | 11:4, 5:11, 11:9, 11:8          | 3:1 für Spieler 1 |
| <code class="raw">-9 -9 -9</code>       | 9:11, 9:11, 9:11                | 0:3 für Spieler 2 |
| <code class="raw">10 -13 6 -2 12</code> | 12:10, 13:15, 11:6, 2:11, 14:12 | 3:2 für Spieler 1 |
| <code class="raw">11:9 11:7 11:4</code> | Lange Schreibweise geht auch    | 3:0 für Spieler 1 |

Ab 10 Punkten des Verlierers gab es Verlängerung: <code class="raw">10</code> heißt 12:10, <code class="raw">13</code> heißt 15:13.

### Kampflos

Tritt ein Spieler nicht an, klicke im Ergebnisdialog auf `Kampflos (w.o.)` und wähle, wer gewinnt. Das Spiel zählt mit vollen Sätzen für den Gegner und steht in den Ergebnissen als „kampflos“.

## Rechtsklick auf einen Tisch

| Aktion                         | Wofür                                                                                                                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Spiel zurücknehmen`           | Das Spiel geht zurück in die Warteschlange, der Tisch wird frei. Für falsch aufgerufene Spiele.                                                                                                            |
| `An anderen Tisch legen…`      | Das laufende Spiel zieht an einen freien Tisch um, etwa wenn die Platte kaputtgeht. Die Spielzeit läuft weiter.                                                                                            |
| `Schiedsrichterzettel drucken` | Druckt den Zettel des laufenden Spiels noch einmal, etwa wenn er verloren gegangen ist.                                                                                                                    |
| `Tisch sperren`                | Der Tisch bekommt keine Spiele mehr, etwa wenn er wackelt oder für ein Training gebraucht wird. Ein laufendes Spiel geht dort noch zu Ende. `Tisch freigeben` hebt das auf. Gilt für alle Rechner im Netz. |

`Leere Zettel` öffnet unbeschriebene Schiedsrichterzettel zum Ausdrucken, als Vorrat für die Tische.

## Tische anordnen

Von selbst stehen die Tische der Nummer nach nebeneinander. Mit `Anordnen` stellst du sie so hin, wie sie in der Halle stehen: Ziehe jeden Tisch in sein Feld. Steht dort schon ein Tisch, tauschen beide den Platz. Freie Spalten und Zeilen werden zum Gang, damit trennst du auch zwei Hallen. Jede Änderung ist sofort gespeichert und gilt für alle Rechner im Netz. `Nach Nummern ordnen` stellt die Reihenfolge wieder her.

Mit den beiden Lupen über den Tischen machst du sie kleiner oder größer, `Einpassen` macht sie wieder so groß, dass alle Tische ins Fenster passen, in Breite und Höhe. Ist nur die Höhe knapp, stehen die Tische weiter auseinander. Das gilt auch, wenn du das Fenster oder die Zahl der Tische änderst. Kleiner, als man sie lesen kann, werden sie dabei nicht. Reicht der Platz dann nicht, scrollst du. Mehr Platz für die Tische gibt es, wenn du die Warteschlange mit dem Knopf oben rechts in ihr zuklappst. Übrig bleibt ein schmaler Streifen mit der Zahl der wartenden Spiele, ein Klick darauf klappt sie wieder auf. Ein Filterzeichen darunter heißt, dass nur eine Klasse gewählt ist. `Freie Tische füllen` geht auch so. Auf schmalen Tischen steht im Einzel nur noch der Nachname, auf sehr schmalen fällt auch die Spielzeit weg. Die Größe und die zugeklappte Warteschlange merkt sich jeder Rechner für sich.

## Zeitplan

Unter `Zeitplan` planst du wie in MKTT, welches Spiel wann an welchem Tisch läuft. Das Raster hat eine Zeile je Uhrzeit und eine Spalte je Tisch.

1. Wähle oben die **Klasse**, deren Spiele du einplanen willst, oder lass „Alle Klassen“ stehen. Links stehen ihre Spiele, die noch nicht eingeplant sind.
2. Lege mit `Uhrzeit hinzufügen` eine Zeile an. Vorgeschlagen wird die nächste Zeit nach der letzten Zeile. Auch leere Zeilen sind gespeichert und stehen auf allen Rechnern im Netz. `Zeile leeren` im Menü der Zeile nimmt sie wieder heraus.
3. Zieh ein Spiel in ein Feld, oder klicke ein leeres Feld an und wähle das Spiel aus. Ein eingeplantes Spiel ziehst du in ein anderes Feld oder zurück nach links. Steht im Feld schon ein eingeplantes Spiel, tauschen beide den Platz. Kommt das neue Spiel von links, geht das alte dorthin zurück. Laufende und gespielte Spiele bleiben, wo sie sind.
4. **Schnell füllen:** Rechtsklick auf ein Feld und `Zeile ab hier vervollständigen`. Die freien Tische rechts davon bekommen die nächsten Spiele der Liste. Spiele, deren Spieler schon in der Zeile stehen, überspringt Turnier-TT.

Mit `Vorschlag übernehmen` füllt Turnier-TT den Plan selbst. Es beachtet dabei:

- die Tische,
- den Beginn jeder Klasse,
- die Spieldauer,
- dass kein Spieler zwei Spiele zugleich hat,
- dass KO-Spiele erst nach den Spielen kommen, aus denen ihre Spieler kommen.

Was du schon eingeplant hast, bleibt dabei an seinem Platz. Steht ein Spieler in einer Zeile doppelt, ist das Feld rot.

In der Halle steht bei eingeplanten Spielen Uhrzeit und Tisch, zum Beispiel „10:20 · T3“, und sie stehen in der Warteschlange vorne. `Freie Tische füllen` hält sich an den Plan: Ein Spiel kommt an seinen geplanten Tisch, wenn der frei ist. Nicht eingeplante Spiele zeigen eine geschätzte Uhrzeit, zum Beispiel „≈ 14:20“.

Oben auf der Seite steht für jede Klasse, wann sie voraussichtlich fertig ist. Ist ihr KO noch nicht ausgelost, rechnet Turnier-TT es aus Gruppenzahl und Qualifikationsplätzen dazu. Mit `Drucken` hängst du den Plan im Querformat aus. Gedruckt werden nur Tische mit Spielen, bei mehr als sechs Tischen in mehreren Blöcken untereinander.

Die **Spieldauer** stellst du je Spielklasse unter `Minuten pro Spiel` ein. Bleibt das Feld leer, rechnet Turnier-TT mit 15, 20 oder 30 Minuten bei 2, 3 oder 4 Gewinnsätzen.
