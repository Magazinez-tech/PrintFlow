# ระยะ 0 — บันทึกตรวจสอบ

ตรวจเมื่อ **1 ธันวาคม 2026 (Asia/Bangkok)** จากเอกสารสาธารณะและ package ที่ติดตั้ง ข้อยกเว้นเดียวที่ยืนยันกับบริการจริงคือ endpoint/Auth ของ TokenMe (ดูตาราง) ส่วน Cloud/VectorArt/R2 ยังไม่มีการเรียกจริง ปรับสถานะทางเลือกให้ตรง [Blueprint V5.1](../PrintFlow_AI_Studio_V5.md): AI API สั่ง PrintFlow เป็นหลัก, VectorCraft/MCP เป็นทางเลือก, VectorArt.ai เป็นบริการเสริมที่ไม่จำเป็นต่อ MVP

## ผู้ให้บริการ

| รายการ | หลักฐานที่อ่านได้ | ผลและงานที่ยังต้องทำ |
| --- | --- | --- |
| TokenMe — เริ่มประเมินสำหรับเส้นทางหลัก | ผู้ใช้ยืนยัน [console/playground](https://www.tokenme.limited/console/playground); **ทดสอบด้วย key ทดสอบของผู้ใช้เมื่อ 1 ธ.ค. 2026**: `GET https://api.tokenme.limited/api/v1/models` → 200 (deepseek-ai/deepseek-v4.1-flash-1017, unsloth/qwen3.8-27b-nvfp4, paxa/paxa-ocr-lite-v1, paxa/paxa-tts-flash-v2), `POST /v1/chat/completions` → 200 พร้อม `usage.total_tokens`, `POST /v1/images/generations` → 404 (ไม่มี route) | เป็น OpenAI-compatible gateway สำหรับข้อความ/ภาพเข้า/OCR/TTS **ไม่มี image generation** จึงผูกเป็น provider งานข้อความเท่านั้น; ยังไม่ทราบราคา/rate limit/terms/นโยบายข้อมูลที่เปิดอ่านได้ จึงต้องตั้ง `AI_ESTIMATED_COST_USD` จากใบเสร็จจริงก่อนเปิดใช้ และยังต้องทดสอบ structured output/tool calling ตามวิธีที่เลือกสำหรับคำสั่ง PrintFlow |
| VectorCraft/MCP — ทางเลือก | [ArtCraft ทางการ](https://www.getartcraft.com/apps/vectorcraft) | หน้า product ระบุ MCP server สำหรับ AI agent ควบคุมเครื่องมือ และการส่งออก SVG/PDF; ยังไม่ได้ทดสอบกับ PrintFlow ต้องเลือก runtime/bridge และตรวจรุ่นแอป/คำสั่ง/License/สิทธิ์ไฟล์ ไม่สมมติว่า Worker เชื่อม desktop MCP ได้โดยตรง |
| VectorArt.ai — บริการเสริม | [API documentation](https://docs.vectorart.ai/) | มี Bearer auth, POST `/api/image/create` → identifier และ POST `/api/image/status` → สถานะ/url; เอกสารระบุทั้งติดต่อขอ developer key และ account page จึงต้องตรวจสิทธิ์บัญชีจริงหากเลือกใช้ ยังไม่ได้ส่ง generation request และยังไม่ยืนยัน API pricing/idempotency ไม่ใช่ข้อบังคับสำหรับ MVP |
| VectorArt commercial use — เฉพาะเมื่อใช้ | [API product page](https://vectorart.ai/get-started/api) | หน้าเว็บกล่าวถึง commercial use สำหรับ paid plans ต้องตรวจ terms/แพ็กเกจที่ใช้จริงก่อนงานบริษัท |
| VTracer | [official repository](https://github.com/visioncortex/vtracer) | Repository ระบุ MIT, มี webapp และ Node.js WASM package แต่ Node package ไม่ได้พิสูจน์การทำงานใน browser ต้องเลือก commit/build ของ webapp และทดสอบ WASM ใน Web Worker กับรูปจริงก่อนติดตั้งเข้าแอป |
| Cloudflare Workers | [limits](https://developers.cloudflare.com/workers/platform/limits/) | เอกสารที่อ่านแสดง Free 100,000 requests/day, HTTP CPU 10 ms, 128 MB, 5 Cron Triggers/account; quota ของ Scheduled invocation ต้องตรวจแยกตามรูปแบบงานจริง |
| Cloudflare R2 | [pricing](https://developers.cloudflare.com/r2/pricing/) | Standard free tier: 10 GB-month, Class A 1M operations, Class B 10M operations ต่อเดือน; free tier ไม่ครอบคลุม Infrequent Access ยังไม่เปิด billing/bucket จึงไม่รับรองยอด 0 บาท |
| Cloudflare Pages | [framework guides](https://developers.cloudflare.com/pages/framework-guides/) | เอกสารปัจจุบันแนะนำ Workers สำหรับโปรเจกต์ใหม่ แต่ยังคง Pages ตาม Blueprint; build ได้เป็น static Vite output ไม่ใช่ผล deploy |
| Supabase | [project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [pricing](https://supabase.com/pricing) | Free มีเงื่อนไขกิจกรรมน้อยในช่วง 7 วัน; ไม่ถือว่า cron รับประกันป้องกัน pause หรือ resume ได้เอง Pricing ที่อ่านแสดง 500 MB DB, 50,000 MAU, 5 GB egress และ 1 GB storage แต่ในแผนนี้เก็บไฟล์หลักที่ R2 |

## Package และขอบเขตกราฟิก

ติดตั้งด้วย npm และเก็บ lockfile เพื่อให้ `npm ci` ได้ชุดเดิม:

| Package | เวอร์ชันที่ใช้เริ่มต้น | License จาก package metadata |
| --- | --- | --- |
| React | 19.3.1 | MIT |
| Vite | 8.4.0 | MIT |
| Tailwind CSS | 4.3.5 | MIT |
| Hono | 4.13.23 | MIT |
| Supabase JS | 2.120.0 | MIT |
| Fabric.js | 6.9.1 | MIT |

ตรวจ API จาก [Vite guide](https://vite.dev/guide/), [Hono Workers guide](https://hono.dev/docs/getting-started/cloudflare-workers), [Fabric documentation](https://www.fabricjs.com/docs/getting-started/installing/) และ [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser) ประกอบกับ TypeScript ของ package ที่ติดตั้ง

เลือก Fabric.js 6.9.1 สำหรับ slice แรก ใช้เฉพาะข้อความและรูปทรง ยังไม่โหลด Paper.js เพราะยังไม่มีการแก้ path หรือ round-trip SVG ที่ทดสอบร่วมกัน ไม่ถือว่าปิดรายการ compatibility ใน Blueprint แล้ว

ก่อนผ่าน Validate ยังต้องมี:

- เอกสาร TokenMe ที่เปิดอ่านได้และ configuration ของบัญชีจริง โดยไม่ใส่ key ใน chat/source
- ตัวอย่าง response ของ AI provider ที่ใช้จริง พร้อมค่าใช้จ่าย, rate limit, timeout และพฤติกรรมคำขอซ้ำ
- Model/API ที่ให้คำสั่งตาม schema ได้ และการทดสอบเพิ่ม/แก้ข้อความ รูปทรง สี ตำแหน่ง หน่วยวัด ข้อผิดพลาด revision และ undo ใน PrintFlow
- VTracer browser spike พร้อม license/build provenance และตัวอย่างก่อน/หลัง
## เกณฑ์ก่อนเปิด `AI_ENABLED=true`

โค้ดฝั่ง Worker เตรียมด่านไว้แล้ว (`apps/worker/src/config.ts`, `providers.ts`, `generations.ts`) แต่ยังไม่มีหลักฐานใดด้านล่างนี้ จึงคงปิดไว้:

- [ ] รัน migration ครบ 3 ไฟล์บน Supabase development project และทดสอบ RLS สองบัญชีจริง
- [x] TokenMe: ยืนยัน base URL/`GET /v1/models`/`POST /v1/chat/completions` ด้วย key จริงแล้ว (1 ธ.ค. 2026) และตั้ง `contractVerified` พร้อม test
- [ ] TokenMe: structured output/tool calling สำหรับคำสั่ง PrintFlow และราคา/rate limit/เงื่อนไขการใช้งานจากบัญชีจริง
- [ ] VectorArt: ทดสอบ `POST /api/image/create` และ `/api/image/status` ด้วย key จริง 1 ครั้งใน staging และยืนยันรูปแบบ response/ราคา
- [ ] ตั้ง `AI_DAILY_BUDGET_USD` จากราคาที่ผู้ให้บริการยืนยัน และ `AI_ESTIMATED_COST_USD` ที่ไม่ประเมินต่ำเกินจริง
- [ ] ทดสอบ `Idempotency-Key` ซ้ำ, timeout, provider 5xx และตรวจว่าไม่มี key หลุดใน response/log
- [ ] มีขั้นตอน rotate/revoke key และผู้รับผิดชอบเมื่อเพดานใกล้เต็ม
- [ ] Browser/Host ไม่มีทางเห็นค่า secret: ตรวจว่า `VITE_*` ทั้งหมดไม่ใช่ความลับ

- การเปิด SVG จาก editor ใน Illustrator ตรวจภาษาไทย ฟอนต์ การหมุน เส้น สี และขนาด
- Cloud staging ที่ใช้บัญชีและ quota จริง พร้อมหลักฐานสิทธิ์ข้ามผู้ใช้และ R2 private access
- ขนาดไฟล์/จำนวนผู้ใช้/ความถี่งานจริงสำหรับประมาณต้นทุน ยังไม่มียอดรวมรายเดือนที่ยืนยัน

ตรวจเพิ่มเมื่อเลือกใช้: VectorCraft/MCP ต้องทดสอบ bridge/ขอบเขตคำสั่ง/การส่งออก; VectorArt.ai ต้องตรวจสิทธิ์ API/แพ็กเกจ/ราคา; เส้นทาง AI สร้างภาพ → VTracer ต้องยืนยัน image-generation provider และคุณภาพหลังแปลง การยังไม่เลือกบริการเสริมเหล่านี้ไม่ขวาง MVP ของ AI commands ใน PrintFlow
