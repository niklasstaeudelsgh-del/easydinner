const express = require("express");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "50kb" }));
app.use(express.static(path.join(__dirname, "public")));

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const MAX_PER_HOUR = 10;
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= MAX_PER_HOUR) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

const list = (a) => (Array.isArray(a) && a.length ? a.slice(0, 30).map(String).join(", ") : "keine");
const num = (v, min, max, d) => Math.min(max, Math.max(min, parseInt(v, 10) || d));

function buildPrompt(b) {
  const adults = num(b.adults, 1, 8, 2);
  const kids = num(b.kids, 0, 8, 0);
  const budget = num(b.budget, 10, 1000, 100);
  const days = num(b.days, 1, 7, 7);
  return `Du bist ein Ernährungs- und Einkaufsplaner für Deutschland.
Erstelle einen Plan für ${days} Tage (ein Hauptgericht pro Tag).

Haushalt: ${adults} Erwachsene, ${kids} Kinder
Wochenbudget für Lebensmittel: ${budget} EUR
Supermärkte: ${list(b.markets)}
Küchengeräte: ${list(b.appliances)}
Ernährungsform: ${String(b.diet || "alles").slice(0, 40)}
Allergien (strikt vermeiden): ${list(b.allergies)}
Mag nicht: ${list(b.dislikes)}

Regeln:
- Rezepte alltagstauglich, nur mit den genannten Küchengeräten machbar, abwechslungsreich.
- Zutaten über die Tage hinweg klug mehrfach nutzen, um Kosten und Reste zu senken.
- Preise in EUR sind Schätzungen üblicher Preise in den gewählten Supermärkten (Discounter günstiger als Rewe/Edeka). Kaufe pro Zutat die Packungsgröße, die man real kaufen muss.
- Gesamtkosten der Einkaufsliste sollen das Budget möglichst nicht überschreiten.
- Allergene und "mag nicht" dürfen in keiner Zutat vorkommen.

Antworte NUR mit JSON, ohne Text davor oder danach, in genau diesem Format:
{"days":[{"day":"Montag","title":"...","minutes":30,"appliance":"Herd","summary":"1 Satz","steps":["kurzer Schritt","..."]}],
"shopping":[{"item":"Nudeln 500 g","category":"Trockenware","market":"Aldi","price":0.99}],
"total":0.0,"tip":"1 Satz Spartipp"}
Maximal 5 kurze Schritte pro Rezept.`;
}

app.post("/api/plan", async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "ANTHROPIC_API_KEY ist auf dem Server nicht gesetzt." });
  }
  if (limited(req.ip)) {
    return res.status(429).json({ error: "Zu viele Anfragen. Bitte in einer Stunde erneut versuchen." });
  }
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 6000,
        messages: [{ role: "user", content: buildPrompt(req.body || {}) }],
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error("Anthropic error", data);
      return res.status(502).json({ error: "Die KI ist gerade nicht erreichbar." });
    }
    const text = (data.content || []).map((c) => c.text || "").join("");
    const plan = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    res.json(plan);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Der Plan konnte nicht erstellt werden. Bitte noch einmal versuchen." });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log("Läuft auf Port " + port));
