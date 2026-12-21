---
title: Die Turnierhalle
summary: Spiele aufrufen, Ergebnisse eintragen, Zeitplan, Zettel
lead: Hier verbringst du den Turniertag. Links warten die Spiele, rechts stehen die Tische.
---

## Spiele aufrufen

Die **Warteschlange** zeigt alle Spiele, die jetzt gespielt werden können, aus allen Klassen. Über das Auswahlfeld darüber siehst du nur eine Klasse. Steht bei einem Spiel `Spieler beschäftigt`, sitzt einer der Spieler gerade an einem anderen Tisch. Bei wartenden Spielen siehst du außerdem, wie lange die Spieler schon Pause haben. So kommt niemand direkt nach einem Fünfsatzspiel wieder an den Tisch.

- **Einzeln:** Ziehe ein Spiel aus der Warteschlange auf einen freien Tisch.
- **Alle auf einmal:** `Freie Tische füllen` verteilt jedes Spiel, dessen Spieler frei sind, auf die freien Tische. Gesperrte Tische bleiben leer.

Auf dem Tisch stehen dann die Namen beider Spieler, oben rechts läuft die Spielzeit mit. Ist ein Drucker eingerichtet, kommt der Schiedsrichterzettel automatisch.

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

| Aktion                         | Wofür                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `Spiel zurücknehmen`           | Das Spiel geht zurück in die Warteschlange, der Tisch wird frei. Für falsch aufgerufene Spiele.                                 |
| `Schiedsrichterzettel drucken` | Druckt den Zettel des laufenden Spiels noch einmal.                                                                             |
| `Tisch sperren`                | Der Tisch bekommt keine Spiele mehr, etwa wenn er wackelt oder für ein Training gebraucht wird. `Tisch freigeben` hebt das auf. |

`Leere Zettel` öffnet unbeschriebene Schiedsrichterzettel zum Ausdrucken, als Vorrat für die Tische.

## Zeitplan

Unter `Zeitplan` rechnet Turnier-TT aus, wann welches Spiel an welchem Tisch dran ist und wann jede Klasse voraussichtlich fertig wird. Dafür spielt es die offenen Spiele in der Reihenfolge der Warteschlange auf dem Papier durch und beachtet:

- die Zahl der Tische aus den Einstellungen,
- den Beginn jeder Klasse,
- die Spieldauer der Klasse, siehe unten,
- dass kein Spieler zwei Spiele zugleich hat,
- dass ein KO-Spiel erst nach den Spielen kommt, aus denen seine Spieler kommen,
- die Spiele, die gerade laufen.

Ist das KO einer Klasse noch nicht ausgelost, rechnet Turnier-TT es aus Gruppenzahl und Qualifikationsplätzen dazu und schreibt „mit geschätztem KO“ dahinter. Nach jedem Ergebnis rechnet der Plan neu. In der Warteschlange der Halle steht bei jedem Spiel die geplante Uhrzeit, zum Beispiel „≈ 14:20“. Mit `Drucken` hängst du den Plan aus.

Die **Spieldauer** stellst du je Spielklasse unter `Minuten pro Spiel` ein. Bleibt das Feld leer, rechnet Turnier-TT mit 15, 20 oder 30 Minuten bei 2, 3 oder 4 Gewinnsätzen. Laufen die Spiele bei euch schneller oder langsamer, passe den Wert an, dann stimmt der Plan.
