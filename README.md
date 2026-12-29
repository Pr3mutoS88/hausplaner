# Hausplaner 3D

Hausplaner 3D ist ein Programm für Linux, Windows und Mac, mit dem du Haus, Grundstück, Räume, Einrichtung und Garten in 3D planst. Schnitte zeigen dabei alle Hausanschlüsse und Leitungen: Strom, Wasser, Gas, Telekom, Abwasser, Regenwasser und Heizung.

**Produktseite:** https://pr3mutos88.github.io/hausplaner/ · aktuelle Version **2.5.0**

![Hausplaner 3D – Haus mit Garage, Teich und Zaun auf dem Grundstück](docs/bilder/hero.webp)

## Downloads

| Datei | Für wen |
|---|---|
| [hausplaner-amd64.deb](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-amd64.deb) | Ubuntu, Linux Mint, Debian und verwandte Systeme. Wird über die Paketverwaltung installiert und erhält einen Eintrag im Startmenü. |
| [hausplaner-x86_64.flatpak](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-x86_64.flatpak) | Linux-Systeme mit Flatpak (z. B. Fedora, Arch, openSUSE). Installation: `flatpak install --user ./hausplaner-x86_64.flatpak` (Flathub muss eingerichtet sein), Start: `flatpak run io.github.hausplaner`. Noch wenig erprobt. |
| [hausplaner-setup-x64.exe](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-setup-x64.exe) | Windows 10 und 11 (64 Bit). Installer ohne Administratorrechte. Er ist nicht signiert, deshalb zeigt Windows beim ersten Start „Der Computer wurde durch Windows geschützt“: auf „Weitere Informationen“ und dann „Trotzdem ausführen“ klicken. |
| [hausplaner-mac-arm64.dmg](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-mac-arm64.dmg) | Mac mit Apple-Chip (M1 und neuer), macOS 11 oder neuer. Neu und noch nicht auf echten Macs erprobt. |
| [hausplaner-mac-x64.dmg](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-mac-x64.dmg) | Mac mit Intel-Prozessor, macOS 11 oder neuer. Neu und noch nicht auf echten Macs erprobt. |
| [SHA256SUMS.txt](https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/SHA256SUMS.txt) | Prüfsummen zum Kontrollieren der Downloads |
| [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) | Lizenzen der enthaltenen Bausteine Dritter |

**Systemvoraussetzungen:** Linux 64 Bit (x86_64) mit grafischer Oberfläche und OpenGL, getestet unter Ubuntu 24.04. Windows 10/11 64 Bit; der Windows-Installer wird automatisch gebaut und auf einem Windows-Server gestartet, ist aber noch nicht auf echten PCs erprobt. macOS 11 oder neuer; die DMG-Dateien werden ebenso automatisch gebaut und gestartet, sind aber noch nicht auf echten Macs erprobt.

## Installation und Update

**.deb (Ubuntu, Mint, Debian)**

```bash
wget https://github.com/Pr3mutoS88/hausplaner/releases/latest/download/hausplaner-amd64.deb
sudo apt install ./hausplaner-amd64.deb
```

Ab Version 2.1.0 trägt das .deb bei der Installation eine signierte Paketquelle ein (`/etc/apt/sources.list.d/hausplaner.list`, Schlüssel in `/usr/share/keyrings/hausplaner-archive-keyring.gpg`). Neue Versionen kommen dann wie andere Programme über die Aktualisierungsverwaltung oder mit `sudo apt update && sudo apt upgrade`. Wer das nicht möchte, trägt vor der Installation in `/etc/default/hausplaner` die Zeile `HAUSPLANER_REPO=nein` ein und löscht gegebenenfalls die Datei `hausplaner.list`. Beim Entfernen des Programms wird die Paketquelle wieder ausgetragen. Projekte und die automatische Sicherung bleiben bei jedem Update erhalten.

Fingerabdruck des Signierschlüssels: `A8F8 FE64 7C7D 9CB7 502D  F16D B894 490B 3A47 84C4` (öffentlicher Schlüssel: [hausplaner-archive-keyring.asc](docs/hausplaner-archive-keyring.asc)).

**Windows:** Das Programm lädt neue Versionen nach Rückfrage selbst herunter und installiert sie beim Beenden. Die Datei wird dabei über ihre SHA-512-Prüfsumme kontrolliert.

**Mac:** Das Programm ist nicht bei Apple beglaubigt. Beim ersten Öffnen meldet macOS, dass es nicht geprüft werden kann: dann unter Systemeinstellungen → Datenschutz & Sicherheit „Dennoch öffnen“ wählen. Neue Versionen meldet die App; die neue DMG lädst du von der Download-Seite.

**Flatpak:** Die App meldet neue Versionen; das neue Flatpak lädst du von der Download-Seite.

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

### Neu in 2.5

- **Flurstück und Gelände aus amtlichen Daten**: Flurstücke als Shapefile oder GeoJSON, Geländemodell (DGM) als XYZ oder ASCII-Raster; Lage, Nordrichtung und Höhen über NHN werden übernommen.
- **Doppelhaus und zweites Wohnhaus**: Nachbarhälfte mit einem Klick, Einliegerhaus mit bis zu drei Geschossen, Räumen und Plänen je Geschoss.
- **Schnellere 3D-Ansicht** bei großen Projekten und eine **Mac-Version** (DMG für Apple-Chip und Intel, noch nicht auf echten Macs erprobt).

### Neu in 2.4

- **Teilen und Weitergeben**: 3D-Ansicht als einzelne HTML-Datei für den Browser, 3D-Export als glTF und OBJ.
- **Leistungsverzeichnis** je Gewerk als PDF, Excel oder GAEB DA XML (X83); **Plankopf** mit Bauherr, Flurstück und Entwurfsverfasser.
- **PV auf Walm- und Zeltdach**, **Einbauschränke nach Maß** (auch unter der Dachschräge) und **eigene 3D-Möbel** (glTF, OBJ).

### Neu in 2.3

- **Umbau und Anbau am Bestand**: heutigen Stand als Bestand festhalten, dann Neues planen und Bauteile als Abbruch markieren. Ansichten „Geplant“, „Bestand · Neu · Abbruch“ und „Vorher“; Pläne und DXF mit Neubau rot und Abbruch gelb; Kosten nur für Neues und Umbauarbeiten (Abbruch, Durchbrüche, Öffnungen schließen).

### Neu in 2.2

- **Fassade und Dach**: Putz, Klinker, Holz, Faserzement, Naturstein oder Sichtbeton, Obergeschoss abweichend, Sockel, Fensterfarben, Rollläden und Fensterbänke; Dacheindeckung mit Ziegel, Betonstein, Schiefer, Stehfalz, Gründach oder Bitumen; Mengen und Richtpreise.
- **Anbauten**: Balkon, Terrassenüberdachung, Wintergarten, Vordach und Markise.
- **Vorlagen**: Stadtvilla, Bungalow, Doppelhaushälfte, Haus am Hang und Winkelhaus; geführte Einführung beim ersten Start; Tastenkürzel mit `?` oder F1.
- **Nachweise für den Bauantrag**: Flächen nach DIN 277 und Brutto-Rauminhalt, GRZ und GFZ, Abstandsflächen im Lageplan mit Grenzprüfung, Stellplatznachweis, Barrierefreiheit nach DIN 18040-2 (Richtwerte).
- **Import**: DXF (Wandkanten, Bögen, Raumnamen aus Texten) und IFC (Wände, Räume, Fenster und Türen) als freie Wände übernehmen.
- Schornsteinhöhe: Brennwert-Abgasleitungen (Gas, Öl) mit 0,4 m über Dach, feste Brennstoffe weiter mit 0,4 m über First bzw. 1 m über Dach.

### Neu in 2.0

- **Freier Grundriss**: Wände als Linien und Bögen zeichnen, schräge Wände, Rundungen und Vielecke; Räume erkennt das Programm aus geschlossenen Wandzügen. Bestehende Projekte lassen sich umwandeln. Heizlast, Wohnfläche, Elektro, Schnitte, Pläne, Mengen und IFC rechnen mit den freien Wänden.
- **Dächer**: zusätzlich Walm-, Zelt- und Mansarddach, auch über L-, U- und T-Formen und Rundungen.
- **Grundstück** mit freien Ecken, **Baufenster** und Grundflächenzahl.
- **Innengestaltung**: Wand-, Boden- und Deckenoberflächen mit RAL- und NCS-Tönen, Fliesenspiegel, vier Stile (Skandinavisch, Landhaus, Modern, Industrial), über 100 weitere Möbel, Deko-Stücke und Leuchten, Materialmengen und Einrichtungskosten.
- **Garten**: 82 Pflanzen mit deutschem und botanischem Namen und Wuchs nach Jahren, freie Gartenflächen, Gartenelemente und -möbel, Bewässerung.
- **Teich** mit Zonen, Technik, Folienmaß, Volumen und Sicherheitshinweisen.
- **Außenbeleuchtung** mit Stromkreisen, Schaltung und Erdkabel vom Haus, dazu eine **Nachtansicht**.

### Hausformen, Dach und Hang

- **Gebäudeflügel** für L-, U- und T-Formen, jeder mit eigener Größe, Geschosszahl und eigenem Dach; Innentüren in der Hauswand werden zu Durchgängen
- **Dachgeschoss** mit Kniestock, **Dachfenster und Gauben**; die **Wohnfläche nach WoFlV** berücksichtigt Dachschrägen (unter 1 m nicht, 1–2 m zur Hälfte) und Terrassen zu einem Viertel
- **Hanghaus**: Höhenlage des Hauses frei wählbar oder ans Gelände angepasst, freiliegende Kellerwände bekommen Fenster und Türen, **Garage im Untergeschoss** mit Tor; Leitungen im Erdreich folgen dem Gelände

### Heizung und Energie

- **Wärmeerzeuger**: Luft- oder Sole-Wärmepumpe (mit Erdsonden), Gas- oder Öl-Brennwert (mit Tank), Pellets (mit Lager und Schornstein) oder Fernwärme
- **Heizflächen** je Raum: Fußbodenheizung oder Heizkörper, deren Größe aus der Heizlast bei 55 °C Vorlauf folgt
- **Heizlast je Raum** und **Energiebilanz** als Überschlag nach Gebäudestandard: Größe des Wärmeerzeugers, Jahresbedarf, Strom der Wärmepumpe, PV-Eigenverbrauch mit Batterie, Energiekosten
- **Kaminofen und Schornstein** mit Mündung über First; geprüft werden Abstand zu Möbeln, Zuluft und der Verlauf durch die Geschosse

### Gewerke-Modus

Oben in der Kopfleiste ein Gewerk wählen (Sanitär, Heizung, Elektro, Rohbau, Dach, Tiefbau, Garten- und Landschaftsbau, Innenausbau): 3D, Schnitt, Leitungsliste, Kosten sowie PDF, DXF und IFC zeigen dann nur dieses Gewerk.

### Bauablauf und Budget

- **Bauzeitenplan** mit typischen Abschnitten als Vorlage, Dauer und Erledigt-Haken
- **Bautagebuch** mit Datum, Notizen und zugeordneten Fotos
- **Angebote** je Gewerk eintragen und mit Kostenschätzung und Budget vergleichen

### Innenausbau

- **Treppen**: gerade, L- und U-Form mit Podest, Wendeltreppe
- **Maßketten** in den Plänen: Öffnungen, Räume und Gesamtmaße je Seite
- **Einrichtung**: über 120 Möbel, Sanitärobjekte, Deko-Stücke und Leuchten, frei verschieben, drehen und einfärben. Die Prüfung meldet Überschneidungen, versperrte Türen und zu wenig freie Fläche, etwa vor der Küchenzeile.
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
app/src/             Quelltext der Oberfläche in Teilen (Daten, Leitungen, 3D, Bedienung, Pläne, IFC …)
app/app.js           daraus erzeugt (npm run bundle)
app/aussen.js        Außenanlagen, Nebengebäude, Zäune
app/ausbau.js        Einrichtung, Elektro, Treppen, Kosten, Sonne, PV, Gelände
app/energie.js       Heizlast, Wärmeerzeuger, Energiebilanz
app/export.js        DXF und maßstäbliche Pläne
app/ifc.js           IFC4-Ausgabe
scripts/vendor.mjs   kopiert three.js, pdf.js und die Schrift nach app/vendor
scripts/notices.mjs  erzeugt THIRD-PARTY-NOTICES.md aus den installierten Paketen
scripts/check.mjs    Prüfungen für CI und Release
scripts/test.mjs     Oberflächentests im Browser (npm test)
scripts/bundle.mjs   setzt app/app.js aus app/src zusammen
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
npm run bundle     # app/app.js aus app/src/ erzeugen (macht npm start selbst)
npm run check      # Syntax, Versionsnummern, CSP-Hash, Urheberhinweis
npm test           # Oberflächentests in Chrome (Beispielhaus, Gewerke, Exporte)
npm run dist       # baut das .deb in dist/ und schreibt SHA256SUMS.txt
npm run dist:win   # Windows-Installer (unter Windows; unter Linux nur mit Wine)
```

Ein neues Release erstellst du so:
1. Version in `package.json` und `app/app.js` (`APP_VERSION`) erhöhen und einen Abschnitt in `CHANGELOG.md` ergänzen.
2. Nach `main` zusammenführen. Ein Tag von Hand ist nicht nötig. Vorabversionen (z. B. `2.0.0-beta.1`) startest du unter *Actions → Release → Run workflow* mit dem Zweig, z. B. `v2`.

Der Workflow *Release* erkennt die neue Version, baut und prüft die Pakete und veröffentlicht sie mit Tag und Prüfsummen als neues GitHub-Release.

Für die signierte Paketquelle (`InRelease`, `Packages` im Release) braucht der Workflow das Repository-Secret `APT_SIGNING_KEY` mit dem privaten Signierschlüssel (ASCII-Format). Den Schlüssel sicher aufbewahren (z. B. externe Festplatte oder Passwort-Manager); er gehört nicht ins Repository. Fehlt das Secret, wird das Release ohne Paketquelle veröffentlicht. Für Windows-Updates legt der Workflow `latest.yml` und die Blockmap neben den Installer.

Die Tiefen, Materialien und Abstände in der App sind übliche Richtwerte (u. a. DIN 1998, DIN 18012, DIN 1986-100). Sie ersetzen keine Fachplanung. Trassen, Tiefen und Hauseinführung immer mit Versorger und Kommune abstimmen.

---

© 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

Eigentümer und Ersteller von Programm, Skripten, Produktseite, Grafiken und Beispieldateien ist Maximilian Baumbach. Das veröffentlichte Programm darf zum privaten Gebrauch genutzt werden. Der Quellcode ist zur Ansicht veröffentlicht; eine weitergehende Lizenz wird nicht erteilt. Vervielfältigung, Weitergabe oder Veränderung – auch auszugsweise – nur mit schriftlicher Zustimmung des Eigentümers.

Für enthaltene Bausteine Dritter gelten deren eigene Lizenzen, siehe THIRD-PARTY-NOTICES.md.
