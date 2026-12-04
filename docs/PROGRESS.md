# สถานะการพัฒนา PrintFlow

อัปเดต: 4 ธันวาคม 2026 — Asia/Bangkok

## งานล่าสุด (2–4 ธ.ค. 2026)

- [x] หน้าเว็บเปลี่ยนเป็นต้องล็อกอินก่อนใช้พื้นที่ทำงานเมื่อกำหนด `VITE_SUPABASE_*` (commit `5e042e3`) พร้อมแมป `admin` → `admin@VITE_AUTH_EMAIL_DOMAIN` และคู่มือ [ADMIN_SETUP.md](ADMIN_SETUP.md)
- [x] แก้บั๊ก configuration ของ Worker: ค่า `ALLOWED_ORIGIN` แบบหลาย origin คั่น comma ทำให้ `safeParse` ของทั้ง object ล้ม แล้ว Supabase/AI ทั้งหมดถูกอ่านเป็น "ยังไม่ตั้งค่า" (`/capabilities` คืน `cloudProjects:false` แม้ใส่ secret ครบ) — เปลี่ยนเป็นตรวจทีละตัวแปร + แยกตรวจ origin และเพิ่ม regression tests 3 ตัว (53 tests ผ่าน)
- [x] `wrangler.jsonc` ตั้ง `ALLOWED_ORIGIN` เฉพาะ `https://www.printflow.bid` (dev ใช้ค่าใน `.dev.vars`)
- [x] push ขึ้น `main` แล้ว และ Cloudflare Workers Builds deploy สำเร็จทั้ง `5e042e3` และ `86b483d` (check run `Workers Builds: printflow` = success, 3 ธ.ค. 2026)
- [x] ตรวจ production ซ้ำ 4 ธ.ค. 2026: `/health` 200, `/` 200 (SPA), `/capabilities` คืน `invalidEnv: []` (บั๊ก ALLOWED_ORIGIN หายจริง) และ `missingEnv` เหลือเฉพาะตัวแปร AI 6 ตัว
- [ ] ยังไม่ได้ตั้ง Supabase project จริงหรือ Worker secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) — `/capabilities` คืน `cloudProjects:false` เว็บ production จึงยังไม่ถามรหัสผ่าน และ `/api/*` ยัง 503

## การปรับแผน V5.1

ตามคำขอผู้ใช้ เปลี่ยนแนวทางหลักเป็น **AI API → คำสั่งที่ผ่าน schema validation → เครื่องมือใน PrintFlow** โดยเริ่มประเมิน TokenMe สำหรับข้อความ รูปทรง สี และตำแหน่ง ส่วน **VectorCraft/MCP เป็นทางเลือก และ VectorArt.ai เป็นบริการเสริมที่ไม่จำเป็นต่อ MVP** ทั้งสองเป็นคนละผลิตภัณฑ์

อัปเดต Blueprint, README และ VALIDATION ให้ตรงกันแล้ว รอบปรับแผนนี้แก้เฉพาะ Markdown ไม่ได้ implement AI commands, เชื่อม MCP, เรียก provider หรือรันทดสอบโค้ดใหม่ ผลทดสอบด้านล่างเป็นหลักฐานจากรอบพัฒนาก่อนหน้า

## ขอบเขตงานรอบแรก

เริ่มจาก workspace ว่างที่มี Blueprint เพียงไฟล์เดียว วาง Foundation และ Local Graphic Editor ให้มี source ที่ build/test ได้ โดยไม่เปิดบริการที่คิดเงินหรืออ้างว่า roadmap ทั้งหมดเสร็จแล้ว

## หลักฐานที่ผ่าน

- [x] ติดตั้ง Node.js แบบเฉพาะโปรเจกต์ ตรวจ archive SHA-256 กับ nodejs.org
- [x] React/Vite + Tailwind + UI ภาษาไทย และ Fabric editor แยก lazy-loaded chunk
- [x] Local project CRUD/search/sort, document schema, backup import/export
- [x] IndexedDB transaction tests รวมการเขียนพร้อมกันและการรักษาข้อมูลเมื่อ save ไม่ผ่าน schema
- [x] หน่วยวัดหลักเป็นเซนติเมตร (1–100 ซม. ทศนิยม 2 ตำแหน่ง) ทั้ง UI, schema และฐานข้อมูล พร้อม migration แปลงโครงการเดิมที่เก็บเป็น px
- [x] TypeScript ผ่านทั้ง web และ Worker
- [x] 53 automated tests ผ่าน + 1 live test (ข้ามโดยปริยาย) (Vitest): Worker/auth/storage boundary 16, provider pipeline 22, PostgreSQL migration/RLS 9, local persistence 6
- [x] โครงรับ API Key: config validation, provider adapter (fail-closed), `Idempotency-Key`, daily budget guard, บันทึก `usage_records` และ `/capabilities` ที่ไม่เปิดเผยค่า secret
- [x] TokenMe ยืนยันกับบริการจริง (1 ธ.ค. 2026): `/v1/models`, `/v1/chat/completions` ใช้งานได้; `/v1/images/generations` ไม่มี จึงผูกเป็น provider งานข้อความเท่านั้น
- [x] PostgreSQL migration รันผ่านใน PGlite; ทดสอบผู้ใช้สองคน, owner transfer, cross-project asset, anon และ privileged tables
- [x] Vite production build ผ่าน
- [x] Wrangler deploy dry-run ผ่าน (ไม่มี deploy จริง)
- [x] Vite local HTTP server ตอบสำเร็จ
- [x] Worker รันผ่าน workerd บนเครื่อง: `/health` คืน 200 พร้อม `scope: worker-only`; `/api/projects` คืน 503 `BACKEND_NOT_CONFIGURED` ตามที่ออกแบบ
- [ ] Browser interaction/visual QA — เครื่องมือ browser/native app host ไม่พร้อมใช้งาน จึงยังไม่ทดสอบการลาก คลิก โหลดใหม่ และดาวน์โหลดจริง
- [x] CI บน GitHub Actions ผ่านจริง (typecheck, 50 tests, build, Worker dry-run) เมื่อ 1 ธ.ค. 2026 — [run](https://github.com/Magazinez-tech/PrintFlow/actions)
- [x] Cloudflare Worker deploy จริงสำเร็จ (1 ธ.ค. 2026): `https://printflow.prakasit-max-sitang.workers.dev` — `/health` 200, `/capabilities` คืน `ai:false`, `/api/*` ยัง 503 `BACKEND_NOT_CONFIGURED` เพราะยังไม่ตั้ง secret และ CORS ไม่ยอมรับ origin อื่น
- [x] Worker เสิร์ฟ SPA + API จาก origin เดียว และผูก custom domain `www.printflow.bid` (1 ธ.ค. 2026): `/` และ SPA route → 200 HTML, `/health` → 200, `/api/*` → 503 `BACKEND_NOT_CONFIGURED`, certificate Let's Encrypt `CN=printflow.bid` ใช้งานได้
- [x] Workers Builds deploy commit `86b483d` สำเร็จ (3 ธ.ค. 2026) — check run `Workers Builds: printflow` = success และ production ตอบ `/health` 200, `/` 200, `/capabilities` `invalidEnv: []` โดย `cloudProjects:false` เพราะยังไม่ตั้ง Supabase secret
- [ ] Supabase/R2 staging, Auth จริง, Cloudflare deploy, Illustrator round-trip

Tests ของ Worker จำลอง Supabase HTTP ส่วน RLS ใช้ PostgreSQL engine จริงพร้อมจำลอง Supabase roles และ `auth.uid()` ไม่ได้ทดสอบ managed service

## เทียบกับ roadmap

| ระยะ | สถานะจริง |
| --- | --- |
| 0 Validate | กำลังดำเนินการ: ตรวจเอกสารบางส่วนแล้ว แต่ AI API/Model สำหรับคำสั่งออกแบบ, API call/cost และ VTracer spike ยังไม่ผ่าน |
| 1 Foundation | มี source/API/schema/local tests; ยังไม่เชื่อม Cloud และยังไม่ผ่าน deployment acceptance |
| 2 Graphic MVP | มี local editor ข้อความ/รูปทรง/สี/ส่งออก; ยังไม่มี AI commands, raster import, resize/filter, tracing และ Illustrator verification |
| 3 Remaining Modules | มีหน้าสถานะเท่านั้น ไม่มี Vinyl/Mockup/Marketing engine |
| 4 Operations | มี singleton health table และ CI checks; ไม่มี active cron, Discord, usage enforcement หรือ backup/restore |
| 5–6 Pilot / SaaS | ยังไม่เริ่ม |

## สิ่งที่ตั้งใจไม่เปิดใน milestone นี้

- AI generation endpoint คืน 503 เพื่อไม่ให้มีการคิดเงินก่อน budget/idempotency validation
- ไม่ใช้ service-role key กับ user request; `system_health` ไม่ให้ anon/authenticated เข้าถึง
- R2 รับเฉพาะ PNG/JPEG ผ่านตรวจ signature; SVG upload/preview จะต้องมี sanitizer และ tests ก่อน
- ไม่เปิด Cloud delete/cleanup เพื่อป้องกันการลบไฟล์ที่ metadata ยังอ้างถึง
- ไม่เปิด cron เพียงเพราะมี expression ในเอกสาร ต้องเลือก maintenance credential และทดสอบ alert ก่อน
- `AI_ENABLED` เป็น `false` โดยค่าเริ่มต้น และ adapter TokenMe ไม่ยิงคำขอจนกว่าจะยืนยัน contract จริง
- ขนาดใหญ่กว่า 100 ซม. ต่อด้าน (ป้ายไวนิลขนาดใหญ่) ยังไม่เปิด เพราะผืนผ้าใบวาดที่สเกล 96 DPI จะกินหน่วยความจำมาก ต้องออกแบบสเกลงานพิมพ์/Bleed ก่อน
- Backup JSON ในหน้าเว็บเป็นการสำรองงานด้วยมือ ไม่ใช่ระบบสำรอง Database/R2 อัตโนมัติ

## ขั้นถัดไปตามลำดับ

0. Repository: [Magazinez-tech/PrintFlow](https://github.com/Magazinez-tech/PrintFlow) — HEAD `86b483d`, CI (53 tests, build, Worker dry-run) และ Workers Builds ผ่าน (ยังไม่ได้แปลว่า Cloud ผ่าน เพราะยังไม่มี Supabase/R2 จริง)

1. Browser QA: สร้างโครงการภาษาไทย → เพิ่มข้อความและรูปทรง → ปรับ/หมุน/ย้อนกลับ → save → ออก/เปิดใหม่ → refresh → export SVG/PNG/JSON → import backup และเทียบเนื้อหา; ทดสอบ mobile layout กับ keyboard navigation ด้วย
2. ทดสอบ Supabase development project และ private R2 ที่ผู้ใช้เลือก รัน migration แล้วตรวจสองบัญชีจริง; frontend ยังไม่ sync งาน local ขึ้น cloud
3. เชื่อม frontend repository กับ cloud document storage โดยแยก metadata ใน PostgreSQL และไฟล์ใน R2 พร้อมแนวทาง conflict/retry/orphan reconciliation
4. ยืนยัน TokenMe Model/API ที่สร้างคำสั่งแบบมีโครงสร้างได้จาก console ของผู้ใช้ พร้อมราคา/limits; สร้าง provider adapter หลังทราบ contract จริง
5. พัฒนา command schema/ตัวใช้คำสั่งกับ PrintFlow สำหรับข้อความ รูปทรง สี ตำแหน่ง ขนาดและหมุน; ตรวจหน่วย cm/px, revision, undo และคำตอบผิด schema พร้อมตัวอย่าง prompt ภาษาไทย
6. ทำ VTracer WASM spike บนเครื่องเป้าหมาย แล้วทดสอบ SVG ใน Illustrator ก่อนประกาศ Graphic MVP
7. กำหนดมาตรฐานพิมพ์/ฟอนต์/สี/เส้นตัด และออกแบบ cron/alert/backup restore ก่อน pilot

งานเสริมเมื่อเลือกใช้: ทดลอง VectorCraft ผ่าน MCP โดยกำหนด runtime/bridge และสิทธิ์ไฟล์ หรือประเมิน VectorArt.ai/image-generation API เมื่อเส้นทางหลักให้ผลไม่พอ ไม่ผูกการผ่าน MVP กับการสมัครบริการเสริม

## รายการก่อน deploy

- [ ] Cloudflare/Supabase account และ development project ที่เลือก
- [ ] Origin/CORS และ public frontend env ที่ตรงกับ deployment
- [ ] Worker secrets/config ในที่เก็บของ provider ไม่อยู่ใน frontend/source
- [ ] ก่อนเปิด AI: Model/API contract, budget/idempotency, command validation, revision และ undo ผ่านการทดสอบ; ประเมินบริการเสริมเฉพาะที่เปิดใช้
- [ ] Auth สองบัญชีและ R2 owner isolation จริง รวม revoked/expired token
- [ ] Upload rate/usage quota, image decode validation และ orphan recovery
- [ ] Browser/Illustrator acceptance และตรวจ dependency/security posture ตาม scope จริง
- [ ] Production credentials, billing/quotas, backup target และผู้รับผิดชอบ alert

รายละเอียดการตรวจ provider อยู่ใน [VALIDATION.md](VALIDATION.md) และวิธีรันใน [README.md](../README.md)
