# Bob 2.0 deploystap

Dit is de korte route om de testapp openbaar te maken.

## 1. Supabase

1. Maak een nieuw Supabase-project.
2. Open de SQL editor.
3. Plak en run de inhoud van `supabase/schema.sql`.
4. Ga naar Authentication -> URL Configuration.
5. Zet later je Vercel URL bij Site URL en Redirect URLs.

Voor snelle gebruikerstests kun je e-mailbevestiging tijdelijk uitzetten bij Authentication -> Providers -> Email.

## 2. Environment variables

Maak lokaal `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://jouw-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=jouw-anon-key
```

Deze twee waarden moeten ook in Vercel staan.

## 3. GitHub en Vercel

1. Zet dit project in een GitHub-repo.
2. Koppel de repo aan Vercel.
3. Vercel herkent Next.js automatisch.
4. Voeg de twee Supabase environment variables toe.
5. Deploy.

## 4. Testcheck

Controleer met twee verschillende accounts:

- Account A ziet alleen eigen bonnen en facturen.
- Account B ziet niets van Account A.
- Bonupload toont eerst een controlekaart.
- Factuurupload toont eerst een controlekaart.
- Inkomsten, uitgaven, winst, btw en belastingpotje zijn klikbaar.
- BTW- en IB-overzicht kunnen worden gegenereerd en gekopieerd.

## Belangrijk

Bob gebruikt nu voorbeeldherkenning na upload. Het bestand wordt echt opgeslagen, maar OCR/AI is nog niet toegevoegd.

Bob vervangt geen boekhouder of belastingadviseur.
