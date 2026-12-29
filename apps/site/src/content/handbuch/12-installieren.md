---
title: Installation und Updates
searchTitle: "Turnier-TT installieren und aktualisieren"
summary: Windows, macOS, Linux, neue Versionen
lead: Einmal installieren, danach meldet sich Turnier-TT selbst, wenn es eine neue Version gibt.
---

## Installieren

Lade Turnier-TT von der [Download-Seite](/download/) und öffne die Datei. Turnier-TT ist nicht signiert, deshalb können Windows und macOS beim ersten Start warnen. Mach nur weiter, wenn du die Datei von dort hast.

- **Windows:** Erscheint „Der Computer wurde durch Windows geschützt“, klicke auf `Weitere Informationen` und dann auf `Trotzdem ausführen`.
- **macOS:** Ziehe Turnier-TT in den Ordner „Programme“ und öffne es dort. Blockiert macOS den Start, öffne `Systemeinstellungen` > `Datenschutz & Sicherheit`, klicke unten auf `Dennoch öffnen` und bestätige. Der Knopf ist etwa eine Stunde nach dem Versuch da.
- **Linux:** Öffne das `.deb`- oder `.rpm`-Paket mit der Softwareverwaltung. Das AppImage musst du vor dem Start in den Dateieigenschaften als ausführbar markieren.

Meldet macOS, die App sei beschädigt, und fehlt `Dennoch öffnen`, hilft dieser Befehl im Programm „Terminal“:

<pre>xattr -rc /Applications/TurnierTT.app &amp;&amp; codesign --force --deep --sign - /Applications/TurnierTT.app</pre>

Turnier-TT läuft auf einem Rechner nur einmal. Öffnest du es noch einmal, kommt das offene Fenster nach vorne. Hast du es geschlossen und nur eine Anzeige läuft noch, geht es wieder auf.

## Updates

Beim Start sucht Turnier-TT im Internet nach einer neuen Version. Gibt es eine, steht unten in der Seitenleiste zum Beispiel „Version 1.2.0 ist da“. Ein Klick zeigt, was neu ist. `Herunterladen` lädt das Update, dabei kannst du weiterarbeiten. Danach installierst du es mit `Installieren und neu starten`. Schließt du Turnier-TT vorher, musst du es neu herunterladen. Von selbst installiert Turnier-TT nichts.

Vor der Installation legt Turnier-TT eine Sicherung an, danach startet es neu. Kommt es nicht von selbst wieder, öffne es wie gewohnt. Deine Daten bleiben. Je nach System fragt der Rechner nach dem Passwort eines Administrators oder einer Bestätigung. Installiere Updates vor oder nach dem Turnier, nicht mittendrin: Bis der Hauptrechner wieder läuft, können die anderen Rechner nichts eintragen.

Arbeiten mehrere Rechner zusammen, aktualisiere alle. Mit verschiedenen Versionen funktioniert manches nicht.

Unter `Einstellungen` > `Dieser Rechner` suchst du mit `Jetzt suchen` selbst nach Updates und schaltest die Suche beim Start aus. Ohne Internet ändert sich nichts, Turnier-TT läuft wie gewohnt. Klappt ein Update nicht, lade die neue Version von der [Download-Seite](/download/) und installiere sie über die alte.
