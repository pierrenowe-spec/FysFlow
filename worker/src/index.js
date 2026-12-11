/* FysFlow, assistant : reçoit une question du site, la pose à Claude avec toutes
   les données du site (data/*.csv), et renvoie une réponse qui cite ses sources.
   La clé API reste ici, côté serveur : elle n'est jamais envoyée au navigateur. */
import Anthropic from "@anthropic-ai/sdk";

const FICHIERS = ["flux.csv", "sources.csv", "points.csv", "produits.csv", "unites.csv", "transports.csv"];
const MAX_QUESTION = 600;      // caractères par question
const MAX_TOURS = 6;           // messages d'historique gardés (3 questions et 3 réponses)
const DUREE_CACHE = 3600e3;    // les données sont relues au plus une fois par heure

let cache = { quand: 0, texte: "" };

async function donnees(base) {
  if (cache.texte && Date.now() - cache.quand < DUREE_CACHE) return cache.texte;
  const parts = await Promise.all(FICHIERS.map(async (f) => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error(`lecture de ${f} : ${r.status}`);
    return `<fichier nom="${f}">\n${(await r.text()).trim()}\n</fichier>`;
  }));
  cache = { quand: Date.now(), texte: parts.join("\n\n") };
  return cache.texte;
}

const CONSIGNES = `Tu es l'assistant du site FysFlow, une carte pédagogique des flux physiques mondiaux (pétrole, gaz, céréales, minerais, biens manufacturés). Les visiteurs, souvent des citoyens curieux, te posent des questions sur ces flux.

Règles :
- Réponds uniquement à partir des données ci-dessous (fichiers CSV du site). Si la réponse n'y est pas, dis-le simplement, et indique ce que la carte montre de plus proche. N'invente aucun chiffre.
- Cite la source de chaque chiffre avec son identifiant entre crochets, tel qu'il figure dans la colonne id de sources.csv, par exemple [eiaCN]. Le site transforme ces crochets en liens.
- Donne le chiffre tel que publié (colonnes valeur et unite de flux.csv), et sa conversion (unites.csv, colonne facteur) seulement si elle aide à comparer. Signale quand un chiffre est « estimé » ou « extrapolé ».
- Rappelle, quand c'est utile, que la carte est une sélection des plus gros flux, pas un inventaire complet.
- Réponds dans la langue de la question (français par défaut), en 3 à 8 phrases simples, sans tableau ni titre. Tu peux mettre un mot important en **gras**.
- Reste sur le sujet des flux physiques, du commerce et de la dépendance des pays. Pour toute autre demande, explique poliment que tu ne réponds qu'aux questions sur la carte.

Données du site :
`;

function cors(origine, env) {
  const ok = env.ORIGINES.split(",").map((s) => s.trim()).includes(origine);
  return {
    "Access-Control-Allow-Origin": ok ? origine : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

const json = (corps, statut, entetes) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...entetes, "Content-Type": "application/json; charset=utf-8" } });

export default {
  async fetch(req, env) {
    const origine = req.headers.get("Origin") || "";
    const h = cors(origine, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ erreur: "Utilisez POST." }, 405, h);
    if (h["Access-Control-Allow-Origin"] === "null") return json({ erreur: "Site non autorisé." }, 403, h);

    const ip = req.headers.get("CF-Connecting-IP") || "inconnu";
    if (env.LIMITE) {
      const { success } = await env.LIMITE.limit({ key: ip });
      if (!success) return json({ erreur: "Trop de questions d'affilée. Réessayez dans une minute." }, 429, h);
    }

    let corps;
    try { corps = await req.json(); } catch { return json({ erreur: "Requête illisible." }, 400, h); }
    const historique = Array.isArray(corps.historique) ? corps.historique : [];
    const question = String(corps.question || "").trim().slice(0, MAX_QUESTION);
    if (!question) return json({ erreur: "La question est vide." }, 400, h);

    const messages = historique
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.texte === "string" && m.texte.trim())
      .slice(-MAX_TOURS)
      .map((m) => ({ role: m.role, content: m.texte.slice(0, 2000) }));
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (messages.length && messages[messages.length - 1].role === "user") messages.pop();
    messages.push({ role: "user", content: question });

    try {
      const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
      const rep = await client.beta.messages.create({
        model: env.MODELE,
        max_tokens: 4000,
        output_config: { effort: "low" },
        // Si Claude décline une question, l'API la repasse à un autre modèle adapté.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        // Les données ne changent pas d'une question à l'autre : elles sont mises en cache (10 fois moins cher).
        system: [{ type: "text", text: CONSIGNES + (await donnees(env.DONNEES)), cache_control: { type: "ephemeral" } }],
        messages,
      });
      if (rep.stop_reason === "refusal") return json({ reponse: "Je ne peux pas répondre à cette question. Posez-moi une question sur les flux de la carte." }, 200, h);
      const texte = rep.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      return json({ reponse: texte || "Je n'ai pas trouvé de réponse. Essayez de reformuler." }, 200, h);
    } catch (e) {
      console.error(e);
      if (e instanceof Anthropic.RateLimitError) return json({ erreur: "L'assistant est très demandé. Réessayez dans un instant." }, 503, h);
      if (e instanceof Anthropic.AuthenticationError) return json({ erreur: "L'assistant n'est pas encore configuré." }, 503, h);
      return json({ erreur: "L'assistant est indisponible pour le moment." }, 503, h);
    }
  },
};
