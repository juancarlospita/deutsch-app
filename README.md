# Deutsch fürs Lager

App PWA para aprender alemán laboral (logística, Alemania), con tutor de IA.

## Estructura
- `public/` la app (se instala en el móvil)
- `api/ai.js` backend: llama a la IA con la clave guardada en el servidor

## Variables de entorno (Vercel → Settings → Environment Variables)
- `APP_CODE`: un código que inventes; la app te lo pide una vez
- `GEMINI_API_KEY`: clave gratis de https://aistudio.google.com/apikey (opción recomendada)
- `GEMINI_MODEL` (opcional, por defecto `gemini-3.5-flash`) y `GEMINI_FALLBACK` (por defecto `gemini-3.5-flash-lite`)
- Alternativas: `OPENAI_API_KEY` (+ `OPENAI_MODEL`) o `ANTHROPIC_API_KEY`
- `AI_PROVIDER` (opcional): fuerza `gemini`, `openai` o `anthropic`
