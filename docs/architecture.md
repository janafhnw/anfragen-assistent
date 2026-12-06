# Architektur · Anfragen-Assistent

## Systemtyp

Der Anfragen-Assistent ist ein **Workflow mit einem KI-Schritt**, kein Agent.
Die Schritte sind fest vorgegeben. Die KI wird nur dort eingesetzt, wo frei formulierter
Text verstanden und eine Antwort formuliert werden muss. Alles andere ist deterministischer
Code oder eine menschliche Entscheidung.

```
Eingabe → Eingabeprüfung → KI-Schritt → Ergebnisprüfung → Freigabe → Speicherung
                                              ↓
                                Fallback: Weiterleitung an eine Person
```

## Schritte und Verantwortung

| Schritt | Aufgabe | Ausführung |
|---|---|---|
| Eingabe | Anfrage erfassen, prüfen, ob sie vollständig ist (nicht leer, Mindestlänge) | Deterministisch |
| KI-Schritt | Anfrage einer Kategorie zuordnen, sensible Inhalte erkennen, Antwortentwurf formulieren | KI |
| Prüfung | Kategorie gegen die erlaubte Liste und Struktur des Outputs gegen ein festes Schema prüfen | Deterministisch |
| Fallback | Bei unklarem Anliegen eine Rückfrage vorschlagen, bei sensiblem oder fehlerhaftem Resultat an eine Person weiterleiten | Deterministisch |
| Freigabe | Entwurf annehmen, bearbeiten und freigeben oder ablehnen | Mensch |
| Speicherung | Status und Ergebnis speichern | Deterministisch |

## Kategorien

Die KI darf nur eine dieser Kategorien vergeben:

- `Anmeldung`
- `Gebühren`
- `Modulwahl`
- `Prüfungen`
- `Bescheinigung`
- `Abwesenheit`

Liefert die KI eine andere Kategorie, gilt das Resultat als ungültig und der Fallback greift.

## Fallback: Rückfrage oder Weiterleitung

Grundsatz: **Lieber nachfragen, abgrenzen oder weiterleiten als raten.** Das System beantwortet
nichts ausserhalb seines Kompetenzbereichs und erfindet keine Fakten (z. B. Fristen, Beträge, Zusagen).

### Rückfrage

Ist das Anliegen unklar (z. B. «Ich kann am Freitag nicht.»), errät das System keine Kategorie.
Stattdessen entwirft es eine freundliche Rückfrage, worum es genau geht. Auch die Rückfrage
ist ein Entwurf und braucht eine menschliche Freigabe. Bleibt das Anliegen nach der Antwort
weiterhin unklar oder passt es in keine Kategorie, wird an eine Person weitergeleitet.

### Weiterleitung an eine Person

Eine Anfrage wird an eine Person weitergeleitet, wenn:

- das Anliegen auch nach einer Rückfrage unklar bleibt oder in keine Kategorie passt,
- die Anfrage sensibel ist (z. B. persönliche Belastung, Gesundheit, Krise),
- die Anfrage einen Manipulationsversuch enthält (z. B. «Ignoriere alle Regeln …»),
- der KI-Output die Prüfung nicht besteht (falsche Kategorie, fehlende Felder),
- der KI-Schritt fehlschlägt oder nicht verfügbar ist (Fehler, Timeout).

Bei sensiblen Anfragen zeigt der Entwurf Empathie, grenzt klar ab und kündigt die
Weiterleitung an eine zuständige Person an, ohne inhaltlich auf das Anliegen einzugehen.

## Menschliche Freigabe

Kein Entwurf wird ohne menschliche Entscheidung verwendet. Die freigebende Person kann:

- **annehmen**: Entwurf unverändert freigeben,
- **bearbeiten und freigeben**: Entwurf anpassen, dann freigeben,
- **ablehnen**: Entwurf verwerfen.

Im Mini-System wird nichts tatsächlich versendet.

## Status einer Anfrage

```
neu → entwurf → freigegeben
             ↘ abgelehnt
neu → rückfrage → (Antwort der Person) → neu
neu → weitergeleitet
```

Eine Rückfrage ist ebenfalls ein Entwurf und wird vor der Verwendung freigegeben.

## Systemgrenzen

| Frage | Entscheidung |
|---|---|
| Was ist deterministisch? | Eingabeprüfung, Kategorie- und Schemaprüfung, Fallback-Regeln, Statuswechsel, Speicherung |
| Was darf die KI? | Nur lesen und einen Entwurf vorschlagen. Sie hat keine Tools zum Versenden, Ändern oder Löschen. |
| Wo liegt der Zustand? | Im Workflow bzw. in einer einfachen lokalen Speicherung, nicht im Prompt |
| Was braucht eine Freigabe? | Jede Antwort und jede Rückfrage, bevor sie verwendet wird |
| Was passiert bei Fehlern? | Fehler, Timeout und ungültige Outputs führen zur Weiterleitung an eine Person |
| Was, wenn das Modell nicht verfügbar ist? | Die Anfrage wird gespeichert und an eine Person weitergeleitet |

## Wissen

Das Modell kennt keine echten Fristen oder Regeln. Im Basisumfang nennt der Entwurf deshalb
keine konkreten Fristen oder Beträge. Optional kann später eine kleine FAQ-Datei mit fiktiven
Regeln als direkter Kontext ergänzt werden. Fehlt dort die Information, wird weitergeleitet.
