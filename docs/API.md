# API Specification — Bangkok Flower Sale Management

**เอกสาร**: API Spec v1.0
**วันที่**: 2026-10-30
**สถานะ**: **ร่างที่ยังไม่ผ่านการอนุมัติ** รวบรวมจาก `PROCUREMENT_SYSTEM_DESIGN.md` (§Backend Architecture) และ `PROCUREMENT_SYSTEM_SPEC.md` (§7) — ยังไม่มี backend จริง ทั้งหมดถูกตอบโดย mock adapter (`src/mocks/handlers.ts`) เมื่อ `VITE_USE_MOCK=true`
**สัญลักษณ์สถานะ**:
- ✅ mock handler มีแล้ว
- 📝 ออกแบบแล้วยังไม่มี handler (ยังไม่มี mock ไม่มี backend)
- ⏳ target design (backend เท่านั้น ยังไม่เริ่ม)
- (backend) = endpoint ที่ต้องทำเมื่อย้ายจาก mock → API จริง

---

## 0. ข้อมูลทั่วไป

### 0.1 Base
- **Base URL**: จาก `VITE_API_URL` **ไม่มี prefix `/api`** (ตัดสินแล้ว 2026-11-01) production = `https://api.ops.bangkokflower.com` เช่น `/suppliers`, `/auth/login` (ค่า default ใน UI `http://localhost:3000/api` ต้องตัด `/api` ออกตอนต่อ backend)
- **ชื่อ field และ query parameter**: `camelCase` ทั้งหมด (ตัดสินแล้ว 2026-10-31) ค่า enum ยังเป็น `snake_case` ตามชนิดข้อมูลใน UI (เช่น `raw_material`, `in_use`)
- **ขอบเขตการปรับ**: ทุกหัวข้อเป็น `camelCase` แล้ว (หัวข้อ master 2026-11-01, หัวข้อธุรกรรมและแจ้งเตือน 2026-12-01 ตามชนิดข้อมูลและกติกาใน mock UI)
- **🆕** = endpoint ที่เพิ่ม/เปลี่ยนรูปแบบเพื่อรองรับสิ่งที่ UI ทำได้แล้ว (รอยืนยันใน D-19)
- **⚠ D-xx** = ยังรอเจ้าของโปรเจกต์ตัดสิน ดู `sale-management-api/docs/decisions-needed.md` **ห้ามลงมือส่วนนั้นจนกว่าจะมีคำตอบ**
- **HTTP client**: axios instance `src/lib/http` (ส่ง `Authorization: Bearer <accessToken>` ถ้ามี)
- **Content type**: `application/json` (ยกเว้น email import ที่เป็น multipart/file)
- **Mock mode**: requests ถูกตอบโดย Axios adapter ใน `src/mocks/` — ไม่ hit network

### 0.2 Authentication (เมื่อมี backend — 📝)
- `POST /auth/login` → คืน `accessToken` (JWT, short-lived) + `refreshToken`
- ทุก request แนบ `Authorization: Bearer <accessToken>`
- 401 = token หมดอายุ/ไม่ถูก → client เรียก `POST /auth/refresh` แล้ว retry

### 0.3 Convention การตอบกลับ
- **Success**: 200 (GET/PUT) · 201 (POST สร้างใหม่) · 204 (DELETE ไม่มี content)
- **Error**: `4xx` client error / `5xx` server error — body:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "ข้อความไทย", "details": [{ "field": "phone", "message": "เบอร์โทรนี้มีผู้ใช้แล้ว" }] } }
  ```
- **Pagination**: query `?page=&limit=` → response:
  ```json
  { "items": [...], "total": 120, "page": 1, "limit": 10 }
  ```
- **Validation error**: 400 + `details[]` ต่อฟิลด์ (frontend แสดงใต้ field ตาม pattern ของ `TextField error`)

### 0.4 Error code ที่ใช้ซ้ำ
| code | HTTP | ใช้เมื่อ |
|---|---|---|
| `VALIDATION_ERROR` | 400 | ข้อมูลไม่ผ่าน validation (ราย field) |
| `NOT_FOUND` | 404 | ไม่พบ entity |
| `CONFLICT` | 409 | ข้อมูลซ้ำ (unique constraint) / สถานะไม่อนุญาตให้เปลี่ยน |
| `FORBIDDEN` | 403 | ไม่มีสิทธิ์ (role ไม่พอ) |
| `UNAUTHORIZED` | 401 | ไม่ได้ login / token หมด |
| `RATE_LIMITED` | 429 | เกิน rate limit |
| `INTERNAL_ERROR` | 500 | ข้อผิดพลาดฝั่ง server |

---

## 1. Auth & Users (FR-AUTH) 📝

### 1.1 Auth
```
POST /auth/login
  Body: { phone: string, password: string }
  200: { accessToken, refreshToken, user: User, mustChangePassword: boolean }
  401: "เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง"
  423: locked (lockedUntil) · 403: inactive

POST /auth/refresh
  Body: { refreshToken }
  200: { accessToken, refreshToken }

POST /auth/logout
  Revoke current session · 204

POST /auth/change-password
  Body: { currentPassword, newPassword }
  200: clears mustChangePassword · 400 รหัส < 8 ตัว หรือรหัสปัจจุบันผิด
  // ตอนบังคับตั้งรหัสครั้งแรก currentPassword = รหัสชั่วคราว (client ส่งให้)
```

### 1.2 Me & LINE link
```
GET  /me
  200: User (ไม่มี passwordHash) + permissions[]

GET  /me/line/link-url
  200: { url }   // LINE Login authorize URL + state + botPrompt=aggressive

GET  /line/login/callback?code=&state=
  // LINE redirect; exchange code → เก็บ lineUserId/displayName/picture → redirect /profile

DELETE /me/line
  Unlink own LINE · 204
```

### 1.3 Users (admin only) 📝
```
GET    /users?q=&role=&status=active|inactive|locked&page=&limit=
  200: PaginatedList<User>                 // User มี lockedUntil (nullable)

GET    /users/lookup?role=admin|staff|driver|production      // admin, staff
  200: [{ id, firstName, lastName, phone }]   // เฉพาะบัญชีที่ไม่ inactive เรียงตามชื่อ ไม่แบ่งหน้า
  400: ไม่ส่ง role หรือ role ผิด

POST   /users
  Body: { firstName, lastName, phone, email?, role }
  201: { user, temporaryPassword }   // โชว์ครั้งเดียว
  409: "เบอร์โทรนี้มีผู้ใช้แล้ว"

PUT    /users/{id}
  Body: { firstName, lastName, phone, email?, role }
  200: User

POST   /users/{id}/reset-password   → { temporaryPassword } + revoke sessions
POST   /users/{id}/unlock
POST   /users/{id}/deactivate       → revoke sessions
POST   /users/{id}/activate
DELETE /users/{id}/line             → unlink user's LINE
```
Rules: ห้าม deactivate/change role ตัวเอง · ต้องเหลือ admin active ≥ 1 · ไม่มี DELETE user

---

## 2. Catalog — Master Data (FR-CAT) ✅📝

### 2.1 Categories
```
GET  /categories?kind=raw_material|finished_good
  200: Category[]   // แบบแบน { id, kind, name, sortOrder, parentCategoryId? } ตรงกับ UI (ไม่มี children)
  // ลำดับ 2 ระดับ: parentCategoryId ว่าง = กลุ่ม (level 1), มีค่า = กลุ่มย่อย (level 2)
```

### 2.2 Material Families
```
GET    /material-families?search=&categoryId=&isActive=&page=&limit=
POST   /material-families
  Body: { code, nameTh, nameEn?, categoryId, color?, isActive }
PUT    /material-families/{id}
DELETE /material-families/{id}
  409: ถ้ามี SKU อ้าง ("ครอบครัวนี้มี SKU แล้ว ปิดการใช้งานหรือย้าย SKU ออกก่อน")

GET    /raw-materials?familyId=    // list SKUs ของตระกูล
```

### 2.3 Raw Materials
```
GET    /raw-materials?search=&categoryId=&familyId=&isActive=&isSellable=&page=&limit=
GET    /raw-materials/{id}
GET    /raw-materials/{id}/suppliers          // SupplierRawMaterial[]
GET    /raw-materials/{id}/bill-of-material   // BOM ที่ใช้ RM นี้ (refs)
POST   /raw-materials
  Body: { sku, familyId?, nameTh, nameEn?, customerName?, categoryId, unit,
          grade?, size?, color?, description?, barcode?, reorderPoint?,
          standardCost?, isSellable, sellPrice?, isActive }
  409: duplicate sku
PUT    /raw-materials/{id}
DELETE /raw-materials/{id}
  409: ถูกอ้างโดย BOM/SupplierRawMaterial/ProductionOrder ("ปิดการใช้งานแทน")
```

### 2.4 Finished Goods
```
GET    /finished-goods?search=&categoryId=&isActive=&page=&limit=
GET    /finished-goods/{id}
POST   /finished-goods
  Body: { sku, name, categoryId, unit, standardPrice, description?, imageUrl?, isActive }
PUT    /finished-goods/{id}
DELETE /finished-goods/{id}
  409: มี production order/LOT/customer order อ้าง
```

### 2.5 BOM (versioned)
```
GET    /finished-goods/{id}/bom-versions           // list ทุก version
POST   /finished-goods/{id}/bom-versions
  Body: { effectiveFrom, note?, items: [{ rawMaterialId, quantityPerUnit }] }
  // สร้างเป็น status=draft เสมอ

PUT    /bom-versions/{id}
  // แก้ได้เฉพาะ draft · 409 ถ้าไม่ใช่ draft

DELETE /bom-versions/{id}
  // ลบได้เฉพาะ draft

POST   /bom-versions/{id}/activate
  // active ใหม่ → เวอร์ชัน active เดิมถูก archive อัตโนมัติ
  // 409 ถ้าไม่ใช่ draft
```

---

## 3. Procurement (FR-PROC) ✅📝

ชนิดข้อมูลอ้างอิง: `PurchasePlan`, `PlanOrderLine`, `PurchaseOrder`, `PurchaseOrderLine` ใน `src/features/procurement/types.ts`

### 3.1 Purchase Plans (แผนจัดซื้อ)
```
GET    /purchase-plans?status=draft|ordered|archived&sourceMonth=&sourceYear=&page=&limit=
GET    /purchase-plans/{id}
  // PurchasePlan + lines[], rawMaterials[], orderLines[]

POST   /purchase-plans                    // สร้างจาก wizard
  Body: { name, sourceMonth, sourceYear,
          source?, sources?: [sales_history|customer_orders|finished_goods], customerOrderIds?,
          lines: [{ finishedGoodId, baseSalesQty, adjustmentPct, plannedQuantity }],
          rawMaterials: [{ rawMaterialId, requiredQuantity, onHandQuantitySnapshot, netRequiredQuantity }] }
  // plannedQuantity = round(baseSalesQty * (1 + adjustmentPct/100)) · netRequiredQuantity = max(0, required - onHand)
  // แผนใหม่ status=draft · customerOrderIds → ผูก customerOrder.purchasePlanId
  201: PurchasePlan

PUT    /purchase-plans/{id}               // ⚠ D-09 กฎแก้ไข/ลบ/เก็บถาวรยังไม่ยืนยัน (SRS FR-PROC-20,21) ห้ามทำ
DELETE /purchase-plans/{id}               // ⚠ D-09

// ที่มาข้อมูล wizard
GET    /sales-history?month=&year=&categoryId=            // ✅ (mock) SalesHistoryRow[] { finishedGoodId, quantitySold, trendPct }
GET    /sales-history/summary?month=&year=                // totalSales, topProducts, trend
GET    /purchase-plans/demand?channel=&month=&year=       // คำสั่งซื้อ confirmed ตามเกณฑ์

// ประมาณวัตถุดิบ
GET    /purchase-plans/{id}/raw-materials?includeSuppliers=true
  // ต่อ RM: requiredQuantity, onHandQuantitySnapshot, netRequiredQuantity, suppliers[] (SupplierRawMaterial + routes)

// บันทึกการสั่งซื้อต่อซัพพลายเออร์ (หลังโทรหา 1 ครั้ง = บันทึก 1 ครั้ง)
GET    /purchase-plans/{id}/suppliers      // ซัพพลายเออร์ที่ขายวัตถุดิบในแผน + สรุปรายการที่บันทึกแล้ว
PUT    /purchase-plans/{id}/suppliers/{supplierId}/order-lines
  Body: { deliveryDate, lines: [{ rawMaterialId, supplierRouteId, quantity, pricePerSupplierUnit }] }
  // แทนที่รายการทั้งหมดของซัพพลายเออร์รายนี้ในแผน: วัตถุดิบที่ไม่สั่งไม่ต้องส่งมา = ไม่มีรายการ
  // deliveryDate = yyyy-mm-dd วันรับของที่ตกลงกัน (บังคับเมื่อมี lines) ใช้กับทุก line ของซัพพลายเออร์นี้
  // quantity = จำนวนเต็ม > 0 ในหน่วยซัพพลายเออร์ · สั่งเกินยอดที่ต้องซื้อได้ (ห้าม error)
  200: { orderLines: PlanOrderLine[] }     // PlanOrderLine มี id และ savedAt จาก server
  400: ไม่มี supplierRouteId / จุดรับไม่ใช่ของซัพพลายเออร์นี้ / จุดรับไม่ active / quantity ไม่ใช่จำนวนเต็ม > 0
  409: (rawMaterial + supplierRoute) ซ้ำ หรือแผนไม่ใช่ draft
```

### 3.2 Purchase Orders
สถานะ: `ordered → received` หรือ `ordered → cancelled` เท่านั้น ไม่มีการส่ง PO ให้ซัพพลายเออร์
```
GET    /purchase-orders?status=&supplierId=&supplierRouteId=&planId=&page=&limit=
GET    /purchase-orders/{id}               // + lines[]

// 🆕 D-19
POST   /purchase-orders                    // 📝 PO ที่คีย์เอง ไม่ผูกแผน (planId ว่าง)
  Body: { supplierId, expectedDeliveryDate, lines: [{ rawMaterialId, supplierRouteId, quantity, pricePerUnit }] }
  201: PurchaseOrder

POST   /purchase-orders/generate-from-template
  Body: { planId }
  // group orderLines ที่บันทึกแล้วตาม supplierId → 1 PO ต่อซัพพลายเออร์ (หลายจุดรับก็ใบเดียว)
  // line.supplierRouteId = จุดรับ · status=ordered · expectedDeliveryDate = deliveryDate ของ order line
  // แผนเปลี่ยนเป็น ordered
  201: { purchaseOrders: PurchaseOrder[] }
  409: แผนไม่ใช่ draft หรือยังไม่มีรายการสั่งซื้อ

PUT    /purchase-orders/{id}
  Body: { expectedDeliveryDate, lines: [{ id?, rawMaterialId, supplierRouteId, quantity, pricePerUnit }] }
  // แก้ได้เมื่อ status=ordered และยังไม่มี line ใดถูกยืนยันรับ (receivedAt ว่างทุกบรรทัด) แม้พิมพ์ใบวิ่งรถแล้ว
  // line ที่จุดรับเดิมอยู่บนใบวิ่งรถใดแล้ว ยังอยู่ใบเดิม (server คง runSheetId) · totalAmount คำนวณใหม่ที่ server
  409: received / cancelled / มี line รับแล้ว

POST   /purchase-orders/{id}/cancel        // ordered → cancelled · PO หลุดจากใบวิ่งรถ
  Body: { reason? }
```
ไม่มี endpoint เปลี่ยนเป็น `received` ตรงๆ เกิดจากการยืนยันรับของในใบวิ่งรถเท่านั้น (หัวข้อ 6.2)

---

## 4. Suppliers & Supplier Routes ✅📝

### 4.1 Suppliers
```
GET    /suppliers?search=&supplierType=&isActive=&page=&limit=
GET    /suppliers/{id}                    // + routes[], rawMaterials[]
POST   /suppliers
  Body: { supplierType: individual|company,
          title?, firstName?, lastName?, companyName?, branchCode?,
          taxId?, contactPerson, phone, email?, address, isActive }
PUT    /suppliers/{id}
DELETE /suppliers/{id}

GET    /suppliers/{id}/raw-materials      // SupplierRawMaterial[]
POST   /suppliers/{id}/raw-materials
  Body: { rawMaterialId, supplierUnit, unitsPerSupplierUnit, pricePerSupplierUnit }
PUT    /suppliers/{id}/raw-materials/{rawMaterialId}
DELETE /suppliers/{id}/raw-materials/{rawMaterialId}
```

### 4.2 Supplier Routes (จุดรับ)
```
GET    /suppliers/{id}/routes
GET    /supplier-routes/{routeId}         // + rawMaterials (ถ้ามี)
POST   /supplier-routes
  Body: { supplierId, routeCode, routeName, addressLine, subdistrict,
          district, province, postalCode, latitude?, longitude?, mapUrl?,
          directions?, contactPerson, phone, operatingHours?, isActive }
PUT    /supplier-routes/{routeId}
DELETE /supplier-routes/{routeId}
```

---

## 5. Logistics — Vehicles & Vehicle Routes ✅

### 5.1 Vehicles
```
GET    /vehicles?search=&isActive=&page=&limit=
GET    /vehicles/{id}
POST   /vehicles
  Body: { code, licensePlate, vehicleType, capacityKg, isActive }
  // รถไม่มีคนขับประจำ (D-04, 2026-12-01) คนขับเลือกจากบัญชีผู้ใช้ตอนออกใบ
  // โค้ด API ตอนนี้ยังรับ driverName?/driverPhone? จะลบในรอบสลับข้อมูลหลัก
  // UI ใช้ status: 'active'|'inactive' เดิม -> API ใช้ isActive (UI ต้องปรับตอนต่อ backend)
  409: duplicate code
PUT    /vehicles/{id}
  Body: เหมือน POST
DELETE /vehicles/{id}
```

### 5.2 Vehicle Routes (เส้นทางรถ ไม่ผูกกับรถ)
```
GET    /vehicle-routes?isActive=&runsOn=          // runsOn = วันในสัปดาห์ 1-7 (1=จันทร์ ... 7=อาทิตย์)
GET    /vehicle-routes/{routeId}
POST   /vehicle-routes
  Body: { routeName, routeDescription?, runDays: [1,2,3,4,5] }   // 1=จันทร์ ... 7=อาทิตย์ อย่างน้อย 1 วัน
PUT    /vehicle-routes/{routeId}

GET    /vehicle-routes/{routeId}/stops              // ordered by sequence
POST   /vehicle-routes/{routeId}/stops
  Body: { sequence, supplierRouteId }   // UI เรียกฟิลด์นี้ว่า pickupPointId (= supplierRouteId)
  409: sequence ซ้ำ / supplierRoute inactive
PUT    /vehicle-routes/{routeId}/stops/{stopId}
DELETE /vehicle-routes/{routeId}/stops/{stopId}
PUT    /vehicle-routes/{routeId}/stops/reorder
  Body: { stops: [{ id, sequence }] }
```

---

## 6. Logistics — Run Sheets (ขารับ) ✅📝

ชนิดข้อมูลอ้างอิง: `RunSheet`, `RunSheetStop` ใน `src/features/logistics/types.ts` · JSON ใช้ `supplierRouteId` (UI เรียก `pickupPointId`)

### 6.1 Generate & list
```
POST   /vehicle-run-sheets/generate
  Body: { vehicleId, vehicleRouteId, driverUserId, runDate }        // runDate = yyyy-mm-dd
  201: RunSheet + stops[]
  // PO ที่เก็บ: status=ordered, expectedDeliveryDate (เฉพาะวันที่) ≤ runDate,
  //   มี line ที่ runSheetId ว่าง, receivedAt ว่าง และ supplierRouteId เป็นจุดแวะของเส้นทาง
  // สร้างเฉพาะจุดจอดที่มี PO เรียงตาม sequence ของเส้นทาง · ผูก runSheetId ให้ line เหล่านั้น
  // driverName/driverPhone = snapshot จากบัญชีผู้ใช้ role=driver ที่ active
  // runSheetNumber = RS-yyyymmdd-{vehicle.code} ซ้ำในวันเดียวกันต่อท้าย -2, -3
  // validate: รถ active, เส้นทาง active, runDate ตรง runDays, คนขับถูกต้อง, มีอย่างน้อย 1 จุดที่มี PO
  400: "ไม่มีใบสั่งซื้อสำหรับเส้นทางนี้ในวันที่เลือก" / "วันนี้ไม่ใช่วันที่เส้นทางนี้วิ่ง"

GET    /vehicle-run-sheets?vehicleId=&driverUserId=&status=&runDate=&page=&limit=
  // driver เห็นเฉพาะใบของตัวเองที่ไม่ใช่ draft และ response ไม่มีราคา
GET    /vehicle-run-sheets/{id}
  // + stops[] { id, sequence, supplierRouteId, receivedNotes, checkedAt, purchaseOrders[] (lines เฉพาะจุดรับนั้น) }
  // จุดที่ PO ถูกยกเลิกหมดแล้วไม่แสดง
```
UI ยังไม่มีการแก้ไขหรือลบใบวิ่งรถ จึงยังไม่ต้องทำ `PUT`/`DELETE`

### 6.2 Print & receipt (FLOW 3a/3b)
```
POST   /vehicle-run-sheets/{id}/print          // draft → printed (printedAt) · แจ้งเตือน runsheet.ready
  409: ไม่ใช่ draft

POST   /vehicle-run-sheets/{id}/start-receipt  // printed → in_progress (returnedAt) explicit เท่านั้น
  409: ไม่ใช่ printed

POST   /vehicle-run-sheets/{id}/stops/{stopId}/save-receipt       // เฉพาะ in_progress
  Body: { receivedNotes,
          lines: [{ purchaseOrderId, purchaseOrderLineId,         // purchaseOrderLineId = null คือบรรทัดที่เพิ่มตอนรับ
                    receivedRawMaterialId, receivedQuantity, receivedPricePerUnit }] }
  // ต้องกรอกครบทุกบรรทัดของจุดนี้ · receivedQuantity ≥ 0 (0 = ไม่ได้ของ)
  // เขียนลง PO line (ค่าที่สั่งไม่ถูกทับ) · วัตถุดิบแทน/เพิ่ม จำกัดเฉพาะที่ซัพพลายเออร์ของ PO ขาย
  // บรรทัดเพิ่ม: addedAtReceipt=true, quantity=0, ผูก PO แรกของจุด · บันทึกซ้ำ = แทนบรรทัดที่เพิ่มของจุดนั้นทั้งชุด
  // ตั้ง stop.checkedAt · ไม่เปลี่ยน status ใบวิ่งรถ
  200: RunSheet

POST   /vehicle-run-sheets/{id}/record-receipt                    // in_progress → completed
  // ใช้ค่าที่บันทึกไว้ราย stop · ทุกจุดที่ยังมี PO ต้องมี checkedAt
  // ตั้ง receivedAt ให้ line บนใบนี้ · PO เป็น received เมื่อ line สุดท้ายของ PO ถูกรับ · ตั้ง completedAt
  200: RunSheet
  409: สถานะไม่ใช่ in_progress / ยังมีจุดที่ไม่ได้ตรวจ
```
⚠ D-10 โครงสร้างตารางผลรับของ (PO line กับ `run_sheet_receipt_line` ใน ERD)

---

## 7. Logistics — Delivery Sheets (ขาส่ง) ✅📝

ชนิดข้อมูลอ้างอิง: `DeliverySheet`, `DeliveryStop`, `DeliveryLoadLine` · สถานะที่เก็บ `draft | printed | cancelled` ส่วน `completed` คำนวณ:
ใบ printed ที่ทุกจุดเป็น done หรือ failed (ใบสายฝากขายต้องบันทึกของคืนแล้วด้วย) · จุด done เมื่อคำสั่งซื้อเป็น delivered หรือใบเข้าร้าน signed

### 7.1 List & candidates
```
GET    /delivery-sheets?deliveryDate=&vehicleId=&driverUserId=&status=draft|printed|completed|cancelled&sheetType=&page=&limit=
GET    /delivery-sheets/{id}              // + loadLines[], stops[] (stop มี status ที่คำนวณแล้ว)

GET    /delivery-sheets/candidates?deliveryDate=&sheetType=consignment_route|direct
  // direct → { customerOrders: confirmed, ไม่อยู่ในใบเปิด (draft/printed) อื่น }
  // consignment_route → { routes: สาย active ที่วิ่งวันนั้น + estimate (ถ้ามี) }
```

### 7.2 CRUD & workflow
```
POST   /delivery-sheets
  Body: { sheetType, deliveryDate, vehicleId, driverUserId,
          consignmentRouteId?,          // sheetType=consignment_route
          customerOrderIds?: [] }       // sheetType=direct ลำดับใน array = ลำดับจุดส่ง
  // sheetNumber = DS-yyyymmdd-NNN
  // route sheet: จุดส่ง = ร้าน active ในสายตามลำดับ · loadLines จาก estimate ที่ไม่ cancelled ของสาย+วันนั้น
  //   · สร้าง ConsignmentVisit (draft) ทุกจุด
  // direct: ผูก customerOrder.deliverySheetId
  201: DeliverySheet
  400: ไม่มีจุดส่ง / รถหรือคนขับไม่ถูกต้อง
  409: คำสั่งซื้ออยู่ในใบเปิดอื่น หรือไม่ใช่ confirmed

PUT    /delivery-sheets/{id}              // draft: { vehicleId?, driverUserId? } · printed: { driverUserId } เท่านั้น
  // เปลี่ยนคนขับ → ใบเข้าร้าน draft ของใบนี้เปลี่ยนตาม และแจ้งเตือนคนขับใหม่ถ้าพิมพ์แล้ว

// 🆕 D-19
POST   /delivery-sheets/{id}/stops        { customerOrderId } | { customerId }     // draft เท่านั้น
  409: พิมพ์แล้ว / ร้านซ้ำ / คำสั่งซื้ออยู่ใบอื่น
// 🆕 D-19
DELETE /delivery-sheets/{id}/stops/{stopId}                                        // draft · ปล่อยคำสั่งซื้อ/ยกเลิก visit
// 🆕 D-19
PUT    /delivery-sheets/{id}/stops/reorder  { stops: [{ id, sequence }] }          // draft

// 🆕 D-19
PUT    /delivery-sheets/{id}/load-lines   { lines: [{ finishedGoodId, loadedQuantity }] }
  // route sheet · ⚠ D-11 UI ให้แก้ได้ทั้ง draft และ printed

POST   /delivery-sheets/{id}/print        // draft → printed · แจ้งเตือน deliverysheet.ready
  400: ไม่มีจุดส่ง · 409: ไม่ใช่ draft

POST   /delivery-sheets/{id}/return       { lines: [{ finishedGoodId, returnedQuantity }] }
  // route sheet ที่ printed · ตั้ง returnRecordedAt · ผลต่าง loaded - ส่งร้าน - คืน เป็นคำเตือน ไม่บล็อก
  409: ไม่ใช่ consignment_route หรือไม่ใช่ printed

POST   /delivery-sheets/{id}/stops/{stopId}/fail   { reason }
  // เฉพาะใบ printed และจุด pending · คำสั่งซื้อกลับเป็นรอส่ง + ยกเลิก visit ที่ยังไม่ signed
  400: ไม่มีเหตุผล · 409: สถานะไม่ให้ทำ

POST   /delivery-sheets/{id}/cancel       { reason? }
  // draft/printed และไม่มีจุด done · ปล่อยคำสั่งซื้อ + ยกเลิก visit
  409: "ยกเลิกไม่ได้ เพราะมีจุดที่ส่งสำเร็จแล้ว"
```
ไม่มี endpoint "ทำจุดส่งสำเร็จ" เพราะสถานะ done คำนวณจากคำสั่งซื้อ/ใบเข้าร้าน

### 7.3 Day load & driver jobs
```
GET    /logistics/day-load?deliveryDate=&vehicleId=&driverUserId=
  // ใบวิ่งรถ/ใบส่งของอื่นของรถหรือคนขับเดียวกันในวันนั้น (ข้อมูลเตือน ไม่บล็อก)

GET    /me/jobs?date=                     // driver
  200: { runSheets: [], deliverySheets: [] }
  // ของตัวเอง ไม่รวม draft/cancelled เรียงตาม printedAt ใบที่จบแล้วอยู่ท้าย ไม่มีราคา
```

---

## 8. Sales — Consignment Routes & Estimates ✅📝

### 8.1 Consignment Routes (สายฝากขาย)
```
GET    /consignment-routes?isActive=&runsOn=&page=&limit=
GET    /consignment-routes/{id}           // + stops[] ordered
POST   /consignment-routes
  Body: { code, name, daysOfWeek: [1,2,3,4,5,6,7], stops: ["<customerId uuid>", ...] }   // ลำดับใน array = sequence, 1=จันทร์ ... 7=อาทิตย์ (D-27: stops = Guid[] ตามโค้ด+schema)
  409: duplicate code / ร้านซ้ำในสายนี้ / daysOfWeek ว่าง
PUT    /consignment-routes/{id}
  // ใช้แล้ว → deactivate แทน delete
```

### 8.2 Consignment Estimates (ยอดประเมินลงร้าน)
```
GET    /consignment-estimates?deliveryDate=&consignmentRouteId=&status=draft|confirmed|cancelled&page=&limit=
GET    /consignment-estimates/{id}        // + lines[] { customerId, finishedGoodId, suggestedQuantity, estimatedQuantity }

POST   /consignment-estimates             { deliveryDate, consignmentRouteId }
  // สร้างเป็น draft ไม่มี lines · estimateNumber = CE-yyyymmdd-NNN
  400: สายปิดใช้งาน / ไม่มีร้าน / "สาย {code} ไม่วิ่งวัน{dayName}"
  409: "สาย {code} มียอดประเมินวันที่นี้แล้ว" (สาย+วันซ้ำที่ไม่ cancelled)

// 🆕 D-19
GET    /consignment-estimates/suggest?consignmentRouteId=&customerId=&finishedGoodId=
  200: { suggestedQuantity }
  // ค่าเฉลี่ยยอดขายรายสัปดาห์ 4 สัปดาห์ล่าสุด / จำนวนวันที่สายวิ่งต่อสัปดาห์ - ของคงเหลือที่ร้าน ปัดขึ้น ไม่ต่ำกว่า 0
  // ไม่มีประวัติขาย = 0

// 🆕 D-19
PUT    /consignment-estimates/{id}        { lines: [{ customerId, finishedGoodId, estimatedQuantity }] }
  // แทนที่ทั้งชุด · server คำนวณ suggestedQuantity ของบรรทัดใหม่ คงค่าของบรรทัดเดิม
  409: cancelled หรือ "แก้ไม่ได้ ใบส่งของของสายนี้พิมพ์แล้ว"

POST   /consignment-estimates/{id}/confirm   // draft → confirmed ต้องมีอย่างน้อย 1 บรรทัด > 0
POST   /consignment-estimates/{id}/cancel
```

### 8.3 Production demand
```
GET    /production/demand?deliveryDate=
  200: { routes: [{ consignmentRoute, estimate, products: [{ finishedGoodId, estimatedTotal, productionOrders: [] }] }],
         orders: [{ customerOrder, productionOrders: [] }] }
```
การสร้างใบสั่งผลิตใช้ `POST /production-orders` (หัวข้อ 15.2) ครั้งละ 1 สินค้า

---

## 9. Sales — Customer Orders & Email Import ✅📝

### 9.1 Customer Orders (คำสั่งซื้อ)
ชนิดข้อมูลอ้างอิง: `CustomerOrder` ใน `src/features/sales/types.ts`
```
GET    /customer-orders?status=&channel=&customerId=&requestedDeliveryDate=&page=&limit=
GET    /customer-orders/{id}              // + lines[], deliveredLines[]

POST   /customer-orders                   // คีย์เอง/โทร/platform
  Body: { customerId, channel: phone|platform|manual, platformName?, platformOrderRef?,
          requestedDeliveryDate, lines: [{ finishedGoodId, quantity }] }
  201: CustomerOrder status=confirmed     // channel=email สร้างจาก email import เท่านั้น (draft)
  400: ไม่มีบรรทัด / quantity ≤ 0 / สินค้าซ้ำ / platform ไม่มีชื่อหรือเลขคำสั่งซื้อ
  409: (platformName, platformOrderRef) ซ้ำ ไม่สนตัวพิมพ์

PUT    /customer-orders/{id}              { requestedDeliveryDate?, lines: [{ id?, customerSku?, finishedGoodId?, quantity }] }
  // draft เท่านั้น
POST   /customer-orders/{id}/confirm      // draft → confirmed: มีบรรทัด, จับคู่สินค้าครบ, quantity > 0, สินค้าไม่ซ้ำ
POST   /customer-orders/{id}/deliver      // confirmed → delivered
  // ตัด LOT ที่ผลิตให้คำสั่งซื้อนี้ บันทึก deliveredLines { finishedGoodId, quantity, batchNumbers[] } ส่งได้น้อยกว่าที่สั่ง
  409: ยังไม่มีสินค้าที่ผลิตให้คำสั่งซื้อนี้
POST   /customer-orders/{id}/cancel       // ยังไม่ delivered
POST   /customer-orders/{id}/invoice      // ดูหัวข้อ 13
```

### 9.2 SKU mapping (customer รหัสสินค้า → FG)
```
GET    /customers/{id}/sku-maps
POST   /customers/{id}/sku-maps
  Body: { customerSku, finishedGoodId }
PUT    /customers/{id}/sku-maps/{customerSku}
DELETE /customers/{id}/sku-maps/{customerSku}
```

### 9.3 Email Import (นำเข้าจากอีเมล/ไฟล์) ⏳
```
GET    /email-imports?status=parsed|needs_review|failed&customerId=&page=&limit=
GET    /email-imports/{id}
POST   /email-imports/upload              // multipart { file, customerId? }
  201: EmailImport (status + issues[] + orderId)
  // จับคู่ลูกค้าจาก sender / importProfile · รหัสที่ไม่มีใน skuMap → needs_review

POST   /email-imports/{id}/create-order   { customerId }
  // import ที่ยังไม่มี orderId → สร้างคำสั่งซื้อ draft บรรทัดว่าง 1 บรรทัดให้พนักงานกรอก · import เป็น needs_review
  409: มีคำสั่งซื้อแล้ว
```
การอ่านกล่องอีเมลอัตโนมัติและการอ่านไฟล์จริงยังไม่ได้ออกแบบ (UI จำลอง) ⚠ D-12

---

## 10. Sales — Customers ✅📝

```
GET    /customers?search=&type=direct|consignment&country=&isActive=&page=&limit=
GET    /customers/{id}
POST   /customers
  Body: { code, name, nameEn?, type, chain?, gpPercent?, contactPerson, phone,
          email?, address, addressEn?, country?, isActive,
          importProfile?: { senderEmail, fileType: xlsx|csv|pdf, headerRow,
                            productColumn, quantityColumn, deliveryDateCell } }
  // importProfile เฉพาะ type=direct (ตรงกับ UI Customer.importProfile) ใน DB เก็บเป็นคอลัมน์แบน import_*
  // skuMap ไม่ส่งใน body นี้ ใช้ /customers/{id}/sku-maps (หัวข้อ 9.2) GET /customers/{id} คืน importProfile.skuMap รวมให้
PUT    /customers/{id}
DELETE /customers/{id}
```

---

## 11. Sales — Consignment Visits (ใบเข้าร้าน) ✅📝

```
GET    /consignment-visits?visitDate=&customerId=&status=draft|signed|cancelled&deliverySheetId=&driverUserId=&page=&limit=
GET    /consignment-visits/{id}           // + previousBalance[], counted[], spoiled[], delivered[]
POST   /consignment-visits                { customerId, visitDate, driverUserId }
  // visitNumber = VIS-yyyy-NNNN · previousBalance = snapshot ยอดคงเหลือร้าน
  409: ร้านมีใบ draft อยู่แล้ว (ไม่ใช้กฎนี้กับใบที่สร้างจากใบส่งของ)

// 🆕 D-19
POST   /consignment-visits/{id}/scan      { mode: counted|spoiled|delivered, code, quantity }   // code = barcode หรือ batchNumber
  // delivered: ต้องเป็น LOT สินค้า ที่ available ไม่ถูกจอง และไม่เกินคงเหลือ
  // counted/spoiled: ต้องอยู่ใน previousBalance และ counted+spoiled ไม่เกินยอดเดิม
  200: ConsignmentVisit
// 🆕 D-19
PUT    /consignment-visits/{id}/lines     { mode, batchNumber, quantity }       // แก้จำนวน, 0 = ลบ
POST   /consignment-visits/{id}/sign      { signedBy }                          // draft → signed
  // ตัดสต็อก LOT ตาม delivered · ยอดคงเหลือร้าน = counted + delivered
  400: ไม่มีชื่อผู้ลงนาม · 409: ไม่ใช่ draft / สต็อก LOT ไม่พอ
POST   /consignment-visits/{id}/cancel    // draft → cancelled
```
driver ใช้ได้เฉพาะใบของตัวเอง ⚠ D-13 (บันทึกสแกนทีละรายการ หรือส่งทั้งใบตอนลงชื่อ)

---

## 12. Sales — Sales Reports (ยอดขายจากร้าน) ✅📝

```
GET    /sales-reports?customerId=&status=pending|confirmed|invoiced&periodFrom=&periodTo=&page=&limit=
GET    /sales-reports/{id}                // + lines[] { finishedGoodId, reportedQuantity, confirmedQuantity }
POST   /sales-reports                     { customerId, periodFrom, periodTo, lines: [{ finishedGoodId, reportedQuantity }] }
  // reportNumber = SR-yyyy-NNNN · status=pending
PUT    /sales-reports/{id}                { note?, lines?: [{ finishedGoodId, confirmedQuantity }] }   // pending
POST   /sales-reports/{id}/confirm        // confirmedQuantity ที่ว่าง = reportedQuantity
POST   /sales-reports/{id}/invoice        // confirmed → invoiced (หัวข้อ 13)
```
เกณฑ์ส่วนต่างระหว่างยอดคาดกับยอดรายงาน (UI `tolerancePct` = 5) ยังไม่ตกลง ⚠ D-14

---

## 13. Sales — Invoices (ใบแจ้งหนี้) ✅📝

```
GET    /invoices?customerId=&source=customer_order|sales_report&status=issued|paid&issuedFrom=&issuedTo=&page=&limit=
GET    /invoices/{id}                     // + lines[] { finishedGoodId, quantity, unitPrice }
// 🆕 D-19
POST   /customer-orders/{id}/invoice      // confirmed|delivered และยังไม่มีใบ
  // delivered: จำนวนตาม deliveredLines · confirmed: min(สั่ง, ของที่พร้อม) ตัดบรรทัด 0
POST   /sales-reports/{id}/invoice        // จำนวนตาม confirmedQuantity ตัดบรรทัด 0
  // invoiceNumber = INV-yyyy-NNNN · dueDate = issuedAt + 30 วัน · status=issued
  201: Invoice · 409: ออกแล้ว / ไม่มีรายการให้ออก
POST   /invoices/{id}/record-payment      { paidAt? }       // issued → paid
```
ใบแจ้งหนี้สร้างจากคำสั่งซื้อหรือรายงานขายเท่านั้น · ⚠ D-15 ที่มาของ unitPrice และ GP ของฝากขาย **ห้ามเดา**

---

## 14. Sales — Consignment Performance (สรุปผลฝากขาย) ✅

```
GET    /sales/performance?periodFrom=&periodTo=&consignmentRouteId=
  200: { routes: [{ route, delivered, sold, spoiled, wastePct, rank }],
         settingsApplied: { wasteWarnPercent, wasteDangerPercent, wasteMinDelivered } }
```
คำนวณจากใบเข้าร้านที่ signed และรายงานขายที่ยืนยันแล้ว · กติกาคำนวณให้ยึด `src/features/sales/` ของ UI
(หน้า ConsignmentPerformancePage) รูปแบบ response ต้องยืนยันตอนทำใบงาน

---

## 15. Production (FR-PRD) ✅⏳ (AI planning ⏳)

### 15.1 Production Lines (ไลน์ผลิต)
```
GET    /production-lines?status=&page=&limit=
POST   /production-lines
  Body: { code, name, capacityPerHour, compatibleFinishedGoodIds: [id] }
PUT    /production-lines/{id}
POST   /production-lines/{id}/maintenance
  // → status=maintenance · notification productionLine.maintenance
POST   /production-lines/{id}/end-maintenance
  // → status=available
```

### 15.2 Production Orders (ใบสั่งผลิต)
ชนิดข้อมูลอ้างอิง: `ProductionOrder`, `FinishedGoodsBatch` ใน `src/features/production/types.ts`
```
GET    /production-orders?status=&productionLineId=&deliveryDate=&source=&page=&limit=
GET    /production-orders/{id}            // + rmAllocations[], actualRmUsed[]
POST   /production-orders
  Body: { source: customer_order|consignment_route|manual, customerOrderId?, customerId?,
          consignmentRouteId?, consignmentEstimateId?, deliveryDate?,
          finishedGoodId, quantity, productionLineId }
  // 1 ใบ = 1 สินค้า = 1 LOT · server ออก orderNumber PROD-yyyy-NNNN และ batchNumber BH-yyyy-NNNN
  // rmAllocations จาก BOM version ที่ active x quantity · จองวัตถุดิบ (allocated +=) · status=confirmed ⚠ D-16
  // แจ้งเตือน production_order.confirmed
  400: quantity ≤ 0 / ไลน์ไม่ available หรือผลิตสินค้านี้ไม่ได้
  409: วัตถุดิบไม่พอ details[] ต่อวัตถุดิบ (required, available)

POST   /production-orders/{id}/start      { operatorUserId }
  // confirmed → in_production · เบิกวัตถุดิบ (onHand -=, allocated -=) · เก็บ operatorName snapshot · startDate
// 🆕 D-19
PUT    /production-orders/{id}/monitoring { qcStatus?, defectsFound? }     // in_production
POST   /production-orders/{id}/complete
  Body: { actualQuantity, defectsFound, actualRmUsed: [{ rawMaterialId, quantity }] }
  // in_production → completed · onHand ปรับตามส่วนต่าง actual - allocated
  // yieldRate = round(actual/planned*100) · qcStatus ที่ยัง pending: defects > 0 → failed ไม่งั้น passed
  // สร้าง FinishedGoodsBatch: remainingQuantity=actual, reservedForOrderId=customerOrderId,
  //   barcode = batchNumber เปลี่ยน BH- เป็น FG-, status = depleted ถ้า 0, reserved ถ้าจอง, ไม่งั้น available
  // อายุ LOT 7 วัน ⚠ D-14
  200: { productionOrder, batch }
  400: actualQuantity < 0 · 409: ไม่ใช่ in_production
```

### 15.3 AI Production Planning (FLOW 4-5) ⏳ (target ห้ามทำ)
```
POST   /production-planning/run           { triggeredBy: manual|scheduled|event, runSheetId? }
POST   /production-plans/{id}/approve     { approvedLineIds: [] }
```

---

## 16. Inventory (FR-INV) 📝⏳

```
GET    /inventory/raw-materials?q=&stock=low|ok&page=&limit=
  200: { items: [{ rawMaterialId, onHand, allocated, available }], total, page, limit }
  // available = onHand - allocated · low = available ≤ rawMaterial.reorderPoint
// 🆕 D-19
GET    /inventory/raw-materials/{rawMaterialId}/movements
  200: [{ at, productionOrderId, orderNumber, kind: reserve|issue|adjust, onHandChange, allocatedChange }]

GET    /inventory/finished-goods/{finishedGoodId}/batches
  200: FinishedGoodsBatch[]
```
⚠ D-17 การรับวัตถุดิบจากใบวิ่งรถเข้าสต็อกยังไม่ได้ออกแบบ (หน่วยซัพพลายเออร์ → หน่วยฐาน, บรรทัดแทน)

---

## 17. System Settings (FR-SET) ✅

```
GET    /settings
  200: SystemSetting[]                    // key, group, value, defaultValue, unit, min, max

PUT    /settings                          // admin only
  Body: { values: { [key]: number } }
  // validate ranges + wasteDangerPercent > wasteWarnPercent
  // บันทึก AuditLog ต่อค่าที่เปลี่ยนจริง ( entityType=SystemSetting )
  200: SystemSetting[]
  400: ค่าเกินช่วง / cross-rule ผิด

// LINE OA settings (admin only) 📝
GET    /settings/line                     // secrets คืนแบบ masked เท่านั้น
PUT    /settings/line
  Body: { enabled, messagingChannelId, messagingChannelSecret?,   // empty = keep current
          messagingAccessToken?, loginChannelId, loginChannelSecret?,
          basicId, appBaseUrl }
POST   /settings/line/test                // push test ไปหา LINE ของ admin ที่กด (ต้อง linked แล้ว)
```

---

## 18. Audit Log (FR-AUD) 📝

```
GET    /audit-logs?from=&to=&actorUserId=&action=&entityType=&entityId=&q=&page=&limit=
  200: { items: AuditLog[] (ไม่มี changes), total }

GET    /audit-logs/{id}
  200: AuditLog (มี changes[])

GET    /audit-logs/export?...             // same filters → CSV · ตัวการ export ถูกบันทึก action=export
```

---

## 19. Notifications (FR-NTF) 📝

ชนิดข้อมูลอ้างอิง: `src/features/notifications/types.ts` · เหตุการณ์: `runsheet.ready`, `deliverysheet.ready`,
`production_order.confirmed`, `production_line.maintenance` · ผู้รับตาม SPEC §3.8 · `dedupeKey` unique

### 19.1 In-app (ทุก user — inbox ตัวเอง)
```
GET    /notifications?tab=all|unread&page=&limit=20            // ⚠ D-18
  200: { items: [{ id, eventType, title, body, linkPath, createdAt, read }], total, page, limit, unreadCount }
  // id = id ของรายการในกล่อง (recipient) ใหม่สุดก่อน
POST   /notifications/{id}/read
POST   /notifications/read-all
```

### 19.2 LINE deliveries (admin only)
```
GET    /line-deliveries?status=pending|sending|sent|failed|skipped&eventType=&userId=&from=&to=&page=&limit=
GET    /line-deliveries/summary?from=&to=
  200: { sent, failed, skipped, pending }
GET    /line-deliveries/{id}              // + notification, ผู้รับ, attempts[]
POST   /line-deliveries/{id}/resend       // เฉพาะ failed → delivery ใหม่ (resentFromDeliveryId, resentByUserId)
```

### 19.3 LINE webhook (เรียกโดย LINE)
```
POST   /line/webhook                     // ตรวจ X-Line-Signature
  // follow → lineStatus=linked · unfollow → blocked
```

---

## 20. ภาคผนวก

### 20.1 สรุป endpoint ต่อโมดูล (นับ)
| กลุ่ม | endpoint | mock ✅ | 📝 | ⏳ |
|---|---|---|---|---|
| Auth & Users | 16 | 0 | 16 | 0 |
| Catalog (cat/family/rm/fg/bom) | 24 | 18 | 6 | 0 |
| Procurement (plan/po) | 16 | 12 | 2 | 2 |
| Suppliers (+routes) | 14 | 10 | 4 | 0 |
| Vehicles & vehicle routes | 13 | 13 | 0 | 0 |
| Run sheets | 10 | 8 | 0 | 2 |
| Delivery sheets | 13 | 10 | 3 | 0 |
| Consignment routes & estimates | 10 | 8 | 2 | 0 |
| Customer orders & import | 14 | 10 | 4 | 0 |
| Customers | 5 | 5 | 0 | 0 |
| Consignment visits | 5 | 4 | 1 | 0 |
| Sales reports | 5 | 4 | 1 | 0 |
| Invoices | 5 | 4 | 1 | 0 |
| Consignment performance | 1 | 1 | 0 | 0 |
| Production | 14 | 10 | 0 | 4 |
| Inventory | 7 | 0 | 4 | 3 |
| Settings | 5 | 2 | 3 | 0 |
| Audit log | 3 | 0 | 3 | 0 |
| Notifications | 9 | 0 | 9 | 0 |
| **รวม** | **~193** | **~119** | **~59** | **~13** |

(ตัวเลขโดยประมาณ — ใช้เป็น backlog ตอนย้าย mock → backend)

### 20.2 ความสัมพันธ์ endpoint ↔ FR
แต่ละกลุ่มข้างบนผูกกับ `FR-XXX-NN` ใน `SRS.md` — ดู section ที่เกี่ยวข้อง:
- §1 → FR-AUTH · §2 → FR-CAT · §3-4 → FR-PROC · §5-7 → FR-LOG-P/R/D + FR-DRV
- §8-14 → FR-SAL + FR-BILL · §15-16 → FR-PRD + FR-INV
- §17 → FR-SET · §18 → FR-AUD · §19 → FR-NTF

### 20.3 สิ่งที่ยังขาด/ควรเพิ่มเมื่อมี backend จริง
- **Rate limiting** — ยังไม่กำหนด (ควรเพิ่มที่ auth + import)
- **Idempotency key** สำหรับ POST ที่มี side effect (generate PO, generate run sheet, print)
- **Optimistic concurrency** — ETag / version field สำหรับ PUT ที่แก้พร้อมกันได้ (estimate, plan)
- **File upload limit/type** สำหรับ email import (size, MIME)
- **Webhook retry policy ของ LINE** — ระบุ timeout + retry ที่ client (ฝั่ง server ดู FR-NTF-09/10)
