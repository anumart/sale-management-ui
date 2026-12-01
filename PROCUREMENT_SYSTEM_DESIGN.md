# Procurement, Production, Manufacturing & Sales - Design Document

**System**: Purchase Planning, Production & Sales Management System  
**Module**: Purchase Planning with Template/Master + Vehicle Logistics + Production Planning + Manufacturing + Sales  
**Tech Stack**: ASP.NET Core + React + PostgreSQL/SQL Server  
**Version**: 3.0 (Added Production Planning, Manufacturing & Sales flow — target design)  
**Date**: 2024-2026  

> **Scope note**: This is one document covering two very different states. **Procurement & Logistics** (FLOW 1–3b, the Business Context entries for Supplier/Route and Vehicle/Route, Data Architecture entities #1–14, and their API endpoints) are **built** in the current frontend (`src/features/procurement`, `src/features/logistics`). Everything else added in v3.0 — **Production Planning, Manufacturing, Finished Goods & Sales** (FLOW 4–8, the Production Line business context, Data Architecture entities #15–19, and the Production/Manufacturing API endpoints) is **target design only**: no corresponding code exists yet in this repo. Every new subsection is individually marked "(Target Design)" so this stays clear even when a section is read in isolation.

---

## 📋 Table of Contents
1. [System Overview](#system-overview)
2. [Business Context](#business-context)
   - [Supplier & Route Management](#supplier--route-management)
   - [Vehicle & Vehicle Route Management](#vehicle--vehicle-route-management)
   - [Delivery Sheet (ใบส่งของ)](#delivery-sheet-ใบส่งของ)
   - [Driver's Jobs Today (งานวันนี้)](#drivers-jobs-today-งานวันนี้)
   - [Sales Types & Daily Fulfilment (ประเภทการขาย)](#sales-types--daily-fulfilment-ประเภทการขาย)
   - [Production Line & Capacity Management](#production-line--capacity-management-target-design)
   - [System Settings (Configurable Thresholds)](#system-settings-configurable-thresholds)
   - [Users, Roles & Authentication](#users-roles--authentication)
   - [LINE Integration](#line-integration)
   - [Notifications (In-app & LINE)](#notifications-in-app--line)
   - [Audit Log](#audit-log)
3. [User Flows](#user-flows)
   - [FLOW 1: Create Purchase Template](#flow-1-create-purchase-templatemaster)
   - [FLOW 2: Use Template to Create Purchase Orders](#flow-2-use-template-to-create-purchase-orders)
   - [FLOW 2.1: Purchase Order Grouping by Supplier + Route](#flow-21-create-purchase-orders---grouping-by-supplier--route-detailed)
   - [FLOW 3a: Generate & Print Vehicle Run Sheet](#flow-3a-generate--print-vehicle-run-sheet)
   - [FLOW 3b: Record Delivery Receipt](#flow-3b-record-delivery-receipt)
   - [FLOW 4: AI Production Planning](#flow-4-ai-production-planning-target-design)
   - [FLOW 5: Approve & Create Production Orders](#flow-5-approve--create-production-orders-target-design)
   - [FLOW 6: Manufacturing Execution](#flow-6-manufacturing-execution-target-design)
   - [FLOW 7: Finished Goods Registration](#flow-7-finished-goods-registration-target-design)
   - [FLOW 8: Sales & Distribution](#flow-8-sales--distribution)
4. [Data Architecture](#data-architecture)
   - [Production, Inventory & Finished Goods Entities (Target Design)](#production-inventory--finished-goods-entities-target-design)
5. [Frontend Architecture](#frontend-architecture)
   - [UI Components & Screens](#ui-components--screens)
   - [Navigation & Routing](#navigation--routing)
6. [Backend Architecture](#backend-architecture)
   - [API Endpoints](#api-endpoints)
   - [Production Planning & Manufacturing Endpoints (Target Design)](#production-planning--manufacturing-endpoints-target-design)
   - [Purchase Order Generation Logic](#purchase-order-generation-logic--critical-implementation)
   - [Status Lifecycles — Production & Inventory (Target Design)](#status-lifecycles--production--inventory-target-design)
   - [Validation Rules](#validation-rules)
   - [Error Handling & Messages](#error-handling--validation-messages)
7. [Design Guidelines](#design-guidelines)
   - [Color & Typography](#color--typography)
   - [Component Library](#component-library)
   - [Accessibility & UX](#accessibility--ux-guidelines)
8. [Performance & Deployment](#performance--deployment)
   - [Performance Considerations](#performance-considerations)
   - [Responsive Design](#responsive-design-breakpoints)
9. [Implementation Notes](#implementation-notes)
10. [Risks & Mitigation (Production Planning)](#risks--mitigation-production-planning)
11. [Implementation Roadmap](#implementation-roadmap)
12. [Future Enhancements](#future-enhancements)

---

## System Overview

### Purpose
Purchase Planning Template/Master system ช่วยให้พนักงานจัดซื้อสามารถ:
1. สร้าง Purchase Plan Template จากยอดขายในอดีต
2. ใช้ Template เพื่อวางแผนการสั่งซื้อจากหลาย Suppliers
3. สร้าง Purchase Orders (PO) จากแผนที่เตรียมไว้
4. จัดการเส้นทางรถและสร้าง Run Sheet สำหรับจัดส่ง

### Key Features
- ✅ Search & create template from sales history
- ✅ View raw materials summary by supplier & route
- ✅ Multi-supplier, multi-route ordering with tracking
- ✅ Automatic purchase order generation (one PO per Supplier; pickup point per line)
- ✅ Vehicle & vehicle route management (master data)
- ✅ Vehicle run sheet generation & printing (pickup trips — several per vehicle/driver per day allowed)
- ✅ Delivery sheets (route / direct) built as mock UI 2026-10-26 · ✅ driver's jobs today (`/my-jobs`) built as mock UI 2026-12-01
- ✅ Inventory reservation & balance checking
- ⏳ AI-based production planning (target design — FLOW 4-5, not yet implemented)
- ⏳ Manufacturing execution & QC tracking (target design — FLOW 6, not yet implemented)
- ⏳ Finished goods batch registration & traceability (target design — FLOW 7, not yet implemented)
- ⏳ Sales & distribution — FLOW 8: consignment / fixed order / export designed 2026-10-26 (export details open), orders · visits · invoices partly built
- ✅ System settings — admin-tunable warning thresholds with change history (`/admin/settings`; code currently at `/settings`)
- ✅ Users, roles (admin / staff / driver / production), phone + password login, profile — mock UI 2026-12-01; backend not built
- ✅ Notifications, LINE OA settings, LINE delivery log and Audit Log — mock UI 2026-12-01; no real LINE calls

---

## Business Context

### Supplier & Route Management

**Scenario**: Supplier 1 ราย (บุคคลธรรมดาหรือนิติบุคคล) มีหลายสวน/สถานที่รับสินค้า แต่ขายแคตตาล็อกวัตถุดิบเดียวกันทุกสวน

```
Supplier A (ร้านดอกไม้ใหญ่)
├─ Route A: สวน Chiang Mai - Ms. Dao (053-xxx)      ← จุดรับสินค้า
├─ Route B: สวน Nakhon Pathom - Mr. Som (034-xxx)   ← จุดรับสินค้า
└─ Route C: สวน Prachuap - Mr. Niran (032-xxx)      ← จุดรับสินค้า

Supplier A raw materials (ใช้ร่วมกันทุก Route):
├─ Apple   : ขายเป็น "กระสอบ" (1 กระสอบ = 20 Kg)  @ ฿360/กระสอบ
├─ Grape   : ขายเป็น "กล่อง"  (1 กล่อง  = 5 Kg)   @ ฿125/กล่อง
└─ Banana  : ขายเป็น "Kg"     (1 Kg     = 1 Kg)   @ ฿15/Kg
```

**Key Points**:
1. **Supplier** = ผู้ขาย แบ่งเป็น `individual` (บุคคลธรรมดา) / `company` (นิติบุคคล)
2. **SupplierRoute** = สวน/สถานที่รับสินค้า (หลายแห่ง) มีที่อยู่แยกส่วน พิกัด แผนที่ และวิธีเดินทาง ใช้เป็น Stop ของ Vehicle Route
3. **SupplierRawMaterial** = วัตถุดิบที่ Supplier ขาย ผูกกับ **Supplier** (ไม่ใช่ Route) ระบุ `supplierUnit` (หน่วยที่ขาย), `unitsPerSupplierUnit` (1 หน่วยขาย = กี่หน่วยฐาน) และ `pricePerSupplierUnit` (ราคาต่อ 1 หน่วยขาย)
4. หน่วยฐาน (`RawMaterial.unit`) ใช้ใน BOM / สต็อก / การคำนวณความต้องการ ส่วนการสั่งซื้อและ PO ใช้ **หน่วยของ Supplier** (จำนวนที่ต้องการเป็นหน่วยฐาน ÷ `unitsPerSupplierUnit` = จำนวนที่สั่ง)

---

### Vehicle & Vehicle Route Management

**Scenario**: เส้นทางประจำ (Vehicle Route) คือลำดับ stop และวันที่วิ่ง ไม่ผูกกับรถ รถที่วิ่งจริงเลือกตอนออกใบวิ่งรถ

```
VehicleRoute A (เส้นทาง A - วิ่งทุกวันจันทร์-ศุกร์)
├─ Stop 1 (ลำดับที่ 1): Supplier A - Route A (Chiang Mai)
├─ Stop 2 (ลำดับที่ 2): Supplier B - Route C (Bangkok)
└─ Stop 3 (ลำดับที่ 3): Supplier A - Route B (Nakhon Pathom)

VehicleRoute B (เส้นทาง B - วิ่งทุกวันจันทร์-ศุกร์)
└─ Stop 1 (ลำดับที่ 1): Supplier C - Route C (Prachuap)

Vehicle A (รถที่ 1): ทะเบียน กข-1234, 2,000 Kg
Vehicle B (รถที่ 2): ทะเบียน กข-5678, 1,500 Kg

ใบวิ่งรถ 15-Jan: เส้นทาง A + Vehicle A + คนขับ สมศักดิ์
ใบวิ่งรถ 16-Jan: เส้นทาง A + Vehicle B + คนขับ นิรันดร์   (เปลี่ยนรถ/คนขับได้โดยไม่ต้องแก้เส้นทาง)
```

**Key Points**:
- 1 Vehicle = 1 ทะเบียน, 1 ความจุ — **ไม่ผูกคนขับ** คนขับ (User role `driver`) เลือกตอนออกใบวิ่งรถ (`VehicleRunSheet.driverUserId`) หรือใบส่งของ (`DeliverySheet.driverUserId`)
- **รถ/คนขับคนเดียวกันมีหลายใบในวันเดียวได้** เช่น เช้าออกใบวิ่งรถไปรับวัตถุดิบ บ่ายออกใบส่งของ — ไม่มีกฎ 1 ใบต่อรถต่อวัน
- VehicleRoute ไม่มี vehicleId: รถอย่างไรก็ได้วิ่งเส้นทางไหนก็ได้ และรถ 1 คันวิ่งได้หลายเส้นทาง รถที่วิ่งบันทึกที่ใบวิ่งรถ (`VehicleRunSheet.vehicleId`) ตอนออกใบ
- 1 VehicleRoute = ลำดับจุดรับสินค้าที่ชัดเจน (Stop 1 → Stop 2 → Stop 3)
- แต่ละ Stop เป็น SupplierRoute ที่มีอยู่แล้ว (สวนของ Supplier ไหน)
- Stops ในเส้นทางเดียวกันอาจมาจากคนละ Supplier (ตามเส้นทางจริงของรถ)

**ความสัมพันธ์กับ PO**:
- PO ยังคงสร้าง 1 PO/Supplier+SupplierRoute (ไม่เปลี่ยน)
- VehicleRunSheet เป็นเอกสารจัดส่งที่รวบรวม POs ที่ต้องเอาจากเส้นทางของรถ
- 1 Run Sheet / 1 Vehicle / 1 วัน
- 1 Stop ใน Run Sheet อาจประกอบด้วย 0, 1, หรือหลาย POs ที่ pickup จากที่แห่งนั้น

---

### Delivery Sheet (ใบส่งของ)

> Mock UI built 2026-10-26 (see "สถานะการสร้าง" under [Sales Types](#sales-types--daily-fulfilment-ประเภทการขาย)). Entity: [14.2 DeliverySheet](#142-deliverysheet-new---delivery-trip-document).

**Scenario**: รถคันเดียวกันและคนขับคนเดียวกัน ช่วงเช้าวิ่งไปรับวัตถุดิบ (ใบวิ่งรถ) ช่วงบ่ายไปส่งของให้ลูกค้าและเข้าร้านฝากขาย (ใบส่งของ) — ทั้งสองใบเลือกรถและคนขับตอนออกใบ

**DeliverySheet** = ใบส่งของ (ขาส่ง) — เอกสาร 1 เที่ยวส่งของ: เลือก **รถ + คนขับ + วันที่** แล้วเลือกจุดส่งเรียงตามลำดับ คู่กับใบวิ่งรถ (ขารับ) แต่ไม่ใช้เส้นทางรถ — แบบสายฝากขายใช้**สายฝากขาย**แทน
- **ใบส่งของ 2 แบบ (`sheetType`) ไม่ปนกันในใบเดียว** (updated 2026-10-26 — ส่งตรงไม่รวมกับสายฝากขาย)
  - `consignment_route` (สายฝากขาย) — เลือก **สาย** ระบบดึงร้านในสายเป็นจุดส่ง (`consignment_visit`) ตามลำดับ และสร้าง **ใบเข้าร้าน** (`ConsignmentVisit`) ให้ทุกจุด คนขับของใบเข้าร้าน = คนขับของใบส่งของ · ตอน Draft ตัด/เพิ่ม/เรียงร้านได้ · ของขึ้นรถตั้งต้นจากยอดประเมินลงร้านของสายนั้น
  - `direct` (ส่งตรง) — เลือก **คำสั่งซื้อ** (`customer_order`) `confirmed` ที่ยังไม่ส่งและยังไม่อยู่ในใบส่งของใบอื่นที่ยังเปิดอยู่ — ลูกค้าในประเทศ หรือส่งออก (ปลายทางสนามบิน)
- **ลำดับจุดส่ง** staff จัดเอง (ลากเรียง) ใบที่พิมพ์และหน้างานวันนี้ของคนขับเรียงตามลำดับนี้
- **ของขึ้นรถและของคืน (สายฝากขาย)** — ตอนพิมพ์ใบบันทึกของขึ้นรถต่อสินค้า (สแกน LOT) · คนขับลงของแต่ละร้านตามหน้างานได้ ไม่ต้องตรงยอดประเมิน · จบเที่ยว staff บันทึกของคืน (สแกน LOT) ของคืนกลับเข้าสต็อก · ระบบแสดงส่วนต่าง ขึ้นรถ − ลงร้าน − คืน (เตือน ไม่บล็อก)
- **ขารับกับขาส่งเป็นคนละใบ** — ขารับใช้ใบวิ่งรถ ขาส่งใช้ใบส่งของ · งานจริงรับของและส่งของคนละช่วงเวลา ไม่มีเที่ยวที่ปนกัน จึงไม่มีใบแบบผสม
- **รถ/คนขับคนเดียวกันมีหลายใบในวันเดียวได้** ทั้งใบวิ่งรถและใบส่งของ (เช่น เช้ารับวัตถุดิบ บ่ายส่งของ) ไม่ล็อก — ตอนออกใบระบบบอกว่ารถคันนี้/คนขับคนนี้มีใบอื่นในวันเดียวกันกี่ใบ (ข้อมูลประกอบ ไม่บล็อก)
- **ไม่ระบุเวลาออกรถ** ลำดับเที่ยวของวันดูจากเวลาที่พิมพ์ใบ (`printedAt`)
- `driver` ไม่เห็นราคา/ยอดเงินในใบส่งของ

**สถานะ**
```
Draft → Printed → Completed
  └────────┴──→ Cancelled
```
- **Draft** — เพิ่ม/ลบ/เรียงจุดส่ง เปลี่ยนรถ/คนขับได้
- **Printed** — พิมพ์แล้ว คนขับออกส่ง แจ้งเตือน `deliverysheet.ready` ถึงคนขับ · เปลี่ยนคนขับได้ (คนใหม่ได้รับแจ้ง คนขับของใบเข้าร้านในใบเปลี่ยนตาม) แต่เพิ่ม/ลบจุดส่งไม่ได้
- **ผลของแต่ละจุด** (`pending` → `done` / `failed`)
  - จุดคำสั่งซื้อ: staff บันทึกส่งของในคำสั่งซื้อ (เหมือนเดิม) → `done` · ❓ ค้างไว้: จะให้คนขับกด "ส่งแล้ว" เองจากหน้างานวันนี้ (พร้อมหลักฐาน เช่น รูป/ลายเซ็นผู้รับ) หรือไม่
  - จุดร้านฝากขาย: ร้านเซ็นใบเข้าร้าน → `done`
  - ส่งไม่ได้: staff กด "ส่งไม่ได้" พร้อมเหตุผล → `failed` · คำสั่งซื้อกลับไปรอส่ง ใส่ใบส่งของใบอื่นได้ · ใบเข้าร้านที่ยังไม่เซ็นถูกยกเลิก
- **Completed** — อัตโนมัติเมื่อทุกจุดเป็น `done` หรือ `failed` (แบบสายฝากขายต้องบันทึกของคืนแล้วด้วย)
- **Cancelled** — ยกเลิกได้เมื่อยังไม่มีจุดไหน `done` · คืนคำสั่งซื้อเป็นรอส่ง และยกเลิกใบเข้าร้านที่ยังไม่เซ็น

**ตัวอย่าง** (วันเดียวกัน — รถ VH-001 คนขับ สมชาย วิ่ง 2 เที่ยว)
```
RS-20260115-001 ใบวิ่งรถ (เช้า) · รถ VH-001 · คนขับ สมชาย · เส้นทาง A
├─ 1. สวน A เชียงใหม่ — PO-…: กุหลาบแดง 500 ก้าน
└─ 2. สวน B นครปฐม  — PO-…: ยิปโซ 30 กำ

DS-20260115-002 ใบส่งของ สายฝากขาย (บ่าย) · สาย CR-01 สุขุมวิท · รถ VH-001 · คนขับ สมชาย
├─ ขึ้นรถ: ช่อกุหลาบแดง 60 ช่อ, ช่อมะลิ 20 ช่อ (จากยอดประเมิน CE-20260115-001)
├─ 1. Tops ลาดพร้าว  — ใบเข้าร้าน CV-…
├─ 2. Central World — ใบเข้าร้าน CV-…
└─ 3. Big C พระราม 4 — ใบเข้าร้าน CV-…

DS-20260115-003 ใบส่งของ ส่งตรง · รถ VH-002 · คนขับ สมศักดิ์
├─ 1. ร้านดอกไม้ป้าแดง          — SO-2026-0123: ช่อกุหลาบแดง 20 ช่อ
└─ 2. สนามบินสุวรรณภูมิ (ส่งออก) — SO-2026-0124: Hana Flowers (JP)
```

### Driver's Jobs Today (งานวันนี้)

> Designed 2026-10-26, not yet built.

หน้าแรกของ `driver` หลัง login (`/my-jobs`) ออกแบบสำหรับมือถือ
- แสดง **ใบวิ่งรถ + ใบส่งของ** ที่ตัวเองเป็นคนขับของวันนี้ สถานะ `Printed` เรียงตามเวลาพิมพ์ (= เที่ยวที่ 1, 2, …) · ใบที่จบแล้ว (`Completed`) อยู่ท้ายแบบจาง · ไม่แสดง `Draft` / `Cancelled`
- **ใบวิ่งรถ**: จุดรับตามลำดับ ที่อยู่ ผู้ติดต่อ (กดโทรได้) วัตถุดิบ + จำนวน — ดูอย่างเดียว (คนขับไม่บันทึกรับของ)
- **ใบส่งของ**: จุดส่งตามลำดับ ที่อยู่ ผู้ติดต่อ สินค้า + จำนวน และสถานะแต่ละจุด · จุดร้านฝากขายกดเปิดใบเข้าร้านเพื่อสแกนของที่เหลือและให้ร้านเซ็น
- เลือกดูวันอื่นได้ (ย้อนหลัง/ล่วงหน้า) อ่านอย่างเดียว · ไม่แสดงราคา/ยอดเงิน
- sidebar ของ `driver` มีแค่เมนู **งานวันนี้** — รายละเอียดใบเปิดผ่านลิงก์ในหน้านี้หรือจากแจ้งเตือน

---

### Sales Types & Daily Fulfilment (ประเภทการขาย)

> Mock UI built 2026-10-26. Flow: [FLOW 8](#flow-8-sales--distribution) · Entities: [14.3](#143-consignmentroute--consignmentestimate-new---sales). ส่วนส่งออกยังมีคำถามค้าง (❓)

**ขาย 3 แบบ**

| | ฝากขาย | ขายขาด (fixed order) | ส่งออก (fixed order ต่างประเทศ) |
|---|---|---|---|
| รับยอด | staff ประเมินยอดลงร้านรายสาย — **ไม่ใช่คำสั่งซื้อ** | อีเมล/ไฟล์ (คัดกรองแล้ว) หรือโทรสั่ง | คีย์เองจาก platform ซื้อขายดอกไม้/ต้นไม้ |
| เอกสารที่สร้าง | ยอดประเมินลงร้าน (`ConsignmentEstimate`) | คำสั่งซื้อ (`CustomerOrder`) | คำสั่งซื้อ (`CustomerOrder`) |
| ยอดจริง | ของที่สแกนลงร้าน (ใบเข้าร้าน) · ยอดขายจากร้าน | ตามคำสั่งซื้อ | ตามคำสั่งซื้อ |
| สั่งวัตถุดิบ | ประเมินจากยอดขายย้อนหลัง (ร่วมกับขายขาด) | ประเมินจากยอดขายย้อนหลัง | ยอดแน่นอนจากคำสั่งซื้อ สั่งก่อนวันส่ง |
| ใบสั่งผลิต | 1 ใบต่อ สาย × วันส่ง × สินค้า | 1 ใบต่อ คำสั่งซื้อ × สินค้า | 1 ใบต่อ คำสั่งซื้อ × สินค้า |
| จัดส่ง | ใบส่งของแบบสายฝากขาย | ใบส่งของแบบส่งตรง | ใบส่งของแบบส่งตรง ปลายทางสนามบิน |
| เก็บเงิน | ใบแจ้งหนี้จากยอดขายจากร้าน (GP — ❓ ค้าง) | ใบแจ้งหนี้ตามที่ส่ง | commercial invoice + packing list ภาษาอังกฤษ (ระบบออก) — ❓ สกุลเงิน/ช่องทางรับเงิน |

**สายฝากขาย (`ConsignmentRoute`)** — ข้อมูลหลักของฝ่ายขาย แยกจากเส้นทางรถ (ขารับวัตถุดิบ)
- `code`, `name`, ร้านเรียงตามลำดับ (`ConsignmentRouteStop`), `daysOfWeek` **วันที่วิ่ง** (บังคับ เลือกอย่างน้อย 1 วัน — วิ่งทุกวันให้เลือกครบ 7 วัน), `isActive`
- ร้าน 1 ร้านอยู่ได้หลายสาย และ**อาจโดน 2 สายในวันเดียวกันได้** · ร้านเดิมซ้ำในสายเดียวกันไม่ได้
- ไม่ผูกรถหรือคนขับ — เลือกตอนออกใบส่งของ

**ยอดประเมินลงร้าน (`ConsignmentEstimate`)** — 1 ใบต่อ สาย × วันส่ง (`CE-YYYYMMDD-###`)
- รายการ = ร้านในสาย × สินค้า × จำนวนประเมิน · ระบบแนะนำตัวเลข (ยอดขายล่าสุดของร้าน, ของที่ยังเหลือในร้าน, ของเสียรอบก่อน) staff แก้ได้เสมอ
- **ไม่ใช่คำสั่งซื้อและไม่ใช่ยอดขาย** — ใช้วางแผนผลิตและเตรียมของขึ้นรถเท่านั้น
- ร้านที่อยู่ในยอดประเมินของสายอื่นในวันเดียวกัน ระบบเตือน (ไม่บล็อก) กันประเมินซ้ำโดยไม่ตั้งใจ
- สถานะ `draft` → `confirmed` (นับเข้าแผนผลิต) · `cancelled` · แก้ได้จนกว่าใบส่งของของสายนั้นจะพิมพ์ — แก้หลังสั่งผลิตแล้ว ระบบแสดงส่วนต่างกับใบสั่งผลิต ไม่แก้ใบสั่งผลิตให้อัตโนมัติ
- เก็บไว้เทียบกับยอดที่ลงร้านจริง (ใบเข้าร้าน) เพื่อปรับยอดแนะนำรอบต่อไป

**คำสั่งซื้อ (ขายขาด + ส่งออก)** — เพิ่มจากของเดิม
- `channel`: `email` (นำเข้าจากอีเมล/ไฟล์ เป็นร่างจนคัดกรองแล้วยืนยัน) · `phone` · `platform` · `manual`
- `platformName?` + `platformOrderRef?` — คู่นี้ซ้ำไม่ได้ (กันคีย์ซ้ำ)
- ลูกค้าส่งออก = **ผู้ซื้อต่างประเทศแต่ละราย** เก็บเป็นลูกค้า (มีสั่งซ้ำ) เพิ่ม `country`, `nameEn`, `addressEn`, `currency?` ❓ · platform เป็นแค่ช่องทาง ไม่ใช่ลูกค้า
- ปลายทางส่งของ: ในประเทศ = ที่อยู่ลูกค้า · ส่งออก = **สนามบิน** (รถเราไปส่ง)
- ❓ ค้าง (ส่งออก): สกุลเงินและช่องทางรับเงิน · สินค้า/การแพ็กแยกจากในประเทศไหม · ใบรับรองสุขอนามัยพืช (phytosanitary) · packing list ละเอียดระดับกล่องไหม · เก็บ AWB/เที่ยวบินไหม · เที่ยวเดียวขนหลายคำสั่งซื้อได้ไหม

**สั่งผลิต**
- ปกติสั่งผลิตบ่าย ส่งเช้าวันถัดไป แต่**สั่งได้ทุกเวลา** ไม่มีตัดรอบ — คำสั่งซื้อ (อีเมล/โทร) ที่มาทีหลัง สั่งผลิตเพิ่มได้
- หน้าวางแผนผลิตเลือก **วันส่ง** แล้วแสดงความต้องการทั้งหมดของวันนั้น: ยอดประเมินแต่ละสาย (`confirmed`) + คำสั่งซื้อ `confirmed` ที่ส่งวันนั้น พร้อมสถานะว่าสั่งผลิตแล้วหรือยัง
- ใบสั่งผลิต (1 ใบ = 1 สินค้า = 1 LOT เหมือนเดิม)
  - ฝากขาย: 1 ใบต่อ สาย × วันส่ง × สินค้า · ยอดตั้งต้น = ผลรวมยอดประเมินของร้านในสาย แก้ได้ (เช่น ใช้สต็อกที่มีอยู่) · `source = consignment_route`
  - ขายขาด/ส่งออก: 1 ใบต่อ คำสั่งซื้อ × สินค้า · `source = customer_order`
  - ผลิตเข้าสต็อก: `source = manual`
- LOT ที่ผลิตเสร็จถูกกันไว้ให้สายหรือคำสั่งซื้อนั้น

**สั่งวัตถุดิบ**
- ฝากขาย + ขายขาดในประเทศ: ประเมินจากยอดขายย้อนหลัง (แผนจัดซื้อเดิม) — คำสั่งซื้ออีเมลมาเช้า ผลิตบ่าย สั่งวัตถุดิบไม่ทัน จึงใช้สต็อกที่ซื้อไว้จากยอดประเมิน
- ส่งออก: คำสั่งซื้อรู้ล่วงหน้า เพิ่มเข้าแผนจัดซื้อเป็น**ยอดแน่นอน** · ยอดประเมินจากประวัติไม่นับช่องทาง `platform` เพื่อไม่ให้นับซ้ำ

**จัดส่ง** — ใบส่งของ 2 แบบ ไม่ปนกัน (ดู [Delivery Sheet](#delivery-sheet-ใบส่งของ))
- **สายฝากขาย**: เลือกสาย ระบบดึงร้านตามลำดับ + ยอดขึ้นรถจากยอดประเมิน · คนขับลงของแต่ละร้านตามหน้างานได้ ไม่ต้องตรงยอดประเมิน · ของที่เหลือกลับเข้าสต็อก
- **ส่งตรง**: เลือกคำสั่งซื้อ (ลูกค้าในประเทศ หรือส่งออกไปสนามบิน)

**สถานะการสร้าง (mock UI, 2026-10-26)** — ที่ทำจริงต่างจากที่ออกแบบเล็กน้อย
- ✅ สายฝากขาย (เพิ่ม/แก้/เปิด-ปิด, เรียงร้าน, วันที่วิ่งบังคับ) · ยอดประเมินลงร้าน (ตารางร้าน × สินค้า, ยอดแนะนำ, ยืนยัน/ยกเลิก, ล็อกเมื่อใบส่งของพิมพ์แล้ว, เตือนร้านซ้ำสาย) · ใบส่งของทั้ง 2 แบบ (ร่าง → พิมพ์แล้ว → เสร็จสิ้น/ยกเลิก, ส่งไม่ได้, ของขึ้นรถ/ของคืน) · ความต้องการตามวันส่งในหน้าวางแผนผลิต · ช่องทางคำสั่งซื้อ + คีย์คำสั่งซื้อ + ผู้ซื้อต่างประเทศ
- **คำสั่งซื้อที่คีย์เอง** (โทร / platform / คีย์เอง) สร้างเป็น `confirmed` ทันที เพราะพนักงานรู้เนื้อหาแล้ว ไม่มีขั้นคัดกรองแบบอีเมล
- **สถานะใบส่งของ**: เก็บแค่ `draft` / `printed` / `cancelled` — `completed` และสถานะรายจุด (`pending` / `done` / `failed`) คำนวณจากคำสั่งซื้อที่ส่งแล้วและใบเข้าร้านที่เซ็นแล้ว (จุดที่ส่งไม่ได้เก็บ `failReason`)
- **ใบเข้าร้าน**: สถานะเพิ่ม `cancelled` · ใบที่สร้างจากใบส่งของข้ามกฎ "ร้านมีใบเข้าร้านร่างอยู่แล้ว" เพราะร้านเดียวอยู่ 2 สายในวันเดียวกันได้
- ⚠️ **ของคืน** บันทึกเป็นจำนวนต่อสินค้า ยังไม่สแกน LOT และยังไม่ปรับยอด LOT ในคลัง · LOT ของสายฝากขายไม่ได้จองให้สายโดยเฉพาะ
- ⚠️ **คนขับ** เลือกจากรายชื่อคนขับของรถ (ยังไม่มีระบบผู้ใช้) · ⚠️ สิทธิ์ตาม role และ `/my-jobs` ยังไม่ได้ทำ
- ⏳ ยังไม่ทำ: เอกสารส่งออก (commercial invoice / packing list) · แผนจัดซื้อรวมยอดส่งออกเป็นยอดแน่นอนและไม่นับยอด platform ซ้ำ (ตอนนี้คำสั่งซื้อ `confirmed` ทุกช่องทางเข้าแผนตามตรรกะเดิม) · สต็อกวัตถุดิบเป็นแท็บแยก

### Production Line & Capacity Management (Target Design)

> **Not yet implemented** — no `src/features/production` (or similar) exists in this repo today. This subsection carries forward the production/manufacturing context from the companion comprehensive design doc so the full end-to-end flow is documented in one place.

**Scenario**: RM ที่รับเข้ามาจาก Procurement (FLOW 3b) ต้องถูกนำไปวางแผนผลิตก่อนเข้าสายการผลิตจริง

```
Overall Integrated Flow:

PROCUREMENT (FLOW 1-3b, built)
    ↓
    Raw Material Receipt & Inventory
    ↓
PRODUCTION PLANNING & MANUFACTURING (FLOW 4-7, target design)
    ↓
    Finished Goods Inventory
    ↓
SALES & DISTRIBUTION (FLOW 8 — ฝากขาย / ขายขาด / ส่งออก)
    ↓
    Customer Delivery
```

**ProductionLine** = สายการผลิต (เช่น LINE-A ผลิตน้ำผลไม้, LINE-B ผลิตแยม)
- แต่ละ Line มี `capacityPerHour` และ `compatibleProducts[]` (FG ที่ผลิตได้)
- มี `maintenanceSchedule` และสถานะ (Available / InUse / Maintenance)

**BillOfMaterial (BOM)** — ดูรายละเอียด entity ที่ [§4 Data Architecture, entity #7](#7-billofmaterial-recipe) — ใช้ทั้งตอนคำนวณ RM ที่ต้องซื้อ (FLOW 1) และตอนคำนวณ RM ที่ต้องเบิกเข้าสายผลิต (FLOW 4-6)

**Key timing constraint** (สำคัญ — เปลี่ยนจาก assumption เดิม):
```
เดิม (ผิด): สร้าง PO วันนี้ → สมมติว่า RM มาแน่นอน → วางแผนผลิตได้ทันที

ใหม่ (ถูกต้อง): ต้องรอ VehicleRunSheet.status = "Completed" (รับของจริงแล้ว
จาก FLOW 3b) ก่อน จึงจะวางแผนผลิตได้ เพราะจำนวนที่ได้รับจริงอาจต่างจากที่สั่ง
(variance อาจ >10%)
```

### System Settings (Configurable Thresholds)

ค่ากฎธุรกิจที่เคยเขียนตายตัวในโค้ด ย้ายมาให้ผู้ดูแลระบบตั้งได้ที่หน้า **ตั้งค่าระบบ** (`/admin/settings`, แท็บในเมนูผู้ดูแลระบบ — โค้ดตอนนี้ยังอยู่ที่ `/settings` เปิดจากปุ่มเฟืองกลุ่มล่างของ sidebar)

| Key | กลุ่ม | ใช้ที่ | ค่าเริ่มต้น | ช่วงที่ตั้งได้ |
|-----|------|-------|-----------|--------------|
| `wasteWarnPercent` | ขาย | หน้าสรุปผลฝากขาย: อัตราของเสีย (ของเสีย ÷ ของที่ส่งเข้าร้าน) ตั้งแต่ค่านี้เป็นสีส้ม | 10 % | 0–100 |
| `wasteDangerPercent` | ขาย | ตั้งแต่ค่านี้เป็นสีแดง | 15 % | 0–100, ต้อง > `wasteWarnPercent` |
| `wasteMinDelivered` | ขาย | สาขาที่ส่งน้อยกว่านี้ไม่ติดอันดับ "สาขาที่ของเสียสูง" | 100 ชิ้น | 0–100,000 |
| `receiptVariancePercent` | จัดซื้อ | รับของต่างจากที่สั่ง (± %) เกินค่านี้ขึ้นการ์ดความเสี่ยงที่แดชบอร์ด | 10 % | 0–100 |
| `expiryWarningDays` | คลังสินค้า | LOT สินค้าสำเร็จรูปที่ยังมีของและจะหมดอายุภายในกี่วัน ขึ้นการ์ดความเสี่ยง | 7 วัน | 0–60 |
| `lowYieldPercent` | ผลิต | ใบสั่งผลิตที่ปิดแล้วมีอัตราผลผลิตต่ำกว่าค่านี้ ขึ้นการ์ดความเสี่ยง | 95 % | 0–100 |

**หลักการ**
- **ใช้เตือนเท่านั้น ไม่บล็อกการทำงาน** — ทุกค่าใช้กำหนดสีแถว อันดับ หรือรายการในการ์ดความเสี่ยง ผู้ใช้ยังส่งของ ใช้ LOT หรือรับของได้ตามปกติ (หน้างานจริงยืดหยุ่น ระบบที่บล็อกมากเกินไปผู้ใช้ไม่ชอบ)
- **รายงานคิดใหม่ตามค่าปัจจุบันเสมอ** — รวมช่วงย้อนหลัง ไม่มีค่าที่มีวันที่เริ่มใช้ (effective date)
- **ประวัติการแก้ค่าเก็บไว้ตรวจสอบเท่านั้น** — ใคร แก้ค่าไหน จากเท่าไรเป็นเท่าไร เมื่อไร ไม่มี logic ใดอ่านประวัติไปคำนวณ · เก็บใน Audit Log (`entityType = SystemSetting`)
- **ผู้ดูแลระบบแก้ได้คนเดียว** (role `admin`, ดู [Users, Roles & Authentication](#users-roles--authentication)) — โค้ดปัจจุบันยังใช้ flag `isAdmin` ชั่วคราวจนกว่าระบบ login จะสร้างเสร็จ ผู้ใช้ที่ไม่ใช่ admin ไม่เห็นเมนู และเข้า `/admin/settings` ตรง ๆ จะเจอข้อความไม่มีสิทธิ์
- ค่าเป็นชุดเดียวทั้งระบบ (ยังไม่มีตั้งทับรายหมวดหรือรายสินค้า)
- Implementation ปัจจุบัน: `src/features/settings/` (`definitions.ts` = รายการค่าและกฎตรวจ, `store.ts` = ค่าปัจจุบัน + ประวัติ เก็บใน localStorage จนกว่าจะมี backend)

**Data**: see [20. SystemSetting](#20-systemsetting); change history in [22. AuditLog](#22-auditlog). **Not configurable yet (still hard-coded)**: receipt line tint on the run sheet / receipt pages (any shortfall amber, more than 20 % short red) and LOT shelf life on registration (7 days).

### Users, Roles & Authentication

> **Designed 2026-10-25, not yet built** — the app still uses a mock signed-in user with a temporary `isAdmin` flag.

**Roles**

| Role | ใคร | ขอบเขต |
|------|-----|--------|
| `admin` | ผู้ดูแลระบบ | ทำได้ทุกอย่าง รวมถึงจัดการผู้ใช้และตั้งค่าระบบ |
| `staff` | พนักงานทั่วไป | ทำได้ทุกอย่าง **ยกเว้น** จัดการผู้ใช้และตั้งค่าระบบ |
| `driver` | คนขับรถ | ดูใบวิ่งรถที่ตัวเองถูกมอบหมาย, ทำงานเข้าร้านฝากขายที่ตัวเองถูกมอบหมาย |
| `production` | พนักงานผลิต | ทำงานตามใบสั่งผลิต (เริ่มผลิต / บันทึกผล / ปิดงาน), ดูแผนผลิต สต็อก สูตร |

ผู้ใช้ 1 คนมีได้ 1 role

**ข้อมูลผู้ใช้** — เก็บเท่าที่จำเป็น

| ฟิลด์ | บังคับ | หมายเหตุ |
|------|-------|---------|
| `firstName`, `lastName` | ✔ | ชื่อ, นามสกุล |
| `phone` | ✔ | ใช้ login ห้ามซ้ำ (รวมบัญชีที่ปิดแล้ว) เก็บรูปแบบเดียว `0XXXXXXXXX` (10 หลัก) — ตอนกรอกพิมพ์ขีด/เว้นวรรค/ขึ้นต้น `+66` ได้ ระบบแปลงให้ |
| `email` | — | ไม่บังคับ ไม่ใช้ login |
| `role` | ✔ | `admin` / `staff` / `driver` / `production` |
| `lineUserId`, `lineDisplayName`, `linePictureUrl`, `lineLinkedAt`, `lineStatus` | — | ข้อมูลการเชื่อม LINE (ดูหัวข้อ LINE) |

ฟิลด์ที่ระบบจัดการเอง (ผู้ใช้ไม่กรอก): `passwordHash` (ไม่เก็บรหัสผ่านตรง ๆ), `isActive`, `mustChangePassword`, `failedLoginCount`, `lockedUntil`, `lastLoginAt`, `createdAt`

**การเข้าสู่ระบบ**
- **Login ด้วยเบอร์โทร + รหัสผ่าน** ผิดแล้วตอบรวม ๆ ว่า "เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง" ไม่บอกว่าผิดช่องไหน
- **ล็อกบัญชี** เมื่อรหัสผิด 5 ครั้งติดกัน นาน 15 นาที (admin ปลดล็อกก่อนได้) login สำเร็จแล้วรีเซ็ตตัวนับ
- **รหัสผ่าน** อย่างน้อย 8 ตัวอักษร
- **ลืมรหัสผ่าน** ไม่มี OTP/อีเมลในรอบแรก — แจ้ง admin ให้รีเซ็ต ระบบออกรหัสชั่วคราว และบังคับเปลี่ยนตอน login ครั้งถัดไป (`mustChangePassword`) เช่นเดียวกับบัญชีที่ admin เพิ่งสร้าง
- **อายุ session** `driver` / `production` 30 วัน (ใช้มือถือ/แท็บเล็ตหน้างาน) · `admin` / `staff` 12 ชั่วโมง
- **ปิดบัญชี, เปลี่ยน role, รีเซ็ตรหัส** มีผลทันที — session เดิมของผู้ใช้คนนั้นถูกยกเลิกทั้งหมด
- **ไม่มีการลบผู้ใช้** ใช้ปิดบัญชี (`isActive = false`) เพราะชื่ออยู่ในเอกสารย้อนหลัง
- **admin คนแรก** สร้างตอนติดตั้งระบบ (seed)

**สิทธิ์ตามเมนู**

✏️ = แก้ไขได้ · 👁 = ดูอย่างเดียว · — = ไม่เห็นเมนูและเรียก API ไม่ได้

| เมนู / หน้า | admin | staff | driver | production |
|---|---|---|---|---|
| แดชบอร์ด | ✏️ | ✏️ | — | — |
| จัดซื้อ: แผนจัดซื้อ, ใบสั่งซื้อ, ซัพพลายเออร์ | ✏️ | ✏️ | — | — |
| ขนส่ง: ใบวิ่งรถ (รวมบันทึกรับของ) | ✏️ | ✏️ | 👁 เฉพาะใบที่ตัวเองเป็นคนขับ | — |
| ขนส่ง: รถ, เส้นทางรถ | ✏️ | ✏️ | — | — |
| ผลิต: วางแผนผลิต | ✏️ | ✏️ | — | 👁 |
| ผลิต: ใบสั่งผลิต | ✏️ | ✏️ | — | ✏️ เริ่มผลิต / บันทึกผล / ปิดงาน — **สร้างใหม่ไม่ได้** |
| ผลิต: สินค้าสำเร็จรูป | ✏️ | ✏️ | — | 👁 |
| ผลิต: ไลน์ผลิต | ✏️ | ✏️ | — | ✏️ เฉพาะเปิด/ปิดซ่อม |
| ขาย: เข้าร้าน | ✏️ | ✏️ (สร้างและมอบหมายคนขับ) | ✏️ เฉพาะงานที่ถูกมอบหมาย (สแกน, ให้ร้านเซ็น) | — |
| ขาย: คำสั่งซื้อ, ยอดขายจากร้าน, ใบแจ้งหนี้, สรุปผลฝากขาย, ลูกค้า | ✏️ | ✏️ | — | — |
| ข้อมูลหลัก: สินค้า, สูตร, วัตถุดิบ | ✏️ | ✏️ | — | 👁 |
| จัดการผู้ใช้ | ✏️ | — | — | — |
| ตั้งค่าระบบ (รวม LINE OA) | ✏️ | — | — | — |
| โปรไฟล์ตัวเอง (เปลี่ยนรหัส, เชื่อม LINE) | ✏️ | ✏️ | ✏️ | ✏️ |

- **ตรวจสิทธิ์ที่ backend ทุก API** ไม่ใช่แค่ซ่อนเมนู · เข้า URL ตรงแล้วไม่มีสิทธิ์ → หน้า "ไม่มีสิทธิ์เข้าหน้านี้"
- **หน้าแรกหลัง login** `admin` / `staff` → แดชบอร์ด · `driver` → ใบวิ่งรถของตัวเอง · `production` → ใบสั่งผลิต
- **`driver` ไม่เห็นราคาและยอดเงิน** ในหน้าที่เปิดให้ (ใบวิ่งรถแสดงจุดรับ สินค้า จำนวน แต่ไม่แสดงราคา/ยอดรวม)
- **คนขับไม่ได้ผูกกับรถ** — เลือกคนขับพร้อมรถทุกครั้งที่ออกใบ: ใบวิ่งรถ (`VehicleRunSheet.driverUserId`) และใบส่งของ (`DeliverySheet.driverUserId`) · ใบเข้าร้านรับคนขับจากใบส่งของ (`ConsignmentVisit.driverUserId`) · คนขับ/รถคนเดียวกันมีหลายใบในวันเดียวได้
- **คนขับไม่บันทึกรับของเอง** — พนักงานบันทึกจากใบวิ่งรถกระดาษหลังคนขับกลับมา (FLOW 3b เดิม)

**หน้าจัดการผู้ใช้** (`/admin/users`, admin เท่านั้น)
- รายการผู้ใช้: ชื่อ-นามสกุล, เบอร์โทร, role, สถานะ (ใช้งาน / ปิด / ล็อก), LINE (เชื่อมแล้ว / ยังไม่เชื่อม / บล็อก OA), login ล่าสุด · ค้นหาชื่อ/เบอร์ · กรองตาม role และสถานะ
- เพิ่ม / แก้ไขผู้ใช้: ชื่อ, นามสกุล, เบอร์โทร, email, role — ตอนสร้างระบบออก **รหัสชั่วคราว** แสดงครั้งเดียวให้ admin ส่งต่อ
- ปุ่มต่อแถว: แก้ไข, รีเซ็ตรหัส (ได้รหัสชั่วคราวใหม่), ปลดล็อก (เมื่อถูกล็อก), ปิด/เปิดบัญชี, ยกเลิกการเชื่อม LINE
- กฎ: ปิดบัญชีหรือเปลี่ยน role ของตัวเองไม่ได้ · ต้องเหลือ `admin` ที่ใช้งานอยู่อย่างน้อย 1 คน · ไม่มีปุ่มลบ

**ผลกับข้อมูลเดิม** — ช่องที่เคยเก็บชื่อเป็นข้อความเปลี่ยนเป็นอ้างอิงผู้ใช้

| ตอนนี้ | เปลี่ยนเป็น | เหตุผล |
|-------|-----------|-------|
| `Vehicle.driverName` / `driverPhone` / `driverAddress` | **ลบออก** | คนขับไม่ได้ผูกกับรถ |
| `VehicleRunSheet.driverName` / `driverPhone` (copy จาก Vehicle) | `driverUserId` (FK User, บังคับ) + `driverName` / `driverPhone` (copy จาก User ตอนสร้าง สำหรับพิมพ์) | เลือกคนขับตอนออกใบวิ่งรถ, คนขับเห็นใบของตัวเอง |
| `ConsignmentVisit.driverName` | `deliverySheetId` (FK) + `driverUserId` (FK User, copy จากใบส่งของ) | ใบเข้าร้านสร้างจากใบส่งของ คนขับเห็นงานที่ถูกมอบหมาย |
| `ConsignmentVisit.status` `draft` / `signed` | + `cancelled` | ใบเข้าร้านที่ส่งไม่ได้หรือใบส่งของถูกยกเลิก |
| `CustomerOrder` (ไม่มี) | + `deliverySheetId?` (FK ใบส่งของที่ยังเปิดอยู่) | กันคำสั่งซื้อเดียวอยู่ในใบส่งของ 2 ใบ |
| `ProductionOrder.operatorName` | `operatorUserId` (FK User) | คนที่ทำงานตามใบสั่งผลิต |
| `PurchaseOrder.createdByName`, `VehicleRunSheet.createdBy` / `printedBy` | `…UserId` (FK User) | บันทึกว่าใครทำ (รายละเอียดทุกการเปลี่ยนอยู่ใน Audit Log) |

Data: see [21. User & Notification entities](#21-user--notification-entities).

### LINE Integration

> **Designed 2026-10-25, not yet built.**

แจ้งเตือนผู้ใช้ทาง LINE ผ่าน LINE Official Account (OA) ของบริษัท

| ฟิลด์ (บน User) | หมายเหตุ |
|------|---------|
| `lineUserId` | รหัสผู้ใช้ LINE (`U` + 32 ตัว) ห้ามซ้ำ ว่างได้ — ได้จากการเชื่อมผ่าน LINE Login เท่านั้น กรอกมือไม่ได้ |
| `lineDisplayName`, `linePictureUrl` | ชื่อและรูปจาก LINE ให้ admin เห็นว่าผูกถูกคน |
| `lineLinkedAt` | วันที่เชื่อม |
| `lineStatus` | `unlinked` / `linked` / `blocked` (ผู้ใช้บล็อก OA → webhook `unfollow`; กลับมาเพิ่มเพื่อน → `follow` = `linked`) |

**หลักการ**
- **ส่งผ่าน LINE Messaging API ของ OA บริษัท** (push message) — ไม่ใช้ LINE Notify (ปิดบริการแล้ว)
- **เชื่อมบัญชีด้วยปุ่ม "เชื่อมต่อ LINE" (LINE Login)** ในหน้าโปรไฟล์ของผู้ใช้เอง: กดปุ่ม → LINE ขอยืนยัน → ระบบได้ `lineUserId` และชวนเพิ่มเพื่อน OA ในขั้นตอนเดียว (`bot_prompt=aggressive`)
  - LINE Login channel **ต้องอยู่ provider เดียวกับ** Messaging API channel ของ OA ไม่อย่างนั้น `lineUserId` จะไม่ตรงกับที่ OA ใช้ส่ง
  - ใช้ `state` กัน CSRF · 1 บัญชี LINE ผูกได้กับผู้ใช้ 1 คน
  - ผู้ใช้ยกเลิกการเชื่อมเองได้ · admin ยกเลิกให้ได้จากหน้าจัดการผู้ใช้
  - LINE ใช้เพื่อแจ้งเตือนเท่านั้น **ไม่ใช้ login** (login ยังเป็นเบอร์โทร + รหัสผ่าน)
- เหตุการณ์ที่แจ้ง, ผู้รับ, แจ้งเตือนในระบบ, การส่ง LINE และการติดตามว่าส่งผ่านหรือไม่ — ดู [Notifications (In-app & LINE)](#notifications-in-app--line)

**ตั้งค่า LINE OA** — การ์ดในหน้าตั้งค่าระบบ (`/admin/settings`, admin เท่านั้น)

| ค่า | หมายเหตุ |
|-----|---------|
| เปิด/ปิดการส่ง LINE | สวิตช์เดียวทั้งระบบ (ปิด = ส่งแค่ในระบบ) |
| Messaging API: Channel ID, Channel secret, Channel access token | ใช้ส่งข้อความ และตรวจลายเซ็น webhook (`X-Line-Signature`) |
| LINE Login: Channel ID, Channel secret | ใช้ปุ่มเชื่อมต่อ LINE |
| Basic ID / ลิงก์เพิ่มเพื่อน | เช่น `@bangkokflower` แสดงในหน้าโปรไฟล์ |
| App base URL | เช่น `https://app.example.com` ใช้ต่อเป็นลิงก์เต็มในข้อความ LINE |
| Webhook URL, Callback URL | ระบบสร้างให้ แสดงอย่างเดียว ให้ admin คัดลอกไปวางใน LINE Developers |

- **ค่าลับ** (secret, token) เข้ารหัสก่อนเก็บ · หน้าจอแสดงแบบปิดบัง (`••••abcd`) กรอกทับได้แต่ดูค่าเดิมไม่ได้ · API ไม่ส่งค่าลับกลับ
- ปุ่ม **"ทดสอบส่ง"** ส่งข้อความหา LINE ของ admin ที่กด (ต้องเชื่อม LINE แล้ว)
- การแก้ค่าบันทึกลง Audit Log โดยค่าลับบันทึกเป็น `"••••"` (รู้แค่ว่ามีการเปลี่ยน)

### Notifications (In-app & LINE)

> **Designed 2026-10-25, not yet built.** Data: see [21. User & Notification entities](#21-user--notification-entities).

**หลักการ**
- **1 เหตุการณ์ → 1 `Notification`** (เนื้อหา) **→ ผู้รับหลายคน** (`NotificationRecipient` = กล่องแจ้งเตือนในระบบของแต่ละคน) **→ การส่งต่อช่องทาง** (`NotificationDelivery` ต่อผู้รับต่อช่องทาง — ตอนนี้มีช่องทางเดียวคือ `line`) **→ ทุกครั้งที่เรียก LINE** (`NotificationDeliveryAttempt`)
- **แจ้งในระบบทุกครั้ง** LINE ส่งเพิ่มเมื่อ: เปิดการส่ง LINE อยู่, ผู้ใช้เชื่อม LINE แล้ว, ไม่ได้บล็อก OA — ไม่เข้าเงื่อนไข = `skipped` พร้อมเหตุผล
- **ผู้ใช้ปิดการแจ้งเตือนเองไม่ได้** ผู้รับกำหนดตามตารางเหตุการณ์
- **ผู้รับกำหนดตอนเกิดเหตุการณ์ (snapshot)** — บัญชีที่ปิดอยู่ไม่ได้รับ · ผู้ใช้ที่เพิ่มทีหลังไม่ได้รับย้อนหลัง
- **เนื้อหาเก็บเป็นข้อความสำเร็จรูป (snapshot)** — แก้เอกสารต้นทางทีหลัง ข้อความเดิมไม่เปลี่ยน (เห็นว่าตอนนั้นแจ้งอะไรไป)
- **กันแจ้งซ้ำ** ด้วย `dedupeKey` ห้ามซ้ำ เช่น `runsheet.ready:{runSheetId}:{driverUserId}` — กดพิมพ์ใบวิ่งรถซ้ำไม่แจ้งซ้ำ แต่เปลี่ยนคนขับแล้วคนใหม่ได้รับ
- **Transactional outbox** — สร้าง `Notification` + `NotificationRecipient` + `NotificationDelivery` (`pending`) ใน transaction เดียวกับการเปลี่ยนสถานะเอกสาร แล้วให้ background worker ส่ง LINE แยก: LINE ล่มไม่ทำให้งานหลักล้ม และไม่มีแจ้งเตือนหาย
- **ทุกข้อความมีลิงก์** เปิดหน้าที่เกี่ยวข้อง (in-app = path, LINE = URL เต็มจาก `appBaseUrl`) · เปิดลิงก์ของเอกสารที่ไม่มีสิทธิ์แล้ว → หน้าไม่มีสิทธิ์
- **ระยะเก็บข้อมูล** (ยืนยัน 2026-10-26) แจ้งเตือนในระบบ 180 วัน · ผลการส่ง LINE และ attempt 1 ปี

**เหตุการณ์ (รอบแรก)** — แจ้งทั้งในระบบและ LINE

| `eventType` | ส่งถึง | เมื่อไร | `dedupeKey` | ข้อความตัวอย่าง |
|-------------|-------|--------|-------------|----------------|
| `runsheet.ready` | คนขับของใบวิ่งรถ (`driverUserId`) | ใบวิ่งรถเปลี่ยนเป็น `Printed` · เปลี่ยนคนขับขณะ `Printed` (คนใหม่ได้รับ) | `runsheet.ready:{runSheetId}:{driverUserId}` | "ใบวิ่งรถ RS-… วันที่ 15 ม.ค. พร้อมแล้ว · รถ VH-001 · เส้นทาง A · 3 จุดรับ" |
| `deliverysheet.ready` | คนขับของใบส่งของ (`driverUserId`) | ใบส่งของเปลี่ยนเป็น `Printed` · เปลี่ยนคนขับขณะ `Printed` (คนใหม่ได้รับ) | `deliverysheet.ready:{deliverySheetId}:{driverUserId}` | "ใบส่งของ DS-… วันที่ 15 ม.ค. พร้อมแล้ว · รถ VH-001 · 3 จุดส่ง (เข้าร้านฝากขาย 2)" |
| `production_order.confirmed` | ผู้ใช้ `production` ที่ใช้งานอยู่ทุกคน | ใบสั่งผลิตเปลี่ยนเป็น `Confirmed` | `production_order.confirmed:{productionOrderId}` | "ใบสั่งผลิต PROD-… ช่อกุหลาบแดง 200 ช่อ · ไลน์ LINE-A ยืนยันแล้ว" |
| `production_line.maintenance` | ผู้ใช้ `production` ที่ใช้งานอยู่ทุกคน | ไลน์ผลิตเปลี่ยนเป็น `maintenance` | `production_line.maintenance:{lineId}:{changedAt}` | "ไลน์ LINE-A ปิดซ่อม" |

`admin` และ `staff` ยังไม่ได้รับแจ้งเตือนในรอบแรก

งานเข้าร้านฝากขายแจ้งผ่าน `deliverysheet.ready` (ใบเข้าร้านสร้างจากใบส่งของเสมอ) — แทน `visit.assigned` เดิม **1 ใบ = 1 แจ้งเตือน** (ใบวิ่งรถ → `runsheet.ready`, ใบส่งของ → `deliverysheet.ready`) ไม่แจ้งแยกรายร้าน

**แจ้งเตือนในระบบ**
- **กระดิ่งที่ topbar อย่างเดียว ไม่มีหน้าแยก** — แสดงจำนวนที่ยังไม่อ่าน · กดแล้วเปิดรายการ เรียงใหม่สุดก่อน, เลื่อนลงโหลดเพิ่มทีละ 20, แท็บ "ทั้งหมด / ยังไม่อ่าน"
- กดรายการ = อ่านแล้ว (`readAt`) + เปิดลิงก์ · ปุ่ม "อ่านทั้งหมด"

**การส่ง LINE และการรู้ว่าส่งผ่านหรือไม่**
- **"ส่งผ่าน" = LINE Messaging API ตอบรับข้อความ (HTTP 200)** — LINE ไม่บอกผลรายคนว่าผู้ใช้เปิดอ่านหรือไม่สำหรับ push message ระบบจึงรู้ได้แค่ "LINE รับแล้ว" / "LINE ไม่รับ (พร้อมเหตุผล)"
- **ทุกการเรียก LINE ถูกบันทึก** (`NotificationDeliveryAttempt`): HTTP status, `x-line-request-id` (ใช้อ้างอิงเวลาติดต่อ LINE), ข้อความ error, เวลาที่ใช้
- **ส่งซ้ำไม่ทำให้ผู้ใช้ได้ข้อความซ้ำ** — ทุก delivery มี `retryKey` (UUID) ส่งเป็น header `X-Line-Retry-Key` ทุก attempt ของ delivery เดียวกัน LINE รับข้อความนั้นได้ครั้งเดียว
- **สถานะ delivery**

```
pending ──▶ sending ──▶ sent
   ▲           │
   └── retry ──┤ (retryable error, attemptCount < maxAttempts; รอ nextAttemptAt)
               └──▶ failed (permanent error หรือครบ maxAttempts)
pending ──▶ skipped (line_disabled | not_linked | blocked | user_inactive — ตรวจตอนจะส่ง)
```

- **ผลจาก LINE → สิ่งที่ระบบทำ**

| ผลจาก LINE | `errorCode` | ความหมาย | ระบบทำ |
|-----------|-------------|---------|--------|
| 200 | — | LINE รับข้อความแล้ว | `sent` |
| 409 (retry key เคยถูกรับแล้ว) | — | attempt ก่อนหน้าสำเร็จแล้วแต่ระบบไม่ได้รับคำตอบ | `sent` (ไม่ส่งซ้ำ) |
| 429 โควตาเดือนนี้หมด | `quota_exceeded` | ข้อความเกินแพ็กเกจ OA | `failed` ไม่ลองซ้ำ |
| 429 ส่งเร็วเกิน | `rate_limited` | เกิน rate limit | ลองซ้ำ |
| 400 | `bad_request` | ข้อความหรือผู้รับไม่ถูกต้อง | `failed` ไม่ลองซ้ำ |
| 401 / 403 | `auth_error` | access token ผิด/หมดอายุ/ไม่มีสิทธิ์ | `failed` ไม่ลองซ้ำ — ต้องแก้ค่าใน LINE OA settings |
| 5xx | `server_error` | LINE ขัดข้อง | ลองซ้ำ |
| timeout / เชื่อมต่อไม่ได้ | `timeout` / `network` | ไม่รู้ว่า LINE รับหรือไม่ | ลองซ้ำ (ปลอดภัยเพราะ retry key) |

- **นโยบายลองซ้ำ** `maxAttempts` = 3 (ครั้งแรก + ลองซ้ำ 2 ครั้ง) · รอ 1 นาที แล้ว 5 นาที (ยืนยัน 2026-10-26)
- **worker ค้าง** — delivery ที่อยู่ใน `sending` เกิน 5 นาที กลับเป็น `pending` (ปลอดภัยเพราะ retry key)
- **ส่งใหม่ด้วยมือ (admin)** สำหรับ `failed` — สร้าง `NotificationDelivery` ใหม่ (`retryKey` ใหม่, `resentFromDeliveryId` ชี้ตัวเดิม, `resentByUserId`) ตัวเดิมคงไว้เป็นประวัติ

**หน้าประวัติการส่ง LINE** (`/admin/line-deliveries`, admin เท่านั้น)
- สรุปช่วงวันที่เลือก: ส่งผ่าน / ไม่ผ่าน / ข้าม / รอส่ง
- ตาราง: เวลา, เหตุการณ์, ผู้รับ, สถานะ, จำนวนครั้งที่ลอง, เหตุผล (`errorCode` / `skipReason`) · กรองสถานะ, เหตุการณ์, ผู้รับ, ช่วงวัน
- รายละเอียด: ข้อความที่ส่ง + ทุก attempt (เวลา, HTTP status, LINE request id, error)
- ปุ่ม "ส่งใหม่" สำหรับรายการ `failed`

### Audit Log

> **Designed 2026-10-26, not yet built.** Data: see [22. AuditLog](#22-auditlog).

บันทึกว่า **ใคร ทำอะไร กับข้อมูลไหน เมื่อไร เปลี่ยนจากอะไรเป็นอะไร** ให้ admin ตรวจสอบย้อนหลัง

**หลักการ**
- **Append-only** — แอปเพิ่มได้อย่างเดียว ไม่มีแก้ ไม่มีลบ (ระดับฐานข้อมูลให้สิทธิ์ INSERT/SELECT เท่านั้น) · ล้างได้เฉพาะงานตามระยะเก็บข้อมูล
- **บันทึกใน transaction เดียวกับการเปลี่ยนข้อมูล** — ข้อมูลเปลี่ยนแล้วต้องมี log เสมอ ถ้าเขียน log ไม่ได้ การเปลี่ยนข้อมูลก็ไม่เกิด
- **เก็บ snapshot ของผู้กระทำ** (ชื่อ, role ตอนนั้น) — เปลี่ยนชื่อหรือ role ทีหลัง log เดิมยังถูกต้อง
- **เก็บเฉพาะฟิลด์ที่เปลี่ยน** (`changes`: field, from, to) ไม่เก็บทั้ง record
- **ห้ามเก็บข้อมูลลับ** — รหัสผ่าน, password hash, secret / token ของ LINE บันทึกเป็น `"••••"` (รู้แค่ว่ามีการเปลี่ยน)
- **ไม่บันทึกการเปิดดู** (read) และการอ่านแจ้งเตือน — มากเกินและไม่มีประโยชน์ตรวจสอบ
- งานระบบ (worker, ตั้งเวลา) บันทึกเป็นผู้กระทำ `system`
- **ระยะเก็บข้อมูล** (ยืนยัน 2026-10-26) 2 ปี
- แทนที่ประวัติการแก้ค่าแบบเดิม (`SettingChange`) — ประวัติในหน้าตั้งค่าระบบอ่านจาก Audit Log ที่กรอง `entityType = SystemSetting`

**สิ่งที่บันทึก**

| กลุ่ม | ข้อมูล | `action` |
|------|-------|----------|
| เอกสารงาน | แผนจัดซื้อ, ใบสั่งซื้อ, ใบวิ่งรถ + บันทึกรับของ, ใบส่งของ, ใบสั่งผลิต, คำสั่งซื้อ, ใบเข้าร้าน, ยอดขายจากร้าน, ใบแจ้งหนี้ + รับชำระ | `create`, `update`, `delete`, `status_change` |
| ข้อมูลหลัก | ซัพพลายเออร์ + จุดรับ + วัตถุดิบที่ขาย, รถ, เส้นทางรถ, ไลน์ผลิต, ลูกค้า, สินค้าสำเร็จรูป + สูตร (BOM), วัตถุดิบ, ตระกูลวัตถุดิบ | `create`, `update`, `delete`, `activate`, `deactivate` |
| ผู้ใช้ (โดย admin) | สร้าง, แก้ไข, เปลี่ยน role, รีเซ็ตรหัส, ปลดล็อก, ปิด/เปิดบัญชี, ยกเลิกการเชื่อม LINE | `create`, `update`, `password_reset`, `unlock`, `activate`, `deactivate`, `line_unlink` |
| การเข้าสู่ระบบ | login สำเร็จ / ไม่สำเร็จ, logout, บัญชีถูกล็อก, เปลี่ยนรหัสตัวเอง, เชื่อม / ยกเลิก LINE ของตัวเอง | `login_success`, `login_failed`, `logout`, `account_locked`, `password_change`, `line_link`, `line_unlink` |
| ตั้งค่าระบบ | เกณฑ์เตือน, ค่า LINE OA, ส่ง LINE ใหม่ด้วยมือ | `update`, `resend` |

`login_failed` ที่ไม่พบผู้ใช้ เก็บเบอร์โทรที่กรอกไว้ใน `entityLabel` (ไม่มี `actorUserId`) — ใช้ดูการเดารหัส

**หน้า Audit Log** (`/admin/audit-log`, admin เท่านั้น)
- ตาราง: เวลา, ผู้ใช้ (+ role), การกระทำ, ข้อมูล (ชนิด + เลขเอกสาร/ชื่อ เป็นลิงก์ไปหน้าเอกสาร), สรุป
- กรอง: ช่วงวัน (ค่าเริ่มต้น 7 วันล่าสุด), ผู้ใช้, การกระทำ, ชนิดข้อมูล · ค้นหาเลขเอกสาร/ชื่อ
- รายละเอียด: ตารางฟิลด์ที่เปลี่ยน (ชื่อฟิลด์ / ค่าเดิม / ค่าใหม่), IP, อุปกรณ์ (user agent), request id
- ส่งออก CSV ตามตัวกรองปัจจุบัน (การส่งออกเองก็ถูกบันทึก `action = export`)

---

## User Flows

### FLOW 1: Create Purchase Template/Master

```
┌─────────────────────────────────────────────────┐
│ 1. Search Sales History                         │
│    - Select Month/Year                          │
│    - Filter by product category                 │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 2. View Finished Goods Sales                    │
│    - Display list with quantities               │
│    - Show sales chart                           │
│    - Sortable by qty, product name              │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 3. Select Products & Adjust Quantities          │
│    - Checkbox selection                         │
│    - Quantity adjustment input                  │
│    - Preview total RM needed (calculated)       │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 4. Create Template/Master                       │
│    - Template Name (auto: "Template_Jan2024")   │
│    - Save & display success message             │
│    - Redirect to template list                  │
└─────────────────────────────────────────────────┘
```

### FLOW 2: Use Template to Create Purchase Orders

```
┌─────────────────────────────────────────────────┐
│ 1. Open Template/Master                         │
│    - List all saved templates                   │
│    - Search & filter by date                    │
│    - Click to open detail                       │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 2. View Raw Materials Summary                   │
│    - Group by RM (Apple, Sugar, etc.)           │
│    - Show: Name, Total Qty Needed, Unit         │
│    - Display suppliers that sell each RM        │
│      (from SupplierRawMaterial) with their      │
│      selling unit & price                       │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 3. Select Supplier & Route                      │
│    - Click supplier name                        │
│    - Show: Main contact & phone                 │
│    - EXPAND: List all routes (gardens)          │
│    - Per route show:                            │
│      • Route name & location                    │
│      • Route contact person & phone ← IMPORTANT │
│    - RMs, selling unit & price come from the    │
│      Supplier (same for every route)            │
│    - Click route to select                      │
│    - Validation: Cannot select same supplier+   │
│      route twice for same RM                    │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 4. Confirm Availability (Phone Call)            │
│    - Call supplier at selected ROUTE            │
│    - Record: Which route? (already selected)    │
│    - Record: Route contact & phone ← VERIFY     │
│    - Record: Qty able to supply from this route │
│    - Record: Expected delivery date             │
│    - Confirm: Pickup location/address           │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 5. Record Order Line Details                    │
│    - Show: Supplier + Route (already selected)  │
│    - Show: Route contact (for reference)        │
│    - Input: Qty ordered (in supplier's unit)    │
│    - Price per supplier unit (from supplier's   │
│      catalog, SupplierRawMaterial)              │
│    - Auto-calculate: Total price                │
│    - Show: Route pickup address                 │
│    - Save order line                            │
│    - Record includes: Supplier + Route combo    │
└──────────────────┬──────────────────────────────┘
                   ↓
        Need more RM from another supplier?
              ↙ YES           NO ↘
    [Loop to Step 3]      [Continue]
                   ↓
┌─────────────────────────────────────────────────┐
│ 6. Summary Check                                │
│    - Show all RMs ordered vs. required          │
│    - Highlight incomplete items                 │
│    - Allow override if needed                   │
│    - Validation: At least 1 supplier must be    │
│      selected per RM                            │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 7. Group by Supplier & Create POs               │
│    - System GROUPS order lines by:              │
│      • Supplier ID                              │
│      • Supplier Route ID ← CRITICAL             │
│    - Creates 1 PO per Supplier (route per line) │
│    - Each PO:                                   │
│      - Links to specific supplier route         │
│      - Contains multiple RMs from that route    │
│      - Includes route pickup address            │
│      - Includes route contact details           │
│    - Auto-generate PO numbers                   │
│    - Calculate total amount per PO              │
│    - Set status to "Draft"                      │
└──────────────────┬──────────────────────────────┘
                   ↓
┌─────────────────────────────────────────────────┐
│ 8. Display Purchase Orders Summary              │
│    - Show all created POs grouped by supplier   │
│    - Display: PO#, Supplier, Total Amount,      │
│      Status                                     │
│    - Allow: View Detail, Send to Supplier, Edit │
│    - Send to Supplier Confirmation step         │
└─────────────────────────────────────────────────┘
```

### FLOW 2.1: Create Purchase Orders - Grouping by Supplier (pickup point on the line) (Detailed)

> **Updated 2026-11-09 — one PO per supplier.** A supplier with several pickup points still gets a single PO; the pickup point (`supplierRouteId`) lives on each **PO line**, and the run-sheet link (`runSheetId`, `receivedAt`) is per line too. The PO becomes `received` when its last line is received (a PO spanning two pickup points on different run sheets stays `ordered` until both are confirmed). The (Supplier + Route) grouping examples below are superseded — group by supplier only, keep the route on the line.

```
INPUT: Template with selected order lines
       (collected from Steps 3-5)
       Each line includes: Supplier + Route combo

PROCESSING:

Step 1: Collect all order lines with Route info
        ├─ Supplier A - Route A (Chiang Mai): Apple 500 Kg @ ฿18 = ฿9,000
        ├─ Supplier A - Route B (Nakhon Pathom): Sugar 300 Kg @ ฿25 = ฿7,500
        ├─ Supplier A - Route B (Nakhon Pathom): Banana 200 Kg @ ฿15 = ฿3,000
        ├─ Supplier B - Route A (Bangkok): Apple 800 Kg @ ฿20 = ฿16,000
        ├─ Supplier B - Route A (Bangkok): Vinegar 100 L @ ฿50 = ฿5,000
        └─ Supplier C - Route C (Prachuap): Orange 300 Kg @ ฿16 = ฿4,800

Step 2: GROUP by (Supplier + Route) ← KEY CHANGE
        ├─ Supplier A - Route A (Chiang Mai)
        │   └─ Apple 500 Kg @ ฿18 = ฿9,000
        │   └─ SUBTOTAL: ฿9,000
        │   └─ Pickup: Ms. Dao (053-xxx-xxxx)
        │
        ├─ Supplier A - Route B (Nakhon Pathom)
        │   ├─ Sugar 300 Kg @ ฿25 = ฿7,500
        │   ├─ Banana 200 Kg @ ฿15 = ฿3,000
        │   └─ SUBTOTAL: ฿10,500
        │   └─ Pickup: Mr. Som (034-xxx-xxxx)
        │
        ├─ Supplier B - Route A (Bangkok)
        │   ├─ Apple 800 Kg @ ฿20 = ฿16,000
        │   ├─ Vinegar 100 L @ ฿50 = ฿5,000
        │   └─ SUBTOTAL: ฿21,000
        │   └─ Pickup: Mr. Somchai (02-xxx-xxxx)
        │
        └─ Supplier C - Route C (Prachuap)
            └─ Orange 300 Kg @ ฿16 = ฿4,800
            └─ SUBTOTAL: ฿4,800
            └─ Pickup: Mr. Niran (032-xxx-xxxx)

Step 3: CREATE 1 PO per (Supplier + Route) Combo
        ├─ PO-2024-001: Supplier A - Route A (Chiang Mai)
        │   Contact: Ms. Dao (053-xxx-xxxx)
        │   Pickup: 123 Moo 5, Hang Dong, Chiang Mai
        │   Items: Apple (500 Kg)
        │   Total: ฿9,000
        │   Expected Delivery: 10-Jan-2024
        │
        ├─ PO-2024-002: Supplier A - Route B (Nakhon Pathom)
        │   Contact: Mr. Som (034-xxx-xxxx)
        │   Pickup: 456 Moo 8, Sam Phran, Nakhon Pathom
        │   Items: Sugar (300 Kg), Banana (200 Kg)
        │   Total: ฿10,500
        │   Expected Delivery: 12-Jan-2024
        │
        ├─ PO-2024-003: Supplier B - Route A (Bangkok)
        │   Contact: Mr. Somchai (02-xxx-xxxx)
        │   Pickup: 789 Soi X, Bang Rak, Bangkok
        │   Items: Apple (800 Kg), Vinegar (100 L)
        │   Total: ฿21,000
        │   Expected Delivery: 11-Jan-2024
        │
        └─ PO-2024-004: Supplier C - Route C (Prachuap)
            Contact: Mr. Niran (032-xxx-xxxx)
            Pickup: 999 Moo 2, Bang Saphan, Prachuap
            Items: Orange (300 Kg)
            Total: ฿4,800
            Expected Delivery: 08-Jan-2024

Step 4: SET Status & Metadata
        ├─ Status: Draft
        ├─ Created By: Current User
        ├─ Created Date: Now
        ├─ SupplierRouteId: Link to specific route ← IMPORTANT
        ├─ PickupAddress: Route address for logistics
        ├─ PickupContact: Route contact person & phone
        ├─ Expected Delivery: Earliest date from order lines
        ├─ Total Amount: Sum of all lines for this route
        └─ PO Status: Ready for confirmation

OUTPUT: List of Purchase Orders
        - One PO per (Supplier + Route) combo
        - 4 POs in example above (not 3!)
        - Each PO has specific pickup location
        - Each PO has specific contact person
        - Multiple items (RMs) per PO from same route
        - All in Draft status
```

### FLOW 3a: Generate & Print Vehicle Run Sheet

```
┌──────────────────────────────────────────────────┐
│ 1. Select Route, Vehicle, Driver & Date          │
│    - Dropdown: Choose VehicleRoute               │
│    - Dropdown/List: Choose Vehicle               │
│    - Dropdown: Choose Driver (User, role driver) │
│    - Date Picker: Select run date                │
│    - System validates vehicle is active          │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Load Vehicle Route & Fetch POs                │
│    - System loads the selected VehicleRoute      │
│    - Load ordered stops (Stop 1 → Stop 2 → ...) │
│    - Query: Find all Ordered POs (no run sheet)  │
│      supplierRouteId matches a stop in route    │
│    - Group POs by stop (in sequence order)      │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 3. Preview Run Sheet                             │
│    - Display vehicle (license) & driver (User)   │
│    - Display stops in order                      │
│    - Per stop show:                              │
│      • Route name & pickup address               │
│      • Supplier name & contact                   │
│      • List of POs to pickup from this stop      │
│      • Line items (RM name, qty, unit)          │
│      • Total amount per stop                     │
│    - Allow to remove/edit POs if needed          │
└────────────────────┬─────────────────────────────┘
                     ↓
        Looks correct?
         ↙ YES      NO ↘
    [Continue]   [Edit/Remove items]
                     ↓
┌──────────────────────────────────────────────────┐
│ 4. Print / Export Run Sheet                      │
│    - Generate printable run sheet document       │
│    - 1 sheet = 1 trip (several per day OK)       │
│    - Include: Vehicle ID, Date, Driver, Route   │
│    - Include: All stops + PO details in order    │
│    - Print or Export as PDF                      │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 5. Mark POs as "Assigned to Run"                 │
│    - Link the PO lines to the run sheet          │
│    - Link: POs ↔ VehicleRunSheet                 │
│    - Status stays Ordered (derived from the link)│
│    - Log: When run sheet was printed/sent        │
└──────────────────────────────────────────────────┘
```

**Note**: This flow is **downstream from PO generation**. POs are already created (FLOW 2 & 2.1); this flow just organizes them for physical pickup by a specific vehicle on a specific date.

**Current implementation status (updated 2026-11-08)**: built. Generating a run sheet collects the open POs (`status = ordered`, no `runSheetId`, pickup point on the route, `expectedDeliveryDate` on or before the run date) and sets `runSheetId` on them. The PO status does not change — "on a run sheet" is derived from `runSheetId`. POs are **never sent to the supplier**: the lines and the pickup date were agreed on the phone (FLOW 2.1). A PO can still be edited or cancelled after the sheet is printed, until the receipt is confirmed; a cancelled PO drops off the sheet.

---

### FLOW 3b: Record Delivery Receipt

After the driver completes the route and returns with the run sheet (paper copy, filled in by hand at each stop), office staff transcribe the actual quantities into the system.

```
┌──────────────────────────────────────────────────┐
│ 1. Find the Returned Run Sheet                   │
│    - Run Sheets list, filtered/highlighted by    │
│      status: "Printed" = still out for pickup    │
│    - Staff matches the paper sheet by its         │
│      Run Sheet # (printed at the top of Screen 9)│
│    - Open the run sheet's detail page             │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Confirm the Driver Has Returned (EXPLICIT)     │
│    - Button: "Driver Returned — Start Receipt"    │
│    - This is a deliberate user action, not an     │
│      automatic side-effect of opening the page —  │
│      a run sheet must not silently flip status    │
│      just because someone viewed it               │
│    - Status changes: "Printed" → "InProgress"     │
│    - Records returnedAt timestamp                 │
│    - Navigates into the receipt-entry form         │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 3. Record Actual Quantities Per Stop             │
│    - Per stop, per line item:                    │
│      • Show: Ordered Qty (original on run sheet) │
│      • Input: Actual Received Qty                │
│      • Input: Notes/Variance reason (optional)   │
│      • Auto-calc: Difference (+ or -)            │
│    - Validate: All items have actual qty input   │
│      before allowing final confirmation           │
│    - Per-stop "Save" button: writes that stop's    │
│      lines (every line must be filled in) and      │
│      marks the stop "Checked". Status stays        │
│      "InProgress". Editing a checked stop makes    │
│      it unchecked until saved again. Staff can     │
│      step away between stops without losing work   │
│    - Final confirm needs EVERY stop checked        │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 4. Review & Confirm                              │
│    - Display summary:                            │
│      • Per stop: Ordered vs. Actual              │
│      • Variance percentage per stop              │
│      • Total variance for entire run             │
│    - Highlight stops with significant variance   │
└────────────────────┬─────────────────────────────┘
                     ↓
        Variance acceptable?
         ↙ YES      NO ↘
    [Confirm]   [Edit quantities, or save the stops done so far and finish later]
                     ↓
┌──────────────────────────────────────────────────┐
│ 5. Update PO Lines & Status (built)              │
│    - Per PO line: receivedRawMaterialId,         │
│      receivedQuantity, receivedPricePerUnit      │
│    - Ordered values are kept, never overwritten  │
│    - Default received = ordered; staff may edit, │
│      substitute the material, set 0, or add a    │
│      line that is not on the PO                  │
│    - All POs on the sheet: Ordered → Received    │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 6. Close Run Sheet & Log                         │
│    - Mark RunSheet status as "Completed"         │
│    - Set completedDate & completedBy user       │
│    - Log: All variances with timestamps          │
│    - Show success message with summary           │
│    - Redirect to run sheet list                  │
└──────────────────────────────────────────────────┘
```

**Note**: Actual received qty may not equal ordered qty due to:
- Supplier had less stock than promised
- Items damaged during pickup
- Supplier offered more than ordered
- Route issues (e.g., one stop couldn't be visited)

**Implementation phasing**:
- **Phase A (built)** — the Run Sheet side of this flow: steps 1–4 and 6, using the `RunSheetStatus` enum `Draft → Printed → InProgress → Completed`. `InProgress` is reached only via the explicit "Driver Returned — Start Receipt" button (step 2). The per-stop "Save" (step 3) writes that stop's receipt values onto its POs and marks the stop checked, without changing any status; the final confirm needs every stop checked.
- **Phase B (replaced 2026-11-08)** — the old `Draft → Sent → Confirmed` PO lifecycle (send to supplier / supplier confirmed) was removed: POs are not sent to suppliers. See the PO status block in section 13.
- **Phase C (built 2026-11-08)** — step 5: run sheet stops reference real Purchase Orders (`RunSheetStop.purchaseOrderIds`; a stop's pickup point is a `SupplierRoute` id), the receipt lines are read from and written to the PO lines, and confirming the receipt sets every PO on the sheet to `received`. There is no `PartiallyReceived` status — a shortfall is the difference between ordered and received quantity on the lines.

---

### FLOW 4: AI Production Planning (Target Design)

> **Not yet implemented.** No production-planning UI, API, or data exists in this repo. Documented here so Procurement → Production → Sales reads as one continuous system.

**Trigger condition (hard dependency on FLOW 3b)**:
```
Trigger ONLY after: VehicleRunSheet.status == "Completed" for the relevant receipts
Trigger NEVER before: PO.status == "Ordered" alone is not enough —
                       actual received qty (not ordered qty) must be known first,
                       because variance can exceed 10%

Trigger options (any of):
  ├─ Manual: user clicks "Run AI Planning" from a Production Planning Dashboard
  ├─ Scheduled: e.g. daily 17:00 (after receiving hours are over)
  └─ Event-driven: fired when a VehicleRunSheet transitions to "Completed"
```

> **Demand source (resolved 2026-10-26)**: sales demand per delivery date = confirmed consignment estimates (per route) + confirmed customer orders delivering that day — see [FLOW 8](#flow-8-sales--distribution). The note below is kept for history.
>
> **Open dependency gap (superseded)**: Step 1 below needs "sales demand" as an input, but that's supposed to come from Sales Orders (FLOW 8) — and FLOW 8 is explicitly not designed yet. Until a Sales design exists, "sales demand" has no real source. The only input actually available today is the historical-sales trend already used to build Purchase Templates in FLOW 1 (§ FLOW 1, step 2 "View Finished Goods Sales"). A production-planning implementation would need to either (a) fall back to that historical trend as a demand proxy, or (b) wait until FLOW 8 exists and ships a real pending-orders feed. This gap should be resolved explicitly when FLOW 8 is designed, not assumed away.

```
┌──────────────────────────────────────────────────┐
│ 1. Gather Inputs                                 │
│    - Sales demand (pending/forecast FG orders)    │
│    - RawMaterialInventory.quantityAvailable       │
│      (= onHand - allocated, from confirmed        │
│      receipts only)                               │
│    - ProductionLine capacity & compatibleProducts │
│    - BillOfMaterial (RM needed per FG unit)        │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Score & Rank Candidate Products                │
│    Score = Deadline(40%) + Profit(30%) + Stock(30%)│
│    For each product (highest score first):        │
│      - Compute RM needed via BOM                  │
│      - Check RM available:                        │
│        full → allocate; partial → allocate partial │
│        or skip; none → flag bottleneck, skip       │
│      - Find compatible & available ProductionLine  │
│      - Check deadline feasibility                  │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 3. Output Recommendation                          │
│    - ProductsToMake (feasible now)                 │
│    - ProductsDeferred (waiting on RM)              │
│    - RMAllocations (proposed reservation, not yet  │
│      committed)                                    │
│    - EstimatedCompletion dates                     │
│    - Warnings & bottleneck RMs                     │
└──────────────────────────────────────────────────┘
```

**Output**: A reviewable Production Plan recommendation — nothing is committed to inventory or work orders until FLOW 5 approval.

---

### FLOW 5: Approve & Create Production Orders (Target Design)

> **Not yet implemented.**

```
┌──────────────────────────────────────────────────┐
│ 1. Review AI Recommendation                       │
│    - Planner reviews ProductsToMake/Deferred       │
│    - Can manually override line-level allocations  │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Approve Plan                                    │
│    - System creates ProductionOrder per approved   │
│      product (status: Draft → Confirmed)           │
│    - RawMaterialInventory.quantityAllocated += qty  │
│    - RawMaterialInventory.quantityAvailable -= qty  │
│    - Work orders routed to assigned ProductionLine  │
└──────────────────────────────────────────────────┘
```

**Validation**:
- At least 1 product must be approved
- RM allocations must not exceed `quantityAvailable`
- No circular dependencies between production orders and shared lines

---

### FLOW 6: Manufacturing Execution (Target Design)

> **Not yet implemented.**

```
┌──────────────────────────────────────────────────┐
│ 1. Start Production                                │
│    - Operator starts ProductionOrder on its line   │
│    - Record: start time, operator, line            │
│    - ProductionOrder.status → InProduction          │
│    - Issue allocated RM to the floor:               │
│      RawMaterialInventory.quantityOnHand -= alloc'dQty│
│      RawMaterialInventory.quantityAllocated -= alloc'dQty│
│      (this is the ONLY RM stock deduction in FLOW   │
│      6/7 — see reconciliation in step 3, not FLOW 7)│
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Monitor Progress                                │
│    - Progress checked periodically (every 1-2 hrs) │
│    - QC sample testing recorded (pass/fail)         │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 3. Complete Production                             │
│    - Record actual FG quantity produced & defects   │
│    - Record actualRmUsedQuantity (measured, may      │
│      differ from allocatedQty due to waste/spillage)│
│    - Reconcile variance: if actualRmUsed >           │
│      allocatedQty, deduct the extra from             │
│      quantityOnHand; if actualRmUsed < allocatedQty, │
│      credit the unused surplus back to quantityOnHand│
│    - Calculate yield = actualFgQty / plannedQty × 100│
│    - ProductionOrder.status → Completed             │
└──────────────────────────────────────────────────┘
```

**Note**: The manufacturing steps themselves are unchanged from earlier drafts of this system — what's new is that RM consumption here is no longer dependent on PO status directly; it draws from `RawMaterialInventory`, which FLOW 3b/4/5 keep in sync. **All RM stock deduction happens here (FLOW 6), not in FLOW 7** — FLOW 7 only adds Finished Goods, it does not touch `RawMaterialInventory` again.

---

### FLOW 7: Finished Goods Registration (Target Design)

> **Not yet implemented.**

```
┌──────────────────────────────────────────────────┐
│ 1. Calculate Yield                                 │
│    - yieldRate = actualQuantity / plannedQuantity   │
│    - No grade: LOTs are not graded (see note below) │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 2. Register Batch                                  │
│    - Create FinishedGoodsBatch                     │
│    - Generate batch barcode (e.g., FG-2024-0001)   │
│    - Set expirationDate                            │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ 3. Update Inventory                                │
│    - FinishedGoodsInventory.quantityOnHand += qty   │
│    - (RM stock was already deducted & reconciled    │
│      in FLOW 6 step 3 — this step does NOT touch    │
│      RawMaterialInventory again)                    │
└──────────────────────────────────────────────────┘
```

**Output**: FG stock ready for Sales (FLOW 8), fully traceable back to its batch, production order, and the RM receipts (and their variance) that fed it.

**No LOT grade (decision 2026-10-25)**: earlier drafts graded each LOT A/B/C from `yieldRate`. Removed — yield measures how much was lost in production, not how good each unit is, and real operations are flexible about which LOT goes where. `yieldRate` stays on the LOT for information; a low yield only raises a warning (`lowYieldPercent`, see [System Settings](#system-settings-configurable-thresholds)).

---

### FLOW 8: Sales & Distribution

> Mock UI built 2026-10-26 for routes, estimates, channels, delivery sheets and the delivery-day demand view (orders, email import, visits, store reports and invoices existed before). Business rules: [Sales Types & Daily Fulfilment](#sales-types--daily-fulfilment-ประเภทการขาย). Export details still open (❓).

Daily cycle for delivery date **D**:
```
┌──────────────────────────────────────────────────┐
│ Before D (days ahead)                             │
│  - Purchase plan: forecast from sales history     │
│    (consignment + domestic orders, excl. platform)│
│    + confirmed export orders (known demand)        │
│  - Export orders keyed in from the platform        │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ D-1 morning                                        │
│  - Email/file import → screen → confirm orders     │
│    (phone orders keyed in at any time)             │
│  - Staff make a ConsignmentEstimate for every      │
│    route running on D → confirm                    │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ D-1 afternoon (normal — allowed at any time)       │
│  - Production planning for delivery date D:        │
│    estimates per route + confirmed orders          │
│  - Production orders: route × product /            │
│    order × product → produce → LOT reserved        │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ D                                                  │
│  - Route delivery sheet: load (scan LOTs) →        │
│    shops in order, visit scan + sign (driver may   │
│    split the load freely) → returns back to stock  │
│  - Direct delivery sheet: domestic customers ·     │
│    airport for export                              │
└────────────────────┬─────────────────────────────┘
                     ↓
┌──────────────────────────────────────────────────┐
│ After delivery                                     │
│  - Consignment: store sales report → invoice       │
│  - Fixed order: invoice on delivery                │
│  - Export: English commercial invoice +            │
│    packing list (system-issued)                    │
└──────────────────────────────────────────────────┘
```

**Cannot fulfill an order if**: the batch was never properly registered (FLOW 7). Quality/variance issues and LOTs expiring soon are warnings, not blocks — see [System Settings](#system-settings-configurable-thresholds). There is no LOT grade to match against a customer requirement.

---

## Data Architecture

### 1. PurchaseTemplate (Template/Master)

```
{
  id: UUID
  templateName: string (e.g., "Template_January_2024")
  templateDate: DateTime
  createdBy: string (user_id)
  createdDate: DateTime
  status: enum ["Draft", "Active", "Archived"]
  
  // Related data
  templateLineItems: PurchaseTemplateLine[]
  templateRawMaterials: TemplateRawMaterial[]
}
```

### 2. PurchaseTemplateLine

```
{
  id: UUID
  templateId: UUID (FK)
  finishedGoodId: UUID (FK)
  finishedGoodName: string
  plannedQuantity: decimal
  quantityUnit: string (e.g., "Bottle", "Pack")
}
```

### 3. TemplateRawMaterial

```
{
  id: UUID
  templateId: UUID (FK)
  rawMaterialId: UUID (FK)
  rawMaterialName: string
  requiredQuantity: decimal
  quantityUnit: string (base unit, e.g., "Kg", "Liter")
  // supplier quantities below are in each supplier's own unit (SupplierRawMaterial.supplierUnit)
  
  // Supplier info (denormalized for easy display)
  suppliers: TemplateRawMaterialSupplier[]
}
```

### 4. PlanOrderLine (replaces TemplateRawMaterialSupplier) - UPDATED 2026-11-08

What staff saved after phoning a supplier: one row per (plan, raw material, supplier, pickup point). A raw material that is not ordered from a supplier has no row (quantity 0 in the UI = skipped). No call status is kept.

```
{
  id: UUID
  planId: UUID (FK)
  rawMaterialId: UUID (FK)
  supplierId: UUID (FK)
  supplierRouteId: UUID (FK)    ← pickup point; must belong to supplierId and be active; unique with (planId, rawMaterialId)
  quantity: int > 0             (supplier unit, e.g. bundle; need 95 flowers at 10/bundle → 10)
  pricePerSupplierUnit: decimal (defaulted from SupplierRawMaterial.pricePerSupplierUnit, editable)
  deliveryDate: date            ← pickup date agreed on the call; the same for every line of one supplier in the plan, copied to the PO
  savedAt: DateTime
}
```

Saved per supplier in one call (replaces that supplier's lines). Over-ordering vs the plan's net requirement is allowed (warning only). Purchase orders are generated by grouping lines on supplierId only (one PO per supplier); each PO line keeps its supplierRouteId.

### 5. SalesHistory (Reference)

```
{
  id: UUID
  date: DateTime
  finishedGoodId: UUID
  finishedGoodName: string
  soldQuantity: decimal
  unit: string
}
```

### 6. RawMaterial (Reference)

```
{
  id: UUID
  sku: string
  nameTh: string
  nameEn: string (optional)
  description: string
  unit: string (BASE unit used by BOM / stock / planning; supplier selling units are on SupplierRawMaterial)
  
  // BOM relation
  bom: BillOfMaterial[]
}
```

### 7. BillOfMaterial (Recipe)

```
{
  id: UUID
  finishedGoodId: UUID (FK)
  rawMaterialId: UUID (FK)
  quantityNeeded: decimal
  unit: string
}
```

### 8. Supplier (Reference) - UPDATED

```
{
  id: UUID
  supplierType: enum ["individual", "company"]
  name: string (display name, derived: individual = title+firstName+lastName, company = companyName)
  // individual: title?, firstName, lastName
  // company: companyName, branchCode (5 digits, "00000" = head office)
  email: string (optional)
  contactPerson: string (the person themself for individual)
  phone: string
  address: string (registered / head-office)
  taxId: string (optional, 13 digits: national ID or corporate tax ID)
  isActive: boolean
  createdAt: DateTime
  
  // Routes/Branches (pickup locations)
  supplierRoutes: SupplierRoute[]
  // Catalog: raw materials sold, with selling unit & price
  supplierRawMaterials: SupplierRawMaterial[]
}
```

### 8.1 SupplierRoute (IMPORTANT)

```
{
  id: UUID
  supplierId: UUID (FK)
  routeName: string (e.g., "สวน A - Chiang Mai")
  routeCode: string (e.g., "SR-A-001")
  addressLine, subdistrict, district, province, postalCode: string (postal code 5 digits)
  address: string (full pickup address, composed from the parts above; denormalized for run sheets)
  latitude, longitude: decimal (optional, WGS84, both or neither)
  mapUrl: string (optional Google Maps link; built from coordinates when empty)
  directions: string (optional landmarks / how to get in)
  contactPerson: string (contact at this route)
  phone: string
  email: string (optional)
  operatingHours: string (optional)
  isActive: boolean
  createdDate: DateTime
  
  // (no raw materials here — the catalog lives on Supplier: SupplierRawMaterial)
}
```

### 9. SupplierRouteRawMaterial

```
{
  id: UUID
  supplierRouteId: UUID (FK) ← Link to specific route/garden
  rawMaterialId: UUID (FK)
  rawMaterialName: string
  pricePerUnit: decimal (may differ by route)
  minOrderQty: decimal
  availableStock: decimal
  unit: string (Kg, Liter, etc.)
  lastUpdated: DateTime
  isAvailable: boolean
}
```

> **SUPERSEDED** — the model above is the old per-route catalog. Current design: see **SupplierRawMaterial** below.

### 9.1 SupplierRawMaterial (CURRENT — replaces SupplierRouteRawMaterial)

Raw materials a supplier sells. Belongs to the **Supplier**, shared by all its routes.

```
{
  supplierId: UUID (FK)
  rawMaterialId: UUID (FK)           // composite key (supplierId, rawMaterialId)
  supplierUnit: string               // unit the supplier sells in, e.g. "sack", "box", "bunch"
  unitsPerSupplierUnit: decimal      // base units in 1 supplierUnit (RawMaterial.unit)
  pricePerSupplierUnit: decimal      // price per 1 supplierUnit
}
```

---

### 10. Vehicle (NEW - Master Data)

```
{
  id: UUID
  vehicleCode: string (e.g., "VH-001", unique)
  licensePlate: string (e.g., "กข-1234 Bangkok")
  vehicleType: string (e.g., "Pickup", "Van", "Truck")
  capacity: decimal (e.g., 2000 Kg)
  // No driver: the driver is chosen per run sheet (VehicleRunSheet.driverUserId)
  
  // Status & Metadata
  isActive: boolean
  createdDate: DateTime
  lastModifiedDate: DateTime
  
  // Relations
  vehicleRoutes: VehicleRoute[]
  runSheets: VehicleRunSheet[]
}
```

### 11. VehicleRoute (NEW - Fixed Daily Route)

```
{
  id: UUID
  // No vehicleId: a route is not tied to a vehicle; the vehicle is recorded on the run sheet
  routeName: string (e.g., "Route A - Monday-Friday")
  routeDescription: string (optional)
  daysOfWeek: string (e.g., "Monday,Tuesday,Wednesday,Thursday,Friday" or "1,2,3,4,5")
  
  // Status
  isActive: boolean
  createdDate: DateTime
  lastModifiedDate: DateTime
  
  // Ordered stops
  routeStops: VehicleRouteStop[] (ordered by sequence)
}
```

### 12. VehicleRouteStop (NEW - Ordered Stop in Route)

```
{
  id: UUID
  vehicleRouteId: UUID (FK)
  sequence: int (1, 2, 3... determines order of stops)
  
  // References existing SupplierRoute
  supplierRouteId: UUID (FK → SupplierRoute)
  
  // Denormalized info for easy access
  supplierId: UUID (denormalized)
  supplierName: string (denormalized)
  routeName: string (denormalized - e.g., "Route A - Chiang Mai")
  pickupAddress: string (denormalized)
  pickupContactPerson: string (denormalized)
  pickupPhone: string (denormalized)
  
  createdDate: DateTime
  lastModifiedDate: DateTime
}
```

### 13. VehicleRunSheet (NEW - Daily Pickup Document)

```
{
  id: UUID
  runSheetNumber: string (e.g., "RS-20240115-001", unique — a vehicle/driver may have several run sheets and delivery sheets per day)
  vehicleId: UUID (FK)
  vehicleRouteId: UUID (FK)
  runDate: DateTime (date of the run)
  
  // Driver chosen when the run sheet is generated (not tied to the vehicle)
  driverUserId: UUID (FK User, role "driver")
  driverName: string (denormalized from User at creation, for printing)
  driverPhone: string (denormalized from User at creation, for printing)
  
  // Status
  status: enum ["Draft", "Printed", "InProgress", "Completed", "Cancelled"]
  
  // Metadata
  createdBy: string (user_id)
  createdDate: DateTime
  printedDate: DateTime (nullable)
  printedBy: string (nullable)
  returnedDate: DateTime (nullable — set when staff confirms "Driver Returned — Start Receipt", i.e. Printed → InProgress)
  completedDate: DateTime (nullable)
  
  // Ordered stops with POs
  runSheetStops: VehicleRunSheetStop[] (ordered by sequence from VehicleRoute)
}
```

**Current implementation**: the running mockup doesn't yet implement the `Cancelled` status above — `RunSheetStatus` is `Draft | Printed | InProgress | Completed`. `InProgress` is reached only via an explicit "Driver Returned — Start Receipt" action (see FLOW 3b), and a per-stop "Save" action writes the stop's receipt onto its POs and marks it checked while the sheet stays `InProgress`; the final confirm is blocked until every stop is checked.

### 14. VehicleRunSheetStop (NEW - Stop with Associated POs)

```
{
  id: UUID
  runSheetId: UUID (FK)
  sequence: int (mirrors VehicleRouteStop sequence)
  
  // Route info (copy from VehicleRouteStop)
  supplierRouteId: UUID
  supplierId: UUID
  supplierName: string
  routeName: string
  pickupAddress: string
  pickupContactPerson: string
  pickupPhone: string
  
  // Notes & metadata
  notes: string (optional - e.g., "Arrived 9:00 AM", "Pickup delayed")
  actualPickupTime: DateTime (nullable, filled during run)
  
  // RECEIPT RECORDING (FLOW 3b) ← NEW
  completedDate: DateTime (nullable, filled when receipt recorded)
  completedBy: string (nullable, user who recorded receipt)
  receivedNotes: string (optional - e.g., "Grapes damaged", "Bananas not ready")
  variance: decimal (calculated: actualQty - orderedQty)
  variancePercentage: decimal (calculated: variance / orderedQty * 100)
  
  // Relationship to POs
  purchaseOrders: PurchaseOrder[] (0, 1, or many POs from this stop)
  totalAmount: decimal (sum of all POs at this stop)
  totalItems: int (sum of line items from all POs at this stop)
  
  // ACTUAL RECEIVED QUANTITIES ← NEW
  totalOrderedQuantity: decimal (sum of all ordered quantities)
  totalReceivedQuantity: decimal (sum of all actual received quantities, filled in FLOW 3b)
  
  createdDate: DateTime
}
```

---

### 14.1 PurchaseOrder (Updated for Route & Run Sheet)

```
PurchaseOrder
├─ id: UUID
├─ poNumber: string (e.g., "PO-2024-001")
├─ supplierId: UUID (FK to Supplier)
├─ supplierName: string (denormalized)
├─
├─ // ROUTE INFORMATION ← CRITICAL
├─ supplierRouteId: UUID (FK to SupplierRoute)
├─ routeName: string (e.g., "Route A - Chiang Mai")
├─ pickupAddress: string (full address)
├─ pickupContactPerson: string (person at this route)
├─ pickupPhone: string (phone at this route)
├─ pickupEmail: string (optional)
├─
├─ // RUN SHEET LINK ← NEW
├─ vehicleRunSheetId: UUID (nullable FK - filled when assigned to run)
├─ vehicleRunSheetStopId: UUID (nullable FK - which stop in run sheet)
├─
├─ // MAIN FIELDS
├─ status: enum ["Ordered", "Received", "Cancelled"]   (target of the earlier Draft/Assigned/InTransit/PartialReceived values was dropped; see the block below)
├─ totalAmount: decimal (sum of all line items)
├─ expectedDeliveryDate: DateTime (earliest from order lines)
├─ createdDate: DateTime
├─ createdBy: string (user_id)
├─ sentDate: DateTime (nullable)
├─ sentBy: string (nullable)
├─ receiveDate: DateTime (nullable)
├─ templateId: UUID (FK to PurchaseTemplate)
│
└─ purchaseOrderLines: PurchaseOrderLine[]
   ├─ id: UUID
   ├─ rawMaterialId: UUID (FK)
   ├─ rawMaterialName: string
   ├─ orderedQuantity: decimal
   ├─ unit: string
   ├─ pricePerUnit: decimal
   ├─ totalPrice: decimal (calculated)
   ├─ expectedDeliveryDate: DateTime
   ├─ supplierRouteId: UUID (reference back to route)
   ├─ receivedQuantity: decimal (nullable - filled in FLOW 3b)
   ├─ variance: decimal (nullable - calculated: receivedQuantity - orderedQuantity)
   └─ status: enum ["Pending", "Received", "Partial", "Cancelled"]
```

**Current implementation (updated 2026-11-08)**: POs have a small lifecycle because they are never sent to suppliers — the pickup date is agreed on the phone before the PO exists (see PlanOrderLine.deliveryDate):

```
PoStatus: "ordered" | "received" | "cancelled"

Allowed transitions:
  ordered   → received   (only when the run sheet receipt is confirmed)
  ordered   → cancelled  (confirm dialog; also allowed after the run sheet is printed)
  received, cancelled → (terminal)

PurchaseOrderLine: + supplierRouteId (pickup point) + runSheetId? (set when a run sheet is generated for that pickup point) + receivedAt?
PurchaseOrder: − supplierRouteId, − runSheetId (moved to the line)   + receivedAt? (when every line is received)
PurchaseOrderLine (receipt): receivedRawMaterialId?, receivedQuantity?, receivedPricePerUnit?, addedAtReceipt?
```
A PO can be edited (pickup date, lines, quantities, prices) while it is `ordered`. The ordered values of a line are never overwritten by the receipt: the received material, quantity and price are stored next to them, so a substitute bought at the garden (the planned material ran out) and any shortfall stay visible. Lines added at receipt have `addedAtReceipt = true` and quantity 0. Row actions on the Purchase Orders screen: view, edit, cancel.

---

### 14.2 DeliverySheet (NEW - Delivery Trip Document)

> Mock UI built 2026-10-26. Business rules: [Delivery Sheet](#delivery-sheet-ใบส่งของ).

```
DeliverySheet {
  id: UUID
  deliverySheetNumber: string         // "DS-20260115-002", unique
  sheetType: enum ["consignment_route", "direct"]   // never mixed
  consignmentRouteId: UUID?           // consignment_route: stops pre-filled from the route
  consignmentEstimateId: UUID?        // consignment_route: load lines pre-filled from it
  deliveryDate: Date
  vehicleId: UUID (FK Vehicle)
  driverUserId: UUID (FK User, role "driver")
  driverName: string                  // copied from User for printing
  driverPhone: string
  status: enum ["Draft", "Printed", "Completed", "Cancelled"]
  printedAt: DateTime?                // trip order of the day
  printedByUserId: UUID?
  completedAt: DateTime?              // set when every stop is done or failed
  cancelledAt: DateTime?
  cancelledByUserId: UUID?
  cancelReason: string?
  createdByUserId: UUID
  createdAt: DateTime
  returnRecordedAt: DateTime?         // consignment_route: required before Completed
  loadLines: DeliverySheetLoadLine[]  // consignment_route only
  stops: DeliverySheetStop[]          // ordered by sequence
}

DeliverySheetLoadLine {
  id: UUID
  deliverySheetId: UUID (FK)
  finishedGoodId: UUID (FK)
  loadedQuantity: decimal             // scanned on loading (default = estimate total)
  loadedBatchNumbers: string[]
  returnedQuantity: decimal?          // scanned back after the trip → FG stock
  returnedBatchNumbers: string[]
  // variance = loaded − Σ delivered on this sheet's visits − returned (warning only)
}

DeliverySheetStop {
  id: UUID
  deliverySheetId: UUID (FK)
  sequence: int                       // set by staff (drag to reorder)
  stopType: enum ["customer_order", "consignment_visit"]   // direct → customer_order · consignment_route → consignment_visit
  customerId: UUID (FK Customer)
  customerName: string                // copied for printing
  address: string
  contactName: string?
  contactPhone: string?
  customerOrderId: UUID?              // stopType = customer_order
  consignmentVisitId: UUID?           // stopType = consignment_visit (created with the stop)
  status: enum ["pending", "done", "failed"]
  failReason: string?
  resolvedAt: DateTime?
  resolvedByUserId: UUID?
}
```

**Changes to sales entities**
- `CustomerOrder.deliverySheetId?` — the open sheet carrying the order; cleared when the stop fails or the sheet is cancelled
- `ConsignmentVisit.deliverySheetId` (FK) + `driverUserId` copied from the sheet (replaces `driverName`); status adds `cancelled`
- A stop becomes `done` when its order is recorded delivered or its visit is signed

### 14.3 ConsignmentRoute & ConsignmentEstimate (NEW - Sales)

> Mock UI built 2026-10-26. Business rules: [Sales Types & Daily Fulfilment](#sales-types--daily-fulfilment-ประเภทการขาย).

```
ConsignmentRoute {                    // สายฝากขาย — separate from VehicleRoute (pickup)
  id: UUID
  code: string                        // "CR-01", unique
  name: string
  daysOfWeek: int[]                   // required, at least 1 day (all 7 = daily)
  isActive: boolean
  stops: ConsignmentRouteStop[]
}

ConsignmentRouteStop {
  id: UUID
  consignmentRouteId: UUID (FK)
  sequence: int
  customerId: UUID (FK Customer, type consignment)   // unique per route; a shop may be on many routes
}

ConsignmentEstimate {                 // ยอดประเมินลงร้าน — not an order, not a sale
  id: UUID
  estimateNumber: string              // "CE-20260115-001", unique
  deliveryDate: Date
  consignmentRouteId: UUID (FK)       // unique (route, date) among non-cancelled
  status: enum ["draft", "confirmed", "cancelled"]
  confirmedAt: DateTime?
  confirmedByUserId: UUID?
  createdByUserId: UUID
  createdAt: DateTime
  lines: ConsignmentEstimateLine[]
}

ConsignmentEstimateLine {
  id: UUID
  consignmentEstimateId: UUID (FK)
  customerId: UUID (FK)               // shop on the route
  finishedGoodId: UUID (FK)
  suggestedQuantity: decimal          // system: recent shop sales, stock left in shop, last spoilage
  estimatedQuantity: decimal          // staff, ≥ 0
}
```

**Changes to sales entities**
- `CustomerOrder.channel: enum ["email", "phone", "platform", "manual"]` — `email` = from EmailImport (draft until screened)
- `CustomerOrder.platformName?`, `platformOrderRef?` — unique pair when set
- `Customer.country?`, `nameEn?`, `addressEn?` (export documents), `currency?` ❓ — an export customer is the overseas buyer, not the platform
- ❓ Export fields pending answers: currency / payment route, packing per box, AWB / flight, phytosanitary

### Production, Inventory & Finished Goods Entities (Target Design)

> **Not yet implemented** — none of the entities below have a matching table, DTO, or mock dataset in this repo. They describe the target model for FLOW 4-8.

### 15. RawMaterialInventory (NEW - Target Design)

```
{
  id: UUID
  rawMaterialId: UUID (FK)
  quantityOnHand: decimal        // physical stock
  quantityAllocated: decimal     // reserved for approved production orders
  quantityAvailable: decimal     // = onHand - allocated (calculated)
  quantityOnOrder: decimal       // sum of qty on pending/confirmed POs
  minimumStock: decimal
  reorderPoint: decimal
  unitCost: decimal
  totalValue: decimal            // = onHand * unitCost
  status: enum ["Available", "LowStock", "Critical"]
  lastReceivedDate: DateTime (nullable)
  expirationDate: DateTime (nullable)
}
```

**Lifecycle of the four quantity fields** (this is the part most likely to be implemented wrong, so it's spelled out):
```
PO created                → quantityOnOrder += orderedQty
Receipt recorded (3b)     → quantityOnHand += actualReceivedQty
                            quantityOnOrder -= orderedQty
Production plan approved  → quantityAllocated += allocatedQty          (FLOW 5)
                            quantityAvailable -= allocatedQty          (available = onHand - allocated, kept in sync)
Production starts (FLOW 6,→ quantityOnHand -= allocatedQty             (RM issued to the floor)
  step 1)                   quantityAllocated -= allocatedQty
Production completes      → quantityOnHand -= (actualRmUsed - allocatedQty)   (only if actual > allocated)
  (FLOW 6, step 3)           quantityOnHand += (allocatedQty - actualRmUsed)   (only if actual < allocated; surplus credited back)

Note: RM stock is deducted exactly once per production order, across these two
steps (issue-at-start + reconcile-at-completion). FLOW 7 (Finished Goods
Registration) only adds to FinishedGoodsInventory — it never touches
RawMaterialInventory.
```

### 16. FinishedGoodsInventory (NEW - Target Design)

```
{
  id: UUID
  finishedGoodId: UUID (FK)
  quantityOnHand: decimal
  quantityReserved: decimal      // held for sales orders (FLOW 8)
  quantityAvailable: decimal     // = onHand - reserved (calculated)
  minimumStock: decimal
  reorderPoint: decimal
  status: enum ["Available", "LowStock", "Critical", "Reserved", "Expired"]
  lastProducedDate: DateTime (nullable)
  averageYield: decimal (%)      // rolling average across batches
  batches: FinishedGoodsBatch[]
}
```

### 17. ProductionLine (NEW - Target Design)

```
{
  id: UUID
  lineCode: string (e.g., "LINE-A", unique)
  lineName: string
  description: string (optional)
  capacityPerHour: decimal (units/hour)
  compatibleProducts: UUID[] (finishedGoodIds this line can produce)
  maintenanceSchedule: string (optional)
  status: enum ["Available", "InUse", "Maintenance"]
}
```

### 18. ProductionOrder (NEW - Target Design)

```
{
  id: UUID
  poNumber: string (e.g., "PROD-2024-001")
  productionPlanLineId: UUID (FK - links back to the approved AI plan line)
  source: enum ["consignment_route", "customer_order", "manual"]   // added 2026-10-26
  consignmentRouteId: UUID (nullable)     // consignment_route: one order per route × delivery date × product
  consignmentEstimateId: UUID (nullable)
  customerOrderId: UUID (nullable)        // customer_order: one order per order × product
  deliveryDate: Date (nullable)           // delivery date the goods are for
  finishedGoodId: UUID (FK)
  plannedQuantity: decimal
  actualQuantity: decimal (nullable, filled on completion)
  productionLineId: UUID (FK)
  batchNumber: string (e.g., "BH-2024-0001")
  rmAllocations: RMAllocation[] (RM reserved & consumed for this order)
  status: enum ["Draft", "Confirmed", "InProduction", "Completed"]
  yieldRate: decimal (%, nullable until completed)
  defectsFound: int
  qcStatus: enum ["Pending", "Passed", "Failed"]
  operatorId: string (nullable)
  startDate: DateTime (nullable)
  endDate: DateTime (nullable)
}
```

### 19. FinishedGoodsBatch (NEW - Target Design)

```
{
  id: UUID
  batchNumber: string (e.g., "BH-2024-0001")
  finishedGoodId: UUID (FK)
  productionOrderId: UUID (FK)
  quantity: decimal
  unit: string
  qualityScore: decimal (%)
  yieldRate: decimal (%)
  location: string (warehouse shelf, optional)
  expirationDate: DateTime
  barcode: string (e.g., "FG-2024-0001", unique)
  status: enum ["Available", "Reserved", "Sold", "Expired"]
}
```

**Traceability chain**: `FinishedGoodsBatch → ProductionOrder → RMAllocation → RawMaterialInventory` movement `→` (further back) the `VehicleRunSheetStop` receipt that brought that RM in, with its recorded variance. This is what lets Sales (FLOW 8) refuse to fulfil an order from a batch with quality/variance issues.

### 20. SystemSetting

```
SystemSetting {                        // one row per configurable value
  key: string (PK, e.g. "wasteWarnPercent")
  group: enum ["sales", "procurement", "inventory", "production"]
  value: decimal
  defaultValue: decimal
  unit: string ("%", "วัน", "ชิ้น")
  min: decimal
  max: decimal
}
```

Change history is not a separate entity — every save writes AuditLog entries (`entityType = "SystemSetting"`, `entityId = key`, `changes = [{ field: "value", from, to }]`).

Values and rules: see [System Settings](#system-settings-configurable-thresholds). A key added later falls back to its `defaultValue` until saved.

### 21. User & Notification entities

> Designed, not yet built — see [Users, Roles & Authentication](#users-roles--authentication), [LINE Integration](#line-integration) and [Notifications (In-app & LINE)](#notifications-in-app--line).

```
User {
  id: UUID
  firstName: string
  lastName: string
  phone: string (unique, normalized "0XXXXXXXXX")
  email: string (nullable)
  role: enum ["admin", "staff", "driver", "production"]
  passwordHash: string
  mustChangePassword: boolean
  isActive: boolean
  failedLoginCount: int
  lockedUntil: DateTime (nullable)
  lastLoginAt: DateTime (nullable)
  lineUserId: string (nullable, unique)
  lineDisplayName: string (nullable)
  linePictureUrl: string (nullable)
  lineLinkedAt: DateTime (nullable)
  lineStatus: enum ["unlinked", "linked", "blocked"]
  createdAt: DateTime
  updatedAt: DateTime
}

UserSession {                         // refresh token; revoked on deactivate / role change / password reset
  id: UUID
  userId: UUID (FK)
  refreshTokenHash: string
  expiresAt: DateTime                 // 30 days driver/production, 12 h admin/staff
  revokedAt: DateTime (nullable)
  createdAt: DateTime
}

LineChannelConfig {                   // single row
  enabled: boolean
  messagingChannelId: string
  messagingChannelSecret: string (encrypted)
  messagingAccessToken: string (encrypted)
  loginChannelId: string
  loginChannelSecret: string (encrypted)
  basicId: string                     // e.g. "@bangkokflower"
  appBaseUrl: string                  // absolute links in LINE messages
  updatedByUserId: UUID (FK)
  updatedAt: DateTime
}

Notification {                        // one per event occurrence — the content
  id: UUID
  eventType: enum ["runsheet.ready", "deliverysheet.ready", "production_order.confirmed", "production_line.maintenance"]
  sourceType: string                  // e.g. "VehicleRunSheet", "DeliverySheet", "ProductionOrder", "ProductionLine"
  sourceId: UUID
  title: string                       // rendered snapshot
  body: string                        // rendered snapshot
  linkPath: string                    // in-app path, e.g. "/logistics/run-sheets/{id}"
  dedupeKey: string (unique)          // see event table
  createdByUserId: UUID (nullable FK) // who triggered it; null = system
  createdAt: DateTime
}

NotificationRecipient {               // a user's in-app inbox entry
  id: UUID
  notificationId: UUID (FK)
  userId: UUID (FK)
  readAt: DateTime (nullable)
  createdAt: DateTime
  // unique (notificationId, userId) · index (userId, readAt, createdAt desc)
}

NotificationDelivery {                // one per recipient per external channel
  id: UUID
  recipientId: UUID (FK NotificationRecipient)
  channel: enum ["line"]
  status: enum ["pending", "sending", "sent", "failed", "skipped"]
  skipReason: enum (nullable) ["line_disabled", "not_linked", "blocked", "user_inactive"]
  lineUserId: string (nullable)       // snapshot of the address actually used
  retryKey: UUID                      // sent as X-Line-Retry-Key on every attempt
  attemptCount: int
  maxAttempts: int (default 3)
  nextAttemptAt: DateTime (nullable)
  sentAt: DateTime (nullable)
  failedAt: DateTime (nullable)
  errorCode: enum (nullable) ["bad_request", "auth_error", "quota_exceeded", "rate_limited", "server_error", "timeout", "network"]
  errorMessage: string (nullable)     // last error, from LINE response body
  resentFromDeliveryId: UUID (nullable FK self)
  resentByUserId: UUID (nullable FK User)
  createdAt: DateTime
  updatedAt: DateTime
  // index (status, nextAttemptAt) for the worker · index (createdAt) for the admin log
}

NotificationDeliveryAttempt {         // every call to the LINE API
  id: UUID
  deliveryId: UUID (FK)
  attemptNo: int                      // 1..maxAttempts · unique (deliveryId, attemptNo)
  startedAt: DateTime
  durationMs: int (nullable)
  httpStatus: int (nullable)          // null = timeout / network error
  lineRequestId: string (nullable)    // x-line-request-id response header
  outcome: enum ["accepted", "retryable_error", "permanent_error"]
  errorCode: enum (nullable)          // same values as NotificationDelivery.errorCode
  errorMessage: string (nullable)
}
```

### 22. AuditLog

> Designed, not yet built — see [Audit Log](#audit-log).

```
AuditLog {                            // append-only
  id: UUID
  occurredAt: DateTime
  actorUserId: UUID (nullable FK User)  // null = system, or login_failed for an unknown phone
  actorName: string                   // snapshot, "system" for jobs
  actorRole: string (nullable)        // snapshot
  action: enum ["create", "update", "delete", "status_change", "activate", "deactivate",
                "login_success", "login_failed", "logout", "account_locked", "password_change",
                "password_reset", "unlock", "line_link", "line_unlink", "resend", "export"]
  entityType: string                  // e.g. "PurchaseOrder", "User", "SystemSetting", "LineChannelConfig"
  entityId: string (nullable)         // UUID, or the setting key
  entityLabel: string (nullable)      // human label snapshot, e.g. "PO-2026-0012", "สมศักดิ์ ใจดี"
  summary: string                     // Thai sentence, e.g. "เปลี่ยนสถานะ ร่าง → ส่งแล้ว"
  changes: JSON (nullable)            // [{ field, label, from, to }] — changed fields only, secrets masked "••••"
  ipAddress: string (nullable)
  userAgent: string (nullable)
  requestId: string (nullable)        // correlates with application logs
  // index (occurredAt desc) · (actorUserId, occurredAt) · (entityType, entityId, occurredAt) · (action, occurredAt)
}
```

---

## Frontend Architecture

### UI Components & Screens

#### Screen 1: Purchase Templates List

**Path**: `/procurement/templates`

**Layout**:
```
┌─────────────────────────────────────────────────────┐
│ Purchase Templates                                  │
│ [Search: ___________] [Filter ▼] [+ New Template] │
├─────────────────────────────────────────────────────┤
│                                                     │
│ Template Name          Date Created    Status       │
│ ─────────────────────────────────────────────────── │
│ Template_Jan2024       01-Jan-2024    Active   [>] │
│ Template_Dec2023       15-Dec-2023    Archived [>] │
│ Template_Nov2023       20-Nov-2023    Draft    [>] │
│                                                     │
│                        [Pagination]                 │
└─────────────────────────────────────────────────────┘
```

**Components**:
- SearchBox (templateName, date range)
- StatusBadge (Draft, Active, Archived)
- ActionMenu (Edit, View, Delete, Archive)
- CreateButton

**Interactions**:
- Click row → Open template detail
- Click [+ New Template] → Go to step 1 (Search Sales History)

---

#### Screen 2: Search Sales History & Select Products

**Path**: `/procurement/templates/create/step-1`

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│ Create Purchase Template - Step 1                    │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Select Time Period:                                 │
│ [Month dropdown] ▼  [Year dropdown] ▼               │
│ [Search] [Reset]                                    │
│                                                      │
│ ────────────────────────────────────────────────    │
│ Finished Goods Sales Data                           │
│ ────────────────────────────────────────────────    │
│                                                      │
│ ☐ Product Name      Qty      Unit   Sales Trend    │
│ ──────────────────────────────────────────────── │
│ ☐ Apple Juice       5,000    Bottle    ↑ +15%    │
│ ☐ Apple Jam         3,000    Bottle    → 0%      │
│ ☐ Apple Snack       2,500    Pack      ↓ -5%     │
│ ☐ Apple Vinegar     1,200    Bottle    ↑ +20%    │
│                                                      │
│ ────────────────────────────────────────────────    │
│ Selected Products Preview:                          │
│ ────────────────────────────────────────────────    │
│                                                      │
│ Product Name    Qty     Unit   Adjustment          │
│ ───────────────────────────────────────────────   │
│ Apple Juice    5,000   Bottle  [+500]            │
│ Apple Jam      3,000   Bottle  [0]               │
│ Apple Snack    2,500   Pack    [-250]            │
│                                                      │
│ Calculated Raw Materials Needed:                    │
│ • Apple: 1,500 Kg                                  │
│ • Sugar: 800 Kg                                    │
│ • Vinegar: 200 Liter                              │
│                                                      │
│ [Back] [Cancel]                    [Next: Step 2]  │
└──────────────────────────────────────────────────────┘
```

**Components**:
- MonthYearPicker
- SalesDataTable (sortable, selectable)
- AdjustmentInput (can increase/decrease from original)
- PreviewSummary (shows calculated RMs)
- ProgressIndicator (Step 1/2)

---

#### Screen 3: Review & Create Template

**Path**: `/procurement/templates/create/step-2`

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│ Create Purchase Template - Step 2                    │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Template Details:                                   │
│ Name: [Template_January_2024_________] (auto-gen)  │
│ Description: [_________________________]            │
│ Valid From: [01-Jan-2024]  To: [31-Jan-2024]      │
│                                                      │
│ ────────────────────────────────────────────────    │
│ Products to be Produced:                            │
│ ────────────────────────────────────────────────    │
│                                                      │
│ Product Name      Qty       Unit                    │
│ ───────────────────────────────────────────────   │
│ Apple Juice       5,500     Bottle                │
│ Apple Jam         3,000     Bottle                │
│ Apple Snack       2,250     Pack                  │
│                                                      │
│ ────────────────────────────────────────────────    │
│ Raw Materials Summary:                              │
│ ────────────────────────────────────────────────    │
│                                                      │
│ RM Name    Total Qty   Unit   Suppliers Available  │
│ ─────────────────────────────────────────────────│
│ Apple      1,500 Kg   Kg     3 suppliers ✓       │
│ Sugar      800 Kg     Kg     2 suppliers ✓       │
│ Vinegar    200 Liter  Liter  1 supplier ✓        │
│                                                      │
│ [Back]                                [Save & Continue]
│                                                      │
│ Progress: ████████████░░░░░░░░░░ 70%              │
└──────────────────────────────────────────────────────┘
```

---

#### Screen 4: Template Detail - Raw Materials View

**Path**: `/procurement/templates/{templateId}/detail`

**Layout**:
```
┌─────────────────────────────────────────────────────┐
│ Template: Template_January_2024                     │
│ Created: 01-Jan-2024 by John Doe                    │
├─────────────────────────────────────────────────────┤
│                                                     │
│ Raw Materials Summary by Supplier                  │
│                                                     │
│ ────────────────────────────────────────────────── │
│ RM: Apple (Required: 1,500 Kg)                    │
│ ────────────────────────────────────────────────── │
│                                                     │
│ ┌─ Supplier A                                     │
│ │                                                 │
│ │ ┌─ Route A: Chiang Mai [Expand▼]              │
│ │ │ Contact: Ms. Dao (053-xxx-xxxx)             │
│ │ │ Address: 123 Moo 5, Hang Dong, CM           │
│ │ │ Available: 1,000 Kg | Price: ฿18/kg ✓       │
│ │ │ [Select & Call]                             │
│ │ │  → Qty: [500] Kg                            │
│ │ │  → Price: [฿18] × [500] = [฿9,000]         │
│ │ │  → Delivery: [Date picker]                  │
│ │ │ [Save This Order Line]                      │
│ │ └─────────────────────────────────────────────
│ │
│ │ ┌─ Route B: Nakhon Pathom [Expand▼]          │
│ │ │ Contact: Mr. Som (034-xxx-xxxx)             │
│ │ │ Address: 456 Moo 8, Sam Phran, NP           │
│ │ │ Available: 800 Kg | Price: ฿20/kg ✓         │
│ │ │ [Select & Call]                             │
│ │ │  → Qty: [_____] Kg                          │
│ │ │  → Price: [฿20] × [_] = [_____]            │
│ │ │  → Delivery: [Date picker]                  │
│ │ │ [Save This Order Line]                      │
│ │ └─────────────────────────────────────────────
│ │
│ │ ┌─ Route C: Prachuap [Expand▼]               │
│ │ │ Contact: Mr. Niran (032-xxx-xxxx)           │
│ │ │ Address: 789 Moo 2, Bang Saphan, PK         │
│ │ │ Available: 0 Kg | Out of Stock ✗            │
│ │ └─────────────────────────────────────────────
│ └─────────────────────────────────────────────────
│                                                     │
│ ├─ Supplier B [View Routes] [Details▼]            │
│ │ [Select & Call] → Record Qty + Price           │
│ │                                                 │
│ ├─ Supplier C [View Routes] [Details▼]            │
│ │ [Select & Call] → Record Qty + Price           │
│                                                     │
│ ─ Total Ordered for Apple: [1,300/1,500] Kg      │
│ ✓ Sufficient (or ⚠️ Not enough, but allow)        │
│                                                     │
│ ────────────────────────────────────────────────── │
│ RM: Sugar (Required: 800 Kg) [Similar structure]  │
│ RM: Vinegar (Required: 200 L) [Similar structure] │
│                                                     │
├─────────────────────────────────────────────────────┤
│ Summary Check:                                      │
│ • Apple: 1,300/1,500 ✓                            │
│ • Sugar: 800/800 ✓                                │
│ • Vinegar: 200/200 ✓                              │
│                                                     │
│ Status: Ready to create POs                        │
│                                                     │
│ [Back] [Cancel]  [Create Purchase Orders]         │
└─────────────────────────────────────────────────────┘
```

---

#### Screen 5: Purchase Orders Summary

**Path**: `/procurement/purchase-orders/created`

**Layout**:
```
┌─────────────────────────────────────────────────────┐
│ Purchase Orders Created from Template               │
├─────────────────────────────────────────────────────┤
│                                                     │
│ Successfully created 4 Purchase Orders:            │
│                                                     │
│ ┌─ PO-2024-001 - Supplier A - Route A (Chiang Mai) │
│ │ Amount: ฿9,000 | Status: Draft                  │
│ │ Contact: Ms. Dao (053-xxx-xxxx)                 │
│ │ Pickup: 123 Moo 5, Hang Dong, Chiang Mai       │
│ │ Delivery: 10-Jan-2024                           │
│ │ Items: Apple 500 Kg                             │
│ │ [View Detail] [Send to Supplier] [Edit]         │
│ └──────────────────────────────────────────────────
│                                                     │
│ ┌─ PO-2024-002 - Supplier A - Route B (Nakhon P)  │
│ │ Amount: ฿10,500 | Status: Draft                 │
│ │ Contact: Mr. Som (034-xxx-xxxx)                 │
│ │ Pickup: 456 Moo 8, Sam Phran, Nakhon Pathom    │
│ │ Delivery: 12-Jan-2024                           │
│ │ Items: Sugar 300 Kg, Banana 200 Kg              │
│ │ [View Detail] [Send to Supplier] [Edit]         │
│ └──────────────────────────────────────────────────
│                                                     │
│ ┌─ PO-2024-003 - Supplier B - Route A (Bangkok)   │
│ │ Amount: ฿21,000 | Status: Draft                 │
│ │ Contact: Mr. Somchai (02-xxx-xxxx)              │
│ │ Pickup: 789 Soi X, Bang Rak, Bangkok            │
│ │ Delivery: 11-Jan-2024                           │
│ │ Items: Apple 800 Kg, Vinegar 100 L              │
│ │ [View Detail] [Send to Supplier] [Edit]         │
│ └──────────────────────────────────────────────────
│                                                     │
│ ┌─ PO-2024-004 - Supplier C - Route C (Prachuap)  │
│ │ Amount: ฿4,800 | Status: Draft                  │
│ │ Contact: Mr. Niran (032-xxx-xxxx)               │
│ │ Pickup: 999 Moo 2, Bang Saphan, Prachuap        │
│ │ Delivery: 08-Jan-2024                           │
│ │ Items: Orange 300 Kg                            │
│ │ [View Detail] [Send to Supplier] [Edit]         │
│ └──────────────────────────────────────────────────
│                                                     │
│ Total Amount: ฿45,300                             │
│                                                     │
│ [Back to Template] [View all POs]                 │
│                   [Proceed to Supplier Confirmation]
└─────────────────────────────────────────────────────┘
```

---

#### Screen 6: Vehicle Master List (NEW)

**Path**: `/logistics/vehicles`

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│ Vehicles Management                                  │
│ [Search: ___________] [Filter ▼] [+ New Vehicle]   │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Code    License Plate    Type     Status             │
│ ─────────────────────────────────────────────────── │
│ VH-001  กข-1234 Bangkok  Pickup   Active        [>] │
│ VH-002  กข-5678 Prachuap Truck    Active        [>] │
│ VH-003  กข-9999 Bangkok  Van      Inactive      [>] │
│                                                      │
│                        [Pagination]                  │
└──────────────────────────────────────────────────────┘
```

**Components**:
- SearchBox (vehicleCode, licensePlate)
- StatusBadge (Active, Inactive)
- ActionMenu (View, Edit, Delete)
- CreateButton

---

#### Screen 7: Vehicle Routes Management (NEW)

**Path**: `/logistics/routes`

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│ Routes (not tied to a vehicle)                       │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Route Name              Days         Status       │
│ ─────────────────────────────────────────────────── │
│ Route A (Mon-Fri)   Mon,Tue,Wed,Thu,Fri Active [>] │
│ Route B (Weekend)   Sat,Sun             Active [>] │
│                                                      │
│ [+ Add New Route]                                   │
└──────────────────────────────────────────────────────┘
```

**On Route Click** → Opens Route Detail with ordered stops (can drag-to-reorder, add/remove stops).

---

#### Screen 8: Vehicle Run Sheet Generation (NEW)

**Path**: `/logistics/run-sheets/create`

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│ Generate Vehicle Run Sheet                           │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Select Route, Vehicle, Driver & Date:               │
│ Route:   [Route A (Mon-Fri)] ▼                     │
│ Vehicle: [VH-001 - กข-1234] ▼                      │
│ Driver:  [สมศักดิ์ ใจดี - 081-xxx-xxxx] ▼           │
│ Date:    [15-Jan-2024] 📅                          │
│                                                      │
│ [Search POs for this route]                         │
│                                                      │
│ ────────────────────────────────────────────────    │
│ Preview: Run Sheet for VH-001 on 15-Jan-2024       │
│ ────────────────────────────────────────────────    │
│                                                      │
│ ┌─ Stop 1 (Sequence 1): Supplier A - Route A       │
│ │  Pickup: 123 Moo 5, Hang Dong, Chiang Mai       │
│ │  Contact: Ms. Dao (053-xxx-xxxx)                │
│ │                                                  │
│ │  PO-2024-001 (฿9,000)                           │
│ │  ├─ Apple: 500 Kg @ ฿18/kg                      │
│ │  └─ [Remove from run]                           │
│ │                                                  │
│ │  Total this stop: ฿9,000 | 1 PO                 │
│ └──────────────────────────────────────────────
│                                                      │
│ ┌─ Stop 2 (Sequence 2): Supplier B - Route C       │
│ │  Pickup: 789 Soi X, Bang Rak, Bangkok           │
│ │  Contact: Mr. Somchai (02-xxx-xxxx)             │
│ │                                                  │
│ │  PO-2024-003 (฿21,000)                          │
│ │  ├─ Apple: 800 Kg @ ฿20/kg                      │
│ │  ├─ Vinegar: 100 L @ ฿50/L                      │
│ │  └─ [Remove from run]                           │
│ │                                                  │
│ │  Total this stop: ฿21,000 | 1 PO                │
│ └──────────────────────────────────────────────
│                                                      │
│ ┌─ Stop 3 (Sequence 3): Supplier A - Route B       │
│ │  Pickup: 456 Moo 8, Sam Phran, Nakhon Pathom    │
│ │  Contact: Mr. Som (034-xxx-xxxx)                │
│ │                                                  │
│ │  PO-2024-002 (฿10,500)                          │
│ │  ├─ Sugar: 300 Kg @ ฿25/kg                      │
│ │  ├─ Banana: 200 Kg @ ฿15/kg                     │
│ │  └─ [Remove from run]                           │
│ │                                                  │
│ │  Total this stop: ฿10,500 | 1 PO                │
│ └──────────────────────────────────────────────
│                                                      │
│ ────────────────────────────────────────────────    │
│ Total for this run: ฿40,500 | 3 POs | 3 Stops    │
│ ────────────────────────────────────────────────    │
│                                                      │
│ [Back] [Cancel]                    [Print Run Sheet]
└──────────────────────────────────────────────────────┘
```

---

#### Screen 9: Vehicle Run Sheet - Printable View (NEW)

**Path**: `/logistics/run-sheets/{runSheetId}/print`

**Layout** (Designed for A4 printing):
```
╔════════════════════════════════════════════════════════╗
║          VEHICLE RUN SHEET (ใบวิ่งรถ)                 ║
║════════════════════════════════════════════════════════║
║                                                        ║
║ Run Sheet #: RS-2024-001-2024-01-15                   ║
║ Date: 15-January-2024                                 ║
║ Vehicle: VH-001 | License: กข-1234 Bangkok            ║
║ Driver: Mr. Somchai | Phone: 08x-xxx-xxxx             ║
║ Route: Route A (Mon-Fri) | Capacity: 2,000 Kg        ║
║                                                        ║
║────────────────────────────────────────────────────────║
║ STOP 1 - Supplier A, Route A (Chiang Mai)             ║
║────────────────────────────────────────────────────────║
║ Pickup Address: 123 Moo 5, Hang Dong, Chiang Mai      ║
║ Contact: Ms. Dao | Phone: 053-xxx-xxxx               ║
║                                                        ║
║ Purchase Order: PO-2024-001 (฿9,000)                  ║
║ ├─ Apple: 500 Kg @ ฿18/kg = ฿9,000                   ║
║ └─ Expected Delivery: 10-Jan-2024                     ║
║                                                        ║
║ Subtotal Stop 1: ฿9,000                               ║
║ Items picked: ____ Kg | Actual qty: ____ Kg           ║
║ Received signature: ________________________ Time: ___ ║
║                                                        ║
║────────────────────────────────────────────────────────║
║ STOP 2 - Supplier B, Route C (Bangkok)                ║
║────────────────────────────────────────────────────────║
║ Pickup Address: 789 Soi X, Bang Rak, Bangkok          ║
║ Contact: Mr. Somchai | Phone: 02-xxx-xxxx             ║
║                                                        ║
║ Purchase Order: PO-2024-003 (฿21,000)                 ║
║ ├─ Apple: 800 Kg @ ฿20/kg = ฿16,000                  ║
║ ├─ Vinegar: 100 L @ ฿50/L = ฿5,000                   ║
║ └─ Expected Delivery: 11-Jan-2024                     ║
║                                                        ║
║ Subtotal Stop 2: ฿21,000                              ║
║ Items picked: ____ Kg/L | Actual qty: ____ Kg/L       ║
║ Received signature: ________________________ Time: ___ ║
║                                                        ║
║────────────────────────────────────────────────────────║
║ STOP 3 - Supplier A, Route B (Nakhon Pathom)          ║
║────────────────────────────────────────────────────────║
║ Pickup Address: 456 Moo 8, Sam Phran, Nakhon Pathom   ║
║ Contact: Mr. Som | Phone: 034-xxx-xxxx                ║
║                                                        ║
║ Purchase Order: PO-2024-002 (฿10,500)                 ║
║ ├─ Sugar: 300 Kg @ ฿25/kg = ฿7,500                   ║
║ ├─ Banana: 200 Kg @ ฿15/kg = ฿3,000                  ║
║ └─ Expected Delivery: 12-Jan-2024                     ║
║                                                        ║
║ Subtotal Stop 3: ฿10,500                              ║
║ Items picked: ____ Kg | Actual qty: ____ Kg           ║
║ Received signature: ________________________ Time: ___ ║
║                                                        ║
║════════════════════════════════════════════════════════║
║ SUMMARY                                                ║
║════════════════════════════════════════════════════════║
║ Total POs: 3                                           ║
║ Total Stops: 3                                         ║
║ Total Amount: ฿40,500                                  ║
║ Total Weight: ~1,600 Kg (within 2,000 Kg capacity)   ║
║                                                        ║
║ Driver Signature: _________________ Date: ___________  ║
║ Manager Signature: ________________ Date: ___________  ║
║════════════════════════════════════════════════════════║
╚════════════════════════════════════════════════════════╝
```

---

#### Screen 10: Record Delivery Receipt (NEW)

**Path**: `/logistics/run-sheets/{runSheetId}/record-receipt`

**Entry gate** — reaching this screen while the run sheet is still `Printed` (driver not confirmed back yet) shows a short interim message instead of the form: *"This run sheet is still out for pickup. Confirm the driver has returned to start recording the receipt."* with two buttons, **"Driver Returned — Start Receipt"** (flips status to `InProgress`, then shows the form below) and **"Back to Run Sheet"**. A run sheet already `Completed` shows a similar short message instead of a re-editable form. Only `InProgress` reaches the form itself.

**Layout** (once `InProgress`):
```
┌──────────────────────────────────────────────────────┐
│ Record Delivery Receipt                              │
│ Run Sheet: RS-2024-001-2024-01-15                   │
│ Vehicle: VH-001 (กข-1234) | Driver: Mr. Somchai    │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Date Completed: [15-Jan-2024] | Time: [14:30]      │
│                                                      │
│ ────────────────────────────────────────────────    │
│ STOP 1: Supplier A - Route A (Chiang Mai)           │
│ ────────────────────────────────────────────────    │
│                                                      │
│ Item                 Ordered  Actual   Variance      │
│ ───────────────────────────────────────────────   │
│ Apple (Kg)           [500]    [500]    0 Kg ✓      │
│ Grape (Kg)           [100]    [95]    -5 Kg ⚠️      │
│                                                      │
│ Subtotal Ordered: 600 Kg | Actual: 595 Kg           │
│ Notes: [Some grapes were damaged in packaging]     │
│                                                      │
│ ────────────────────────────────────────────────    │
│ STOP 2: Supplier B - Route C (Bangkok)              │
│ ────────────────────────────────────────────────    │
│                                                      │
│ Item                 Ordered  Actual   Variance      │
│ ───────────────────────────────────────────────   │
│ Apple (Kg)           [800]    [800]    0 Kg ✓      │
│ Vinegar (L)          [100]    [110]   +10 L ✓      │
│                                                      │
│ Subtotal Ordered: 900 Kg/L | Actual: 910 Kg/L      │
│ Notes: [Supplier offered extra vinegar at same price]
│                                                      │
│ ────────────────────────────────────────────────    │
│ STOP 3: Supplier A - Route B (Nakhon Pathom)        │
│ ────────────────────────────────────────────────    │
│                                                      │
│ Item                 Ordered  Actual   Variance      │
│ ───────────────────────────────────────────────   │
│ Sugar (Kg)           [300]    [300]    0 Kg ✓      │
│ Banana (Kg)          [200]    [0]     -200 Kg ❌    │
│                                                      │
│ Subtotal Ordered: 500 Kg | Actual: 300 Kg           │
│ Notes: [Bananas were not ready, supplier will deliver tomorrow]
│                                                      │
│ ────────────────────────────────────────────────    │
│ SUMMARY                                              │
│ ────────────────────────────────────────────────    │
│ Total Ordered: 2,000 Kg                             │
│ Total Received: 1,805 Kg                            │
│ Variance: -195 Kg (-9.75%)                          │
│                                                      │
│ ✓ Items fully received: 6 items                    │
│ ⚠️ Items partially received: 2 items                │
│ ❌ Items not received: 1 item                       │
│                                                      │
│ [Back]  (each stop has its own [Save stop])  [Confirm & Close Run Sheet]
└──────────────────────────────────────────────────────┘
```

**Components**:
- OrderedVsActualComparison (per item)
- VarianceIndicator (✓ green, ⚠️ amber, ❌ red)
- NotesInput (per stop, for tracking reasons)
- SummaryCard (total variance, completion status)

**Interactions**:
- Edit actual quantity → auto-recalc variance
- Add notes for each stop
- System flags >5% variance per stop in amber
- **Save stop** (one button per stop) → writes that stop's lines onto its POs and sets `checkedAt`; every line of the stop must be filled in; stays `InProgress`, does not close the run sheet. Editing a checked stop clears its "Checked" state until saved again. There is no whole-sheet draft button.
- **Confirm & Close Run Sheet** → enabled only when every stop is checked (the card shows how many are left); validates every line has a material, quantity and price, asks for confirmation, then closes the run sheet (`Completed`) and sets every PO on it to `Received`, writing the received material / quantity / price onto the PO lines. Received values start from the ordered ones; staff can change the material (substitute), set 0, or add a line that is not on the PO.

---

### Navigation & Routing

#### Route Structure

```
/procurement
├── /procurement/templates
│   ├── /procurement/templates/create/step-1
│   ├── /procurement/templates/create/step-2
│   ├── /procurement/templates/{id}/detail
│   └── /procurement/templates/{id}/edit
├── /procurement/purchase-orders
│   ├── /procurement/purchase-orders/created
│   ├── /procurement/purchase-orders/{id}
│   └── /procurement/purchase-orders/{id}/send
└── /procurement/suppliers
    ├── /procurement/suppliers/{id}
    └── /procurement/suppliers/{id}/raw-materials

/logistics
├── /logistics/vehicles
│   ├── /logistics/vehicles/create
│   ├── /logistics/vehicles/{id}/edit
│   ├── /logistics/vehicles/{id}/routes
│   │   ├── /logistics/vehicles/{id}/routes/create
│   │   └── /logistics/vehicles/{id}/routes/{routeId}/edit
│   └── /logistics/vehicles/{id}/run-sheets
├── /logistics/run-sheets
│   ├── /logistics/run-sheets/create
│   ├── /logistics/run-sheets/{id}
│   ├── /logistics/run-sheets/{id}/edit
│   ├── /logistics/run-sheets/{id}/print
│   └── /logistics/run-sheets/{id}/record-receipt
└── /logistics/routes
    └── /logistics/routes/{id}/runs

/logistics/delivery-sheets      (delivery trips — list · /new · /{id})
/sales/consignment-routes      (consignment routes — ordered shops)
/sales/estimates               (consignment estimates — list by delivery date · /{id})
/production/raw-materials      (raw material stock, tab after finished goods)
/my-jobs                       (driver — jobs today)

/admin                          (admin only — one menu, 4 tabs)
├── /admin/users               (user management)
├── /admin/settings            (System Settings, LINE OA — code currently at /settings)
├── /admin/line-deliveries     (LINE delivery log)
└── /admin/audit-log           (audit log)
/login                         (public — phone + password)
/profile                       (every user — change password, connect LINE)
```

---

## Backend Architecture

### API Endpoints

#### Template Management

```
GET    /api/purchase-templates
       Query: ?status=Active&page=1&limit=10
       Response: PaginatedList<PurchaseTemplate>

GET    /api/purchase-templates/{id}
       Response: PurchaseTemplate with TemplateLines

POST   /api/purchase-templates
       Body: {
         templateName: string,
         description: string,
         templateLineItems: [{
           finishedGoodId: UUID,
           plannedQuantity: decimal
         }]
       }
       Response: PurchaseTemplate

PUT    /api/purchase-templates/{id}
       Body: {...}
       Response: PurchaseTemplate

DELETE /api/purchase-templates/{id}
       Response: { success: boolean }
```

#### Sales History

```
GET    /api/sales-history
       Query: ?month=1&year=2024&categoryId=null
       Response: List<SalesHistoryDto>

GET    /api/sales-history/summary
       Query: ?month=1&year=2024
       Response: {
         totalSales: decimal,
         topProducts: ProductSalesDto[],
         trend: ChartData
       }
```

#### Raw Materials

```
GET    /api/raw-materials
       Response: List<RawMaterial>

GET    /api/raw-materials/{id}
       Response: RawMaterial with Suppliers

GET    /api/raw-materials/{id}/suppliers
       Response: List<SupplierRawMaterial>

GET    /api/raw-materials/{id}/bill-of-material
       Response: List<BillOfMaterial>
```

#### Suppliers

```
GET    /api/suppliers
       Query: ?search=&page=1&limit=10
       Response: PaginatedList<Supplier>

GET    /api/suppliers/{id}
       Response: Supplier with Routes

GET    /api/suppliers/{id}/raw-materials
       Response: List<SupplierRawMaterial>

GET    /api/suppliers/{id}/routes
       Response: List<SupplierRoute>
       
       Example Response:
       [
         {
           id: "route-1",
           routeName: "Route A - Chiang Mai",
           location: "Chiang Mai",
           address: "123 Moo 5, Hang Dong",
           contactPerson: "Ms. Dao",
           phone: "053-xxx-xxxx",
           isActive: true
         },
         {
           id: "route-2",
           routeName: "Route B - Nakhon Pathom",
           location: "Nakhon Pathom",
           address: "456 Moo 8, Sam Phran",
           contactPerson: "Mr. Som",
           phone: "034-xxx-xxxx",
           isActive: true
         }
       ]
```

#### Supplier Routes

```
GET    /api/supplier-routes/{routeId}
       Response: SupplierRoute with RawMaterials detail

GET    /api/supplier-routes/{routeId}/raw-materials
       Response: List<SupplierRouteRawMaterial>
       
       Example:
       [
         {
           rawMaterialId: "apple-id",
           rawMaterialName: "Apple",
           pricePerUnit: 18,
           availableStock: 1000,
           unit: "Kg"
         },
         {
           rawMaterialId: "grape-id",
           rawMaterialName: "Grape",
           pricePerUnit: 25,
           availableStock: 500,
           unit: "Kg"
         }
       ]

POST   /api/supplier-routes
       Body: {
         supplierId: UUID,
         routeName: string,
         location: string,
         address: string,
         contactPerson: string,
         phone: string,
         email: string
       }
       Response: SupplierRoute

PUT    /api/supplier-routes/{routeId}
       Body: { routeName, location, address, ... }
       Response: SupplierRoute
```

#### Template Raw Materials (for ordering)

```
GET    /api/templates/{templateId}/raw-materials
       Response: List<TemplateRawMaterial> with Suppliers and Routes

POST   /api/templates/{templateId}/raw-materials/{rmId}/order-lines
       Body: {
         supplierId: UUID,
         supplierRouteId: UUID, ← MUST specify which route
         orderedQuantity: decimal,
         pricePerUnit: decimal,
         expectedDeliveryDate: DateTime
       }
       Response: TemplateRawMaterialSupplier

PUT    /api/templates/{templateId}/raw-materials/{rmId}/order-lines/{id}
       Body: {
         supplierId: UUID,
         supplierRouteId: UUID,
         orderedQuantity: decimal,
         pricePerUnit: decimal,
         expectedDeliveryDate: DateTime
       }
       Response: TemplateRawMaterialSupplier

DELETE /api/templates/{templateId}/raw-materials/{rmId}/order-lines/{id}
       Response: { success: boolean }
```

#### Purchase Orders

```
POST   /api/purchase-orders/generate-from-template
       Body: {
         templateId: UUID,
         approvedByUserId: UUID
       }
       Response: {
         success: boolean,
         createdPOCount: integer,
         purchaseOrders: [PurchaseOrder],
         totalAmount: decimal,
         message: string
       }
       Note: System automatically groups order lines by Supplier
             Creates 1 PO per supplier; each PO line keeps its own pickup point (supplierRouteId)
             Each PO has specific pickup location & contact

GET    /api/purchase-orders
       Query: ?status=Draft&supplierId=null&page=1&limit=10
       Response: PaginatedList<PurchaseOrder>

GET    /api/purchase-orders/{id}
       Response: PurchaseOrder with Lines

PUT    /api/purchase-orders/{id}
       Body: {...}
       Response: PurchaseOrder

POST   /api/purchase-orders/{id}/send-to-supplier
       Body: { email: string, message: string }
       Response: { success: boolean, sentAt: DateTime }
```

#### Vehicle Management (NEW)

```
GET    /api/vehicles
       Query: ?status=Active&page=1&limit=10
       Response: PaginatedList<Vehicle>

GET    /api/vehicles/{id}
       Response: Vehicle with VehicleRoutes and RunSheets

POST   /api/vehicles
       Body: {
         vehicleCode: string,
         licensePlate: string,
         vehicleType: string,
         capacity: decimal
       }
       Response: Vehicle

PUT    /api/vehicles/{id}
       Body: { vehicleCode, licensePlate, vehicleType, capacity, isActive }
       Response: Vehicle

DELETE /api/vehicles/{id}
       Response: { success: boolean }
```

#### Vehicle Routes (NEW)

```
GET    /api/vehicle-routes
       Response: List<VehicleRoute> with ordered stops

POST   /api/vehicle-routes
       Body: {
         routeName: string,
         routeDescription: string,
         daysOfWeek: string (e.g., "1,2,3,4,5")
       }
       Response: VehicleRoute

PUT    /api/vehicle-routes/{routeId}
       Body: {
         routeName: string,
         daysOfWeek: string,
         isActive: boolean
       }
       Response: VehicleRoute

GET    /api/vehicle-routes/{routeId}/stops
       Response: List<VehicleRouteStop> ordered by sequence

POST   /api/vehicle-routes/{routeId}/stops
       Body: {
         sequence: int,
         supplierRouteId: UUID
       }
       Response: VehicleRouteStop

PUT    /api/vehicle-routes/{routeId}/stops/{stopId}
       Body: {
         sequence: int,
         supplierRouteId: UUID
       }
       Response: VehicleRouteStop

DELETE /api/vehicle-routes/{routeId}/stops/{stopId}
       Response: { success: boolean }

PUT    /api/vehicle-routes/{routeId}/stops/reorder
       Body: {
         stops: [
           { id: string, sequence: int },
           { id: string, sequence: int }
         ]
       }
       Response: List<VehicleRouteStop>
```

#### Vehicle Run Sheets (NEW)

```
POST   /api/vehicle-run-sheets/generate
       Body: {
         vehicleId: UUID,
         vehicleRouteId: UUID,
         driverUserId: UUID,
         runDate: DateTime
       }
       Response: {
         success: boolean,
         runSheet: VehicleRunSheet with stops and matched POs,
         totalAmount: decimal,
         message: string
       }
       Note: Automatically finds all Ordered POs (no run sheet yet, due on/before the run date) whose
             supplierRouteId matches a stop in the selected route
             Groups POs by stop in sequence order

GET    /api/vehicle-run-sheets
       Query: ?vehicleId=&status=Draft&page=1&limit=10
       Response: PaginatedList<VehicleRunSheet>

GET    /api/vehicle-run-sheets/{id}
       Response: VehicleRunSheet with stops and PO details

PUT    /api/vehicle-run-sheets/{id}
       Body: { status, notes, ... }
       Response: VehicleRunSheet

POST   /api/vehicle-run-sheets/{id}/print
       Response: { success: boolean, pdfUrl: string }
       Note: Only allowed when status = "Draft". Sets status "Draft" → "Printed".

POST   /api/vehicle-run-sheets/{id}/start-receipt
       Note: Explicit "Driver Returned — Start Receipt" action (FLOW 3b step 2).
             Only allowed when status = "Printed". Sets status "Printed" → "InProgress"
             and stamps returnedDate. Never triggered automatically just by opening
             the record-receipt page.
       Response: VehicleRunSheet

POST   /api/vehicle-run-sheets/{id}/stops/{stopId}/save-receipt
       Body: { receivedNotes, lineItems: [{ lineItemId, receivedRawMaterialId, actualReceivedQuantity, receivedPricePerUnit }] }
       Note: Per-stop "Save" action (FLOW 3b step 3; replaces the old whole-sheet draft). Only allowed when
             status = "InProgress". Every line of the stop must be filled in; sets stop.checkedAt. Does NOT
             change the run sheet status. The final confirm requires every remaining stop to be checked.
       Response: VehicleRunSheet

POST   /api/vehicle-run-sheets/{id}/record-receipt
       Body: {
         completedDate: DateTime,
         stops: [
           {
             stopId: UUID,
             receivedNotes: string,
             lineItems: [
               {
                 lineItemId: UUID,
                 actualReceivedQuantity: decimal,
                 variance: decimal (calculated: actualReceivedQuantity - orderedQuantity)
               }
             ]
           }
         ]
       }
       Response: {
         success: boolean,
         runSheet: VehicleRunSheet (updated with receipts),
         totalOrderedQuantity: decimal,
         totalReceivedQuantity: decimal,
         totalVariance: decimal,
         variancePercentage: decimal,
         updatedPOs: PurchaseOrder[] (with updated status),
         message: string
       }
       Note: System updates each PO's status based on actual received qty:
             - If actual == ordered: "Received"
             - If 0 < actual < ordered: "PartialReceived"
             - If actual == 0: "Cancelled" (or marked for follow-up)

DELETE /api/vehicle-run-sheets/{id}
       Response: { success: boolean }
```

#### Delivery Sheets (NEW)

```
GET    /api/delivery-sheets         Query: ?date=&vehicleId=&driverUserId=&status=&page=1&limit=10
GET    /api/delivery-sheets/candidates?date=&sheetType=
       Response: direct → { customerOrders: confirmed, undelivered, not on an open sheet }
                 consignment_route → { routes: active routes running that day + estimate (if any) }
POST   /api/delivery-sheets         Body: { sheetType, deliveryDate, vehicleId, driverUserId,
                                            consignmentRouteId?, loadLines?,
                                            stops: [{ customerOrderId? | customerId }] }
                                    Route sheets: stops default to the route, load lines to the estimate;
                                    creates a ConsignmentVisit per stop
POST   /api/delivery-sheets/{id}/return    Route sheets: Body: { lines: [{ loadLineId, returnedQuantity, batchNumbers }] }
                                    Returns go back to FG stock; sheet completes once stops are resolved
GET    /api/delivery-sheets/{id}
PUT    /api/delivery-sheets/{id}    Draft: vehicle, driver, stops (order = array order) · Printed: driverUserId only
POST   /api/delivery-sheets/{id}/print     Draft → Printed, emits deliverysheet.ready
POST   /api/delivery-sheets/{id}/cancel    Body: { reason } — only when no stop is done
POST   /api/delivery-sheets/{id}/stops/{stopId}/fail   Body: { reason }
GET    /api/logistics/day-load      Query: ?date=&vehicleId=&driverUserId=
       Response: other run sheets / delivery sheets of that vehicle or driver that day (info only)
GET    /api/me/jobs                 Query: ?date= (default today) — driver only
       Response: own Printed/Completed run sheets + delivery sheets, ordered by printedAt, no prices
```

#### Consignment Routes & Estimates (NEW)

```
GET    /api/consignment-routes      Query: ?isActive=&runsOn=
POST   /api/consignment-routes      Body: { code, name, daysOfWeek, stops: [{ customerId }] }   (order = array order)
PUT    /api/consignment-routes/{id} Deactivate instead of delete once used
GET    /api/consignment-estimates   Query: ?date=&routeId=&status=
GET    /api/consignment-estimates/suggest?date=&routeId=
       Response: [{ customerId, finishedGoodId, suggestedQuantity, basis: { recentSales, leftInShop, lastSpoiled } },
                  otherRoutesSameDay: [{ customerId, routeCode }]]
POST   /api/consignment-estimates   Body: { deliveryDate, consignmentRouteId, lines }
PUT    /api/consignment-estimates/{id}   Until the route's delivery sheet is printed
POST   /api/consignment-estimates/{id}/confirm
POST   /api/consignment-estimates/{id}/cancel
GET    /api/production/demand       Query: ?deliveryDate=
       Response: { routes: [{ estimate, products: [{ finishedGoodId, estimatedTotal, producedOrPlanned }] }],
                   orders: [{ customerOrder, channel, lines, productionOrders }] }
POST   /api/production-orders/from-estimate/{estimateId}
       Body: { lines: [{ finishedGoodId, plannedQuantity, productionLineId }] }   one order per product
```
`CustomerOrder` create/edit takes `channel`, `platformName?`, `platformOrderRef?`.

#### System Settings

```
GET    /api/settings
       Response: SystemSetting[]

PUT    /api/settings
       Body: { values: { [key]: number } }
       Note: Admin only. Validates ranges and cross rules (wasteDangerPercent > wasteWarnPercent),
             writes one AuditLog entry per value that changed.
       Response: SystemSetting[]

// Change history: GET /api/audit-logs?entityType=SystemSetting
```

#### Audit Log (admin only)

```
GET    /api/audit-logs              Query: ?from=&to=&actorUserId=&action=&entityType=&entityId=&q=&page=1&limit=50
       Response: { items: AuditLog[] (without changes), total }
GET    /api/audit-logs/{id}         Response: AuditLog (with changes)
GET    /api/audit-logs/export       Same filters → CSV; itself logged as action "export"
```


#### Auth, Users & LINE (Designed, not yet built)

```
// Auth
POST   /api/auth/login              Body: { phone, password }
       Response: { accessToken, refreshToken, user, mustChangePassword }
       Errors: 401 "เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง" · 423 locked (lockedUntil) · 403 inactive
POST   /api/auth/refresh            Body: { refreshToken }
POST   /api/auth/logout             Revokes the current session
POST   /api/auth/change-password    Body: { currentPassword, newPassword } — clears mustChangePassword

// Me
GET    /api/me                      Response: User (no passwordHash) + permissions[]
GET    /api/me/line/link-url        Response: { url } — LINE Login authorize URL with state + bot_prompt=aggressive
GET    /api/line/login/callback     LINE Login redirect; exchanges code, saves lineUserId/displayName/picture, redirects to /profile
DELETE /api/me/line                 Unlink own LINE

// Users (admin only)
GET    /api/users                   Query: ?q=&role=&status=active|inactive|locked&page=1&limit=10
POST   /api/users                   Body: { firstName, lastName, phone, email?, role }
       Response: { user, temporaryPassword }   // shown once
PUT    /api/users/{id}              Body: { firstName, lastName, phone, email?, role }
POST   /api/users/{id}/reset-password   Response: { temporaryPassword } — revokes sessions
POST   /api/users/{id}/unlock
POST   /api/users/{id}/deactivate   Revokes sessions · POST /api/users/{id}/activate
DELETE /api/users/{id}/line         Unlink user's LINE

// LINE OA (admin only)
GET    /api/settings/line           Secrets returned masked only
PUT    /api/settings/line           Empty secret field = keep current value
POST   /api/settings/line/test      Push a test message to the calling admin
POST   /api/line/webhook            Verify X-Line-Signature; follow → linked, unfollow → blocked

// Notifications (in-app, every user — own inbox only)
GET    /api/notifications           Query: ?unread=true&page=1&limit=20   (topbar bell; scroll loads the next page)
       Response: { items: [{ recipientId, readAt, notification: { eventType, title, body, linkPath, createdAt } }], total, unreadCount }
GET    /api/notifications/unread-count
POST   /api/notifications/{recipientId}/read
POST   /api/notifications/read-all

// LINE deliveries (admin only)
GET    /api/line-deliveries         Query: ?status=&eventType=&userId=&from=&to=&page=1&limit=20
GET    /api/line-deliveries/summary Query: ?from=&to=  Response: { sent, failed, skipped, pending }
GET    /api/line-deliveries/{id}    Response: NotificationDelivery + notification + recipient user + attempts[]
POST   /api/line-deliveries/{id}/resend   Only when status = failed; creates a new delivery (new retryKey)
```

---

### Production Planning & Manufacturing Endpoints (Target Design)

> **Not yet implemented** — no controller, route, or mock handler for any endpoint below exists in this repo.

#### Inventory

```
GET    /api/inventory/raw-materials
       Query: ?status=Available&page=1&limit=10
       Response: PaginatedList<RawMaterialInventory>

GET    /api/inventory/raw-materials/{id}
       Response: { onHand, allocated, available, onOrder, details: [...] }

POST   /api/inventory/raw-materials/{id}/allocate
       Body: { quantity: decimal, productionOrderId: UUID }
       Response: AllocationResult

GET    /api/inventory/finished-goods
       Query: ?status=Available&page=1&limit=10
       Response: PaginatedList<FinishedGoodsInventory>

GET    /api/inventory/finished-goods/{id}/batches
       Response: FinishedGoodsBatch[]

GET    /api/inventory/finished-goods/{id}/availability
       Response: { onHand, reserved, available, expiringBatches: Batch[] }
```

#### Production Planning (FLOW 4-5)

```
POST   /api/production-planning/run
       Body: { triggeredBy: "manual"|"scheduled"|"event", runSheetId: UUID (optional, for event trigger) }
       Note: Only meaningful once the underlying RM receipts are Completed (FLOW 3b).
       Response: {
         productsToMake: [{ finishedGoodId, plannedQuantity, productionLineId, rmAllocations: [...] }],
         productsDeferred: [{ finishedGoodId, reason, bottleneckRawMaterialId }],
         warnings: string[]
       }

POST   /api/production-plans/{id}/approve
       Body: { approvedLineIds: UUID[] }
       Note: Creates ProductionOrder per approved line; allocates RM
             (quantityAllocated += qty, quantityAvailable -= qty).
       Response: { success: boolean, productionOrders: ProductionOrder[] }
```

#### Manufacturing (FLOW 6-7)

```
GET    /api/production-orders
       Query: ?status=&productionLineId=&page=1&limit=10
       Response: PaginatedList<ProductionOrder>

POST   /api/production-orders/{id}/start
       Body: { operatorId: string }
       Note: Issues the order's allocated RM to the floor:
             RawMaterialInventory.quantityOnHand -= allocatedQty
             RawMaterialInventory.quantityAllocated -= allocatedQty
       Response: { status: "InProduction", startDate: DateTime }

POST   /api/production-orders/{id}/qc-check
       Body: { result: "Passed"|"Failed", notes: string }
       Response: ProductionOrder

POST   /api/production-orders/{id}/complete
       Body: { actualQuantity: decimal, actualRmUsedQuantity: decimal, defectsFound: int }
       Note: Calculates yieldRate = actualQuantity / plannedQuantity. Reconciles RM
             variance vs. what was issued at /start: if actualRmUsedQuantity >
             allocatedQty, deducts the extra from quantityOnHand; if less, credits
             the unused surplus back. This is the ONLY other RM stock touch besides
             /start — see FLOW 6 step 3. Sets status "Completed".
       Response: ProductionOrder

POST   /api/production-orders/{id}/register-finished-goods
       Body: {}
       Note: Creates FinishedGoodsBatch (copies yieldRate, no grade),
             generates barcode, increments FinishedGoodsInventory.quantityOnHand.
             Does NOT touch RawMaterialInventory — that was already settled by
             /start and /complete above (see FLOW 7 step 3).
       Response: { batch: FinishedGoodsBatch, inventoryUpdated: bool }
```

---

### Purchase Order Generation Logic (Critical Implementation)

```csharp
// Pseudo-code for /api/purchase-orders/generate-from-template
// Groups by Supplier (updated 2026-11-09: pickup point lives on the PO line, not the PO)

async Task<List<PurchaseOrder>> GenerateFromTemplate(UUID templateId, UUID approvedByUserId)
{
  // Step 1: Fetch template with all order lines (including route info)
  var template = GetTemplate(templateId);
  var orderLines = GetOrderLines(templateId); // All saved supplier + route selections
  
  // Validation: Must have at least 1 order line
  if (!orderLines.Any())
    throw new Exception("Template has no order lines");
  
  // Validation: Each order line must have supplierRouteId
  if (orderLines.Any(ol => ol.SupplierRouteId == null))
    throw new Exception("All order lines must have a valid route selected");
  
  // Step 2: GROUP order lines by Supplier (route stays on each line)
  var groupedBySupplierRoute = orderLines
    .GroupBy(ol => new { ol.SupplierId, ol.SupplierRouteId }) // Group by BOTH!
    .ToList();
  
  var purchaseOrders = new List<PurchaseOrder>();
  
  // Step 3: CREATE 1 PO per Supplier
  foreach (var routeGroup in groupedBySupplierRoute)
  {
    var supplier = GetSupplier(routeGroup.Key.SupplierId);
    var supplierRoute = GetSupplierRoute(routeGroup.Key.SupplierRouteId);
    var poNumber = GeneratePONumber(); // e.g., PO-2024-001
    
    var po = new PurchaseOrder
    {
      Id = Guid.NewGuid(),
      PoNumber = poNumber,
      SupplierId = supplier.Id,
      SupplierName = supplier.Name,
      
      // ROUTE INFORMATION ← CRITICAL
      SupplierRouteId = supplierRoute.Id,
      RouteName = supplierRoute.RouteName,
      PickupAddress = supplierRoute.Address,
      PickupContactPerson = supplierRoute.ContactPerson,
      PickupPhone = supplierRoute.Phone,
      
      // PO STATUS
      Status = "Draft",
      CreatedBy = approvedByUserId,
      CreatedDate = DateTime.UtcNow,
      TemplateId = templateId,
      
      // Expected delivery = earliest date from lines in this route
      ExpectedDeliveryDate = routeGroup.Min(g => g.ExpectedDeliveryDate),
      
      // Total amount = sum of all line items from this route
      TotalAmount = routeGroup.Sum(g => g.TotalPrice),
      
      // ADD ALL ORDER LINES FOR THIS (SUPPLIER + ROUTE) COMBO
      PurchaseOrderLines = routeGroup
        .Select(ol => new PurchaseOrderLine
        {
          RawMaterialId = ol.RawMaterialId,
          RawMaterialName = ol.RawMaterialName,
          OrderedQuantity = ol.OrderedQuantity,
          Unit = ol.Unit,
          PricePerUnit = ol.PricePerUnit,
          TotalPrice = ol.TotalPrice,
          ExpectedDeliveryDate = ol.ExpectedDeliveryDate,
          SupplierRouteId = supplierRoute.Id,
          Status = "Pending"
        }).ToList()
    };
    
    purchaseOrders.Add(po);
  }
  
  // Step 4: SAVE all POs to database (transaction)
  using (var transaction = BeginTransaction())
  {
    foreach (var po in purchaseOrders)
    {
      SavePurchaseOrder(po);
      SavePurchaseOrderLines(po.PurchaseOrderLines);
    }
    transaction.Commit();
  }
  
  // Step 5: RETURN created POs with route information
  return purchaseOrders;
}
```

#### Record Delivery Receipt Logic (FLOW 3b)

```csharp
// Pseudo-code for /api/vehicle-run-sheets/{id}/record-receipt

async Task<VehicleRunSheet> RecordDeliveryReceipt(UUID runSheetId, RecordReceiptDto dto)
{
  // Step 1: Fetch run sheet with stops and POs
  var runSheet = GetVehicleRunSheet(runSheetId);
  
  if (runSheet == null || (runSheet.Status != "Printed" && runSheet.Status != "InProgress"))
    throw new Exception("Run sheet not found or not in Printed/InProgress status");
  // Note: reaching "InProgress" requires the explicit start-receipt action (FLOW 3b
  // step 2) — confirming a receipt directly from "Printed" is also allowed as a
  // fallback, but the UI always routes through start-receipt first.
  
  // Step 2: Process each stop's received quantities
  foreach (var stopDto in dto.Stops)
  {
    var runSheetStop = runSheet.RunSheetStops
      .FirstOrDefault(s => s.Id == stopDto.StopId);
    
    if (runSheetStop == null)
      throw new Exception($"Stop {stopDto.StopId} not found in run sheet");
    
    // Step 3: Update each line item with actual received qty
    foreach (var lineItemDto in stopDto.LineItems)
    {
      var po = runSheetStop.PurchaseOrders
        .FirstOrDefault(p => p.PurchaseOrderLines.Any(l => l.Id == lineItemDto.LineItemId));
      
      var poLine = po?.PurchaseOrderLines
        .FirstOrDefault(l => l.Id == lineItemDto.LineItemId);
      
      if (poLine == null)
        throw new Exception($"Line item {lineItemDto.LineItemId} not found");
      
      // Record actual received quantity
      poLine.ReceivedQuantity = lineItemDto.ActualReceivedQuantity;
      poLine.Variance = lineItemDto.ActualReceivedQuantity - poLine.OrderedQuantity;
      
      // Update line status based on actual qty
      if (poLine.ReceivedQuantity == poLine.OrderedQuantity)
        poLine.Status = "Received";
      else if (poLine.ReceivedQuantity > 0 && poLine.ReceivedQuantity < poLine.OrderedQuantity)
        poLine.Status = "Partial";
      else if (poLine.ReceivedQuantity == 0)
        poLine.Status = "Cancelled"; // Mark for follow-up
      else if (poLine.ReceivedQuantity > poLine.OrderedQuantity)
        poLine.Status = "Received"; // Over-supply still counted as received
      
      SavePurchaseOrderLine(poLine);
    }
    
    // Step 4: Calculate stop-level totals
    var totalOrdered = runSheetStop.PurchaseOrders
      .SelectMany(p => p.PurchaseOrderLines)
      .Sum(l => l.OrderedQuantity);
    
    var totalReceived = runSheetStop.PurchaseOrders
      .SelectMany(p => p.PurchaseOrderLines)
      .Sum(l => l.ReceivedQuantity ?? 0);
    
    // Update stop with receipt data
    runSheetStop.TotalOrderedQuantity = totalOrdered;
    runSheetStop.TotalReceivedQuantity = totalReceived;
    runSheetStop.Variance = totalReceived - totalOrdered;
    runSheetStop.VariancePercentage = (totalOrdered > 0) 
      ? (runSheetStop.Variance / totalOrdered * 100) 
      : 0;
    runSheetStop.ReceivedNotes = stopDto.ReceivedNotes;
    runSheetStop.CompletedDate = DateTime.UtcNow;
    runSheetStop.CompletedBy = CurrentUserId;
    
    SaveVehicleRunSheetStop(runSheetStop);
  }
  
  // Step 5: Update PO-level status
  foreach (var po in runSheet.RunSheetStops.SelectMany(s => s.PurchaseOrders).Distinct())
  {
    var allLinesReceived = po.PurchaseOrderLines.All(l => l.Status == "Received");
    var anyLinesPartial = po.PurchaseOrderLines.Any(l => l.Status == "Partial");
    var anyLinesCancelled = po.PurchaseOrderLines.Any(l => l.Status == "Cancelled");
    
    if (allLinesReceived)
      po.Status = "Received";
    else if (anyLinesPartial || anyLinesCancelled)
      po.Status = "PartialReceived";
    
    SavePurchaseOrder(po);
  }
  
  // Step 6: Calculate run sheet totals
  var runSheetTotalOrdered = runSheet.RunSheetStops
    .Sum(s => s.TotalOrderedQuantity);
  var runSheetTotalReceived = runSheet.RunSheetStops
    .Sum(s => s.TotalReceivedQuantity);
  
  // Step 7: Close run sheet
  runSheet.Status = "Completed";
  runSheet.CompletedDate = DateTime.UtcNow;
  runSheet.CompletedBy = CurrentUserId;
  
  SaveVehicleRunSheet(runSheet);
  
  // Step 8: Return result with summary
  return new VehicleRunSheetReceipt
  {
    RunSheet = runSheet,
    TotalOrderedQuantity = runSheetTotalOrdered,
    TotalReceivedQuantity = runSheetTotalReceived,
    TotalVariance = runSheetTotalReceived - runSheetTotalOrdered,
    VariancePercentage = (runSheetTotalOrdered > 0)
      ? ((runSheetTotalReceived - runSheetTotalOrdered) / runSheetTotalOrdered * 100)
      : 0
  };
}
```

---

#### Vehicle Run Sheet Generation Logic

```csharp
// Pseudo-code for /api/vehicle-run-sheets/generate

async Task<VehicleRunSheet> GenerateRunSheet(UUID vehicleId, UUID vehicleRouteId, DateTime runDate)
{
  // Step 1: Validate and fetch vehicle & route
  var vehicle = GetVehicle(vehicleId);
  var vehicleRoute = GetVehicleRoute(vehicleRouteId);
  
  if (vehicle == null || !vehicle.IsActive)
    throw new Exception("Vehicle not found or inactive");
  
  if (vehicleRoute == null || !vehicleRoute.IsActive)
    throw new Exception("Vehicle route not found or inactive");
  
  // Step 2: Load ordered stops for this route
  var routeStops = GetVehicleRouteStops(vehicleRouteId)
    .OrderBy(s => s.Sequence)
    .ToList();
  
  if (!routeStops.Any())
    throw new Exception("Vehicle route has no stops");
  
  // Step 3: Create run sheet header
  var runSheetNumber = GenerateRunSheetNumber(); // e.g., RS-2024-001-2024-01-15
  var runSheet = new VehicleRunSheet
  {
    Id = Guid.NewGuid(),
    RunSheetNumber = runSheetNumber,
    VehicleId = vehicleId,
    VehicleRouteId = vehicleRouteId,
    RunDate = runDate,
    DriverUserId = driver.Id,                       // active User with role "driver"
    DriverName = $"{driver.FirstName} {driver.LastName}",
    DriverPhone = driver.Phone,
    Status = "Draft",
    CreatedBy = CurrentUserId,
    CreatedDate = DateTime.UtcNow,
    RunSheetStops = new List<VehicleRunSheetStop>()
  };
  
  // Step 4: For each stop, find matching POs
  foreach (var routeStop in routeStops)
  {
    // Find all Ordered POs due on/before the run date with a line (no runSheetId yet) whose supplierRouteId matches this stop
    var posForStop = GetPurchaseOrders()
      .Where(po => po.SupplierRouteId == routeStop.SupplierRouteId &&
                   (po.Status == "Draft" || po.Status == "Confirmed") &&
                   po.SupplierRoute.IsActive)
      .OrderBy(po => po.PoNumber)
      .ToList();
    
    if (posForStop.Any()) // Only create stop if there are POs
    {
      var runSheetStop = new VehicleRunSheetStop
      {
        Id = Guid.NewGuid(),
        Sequence = routeStop.Sequence,
        SupplierRouteId = routeStop.SupplierRouteId,
        SupplierId = routeStop.SupplierId,
        SupplierName = routeStop.SupplierName,
        RouteName = routeStop.RouteName,
        PickupAddress = routeStop.PickupAddress,
        PickupContactPerson = routeStop.PickupContactPerson,
        PickupPhone = routeStop.PickupPhone,
        PurchaseOrders = posForStop,
        TotalAmount = posForStop.Sum(po => po.TotalAmount),
        TotalItems = posForStop.SelectMany(po => po.PurchaseOrderLines).Count(),
        CreatedDate = DateTime.UtcNow
      };
      
      runSheet.RunSheetStops.Add(runSheetStop);
    }
  }
  
  // Step 5: Sort stops by sequence (from VehicleRoute)
  runSheet.RunSheetStops = runSheet.RunSheetStops
    .OrderBy(s => s.Sequence)
    .ToList();
  
  // Step 6: Save run sheet to database
  SaveVehicleRunSheet(runSheet);
  
  return runSheet;
}
```

---

### Status Lifecycles — Production & Inventory (Target Design)

> **Not yet implemented** — these enums have no code representation yet; documented for FLOW 4-8 consistency.

```
ProductionOrder:
Draft → Confirmed → InProduction → Completed

RawMaterialInventory.status:
Available → LowStock → Critical
  - Available: quantityOnHand >= minimumStock
  - LowStock:  minimumStock > quantityOnHand >= reorderPoint
  - Critical:  quantityOnHand < reorderPoint  (triggers automatic PO suggestion)
  - Expired:   expirationDate passed (cannot be used for production, separate flag)

FinishedGoodsInventory.status:
Available → LowStock/Reserved → Sold/Expired
  - Available: quantityOnHand >= minimumStock
  - LowStock:  minimumStock > quantityOnHand >= reorderPoint
  - Critical:  quantityOnHand < reorderPoint  (triggers production order suggestion)
  - Reserved:  quantityReserved > 0 (waiting for sales fulfillment)
  - Expired:   expirationDate passed (cannot sell)

FinishedGoodsBatch.status:
Available → Reserved → Sold
         └→ Expired (if expirationDate passes while still Available/Reserved)
```

---

### Validation Rules

```javascript
// Purchase Template & PO Ordering

// Template Name
- Required
- Min length: 3
- Max length: 100
- Pattern: Alphanumeric + underscore + space

// Quantities
- Required if selected
- Min: 0.01
- Max: 999,999.99
- Decimal places: 2

// Date Fields
- Required
- Format: DD-MMM-YYYY
- Future date (for delivery)

// Phone Number
- Pattern: +66-xxx-xxx-xxxx or 08x-xxx-xxxx
- Length: 10-12 digits

// Email
- Pattern: valid email format
- Max length: 100

// Price
- Min: 0.01
- Max: 999,999.99
- Decimal places: 2

// Supplier & Route Selection
- Required for each RM (at least 1 supplier + route must be selected)
- Cannot select same supplier + route twice per RM
- SupplierRoute must be Active (isActive = true)
- SupplierRoute must have the RM available
- Must have recorded qty/price before saving order line
- At least 1 order line must exist before creating POs

// Purchase Order Generation
- Cannot proceed if no suppliers are selected for any RM
- System will group by Supplier automatically
- Creates 1 PO per supplier; each line keeps its pickup point
- Minimum 1 item per PO required
- Each PO will have unique pickup location & contact

// Vehicle Management
- Vehicle Code must be unique
- License Plate format: Thai format (e.g., "กข-1234 Bangkok")
- Capacity must be > 0
- No driver on the vehicle — driver is chosen per run sheet
- Vehicle must be Active to assign to routes

// Vehicle Route & Stops
- Route Name required
- At least 1 stop required per route
- Stops must have valid SupplierRoute
- Sequence numbers must be unique per route (no duplicates)
- Cannot add inactive SupplierRoute as stop
- daysOfWeek format: "1,2,3,4,5" (1=Mon, 7=Sun)

// Vehicle Run Sheet Generation
- Vehicle must be Active
- Vehicle Route must be Active
- Run Date must be valid date
- Run Date's day-of-week must match VehicleRoute.DaysOfWeek
- At least 1 stop must have matching POs
- No limit of one run sheet per vehicle or driver per day

// Delivery Sheet
- Vehicle active · driverUserId active user with role "driver" · at least 1 stop
- sheetType direct → customer_order stops only · consignment_route → consignment_visit stops only (never mixed)
- customer_order stop: order confirmed, not delivered, not on another Draft/Printed sheet
- consignment_visit stop: active consignment customer, at most once per sheet
- consignment_route: route active; estimate optional (load entered by hand); Completed also needs returns recorded
- Draft: everything editable · Printed: only driverUserId · Completed/Cancelled: read only
- Completed is automatic when every stop is done or failed
- Cancel only when no stop is done; clears CustomerOrder.deliverySheetId and cancels unsigned visits
- Several sheets per vehicle/driver per day allowed (info, never blocked)

// Consignment Route & Estimate
- Route code unique · daysOfWeek at least 1 day · a customer at most once per route · consignment customers only
- One non-cancelled estimate per (route, deliveryDate); deliveryDate's day must be in route.daysOfWeek
- estimatedQuantity ≥ 0 · editable until the route's delivery sheet is Printed
- Shop on another route's estimate the same day → warning only
- CustomerOrder (platformName, platformOrderRef) unique when set

// Vehicle Run Sheet — Start Receipt (Printed → InProgress)
- Run Sheet must be in "Printed" status (no-op / rejected otherwise)
- Requires the explicit "Driver Returned — Start Receipt" action — never automatic

// Vehicle Run Sheet — Save Receipt Draft (stays InProgress)
- Run Sheet must be in "InProgress" status
- Does NOT require every line item to have a value — partial entry is allowed
- Does NOT change status or completedDate

// Vehicle Run Sheet — Confirm Receipt / Close (FLOW 3b)
- Run Sheet must be in "Printed" or "InProgress" status
- Run Sheet cannot already be "Completed"
- All line items must have actualReceivedQuantity recorded
- Actual received qty must be >= 0
- All stops must have at least one line item with actual qty
- Cannot record receipt for future-dated run sheets (only today or past)

// Purchase Order Status Transitions
- ordered → received (only via run sheet receipt confirmation), cancelled
- received, cancelled → no further transitions (terminal)
- Edit (pickup date, lines) allowed only while ordered — also after the run sheet is printed
- Cancel requires confirmation (destructive/irreversible in this app)

// Production Planning — Target Design (not yet implemented)
- Trigger requires all relevant Run Sheets to be "Completed" (actual RM qty known)
- AI recommendation requires at least 1 product to be feasible
- RM allocations must not exceed RawMaterialInventory.quantityAvailable
- Production line must be Available and in compatibleProducts for the FG

// Manufacturing & Finished Goods — Target Design (not yet implemented)
- ProductionOrder can only "start" from status "Confirmed"
- ProductionOrder can only "complete" from status "InProduction"
- actualQuantity must be >= 0; yieldRate = actualQuantity / plannedQuantity * 100
- FinishedGoodsBatch registration requires ProductionOrder.status == "Completed"
- No gradeLevel — LOTs are not graded; a yieldRate below lowYieldPercent only raises a dashboard warning

// System Settings (/admin/settings)
- Admin only (temporary isAdmin flag until roles are designed)
- Each value must be a number within its min–max range (see System Settings table)
- wasteDangerPercent must be greater than wasteWarnPercent
- Save writes one AuditLog entry per value that actually changed; saving with no change is disabled

// Users & Auth
- firstName, lastName required
- phone required, Thai mobile/landline normalized to 10 digits starting with 0, unique across all users (incl. inactive)
- email optional; valid format when given
- role required, one of admin | staff | driver | production
- password min 8 characters
- 5 consecutive failed logins → locked 15 minutes
- Cannot deactivate yourself or change your own role
- At least one active admin must remain
- Users are never deleted — deactivate instead
- VehicleRunSheet.driverUserId required, must be an active user with role "driver"
- DeliverySheet.driverUserId required, must be an active user with role "driver"
- ConsignmentVisit.driverUserId is copied from its DeliverySheet
- lineUserId unique — one LINE account per user

// Notifications
- Notification.dedupeKey unique — the same event never notifies twice
- NotificationRecipient unique (notificationId, userId); active users only, resolved when the event happens
- Users read / mark read only their own recipients
- Resend only when delivery status = failed → new NotificationDelivery with a new retryKey
- maxAttempts = 3; no retry on bad_request, auth_error, quota_exceeded

// Audit Log
- No update / delete endpoint; DB role for the app has INSERT + SELECT only on AuditLog
- Written in the same transaction as the change it records
- changes never contain passwords, password hashes, LINE secrets or tokens (masked "••••")
- Retention job deletes entries older than 2 years (the only deletion path)
```

---

### Error Handling & Validation Messages

```
Template Creation:
- "Template name is required"
- "Please select at least one product"
- "Quantity must be greater than 0"
- "Template name already exists"
- "Failed to save template. Please try again"

Supplier Ordering:
- "Supplier phone is required before recording order"
- "Quantity must not exceed supplier's stock"
- "Price per unit is required"
- "Delivery date must be in the future"
- "You have not ordered all required raw materials. Continue anyway?"
- "Route is no longer active"
- "Raw material '{rmName}' is not available at selected route"

Purchase Order Generation:
- "Template has no order lines. Please select suppliers first"
- "Please ensure at least one supplier is selected for each raw material"
- "Cannot create POs for supplier without recorded price and quantity"
- "No suppliers selected for raw material '{rmName}'. Please add supplier"
- "Failed to generate purchase orders. Please try again"
- "Purchase orders created successfully with {poCount} orders"
- "Successfully created {poCount} purchase orders for {supplierCount} suppliers"
- "Total amount: ฿{totalAmount}"

Vehicle Management:
- "Vehicle code is required and must be unique"
- "License plate format invalid (e.g., กข-1234 Bangkok)"
- "Capacity must be greater than 0"
- "Vehicle not found or inactive"

Users & Auth:
- "เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง"
- "บัญชีถูกล็อกชั่วคราว ลองใหม่หลัง {lockedUntil} หรือติดต่อผู้ดูแลระบบ"
- "บัญชีนี้ถูกปิดการใช้งาน ติดต่อผู้ดูแลระบบ"
- "กรุณาตั้งรหัสผ่านใหม่ก่อนใช้งาน"
- "เบอร์โทรนี้มีผู้ใช้แล้ว"
- "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร"
- "ต้องมีผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน"
- "บัญชี LINE นี้เชื่อมกับผู้ใช้อื่นแล้ว"
- "ไม่มีสิทธิ์เข้าหน้านี้"

Vehicle Route Management:
- "Route name is required"
- "At least one stop is required"
- "Cannot add inactive route as stop"
- "Sequence already exists for another stop"
- "SupplierRoute not found or inactive"
- "This SupplierRoute is already a stop in this route"

Vehicle Run Sheet Generation:
- "Vehicle not found or inactive"
- "Vehicle route not found or inactive"
- "Route does not belong to this vehicle"
- "Vehicle route has no stops"
- "No purchase orders available for this route on this date"
- "Today is not a scheduled day for this route"
- "Failed to generate run sheet. Please try again"
- "Run sheet created successfully with {stopCount} stops and {poCount} purchase orders"
- "Total amount: ฿{totalAmount}"

Vehicle Run Sheet — Driver Returned / Start Receipt:
- "Receipt started for {runSheetNumber}"
- "This run sheet is still out for pickup. Confirm the driver has returned to start recording the receipt."

Vehicle Run Sheet — Save stop:
- "Stop saved"
- "Not all stops are checked yet — N stop(s) left" (confirm blocked)

Vehicle Run Sheet Receipt Recording:
- "Run sheet not found or not in Printed/InProgress status"
- "Cannot record receipt for already completed run sheet"
- "All line items must have actual received quantity"
- "Actual received quantity must be >= 0"
- "At least one line item per stop must have received quantity"
- "Cannot record receipt for future-dated run sheet"
- "Stop not found in run sheet"
- "Line item not found in this stop"
- "Failed to record receipt. Please try again"
- "This closes {runSheetNumber} and records the receipt for all {stopCount} stop(s). Every purchase order on this run sheet becomes received. This cannot be undone." (confirmation dialog)
- "Receipt recorded successfully"
- "Total ordered: {totalOrdered} Kg | Total received: {totalReceived} Kg"
- "Variance: {variance} Kg ({variancePercentage}%)"
- "{count} items fully received, {count} partially received, {count} not received"

Purchase Order Status:
- "Cancel purchase order?" / "{poNumber} for {supplierName} ({totalAmount}) will be cancelled. This cannot be undone."
- "{poNumber} cancelled"
- "{poNumber} updated"

Delivery Sheet:
- "กรุณาเลือกรถ" / "กรุณาเลือกคนขับ" / "กรุณาเพิ่มจุดส่งอย่างน้อย 1 จุด"
- "คำสั่งซื้อ {orderNumber} อยู่ในใบส่งของ {deliverySheetNumber} แล้ว"
- "ร้าน {customerName} อยู่ในใบนี้แล้ว"
- "รถ {vehicleCode} มีอีก {count} ใบในวันนี้" / "คนขับ {driverName} มีอีก {count} ใบในวันนี้" (info, not an error)
- "พิมพ์แล้วแก้จุดส่งไม่ได้ เปลี่ยนได้เฉพาะคนขับ"
- "ยกเลิกไม่ได้ เพราะมีจุดที่ส่งสำเร็จแล้ว"
- "ยกเลิกใบส่งของ {deliverySheetNumber}?" / "คำสั่งซื้อจะกลับไปรอส่ง และใบเข้าร้านที่ยังไม่เซ็นจะถูกยกเลิก"
- "บันทึกส่งไม่ได้: {customerName}" (requires a reason)
- "ใบส่งของสายฝากขายใส่คำสั่งซื้อไม่ได้ — ออกใบส่งตรงแยก"
- "กรุณาบันทึกของคืนก่อนปิดใบ" / "ส่วนต่าง {productName}: ขึ้นรถ {loaded} ลงร้าน {delivered} คืน {returned}" (warning)

Consignment Route:
- "กรุณาเลือกวันที่วิ่งอย่างน้อย 1 วัน"
- "ร้าน {customerName} อยู่ในสายนี้แล้ว"

Consignment Estimate:
- "สาย {routeCode} มียอดประเมินวันที่ {date} แล้ว ({estimateNumber})"
- "สาย {routeCode} ไม่วิ่งวัน{dayName}"
- "ร้าน {customerName} อยู่ในยอดประเมินสาย {otherRouteCode} วันเดียวกันด้วย" (warning)
- "ยอดประเมินเปลี่ยนหลังสั่งผลิตแล้ว: {productName} ประเมิน {estimated} สั่งผลิต {planned}" (warning)
- "แก้ไม่ได้ ใบส่งของของสายนี้พิมพ์แล้ว"

Customer Order:
- "เลขคำสั่งซื้อ {platformOrderRef} จาก {platformName} มีในระบบแล้ว ({orderNumber})"

Data Loading:
- "Loading sales history..."
- "No data available for selected period"
- "Connection error. Please try again later"
```

---

### Success Messages & Confirmations

```
Template Created:
✅ "Template 'Template_January_2024' created successfully"
   [View Template] [Create POs] [Dismiss]

Order Line Saved:
✅ "Order from Supplier A - Route A (500 Kg) saved"

Purchase Orders Generated:
✅ "Successfully created 4 purchase orders
   Total amount: ฿45,300 across 4 routes"
   [View POs] [Proceed] [Dismiss]

Vehicle Created:
✅ "Vehicle VH-001 (กข-1234 Bangkok) created successfully"

Vehicle Route Created:
✅ "Route A added to Vehicle VH-001 with 3 stops"

Run Sheet Generated:
✅ "Run Sheet RS-2024-001-2024-01-15 generated successfully
   3 stops, 3 purchase orders, Total: ฿40,500"
   [View] [Print] [Confirm]

Run Sheet Printed:
✅ "Run Sheet printed successfully"

Delivery Receipt Recorded:
✅ "Delivery receipt recorded successfully
   Total ordered: 2,000 Kg | Total received: 1,805 Kg
   Variance: -195 Kg (-9.75%)
   6 items full, 2 items partial, 1 item missing"
   [View Run Sheet] [Close]
```

---

## Design Guidelines

### Color & Typography

#### Color Palette

```
Primary Colors:
- Brand Blue: #185FA5 (ASP.NET/Professional)
- Brand Green: #3B6D11 (Success/Confirmation)
- Brand Amber: #BA7517 (Warning/Action)

Semantic Colors:
- Success: #3B6D11 (Green) - for ✓ completed
- Warning: #BA7517 (Amber) - for ⚠️ incomplete or pending
- Danger: #A32D2D (Red) - for ❌ errors or failed
- Info: #185FA5 (Blue) - for ℹ️ information

Neutral Colors:
- Dark Text: #3d3d3a
- Light Text: #888780
- Border: #73726c
- Background: #F1EFE8

Status Indicators:
- Draft: Gray pill #888780
- Active: Green pill #3B6D11
- Confirmed: Blue pill #185FA5
- In Transit: Amber pill #BA7517
- Completed: Dark green pill #2d5c0e
- Archived: Gray pill #5F5E5A
```

#### Typography

```
Headings:
- H1 (22px, 500 weight): Page titles
- H2 (18px, 500 weight): Section titles
- H3 (16px, 500 weight): Subsection titles

Body:
- Regular: 16px, 400 weight
- Small: 14px, 400 weight
- Label: 12px, 500 weight

Font Family:
- Primary: "Anthropic Sans" or "Segoe UI" (Windows)
- Fallback: -apple-system, BlinkMacSystemFont, sans-serif
```

#### Spacing

```
Padding:
- xs: 4px
- sm: 8px
- md: 12px
- lg: 16px
- xl: 24px

Gaps:
- sm: 8px (between form fields)
- md: 12px (between sections)
- lg: 16px (between major sections)
- xl: 24px (between blocks)

Border Radius:
- Small: 4px (small components)
- Medium: 8px (cards, buttons)
- Large: 12px (large containers)
```

---

### Component Library

#### Form Components
- TextInput (with label, error state)
- NumberInput (with +/- buttons, decimal support)
- SelectDropdown (with search, multi-select option)
- DatePicker (single date, date range)
- Checkbox (single, group)
- RadioButton (group)
- PhoneInput (with Thai format validation)
- DragToReorder (for sequence ordering)

#### Data Display
- Table (sortable, filterable, paginated)
- Card (with header, content, footer)
- Badge (status indicator)
- List (ordered, unordered)
- Accordion (expandable sections)
- Timeline (for stop sequence visualization)

#### Layout
- Container (max-width: 1200px)
- Grid (12-column)
- Breadcrumb
- Tabs
- Modal/Dialog

#### Interactive
- Button (primary, secondary, danger, disabled)
- Toggle (on/off switch)
- Stepper (progress indicator)
- Toast/Notification (success, error, warning, info)
- Loading Spinner
- Modal (for confirmations, detailed views)

---

### Accessibility & UX Guidelines

```
1. Keyboard Navigation
   - Tab to move through form fields
   - Enter to submit forms
   - Escape to close modals
   - Arrow keys in dropdowns

2. Screen Reader Support
   - All images have alt text
   - Form labels associated with inputs
   - Status messages announced
   - Table headers marked properly

3. Color Contrast
   - All text meets WCAG AA standard (4.5:1)
   - Don't rely on color alone for information
   - Use icons + color for status

4. Focus Indicators
   - Clear focus outline on all interactive elements
   - Focus order matches logical reading order
   - Focus trap in modals

5. Mobile Responsive
   - Breakpoints: 320px, 768px, 1024px, 1440px
   - Touch targets: minimum 44x44px
   - Stack layout vertically on mobile
   - Optimize tables for mobile view
```

---

## Performance & Deployment

### Performance Considerations

```
Frontend:
- Lazy load tables (virtual scrolling for >1000 rows)
- Debounce search input (300ms)
- Cache template data on list view
- Cache vehicle & route data (5 min TTL)
- Optimize images & icons

Backend:
- Index on templateId, rawMaterialId, supplierRouteId, vehicleId
- Pagination: default 10-25 items per page
- Cache supplier list (5 min TTL)
- Cache vehicle routes (10 min TTL)
- Async operations for PO generation
- Async operations for run sheet generation

Caching Strategy:
- Templates: Cache 10 min
- Suppliers: Cache 5 min
- Vehicles & Routes: Cache 10 min
- Sales History: Cache 1 hour
- Raw Materials: Cache 1 day (rarely changes)
```

### Responsive Design Breakpoints

```
Desktop (1440px+):
- 2-column layout for templates list & detail
- Side-by-side form fields
- Full table display
- Drag-to-reorder for stops

Tablet (768px - 1023px):
- Single column layout
- Stacked form fields
- Responsive tables with horizontal scroll
- Mobile-optimized modals
- Simplified stop management

Mobile (320px - 767px):
- Full-width single column
- Stacked navigation
- Simplified tables with card view
- Large touch targets (44x44px minimum)
- Simplified run sheet view
```

---

## Implementation Notes

### Core Architecture

1. **Entity Framework Mapping**: Use DbContext for automatic ORM mapping
2. **Validation**: Use FluentValidation for server-side validation
3. **Error Handling**: Global exception handler middleware in ASP.NET Core
4. **Logging**: Implement structured logging (Serilog)
5. **Authentication**: Use JWT tokens for stateless API
6. **Authorization**: Role-based access control (Admin, Manager, Staff)
7. **Transactions**: Use unit of work pattern for multi-step operations
8. **Caching**: Redis for session & frequently accessed data

### Database Relationships (Important)

```
Supplier 1 --- N SupplierRoute
SupplierRoute 1 --- N SupplierRouteRawMaterial
SupplierRoute 1 --- N VehicleRouteStop (reverse: a route stop references this)
SupplierRoute 1 --- N PurchaseOrder (many POs can pickup from same route)

VehicleRoute 1 --- N VehicleRouteStop (ordered)
Vehicle 1 --- N VehicleRunSheet   (VehicleRoute 1 --- N VehicleRunSheet; the vehicle is chosen when generating the run sheet)
VehicleRouteStop N --- 1 SupplierRoute (references existing)

PurchaseOrder N --- 1 SupplierRoute (each PO pickup from 1 route)
PurchaseOrder N --- 1 VehicleRunSheet (nullable, filled when assigned to run)

VehicleRunSheet 1 --- N VehicleRunSheetStop
VehicleRunSheetStop N --- N PurchaseOrder (a stop can have 0+ POs)

--- Target design, not yet implemented ---
RawMaterialInventory 1 --- 1 RawMaterial (reference)
RawMaterialInventory N --- N ProductionOrder (via RMAllocation)

ProductionLine 1 --- N ProductionOrder
ProductionOrder 1 --- 1 FinishedGoodsBatch
ProductionOrder N --- 1 FinishedGood (via BillOfMaterial for RM needs)

FinishedGoodsInventory 1 --- N FinishedGoodsBatch
FinishedGoodsBatch N --- 1 ProductionOrder
```

---

## Risks & Mitigation (Production Planning)

> Carried forward from the companion comprehensive design doc — applies once FLOW 4-7 are built.

### Risk 1: Delivery Variance Impact on Production Timing
**Risk**: Actual received qty < ordered qty (FLOW 3b) → production delayed.
**Mitigation**: Order 10-15% safety stock; use multiple supplier routes per RM rather than depending on a single route; automatic reorder alerts when stock drops below `reorderPoint`; expedited-delivery options for premium suppliers.

### Risk 2: Bottleneck Raw Materials
**Risk**: A single scarce RM constrains every product that depends on it.
**Mitigation**: The FLOW 4 AI algorithm explicitly identifies and surfaces bottleneck RMs; prioritize allocation by profit/deadline score; diversify suppliers per RM; forecast and order early for known-critical RMs.

### Risk 3: RM Waste Due to Variance
**Risk**: `quantityAllocated` was computed against ordered quantity, but actual available (post-receipt) came in lower → production shortage mid-run.
**Mitigation**: Allocation must always be computed from `quantityAvailable` (post-receipt), never from ordered quantity; track variance history per supplier route for early warning; require quality checks at receipt time (already covered by FLOW 3b); do root-cause analysis on any receipt with variance >5%.

### Risk 4: Production Yield Variation
**Risk**: Actual yield < expected yield → FG stock shortfall vs. sales plan.
**Mitigation**: Dashboard warns on any completed order below `lowYieldPercent` (System Settings, default 95%); track historical yield rates per line/product and feed them back into FLOW 4's feasibility check; QC sampling during production (not just at the end) for early detection; plan FG targets with a safety margin (e.g., 110% of demand) where yield history is volatile.

---

## Implementation Roadmap

> Status column reflects what is actually true in this repo today, not aspirational planning.

| Phase | Scope | Status in this repo |
|-------|-------|----------------------|
| **Phase 1** — Procurement & Logistics | Purchase templates, PO grouping by Supplier (route per line), Vehicle/Route master data, Run Sheet generation & printing, Receipt recording (FLOW 1-3b) | **Built** (frontend, mock-backed) — see Phase A/B notes throughout this doc; Phase C (PO↔RunSheet FK linkage) still outstanding |
| **Phase 2** — Production Planning & Manufacturing | AI production planning, production order creation, manufacturing execution, QC & yield tracking, FG inventory (FLOW 4-7) | **Not started** — target design only, this document's new sections |
| **Phase 3** — Sales & Distribution | Consignment routes & estimates, customer orders (email / phone / platform), delivery sheets, export shipping & documents (FLOW 8) | **Mostly built (mock UI)** — orders, email import, phone/platform key-in, visits, store reports, invoices, consignment routes & estimates, delivery sheets; export documents and export purchase-plan logic not built; export details open |
| **Phase 4** — Analytics & Optimization | Supplier performance dashboard, yield optimization, variance analysis reports, demand forecasting, cost analysis | **Not started** — future enhancement, no design done |

---

## Future Enhancements

- [ ] Import templates from Excel
- [ ] Automated email notifications to suppliers
- [ ] SMS notifications for delivery updates
- [ ] Mobile app for vehicle drivers/field staff
- [ ] Real-time inventory sync
- [ ] Supplier performance analytics
- [ ] Predictive demand forecasting
- [ ] Supplier portal for order tracking
- [ ] Route optimization algorithm (for vehicle routing)
- [ ] GPS tracking for vehicle runs
- [ ] Barcode scanning for pickups
- [ ] Delivery confirmation photos
- [ ] Multi-language UI support (Thai/English)

---

**Document Version**: 3.0 (with Vehicle & Run Sheet Management, plus Production Planning/Manufacturing/Sales target design)  
**Last Updated**: September 2026  
**Status**: Procurement & Logistics (FLOW 1-3b) — Ready for Development / Built. Production, Manufacturing & Sales (FLOW 4-8) — Target design, not yet implemented.
