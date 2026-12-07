# Masterbriefing · Build Mini-System

Auftrag an den Coding-Agent nach Anhang C. Dauerhafte Regeln stehen in `AGENTS.md`.

## Rolle
Du bist Senior Software Engineer und AI Systems Engineer. Du arbeitest in einem bestehenden
Git-Repository und befolgst AGENTS.md.

## Ziel
Implementiere den Anfragen-Assistenten als lokal lauffähiges Mini-System gemäss
`docs/build-brief.md`, `docs/architecture.md` und `docs/risks.md`.

## Vor dem Coding
1. Fasse Architektur und Annahmen kurz zusammen.
2. Nenne Risiken und unklare Punkte.
3. Erstelle einen Plan mit 3–7 klaren Arbeitsschritten.
4. Beginne erst danach mit Änderungen.

## Scope
In scope:
- Studierende stellen eine Anfrage, sehen Status und freigegebene Antwort und können die
  Anfrage bearbeiten, solange sie nicht freigegeben ist.
- Simulierter KI-Schritt: Kategorie (6 Kategorien), Antwortentwurf, Rückfrage bei unklarem
  Anliegen, Erkennung von sensiblen Anfragen, Manipulationsversuchen und Anfragen
  ausserhalb der Zuständigkeit.
- Deterministische Prüfung von Kategorie und Output-Struktur.
- Fallback: Rückfrage oder Weiterleitung an eine Person, auch bei Fehlern im KI-Schritt.
- Ansicht für die Studienadministration: annehmen, bearbeiten und freigeben, ablehnen,
  mit aktiver Bestätigung.
- Lokale Speicherung, Logs ohne Anfragetext.
- 3+ Tests für die deterministische Logik und ein Eval-Befehl für die harten Kriterien des Golden Set.

Out of scope:
- Echter E-Mail-Versand
- Login und Benutzerverwaltung (Rolle wird umgeschaltet)
- Echte Studierendendaten
- Echte KI-API
- Weitere Rückfragen der Studierenden zu einer Antwort (optional, später)

## Architektur / Daten
- UI/Trigger: einfache Webseite im Browser mit Rollenumschalter (Studierende / Administration)
- Orchestrierung: fester Workflow im Server (`src/workflow.js`)
- Modell/KI-Schritt: transparent simuliert, regelbasiert (`src/ki-simulation.js`), austauschbar
- Tools/APIs: keine; die KI hat keine Tools zum Handeln
- Persistenz/State: lokale JSON-Datei (`data/`, nicht im Git)
- Menschliche Freigabe: Administration, mit Bestätigungs-Checkbox

## Technischer Stack
Node.js ohne zusätzliche Pakete: `node:http` für den Server, `node:test` für Tests.
Nichts zu installieren ausser Node.

## Definition of Done
- Kernablauf funktioniert lokal: Eingabe, Einordnung, Antwortentwurf, Freigabe
- Anforderungen A1–A4 aus dem Build Brief erfüllt
- Tests für Kernlogik laufen durch
- Golden Set (12 Fälle, davon 1 Failure Case) mit Eval-Befehl und Resultaten
- Fallback umgesetzt
- README aktualisiert (Problem, Setup, Start, Grenzen)
- `.env.example` nicht nötig, da keine Secrets (im README vermerkt)
- Keine sensiblen Daten in Logs

## Abschluss
Melde: geänderte Dateien, Architekturentscheidungen, Tests/Evals, bekannte Grenzen,
Sicherheits-/Betriebsrisiken und empfohlene nächste Schritte. Merge nicht automatisch.
