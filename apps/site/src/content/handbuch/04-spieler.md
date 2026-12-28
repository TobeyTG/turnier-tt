---
title: Spieler
searchTitle: "Spieler aus click-TT und CSV importieren"
summary: Anlegen, click-TT- und CSV-Import, Startnummern
lead: Spieler gibt es einmal pro Turnier. Für welche Klassen sie spielen, legst du beim Anlegen fest.
---

<figure>
  <img src="/handbuch/players.png" alt="Spielerliste" />
  <figcaption>Die Spielerliste. Ein Klick auf eine Spaltenüberschrift sortiert.</figcaption>
</figure>

## Einen Spieler anlegen

1. Öffne `Spieler` und klicke auf `Neuer Spieler`.
2. Trage **Vorname**, **Nachname**, **Jahrgang**, **TTR** und **Geschlecht** ein.
3. Beim **Verein** schlägt Turnier-TT schon bekannte Vereine vor. Tippe ein paar Buchstaben und wähle einen aus. Ist der Verein neu, wähle „neu anlegen“. So entstehen keine doppelten Schreibweisen wie „TTC Nord“ und „TTC-Nord“.
4. Hake die Spielklassen an, in denen der Spieler mitspielt, und klicke auf `Spieler anlegen`.

Passt ein Spieler nicht in eine Klasse, etwa weil sein TTR zu hoch ist oder sein Jahrgang nicht passt, lehnt Turnier-TT die Meldung ab und sagt warum. Ein Klick auf eine Zeile öffnet den Spieler zum Bearbeiten oder Löschen. Löschen geht auch per Rechtsklick auf die Zeile.

Liest die Ansage in der Halle einen Namen falsch, klappe beim Spieler `Aussprache anpassen` auf und schreib den ganzen Namen so, wie er klingen soll, zum Beispiel „Dang Tschiu“ für Dang Qiu. Das Feld wirkt nur auf die Ansagen: Listen, Zettel und Turnier-TT Live zeigen weiter den richtigen Namen.

## Wann spiele ich als Nächstes?

Suche den Spieler mit <kbd>Strg</kbd> + <kbd>K</kbd>, oder wähle in der Liste per Rechtsklick `Spiele und Ergebnisse`. Seine Seite zeigt das laufende oder nächste Spiel mit Tisch oder Uhrzeit, alle offenen Spiele, die Ergebnisse und seine Plätze in den Gruppen. Spiele im Doppel und mit der Mannschaft stehen mit dabei.

## Meldungen aus click-TT übernehmen

Wurde das Turnier in click-TT ausgeschrieben, lade dort die Teilnehmerdatei herunter (`Turnierteilnehmer.xml`, im Turnierbereich des Verbands) und lies sie unter `Importieren` mit `click-TT-Teilnehmerdatei` ein. Turnier-TT übernimmt:

- jede Konkurrenz als Spielklasse, zum Beispiel „Herren Einzel bis 1400“, mit Datum, Beginn, TTR-Grenzen, Startgeld und Gewinnsätzen,
- jeden gemeldeten Spieler mit Verein, TTR, Jahrgang und Geschlecht, Doppel als Paar,
- Name, Ort und Tischzahl des Turniers, wenn du sie noch nicht eingetragen hast.

Wer auf der Warteliste steht, wird nicht gemeldet. Turnier-TT nennt diese Spieler nach dem Import. Wird ein Platz frei, rück den Spieler in click-TT nach und importiere die Datei noch einmal: Dann ist er gemeldet und seine Spiele kommen mit in den click-TT-Export. Nimmst du ihn nur von Hand dazu, fehlen seine Spiele im Export.

Kamen Nachmeldungen dazu, lies die neue Datei einfach noch einmal ein. Vorhandene Spielklassen, Spieler und Meldungen bleiben, nur Neues kommt dazu. Spieler erkennt Turnier-TT an Vorname, Nachname und Jahrgang; ihr TTR und Verein werden dabei aktualisiert.

Hat sich jemand in click-TT abgemeldet, zeigt Turnier-TT nach dem Import die Liste **In click-TT abgemeldet**. Hake ab, wen du behalten willst, und trage den Rest mit einem Klick aus. In einer Spielklasse, die schon ausgelost ist, wird der Spieler dabei zurückgezogen: Seine offenen Spiele gehen kampflos an die Gegner. Spieler, die du selbst angelegt hast, tauchen in der Liste nie auf.

## Viele Spieler auf einmal: CSV-Import

Mit `Importieren` und `CSV-Datei` liest du eine Meldeliste ein, zum Beispiel aus einer Tabellenkalkulation. Die Datei hat eine Zeile pro Spieler, ohne Überschrift, Spalten getrennt mit Semikolon, in dieser Reihenfolge:

| Nachname | Vorname | Verein   | Spielklasse | Jahrgang | TTR  | Geschlecht |
| -------- | ------- | -------- | ----------- | -------- | ---- | ---------- |
| Boll     | Timo    | TTC Nord | Herren A    | 1981     | 2400 | M          |
| Han      | Ying    | TTF Süd  | Damen       | 1983     | 2250 | W          |

Die Zeile sieht in der Datei also so aus: <code class="raw">Boll;Timo;TTC Nord;Herren A;1981;2400;M</code>. Die Spielklasse muss genau so heißen wie in Turnier-TT. Beim Geschlecht steht <code class="raw">M</code> für männlich, alles andere zählt als weiblich.

## Spielerliste aus nuLiga oder click-TT

Für Nachmeldungen am Turniertag lädst du eine Spielerliste, zum Beispiel die Q-TTR-Rangliste oder die Spielberechtigungen deines Bezirks als CSV-Download aus nuLiga oder click-TT. Mit `Importieren` und `Spielerliste (nuLiga, click-TT)` liest Turnier-TT sie ein. Die Spalten findet es an der Überschrift, egal in welcher Reihenfolge und ob mit Semikolon, Komma oder Tab getrennt: `Nachname` (oder `Name`, auch als „Nachname, Vorname“), `Vorname`, `Verein`, `Geburtsjahr` oder `Geburtsdatum`, `Q-TTR` oder `TTR`, `Geschlecht`. Fehlende Spalten bleiben leer.

Danach steht beim neuen Spieler oben das Feld **Aus der Spielerliste**. Tippe einen Teil des Namens oder Vereins, wähle den Treffer, und das Formular ist ausgefüllt. Die Liste bleibt auch bei `Nächstes Turnier vorbereiten`, `Alle Daten löschen` und beim Wiederherstellen erhalten. Eine neue Liste ersetzt die alte.

## Startnummern und Filter

`Startnummern vergeben` im Menü `…` oben rechts nummeriert alle Spieler ohne Nummer alphabetisch durch. `Startnummern entfernen` im selben Menü löscht alle Nummern wieder. Über das Auswahlfeld neben der Suche siehst du nur die Spieler einer Klasse, mit „Alle Einzel“, „Alle Doppel“ oder „Alle Mixed“ alle einer Art, oder mit „Ohne Spielklasse“ alle, die noch nirgends gemeldet sind. Das ist vor der Auslosung ein guter letzter Blick.
