# ตั้งค่า admin และเปิด AI (สำหรับผู้ดูแล)

เอกสารนี้เป็นขั้นตอนที่ **เจ้าของบัญชีต้องทำเอง** เพราะต้องใช้ Supabase Dashboard และ Cloudflare secret ซึ่งไม่ควรอยู่ใน source หรือแชท

## 0. คำเตือนเรื่องรหัสผ่าน (อ่านก่อน)

รหัสผ่าน `P@ssw0rd` อยู่ใน wordlist ยอดนิยมและยาวเพียง 8 ตัว — ถ้าเว็บนี้อยู่บนอินเทอร์เน็ต (www.printflow.bid) จะถูกเดาได้ง่ายมาก
แนะนำ: ใช้รหัสสุ่ม **20 ตัวอักษรขึ้นไป** จาก password manager และ **ห้ามใส่รหัสผ่านในแชท/ไฟล์/repo** — Supabase จะเก็บเป็น hash ฝั่ง server อยู่แล้ว
ระบบในโปรเจกต์นี้ไม่เก็บรหัสผ่านที่ไหนเลย (ยืนยันได้ด้วย `grep -r "P@ssw0rd" .` ต้องไม่พบ)

## 1. สร้าง Supabase project

1. https://supabase.com/dashboard → New project (region Singapore, แผน Free)
2. Project Settings → API → เก็บ **Project URL** และ **Publishable key**
3. รัน migration 3 ไฟล์ตามลำดับใน SQL Editor
   - `supabase/migrations/202612010001_foundation.sql`
   - `supabase/migrations/202612010002_project_units_cm.sql`
   - `supabase/migrations/202612010003_generation_pipeline.sql`

## 2. สร้างบัญชี admin (บัญชีเดียว)

1. Authentication → Sign In / Providers → Email: เปิด provider, **ปิด "Allow new users to sign up"**
2. Authentication → Users → **Add user → Create new user**
   - Email: `admin@printflow.bid` (ระบบแปลง "ชื่อผู้ใช้ admin" เป็นอีเมลนี้ให้อัตโนมัติ)
   - Password: รหัสสุ่มที่แข็งแรง (ดูข้อ 0)
   - เปิด **Auto Confirm User**
3. ตรวจว่า `Email confirmed` ขึ้นถูก เพื่อไม่ให้เจอ error `Email not confirmed`

> ทำไมต้องเป็นอีเมล: Supabase Auth ระบุตัวตนด้วยอีเมล ไม่มี username field ระบบจึงแมป `admin` → `admin@<VITE_AUTH_EMAIL_DOMAIN>`

## 3. ตั้งค่า Worker (runtime secrets)

```bash
cd /Users/macintosh/Documents/PrintFlow
export PATH="$PWD/.tools/node/bin:$PATH"
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_PUBLISHABLE_KEY
npx wrangler secret list
```

หลังตั้งแล้ว `GET /capabilities` ต้องได้ `"cloudProjects": true`

## 4. ตั้งค่าเว็บสำหรับ build (Cloudflare Workers Builds)

หน้าเว็บอ่านค่า Supabase ตอน build (ค่า `VITE_*` ถูกฝังใน JS) ตั้งที่
**Cloudflare → printflow → Settings → Build → Variables and Secrets** (แบบ plaintext ได้ เพราะเป็น public key):

| ชื่อ | ค่า |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://<project>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key |
| `VITE_AUTH_EMAIL_DOMAIN` | `printflow.bid` |

จากนั้น redeploy 1 ครั้ง — เว็บจะเปลี่ยนจาก "ใช้ได้ทันที" เป็น **ต้องล็อกอินก่อน**

## 5. เปิด AI (ยังไม่ควรทำจนกว่าจะมีตัวเลขจริง)

ด่านที่ระบบบังคับ (ถ้าไม่ครบ = ปฏิเสธคำขอโดยไม่เรียกผู้ให้บริการ):

```bash
npx wrangler secret put AI_ENABLED                 # true
npx wrangler secret put AI_DAILY_BUDGET_USD        # เช่น 0.50
npx wrangler secret put AI_ESTIMATED_COST_USD      # ต่อ 1 งาน/1 ภาพ
npx wrangler secret put TOKENME_API_KEY            # งานข้อความ
npx wrangler secret put TOKENME_BASE_URL           # https://api.tokenme.limited/api
# งานภาพต้องมีผู้ให้บริการที่สร้างภาพได้
npx wrangler secret put VECTORART_API_KEY
npx wrangler secret put VECTORART_BASE_URL
```

ข้อเท็จจริงที่ยืนยันแล้ว (1 ธ.ค. 2026):
- TokenMe ให้บริการ **ข้อความ/OCR/TTS** ไม่มี image generation (`/v1/images/generations` → 404)
- TokenMe quota ของ key ทดสอบหมดแล้ว รีเซ็ตเที่ยงคืน
- ยังไม่มี VectorArt key → AI สร้างภาพยังเปิดไม่ได้

## 6. ตรวจผลหลังตั้งค่า

```bash
curl -s https://www.printflow.bid/capabilities
```

ต้องเห็น `cloudProjects: true` และ `ai: true` หลังตั้งครบ (ก่อนเปิด AI จะเป็น `false`)

ถ้า `cloudProjects` ยัง `false` ให้ดู `invalidEnv`:
- มีรายการอื่น = ตัวแปรนั้นรูปแบบผิด (เช่น `SUPABASE_URL` ไม่ได้ขึ้นต้นด้วย `https://`)
- มี `ALLOWED_ORIGIN` = ตั้งค่านี้เองแบบผิดรูปแบบ ต้องเป็น origin ที่ไม่มี path และไม่มี `/` ปิดท้าย เช่น `https://www.printflow.bid` — ปกติ `apps/worker/wrangler.jsonc` ตั้งไว้แล้ว จึงไม่ต้องเพิ่มใน dashboard

ทดสอบล็อกอิน: เปิด https://www.printflow.bid → ควรเจอหน้า "เข้าสู่ระบบ" → พิมพ์ `admin` + รหัสผ่านที่ตั้งในข้อ 2

## 7. ข้อจำกัดที่ยังเหลือ (ไม่ใช่บั๊ก)

- งานยังเก็บใน IndexedDB ของเบราว์เซอร์ ยังไม่ซิงก์กับ Cloud (การล็อกอินยังไม่ทำให้ข้อมูลขึ้น cloud)
- ไม่มีหน้าจอจัดการผู้ใช้/รีเซ็ตรหัสผ่านในแอป ต้องทำผ่าน Supabase Dashboard
- ไม่มี rate limit ต่อผู้ใช้สำหรับล็อกอิน (พึ่ง Supabase Auth) และยังไม่มี audit log
