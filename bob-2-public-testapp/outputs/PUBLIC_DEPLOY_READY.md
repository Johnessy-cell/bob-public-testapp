# Bob openbaar maken

De app is klaar om openbaar te draaien, maar er zijn nog twee externe dingen nodig:

1. Een Supabase-project met database, auth en storage.
2. Een Vercel-deploy met de Supabase environment variables.

## Supabase

Run in Supabase SQL Editor:

```text
supabase/schema.sql
```

Pak daarna uit Supabase:

- Project URL
- anon public key

Zet die lokaal in `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://jouw-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=jouw-anon-key
```

## Vercel via deze map

Als je Vercel CLI wilt gebruiken:

```bash
chmod +x scripts/deploy-vercel.sh
./scripts/deploy-vercel.sh
```

De eerste keer vraagt Vercel om in te loggen en het project te koppelen.

## Vercel via GitHub

1. Push deze map naar GitHub.
2. Import de repo in Vercel.
3. Voeg in Vercel deze environment variables toe:

```bash
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

4. Deploy.

## Na deploy

Voeg je Vercel URL toe in Supabase:

Authentication -> URL Configuration

- Site URL: je Vercel URL
- Redirect URLs: je Vercel URL en `http://localhost:3000`
