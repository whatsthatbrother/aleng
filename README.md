# AlEng (`/aleng`)

Platforma moderne për mësimin e gjuhës angleze, e dizajnuar ekskluzivisht për shqipfolësit — nga niveli zero (**A1**) deri në rrjedhshmëri të plotë (**C2**).

## Çfarë përfshin AlEng?

- **Structured Path (A1 → C2):** Kurs hap pas hapi me njësi dhe mësime të shkurtra (3–5 minuta).
- **Fjalori me SRS (FSRS):** Përsëritje inteligjente me shqiptim nativ US & UK.
- **Gramatikë kontrastive:** Shpjegime në shqip me fokus te gabimet tipike të shqipfolësve (p.sh. lënia e përemrit, nyjat `a/an/the`, *false friends*, rendi i fjalëve).
- **Fraza reale:** Shprehje të përditshme të rrugës dhe punës.
- **Dëgjim, Shqiptim, Speaking me AI, Lexim & Shkrim** (sipas fazave të zhvillimit).

---

## Struktura e Monorepos

```
aleng/
├─ apps/
│  └─ web/               # Aplikacioni Next.js (App Router, Tailwind v4, shadcn/ui, basePath: /aleng)
├─ packages/
│  ├─ content/           # Përmbajtja JSON e kurseve (Content as Code) + skemat Zod + validator
│  ├─ db/                # Skema Drizzle ORM (PostgreSQL/Supabase) + migrimet SQL
│  └─ core/              # Logjika e pastër: FSRS (ts-fsrs), XP, streak, unlock, graders
└─ .github/workflows/    # CI automatik (lint, typecheck, test, content:validate, build)
```

---

## Si të niset lokalisht (Setup)

1. **Instalo pnpm** (nëse nuk e ke):
   ```bash
   npm install -g pnpm
   ```
2. **Instalo varësitë:**
   ```bash
   pnpm install
   ```
3. **Konfiguro variablat e mjedisit:**
   Kopjo `.env.example` te `apps/web/.env.local` (dhe/ose `.env.local` në root) dhe plotëso çelësat kur të lidhësh Supabase/Azure/Gemini.
   ```bash
   cp .env.example apps/web/.env.local
   ```
4. **Nis serverin e zhvillimit:**
   ```bash
   pnpm dev
   ```
   Pastaj hap në shfletues: **http://localhost:3000/aleng**

---

## Komandat kryesore (Scripts)

| Komanda | Përshkrimi |
|---|---|
| `pnpm dev` | Nis ambientin e zhvillimit |
| `pnpm typecheck` | Kontrollon tipet TypeScript në të gjitha paketat |
| `pnpm lint` | Kontrollon kodin me ESLint |
| `pnpm test` | Ekzekuton testet njësi me Vitest (`@aleng/core`) |
| `pnpm content:validate` | Valido çdo JSON të kursit kundrejt skemave Zod |
| `pnpm db:generate` | Gjeneron migrimet SQL me Drizzle Kit |
| `pnpm build` | Ndërton aplikacionin për prodhim |

---

## Si të shtosh një mësim të ri?

1. Krijo skedarin JSON në dosjen e njësisë, p.sh.:
   `packages/content/courses/en-for-sq/A1/unit-01-hello/lessons/04-listening.json`
2. Shto `id`-në e mësimit te lista `lessonIds` në `unit.json`.
3. Ekzekuto:
   ```bash
   pnpm content:validate
   ```
   Nëse ka ndonjë gabim në strukturë ose ID të dyfishtë, skripti e ndalon dhe e tregon saktë ku është problemi.

---

## Roadmap-i me Faza

- **Faza 0 — Themelet:** Monorepo, design system, skemat Zod, Drizzle DB, logjika bazë (`@aleng/core`), CI/CD. *(Përfunduar)*
- **Faza 1 — Core MVP:** Auth, onboarding, Lesson Player me 8 lloje ushtrimesh, SRS ditor (FSRS), XP & streaks, A1 i plotë (12 njësi).
- **Faza 2 — Audio, Lexim & Shqiptim:** Dialogje me transkript interaktiv, tap-to-translate, Azure Pronunciation Assessment.
- **Faza 3 — AI Tutor:** Speaking në kohë reale (Gemini Live), korrigjime shkrimi, shpjegimi "Pse gabova?" në shqip.
- **Faza 4 — Gamification & Tracking:** Liga javore, daily quests, arritje, radar i 4 aftësive, provime niveli & certifikatë PDF.
- **Faza 5 — Shkallëzimi:** Admin CMS, A2 → C2, aplikacione mobile me Capacitor, njoftime push & monetizim.
- **Faza 6 — Optimizimi:** A/B testing, modalitet offline i plotë, kurse të specializuara.

---

## English Summary

**AlEng** is a full-stack English learning platform built exclusively for Albanian speakers (CEFR A1 → C2). It uses a Turborepo + pnpm monorepo with Next.js (App Router, `basePath: /aleng`), Tailwind CSS v4, shadcn/ui, Drizzle ORM (PostgreSQL/Supabase), Zod-validated JSON curriculum ("Content as Code"), and `ts-fsrs` for spaced repetition.
