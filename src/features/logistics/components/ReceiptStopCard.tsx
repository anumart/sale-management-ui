import { IconCheck, IconEdit, IconPhone, IconPlus, IconTrash } from '@/components/icons'
import { Button, Select, StatusPill, TextArea, TextField, type SelectOption } from '@/components/ui'
import { cn } from '@/lib/cn'
import { baht, differsFromOrder, lineErrors, receivedAmount, type DraftLine } from '../receiptDraft'
import { supplierUnitFor } from '../stopLines'
import type { PickupPoint } from '../types'
import { varianceLabel, varianceTone } from '../utils'

export interface ReceiptStopCardProps {
  id: string
  sequence: number
  point: PickupPoint | undefined
  lines: DraftLine[]
  notes: string
  /** Saved and not edited since */
  checked: boolean
  /** Edited since the last save */
  edited: boolean
  /** A checked stop shows only its summary until reopened */
  collapsed: boolean
  showErrors: boolean
  poNumberOf: (poId: string) => string
  materialName: (rawMaterialId: string) => string
  materialOptions: (line: DraftLine) => SelectOption[]
  onMaterial: (line: DraftLine, rawMaterialId: string) => void
  onPatch: (key: string, patch: Partial<DraftLine>) => void
  onRemove: (key: string) => void
  onAdd: () => void
  onNotes: (value: string) => void
  onSave: () => void
  onReopen: () => void
}

/** Label shown above a field only when the rows are stacked (the column headings are gone then). */
const FieldCaption = ({ children }: { children: string }) => (
  <span aria-hidden="true" className="entry-caption mb-1 text-xs text-muted">
    {children}
  </span>
)

/** One pickup point of a goods receipt: who, what was ordered next to what arrived, and its own save (DESIGN.md §4.8). */
export function ReceiptStopCard({
  id,
  sequence,
  point,
  lines,
  notes,
  checked,
  edited,
  collapsed,
  showErrors,
  poNumberOf,
  materialName,
  materialOptions,
  onMaterial,
  onPatch,
  onRemove,
  onAdd,
  onNotes,
  onSave,
  onReopen,
}: ReceiptStopCardProps) {
  const differences = lines.filter(differsFromOrder).length
  const invalid = showErrors && lines.some((l) => Object.values(lineErrors(l)).some(Boolean))

  return (
    <section id={id} aria-label={point?.supplierName} className="min-w-0 rounded-card border border-glass-edge bg-surface shadow-card">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-5 py-4 max-sm:px-4">
        <span
          aria-hidden="true"
          className={cn('grid size-9 shrink-0 place-items-center rounded-xl font-semibold', checked ? 'bg-success-bg text-success-fg' : 'bg-fill')}
        >
          {checked ? <IconCheck className="size-5" /> : sequence}
        </span>
        <div className="min-w-0 flex-1 basis-48 max-sm:basis-[calc(100%-3rem)]">
          <h2 className="text-lg font-semibold">{point?.supplierName}</h2>
          <p className="text-sm text-muted">
            {point?.routeName} · {point?.location} · {point?.contactPerson}
          </p>
        </div>
        {point?.phone && (
          <a
            href={`tel:${point.phone}`}
            aria-label={`โทรหา ${point.contactPerson} ${point.phone}`}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-control font-semibold whitespace-nowrap hover:bg-fill max-sm:size-10 max-sm:justify-center max-sm:px-0"
          >
            <IconPhone className="size-4.5" />
            <span className="max-sm:hidden">{point.phone}</span>
          </a>
        )}
        <StatusPill tone={checked ? 'success' : 'warning'}>{checked ? 'ตรวจแล้ว' : edited ? 'แก้ไขแล้ว ยังไม่บันทึก' : 'ยังไม่ตรวจ'}</StatusPill>
        {collapsed && (
          <Button variant="outline" size="sm" round onClick={onReopen}>
            <IconEdit />
            แก้ไข
          </Button>
        )}
      </header>

      {collapsed ? (
        <p className="flex flex-wrap gap-x-5 gap-y-1 pr-5 pb-4 pl-17 text-control text-muted max-sm:pl-4">
          <span>{lines.length} รายการ</span>
          <span>
            ยอดรับ <b className="font-semibold text-ink tabular-nums">{baht(lines.reduce((sum, l) => sum + receivedAmount(l), 0))}</b>
          </span>
          <span>{differences > 0 ? `ต่างจากใบสั่งซื้อ ${differences} รายการ` : 'ตรงตามใบสั่งซื้อ'}</span>
        </p>
      ) : (
        <>
          <div className="entry-lines border-t border-line">
            <div aria-hidden="true" className="entry-head border-b border-line px-5 py-2.5 text-sm font-semibold text-muted">
              <span>สั่ง</span>
              <span>วัตถุดิบที่รับ</span>
              <span>รับจริง</span>
              <span>ราคา / หน่วย</span>
              <span className="entry-head-total text-right">ยอดรับ</span>
              <span>ส่วนต่าง</span>
              <span />
            </div>
            <ul>
              {lines.map((l) => {
                const added = l.lineIndex === null
                const errors: Partial<ReturnType<typeof lineErrors>> = showErrors ? lineErrors(l) : {}
                const substituted = !added && l.rawMaterialId !== l.orderedRawMaterialId
                const unit = l.rawMaterialId ? supplierUnitFor(l.supplierId, l.rawMaterialId) : ''
                const name = l.rawMaterialId ? materialName(l.rawMaterialId) : 'รายการที่เพิ่ม'
                return (
                  <li key={l.key} className={cn('entry-row border-b border-line px-5 py-3 last:border-b-0 max-sm:px-4', added && 'bg-info-bg/40')}>
                    <div className="entry-order min-w-0">
                      <p className="font-semibold">{added ? 'นอกใบสั่งซื้อ' : materialName(l.orderedRawMaterialId)}</p>
                      <p className="text-sm text-muted tabular-nums">
                        {!added && `${l.orderedQuantity.toLocaleString()} ${supplierUnitFor(l.supplierId, l.orderedRawMaterialId)} · `}
                        {poNumberOf(l.poId)}
                      </p>
                    </div>
                    <div className="entry-material min-w-0">
                      <Select
                        aria-label="วัตถุดิบที่รับ"
                        placeholder="เลือกวัตถุดิบ"
                        value={l.rawMaterialId}
                        options={materialOptions(l)}
                        onChange={(value) => onMaterial(l, value)}
                        error={errors.material}
                        className="px-3"
                      />
                      {substituted && <p className="mt-1 text-sm font-semibold text-warning-fg">แทน {materialName(l.orderedRawMaterialId)}</p>}
                    </div>
                    <div className="entry-qty min-w-0">
                      <FieldCaption>รับจริง</FieldCaption>
                      <TextField
                        type="number"
                        inputMode="decimal"
                        min={0}
                        aria-label={`จำนวน ${name} ที่รับจริง`}
                        value={l.qty}
                        onChange={(e) => onPatch(l.key, { qty: e.target.value })}
                        error={errors.qty}
                        className="px-3 text-right tabular-nums"
                      />
                      {unit && <p className="mt-1 text-xs text-muted">{unit}</p>}
                    </div>
                    <div className="entry-price min-w-0">
                      <FieldCaption>ราคา / หน่วย</FieldCaption>
                      <TextField
                        type="number"
                        inputMode="decimal"
                        min={0}
                        aria-label={`ราคาต่อหน่วย ${name}`}
                        value={l.price}
                        onChange={(e) => onPatch(l.key, { price: e.target.value })}
                        error={errors.price}
                        className="px-3 text-right tabular-nums"
                      />
                      <p className="mt-1 text-xs text-muted">บาท</p>
                    </div>
                    <p className="entry-total font-semibold tabular-nums">
                      <span className="entry-total-caption font-normal text-muted">ยอดรับ </span>
                      {baht(receivedAmount(l))}
                    </p>
                    <div className="entry-diff">
                      {added ? (
                        <StatusPill tone="info">เพิ่มตอนรับ</StatusPill>
                      ) : (
                        <StatusPill tone={varianceTone(l.orderedQuantity, l.qty === '' ? null : Number(l.qty))}>
                          {varianceLabel(l.orderedQuantity, l.qty === '' ? null : Number(l.qty))}
                        </StatusPill>
                      )}
                    </div>
                    <div className="entry-remove">
                      {added && (
                        <Button size="sm" variant="danger" iconOnly outlined round tooltip="ลบรายการ" onClick={() => onRemove(l.key)}>
                          <IconTrash />
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex flex-col items-start gap-3 border-t border-line px-5 py-4 max-sm:px-4">
            <Button variant="ghost" size="sm" round className="border border-dashed border-line-strong" onClick={onAdd}>
              <IconPlus />
              เพิ่มรายการนอกใบสั่งซื้อ
            </Button>
            <TextArea
              label="หมายเหตุ (ไม่บังคับ)"
              placeholder="เช่น ดอกไม้เสียหายระหว่างขนขึ้นรถ ซัพพลายเออร์มีของน้อยกว่าที่แจ้ง..."
              value={notes}
              onChange={(e) => onNotes(e.target.value)}
              containerClassName="self-stretch"
              className="h-16"
            />
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-3 rounded-b-card border-t border-line bg-fill px-5 py-3 max-sm:px-4">
            {invalid && (
              <p role="alert" className="mr-auto text-control font-semibold text-danger-fg max-sm:basis-full">
                กรอกวัตถุดิบ จำนวน และราคาให้ครบทุกรายการก่อนบันทึก
              </p>
            )}
            <Button round variant={checked ? 'outline' : 'primary'} className="max-sm:flex-1" onClick={onSave}>
              {checked ? 'บันทึกจุดนี้อีกครั้ง' : 'บันทึกจุดนี้'}
            </Button>
          </footer>
        </>
      )}
    </section>
  )
}
