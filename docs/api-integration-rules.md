# กติกาเชื่อม UI กับ API (บังคับ)

ผู้อ่านคือ AI ทุกตัวที่ทำงานใน repo นี้ อ่านทั้งไฟล์ก่อนแตะ feature ที่เกี่ยวกับ API
ทุกข้อมี **ตัวตรวจ** ถ้าตัวตรวจยังไม่มี (ดูตาราง "สถานะตัวตรวจ" ท้ายไฟล์) ให้ถือข้อนั้นเป็นข้อบังคับที่ผู้รีวิวตรวจด้วยมือ
ถ้ากฎขัดกับใบงาน หรือกฎไม่ครอบคลุมสถานการณ์ที่เจอ: **หยุดแล้วถาม** ห้ามเลือกเอง

## 0. สัญญา (ลำดับความน่าเชื่อถือ)
1. `src/api/schema.d.ts` (สร้างจาก OpenAPI ของ API จริง) ชนะทุกเอกสาร **ก่อนใบ 06/07 เสร็จ ไฟล์นี้ยังไม่มี ให้ใช้ `API.md` เป็นสัญญาชั่วคราวและเมื่อพบว่า API จริงไม่ตรง ให้ปฏิบัติตามข้อ 2**
2. `../sale-management-api/docs/reference/API.md` ใช้อธิบายความหมาย ถ้าไม่ตรง schema (schema ชนะ ตาม D-23) ให้ **หยุดแล้วถามเจ้าของโปรเจกต์ก่อนทุกครั้ง** ห้ามแก้เอกสารหรือโค้ดเอง
3. ห้ามแก้ `schema.d.ts` และ `openapi.json` ด้วยมือ ใช้ `npm run api:gen`
4. ข้อ D-xx ที่ยังรอคำตอบใน `../sale-management-api/docs/decisions-needed.md` ห้ามลงมือส่วนนั้น

## 1. โครงของ feature ที่ต่อ API แล้ว
```
src/features/<name>/
  api.ts       เรียก HTTP เท่านั้น ชนิดมาจาก schema.d.ts  (xxxApi, xxxKeys, useXxx)
  mappers.ts   แปลง DTO <-> โมเดล UI ที่เดียวในระบบ
  types.ts     โมเดลที่ UI ใช้ (ถ้าเหมือน DTO ทุกฟิลด์ ให้ใช้ชนิดจาก schema ตรงๆ ไม่ต้องมี mappers)
```
- **R1** ต้อง: เรียก API ผ่าน `http` จาก `@/lib/http` ใน `api.ts` เท่านั้น · ตัวตรวจ: ESLint `no-restricted-imports` (axios, `@/mocks/*`) และ `no-restricted-syntax` (`fetch`)
- **R2** ต้อง: แปลงชื่อ/ชนิด/ค่าที่ต่างจาก API (วัน 1..7 ↔ `Mon..Sun`, `isActive` ↔ `status`) ที่ `mappers.ts` ที่เดียว ห้ามแปลงในคอมโพเนนต์ · ตัวตรวจ: review + test ของ mapper
- **R3** แม่แบบที่ต้องลอกรูปแบบ: `src/features/users/` (หลังใบ 04 เสร็จ) ระหว่างนี้ใช้ `src/features/auth/api.ts`

## 2. ข้อมูลจากเซิร์ฟเวอร์
- **R4** ห้าม: เก็บข้อมูลที่มาจาก API ใน zustand/localStorage (ยกเว้น token ใน `lib/session.ts`) ใช้ React Query เท่านั้น · zustand ไว้เก็บ UI state (ตัวกรอง, modal เปิด/ปิด)
- **R5** ต้อง: เมื่อย้าย feature ไป API ให้ลบส่วนข้อมูลของ feature นั้นใน `store.ts` / `mockData.ts` ในใบงานเดียวกัน (mock ของโหมด mock ย้ายไป `src/mocks/handlers.ts`) · ตัวตรวจ: ESLint ห้าม import `**/mockData` ใน feature ที่ย้ายแล้ว
- **R6** ต้อง: `xxxKeys` เป็น factory ลำดับชั้น เช่น `['users']`, `['users','list',criteria]`, `['users','detail',id]` mutation invalidate เฉพาะ key ของ feature ตัวเอง
- **R7** ห้าม: optimistic update กับเงิน สต็อก และเปลี่ยนสถานะเอกสาร
- **R8** ต้อง: รายการแบ่งหน้า/ค้นหา/กรองฝั่ง server (`page`, `limit`, `q`, filter ตาม API.md) criteria อยู่ใน query key ห้ามโหลดทั้งตารางมากรองฝั่ง UI
- **R9** ต้อง: ID เป็น `string` (GUID) ทุกที่ที่ต่อ API จริง ห้ามสมมติรูปแบบ (`u-1`) (ข้อมูล mock ของ feature ที่ยังไม่ย้ายใช้รูปเดิมได้จนถึงรอบสลับข้อมูลหลัก) ห้ามแกะ id จาก token ใช้ `GET /me`

## 3. สถานะหน้าและข้อผิดพลาด
- **R10** ต้อง: ทุก query แสดง 3 สถานะ: กำลังโหลด · ว่าง · ผิดพลาดพร้อมปุ่มลองใหม่ (ใช้ component กลางใน `components/ui`; ถ้ายังไม่มีให้สร้างก่อนใช้ ห้ามเขียนซ้ำรายหน้า)
- **R11** ต้อง: ปุ่มส่งฟอร์มปิดขณะ mutation กำลังทำงาน กันกดซ้ำ
- **R12** ต้อง: ใช้ `toApiError` จาก `@/lib/http` ที่เดียวแปลง error ผลลัพธ์ `{ code, message, status, fieldErrors }` (ใบ 06 ขยายจากเดิมที่คืนแค่ `message, status`)
  - `400 VALIDATION_ERROR`: ใส่ `details[].field` ลงช่องฟอร์มที่ตรงกัน ไม่ตรงช่องใดให้แสดง toast
  - `401`: `http` จัดการเอง (refresh แล้ว retry) ห้ามดักซ้ำ
  - `403`: แสดง "ไม่มีสิทธิ์ทำรายการนี้" `404`: แสดงว่าไม่พบข้อมูล
  - `409 CONFLICT`: แสดงข้อความจาก API แล้ว refetch ข้อมูลล่าสุด
  - `429`, `5xx`, network: ข้อความกลางภาษาไทย (ไม่แสดง stack หรือข้อความดิบ)
- **R13** ห้าม: ให้ผู้ใช้เห็นข้อความอังกฤษหรือ JSON ดิบจาก error

## 4. ความถูกต้องของข้อมูล
- **R14** เวลา: API ส่ง ISO 8601 UTC แปลงเป็นเวลาไทยเมื่อแสดงผลด้วยฟังก์ชันใน `lib/format.ts` ที่เดียว ห้ามจัดรูปแบบวันที่/เวลาเองในคอมโพเนนต์ (`toLocale*`, `Intl.DateTimeFormat`, ต่อสตริงเอง)
- **R15** เงินและปริมาณ: เงินเป็น decimal (ตัวเลข JSON ที่มีทศนิยมได้) จำนวนเป็น int (D-22) จัดรูปแบบแสดงผลด้วย `lib/format.ts` ถ้าพบจำนวนที่ต้องมีทศนิยมให้หยุดถาม ห้ามคำนวณยอดรวม/ภาษีซ้ำฝั่ง UI ถ้า API ส่งค่ามาให้แล้ว
- **R16** ความเปลี่ยนแปลงพร้อมกัน: ตาม ADR 003 (`../sale-management-api/docs/adr/003-concurrency-and-numbering.md`) ตาม D-24 เอกสารธุรกรรมที่หลายคนแก้ได้ใช้ version/ETag: ถ้า API ส่งมาใน response ต้องส่งกลับตอนแก้ไข และจัดการ 409 ตาม R12 (master data ไม่ใช้)
- **R17** สิทธิ์: `lib/permissions.ts` ใช้ซ่อนเมนู/ปุ่มเท่านั้น ไม่ใช่การป้องกัน (API บังคับจริง ตาม ADR 004) ห้ามอ้างว่า "ซ่อนปุ่มแล้วปลอดภัย"

## 5. ความปลอดภัย
- **R18** ห้าม: log, `console.*`, หรือเก็บลง storage ซึ่งรหัสผ่าน token และ body ของ `/auth/*` (ยกเว้น token ใน `lib/session.ts`)
- **R19** ห้าม: `dangerouslySetInnerHTML`, `innerHTML`, `eval` กับข้อมูลจาก API · ตัวตรวจ: ESLint
- **R20** ต้อง: ตรวจชนิดและขนาดไฟล์ก่อนอัปโหลด (กฎกลางเมื่อมี endpoint อัปโหลด ยังไม่มีในรอบแรก)
- **R21** ห้าม: ใส่ URL, secret, token จริงในไฟล์ที่ commit ค่าอยู่ใน `.env` (ไม่ commit) และ `.env.example` (ค่าตัวอย่าง)

## 6. Mock และการสลับ
- **R22** ต้อง: endpoint ที่ย้ายแล้วยังมี mock handler โหมด mock ใช้งานได้เสมอ
- **R23** ต้อง: mock คืนรูปเดียวกับ API จริงทุกกรณี: ฟิลด์ camelCase, ID รูปแบบ GUID, error เป็น `{ "error": { "code", "message", "details" } }`, รายการแบ่งหน้าเป็น `{ items, total, page, limit }` · ตัวตรวจ: zod ตรวจตอน dev + test mock parity
- **R24** การสลับ mock/จริง ทำที่ `VITE_REAL_API` (ใบ 02) ห้ามเพิ่มกลไกสลับอื่นในโค้ด feature

## 7. ก่อนส่งงาน
- **R25** ต้อง: `npm run verify` ผ่าน (api:check, typecheck, lint, test, build) แล้วรายงานตามแม่แบบ `../sale-management-api/docs/tasks/_TEMPLATE.md`
- **R26** ห้าม: ผ่อนกฎ ESLint, ปิด rule ด้วยคอมเมนต์ `eslint-disable`, `// @ts-ignore`, ลบหรือข้าม test เพื่อให้ผ่าน ถ้าตัวตรวจผิดพลาด ให้รายงานและหยุด
- **R27** ห้าม: ทำนอกขอบเขตใบงาน เพิ่ม package โดยไม่ถาม refactor ส่วนอื่น

## หยุดแล้วถาม เมื่อ
- schema/API.md/mock ขัดกัน · ใบงานขัดกับกฎ · กฎธุรกิจไม่ชัด · ข้อ D-xx ยังรอคำตอบ · ต้องเพิ่ม package · ต้องแก้นอกขอบเขตใบงาน · ตัวตรวจ fail แล้วแก้ไม่ได้โดยไม่ผ่อนกฎ

## สถานะตัวตรวจ (อัปเดตทุกครั้งที่ใบงาน tooling เสร็จ)
| ตัวตรวจ | ข้อกฎ | สถานะ |
|---|---|---|
| `npm run api:gen` / `api:check` | 0 | มีแล้ว (`src/api/schema.d.ts` สร้างจาก `src/api/openapi.json` และตรวจเทียบอัตโนมัติ) |
| ESLint (`no-restricted-*`, `dangerouslySetInnerHTML`, `ban-ts-comment`, `reportUnusedDisableDirectives`) | R1, R4, R18, R19, R26 | มีแล้ว (`eslint.config.js`, `npm run lint` · กฎห้าม `mockData` ราย feature เพิ่มเมื่อย้ายแต่ละ feature) |
| zod ตรวจ response ตอน dev | R23 | มีแล้ว (`src/api/validators.ts` + interceptor ใน `src/lib/http.ts` สำหรับ `/auth/login`, `/me`, `/users`) |
| vitest: `toApiError`, mock parity, `api:check` | R12, R23 | มีแล้ว (`npm run test` · mapper และ smoke กับ API จริงเพิ่มตามใบงาน feature) |
| `npm run verify` | R25 | มีแล้ว (`api:check`, `typecheck`, `lint`, `test`, `build`) |
