# Publikimi Live i AlEng (Vercel + Supabase)

## 1. Vendosja në Vercel
1. Hap [Vercel Dashboard](https://vercel.com/new) dhe importo depon `whatsthatbrother/aleng`.
2. Te **Root Directory**, zgjidh `apps/web` (Framework Preset: `Next.js`).
3. Te **Environment Variables**, shto variablat nga `apps/web/.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_BASE_PATH` — lëre bosh (`""`) nëse aplikacioni hapet te domain-i kryesor `https://your-app.vercel.app`, ose `/aleng` nëse montohet nën nën-rrugë.
   - *(Opsionale)* `GEMINI_API_KEY` ose `OPENAI_API_KEY` për vlerësim live të AI Tutor në `/api/ai/tutor` (pa to përdoret tutori lokal deterministik falas).
4. Kliko **Deploy**.

## 2. Konfigurimi i Supabase Auth
1. Hap projektin tënd në **Supabase Dashboard -> Authentication -> URL Configuration**.
2. Vendos **Site URL** të domain-it tënd në Vercel (p.sh. `https://aleng.vercel.app`).
3. Shto te **Redirect URLs**:
   - `https://aleng.vercel.app/auth/callback` (nëse `NEXT_PUBLIC_BASE_PATH=""`)
   - ose `https://aleng.vercel.app/aleng/auth/callback` (nëse `NEXT_PUBLIC_BASE_PATH="/aleng"`).

## 3. Seed-i i detyrueshëm i databazës pas ndryshimeve të përmbajtjes
Pas çdo ndryshimi në skedarët JSON të kurrikulës (`packages/content/courses/en-for-sq/**`), ekzekuto **detyrimisht** komandën e mëposhtme për të sinkronizuar tabelat `units`, `lessons` dhe `tests` në Supabase (përndryshe ruajtja e progresit në `complete_lesson` ose provime do të dështojë me `Lesson not found`):
```bash
pnpm db:seed
```

## 4. Verifikimi pas publikimit & PWA
- Hap `/learn`, `/exams`, `/leagues`, dhe `/placement` në telefon për të kontrolluar sesionin dhe Light/Dark Mode.
- Kontrollo `manifest.webmanifest` që aplikacioni të instalohet si PWA (**Add to Home Screen** në iOS / Android).
