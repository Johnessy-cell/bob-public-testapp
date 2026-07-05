#!/usr/bin/env bash
set -euo pipefail

if [ ! -f ".env.local" ]; then
  echo "Maak eerst .env.local met NEXT_PUBLIC_SUPABASE_URL en NEXT_PUBLIC_SUPABASE_ANON_KEY."
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm is nodig om te deployen."
  exit 1
fi

pnpm install
pnpm build
pnpm dlx vercel --prod
