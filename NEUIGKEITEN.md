# Neuigkeiten

Was sich für die Turnierleitung geändert hat. Website und App zeigen diesen Text, wie er hier steht. Pro Version drei
bis fünf kurze Sätze; was vor oder nach dem Update zu tun ist, bekommt eine eigene Überschrift. Hinweise für
Serverbetreiber gehören in `docs/next-release.md`. Warum es zwei Dateien gibt, steht in
[ADR 0012](docs/decisions/0012-german-news.md).

Der Text für die nächste Version sammelt sich unter „Nächste Version“ und ist bis dahin nirgends zu sehen.
`scripts/release.sh` macht daraus die Version mit Datum und bricht ab, wenn er fehlt.

## Nächste Version

### Vor dem Update

- Turnier-TT ist umgezogen: Die Website ist jetzt `turnier-tt.de`, die Live-Ergebnisse erscheinen auf `live.turnier-tt.de`. Nach dem Update überträgt die App von selbst dorthin. Hängt schon ein Aushang mit QR-Code, drucke ihn neu.

### Neu

- Beim Start geht gleich das richtige Fenster auf, ohne das kleine Ladefenster davor.
- Die Live-Ergebnisse sehen jetzt aus wie die App: mit Linien im KO-Baum und einer Markierung, wer in der Gruppe weiterkommt. Auf größeren Bildschirmen siehst du auch die Tische aus der Turnierhalle.

### Behoben

- Ziehst du in der Turnierhalle ein Spiel auf einen Tisch, hängt es jetzt genau unter der Maus.
- Der gedruckte Zeitplan zeigt jetzt alle Tische mit Spielen und die vollen Namen, im Doppel beide Nachnamen. Vorher fehlten Tische, die nicht auf die Seite passten.
- Ruft ein anderer Rechner ein Spiel auf, während du es ziehst, bleibt es dort. Vorher wechselte es an deinen Tisch.
- Die Quittung für einen einzelnen Spieler öffnet sich wieder, und die Sammelquittung zeigt auch, wer danach noch bezahlt hat.
- Bei Gleichstand in der Gruppe zeigen die Live-Ergebnisse jetzt dieselbe Reihenfolge wie die App.
- Im Doppel zeigen die Live-Ergebnisse jetzt überall beide Namen.
- Bei Mannschaften zählen die Live-Ergebnisse jetzt Punkte, Spiele und Sätze wie die App, auch bei einem Unentschieden.
- Melden die Spieler selbst, sperrt eine vertippte PIN nicht mehr nach einer Weile alle Handys im WLAN der Halle. Lehnt der Gegner ein Ergebnis ab, erfährt das jetzt auch, wer es gemeldet hat.
- Ein seltener Gleichstand in einer laufenden Gruppe kann die App nicht mehr zum Absturz bringen.
- Öffnest du Turnier-TT ein zweites Mal, kommt das offene Fenster nach vorne. Vorher liefen dann zwei Programme mit denselben Daten.

## v0.2.0 - 2026-12-28

### Vor dem Update

- Arbeiten bei dir mehrere Rechner zusammen, aktualisiere alle. Mit verschiedenen Versionen funktioniert manches nicht.
- Druckst du unter Windows auf A6-Papier, stelle A6 in den Windows-Einstellungen des Druckers ein.

### Neu

- Spieler bekommen auf Wunsch eine Nachricht aufs Handy, wenn sie an einen Tisch gerufen werden, auch bei gesperrtem Bildschirm.
- In der Turnierhalle ordnest du die Tische wie in der echten Halle an, siehst sie alle auf einen Blick und legst Spiele auf einen anderen Tisch. Die Warteschlange lässt sich durchsuchen und sagt, warum ein Spiel noch warten muss.
- Den KO-Baum kannst du von Hand ändern, Gruppen gibt es auch als Kreuztabelle, und jeder Spieler hat eine eigene Seite.
- Ansagen beginnen auf Wunsch mit einem Gong, sprechen Namen richtig aus und kommen auch für Spiele, die an einem anderen Rechner aufgerufen werden. Eine natürlichere Stimme kannst du herunterladen.
- Bricht während des Turniers das Netzwerk weg, speichert Turnier-TT auf dem Hauptrechner weiter. Andere Rechner finden den Hauptrechner von selbst und verbinden sich nach einer Trennung mit einem Klick wieder.
- Einstellungen speichern sich jetzt von selbst. Turnier-TT sagt dir, wenn es eine neue Version gibt, und installiert sie auf Klick.

## v0.1.1 - 2026-12-23

### Nach dem Update

- Speichere eine neue Sicherung. Mit einer älteren kann es auf einem anderen Rechner passieren, dass Turnier-TT Live das Turnier nicht mehr annimmt.

### Neu

- Du kannst mehrere Hallenanzeigen einrichten, jede mit eigenem Bildschirm, eigenem Inhalt und QR-Code zu den Live-Ergebnissen.
- Live-Ergebnisse schaltest du mit einem Schalter ein, ganz ohne Schlüssel. Sie sind fast sofort auf den Handys.
- Es gibt einen dunklen Modus. Ausdrucke und Hallenanzeige bleiben hell.
- Startnummern lassen sich wieder entfernen.
- Die Teilnehmer von Einzel- und Doppelklassen lassen sich wieder öffnen.

## v0.1.0 - 2026-12-22

### Neu

- Turnier-TT ist von Grund auf neu: Gruppen, KO, Doppel-KO, Cup-System, Trostrunde und Endrunde, für Einzel, Doppel, Mixed und Mannschaften.
- Teilnehmer liest du aus click-TT ein, und die Ergebnisse speicherst du am Ende als Datei für click-TT.
- Der Zeitplan sagt voraus, wann jedes Spiel beginnt und wann eine Klasse fertig ist. Mehrere Rechner können am selben Turnier arbeiten.
- Schiedsrichterzettel, Urkunden, Siegerliste und Quittungen druckst du direkt aus Turnier-TT.
- Spieler sehen ihre Spiele auf dem Handy und melden Ergebnisse mit einer PIN selbst.
