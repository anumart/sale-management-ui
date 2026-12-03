# AGENTS.md - กติกาสำหรับ AI ที่เขียนโค้ดใน repo นี้

Front-end ของระบบ Bangkok Flower Sale Management: Vite, React, TypeScript, TanStack Router/Query, zustand, Tailwind
ตอนนี้ข้อมูลส่วนใหญ่เป็น mock ในเบราว์เซอร์ กำลังย้ายไปเรียก `sale-management-api` ทีละส่วน

## อ่านก่อนทำ
1. ใบงานที่ได้รับ (อยู่ใน `../sale-management-api/docs/tasks/`) และเฉพาะเอกสารที่ใบงานระบุ
2. [DESIGN.md](DESIGN.md) ก่อนสร้างหรือแก้ UI ทุกครั้ง
3. [README.md](README.md) หัวข้อโครงสร้างโฟลเดอร์และ Conventions

ห้ามอ่าน `PROCUREMENT_SYSTEM_DESIGN.md` หรือ `PROCUREMENT_SYSTEM_SPEC.md` ทั้งไฟล์ ให้ค้นหาหัวข้อแล้วอ่านเฉพาะช่วงนั้น

## กติกา UI
- ใช้ control กลางใน `src/components/ui` ก่อนเขียน markup ใหม่
- สี, radius, เงา, ขนาดตัวอักษร ใช้ token ใน `src/styles/index.css` ห้ามใส่ hex ใน component
- token ใหม่ต้องเพิ่มใน `@theme` และ DESIGN.md ในการแก้ครั้งเดียวกัน ขนาดตัวอักษรใหม่ลงทะเบียนใน `src/lib/cn.ts` ด้วย
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย ชื่อในโค้ดและคอมเมนต์เป็นภาษาอังกฤษ

## กติกาการเรียก API
**อ่าน [docs/api-integration-rules.md](docs/api-integration-rules.md) ให้จบก่อนแตะโค้ดที่เกี่ยวกับ API** (กฎ R1-R27 ข้อละไม่กี่บรรทัด) สรุปสั้น:
- ใช้ `http` จาก `src/lib/http.ts` เท่านั้น แต่ละ feature มี `api.ts` (แม่แบบ `src/features/auth/api.ts`)
- ข้อมูลจาก API อยู่ใน React Query เท่านั้น ห้ามเก็บใน zustand
- สัญญาคือ OpenAPI ของ API จริง (`src/api/schema.d.ts` เมื่อมี) รองลงมา `../sale-management-api/docs/reference/API.md` ถ้าไม่ตรงกัน ให้หยุดและแจ้ง ห้ามแก้ด้วยการเดา
- endpoint ที่ย้ายแล้วยังต้องมี mock handler ใน `src/mocks/handlers.ts` ที่ตอบรูปเดียวกับ API จริง โหมด mock ต้องใช้งานได้เสมอ

## หยุดแล้วถาม เมื่อ
schema/API.md/mock ขัดกัน · ใบงานขัดกับกฎ · กฎธุรกิจไม่ชัด · ข้อ D-xx ยังรอคำตอบ · ต้องเพิ่ม package · ต้องแก้นอกขอบเขตใบงาน · ตัวตรวจ fail และแก้ไม่ได้โดยไม่ผ่อนกฎ

## ขอบเขตและความปลอดภัย
- ทำเฉพาะสิ่งที่ใบงานระบุ ไม่ refactor ส่วนอื่น ไม่เดากฎธุรกิจ ถ้าไม่แน่ใจให้ถาม
- ห้ามเพิ่ม npm package โดยไม่ถาม
- ห้าม log หรือเก็บรหัสผ่านลง storage ห้ามใส่ secret ในไฟล์ที่ commit
- ห้าม commit/push ถ้าไม่ได้รับคำสั่ง ห้ามแก้ `src/routeTree.gen.ts` ด้วยมือ

## ตรวจก่อนบอกว่าเสร็จ
```
npm run build        # ตอนนี้มีแค่นี้ เมื่อใบ 06 เสร็จให้ใช้ npm run verify แทน (api:check, typecheck, lint, test, build)
```
ห้ามผ่อนกฎ lint/test หรือใช้ `eslint-disable`/`@ts-ignore` เพื่อให้ผ่าน
ทำขั้นทดสอบด้วยมือในใบงาน แล้วรายงานตามแม่แบบ `../sale-management-api/docs/tasks/_TEMPLATE.md`: ไฟล์ที่แก้ · ผล verify · ผลทดสอบมือรายข้อ · ข้อที่ไม่ได้ทดสอบ · สิ่งที่ยังไม่ทำ · คำถามค้าง
