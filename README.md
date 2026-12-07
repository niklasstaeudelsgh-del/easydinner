# Essensplaner

Wochenplan mit Rezepten, Einkaufsliste und geschätzten Preisen nach Familie, Budget, Supermärkten, Küchengeräten und Ernährung.

## Auf Render bringen
1. Alle Dateien in ein neues GitHub-Repository hochladen (Ordner `public` mit `index.html` behalten).
2. Auf render.com: **New → Web Service** → das Repository wählen.
3. Build Command: `npm install`, Start Command: `npm start`.
4. Unter **Environment** die Variable `ANTHROPIC_API_KEY` mit deinem Key von console.anthropic.com setzen.
5. Deploy. Fertig.

Der Key bleibt auf dem Server und ist im Browser nie sichtbar.
Pro IP sind 10 Plan-Anfragen pro Stunde erlaubt (Kostenschutz, in `server.js` änderbar).

## Lokal testen
```
npm install
ANTHROPIC_API_KEY=sk-... npm start
```
Dann http://localhost:3000 öffnen.

## Hinweis
Preise sind KI-Schätzungen auf Basis üblicher Supermarkt-Preise, keine Live-Preise.
