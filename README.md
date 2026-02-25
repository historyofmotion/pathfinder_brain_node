
# Pathfinder Brain

This repository can run as a normal local Vite app outside Codex.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create local env config:
   ```bash
   cp .env.example .env.local
   ```
3. Update `.env.local` with your Supabase values:
   - `VITE_SUPABASE_PROJECT_ID`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_FUNCTION_NAME` (edge function name, defaults to `make-server-091c8fd9`)
4. Start locally:
   ```bash
   npm run dev
   ```

## Build

```bash
npm run build
```

If the Supabase backend is unavailable, the app falls back to offline mode in the UI.
  
