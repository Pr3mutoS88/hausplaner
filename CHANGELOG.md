# Änderungen

## 2.6.0 – 2026-12-29

- Englische Oberfläche: Sprache unter „Projekt und Export“ umschalten (Deutsch/English), mit Programmmenü und Dialogen; rund 1.400 Texte übersetzt, darunter Möbel, Pflanzen, Materialien und Prüfhinweise. Zahlen in übersetzten Texten erscheinen im englischen Format. Pläne, Leistungsverzeichnis, Nachweise und Exporte bleiben deutsch
- 3D-Ansicht zum Teilen: auf Handys im Hochformat mit weiterem Blickwinkel
- Produktseite: neuer Abschnitt „Neu“ mit Umbau, Leistungsverzeichnis, 3D-Ansicht zum Teilen, amtlichen Daten und Doppelhaus
- Mac: Der Bau bei 2.5.0 kam nicht zustande (kein Mac-Rechner zugeteilt). Der Download ist wieder ausgeblendet; der Mac-Bau läuft bei jedem Release weiter mit, ohne die übrigen Pakete aufzuhalten
- Behoben: seltener Fehler beim Neuladen, wenn sich das Fenster vor dem Laden des Projekts änderte

## 2.5.0 – 2026-12-29

- Flurstück aus amtlichen Daten: Shapefile (.shp mit .dbf) oder GeoJSON einlesen, Flurstück per Nummer suchen, Straßenseite wählen; Grundstücksgrenzen, Nordrichtung, Breiten- und Längengrad werden übernommen (ETRS89/UTM Zone 32 oder 33, auch mit Zonenkennung, oder Längen/Breiten)
- Gelände aus dem Digitalen Geländemodell (XYZ oder ESRI-ASCII-Raster): Eckhöhen nach kleinsten Quadraten, Höhenbezug ±0,00 in m ü. NHN im Lageplan
- Doppelhaus: Nachbarhälfte mit einem Klick, gleiche Kubatur und Dachform; zählt nicht zu Kosten, GRZ und Grenzprüfung, die Abstandsfläche an der gemeinsamen Wand entfällt
- Zweites Wohnhaus (Einliegerhaus) mit bis zu drei Geschossen, Räumen und Einrichtung je Geschoss, Fenstern je Geschoss und einem Grundriss je Geschoss in Planmappe und DXF
- Schnellere 3D-Ansicht: gleichartige Körper werden zusammengefasst, rund 30 % weniger Zeichenaufrufe
- Mac-Version: DMG für Apple-Chip und Intel, ad hoc signiert, im Release-Workflow gebaut und gestartet (noch nicht auf echten Macs erprobt)

## 2.4.0 – 2026-12-29

- 3D-Ansicht zum Teilen: eine einzelne HTML-Datei, die das Haus drehbar im Browser zeigt (auch am Handy, ohne Installation und Internet)
- 3D-Export als glTF (.glb, mit Texturen) und OBJ mit MTL für Blender, SketchUp, Twinmotion und andere Programme
- Leistungsverzeichnis je Gewerk mit Ordnungszahlen, Kurz- und Langtexten und Mengen aus der Planung: PDF (A4) zum Verschicken, Excel mit Preisspalten und Formeln, GAEB DA XML 3.3 (X83); Richtpreise auf Wunsch
- Plankopf: Bauherr, Baustelle, Gemarkung, Flur, Flurstück, Planstand und Entwurfsverfasser im Schriftfeld jeder Planseite und im Leistungsverzeichnis
- PV-Belegung auf Walm- und Zeltdächern, auch bei freiem Grundriss: Modulreihen je Dachfläche innerhalb der Grate
- Einbauschrank nach Maß, Schrank unter der Dachschräge und Nischenregal mit Höhe, Türen bzw. Feldern und „An Decke/Dachschräge anpassen“; Richtpreis nach Frontfläche
- Eigene 3D-Möbel: glTF/GLB- und OBJ-Dateien ins Fenster ziehen, Einheit wählen, das Modell wird im Projekt gespeichert

## 2.3.0 – 2026-12-29

- Umbau und Anbau am Bestand: den heutigen Stand mit einem Klick als Bestand festhalten; alles, was danach gezeichnet oder gesetzt wird, gilt als neu
- Wände, Fenster und Türen, Flügel, Außenanlagen, Nebengebäude und Zäune einzeln als Bestand, Neu oder Abbruch einstufen; Abbrüche lassen sich wiederherstellen
- Ansichten „Geplant“, „Bestand · Neu · Abbruch“ (Neues rot, Abbruch gelb in 3D) und „Vorher“
- Pläne, Planmappe und DXF in den Farben des Bauantrags: Neubau rot gefüllt, Abbruch gelb, eigene DXF-Ebenen UMBAU_NEU und UMBAU_ABBRUCH
- Kosten beim Umbau nur für Neues, dazu Abbruch von Wänden, Wanddurchbrüche, geschlossene Öffnungen und Rückbau von Anbauten (Richtpreise, im Gewerk Rohbau)
- Wird eine Wand abgebrochen, werden die angrenzenden Räume zusammengefasst
- „Umbau abschließen“ macht die Planung zum neuen Bestand

## 2.2.0 – 2026-12-29

- Fassade: neun Materialien (Putz, Edelputz, Klinker, Holz, Faserzement, Naturstein, Sichtbeton), Obergeschosse auf Wunsch anders, Sockel mit Höhe, Fenster- und Türfarbe, Rollladenkästen und Fensterbänke; Mengen und Richtpreise
- Dacheindeckung mit Textur: Tondachziegel, Betondachstein, Schiefer, Stehfalz, Gründach, Bitumen
- Anbauten am Haus: Balkon, Terrassenüberdachung aus Glas, Wintergarten, Vordach, Markise; Rollläden und Anbauten in der Kostenschätzung
- Hausvorlagen: Stadtvilla, Bungalow, Doppelhaushälfte, Haus am Hang und Winkelhaus (L-Form), jeweils mit Räumen, Zuweg, Terrasse und Elektro-Vorschlag
- Geführte Einführung beim ersten Start (Hilfe → Einführung) und Übersicht der Tastenkürzel (Taste ? oder F1)
- Nachweise für den Bauantrag: Flächen nach DIN 277 (BGF, NRF, KGF), Brutto-Rauminhalt, GRZ und GFZ, Abstandsflächen mit Faktor und Mindesttiefe im Lageplan und in 3D mit Prüfung an der Grundstücksgrenze, Stellplatznachweis, Prüfung Barrierefreiheit nach DIN 18040-2
- Import von DXF (Linien, Polylinien, Bögen; Wandpaare werden zu Wänden mit Dicke, Raumnamen aus Texten) und IFC (Wände, Räume, Fenster und Türen des Hauptgebäudes, Geschosse zuordenbar)
- Schornstein: Brennwert-Abgasleitungen für Gas und Öl enden 0,4 m über der Dachfläche; der Hinweis auf Firstnähe gilt für alle geneigten Dächer
- Produktseite mit Hausvarianten

## 2.1.0 – 2026-12-29

- Automatische Updates für Linux: Das .deb trägt eine signierte Paketquelle ein, neue Versionen kommen über die Aktualisierungsverwaltung bzw. `apt upgrade`. Abschaltbar mit `HAUSPLANER_REPO=nein` in `/etc/default/hausplaner`; beim Entfernen wird die Quelle ausgetragen.
- Automatische Updates für Windows: Die App lädt neue Versionen nach Rückfrage herunter, prüft sie über die Prüfsumme und installiert sie beim Beenden oder sofort mit Neustart.
- Der Update-Hinweis sagt je nach Paket, wie das Update kommt (Paketquelle, Windows-Updater oder Download-Seite).

## 2.0.0 – 2026-12-28

Große Erweiterung: freie Grundrisse, neue Dachformen, Innengestaltung sowie Garten, Teich und Außenbeleuchtung.

**Freier Grundriss**
- Wände als einzelne Linien und Bögen je Geschoss, mit Wandart (Außen-, Innen-, Trockenbau-, Brandwand) und Dicke; schräge Wände, Rundungen und Vielecke
- Werkzeuge „Wand zeichnen“ (Enden rasten ein, Winkel in 15°-Schritten, Länge mit Taste L), „Bogenwand“ und „Raum erkennen“ (Klick in eine umschlossene Fläche legt den Raum als Vieleck an)
- Wände und Wandenden ziehen, angeschlossene Wände und Räume folgen; Wandkarte mit Art, Dicke, Länge, Kopieren auf alle Geschosse
- Fenster und Türen auch in Bogenwänden
- Bestehende Projekte mit einem Klick umwandeln (Rechteckhaus, Flügel, Innenwände, Fenster, Türen)
- Heizlast, Wohnfläche nach WoFlV, Fußbodenheizung, Elektro-Platzierung, Schnitte, Pläne mit Wandmaßen, Mengen, Kosten und IFC arbeiten mit den freien Wänden

**Dach und Grundstück**
- Walm-, Zelt- und Mansarddach, auch über L-, U- und T-Formen und gerundeten Grundflächen, mit sauberen Graten und Kehlen; im IFC als Dreiecksnetz
- Grundstück mit freien Ecken (im Lageplan ziehbar), Baufenster mit Prüfung, ob das Haus hineinpasst, und Grundflächenzahl

**Innengestaltung**
- Oberflächen je Raum: 10 Wandoberflächen, Fliesenspiegel mit Höhe, 14 Bodenbeläge, Deckenfarbe; 46 RAL- und 20 NCS-Farbtöne
- Vier Stile (Skandinavisch, Landhaus, Modern, Industrial) setzen Oberflächen, Möbelfarben und Deko auf einen Klick
- Über 100 weitere Möbel, Deko-Stücke und Leuchten mit eigener 3D-Form, Farbe je Stück und Richtpreis; Auswahl nach Kategorien mit Suche
- Materialmengen (Farbe in Litern, Tapetenrollen, Fliesen und Boden mit Verschnitt, Sockelleisten) und Einrichtungskosten

**Garten, Teich und Außenbeleuchtung**
- 82 Pflanzen mit deutschem und botanischem Namen, Endgröße, Zuwachs, Lichtbedarf und Blütezeit; Ansicht „Wuchs nach Jahren“
- Freie Gartenflächen als Vieleck mit Rasen, Blumenwiese, Mulch, Splitt, Naturstein, WPC und mehr
- Gartentreppe, Stützmauer, Hochbeet, Pergola, Sichtschutz, Gartenmöbel, Grill, Spielgeräte, Kompost und Regentonne
- Bewässerung mit Versenkregnern (Wurfweite im Plan), Zapfsäule, Tropfschlauch und Bewässerungscomputer; Wasserleitung vom Haus
- Teich mit Sumpf-, Flach- und Tiefwasserzone, Technik (Pumpe, Filter, Skimmer, UV-Klärer, Bachlauf), Folien- und Vliesmaß, Volumen, Aushub und Sicherheitshinweisen; Zonen im Schnitt
- Außenleuchten (Poller, Mast, Spieß- und Bodenstrahler, Wandleuchte, Lichterkette, Teich- und Stufenleuchte) mit Stromkreisen, Schaltung und Erdkabel vom Haus; Smart Home nur als Hinweis
- Nachtansicht mit Innen- und Außenbeleuchtung

**Sonstiges**
- Release-Workflow kann einen anderen Zweig bauen und Vorabversionen veröffentlichen
- Update-Hinweis erkennt Vorabversionen richtig
## 1.3.2 – 2026-12-28

- Das AppImage entfällt. Für Linux gibt es das .deb und das Flatpak, dazu weiterhin den Windows-Installer.
- Flatpak mit aktueller Laufzeit 25.08, die alte bekommt keine Sicherheitsupdates mehr
- Urheberhinweis: Das Programm darf zum privaten Gebrauch genutzt werden.

## 1.3.1 – 2026-12-28

- Öl-Brennwertkessel als Wärmeerzeuger: Heizöltank im Keller (bzw. Erdtank ohne Keller) mit Größe aus dem Jahresbedarf, Füll-, Entlüftungs- und Saugleitung, Schornstein, Kosten und Energiebilanz
- Hinweise zur Biotreppe für neue Öl- und Gasheizungen nach dem Gebäudemodernisierungsgesetz
- Heizöl als eigene Leitungsart (auch in DXF, IFC und im Gewerke-Modus Heizung)

## 1.3.0 – 2026-12-28

- Heizkonzept: Luft- oder Sole-Wärmepumpe (mit Erdsonden), Gas-Brennwert, Pellets (mit Lager und Schornstein) oder Fernwärme; Fußbodenheizung oder Heizkörper je Raum, Heizkörper mit Größe aus der Heizlast
- Heizlast je Raum und Energiebilanz als Überschlag: Wärmeerzeuger-Größe, Jahresbedarf, Strom der Wärmepumpe, PV-Eigenverbrauch mit Batterie, Energiekosten
- Kaminofen und Schornstein mit Mündung über First, Prüfung von Abstand, Zuluft und Verlauf durch die Geschosse
- Dachgeschoss mit Kniestock, Dachfenster und Gauben, Wohnflächenberechnung nach WoFlV
- Gebäudeflügel für L-, U- und T-förmige Häuser mit eigenem Dach und Durchgängen
- Hanghaus: Höhenlage des Hauses, freiliegendes Untergeschoss mit Fenstern und Türen, Garage im Untergeschoss mit Tor, Leitungen folgen dem Gelände
- Gewerke-Modus (Sanitär, Heizung, Elektro, Rohbau, Dach, Tiefbau, Garten, Innenausbau): Darstellung, Listen, Kosten und Exporte nur für ein Gewerk
- Bauzeitenplan, Bautagebuch mit Fotos, Angebote je Gewerk und Budgetvergleich
- L- und U-Treppen mit Podest und Wendeltreppe
- Maßketten in Grundrissen (Öffnungen, Räume, Gesamtmaße) und Raummaße in PDF und DXF
- Eigene Strom- und Netzwerkleitungen zu Steckdosen, Schaltern und Leuchten; Elektro-Symbole im Grundriss ein- und ausblendbar
- Innentüren auch in Gästehaus und Nebengebäuden
- Hinweis auf neue Versionen beim Start (fragt nur GitHub, im Menü Hilfe abschaltbar)
- Windows-Installer (unsigniert) und Flatpak als zusätzliche Downloads
- Fehler behoben: Leitungsführung zum Teich, Beschriftungen von Nebengebäuden im EG-Grundriss
- Intern: Quelltext in Module aufgeteilt, automatische Oberflächentests bei jeder Änderung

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
