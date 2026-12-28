# Hausplaner 3D

Hausplaner 3D ist ein Linux-Programm, mit dem du Haus, Grundstück und Räume in 3D planst. Schnitte zeigen dabei alle Hausanschlüsse und Leitungen: Strom, Wasser, Gas, Telekom, Abwasser, Regenwasser und Heizung.

**Produktseite:** https://pr3mutos88.github.io/hausplaner/ · aktuelle Version **1.0.0**

![Hausplaner 3D – Haus mit Garage, Teich und Zaun auf dem Grundstück](docs/bilder/hero.webp)

## Downloads

| Datei | Für wen |
|---|---|
| [hausplaner-amd64.deb](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-amd64.deb) | Ubuntu, Linux Mint, Debian und verwandte Systeme. Wird über die Paketverwaltung installiert und erhält einen Eintrag im Startmenü. |
| [hausplaner-x86_64.AppImage](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-x86_64.AppImage) | Alle anderen Linux-Systeme. Wird ohne Installation direkt gestartet. |
| [SHA256SUMS.txt](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/SHA256SUMS.txt) | Prüfsummen zum Kontrollieren der Downloads |
| [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) | Lizenzen der enthaltenen Bausteine Dritter |

**Systemvoraussetzungen:** Linux 64 Bit (x86_64) mit grafischer Oberfläche und OpenGL. Getestet unter Ubuntu 24.04. Das AppImage braucht FUSE 2 (unter Ubuntu 24.04 das Paket `libfuse2t64`).

## Installation und Update

**.deb (Ubuntu, Mint, Debian)**

```bash
wget https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-amd64.deb
sudo apt install ./hausplaner-amd64.deb
```

Für ein Update lädst du die neue Datei herunter und installierst sie mit demselben Befehl. Projekte und die automatische Sicherung bleiben dabei erhalten.

**AppImage**

```bash
wget https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-x86_64.AppImage
chmod +x hausplaner-x86_64.AppImage
./hausplaner-x86_64.AppImage
```

Für ein Update ersetzt du die Datei durch die neue.

**Downloads prüfen (optional)**

```bash
wget https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/SHA256SUMS.txt
sha256sum --ignore-missing -c SHA256SUMS.txt
```

Projekte, die du nicht ausdrücklich speicherst, sichert die App automatisch in `~/.config/Hausplaner 3D/` und stellt sie beim nächsten Start wieder her.

## Funktionen

### Ansichten

| Ansicht | Was sie zeigt |
|---|---|
| **Außen** | Haus auf dem Grundstück mit Straße, Gehweg, Zufahrt, Grundstücksgrenze und Fallrohren. Das Erdreich lässt sich transparent schalten. |
| **Innen** | Geschoss für Geschoss offen von oben, mit Räumen, Leitungen und Fußbodenheizung. Ein Klick auf einen Raum wählt ihn zum Bearbeiten aus. |
| **Grundriss** | Draufsicht mit Werkzeugen: Räume verschieben und in der Größe ändern, Räume zeichnen, Planunterlage verschieben, Maßstab festlegen. Im Lageplan verschiebst oder zeichnest du das Haus auf dem Grundstück. |
| **Schnitt** | 3D-Schnitt durch Haus und Erdreich, dazu ein maßstäblicher 2D-Schnitt. |
| **Rundgang** | Durchs Haus gehen mit W A S D oder den Pfeiltasten. |

| **Fluss** | Schalter oben rechts: Strom (gelb), Kaltwasser (blau), Warmwasser (rot) und die übrigen Leitungen fließen sichtbar in ihrer Richtung, in 3D und im 2D-Schnitt. |

### Außenanlagen und Nebengebäude

- **Gebäude**: Garage, Doppelgarage, Carport, Gerätehaus, Gartenhaus und Gästehaus. Gartenhaus und Gästehaus bekommen eigene Räume, die du wie im Haupthaus zeichnest.
- **Garten**: Teich mit Tiefe, Pool, Terrasse, Wege, Stellplätze, Beete und Bäume
- **Zäune**: frei zeichnen oder entlang der Grundstücksgrenze, als Doppelstab-, Holz- oder Maschendrahtzaun, Hecke, Mauer oder Gabione, mit Gartentüren und Toren
- **Bedienen**: im Lageplan ziehen, an den Ecken in der Größe ändern, mit R drehen, mit Entf löschen
- **Anschlüsse**: Nebengebäude an Strom (mit Wallbox in der Garage), Wasser, Telekom und Abwasser anschließen. Die Leitungen laufen im Graben ums Haus, das Gefälle zum Revisionsschacht wird geprüft.
- **Prüfung und Mengen**: Grenzbebauung, Abstände, Überschneidungen; überbaute und versiegelte Fläche mit Grundflächenzahl

### Innenausbau

- **Einrichtung**: 21 Möbel und Sanitärobjekte, frei verschieben und drehen. Die Prüfung meldet Überschneidungen, versperrte Türen und zu wenig freie Fläche, etwa vor der Küchenzeile.
- **Türen, Fenster, Treppen**: Innentüren schneiden die Öffnung in die Wand. Fenster und Außentüren setzt du selbst oder lässt sie automatisch verteilen. Gerade Treppen sparen die Decke aus, ihre Lauflänge wird nach der Schrittmaßregel geprüft.
- **Elektro**: Vorschlag pro Raum angelehnt an DIN 18015-2 mit Steckdosen, Schaltern, Leuchten, Netzwerk, TV, Herd, Gerätesteckdosen und Rauchwarnmeldern. Dazu ein Belegungsplan der Verteilungen mit Sicherungen, Leitungen und FI-Gruppen.

### Planen und rechnen

- **Kostenschätzung** aus den Mengen des Modells, rund 60 Positionen mit anpassbaren Richtpreisen
- **Varianten** sichern, laden und nebeneinander vergleichen (Fläche, Leitungen, GRZ, Kosten, PV-Ertrag, Warnungen)
- **Regenwasser**: Zisternengröße nach DIN 1989 und Rigole als Überschlag
- **Sonne**: Sonnenstand nach Ort, Datum und Uhrzeit mit echten Schatten, Tagesablauf und Sonnenstunden für Terrasse und Garten
- **Photovoltaik**: Module auf dem Dach mit Leistung und Jahresertrag je Dachfläche
- **Gelände**: Höhen an den Grundstücksecken, Hang in 3D und im Schnitt, Aushub der Baugrube
- **Bestand (wie gebaut)**: verlegte Leitungen vor dem Verfüllen einmessen, mit Tiefe, Datum, Notiz, Fotos und Bezugsmaßen zu Hausecke und Grenze

Alle Berechnungen sind Richtwerte für die Vorplanung und ersetzen keine Fachplanung.

### Schnitt und Prüfung

Der 2D-Schnitt zeigt:
- Wände mit Dämmung, Decken und Kellerabdichtung
- Versorgungsleitungen in der Straße
- Mehrsparten-Hauseinführung und Zählerplätze
- Grundleitung mit Gefälle und Revisionsschacht
- Rückstauebene, Frosttiefe und Höhen der Geschossböden
- eine nummerierte Legende

Den Schnitt kannst du als SVG exportieren.

Die Leitungsliste nennt Längen, Lage und Material jeder Leitung. Die automatische Prüfung warnt unter anderem bei Wasserleitungen über der Frosttiefe, zu wenig Gefälle zum Kanal (dann ist eine Hebeanlage nötig), fehlendem Rückstauschutz, zu kleinen Grenzabständen und sich überlappenden Räumen.

![Schnitt mit Hausanschlüssen](docs/bilder/schnitt.webp)

### Pläne, Fotos und Daten importieren

Du kannst alles ins Fenster ziehen, über **Importieren** (Strg+I) auswählen oder mit **Strg+V** aus der Zwischenablage einfügen. Die App erkennt den Dateityp selbst.

| Datei | Was passiert |
|---|---|
| **PDF-Plan** (Grundriss, Lageplan) | Die App fragt nach Seite und Planmaßstab (z. B. 1:100) und legt den Plan maßstäblich auf das gewählte Geschoss oder den Lageplan. Das weiße Papier wird dabei durchsichtig. |
| **Bild oder Scan eines Plans** | Wird als Unterlage eingelegt. Mit **Maßstab (2 Punkte)** klickst du danach zwei Punkte mit bekanntem Abstand an und gibst die echte Länge ein. |
| **Fotos** (JPG, PNG, WebP) | Werden einem Raum, einem Anschluss (z. B. „Strom“) oder „Allgemein“ zugeordnet, mit Datum und Notiz. |
| **Raumliste (CSV)** | Spalten `Name; Typ; Geschoss; x; z; Breite; Tiefe`. Statt Breite und Tiefe reicht auch eine `Fläche`. Räume ohne Lage ordnet die App selbst an. Deutsche Zahlen („14,5“) und Geschosse wie KG, EG oder 1. OG werden erkannt. Vorlage: [examples/raumliste-beispiel.csv](examples/raumliste-beispiel.csv) |
| **Projekt (.hausplan)** | Öffnet ein gespeichertes Projekt. |

So kommst du am schnellsten von einem Papierplan zum 3D-Modell:
1. Ein neues, leeres Projekt anlegen.
2. Den Grundriss als PDF ins Fenster ziehen und den Planmaßstab angeben.
3. Die Unterlage mit **Unterlage verschieben** an die Hausecke legen.
4. Mit **Raum zeichnen** Rechtecke über die Räume ziehen.

![Grundriss mit Planunterlage](docs/bilder/grundriss.webp)

### Speichern und Export

- **Projektdatei `.hausplan`**: enthält alle Pläne und Fotos. Bilder werden dafür auf höchstens 2600 Pixel verkleinert.
- **Automatische Sicherung** bei jeder Änderung
- **Planmappe als PDF (A3)** für Architekten und Planer: Deckblatt mit 3D-Ansicht, Lageplan, Grundrisse mit Einrichtung und Elektro, zwei Schnitte, Bestandsplan, Leitungsliste, Prüfung, Elektro-Belegung, Kostenschätzung und Kennwerte, jeweils mit Maßstab und Plankopf
- **Zeichnung als DXF** für CAD-Programme wie AutoCAD, ArchiCAD, Allplan, Vectorworks oder LibreCAD, mit einer Ebene je Bauteil und Leitungsart, Einheit Meter. DWG ist ein geschlossenes Format; die DXF-Datei lässt sich im CAD-Programm als DWG speichern.
- **Gebäudemodell als IFC4 (BIM)** für ArchiCAD, Revit, Allplan, Vectorworks und BIM-Viewer: Wände mit Fenstern und Türen, Decken, Dach, Räume, Treppen, Einrichtung, Elektro, Leitungen und Bestand als Bauteile
- **Weitere Exporte**: Schnitt als SVG mit Legende, 3D-Ansicht als PNG, Leitungs-, Raum-, Außenanlagen-, Kosten- und Bestandsliste als CSV

Die App arbeitet vollständig offline. Sie sendet keine Daten und lädt keine Inhalte aus dem Internet.

## Aufbau der Ordner

```
src/main.js          Hauptprozess: Fenster, Menü, Dateidialoge, automatische Sicherung, app://-Protokoll
src/preload.js       schmale, abgesicherte Verbindung zwischen Oberfläche und Dateisystem
app/index.html       Oberfläche und Gestaltung
app/app.js           3D-Modell, Leitungsberechnung, Schnitt, Importe
scripts/vendor.mjs   kopiert three.js, pdf.js und die Schrift nach app/vendor
scripts/notices.mjs  erzeugt THIRD-PARTY-NOTICES.md aus den installierten Paketen
scripts/check.mjs    Prüfungen für CI und Release
scripts/checksums.mjs  schreibt SHA256SUMS.txt
build/icon.png       App-Symbol
docs/                Produktseite (GitHub Pages) und Bildschirmfotos
examples/            Beispielplan (PDF, 1:100) und Beispiel-Raumliste
.github/workflows/   CI und Release-Build
```

## Entwicklung

Voraussetzung ist Node.js 22.

```bash
npm install        # installiert Electron und kopiert die Bibliotheken nach app/vendor
npm start          # startet die App
npm run check      # Syntax, Versionsnummern, CSP-Hash, Urheberhinweis
npm run dist       # baut AppImage und .deb in dist/ und schreibt SHA256SUMS.txt
```

Ein neues Release erstellst du so:
1. Version in `package.json` und `app/app.js` (`APP_VERSION`) erhöhen und einen Abschnitt in `CHANGELOG.md` ergänzen.
2. `git tag v1.0.1 && git push --tags` ausführen oder unter *Actions → Release → Run workflow* starten.

Der Workflow *Release* baut dann die Pakete, prüft sie und veröffentlicht sie mit Prüfsummen als neues GitHub-Release.

Die Tiefen, Materialien und Abstände in der App sind übliche Richtwerte (u. a. DIN 1998, DIN 18012, DIN 1986-100). Sie ersetzen keine Fachplanung. Trassen, Tiefen und Hauseinführung immer mit Versorger und Kommune abstimmen.

---

© 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

Eigentümer und Ersteller von Programm, Skripten, Produktseite, Grafiken und Beispieldateien ist Maximilian Baumbach. Der Quellcode ist zur Ansicht veröffentlicht; es wird keine Lizenz erteilt. Vervielfältigung, Weitergabe oder Veränderung – auch auszugsweise – nur mit schriftlicher Zustimmung des Eigentümers.

Für enthaltene Bausteine Dritter gelten deren eigene Lizenzen, siehe THIRD-PARTY-NOTICES.md.
