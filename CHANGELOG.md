# Änderungen

## 1.2.0 – 2026-12-28

- Einrichtung: Möbel und Sanitärobjekte frei setzen, verschieben und drehen. Die Prüfung meldet Überschneidungen, versperrte Türen und zu wenig Bewegungsfläche.
- Innentüren mit Öffnung in der Wand, gerade Treppen mit Deckenaussparung und Prüfung der Lauflänge
- Fenster und Außentüren selbst setzen, verschieben und in Größe und Brüstung ändern
- Elektroplanung: Vorschlag pro Raum angelehnt an DIN 18015-2 (Steckdosen, Schalter, Leuchten, Netzwerk, TV, Herd, Gerätesteckdosen, Rauchwarnmelder) mit Belegungsplan der Verteilungen
- Kostenschätzung aus den Mengen des Modells mit anpassbaren Richtpreisen, Export als CSV
- Varianten sichern, laden und vergleichen
- Regenwasser: Zisterne nach DIN 1989 und Rigole als Überschlag
- Sonnenstand nach Ort, Datum und Uhrzeit mit Schatten, Tagesablauf und Sonnenstunden für Terrasse und Garten; Nordpfeil im Lageplan
- Photovoltaik auf dem Hausdach mit Modulbelegung, Leistung und Jahresertrag
- Gelände mit Höhen an den Grundstücksecken, Hang in 3D und im Schnitt, Aushub der Baugrube
- Bestandsdokumentation: verlegte Leitungen einmessen mit Tiefe, Datum, Notiz und Fotos, Bezugsmaße zu Hausecke und Grenze, Bestandsplan
- Export als IFC4 (BIM) mit Wänden, Öffnungen, Decken, Dach, Räumen, Treppen, Einrichtung, Elektro, Leitungen und Bestand
- Planmappe ergänzt um Einrichtung und Elektro in den Grundrissen, Bestandsplan, Elektro-Belegung, Kostenschätzung und Kennwerte

## 1.1.0 – 2026-12-28

- Außenanlagen und Nebengebäude: Garage, Doppelgarage, Carport, Gerätehaus, Gartenhaus und Gästehaus mit eigenen Räumen, dazu Teich, Pool, Terrasse, Wege, Stellplätze, Beete und Bäume. Alles frei verschieben, in der Größe ändern und drehen.
- Zaunplanung: Zäune frei zeichnen oder entlang der Grenze, sechs Zaunarten, Höhe einstellbar, Gartentüren und Tore setzen
- Nebengebäude lassen sich an Strom, Wasser, Telekom und Abwasser anschließen. Die Leitungen werden im Graben um das Haus geführt, mit Gefälleprüfung zum Revisionsschacht.
- Neue Prüfungen: Grenzbebauung, Abstand Gästehaus, Teichtiefe, Überschneidungen, Zaunhöhe; Mengen und Grundflächenzahl (GRZ) in der Seitenleiste
- Export für Architekten: Planmappe als PDF (A3) mit Lageplan, Grundrissen, Schnitten, Leitungsliste, Prüfung, Räumen und Mengen, dazu Zeichnung als DXF für CAD-Programme (mit Ebenen je Leitungsart, Einheit Meter)
- Fluss-Ansicht: Strom (gelb), Kaltwasser (blau) und Warmwasser (rot) fließen sichtbar durch die Leitungen, in 3D und im Schnitt
- Warmwasser als eigene Leitungsart, Strom jetzt gelb, Gas violett
- CSV-Raumlisten können eine Spalte „Gebäude“ enthalten

## 1.0.0 – 2026-12-28

Erste Veröffentlichung.

- 3D-Modell von Haus, Grundstück und Räumen mit Ansichten Außen, Innen, Grundriss, Schnitt und Rundgang
- Hausanschlüsse und Leitungen: Strom, Telekom/Glasfaser, Trinkwasser, Gas, Schmutzwasser, Regenwasser, Heizung mit Fußbodenheizung
- 2D-Schnitt mit Bauteilen, Erdreich, Versorgungsleitungen, Mehrsparten-Hauseinführung, Rückstauebene und Frosttiefe, Export als SVG
- Leitungsliste und automatische Prüfung (Frosttiefe, Gefälle zum Kanal, Rückstau, Grenzabstände, Raumüberlappungen)
- Import per Drag & Drop, Dateiauswahl oder Zwischenablage: PDF-Pläne mit automatischem Maßstab, Bilder und Scans mit Zwei-Punkt-Maßstab, Fotos pro Raum oder Anschluss, Raumlisten als CSV
- Räume und Hausumriss direkt auf dem Plan zeichnen
- Projektdatei `.hausplan` mit allen Bildern, automatische Sicherung, Export von PNG und CSV
- Pakete für Linux: AppImage und .deb
