# Publikimi Live i AlEng (Vercel + Supabase)

Ky udhëzues përmban listën e saktë hap pas hapi për publikimin e sigurt në prodhim (Supabase + Vercel) pas ndryshimeve të reja të provimeve, përmbajtjes dhe zërit AI (TTS).

---

## 1. Migrimet e detyrueshme në Supabase (me radhë)

Para se të publikosh kodin e ri në Vercel (ose menjëherë para rihapjes për përdoruesit), apliko migrimet e reja shtesë në **Supabase Dashboard → SQL Editor** (ose me `psql "$DATABASE_URL" -f ...`) **pikërisht në këtë rend**:

1. **`packages/db/drizzle/0004_exam_sessions_and_24h_cooldown.sql`**
   - Krijon tabelën `public.exam_sessions` (me RLS) dhe përditëson RPC-në `submit_exam_attempt` (`service_role` only) me bllokim `FOR UPDATE` dhe pritje të detyrueshme 24-orëshe pas çdo tentative të dështuar.
2. **`packages/db/drizzle/0005_tts_usage_and_storage.sql`**
   - Krijon tabelën `public.tts_usage`, RPC-në `consume_tts_quota` (`service_role` only, kufi 60 kërkesa/orë) dhe bucket-in e Storage `tts-audio`.
3. **`packages/db/drizzle/0006_tts_audio_public_mp3.sql`**
   - E bën bucket-in `tts-audio` publik vetëm për lexim CDN (`public = true`) për skedarë `audio/mpeg` (MP3) / `audio/ogg` / `audio/opus` / `audio/wav` (max 5 MB); shkrimet mbeten vetëm për `service_role`.

*(Nëse po ngre një projekt të ri Supabase nga zero, apliko më parë me radhë edhe `0000`, `0001`, `0002`, `0003` nga `packages/db/drizzle/`.)*

### Aplikimi me CLI (`psql`)
```bash
psql "$DATABASE_URL" -f packages/db/drizzle/0004_exam_sessions_and_24h_cooldown.sql
psql "$DATABASE_URL" -f packages/db/drizzle/0005_tts_usage_and_storage.sql
psql "$DATABASE_URL" -f packages/db/drizzle/0006_tts_audio_public_mp3.sql
```

### Ose në Supabase SQL Editor
1. Hap projektin në **Supabase Dashboard → SQL Editor → New query**.
2. Kopjo dhe ekzekuto (`Run`) përmbajtjen e `0004_exam_sessions_and_24h_cooldown.sql`, verifiko `Success`.
3. Përsërit të njëjtin hap për `0005_tts_usage_and_storage.sql`, pastaj për `0006_tts_audio_public_mp3.sql`.

---

## 2. Seed-i i kurrikulës në databazën e prodhimit (`pnpm db:seed`)

Pas çdo ndryshimi në skedarët JSON të kurrikulës (`packages/content/courses/en-for-sq/**`), ekzekuto **detyrimisht** seed-in me `DATABASE_URL` të prodhimit (Direct/Session Pooler URL nga **Supabase → Project Settings → Database**), që tabelat `levels`, `units`, `lessons`, `exercises`, `tests` dhe modulet e praktikës të jenë të sinkronizuara (përndryshe `complete_lesson` ose provimet dështojnë me `Lesson not found` / `Test not found`):

```bash
# Bash / macOS / Linux
DATABASE_URL="postgresql://postgres.<ref>:<password>@<host>:5432/postgres" pnpm db:seed

# Windows PowerShell
$env:DATABASE_URL="postgresql://postgres.<ref>:<password>@<host>:5432/postgres"; pnpm db:seed; Remove-Item Env:DATABASE_URL
```

Verifiko në terminal mesazhin: `Seed completed successfully` (`6` nivele, `72` njësi, `432` mësime, `4224` ushtrime, `7` teste).

---

## 3. Variablat e mjedisit në Vercel

Hap **Vercel Dashboard → Project (`aleng`) → Settings → Environment Variables** (Root Directory: `apps/web`, Framework: `Next.js`) dhe sigurohu që këto variabla janë vendosur për **Production** (dhe Preview sipas nevojës):

| Variabla | Lloji | Roli |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Config | URL e projektit Supabase (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config | Çelësi publik publishable i Supabase (`sb_publishable_...`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Config | Çelësi publik anon i Supabase (rezervë/kompatibilitet). |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | **E detyrueshme.** Përdoret vetëm në server (`server-only`) për RPC-të e sigurta (`complete_lesson`, `submit_exam_attempt`, `consume_tts_quota`) dhe Storage TTS. Pa të, `/api/ai/tts` kthen `503`. |
| `GEMINI_API_KEY` | **Secret** | **E detyrueshme për zërin AI & AI Tutor.** Gjeneron audio TTS (MP3) dhe vlerësimin e AI Tutor. *(Opsionale: `OPENAI_API_KEY` si rezervë për AI Tutor.)* |
| `NEXT_PUBLIC_SITE_URL` | Config | Domain-i kanonik i prodhimit pa `/` në fund (p.sh. `https://aleng-roan.vercel.app`), përdoret te `robots.ts` dhe `sitemap.ts`. |
| `NEXT_PUBLIC_BASE_PATH` | Config | Lëre bosh (`""`) kur aplikacioni hapet në domain-in kryesor `https://aleng-roan.vercel.app`, ose `/aleng` vetëm nëse montohet nën nën-rrugë. |

### Konfigurimi i Supabase Auth (URL Configuration)
1. Te **Supabase Dashboard → Authentication → URL Configuration**, vendos **Site URL** të domain-it tënd në Vercel (p.sh. `https://aleng-roan.vercel.app`).
2. Te **Redirect URLs**, shto `https://aleng-roan.vercel.app/auth/callback` (ose `.../aleng/auth/callback` nëse përdor `NEXT_PUBLIC_BASE_PATH="/aleng"`).

---

## 4. Paragjenerimi i audios MP3 për A1 dhe A2

Pasi të jetë aplikuar migrimi `0006` dhe të jenë vendosur çelësat (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) në mjedisin nga ku ekzekuton skriptin, paragjenero audiot e kurrikulës në formatin `audio/mpeg` (`.mp3`) në bucket-in `tts-audio`:

```bash
# Kontroll paraprak pa thirrur Gemini (verifikon numrin e teksteve):
pnpm audio:pregenerate -- --level A1 --dry-run
pnpm audio:pregenerate -- --level A2 --dry-run

# Gjenerimi real dhe ruajtja në Supabase Storage (A1: ~1 451 tekste, A2: ~1 517 tekste):
pnpm audio:pregenerate -- --level A1
pnpm audio:pregenerate -- --level A2
```

*(Skripti kapërcen automatikisht skedarët që ekzistojnë tashmë në `tts-audio`, kështu që mund të riniset pa kosto dyfishe nëse ndërpritet.)*

---

## 5. Lista e testeve pas publikimit (Post-Deploy Verification)

Pasi Vercel të përfundojë build-in nga `main` (status **Ready**), verifiko këto 5 pika në prodhim:

1. **Provimi final — dështimi nuk zbulon asnjë përgjigje:**
   - Hyr me një llogari testuese, hap `/exams/a1`, zgjidh opsione të gabuara qëllimisht dhe dorëzo provimin.
   - Verifiko në UI dhe në tab-in **Network** (DevTools) se kur `passed === false` kthehen vetëm `perSkillScores` dhe `weakestSkill` — **asnjë** `correct`, `correctIndex`, `pickedIndex` apo çelës pyetjesh nuk shfaqet.
2. **Provimi final — pritja 24-orëshe refuzohet në server:**
   - Menjëherë pas tentativës së dështuar, provo të rinisësh ose të dorëzosh një tentativë të dytë në `/exams/a1` (edhe me 2 skeda paralele).
   - Verifiko se serveri e refuzon brenda 24 orëve me mesazhin e pritjes (bllokuar në RPC me `FOR UPDATE`).
3. **TTS (`/api/ai/tts`) — mbrojtja `401` pa login dhe shërbimi nga Storage:**
   - Pa cookies sesioni (dritare Incognito ose `curl`), dërgo kërkesë te endpoint-i:
     ```bash
     curl -i -X POST https://aleng-roan.vercel.app/api/ai/tts \
       -H "Content-Type: application/json" \
       -d '{"text":"Hello","accent":"US","voice":"female"}'
     ```
   - Duhet të kthejë **`HTTP 401 Unauthorized`**.
   - Si përdorues i loguar, kliko butonin e zërit te një fjalë A1: përgjigjja kthen JSON `{ "url": "https://<ref>.supabase.co/storage/v1/object/public/tts-audio/...mp3", "cache": "HIT" | "MISS" }` dhe riprodhimi i dytë shërbehet me `X-TTS-Cache: HIT` direkt nga Storage CDN pa thirrur Gemini.
4. **Mësimi A1 — ruajtja e progresit në databazë (`savedToCloud: true`):**
   - Si përdorues i loguar, përfundo një mësim A1 (p.sh. `a1-u01-l01-vocab`).
   - Verifiko në DevTools (**Network** → përgjigjja e Server Action `completeLessonAction`) se kthen `savedToCloud: true`, rritet XP-ja dhe pas rifreskimit të faqes (`/learn`) mësimi mbetet i shënuar si i përfunduar.
5. **SEO, Biblioteka publike & PWA:**
   - Në Incognito (pa login), hap `/library`, `/robots.txt`, `/sitemap.xml` dhe `/manifest.webmanifest` — të gjitha hapen me `200 OK`, ndërsa `/learn` dhe `/exams` ridrejtojnë te `/login`.
