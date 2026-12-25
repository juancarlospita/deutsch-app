// Función serverless (Vercel). Las claves viven solo aquí, en variables de entorno.
// Proveedor por orden: GEMINI_API_KEY (gratis) -> OPENAI_API_KEY -> ANTHROPIC_API_KEY.
// Se puede forzar con AI_PROVIDER = gemini | openai | anthropic.

async function gemini(prompt) {
  const models = [process.env.GEMINI_MODEL || "gemini-3.5-flash", process.env.GEMINI_FALLBACK || "gemini-3.5-flash-lite"];
  let last = 502;
  for (const model of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        signal: AbortSignal.timeout(22000),
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 2500, responseMimeType: "application/json" },
        }),
      });
      if (r.ok) {
        const d = await r.json();
        const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
        return { text: parts.map((p) => p.text || "").join("") };
      }
      last = r.status;
      console.error("Gemini", model, r.status, (await r.text()).slice(0, 300));
      if (r.status !== 429 && r.status !== 404 && r.status !== 503) break;
    } catch (e) {
      last = 504; // tiempo agotado: probamos el modelo de reserva
      console.error("Gemini", model, "timeout/network", String(e));
    }
  }
  return { status: last };
}

async function openai(prompt) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      max_tokens: 1500,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!r.ok) return { status: r.status };
  const d = await r.json();
  return { text: (d.choices && d.choices[0] && d.choices[0].message.content) || "" };
}

async function anthropic(prompt) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.MODEL || "claude-sonnet-5-5",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!r.ok) return { status: r.status };
  const d = await r.json();
  return { text: (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("") };
}

function pickProvider() {
  const forced = process.env.AI_PROVIDER;
  if (forced) return forced;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

async function authorize(req) {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: svc } = process.env;
  if (!url || !anon || !svc) return { status: 500, error: "config" };
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (!token) return { status: 401, error: "unauthorized" };
  try {
    const u = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    if (!u.ok) return { status: 401, error: "unauthorized" };
    const user = await u.json();
    const day = new Date().toISOString().slice(0, 10);
    const h = { apikey: svc, "content-type": "application/json" }; // la secret key va solo en apikey
    const q = await fetch(`${url}/rest/v1/ai_usage?user_id=eq.${user.id}&day=eq.${day}&select=n`, { headers: h });
    const rows = q.ok ? await q.json() : [];
    const n = (rows[0] && rows[0].n) || 0;
    if (n >= (Number(process.env.DAILY_LIMIT) || 80)) return { status: 429, error: "daily_limit" };
    await fetch(`${url}/rest/v1/ai_usage?on_conflict=user_id,day`, { method: "POST", headers: { ...h, Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ user_id: user.id, day, n: n + 1 }) });
    return {};
  } catch (e) { return { status: 502, error: "network" }; }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });

  const gate = await authorize(req);
  if (gate.status) return res.status(gate.status).json({ error: gate.error });

  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || !prompt || prompt.length > 8000) {
    return res.status(400).json({ error: "bad_prompt" });
  }

  const provider = pickProvider();
  const fn = { gemini, openai, anthropic }[provider];
  if (!fn) return res.status(500).json({ error: "no_provider" });

  try {
    const out = await fn(prompt);
    if (out.status === 429) return res.status(429).json({ error: "rate_limited" });
    if (out.status) return res.status(502).json({ error: "upstream", status: out.status });
    return res.status(200).json({ text: out.text });
  } catch (e) {
    return res.status(502).json({ error: "network" });
  }
};
