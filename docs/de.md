# Curb

Curb-Energiemonitore: Echtzeitleistung pro Haus und Stromkreis.

## Installation

Schritte: 1. Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen. 2. Suchen Sie **Curb** und klicken Sie auf **Installieren**. 3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie Ihren Curb-**Benutzernamen**, das **Passwort** sowie die von Curb bereitgestellte **API-Client-ID** und das **Client-Secret** ein. Mit **Verbindung testen** prüfen Sie die Angaben; speichern Sie und starten Sie dann die Gerätesuche. Aktualisierungsintervall (mindestens eine Minute) und Schwelle für hohen Verbrauch (Watt) sind optional.

## Verwendung

Jeder Curb-Standort erscheint als Gerät `Curb <Standort>` mit Verbrauch, Erzeugung und Nettoleistung in Watt sowie einer Leistungsmessung pro Stromkreis. Die Werte stammen aus der Curb-Cloud (Internet und Curb-Konto erforderlich; kein lokaler Modus).

## Szenen und Dashboards

- **Auslöser** _Hoher Verbrauch_: wird einmal ausgelöst, wenn der Verbrauch eines Standorts die Schwelle überschreitet (Variablen: Standort, Leistung, Schwelle).
- **Aktion** _Curb-Messwerte aktualisieren_: liest die Cloud sofort, für einen oder alle Standorte (Ausgaben: Standorte, Verbrauch).
- **Widget** _Curb-Leistung_: Verbrauch und Erzeugung live pro Standort, mit Aktualisierungs-Schaltfläche.

## Hilfe

Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-curb/issues).
