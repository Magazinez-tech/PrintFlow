# PrintFlow AI Studio

เริ่มพัฒนาตาม [Blueprint V5.1](PrintFlow_AI_Studio_V5.md) ซึ่งปรับจาก V5.0 — งานรอบแรกและการปรับแนวทาง AI วันที่ 1 ธันวาคม 2026 (Asia/Bangkok)

**สถานะ: Local Foundation + Graphic Editor เริ่มต้น ยังไม่ใช่ระบบ Production และยังไม่ผ่านทุกเกณฑ์ของระยะ 0–2**

## เริ่มใช้งานบนเครื่องนี้

ดับเบิลคลิก `start.command` หรือรันจาก Terminal:

```bash
./start.command
```

เปิด **http://127.0.0.1:5173/** แล้วเลือก **สร้างโครงการ** → ใส่ชื่อ/ขนาด (ซม.) → เพิ่มข้อความหรือรูปทรง → **บันทึกงาน** หรือส่งออก **SVG / PNG**

มี Node.js 24.23.0 ที่ดาวน์โหลดจาก nodejs.org และตรวจ SHA-256 แล้วอยู่ใน `.tools/node` ของเครื่องนี้ ไม่ได้ติดตั้งทั่วเครื่อง และไม่เก็บใน source control

เครื่องอื่นใช้ Node.js 24 LTS หรือเวอร์ชันที่รองรับ `>=22.12.0`:

```bash
npm ci
npm run dev
```

หาก Terminal เครื่องนี้ยังไม่รู้จัก `npm` ให้ตั้ง PATH เฉพาะ Terminal ปัจจุบัน:

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
```

## สิ่งที่มีในรอบนี้

- React + Vite + TypeScript, Tailwind CSS และ Button ตามรูปแบบ shadcn/ui
- หน้า workspace ภาษาไทยและสถานะทั้ง 4 สตูดิโอ ไม่มีโครงการตัวอย่างแอบอ้างเป็นงานจริง
- สร้าง/ค้นหา/เรียงลำดับ/เปลี่ยนชื่อ/ทำสำเนา/ลบโครงการ
- Fabric.js: ข้อความ สี่เหลี่ยม วงกลม ลาก/ปรับขนาด/หมุน ปรับสีพื้นหลังและวัตถุ ย้อนกลับ/ทำซ้ำ สูงสุด 50 สถานะ
- **หน่วยวัดหลักคือเซนติเมตร (ซม.)**: ขนาดชิ้นงาน 1–100 ซม. ต่อด้าน เก็บทศนิยม 2 ตำแหน่ง; ผืนผ้าใบวาดที่สเกลคงที่ 96 DPI (1 ซม. = 37.795 px) และแปลงโครงการเดิมที่เคยเก็บเป็น px ให้อัตโนมัติเมื่อเปิดครั้งแรก; สูงสุด 200 องค์ประกอบต่อชิ้นงาน ใช้สี RGB
- บันทึกแบบกดปุ่มลง IndexedDB; นำเข้า/ส่งออกไฟล์ `.printflow.json` เพื่อสำรองงาน
- บันทึกข้อมูลด้วย transaction และตรวจงานที่แก้จากแท็บอื่นก่อนเขียนทับ; การอ่านรายชื่อข้ามแท็บยังต้องโหลดใหม่
- ส่งออก SVG ที่มีข้อความแก้ไขได้ และ PNG; ยังไม่ทดสอบใน Illustrator
- ฟอร์ม Supabase email/password สำหรับบัญชีที่ผู้ดูแลสร้างไว้ เมื่อกำหนด environment แล้ว
- Hono Worker: ตรวจ token ผ่าน Supabase Auth, CRUD บางส่วนของ project metadata, PNG/JPEG upload/download ผ่าน private R2
- Migration ของ `projects`, `assets`, `generation_jobs`, `usage_records`, `system_health` พร้อม RLS
- CI สำหรับ typecheck, tests, frontend build และ Worker dry-run; **ผ่านจริงบน GitHub Actions เมื่อ 1 ธ.ค. 2026** ([run 6724609](https://github.com/Magazinez-tech/PrintFlow/actions))
- Repository: [github.com/Magazinez-tech/PrintFlow](https://github.com/Magazinez-tech/PrintFlow) (branch `main`)

**งานบนหน้าจอยังเป็น Local Workspace แม้ล็อกอินสำเร็จ** — ยังไม่ต่อการซิงก์โครงการ/เอกสาร/ไฟล์กับ Worker ส่วน Cloud API เป็น Foundation ที่แยกไว้ให้ทดสอบต่อ

## แนวทาง AI ที่ตกลง — ยังไม่เปิดใช้งาน

เส้นทางหลักคือ **คำอธิบายของผู้ใช้ → AI API ผ่าน Worker → คำสั่งที่ผ่านการตรวจ schema → เครื่องมือใน PrintFlow → องค์ประกอบที่แก้ไขต่อได้** เริ่มประเมิน TokenMe สำหรับข้อความ รูปทรง สี และตำแหน่ง เช่น “ทำป้ายโปรโมชั่นพื้นแดง ตัวหนังสือขาว” โดยต้องตรวจ Model/API และต้นทุนก่อน implement

- **VectorCraft ของ ArtCraft:** ทางเลือกสำหรับ AI ควบคุมโปรแกรมเวกเตอร์ผ่าน MCP ต้องมีตัวเชื่อม/runtime ที่ทดสอบแล้ว ไม่ใช่ชื่ออื่นของ VectorArt.ai และไม่ใช่ dependency บังคับของ Cloud หลัก
- **VectorArt.ai:** บริการเสริมสร้าง SVG เมื่อมีความจำเป็น ไม่ต้องสมัครเพื่อเริ่ม MVP
- **AI สร้างภาพ → VTracer:** ทางเลือกสำหรับภาพประกอบ ต้องเลือก API ที่สร้างภาพได้และตรวจคุณภาพเส้นหลังแปลง

การปรับแผนนี้เป็นการแก้เอกสาร ยังไม่มี AI commands, MCP bridge หรือ provider integration ในแอปปัจจุบัน

## การเก็บงาน

งานถูกเก็บในเบราว์เซอร์และ origin ที่เปิดใช้ การล้างข้อมูลเว็บไซต์ เปลี่ยน browser/profile/port หรือใช้โหมดส่วนตัวอาจทำให้ไม่พบงานเดิม ส่งออกไฟล์สำรองก่อนย้ายเครื่องหรือล้างข้อมูล ไม่มี autosave และไม่มี Cloud backup ในรอบนี้

ไฟล์นำเข้าเป็น JSON ตาม schema ที่จำกัดเฉพาะข้อความและรูปทรง ไม่อ่าน Fabric JSON ทั่วไป ไม่อนุญาต script, SVG ดิบ หรือ URL ภายนอกในชิ้นงาน ยังไม่รองรับนำเข้ารูปภาพ/VTracer/ฟิลเตอร์ภาพ

SVG/PNG เป็นงานต้นแบบ ไม่ใช่ไฟล์พิมพ์ CMYK, Spot Color, Cut Contour, PDF หรือ native `.ai` ฟอนต์ยังไม่แปลงเป็น outline ต้องตรวจข้อความไทย ขนาด สี และความเข้ากันได้กับ Illustrator ก่อนใช้ผลิต

## โครงสร้าง

```text
apps/web/                 React UI และ Graphic Editor
apps/worker/              Hono + Cloudflare R2 API
packages/shared/          Validation และ document schema
supabase/migrations/      PostgreSQL + RLS
tests/                    API, PostgreSQL RLS, IndexedDB tests
docs/VALIDATION.md        หลักฐานตรวจสอบบริการและสิ่งที่ยังไม่ยืนยัน
docs/PROGRESS.md          สถานะจริง งานค้าง และขั้นถัดไป
```

## เตรียม Supabase และ Worker

คู่มือแบบทีละขั้นบนหน้า Dashboard (สร้าง project, รัน migration, สร้างบัญชี admin, ตั้ง Worker secret และ Build variables): [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md)

1. ใช้ Supabase project สำหรับพัฒนาโดยเฉพาะ แล้วรัน migration ทั้งหมดใน `supabase/migrations/` ตามลำดับ (`202612010001_foundation.sql` แล้ว `202612010002_project_units_cm.sql`) ผ่าน Supabase CLI/SQL Editor — ไฟล์ที่สองเปลี่ยนขนาดโครงการเป็นเซนติเมตรและแปลงแถวเดิมที่เคยเก็บเป็น px
2. สร้างบัญชีทดสอบอย่างน้อย 2 บัญชีผ่าน Auth ของผู้ดูแล สำหรับทดสอบสิทธิ์ข้ามบัญชี ปิด public signups สำหรับการใช้งานภายใน
3. คัดลอก `apps/web/.env.example` เป็น `apps/web/.env.local` และ `apps/worker/.dev.vars.example` เป็น `apps/worker/.dev.vars`
4. กำหนด Supabase URL และ **publishable key** ในแต่ละไฟล์; restart dev server หลังเปลี่ยนค่า
5. รัน Worker ในอีก Terminal:

```bash
npm run dev:api
```

ตัวแปร `VITE_*` จะเผยแพร่ใน JavaScript ของหน้าเว็บ ห้ามใส่ Service Role Key, AI provider key หรือ Discord Webhook ลงไป ส่วน VectorArt.ai Key ใช้เฉพาะเมื่อเปิดบริการเสริมนี้และต้องอยู่ฝั่ง server เช่นกัน ในรอบนี้ Worker ไม่รับ service-role credential และเส้นทางผู้ใช้ใช้ JWT ของผู้ใช้ร่วมกับ RLS

หากเครื่องจำกัดการเขียนไฟล์ config ของ Wrangler ให้ใช้ directory ภายในโปรเจกต์:

```bash
XDG_CONFIG_HOME="$PWD/.tools/config" \
WRANGLER_LOG_PATH="$PWD/.tools/wrangler.log" \
WRANGLER_SEND_METRICS=false \
npm run dev:api
```

`wrangler dev` ใช้ R2 จำลองบนเครื่อง ชื่อ bucket `printflow-assets` เป็น configuration เท่านั้น ไม่ได้สร้าง bucket จริง

## โครงรับ API Key (ยังไม่เปิดใช้)

Worker อ่าน configuration ผ่าน `apps/worker/src/config.ts` และตรวจทุกรอบคำขอ ค่าที่ผิดรูปแบบหรือว่างจะถือว่า "ยังไม่ตั้งค่า" ไม่ทำให้ Worker ล่ม รายการที่ยังขาดดูได้จาก `GET /capabilities` ซึ่งคืนเฉพาะชื่อตัวแปรกับ boolean ไม่คืนค่าจริง (`missingEnv`, `invalidEnv`, `providers.*`)

`POST /api/generations` ผ่านด่านตามลำดับนี้ ถ้าด่านใดไม่ผ่านจะไม่มีการเรียกผู้ให้บริการเลย:

1. `AI_ENABLED=true`
2. body ตรง `generationRequestSchema` (ขนาดเป็น ซม., prompt 3–2,000 ตัวอักษร, `count` 1–4)
3. header `Idempotency-Key` เป็น UUID — กันคิดเงินซ้ำด้วย unique `(owner_id, idempotency_key)` ใน `generation_jobs`
4. credential ของผู้ให้บริการครบ (`*_API_KEY`, `*_BASE_URL`)
5. `contractVerified` ของ adapter — ยืนยันกับบริการจริงแล้วทั้งสองราย แต่ capability ต่างกัน: `vectorart` = ภาพ, `tokenme` = ข้อความ (ส่งงานผิดประเภทจะได้ `400 PROVIDER_UNSUPPORTED_TASK`)
6. ตั้ง `AI_DAILY_BUDGET_USD` + `AI_ESTIMATED_COST_USD` และยอดใช้จริงวันนี้ (UTC) จาก `usage_records` ไม่เกินเพดาน (`402 BUDGET_EXCEEDED`)

ขั้นตอนเปิดใช้จริง: รัน migration ทั้ง 3 ไฟล์ → ทดสอบด้วยบัญชีจริงในโหมด staging → ตั้ง budget จากราคาที่ผู้ให้บริการยืนยัน → เปิด `AI_ENABLED` เฉพาะ environment นั้น ยังไม่มี key ใดถูกฝังใน source หรือ frontend

### TokenMe — ยืนยันกับบริการจริงแล้ว (1 ธ.ค. 2026)

| สิ่งที่ทดสอบ | ผล |
| --- | --- |
| `GET {base}/v1/models` | 200 — deepseek-ai/deepseek-v4.1-flash-1017, unsloth/qwen3.8-27b-nvfp4, paxa/paxa-ocr-lite-v1, paxa/paxa-tts-flash-v2 |
| `POST {base}/v1/chat/completions` | 200 — response มาตรฐาน OpenAI (`choices[].message.content`, `usage.total_tokens`, id `chatcmpl-…`) |
| `POST {base}/v1/images/generations` | 404 — **TokenMe ไม่มี endpoint สร้างภาพ** |

TokenMe จึงถูกผูกเป็น provider งานข้อความ (และอนาคต: OCR/vision/TTS ตาม `supported_endpoints` ของแต่ละโมเดล) งานภาพยังต้องใช้ VectorArt หรือ trace จากภาพที่ผู้ใช้มีอยู่

ทดสอบ contract ซ้ำได้ด้วย credential ในเครื่อง (ไม่ใช้ secret จาก CI):

```bash
TOKENME_LIVE=1 npx vitest run tests/live/tokenme.live.test.ts
```

โมเดล reasoning อาจใช้ token ทั้งหมดกับ `message.reasoning` ทำให้ `content` ว่างเมื่อตั้ง `maxTokens` ต่ำ — ค่าเริ่มต้นจึงเป็น 512

## API ที่เตรียมไว้

ทุก `/api/*` ต้องมี `Authorization: Bearer <Supabase access token>`

Worker ที่ deploy แล้ว (staging): **https://www.printflow.bid** (custom domain) และ `https://printflow.prakasit-max-sitang.workers.dev` (workers.dev fallback) — `/` และ SPA route เสิร์ฟจาก Worker เดียวกัน, `/health` และ `/capabilities` เปิดให้ตรวจสถานะได้ ไม่มีข้อมูลผู้ใช้

| Route | การทำงาน |
| --- | --- |
| `GET /health` | Worker liveness เท่านั้น ไม่รับรอง Database/R2 |
| `GET /capabilities` | สถานะ configuration/สิ่งที่เปิดใช้ ไม่ใช่ผลทดสอบการเชื่อมต่อ |
| `GET /api/projects` | โครงการของผู้ใช้ สูงสุด 100 รายการ; ยังไม่มี pagination |
| `POST /api/projects` | สร้าง metadata: name, module, width, height (ซม. ทศนิยม 2 ตำแหน่ง, 1–100) |
| `PATCH /api/projects/:id` | แก้ metadata/status ของเจ้าของ |
| `POST /api/projects/:id/assets` | body เป็น bytes ของ PNG/JPEG ไม่ใช่ multipart, ไม่เกิน 10 MiB |
| `GET /api/assets/:id` | ดาวน์โหลดไฟล์ผ่านการตรวจเจ้าของ ไม่เปิด public URL |
| `POST /api/generations` | งานภาพ — ปิดโดยค่าเริ่มต้น (`503 AI_NOT_ENABLED`); ผู้ให้บริการที่ทำได้คือ `vectorart` เท่านั้น |
| `POST /api/text/completions` | งานข้อความผ่าน TokenMe (`/v1/chat/completions`) ผ่านด่านเดียวกับงานภาพ |

Upload ตรวจ MIME + magic bytes แต่ยังไม่ decode ภาพ/สแกนมัลแวร์ จำกัดขนาด body แล้ว การเขียน R2 และ PostgreSQL ยังไม่ใช่ transaction ร่วมกัน: ถ้าบันทึก metadata ล้มเหลว API จะพยายามลบ object ที่เพิ่งเขียน แต่ยังต้องสร้าง orphan reconciliation, quota/rate limit และทดสอบการล้มเหลวจริงก่อน Production ห้ามเปิด API นี้ให้ผู้ใช้ภายนอกในระยะนี้

## การตรวจสอบ

```bash
npm run check
npm run worker:check
```

`npm run check` รัน TypeScript, Vitest และ Vite production build ส่วน `worker:check` เป็น `wrangler deploy --dry-run` ไม่ได้ publish ระบบ

Tests ใช้ PostgreSQL WASM (PGlite) โดยจำลอง `auth.uid()` และ roles เพื่อทดสอบ RLS จริงใน engine และ fake-indexeddb สำหรับทดสอบ transaction/persistence ไม่ทดแทนการทดสอบ Supabase Auth, R2 จริง, browser UI หรือ Illustrator

ผลรอบนี้: typecheck, 53 tests (1 live test ข้ามโดยปริยาย), build, Worker dry-run และ local Worker health/auth-config check ผ่าน ดูขอบเขตและหลักฐานล่าสุดใน [PROGRESS](docs/PROGRESS.md)

## Deploy เมื่อ Foundation ผ่านเกณฑ์

ตาม Blueprint ยังคงใช้ **Cloudflare Pages + Worker แยกกัน + Supabase + R2** ไม่ได้ย้าย hosting ไป Sites

### โทโพโลยีที่ใช้: Worker เดียวเสิร์ฟ SPA + API

`www.printflow.bid` ชี้มาที่ Worker `printflow` ตัวเดียว ไม่แยก Pages — จึงไม่ต้องใช้ CORS ใน production (CORS ยังเปิดไว้เพื่อ dev เท่านั้น)

| ส่วน | มาจาก |
| --- | --- |
| `/`, `/assets/*`, SPA route | Workers static assets จาก `apps/web/dist` (`not_found_handling: single-page-application`) |
| `/api/*`, `/health`, `/capabilities` | Worker (Hono) ผ่าน `run_worker_first` |
| ไฟล์ผู้ใช้ | R2 binding `ASSETS` (bucket `printflow-assets`) |

binding ชื่อ `ASSETS` สงวนไว้ให้ R2 แล้ว static assets จึงใช้ชื่อ `WEB`

### Cloudflare Workers Builds (auto-deploy จาก GitHub)

`wrangler` ต้องถูกเรียกจากโฟลเดอร์ของ Worker ไม่ใช่ root ของ monorepo (ถ้าเรียกที่ root จะได้ error `The Cloudflare application detection logic has been run in the root of a workspace`)

ตั้งค่าใน **Workers & Pages → printflow → Settings → Build**:

| ช่อง | ค่า |
| --- | --- |
| Root directory | (เว้นว่าง = root ของ repo) |
| Build command | `npm run build` (ได้ `apps/web/dist`) |
| **Deploy command** | **`npm run deploy:api`** (build เองด้วย แล้วรัน wrangler ใน `apps/worker`) |

`npm run deploy:api` จะรัน `wrangler deploy` ด้วย cwd = `apps/worker` ผ่าน npm workspace จึงเห็น `wrangler.jsonc` ที่ถูกต้อง

ข้อกำหนดก่อน deploy สำเร็จ:

1. Worker name ใน `apps/worker/wrangler.jsonc` ต้องตรงกับชื่อโปรเจกต์ใน Cloudflare (`printflow`)
2. ต้องมี R2 bucket `printflow-assets` อยู่จริง ไม่งั้น binding `ASSETS` จะทำให้ deploy ล้มเหลว
3. Secret ของ Worker ตั้งผ่าน `npx wrangler secret put <KEY>` (ไม่ผ่าน dashboard env ของ build)

- Pages: root directory ของ repository, build command `npm run build`, output `apps/web/dist`, ตั้ง public frontend environment ตาม `.env.example`
- Worker: สร้าง private R2 bucket, ตั้ง binding และ environment ฝั่ง server, เปลี่ยน `ALLOWED_ORIGIN` ให้ตรง Pages origin, แล้วทดสอบ staging ก่อน deploy
- ไม่มี cron เปิดใช้งานจนกว่าจะเลือก credential ที่จำกัดสิทธิ์และตรวจ singleton health row/alert จริง
- ไม่เปิด AI API/TokenMe จนกว่าจะยืนยัน Model/API สำหรับคำสั่งออกแบบ ราคา budget enforcement, idempotency และ command validation/undo; ตรวจ VectorArt.ai หรือ VectorCraft/MCP เพิ่มเฉพาะเมื่อเลือกใช้
- ยังไม่มี Git repository/remote หรือ deployment ที่สร้างจากงานรอบนี้
