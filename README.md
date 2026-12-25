# Deutsch fürs Lager
App PWA para aprender alemán laboral con cuentas de usuario, progreso en la nube y tutor de IA.

- `public/` la app · `public/config.js` datos públicos de Supabase
- `api/ai.js` backend de IA (verifica la sesión del usuario y limita el uso diario)
- `supabase/schema.sql` tablas y reglas de seguridad (cada usuario solo ve lo suyo)

Variables en Vercel: `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (la Publishable key), `SUPABASE_SERVICE_ROLE_KEY` (la Secret key, secreta), `DAILY_LIMIT` (opcional, por defecto 80 peticiones de IA al día por usuario).
