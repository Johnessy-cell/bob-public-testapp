# Bob 2.0 openbare testapp

Next.js App Router testapp voor 2 tot 10 zzp'ers met Supabase Auth, database, Row Level Security en Storage uploads.

## Wat zit erin

- Login en registratie via Supabase Auth
- Iedere gebruiker ziet alleen eigen bonnen, facturen en instellingen
- Home met inkomsten, uitgaven, winst, btw en belastingpotje
- Klikbare specificaties voor inkomsten, uitgaven, winst, btw en belastingpotje
- Bon uploaden en factuur uploaden naar Supabase Storage
- Altijd een controlekaart na upload voordat data wordt opgeslagen
- Handmatig bonnen en facturen toevoegen
- BTW-overzicht en IB-overzicht genereren en kopieren
- Bob-chat als placeholder zonder echte AI
- Bob-chat met echte AI zodra `OPENAI_API_KEY` in Vercel staat
- Duidelijke disclaimer dat Bob geen boekhouder of belastingadviseur vervangt

## Lokaal draaien

1. Installeer dependencies:

```bash
npm install
```

2. Maak een Supabase-project aan via [supabase.com](https://supabase.com).

3. Open in Supabase de SQL editor en voer de inhoud van `supabase/schema.sql` uit.

4. Kopieer `.env.example` naar `.env.local`:

```bash
cp .env.example .env.local
```

5. Vul in `.env.local` je Supabase URL en anon key in:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
OPENAI_API_KEY=sk-proj-your-openai-api-key
OPENAI_MODEL=gpt-4.1-mini
```

6. Start lokaal:

```bash
npm run dev
```

De app staat daarna op `http://localhost:3000`.

## Supabase instellen

De SQL in `supabase/schema.sql` maakt:

- `profiles`
- `receipts`
- `invoices`
- RLS policies per ingelogde gebruiker
- Storage buckets `receipts` en `invoices`
- Storage policies waarmee gebruikers alleen bestanden in hun eigen map kunnen gebruiken

Voor een kleine gebruikerstest is e-mailregistratie genoeg. Als je wilt dat testgebruikers direct kunnen inloggen zonder mailbevestiging, zet in Supabase bij Auth de e-mail confirmation tijdelijk uit.

## Deployen naar Vercel

1. Push dit project naar GitHub.
2. Maak in Vercel een nieuw project aan vanaf de repo.
3. Voeg deze environment variables toe in Vercel:

```bash
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
OPENAI_API_KEY
OPENAI_MODEL
```

4. Deploy.
5. Voeg je Vercel-domein toe aan Supabase Auth:

Supabase Dashboard -> Authentication -> URL Configuration

Zet daar:

- Site URL: je Vercel URL
- Redirect URLs: je Vercel URL en eventueel `http://localhost:3000`

Je kunt ook vanaf deze map deployen met `scripts/deploy-vercel.sh`. De eerste keer vraagt Vercel om in te loggen en het project te koppelen.

## Belangrijk voor gebruikerstests

Bob gebruikt nu voorbeeldherkenning na upload. Het bestand wordt echt opgeslagen, maar OCR/AI is bewust nog niet toegevoegd. Laat testers dus controleren of de controlekaart klopt voordat zij opslaan.

Bob vervangt geen boekhouder of belastingadviseur.
