---
title: Turnier einrichten
searchTitle: "Tischtennisturnier einrichten"
summary: Name, Tische, Drucker, Ansagen, Netzwerk
lead: "Einmal vor dem Turnier: Name, Ort und wie viele Tische in der Halle stehen."
---

## Erste Schritte

Bei einem neuen Turnier zeigt die `Übersicht` die **Ersten Schritte**: Turnier benennen, Spielklassen anlegen, Spieler melden, erste Spielklasse auslosen. Erledigtes hakt Turnier-TT von selbst ab, ein Klick führt zum nächsten Schritt. Sobald die erste Klasse ausgelost ist, verschwindet die Liste.

Öffne `Einstellungen` unten in der Seitenleiste. Oben stehen sechs Reiter: `Turnier`, `Live`, `Drucken`, `Ansagen`, `Dieser Rechner` und `Daten`.

Einen Speichern-Knopf gibt es nicht. Schalter und Listen gelten sofort, ein Textfeld speichert, sobald du es verlässt oder `Enter` drückst. Dann steht kurz „Gespeichert“ daneben. Geht das nicht, zum Beispiel bei 0 Tischen, steht der Grund rot darunter, und Turnier-TT fragt nach, bevor du die Seite verlässt oder das Programm schließt. Suchst du eine Einstellung, tippe in der Suche (`Strg+K`) zum Beispiel „Drucker“ oder „Sicherung“.

<figure>
  <img src="/handbuch/settings.png" alt="Einstellungen" class="narrow" />
  <figcaption>Turniereinstellungen.</figcaption>
</figure>

## Turnier

**Name** und **Ort** erscheinen auf Ausdrucken, Urkunden und den Live-Ergebnissen. **Tische** legt fest, wie viele Tische die Turnierhalle zeigt. Stelle hier die echte Zahl ein, Turnier-TT ruft nie mehr Spiele gleichzeitig auf. Läuft an einem der letzten Tische noch ein Spiel, lege es zuerst an einen anderen Tisch, vorher lässt sich die Zahl nicht verringern.

## Drucken

Diese Einstellungen stehen im Reiter `Drucken`.

Turnier-TT druckt Schiedsrichterzettel direkt auf einen Drucker, ohne Druckdialog, unter Windows, macOS und Linux. Wähle den **Drucker** aus und prüfe ihn mit `Testseite drucken`. Der Standarddrucker des Systems steht oben und ist mit „(Standard)“ markiert.

Gedruckt wird in Originalgröße auf das Papier, das beim Drucker eingestellt ist. Auf A4 steht der A6-Zettel unter Windows oben links. Unter macOS und Linux bestimmt das Drucksystem die Stelle, unter Linux ist es meist die Mitte. Liegt A6-Papier im Drucker, stelle es in den Druckeinstellungen des Systems als Papierformat ein.

Hast du gerade einen Drucker eingeschaltet oder eingesteckt, hole ihn mit dem Pfeil neben der Liste dazu. Ist der gewählte Drucker offline oder nicht mehr installiert, steht das rot darunter. Unter Linux braucht der direkte Druck das Drucksystem CUPS, das fast jede Distribution mitbringt. Fehlt es, steht das in den Einstellungen, und Zettel öffnen sich im Druckdialog.

Ist `Zettel beim Aufruf an den Tisch drucken` eingeschaltet, kommt der Zettel automatisch, sobald du ein Spiel an einen Tisch ziehst. Hast du ihn schon vorher über `Schiedsrichterzettel` gedruckt, kommt kein zweiter. Ohne Drucksystem druckst du Zettel über die Druckansicht. Darunter stehen das **Zettelformat** und eine **Druckvorschau** mit allen Ausdrucken (siehe Kapitel 9).

## Turnier-TT Live

Überträgt Ergebnisse auf eine Webseite, die Spieler und Zuschauer am Handy verfolgen können. Im Reiter `Live` startest du das mit `Live-Übertragung starten`. Details in Kapitel 9.

## Netzbetrieb: mehrere Rechner

Mehrere Rechner im selben Netz können an einem Turnier arbeiten, z. B. die Turnierleitung und ein zweiter Platz für die Ergebniseingabe. Die Daten liegen auf einem Rechner, dem **Hauptrechner**. Die anderen zeigen und ändern dessen Turnier.

1. Am Hauptrechner in den Einstellungen im Reiter `Dieser Rechner` unter **Netzbetrieb** auf `Für andere Rechner öffnen` klicken. Dann stehen dort **Adresse**, **Code** und **Prüfzeichen**.
2. Windows fragt beim ersten Mal, ob Turnier-TT im Netzwerk erreichbar sein darf. Erlaube es nur für **private Netzwerke**.
3. Am anderen Rechner erscheint der Hauptrechner nach ein paar Sekunden an derselben Stelle, mit dem Namen des Turniers. Klicke auf `Verbinden`.
4. Vergleiche das Prüfzeichen mit dem am Hauptrechner. Stimmt es überein, gib den Code ein. Steht dort etwas anderes, meldet sich ein fremdes Gerät: Gib den Code nicht ein.

Erscheint der Hauptrechner nicht, klappe `Adresse selbst eingeben` auf und tippe Adresse und Code ab. Vergleiche das Prüfzeichen dann nach dem Verbinden.

Unter Linux blockiert eine eingeschaltete Firewall oft die Suche. Gib am Hauptrechner Port 7373 für TCP und UDP frei, mit ufw z. B. `sudo ufw allow 7373`. Am suchenden Rechner müssen die Antworten durchkommen: `sudo ufw allow proto udp from any port 7373`.

Die Verbindung ist verschlüsselt. Der verbundene Rechner merkt sich den Hauptrechner und spricht danach nur noch mit genau diesem. Wer fünfmal einen falschen Code eingibt, muss eine Minute warten. Rechner aus dem Internet lässt der Hauptrechner gar nicht herein. Solange der Netzbetrieb geöffnet ist, sehen Rechner im selben Netz den Namen des Turniers, aber nie den Code. Der Zugangsschlüssel für Turnier-TT Live bleibt auf dem Hauptrechner, die anderen sehen nur Punkte.

Oben rechts steht dann `Verbunden mit …`, ein Klick darauf öffnet den Netzbetrieb. Jede Änderung erscheint sofort auf allen Rechnern. Der Netzbetrieb läuft auch nach einem Neustart weiter.

Der direkte Druck (Zettel beim Aufruf, Testseite) kommt immer aus dem Drucker des Hauptrechners. Druckansichten mit Druckdialog und Fenster wie die Anzeige öffnen sich am jeweiligen Rechner. Sichern, Wiederherstellen, Nächstes Turnier vorbereiten und Alle Daten löschen gehen nur am Hauptrechner.

Klickst du am Hauptrechner auf `Netzbetrieb beenden`, sagen die anderen Rechner Bescheid und gehen zurück zur Übersicht. Sie arbeiten dann wieder mit ihren eigenen Daten.

Willst du nach `Verbindung trennen` oder dem Ende des Netzbetriebs zurück, klicke an derselben Stelle auf `Wieder verbinden mit …`. Adresse und Code hat sich der Rechner gemerkt. Meldet sich unter der Adresse ein anderer Rechner als beim letzten Mal, verbindet er sich nicht. Hat der Hauptrechner eine neue Adresse, findet Turnier-TT sie meistens selbst. Sonst gib unter `Adresse selbst eingeben` nur sie ein. An einem geliehenen Rechner löscht `Vergessen` Adresse und Code wieder.

Steht oben rot `Keine Verbindung zu …`, ist der Hauptrechner aus oder nicht erreichbar. Sobald er wieder da ist, verbindet sich der Rechner von selbst. Hat der Hauptrechner inzwischen eine neue Adresse, klicke auf `Verbindung trennen` und dann auf `Wieder verbinden mit …`. Hallen-WLANs für Gäste lassen Geräte oft nicht miteinander sprechen. Nimm dann einen eigenen Router, einen Handy-Hotspot oder ein Netzwerkkabel.

## Jeder Rechner zeigt, was er braucht

Im Reiter `Dieser Rechner` stellst du unter **Aussehen** Turnier-TT auf `Hell`, `Dunkel` oder `Wie das System`. Gedrucktes und die Hallenanzeige bleiben immer hell.

Im Reiter `Ansagen` stellst du ein, wie dieser Rechner Aufrufe vorliest: **Stimme**, **Tempo**, `Gong vor der Ansage` und `Zweimal ausrufen`. `Probe hören` spielt ein Beispiel ab. Zur Wahl stehen die deutschen Stimmen, die auf dem Rechner installiert sind. Weitere installierst du in den Spracheinstellungen des Betriebssystems. Online-Stimmen bietet Turnier-TT nicht an, damit die Namen der Spieler auf dem Rechner bleiben. Unter Linux fehlt die Sprachausgabe oft ganz. Dann hilft die Stimme zum Herunterladen.

Besser zu verstehen ist die computererzeugte Stimme „Supertonic“, vor allem in einer lauten Halle. `Bessere Stimme herunterladen` lädt rund 400 MB von der Plattform Hugging Face. Mach das zu Hause, nicht im Hallen-WLAN: Danach spricht sie ohne Internet, und die Namen bleiben auf dem Rechner. Kann sie einmal nicht sprechen, springt die Stimme des Betriebssystems ein. Nach manchen Updates von Turnier-TT musst du sie neu herunterladen. `Bessere Stimme entfernen` gibt den Platz wieder frei. Die Stimme ist nicht Teil von Turnier-TT, sondern kommt von [Supertone](https://huggingface.co/supertone-oss-archive/supertonic-3) und hat eine eigene, kostenlose [Lizenz mit Nutzungsregeln](https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE) (OpenRAIL-M), die du mit dem Herunterladen annimmst. Sie verlangt auch, dass erkennbar ist, dass eine Maschine spricht: Sag oder schreib in der Halle dazu, dass der Computer die Spiele ausruft.

Im Reiter `Dieser Rechner` schaltest du unter **Seiten in der Leiste** Seiten links aus, die an diesem Rechner keiner braucht. An der Kasse reichen oft `Spieler` und `Kasse`, am Ergebnistisch `Turnierhalle` und `Ergebnisse`. Das gilt nur für diesen Rechner. Ausgeblendete Seiten öffnest du weiter über die Suche (`Strg+K`).

In jeder Tabelle wählst du unter `Spalten` aus, welche Spalten du sehen willst. Auch das merkt sich jeder Rechner für sich.
