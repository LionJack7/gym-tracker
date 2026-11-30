# Gym Tracker

Persönliches Trainingstagebuch fürs Handy (Android, Chrome) als installierbare Web-App (PWA).
Die App arbeitet immer zuerst lokal auf dem Handy (offline-first).

**Online:** https://lionjack7.github.io/gym-tracker/ (GitHub Pages, wird bei jedem Push auf `main` automatisch
aktualisiert). Die Daten werden auf dem Handy gespeichert und automatisch mit dem Sync-Server
https://gym-tracker-dwb.pages.dev (Cloudflare Pages Functions + D1) synchronisiert. Dieselbe App ist auch direkt
unter dieser Cloudflare-Adresse erreichbar. Zusätzlich gibt es unter Einstellungen → „Daten sichern“ ein Backup als Datei.

## Funktionen

- **Training:** Wochenziel „Diese Woche: X/5“ (Montag bis Sonntag), Workouts als Karten, Training starten.
  Großer Timer (läuft auch bei gesperrtem Handy richtig weiter), freie Reihenfolge der Übungen, spontan
  Übungen hinzufügen, Sätze mit Vorausfüllung, „Letztes Mal“, Rekord-Anzeige, Übungen abhaken,
  Bildschirm bleibt an. Jede Eingabe wird sofort lokal gespeichert.
- **Verlauf:** alle Trainings mit Datum, Workout, Dauer und Sätzen; nachträglich bearbeiten oder löschen.
- **Statistiken:** Trainings pro Woche, Trainings diesen Monat, Streak (Wochen mit allen Workouts),
  Kalender-Heatmap, Ø Dauer, Fortschritt pro Übung, persönliche Rekorde, Häufigkeit der Workouts.
- **Einstellungen:** Übungen und Workouts verwalten (umbenennen, hinzufügen, löschen, sortieren),
  Übungstypen, Anzahl Sätze pro Übung, Sync-Status und Sync-Schlüssel.

### Anzahl Sätze

Jede Übung hat eine geplante Satzanzahl (Standard 3, einstellbar 1–10 unter Einstellungen → Übungen).
Im Training steht bei jeder Übung z. B. „2/3“. Ist die Anzahl erreicht, wird die Übung automatisch
abgehakt. Weitere Sätze sind trotzdem möglich (Zusatzsatz).

### Übungstypen

| Typ | Eingabe | Hinweise |
|---|---|---|
| Gewicht + Wiederholungen | kg und Wdh | Standard |
| Gewicht pro Seite (Schalter) | „kg pro Seite“ und Wdh | fürs Volumen wird das Gewicht ×2 gerechnet |
| Körpergewicht | Wdh, Zusatzgewicht optional (leer = 0) | Fortschritt zeigt max. Wdh ohne Zusatzgewicht |
| Wiederholungen | Wdh, Gewicht optional | z. B. Bauchübungen |

## Technik

- React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`
- Lokal: IndexedDB über Dexie.js
- Diagramme: Recharts
- Server: Cloudflare Pages Functions (`functions/api/[[path]].ts`) unter `/api/*`
- Datenbank: Cloudflare D1, Binding `DB`. Die Tabellen legt die Function beim ersten Aufruf selbst an.

### Sync in Kürze

- Beim ersten Start erzeugt die App einen zufälligen Sync-Schlüssel (256 Bit) und speichert ihn lokal.
- Jede Anfrage schickt ihn im Header `X-Sync-Key`. Der Server speichert nur den SHA-256-Hash und liefert
  nur Daten zu diesem Hash. Wer den Schlüssel kennt, sieht die Daten: Behandle ihn wie ein Passwort.
- Jeder Datensatz hat `id` (UUID), `updatedAt` und `deleted` (Soft Delete). Bei Konflikten gewinnt das
  neuere `updatedAt`.
- Sync läuft beim Öffnen der App, nach dem Beenden eines Trainings, wenn das Handy wieder online ist und
  kurz nach Änderungen. Zusätzlich gibt es in den Einstellungen „Jetzt synchronisieren“.
- Laufende Trainings bleiben lokal und werden erst nach „Training beenden“ hochgeladen.
- Ist der Server nicht erreichbar (oder D1 noch nicht eingerichtet), läuft die App normal lokal weiter und
  zeigt in den Einstellungen „Sync nicht verfügbar“.
- Der Service Worker cacht `/api/*` nie.

#### API

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/health` | `{"ok":true}`, wenn die Datenbank verfügbar ist, sonst 503 |
| POST | `/api/push` | bis zu 40 geänderte Datensätze hochladen |
| GET | `/api/pull?since=N` | alle Änderungen seit Cursor `N` |

## Lokal entwickeln

```bash
npm install
```

```bash
npm run dev
```

Ohne Cloudflare-Umgebung läuft die App lokal, der Sync zeigt dann „Sync nicht verfügbar“.
Weitere Befehle: `npm run build` (Typprüfung und Build nach `dist/`), `npm run typecheck`.

## Veröffentlichung auf GitHub Pages (aktuell aktiv)

Der Workflow `.github/workflows/pages.yml` baut die App bei jedem Push auf `main` mit
`BASE_PATH=/gym-tracker/` und `VITE_API_URL=https://gym-tracker-dwb.pages.dev` und veröffentlicht sie auf
GitHub Pages. Die App synchronisiert dann über die API auf Cloudflare (CORS ist dort freigeschaltet).
Mit `VITE_SYNC=off` statt `VITE_API_URL` lässt sich der Sync abschalten (nur lokal speichern + Backup).
Die App bittet Chrome außerdem um dauerhaften Speicher, damit die Daten nicht automatisch gelöscht werden.

## Deployment auf Cloudflare mit Sync (ohne Kommandozeile, bereits eingerichtet)

Alles passiert im Browser im [Cloudflare-Dashboard](https://dash.cloudflare.com). Der kostenlose Plan reicht.

### 1. Pages-Projekt erstellen und mit GitHub verbinden

1. Links **Workers & Pages** öffnen, dann **Erstellen** (Create application).
2. Den Reiter **Pages** wählen und **Mit Git verbinden** bzw. **Import an existing Git repository**.
   (Zeigt Cloudflare zuerst nur Workers an, unten auf „Looking to deploy Pages? Get started“ klicken.)
3. GitHub-Konto verbinden und dieses Repository auswählen.
4. Build-Einstellungen:
   - **Produktionszweig:** `main`
   - **Framework-Voreinstellung:** `None` (oder „React (Vite)“)
   - **Build-Befehl:** `npm run build`
   - **Build-Ausgabeverzeichnis:** `dist`
   - **Stammverzeichnis:** leer lassen
5. **Speichern und bereitstellen**. Nach ein bis zwei Minuten ist die App unter `https://<projektname>.pages.dev`
   erreichbar. Der Ordner `functions/` wird automatisch als API erkannt.

Ab jetzt wird jeder Push auf `main` automatisch deployt. Die Node-Version kommt aus `.nvmrc` (22).

### 2. D1-Datenbank erstellen und als Binding `DB` eintragen

1. Links **Storage & Databases** → **D1 SQL Database** → **Datenbank erstellen**.
   Name z. B. `gym-tracker`, Standort automatisch → **Erstellen**. Tabellen musst du nicht anlegen.
2. Zurück zu **Workers & Pages** → dein Pages-Projekt → **Einstellungen** (Settings) → **Bindungen** (Bindings).
3. **Hinzufügen** → **D1-Datenbank**:
   - **Variablenname:** `DB` (genau so, in Großbuchstaben)
   - **D1-Datenbank:** `gym-tracker`
4. **Speichern**. Falls es getrennte Einstellungen für „Production“ und „Preview“ gibt, das Binding
   mindestens bei **Production** eintragen.

### 3. Neu deployen und Sync prüfen

1. Im Pages-Projekt → **Bereitstellungen** (Deployments) → bei der obersten Produktions-Bereitstellung
   über das Menü **⋯** → **Bereitstellung wiederholen** (Retry deployment).
   Bindings gelten erst ab dem nächsten Deployment.
2. Im Browser `https://<projektname>.pages.dev/api/health` öffnen. Erwartet: `{"ok":true}`.
   Kommt `Datenbank nicht eingerichtet`, fehlt das Binding oder heißt nicht genau `DB`.
3. Die App öffnen → **Einstellungen** → **Jetzt synchronisieren**. Es sollte „Synchronisiert“ und
   „Zuletzt synchronisiert: heute, …“ erscheinen.

Optional zum Gegentest: Im Cloudflare-Dashboard bei der D1-Datenbank unter **Konsole** (Console)
`SELECT tbl, COUNT(*) FROM records GROUP BY tbl;` ausführen. Du siehst Übungen, Workouts und Trainings.

### 4. Auf dem Android-Handy installieren

1. In **Chrome** `https://<projektname>.pages.dev` öffnen.
2. Oben rechts **⋮** → **Zum Startbildschirm hinzufügen** (oder **App installieren**) → **Installieren**.
3. Die App startet ab jetzt vom Startbildschirm im Vollbild und funktioniert auch ohne Internet.

### Zweites Gerät verbinden

Auf dem ersten Gerät: **Einstellungen** → **Sync-Schlüssel** → **Kopieren**.
Auf dem zweiten Gerät: **Einstellungen** → **Schlüssel von anderem Gerät eingeben** → einfügen →
**Übernehmen und Daten laden**. Die lokalen Daten des zweiten Geräts werden dabei durch die Daten des
Schlüssels ersetzt.

**Wichtig:** Notiere den Schlüssel an einem sicheren Ort (z. B. Passwortmanager). Ohne ihn kommst du bei
einem neuen Handy nicht an deine Daten auf dem Server.

## Fehlerbehebung

- **„Sync nicht verfügbar: Datenbank nicht eingerichtet“:** Binding `DB` fehlt oder es wurde danach
  nicht neu deployt (Schritt 2 und 3).
- **„Sync nicht verfügbar: Offline“:** Das Handy hat kein Internet. Die App synchronisiert automatisch,
  sobald es wieder online ist.
- **Neue Version wird nicht angezeigt:** App einmal komplett schließen und neu öffnen. Updates werden
  automatisch geladen.
- **Keine `wrangler.toml` anlegen:** Sonst übernimmt Cloudflare die Bindings aus der Datei statt aus
  dem Dashboard.

## Projektstruktur

```
functions/api/[[path]].ts   Sync-API (Pages Function, D1)
public/                     Icons, _headers
src/db/                     Datenmodell (Dexie), Startdaten, Änderungsfunktionen
src/sync/                   Sync-Schlüssel, API-Client, Sync-Logik
src/lib/                    Formatierung, Datum, Rekorde, Statistiken
src/components/             UI-Bausteine, Diagramme
src/pages/                  Seiten (Training, Verlauf, Statistiken, Einstellungen)
```
