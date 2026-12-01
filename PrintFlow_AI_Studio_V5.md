# PrintFlow AI Studio V5.1 — Cloudflare Edition / AI Command Workflow

> Master Project Blueprint สำหรับพัฒนาระบบงานกราฟิกและงานพิมพ์ภายในบริษัท
>
> สถานะ: ปรับแผน AI แล้ว มี Local Foundation และ Graphic Editor เริ่มต้น แต่ยังไม่เชื่อม AI/Cloud หรือทดสอบ Deploy จริง ดูหลักฐานการพัฒนาใน [docs/PROGRESS.md](docs/PROGRESS.md)

| รายการ | รายละเอียด |
| --- | --- |
| เวอร์ชันแผน | V5.1 — Cloudflare Edition / AI Command Workflow |
| วันที่จัดทำเอกสาร | 1 ธันวาคม 2026 — เวลาอ้างอิง Asia/Bangkok (UTC+7) |
| วันที่ปรับแผน | 1 ธันวาคม 2026 — ใช้ AI API สั่งเครื่องมือ PrintFlow เป็นแนวทางหลักตามคำขอผู้ใช้ |
| ชื่อไฟล์ | `PrintFlow_AI_Studio_V5.md` |
| แหล่งอ้างอิงหลัก | [บทสนทนา “ไอเดียใช้ AI API”](chatgpt-conversation://6b0ece76-c138-83ec-a8ce-4dc6372181a3) |
| ขอบเขตการยืนยัน | แผนจากบทสนทนาเดิมและการปรับแนวทาง AI ครั้งนี้; แยกแผนออกจากผลพัฒนาและผลตรวจเอกสารบริการ |

## 1. วิธีอ่านและขอบเขตเอกสาร

เอกสารนี้ใช้แผน Cloudflare Edition V5.0 ที่ผู้ใช้ตอบว่า “เก็บ” เป็นฐาน และปรับเป็น V5.1 ตามคำขอให้ใช้ AI API สั่งเครื่องมือใน PrintFlow โดยคง Hosting, Supabase, R2 และ Cron ตามเดิม ชื่อไฟล์ยังคง `PrintFlow_AI_Studio_V5.md` เพื่อรักษาลิงก์อ้างอิง

**การตัดสินใจล่าสุด:** ใช้ AI API ช่วยแปลงคำอธิบายเป็นคำสั่งสร้าง/แก้ไขข้อความ รูปทรง สี และตำแหน่งใน PrintFlow ก่อน เริ่มประเมิน TokenMe ที่ผู้ใช้ระบุเป็นผู้ให้บริการหลัก โดยต้องยืนยัน Model/API contract ก่อนเชื่อมจริง ส่วน VectorCraft เป็นทางเลือกผ่าน MCP และ VectorArt.ai เป็นบริการเสริม ไม่ใช่ dependency ที่ต้องมีเพื่อเริ่ม MVP

**ชื่อที่ต้องแยกให้ชัด:** VectorCraft ของ ArtCraft คือโปรแกรมแก้ไขเวกเตอร์ที่มี MCP ให้ AI ควบคุม; VectorArt.ai คือบริการสร้างเวกเตอร์ผ่าน API ทั้งสองเป็นคนละผลิตภัณฑ์ ไม่ใช้ชื่อ “VectorAI” แทนสองชื่อนี้ในข้อกำหนด

ใช้สถานะ 3 แบบเพื่อไม่ให้ข้อเสนอถูกเข้าใจเป็นข้อสรุปที่ยืนยันแล้ว:

- **ตกลงในแผน:** เทคโนโลยี เป้าหมาย และโมดูลจาก V5.0 รวมถึงการปรับแนวทาง AI ใน V5.1 ครั้งนี้
- **รายละเอียดประกอบ/ข้อเสนอ:** รายละเอียดจากคำแนะนำในบทสนทนา หรือข้อเสนอเชิงปฏิบัติในเอกสารนี้ ยังต้องกำหนดก่อนลงมือพัฒนา
- **ยังไม่ยืนยัน:** ราคา เงื่อนไขบริการ ความสามารถ API ความเข้ากันได้ และผลทดสอบที่ยังไม่มีหลักฐาน

ข้อมูลที่ใช้จัดทำ V5.0 เดิมมี 5 ช่วงการสนทนาล่าสุด ครอบคลุมการกลับมาใช้ Supabase, ค่าใช้จ่าย, Cloudflare Edition, การบันทึกแผน และคำขอสร้างไฟล์ ส่วน V5.1 เพิ่มการตัดสินใจเรื่อง AI API/VectorCraft จากบทสนทนาปัจจุบัน ยังไม่มี Functional Specification ฉบับเต็มของทุกโมดูล จึงไม่ถือว่ารายละเอียดฟีเจอร์ที่ขยายทั้งหมดได้รับการตกลงครบถ้วนแล้ว

V5.0 เดิมไม่ได้ตรวจสอบเว็บเพิ่มเติม ต่อมาได้อ่านเอกสารผู้ให้บริการบางส่วนและบันทึกใน [docs/VALIDATION.md](docs/VALIDATION.md) รวมถึง [VectorCraft ทางการ](https://www.getartcraft.com/apps/vectorcraft) และ [VectorArt.ai API](https://docs.vectorart.ai/) การอ่านเอกสารไม่เท่ากับการทดสอบ API จริง ราคา/โควตาต้องยืนยันกับบัญชีที่จะใช้งาน

## 2. Project Overview & Objectives

PrintFlow AI Studio เป็น Web Application สำหรับช่วยงานกราฟิก งานไวนิล/สติ๊กเกอร์ การทำ Mockup และสื่อการตลาด โดยเริ่มจากการใช้ภายในบริษัท แล้วจึงพิจารณาต่อยอดเป็น SaaS

**เป้าหมายที่ตกลงในแผน**

1. ลดค่า Infrastructure ประจำให้ใกล้เคียง **0 บาท/เดือนภายใน Free Tier**
2. จ่ายค่า AI API ตามการใช้งาน โดยเริ่มประเมิน TokenMe สำหรับคำสั่งออกแบบและคอนเทนต์; VectorArt.ai เป็นบริการเสริมเฉพาะเมื่อเลือกใช้ ไม่ใช่ค่าใช้จ่ายบังคับของ MVP
3. ไม่ต้องเปิดคอมพิวเตอร์บริษัทเป็น Server ตลอด 24 ชั่วโมง
4. เน้นงาน Vector ที่นำไปแก้ไขต่อใน Adobe Illustrator ได้ โดยต้องทดสอบการส่งออกจริง
5. ใช้การประมวลผลใน Browser ร่วมกับ AI API เพื่อลดภาระ Backend
6. มี Cron, Health Monitoring, Backup และการแจ้งเตือนอัตโนมัติ

**หลักการออกแบบ:** Zero Fixed Cost เป็นเป้าหมาย ไม่ใช่คำรับประกัน; ใช้ AI เมื่อจำเป็น; เก็บข้อมูลโครงการแยกจากไฟล์งาน; ตรวจสอบต้นทุนและคุณภาพก่อนขยายการใช้งาน

## 3. Functional Modules

### 3.1 Graphic Studio

**ตกลงในแผน:** งาน Vector, ปรับภาพ และกู้คืนโลโก้

รายละเอียดประกอบที่ระบุในบทสนทนา:

- แปลงภาพ Raster เป็น Vector ด้วย VTracer WASM ใน Browser
- ปรับสีและขนาดภาพใน Browser
- แก้ไของค์ประกอบกราฟิกด้วย Fabric.js และงาน SVG/Vector ด้วย Paper.js
- แนวทางหลัก: ส่งโจทย์ผ่าน AI API แล้วรับคำสั่งที่มีโครงสร้างให้ PrintFlow สร้างหรือแก้ไขข้อความ รูปทรง สี และตำแหน่งเป็นองค์ประกอบที่เลือกแก้ต่อได้
- ใช้ TokenMe ช่วยวิเคราะห์โจทย์และสร้างคำสั่งออกแบบ หลังยืนยัน Model/API รองรับรูปแบบคำตอบที่ต้องการ
- ทางเลือก: เชื่อม AI กับ VectorCraft ผ่าน MCP สำหรับงานที่ต้องใช้เครื่องมือของ VectorCraft โดยต้องออกแบบและทดสอบตัวเชื่อมแยก
- บริการเสริม: ใช้ VectorArt.ai สร้าง SVG หรือใช้ AI สร้างภาพแล้วแปลงด้วย VTracer เฉพาะงานที่เหมาะสม หลังตรวจ API/คุณภาพ/ค่าใช้จ่าย

**ข้อจำกัด:** การกู้คืนโลโก้ไม่ได้หมายถึงการได้ต้นฉบับเดิมกลับมาอย่างถูกต้องทุกจุด งานเส้น ตัวอักษร และสีต้องตรวจทาน ส่วน Image Upscaling ให้พิจารณาเครื่องบริษัทหรือบริการเพิ่มเติมตามแผน ไม่ถือว่า Workers Free รองรับงานนี้แล้ว

### 3.2 Vinyl Designer

**ตกลงในแผน:** ออกแบบไวนิลและสติ๊กเกอร์

รายละเอียดที่เสนอให้กำหนดในขั้นออกแบบ:

- ขนาดชิ้นงานและหน่วยวัด การจัดวางข้อความ ภาพ และ Vector
- การบันทึกแบบงานและส่งออกสำหรับแก้ไข/เตรียมผลิต
- การสร้างเส้น Cut Contour ซึ่งเคยถูกกล่าวถึงในแนวทางลดการใช้ AI

**ยังไม่ยืนยัน:** วิธีสร้าง Cut Contour, มาตรฐานเส้นตัด, Bleed, สี CMYK/Spot Color, การจัดการฟอนต์ และความเข้ากันได้กับเครื่องพิมพ์หรือโปรแกรม RIP ของบริษัท ต้องระบุเป็นข้อกำหนดงานผลิตก่อนพัฒนา

### 3.3 Mockup Studio

**ตกลงในแผน:** จำลองงานก่อนผลิตจริง

รายละเอียดประกอบจากบทสนทนา:

- ใช้ภาพหรือแบบงานมาวางบน Mockup
- ประมวลผล Perspective ใน Browser

**ยังไม่ยืนยัน:** ชุด Template, ความสามารถ Perspective ของวิธีที่เลือก, รูปแบบไฟล์ส่งออก และคุณภาพภาพที่ต้องการ ภาพ Mockup ใช้ตรวจภาพรวม ไม่ใช่หลักฐานว่าสีหรือขนาดงานผลิตจะตรงจริง

### 3.4 Marketing Studio

**ตกลงในแผน:** สร้างสื่อโฆษณาและคอนเทนต์

รายละเอียดประกอบจากบทสนทนา:

- ใช้ TokenMe ช่วยเขียน Caption วิเคราะห์โจทย์ และวางแผน Marketing
- นำกราฟิกและ Mockup มาใช้ประกอบสื่อ

**ยังไม่ยืนยัน:** รุ่นโมเดล ภาษา/คุณภาพที่รองรับ ประเภท Input/Output และราคา ไม่มีข้อสรุปให้เชื่อมบัญชีหรือเผยแพร่สื่อไปยังแพลตฟอร์มภายนอกโดยอัตโนมัติ

## 4. System Architecture V5.1

```text
Company Users
    |
    v
Cloudflare Pages — React + Vite UI
    |
    +--> Browser Graphics Engine
    |      Fabric.js / Paper.js / VTracer WASM
    |      Validated AI Commands --> PrintFlow Editor --> Editable Objects
    |      ปรับสี / Resize / Tracing / Editing / Mockup
    |
    +--> Supabase Auth — การเข้าสู่ระบบ
    |
    +--> Cloudflare Workers + Hono
             API Gateway / AI Router / Authorization / Secrets
             |
             +--> AI API (เริ่มประเมิน TokenMe) — คำสั่งออกแบบ / วิเคราะห์ / คอนเทนต์
             +--> Command Validation — ตรวจ schema และขอบเขตคำสั่งก่อนส่งกลับ Browser
             +--> VectorArt.ai — Optional SVG generation; ไม่จำเป็นต่อ MVP
             +--> Supabase PostgreSQL — ข้อมูลโครงการและประวัติ
             +--> Cloudflare R2 — ไฟล์งานและผลลัพธ์

Cloudflare Cron Triggers --> Scheduled Worker
                              +--> Supabase Health Check
                              +--> Maintenance / Usage Monitoring
                              +--> Discord Webhook เมื่อพบปัญหา

GitHub --> Source Control / CI/CD
       --> Backup Workflow --> External Backup Destination (ยังไม่เลือก)

Optional: AI Agent / MCP Client --> VectorCraft MCP --> Editable Vector / SVG
          เส้นทางเสริมแยกจาก Worker หลัก; runtime/bridge ยังไม่เลือก
```

ผังนี้แสดงขอบเขตความรับผิดชอบ ไม่ใช่ระบบที่ Deploy แล้ว เส้นทาง Upload/Download และการอ่านข้อมูลจาก Browser โดยตรงต้องกำหนดเพิ่มเติมพร้อมนโยบายสิทธิ์

**แนวทางการไหลของงานที่เสนอ:** ผู้ใช้เข้าสู่ระบบ → เปิดโครงการ → ส่งคำอธิบายพร้อมบริบทชิ้นงานที่จำเป็นผ่าน Worker → ตรวจสิทธิ์และงบประมาณ → เรียก AI API → ตรวจรูปแบบ/ขอบเขตคำสั่ง → ให้ Browser ใช้คำสั่งกับองค์ประกอบใน PrintFlow → ผู้ใช้ตรวจและแก้ไขหรือย้อนกลับ → บันทึกไฟล์ใน R2 และ Metadata ใน Supabase → แสดง Preview/Download ให้ผู้มีสิทธิ์

ตัวอย่างเป้าหมาย: “ทำป้ายโปรโมชั่นพื้นแดง ตัวหนังสือขาว” → AI เสนอพื้นหลัง ข้อความ รูปทรงและตำแหน่ง → PrintFlow สร้างวัตถุที่แก้ไขทีละชิ้นได้ กระบวนการ AI นี้ยังไม่ได้ implement ใน Local Editor ปัจจุบัน

## 5. Technology Stack ที่ตกลง

| Component | Technology | หน้าที่ |
| --- | --- | --- |
| Frontend | React + Vite | Web Application |
| UI | Tailwind CSS + shadcn/ui | ส่วนติดต่อผู้ใช้ |
| Hosting | Cloudflare Pages | เสิร์ฟ Frontend |
| Backend | Cloudflare Workers + Hono | API Gateway, AI Router และ Secrets |
| Database | Supabase PostgreSQL | ข้อมูลโครงการ Prompt และประวัติ |
| Authentication | Supabase Auth | บัญชีและการเข้าสู่ระบบ |
| File Storage | Cloudflare R2 | ไฟล์กราฟิกและผลลัพธ์ |
| AI Engine | AI API โดยเริ่มประเมิน TokenMe | คำสั่งออกแบบแบบมีโครงสร้าง งานวิเคราะห์ และคอนเทนต์; ต้องยืนยัน Model/API |
| AI Design Commands | PrintFlow command schema + Browser Editor | ตรวจคำสั่งและสร้าง/แก้ไขวัตถุใน Fabric.js; งานที่ต้องพัฒนาถัดไป |
| Optional Vector Editor Integration | VectorCraft ผ่าน MCP | ทางเลือกสำหรับ AI ควบคุมโปรแกรมเวกเตอร์; ยังไม่เชื่อม ไม่ใช่ runtime บังคับของระบบหลัก |
| Optional Vector Generation | VectorArt.ai | บริการเสริมสร้าง SVG; ตรวจสิทธิ์และค่าใช้จ่ายเมื่อเลือกใช้ |
| Vector Tracing | VTracer WASM | Raster-to-Vector ใน Browser; ต้องทดสอบ |
| Graphic Editor | Fabric.js | Canvas และองค์ประกอบงานกราฟิก |
| Vector Editor | Paper.js | งานเส้นและ SVG ตามขอบเขตที่ทดสอบได้ |
| Scheduler | Cloudflare Cron Triggers | Health Check และ Maintenance |
| Monitoring | Discord Webhook | แจ้งเตือนปัญหา |
| Source Control | GitHub | Repository และ CI/CD |
| Backup Workflow | GitHub Actions + เครื่องมือสำรองข้อมูลที่เลือกภายหลัง | แนวทางประกอบ ต้องออกแบบและทดสอบ |

### สิ่งที่ V5.0 เปลี่ยนจากแผนก่อนหน้า

- React + Vite แทน Next.js
- Workers + Hono แทน Python FastAPI สำหรับ Backend หลัก
- Cloudflare Pages แทนแนวทาง Vercel หรือ Hosting บนเครื่องบริษัท
- R2 เป็นที่เก็บไฟล์หลักแทน Supabase Storage
- Cloudflare Cron Triggers เป็น Scheduler หลัก แทนการพึ่ง GitHub Actions สำหรับ Keep-Alive
- งานกราฟิกที่เหมาะสมย้ายมาทำใน Browser ส่วนงานหนักต้องหาวิธีประมวลผลเพิ่มเติม

Netlify เป็นทางเลือกที่เคยเปรียบเทียบ แต่ไม่ได้เป็น Hosting ที่เลือกในแผนที่บันทึก ไม่รวม OpenCV, Real-ESRGAN หรือ Python Server เป็นส่วนที่พร้อมรันบน Workers Free

### สิ่งที่ V5.1 เปลี่ยนจาก V5.0

- AI API สั่งเครื่องมือของ PrintFlow เป็นเส้นทางหลักของงานออกแบบด้วยข้อความ
- แยก VectorCraft/MCP ออกจาก VectorArt.ai ให้ชัด และเก็บทั้งสองเป็นทางเลือก
- การไม่เชื่อม VectorArt.ai หรือ VectorCraft ไม่ขวางการทำ MVP ของเส้นทางหลัก
- Infrastructure เดิมคงไว้; AI commands, MCP bridge และ provider integration ยังเป็นแผน ไม่ใช่ฟังก์ชันที่ทดสอบแล้ว

## 6. AI Integration และ Graphics Processing

| งาน | แนวทางในแผน | สิ่งที่ต้องยืนยัน |
| --- | --- | --- |
| วิเคราะห์โจทย์ / Caption / Marketing | TokenMe ผ่าน Worker | Endpoint, Model, Auth, ราคา, Rate Limit |
| ข้อความสั่งออกแบบ — แนวทางหลัก | AI API ผ่าน Worker → validated commands → PrintFlow Editor | Model, structured output/tool calling ตามวิธีที่เลือก, command schema, คุณภาพภาษาไทย, ราคา และ Rate Limit |
| AI ควบคุม VectorCraft — ทางเลือก | AI Agent/MCP Client → VectorCraft MCP | คำสั่งที่รองรับ รุ่นแอป runtime/bridge การเข้าถึงไฟล์ License และการส่งออกจริง |
| สร้าง SVG ผ่านบริการเฉพาะ — เสริม | VectorArt.ai ผ่าน Worker เมื่อเลือกใช้ | สิทธิ์บัญชี API, ราคา, เงื่อนไขใช้งาน, ชนิดไฟล์ และคุณภาพ |
| AI สร้างภาพแล้วแปลงเป็นเวกเตอร์ — เสริม | Image-generation API ที่เลือกภายหลัง → VTracer ใน Browser | Provider/Model ที่สร้างภาพได้ ค่าใช้จ่าย และคุณภาพเส้นหลัง tracing; ไม่สมมติว่า TokenMe รองรับแล้ว |
| Vector Tracing | VTracer WASM ใน Browser | Package/Build, License, Browser Support, ความเร็ว |
| ปรับสี / Resize | Browser | ขนาดภาพสูงสุดและคุณภาพ |
| Canvas / SVG Editing | Fabric.js + Paper.js | การแปลงข้อมูลระหว่าง Editor และการรักษาคุณสมบัติ SVG |
| Mockup Perspective | Browser | วิธีพัฒนาจริงและผลทดสอบภาพ |
| Image Upscaling | เครื่องบริษัทหรือบริการเพิ่มเติม | Engine, เวลา, คุณภาพ, ต้นทุน |
| Background Removal / Cut Contour | เคยเสนอเป็นงานที่อาจไม่ต้องใช้ AI API | Engine และวิธีทำใน V5.0 ยังไม่ได้เลือก |

**ข้อเสนอสำหรับการเชื่อม API:** ทำ Adapter แยกผู้ให้บริการ ตรวจ Timeout/Rate Limit บันทึกสถานะงาน และป้องกันการส่งคำขอซ้ำที่ทำให้คิดเงินซ้ำ หากต้องใช้ Queue, Callback หรือบริการเสริม ให้ประเมินต้นทุนก่อนเพิ่มเข้า Stack

### 6.1 ขอบเขตคำสั่ง AI สำหรับ MVP

- เริ่มจากเพิ่ม/แก้ข้อความ สี่เหลี่ยม วงกลม สีพื้นหลัง สีวัตถุ ตำแหน่ง ขนาด และการหมุนตามความสามารถของ Editor
- ให้ AI ส่งข้อมูลตาม schema ที่กำหนด เช่น JSON commands หรือ tool calls ตามที่ Model รองรับ ไม่รัน JavaScript/HTML/SVG ดิบที่โมเดลส่งมาโดยตรง
- ตรวจชนิดคำสั่ง Object ID ข้อความ สี หน่วยวัด จำนวนวัตถุ และค่าขอบเขตก่อนนำไปใช้; คำตอบผิด schema ต้องปฏิเสธโดยรักษางานเดิม
- ใช้หน่วยวัดตาม schema ปัจจุบันของ PrintFlow และแปลงหน่วยอย่างชัดเจนก่อนวาด ไม่ให้โมเดลเดาว่าเป็น cm หรือ px
- ใช้ชุดคำสั่งกับสำเนาเอกสารก่อน แล้วบันทึกเป็นการแก้ไขที่ย้อนกลับได้; ตรวจ revision เพื่อไม่เขียนทับงานที่ผู้ใช้แก้ระหว่างรอ AI
- ส่งบริบทชิ้นงานให้ provider เท่าที่จำเป็น พร้อมจำกัด prompt/output, timeout, retry และงบประมาณ
- งานซับซ้อนที่เกินข้อความ/รูปทรงต้องเพิ่มเครื่องมือและทดสอบก่อน ไม่รับรองว่าจะวาดภาพทุกประเภทหรือเตรียมไฟล์พิมพ์ได้จาก prompt เดียว

### 6.2 VectorCraft และบริการเสริม

[VectorCraft ของ ArtCraft](https://www.getartcraft.com/apps/vectorcraft) ระบุว่ามี MCP server ให้ AI agent สั่งเครื่องมือและส่งออก SVG/PDF ได้ จึงเป็นทางเลือกสำหรับใช้เครื่องมือเวกเตอร์เพิ่มเติม แต่ยังต้องยืนยันวิธีเชื่อมและเวอร์ชันที่ใช้งานจริง ไม่ถือว่า Cloudflare Worker เรียก desktop MCP ได้โดยตรง หรือรองรับการรัน VectorCraft แล้ว หากใช้ desktop bridge จะทำงานได้เมื่อเครื่องนั้นเปิดอยู่ จึงไม่เป็น dependency ของระบบ Cloud หลัก

[VectorArt.ai](https://docs.vectorart.ai/) มี API แยกสำหรับสร้างเวกเตอร์ การสมัคร/เชื่อมบริการนี้พิจารณาเมื่อเส้นทางหลักให้ผลไม่เพียงพอ และไม่เป็นเกณฑ์บังคับก่อนเริ่ม MVP

**Vector-first:** เป้าหมายคือไฟล์ Vector ที่แก้ไขต่อใน Illustrator ได้ ไม่ใช่คำรับประกันว่าจะสร้างไฟล์ `.ai` แบบ Native ได้ การเก็บ `.ai` ใน R2 ไม่เท่ากับการมีระบบสร้าง `.ai` ต้องทดสอบ SVG/รูปแบบส่งออกที่เลือกกับงานจริง โดยเฉพาะข้อความ ฟอนต์ เส้น และสี

## 7. Database, Authentication & Storage

### 7.1 การแบ่งข้อมูลตามแผน

| ประเภทข้อมูล | ที่เก็บ |
| --- | --- |
| User Account / Authentication | Supabase Auth |
| Project Information | Supabase PostgreSQL |
| AI Prompt / Generation History | Supabase PostgreSQL |
| SVG / Vector / PNG / JPG / Mockup / PDF | Cloudflare R2 |
| ไฟล์ `.ai` ขนาดใหญ่ | Local Storage หรือ R2 ตามปริมาณและการเข้าถึง |

การระบุ PDF หรือ `.ai` เป็นประเภทที่จัดเก็บได้ในแผน ไม่ยืนยันว่ามีฟังก์ชันสร้างไฟล์เหล่านี้แล้ว

### 7.2 โครงสร้างข้อมูลตั้งต้น — ข้อเสนอสำหรับพัฒนา

- `projects`: เจ้าของโครงการ ชื่อ สถานะ และเวลาปรับปรุง
- `assets`: Project ID, R2 Object Key, ประเภทไฟล์ ขนาด และเจ้าของไฟล์
- `generation_jobs`: Provider, สถานะงาน และการอ้างอิงผลลัพธ์
- `usage_records`: ปริมาณการใช้และต้นทุนที่ผู้ให้บริการรายงานหรือที่ประมาณการไว้
- `system_health`: สถานะและเวลาตรวจสอบระบบ โดยใช้แถวเดียวสำหรับ Health Check ตามแนวทางเดิม

มี migration และการทดสอบ RLS ในเครื่องแล้วตาม [PROGRESS](docs/PROGRESS.md) แต่ยังไม่ทดสอบ Supabase/R2 จริง โครงสร้างประวัติ AI commands, revision และการเชื่อม provider ยังต้องพัฒนาต่อ และต้องเตรียมแนวทางแยกบริษัทก่อนขยายเป็น SaaS

## 8. Cron Jobs, Keep-Alive & Maintenance

**ตกลงในแผน:** ใช้ Cloudflare Cron Triggers ตรวจ Supabase ทุก 6 ชั่วโมง เพื่อลดความเสี่ยงถูก Pause โดยไม่ต้องเปิดเครื่องบริษัททิ้งไว้

**ข้อจำกัดที่ต้องคงไว้:** Cron ไม่รับประกันว่าจะป้องกัน Pause ได้ และ Health Check ที่เสนอไม่ได้ Resume โครงการที่ถูก Pause แล้ว

### 8.1 ตารางงานจากข้อเสนอในบทสนทนา

| งาน | ความถี่ | แนวทาง |
| --- | --- | --- |
| Supabase Keep-Alive / Database Health Check | ทุก 6 ชั่วโมง | Scheduled Worker ตรวจอ่าน/อัปเดตข้อมูล Health แถวเดียว |
| System Health Check | ทุก 1 ชั่วโมง | ตรวจจุดสำคัญของระบบตามขอบเขตที่กำหนด |
| Storage Usage Monitoring | ทุกวัน | วัดพื้นที่และ Operations เทียบงบ/โควตา |
| API Availability Check | ทุกวัน | ใช้ Status Endpoint ที่ไม่คิดเงินถ้ามี; วิธีจริงยังไม่เลือก |
| Database Backup | ทุกสัปดาห์ | Backup Workflow และปลายทางที่ต้องเลือก |
| Storage Backup | ทุกสัปดาห์ | สำเนาไฟล์และรายการ Object ไปยังปลายทางที่กำหนด |
| Temporary File Cleanup | ทุกสัปดาห์ | ลบเฉพาะไฟล์ชั่วคราวที่ครบอายุและไม่ถูกใช้งาน |
| Usage Report | ทุกเดือน | รายงาน API, Storage และข้อผิดพลาด |
| Discord Alert | เมื่อพบปัญหา | แจ้งประเภทปัญหาและรหัสงานโดยไม่ส่ง Secrets |

ความถี่นอกเหนือจาก Keep-Alive เป็นรายละเอียดประกอบที่เสนอไว้ การจับคู่งานกับจำนวน Trigger ต้องออกแบบภายใต้โควตาที่ตรวจสอบแล้ว อาจรวมงานรายวัน/รายสัปดาห์ในตัวจัดตารางเดียว และใช้ GitHub Actions สำหรับ Backup

### 8.2 เวลา Keep-Alive

ตัวอย่าง Expression ที่รักษาเวลาจากแผนเดิม:

```cron
0 5,11,17,23 * * *
```

- กำหนดให้ Scheduler ประเมิน Expression เป็น UTC และตรวจพฤติกรรมจริงก่อน Deploy
- ตรงกับเวลาไทย **00:00, 06:00, 12:00 และ 18:00 น.** เมื่อเรียงตามวันท้องถิ่น
- 4 ครั้ง/วัน, 28 ครั้ง/สัปดาห์, ประมาณ 120 ครั้งในเดือน 30 วัน
- จำนวนนี้นับเฉพาะ Keep-Alive ไม่รวม Retry, Health Check รายชั่วโมง และงานอื่น
- Expression นี้เป็นข้อเสนอการตั้งค่า ยังไม่ได้ติดตั้งใน Cloudflare

### 8.3 พฤติกรรม Health Check ที่ต้องออกแบบ

1. เรียกฐานข้อมูลจริงและตรวจผลลัพธ์ ไม่ถือว่าหน้าเว็บเปิดได้แปลว่าฐานข้อมูลปกติ
2. ตรวจว่ามีแถว Health ที่คาดไว้และอัปเดตสำเร็จ โดยไม่เพิ่ม Record ทุกครั้ง
3. กำหนด Timeout และ Retry แบบจำกัดจำนวน
4. แจ้ง Discord เมื่อผิดพลาด โดยลดการแจ้งซ้ำในเหตุการณ์เดียวกัน
5. Health Check ต้องไม่เรียก AI generation ที่คิดเงิน ไม่ว่าจะเป็น TokenMe หรือ provider เสริมที่เลือกภายหลัง
6. มีวิธีตรวจจับ Cron ที่ไม่ทำงาน เช่น ตรวจเวลาสำเร็จล่าสุดจากตัวตรวจภายนอก; วิธีนี้ยังต้องเลือก

## 9. Security & API Key Management

### 9.1 ข้อกำหนดที่มีในบทสนทนา

- เก็บ API Secrets ฝั่ง Backend และใช้ระบบ Secrets ของบริการที่รันงาน
- ห้ามใส่ Supabase Service Role Key ใน Frontend หรือ Commit ลง GitHub
- ตัวอย่างเดิมใช้ Service Role Key สำหรับ Health Check แต่แนะนำให้เปลี่ยนเป็น Credential ที่จำกัดสิทธิ์ก่อน Production
- ตาราง `system_health` ในตัวอย่างเดิมเปิด RLS และไม่ให้ `anon`/`authenticated` อ่านหรือแก้ไข

### 9.2 ข้อเสนอเพื่อทำแผนให้พร้อมพัฒนา

| ขอบเขต | สิ่งที่ต้องทำและตรวจสอบ |
| --- | --- |
| Worker Secrets | เก็บ AI provider key และ Discord Webhook ฝั่ง Server; VectorArt.ai Key จำเป็นเฉพาะเมื่อเปิดบริการเสริมนี้ |
| AI Commands | ตรวจ schema/allowlist และ revision ก่อนใช้คำสั่ง; ไม่รันโค้ดจากโมเดล ไม่เปิดให้ข้ามสิทธิ์โครงการหรือเรียก URL ตามอำเภอใจ |
| Optional MCP | หากเลือก VectorCraft ให้จำกัดไฟล์/คำสั่งของ bridge และวิธีเข้าถึง; ไม่เปิด desktop MCP เป็น public endpoint โดยไม่มีการตรวจสิทธิ์ |
| Supabase Authorization | ตรวจ Session/Token และเจ้าของทรัพยากร; ใช้ RLS สำหรับข้อมูลผู้ใช้/โครงการ |
| Privileged Credentials | ลดสิทธิ์และแยก Credential งานดูแลระบบ; Service Role ที่ข้าม RLS ต้องไม่ใช้กับคำขอผู้ใช้โดยไม่มีการตรวจสิทธิ์ |
| Frontend Build | ตัวแปร Build ที่ส่งไปกับ JavaScript ถือว่าเปิดเผยได้ ห้ามเก็บ Secret ในตัวแปรที่ถูกฝังในหน้าเว็บ |
| R2 | ใช้ Private Access เป็นค่าเริ่มต้น; ออกลิงก์อายุสั้นหรือส่งไฟล์ผ่านช่องทางที่ตรวจสิทธิ์แล้ว |
| Upload / SVG | จำกัดขนาดและชนิดไฟล์ ตรวจเนื้อหา SVG และป้องกัน Script/External Resource ที่ไม่ปลอดภัยก่อน Preview |
| API Abuse | จำกัดการเรียกตามผู้ใช้และกำหนด Budget/Usage Limit ก่อนเรียกบริการที่คิดเงิน |
| Logs / Discord | ไม่บันทึก API Key, Token, Webhook URL หรือข้อมูลลูกค้าที่ไม่จำเป็น |
| Backup | จำกัดผู้เข้าถึงและปกป้องข้อมูลสำรองเทียบเท่าข้อมูลจริง |
| Rotation | มีวิธีเปลี่ยนและเพิกถอน Key เมื่อรั่วไหลหรือเปลี่ยนผู้ดูแล |

รายการนี้เป็นข้อกำหนดเสนอ ไม่ใช่ผล Security Audit ต้องทดสอบสิทธิ์ข้ามผู้ใช้ การเข้าถึงไฟล์ และการรั่วของ Secrets ก่อนเปิดใช้จริง

## 10. Backup & Monitoring

**ตกลงในแผน:** มี Backup และ Monitoring อัตโนมัติ ใช้ GitHub/Workflow เป็นส่วนประกอบ และ Discord Webhook สำหรับแจ้งเตือน

**รายละเอียดที่เสนอ:** สำรอง Database และ Storage ทุกสัปดาห์ตามแผนก่อนหน้า ใช้ Supabase CLI หรือเครื่องมือที่เหมาะสมหลังตรวจสอบขอบเขตข้อมูลที่สำรองได้ และเก็บไปยัง External Storage ที่ยังไม่ได้เลือก

สิ่งที่ต้องกำหนดก่อนพัฒนา:

- ปลายทางสำรอง จำนวนชุดที่เก็บ ระยะเวลาเก็บ และต้นทุนพื้นที่/การโอนข้อมูล
- ขอบเขตข้อมูล Database/Auth/ไฟล์/Configuration ที่ต้องกู้คืนได้
- วิธีเชื่อมข้อมูล Metadata ใน Supabase กับไฟล์ใน R2 ให้สอดคล้องกัน
- เวลากู้คืนที่ยอมรับได้และปริมาณข้อมูลที่ยอมเสียได้; สำรองรายสัปดาห์เพียงอย่างเดียวอาจสูญเสียงานนับจากรอบสำรองล่าสุด
- ขั้นตอน Restore และการทดสอบกู้คืนอย่างน้อยหนึ่งรอบก่อนนำไปพึ่งพาจริง
- ผู้รับผิดชอบเมื่อแจ้งเตือน รวมถึงเมื่อ Discord หรือ Workflow เองล้มเหลว

Git Repository สำหรับ Source Code ไม่ใช่ Backup ของข้อมูลและไฟล์ลูกค้า และการมีไฟล์ใน R2 เพียงชุดเดียวไม่ถือว่าได้ทำระบบสำรองแล้ว

## 11. Cost Assumptions

### 11.1 แบบจำลองต้นทุนตามแผน

| รายการ | สมมติฐานต้นทุน | เงื่อนไข/สถานะ |
| --- | --- | --- |
| Cloudflare Pages | เป้าหมาย 0 บาท/เดือน | ภายในแพ็กเกจและข้อจำกัดที่ต้องยืนยัน |
| Cloudflare Workers + Cron | เป้าหมาย 0 บาท/เดือน | Requests, CPU, จำนวน Trigger และข้อจำกัดอื่นต้องอยู่ในโควตา |
| Cloudflare R2 | เป้าหมาย 0 บาท/เดือน | Storage และ Operations ต้องอยู่ใน Free Tier; ตรวจเงื่อนไขเปิดใช้ Billing |
| Supabase Database + Auth | เป้าหมาย 0 บาท/เดือน | อยู่ใน Free Plan และยอมรับข้อจำกัด/ความเสี่ยง Pause |
| GitHub + GitHub Actions | เป้าหมาย 0 บาท/เดือน | ภายในสิทธิ์บัญชีและโควตา Workflow/Artifact |
| Discord Webhook | สมมติฐาน 0 บาท/เดือน | ต้องตรวจข้อจำกัดการใช้งาน |
| SSL / Provider Subdomain | สมมติฐาน 0 บาท/เดือน | ตามบริการที่เลือกและเงื่อนไขปัจจุบัน |
| AI API / TokenMe | มีค่าใช้จ่ายตามการใช้งาน | สำหรับคำสั่งออกแบบ วิเคราะห์ และคอนเทนต์; ต้องยืนยันแพ็กเกจ/Model/ราคา |
| VectorArt.ai — เสริม | นับเฉพาะเมื่อเลือกใช้ | ไม่ใช่ค่าใช้จ่ายบังคับของ MVP; ต้องยืนยัน API และวิธีคิดเงิน |
| VectorCraft/MCP — ทางเลือก | ประเมินเพิ่มเมื่อเลือกใช้ | แยกค่า AI provider, เครื่องหรือ bridge และการดูแลระบบ; ยังไม่มีประมาณการ |
| Custom Domain | จ่ายเพิ่มถ้าเลือกใช้ | ค่าจดและต่ออายุ |
| Backup Destination | ยังไม่ทราบ | พื้นที่ การโอนข้อมูล และระยะเวลาเก็บ |
| Upscaling / งานประมวลผลเพิ่มเติม | ยังไม่ทราบ | ค่า API/เครื่อง/ไฟฟ้าตามวิธีที่เลือก |

**ต้นทุนหลักด้าน AI คือ provider ที่ใช้สร้างคำสั่งและคอนเทนต์** ส่วน VectorArt.ai, Image-generation API และ VectorCraft/MCP นับเฉพาะเมื่อเปิดใช้ อาจมีค่าใช้เกินโควตา Backup, Domain หรือบริการเสริมด้วย ยังไม่มีปริมาณงานเพียงพอให้ประเมินยอดรายเดือนจริง

```text
ต้นทุนรวมต่อเดือนโดยประมาณ
  = AI API สำหรับคำสั่งออกแบบ/วิเคราะห์/คอนเทนต์ (เริ่มประเมิน TokenMe)
  + VectorArt.ai หรือ Image-generation API (เฉพาะเมื่อใช้)
  + Runtime/Bridge ของ VectorCraft MCP (เฉพาะเมื่อใช้; ไม่นับค่า AI ซ้ำ)
  + ค่า Infrastructure ที่เกิน Free Tier/แพ็กเกจที่ต้องอัปเกรด
  + Backup + บริการประมวลผลเพิ่มเติม
  + ค่า Domain เฉลี่ยต่อเดือน (ถ้ามี)
  + ภาษี/อัตราแลกเปลี่ยน/ต้นทุนอื่นที่เกี่ยวข้อง
```

สูตรนี้เป็นกรอบประมาณการ ไม่ใช่ใบเสนอราคา และยังไม่รวมค่าพัฒนา ดูแลระบบ อุปกรณ์ อินเทอร์เน็ต หรือ License โปรแกรมงานออกแบบที่บริษัทอาจใช้อยู่

### 11.2 ข้อมูลที่ต้องเก็บเพื่อประเมินต้นทุนจริง

- จำนวนผู้ใช้และงานต่อวัน แยกงาน Browser, AI commands/คอนเทนต์ และบริการเสริมที่เปิดใช้จริง
- ปริมาณ Token/การสร้างภาพหรือ Vector รวม Retry และงานที่ไม่สำเร็จแต่ถูกคิดเงิน
- ขนาดไฟล์เฉลี่ย ระยะเวลาเก็บ จำนวนสำเนา Backup และจำนวน Download
- Worker Requests/CPU, R2 Storage/Operations และ Database Usage
- โควตาแจ้งเตือนและเพดานใช้จ่ายที่บริษัทยอมรับ

อย่าสมมติว่าการมี Budget Alert จะหยุดค่าใช้จ่ายให้อัตโนมัติ ต้องตรวจวิธีจำกัดงานและพฤติกรรมเมื่อเกินโควตาของแต่ละบริการ

### 11.3 ตัวเลขที่เคยกล่าวไว้ — ยังไม่ตรวจสอบใหม่

| รายการจากบทสนทนา | ตัวเลขที่เคยอ้าง | วิธีใช้ในเอกสารนี้ |
| --- | --- | --- |
| Workers Free Requests | 100,000/วัน | ใช้เป็นรายการตรวจสอบ ห้ามยึดเป็นโควตาปัจจุบัน |
| Workers CPU / Memory | 10 ms / 128 MB | ต้องแยกตรวจ HTTP และ Scheduled Invocation ตามแพ็กเกจจริง |
| Cron Triggers | 5 รายการ/บัญชี | ต้องยืนยันขอบเขตบัญชี/Worker และเงื่อนไขปัจจุบัน |
| Supabase Database | 500 MB | ต้องตรวจแพ็กเกจปัจจุบัน |
| Supabase Storage / Egress / MAU | 1 GB / 5 GB / 50,000 | เป็นตัวเลขจากแผนก่อนใช้ R2; ต้องตรวจการนับโควตาแต่ละประเภท |
| Supabase File Size | 50 MB/ไฟล์ | ไม่ใช่ข้อกำหนดขนาดไฟล์ R2 ของ V5.0 |
| Supabase Inactivity Pause | 7 วัน | ต้องตรวจนโยบายและเกณฑ์กิจกรรมปัจจุบัน |

## 12. Development Roadmap — ข้อเสนอลำดับงาน

| ระยะ | งาน | หลักฐานก่อนผ่านระยะ |
| --- | --- | --- |
| 0 — Validate | ตรวจ AI API/Model สำหรับคำสั่งออกแบบ ราคา/License/Quota และทดสอบ VTracer WASM | มีตัวอย่างคำสั่งที่ผ่าน schema พร้อม API response และต้นทุนยืนยัน; VectorCraft/VectorArt.ai ตรวจเพิ่มเฉพาะเมื่อเลือกใช้ |
| 1 — Foundation | Pages, Worker, Auth, Database, R2 และ Secrets | Login, สิทธิ์โครงการ, Upload/Download และ Deploy ทดสอบผ่าน |
| 2 — Graphic MVP | Editor, AI commands สำหรับข้อความ/รูปทรง/สี/ตำแหน่ง, Resize/Color, Tracing และ Export | Prompt สร้างวัตถุที่แก้ไขและย้อนกลับได้; คำตอบผิด schema ไม่ทำลายงาน; SVG เปิดและแก้ไขใน Illustrator ได้ตามเกณฑ์ |
| 3 — Remaining Modules | Vinyl, Mockup และ Marketing | ทดสอบงานจริงแต่ละโมดูลและตรวจคุณภาพโดยผู้ใช้งาน |
| 4 — Operations | Cron, Alert, Usage Tracking, Backup/Restore และ Cleanup | มีหลักฐานรันตามเวลา รับแจ้งเตือน กู้คืนข้อมูล และไม่ลบไฟล์ใช้งาน |
| 5 — Internal Pilot | ทดลองภายในบริษัทและวัดต้นทุน | รายงานคุณภาพ ความเร็ว ข้อผิดพลาดและต้นทุนจากงานจริง |
| 6 — SaaS Assessment | พิจารณา Multi-tenant, Billing และการรองรับผู้ใช้ภายนอก | มีขอบเขตและแผนต้นทุนใหม่ก่อนเริ่ม |

ยังไม่มีการตกลงวันส่งมอบ ผู้รับผิดชอบ งบประมาณพัฒนา หรือ Scope MVP แบบละเอียด

## 13. Unverified Items & Acceptance Checklist

### ต้องยืนยันก่อนยึด Architecture เป็นแผนพร้อมพัฒนา

- [ ] TokenMe: ยืนยัน Endpoint, Auth, Model ที่รองรับคำสั่งออกแบบแบบมีโครงสร้าง, Rate Limits, ราคา, ข้อมูลที่เก็บ และสิทธิ์ใช้งานเชิงพาณิชย์ จาก [console ที่ผู้ใช้ระบุ](https://www.tokenme.limited/console/playground)
- [ ] AI commands: schema/allowlist, หน่วยวัด, จำนวนวัตถุ, revision/undo, error handling และตัวอย่าง prompt ภาษาไทยที่ทดสอบจริง
- [ ] VTracer WASM: Build/Package ที่เลือก License และการรันใน Browser เป้าหมาย
- [ ] Fabric.js/Paper.js: ขอบเขตการใช้งานร่วมกันและการแลกเปลี่ยน SVG โดยไม่ทำข้อมูลสำคัญหาย
- [ ] Cloudflare: Free Tier, ข้อกำหนดใช้งานบริษัท, Limits ของ Workers/Cron และการคิดเงิน R2
- [ ] Supabase: Quota, นโยบาย Pause, วิธี Restore/Resume และขอบเขต Backup ที่ใช้ได้จริง
- [ ] ประเมินงานภาพหนักและไฟล์ใหญ่บนเครื่องที่บริษัทใช้จริง

### ตรวจเพิ่มเฉพาะเมื่อเลือกใช้ทางเลือก/บริการเสริม

- [ ] VectorCraft/MCP: รุ่นแอป/License, command coverage, runtime/bridge, สิทธิ์ไฟล์ และผลส่งออกจริง; ไม่ใช่เงื่อนไขบังคับของ MVP หลัก
- [ ] VectorArt.ai: สิทธิ์ใช้ API ของบัญชี, แพ็กเกจ/ค่าใช้จ่าย, รูปแบบไฟล์ และสิทธิ์ในผลงาน; ไม่ต้องสมัครเพื่อเริ่ม MVP
- [ ] Image-generation API → VTracer: Model ที่รองรับภาพจริง ค่าใช้จ่ายและคุณภาพเส้นหลังแปลง

### ต้องทดสอบก่อนเปิดใช้ภายในบริษัท

- [ ] Deploy Pages และ Worker จริงพร้อมตรวจ Secrets ไม่ปรากฏใน Frontend/Repository/Logs
- [ ] ผู้ใช้เข้าถึงได้เฉพาะ Project/Asset ที่ได้รับสิทธิ์ และ R2 ไม่เปิดเผยโดยไม่ตั้งใจ
- [ ] SVG/Vector ตัวอย่างแก้ไขต่อใน Illustrator ได้; ตรวจเส้น ฟอนต์ ขนาดและสี
- [ ] กำหนดมาตรฐานงานพิมพ์/เส้นตัด และทดสอบกับกระบวนการผลิตจริง
- [ ] Cron ทำงานทุก 6 ชั่วโมงตามเวลาที่ต้องการ และตรวจพบความล้มเหลวได้
- [ ] ตรวจสถานการณ์ Supabase ถูก Pause โดยมีขั้นตอนให้ผู้ดูแลกู้บริการกลับมา
- [ ] Backup ใช้งานได้และ Restore ทั้งข้อมูลอ้างอิงกับไฟล์จริงได้ครบ
- [ ] Cleanup ไม่ลบไฟล์ต้นฉบับหรือผลลัพธ์ที่ยังต้องใช้
- [ ] จำกัด Retry/การส่งงานซ้ำ/งบ AI และตรวจการคิดเงินจากผู้ให้บริการ
- [ ] AI commands สร้างวัตถุที่แก้ไขได้ ย้อนกลับได้ และไม่เขียนทับ revision ใหม่; คำตอบผิดรูปแบบถูกปฏิเสธโดยไม่ทำลายงานเดิม
- [ ] มีข้อมูลต้นทุนจริงและผู้รับผิดชอบรับ Alert ก่อนพึ่งพาระบบในงานประจำ

## 14. ข้อสรุปสำหรับเริ่มงานต่อ

แผนหลักคือ **React + Vite บน Cloudflare Pages, Workers + Hono เป็น Backend, Supabase เป็น Database/Auth และ R2 เป็น File Storage** พร้อม 4 โมดูล Graphic Studio, Vinyl Designer, Mockup Studio และ Marketing Studio

แนวทาง AI หลักคือ **AI API → คำสั่งที่ผ่านการตรวจ → เครื่องมือใน PrintFlow → วัตถุเวกเตอร์ที่แก้ไขต่อได้** โดยเริ่มประเมิน TokenMe ตาม Model/API ที่ยืนยัน ส่วน **VectorCraft/MCP เป็นทางเลือก และ VectorArt.ai เป็นบริการเสริมที่ไม่จำเป็นต่อ MVP** งานภาพประกอบอาจเลือก AI สร้างภาพแล้วแปลงด้วย VTracer ภายหลัง

ใช้ Browser ประมวลผลกราฟิกและคงแผน Cloudflare Cron Triggers ตรวจ Supabase ทุก 6 ชั่วโมง เป้าหมายค่า Infrastructure 0 บาทขึ้นกับโควตาและรูปแบบใช้งานจริง

มี Local Foundation/Graphic Editor แล้ว แต่กระบวนการ AI ข้างต้นยังเป็นงานที่จะพัฒนา ขั้นถัดไปคือยืนยัน TokenMe Model/API และออกแบบ command schema ที่ต่อกับเครื่องมือปัจจุบัน พร้อมดำเนินงาน Foundation/การทดสอบตาม [PROGRESS](docs/PROGRESS.md)
