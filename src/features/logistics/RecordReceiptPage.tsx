import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconTruck } from '@/components/icons'
import { Button, Card, SectionHeading, SummaryBar } from '@/components/ui'
import { useCatalogStore } from '@/features/catalog/store'
import { supplierRawMaterials } from '@/features/procurement/mockData'
import { useProcurementStore } from '@/features/procurement/store'
import { formatDateTime } from '@/lib/format'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { ReceiptStopCard } from './components/ReceiptStopCard'
import { pickupPointById } from './mockData'
import { baht, hasLineErrors, orderedAmount, receivedAmount, type DraftLine } from './receiptDraft'
import { useLogisticsStore, vehicleById, vehicleRouteById, type ReceiptLineInput } from './store'
import { activeStops, stopLines } from './stopLines'

export interface RecordReceiptPageProps {
  runSheetId: string
}

interface StopDraft {
  receivedNotes: string
  lines: DraftLine[]
}

let addedSeq = 0

const without = (set: Set<string>, value: string) => new Set([...set].filter((v) => v !== value))

const toInputs = (lines: DraftLine[], strict: boolean): ReceiptLineInput[] =>
  lines.map((l) => {
    const qty = l.qty === '' || Number.isNaN(Number(l.qty)) ? null : Number(l.qty)
    const price = l.price === '' || Number.isNaN(Number(l.price)) ? null : Number(l.price)
    return { poId: l.poId, lineIndex: l.lineIndex, rawMaterialId: l.rawMaterialId, quantity: strict ? (qty ?? 0) : qty, pricePerUnit: strict ? (price ?? 0) : price }
  })

export function RecordReceiptPage({ runSheetId }: RecordReceiptPageProps) {
  const navigate = useNavigate()
  const runSheet = useLogisticsStore((s) => s.runSheets.find((rs) => rs.id === runSheetId))
  const startReceipt = useLogisticsStore((s) => s.startReceipt)
  const saveStopReceipt = useLogisticsStore((s) => s.saveStopReceipt)
  const recordReceipt = useLogisticsStore((s) => s.recordReceipt)
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders)
  const rawMaterials = useCatalogStore((s) => s.rawMaterials)
  const [submitted, setSubmitted] = useState(false)
  /** Stops edited since they were last saved — they count as not checked until saved again */
  const [dirty, setDirty] = useState<Set<string>>(new Set())
  const [stopSubmitted, setStopSubmitted] = useState<Set<string>>(new Set())
  /** Checked stops the user opened again; the other checked stops show only their summary */
  const [reopened, setReopened] = useState<Set<string>>(new Set())

  // Received values start from what was ordered (or from a saved draft), so staff only touch what differs
  const [drafts, setDrafts] = useState<Record<string, StopDraft>>(() => {
    const initial: Record<string, StopDraft> = {}
    for (const stop of runSheet?.stops ?? []) {
      initial[stop.id] = {
        receivedNotes: stop.receivedNotes,
        lines: stopLines(stop, purchaseOrders).map((l) => ({
          key: l.key,
          poId: l.poId,
          lineIndex: l.addedAtReceipt ? null : l.lineIndex,
          supplierId: l.supplierId,
          orderedRawMaterialId: l.orderedRawMaterialId,
          orderedQuantity: l.orderedQuantity,
          orderedPrice: l.pricePerUnit,
          rawMaterialId: l.receivedRawMaterialId,
          qty: String(l.actualReceivedQuantity ?? l.orderedQuantity),
          price: String(l.receivedPricePerUnit ?? l.pricePerUnit),
        })),
      }
    }
    return initial
  })

  if (!runSheet) {
    return (
      <>
        <PageHeading section="ขนส่ง" parent={{ label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }} title="บันทึกรับของ" />
        <Card>
          <p className="text-muted">ไม่พบใบวิ่งรถ</p>
        </Card>
      </>
    )
  }

  if (runSheet.status === 'draft') {
    return (
      <>
        <PageHeading section="ขนส่ง" parent={{ label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }} title="บันทึกรับของ" subtitle={runSheet.runSheetNumber} />
        <Card>
          <p className="mb-4 text-muted">ต้องพิมพ์ใบวิ่งรถก่อนจึงจะบันทึกรับของได้</p>
          <Button variant="outline" onClick={() => navigate({ to: '/logistics/run-sheets/$runSheetId', params: { runSheetId } })}>
            กลับไปที่ใบวิ่งรถ
          </Button>
        </Card>
      </>
    )
  }

  if (runSheet.status === 'printed') {
    return (
      <>
        <PageHeading section="ขนส่ง" parent={{ label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }} title="บันทึกรับของ" subtitle={runSheet.runSheetNumber} />
        <Card>
          <p className="mb-4 text-muted">ใบวิ่งรถนี้ยังอยู่ระหว่างไปรับของ ยืนยันว่าคนขับกลับมาแล้วเพื่อเริ่มบันทึกรับของ</p>
          <div className="flex flex-wrap gap-2 max-sm:[&>button]:w-full">
            <Button onClick={() => startReceipt(runSheet.id)}>
              <IconTruck />
              คนขับกลับมาแล้ว — เริ่มบันทึกรับของ
            </Button>
            <Button variant="outline" onClick={() => navigate({ to: '/logistics/run-sheets/$runSheetId', params: { runSheetId } })}>
              กลับไปที่ใบวิ่งรถ
            </Button>
          </div>
        </Card>
      </>
    )
  }

  if (runSheet.status === 'completed') {
    return (
      <>
        <PageHeading section="ขนส่ง" parent={{ label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }} title="บันทึกรับของ" subtitle={runSheet.runSheetNumber} />
        <Card>
          <p className="mb-4 text-muted">บันทึกรับของของใบวิ่งรถนี้ยืนยันไปแล้ว</p>
          <Button variant="outline" onClick={() => navigate({ to: '/logistics/run-sheets/$runSheetId', params: { runSheetId } })}>
            ดูใบวิ่งรถ
          </Button>
        </Card>
      </>
    )
  }

  const vehicle = vehicleById(runSheet.vehicleId)
  const route = vehicleRouteById(runSheet.vehicleRouteId)
  const stops = activeStops(runSheet.stops, purchaseOrders)
  /** Only what this PO's supplier sells; the ordered material stays selectable even if the offer was removed since. */
  const materialOptionsFor = (l: DraftLine) => {
    const ids = new Set(supplierRawMaterials.filter((o) => o.supplierId === l.supplierId).map((o) => o.rawMaterialId))
    if (l.orderedRawMaterialId) ids.add(l.orderedRawMaterialId)
    if (l.rawMaterialId) ids.add(l.rawMaterialId)
    return rawMaterials.filter((rm) => ids.has(rm.id)).map((rm) => ({ value: rm.id, label: rm.nameTh }))
  }
  const materialName = (id: string) => rawMaterials.find((rm) => rm.id === id)?.nameTh ?? id

  const markDirty = (stopId: string) => setDirty((s) => new Set(s).add(stopId))

  const patchLine = (stopId: string, key: string, patch: Partial<DraftLine>) => {
    markDirty(stopId)
    setDrafts((d) => ({ ...d, [stopId]: { ...d[stopId], lines: d[stopId].lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) } }))
  }

  /** Picking another material = the driver bought a substitute; its price starts from the supplier's catalogue price when there is one. */
  const changeMaterial = (stopId: string, line: DraftLine, rawMaterialId: string) => {
    const offer = supplierRawMaterials.find((o) => o.supplierId === line.supplierId && o.rawMaterialId === rawMaterialId)
    patchLine(stopId, line.key, { rawMaterialId, price: rawMaterialId === line.orderedRawMaterialId ? String(line.orderedPrice) : String(offer?.pricePerSupplierUnit ?? '') })
  }

  const addLine = (stopId: string) => {
    const stop = stops.find((s) => s.id === stopId)
    const po = purchaseOrders.find((p) => p.id === stop?.purchaseOrderIds.find((id) => purchaseOrders.find((x) => x.id === id)?.status === 'ordered'))
    if (!po) return
    const line: DraftLine = {
      key: `added-${++addedSeq}`,
      poId: po.id,
      lineIndex: null,
      supplierId: po.supplierId,
      orderedRawMaterialId: '',
      orderedQuantity: 0,
      orderedPrice: 0,
      rawMaterialId: '',
      qty: '',
      price: '',
    }
    markDirty(stopId)
    setDrafts((d) => ({ ...d, [stopId]: { ...d[stopId], lines: [...d[stopId].lines, line] } }))
  }

  const removeLine = (stopId: string, key: string) => {
    markDirty(stopId)
    setDrafts((d) => ({ ...d, [stopId]: { ...d[stopId], lines: d[stopId].lines.filter((l) => l.key !== key) } }))
  }
  const setNotes = (stopId: string, value: string) => {
    markDirty(stopId)
    setDrafts((d) => ({ ...d, [stopId]: { ...d[stopId], receivedNotes: value } }))
  }

  const allLines = stops.flatMap((s) => drafts[s.id]?.lines ?? [])
  const hasErrors = allLines.some(hasLineErrors)

  const totalOrdered = allLines.reduce((sum, l) => sum + orderedAmount(l), 0)
  const totalReceived = allLines.reduce((sum, l) => sum + receivedAmount(l), 0)
  const difference = Math.round(totalReceived - totalOrdered)
  const variancePct = totalOrdered > 0 ? Math.round(((totalReceived - totalOrdered) / totalOrdered) * 100) : 0

  const stopInput = (stopId: string) => ({ stopId, receivedNotes: drafts[stopId]?.receivedNotes ?? '', lines: toInputs(drafts[stopId]?.lines ?? [], true) })
  const stopHasErrors = (stopId: string) => (drafts[stopId]?.lines ?? []).some(hasLineErrors)
  const isChecked = (stop: { id: string; checkedAt: string | null }) => stop.checkedAt !== null && !dirty.has(stop.id)
  const uncheckedCount = stops.filter((s) => !isChecked(s)).length

  const handleSaveStop = (stopId: string, label: string) => {
    setStopSubmitted((s) => new Set(s).add(stopId))
    if (stopHasErrors(stopId)) {
      // The card says what is wrong; take the user to the first field that needs it
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`#stop-${stopId} [aria-invalid="true"]`)?.focus())
      return
    }
    saveStopReceipt(runSheet.id, stopInput(stopId))
    setDirty((s) => without(s, stopId))
    setReopened((s) => without(s, stopId))
    setStopSubmitted((s) => without(s, stopId))
    toast.success(`บันทึก ${label} แล้ว`)
  }

  const handleConfirm = async () => {
    setSubmitted(true)
    if (uncheckedCount > 0) {
      toast.error(`ยังตรวจไม่ครบ เหลืออีก ${uncheckedCount} จุดจอด กด "บันทึกจุดนี้" ที่แต่ละจุดก่อนยืนยัน`)
      return
    }
    if (hasErrors) {
      toast.error('กรอกวัตถุดิบ จำนวน และราคาที่รับจริงให้ครบทุกรายการก่อนยืนยัน')
      return
    }

    const ok = await confirm({
      title: 'บันทึกรับของ?',
      message: `ระบบจะปิด ${runSheet.runSheetNumber} และบันทึกรับของทั้ง ${stops.length} จุดจอด รายการของใบสั่งซื้อในใบวิ่งรถนี้จะถูกบันทึกเป็นรับแล้ว (ใบสั่งซื้อที่รับครบทุกรายการจะเป็น "รับของแล้ว") ไม่สามารถย้อนกลับได้`,
      confirmLabel: 'บันทึกรับของ',
      tone: 'primary',
    })
    if (!ok) return

    recordReceipt(runSheet.id, stops.map((s) => stopInput(s.id)))
    toast.success(`บันทึกรับของแล้ว ส่วนต่าง ${variancePct > 0 ? '+' : ''}${variancePct}%`)
    navigate({ to: '/logistics/run-sheets/$runSheetId', params: { runSheetId: runSheet.id } })
  }

  const subtitle = [runSheet.runSheetNumber, [vehicle?.code, vehicle?.driverName].filter(Boolean).join(' '), route?.routeName, formatDateTime(runSheet.runDate)]
    .filter(Boolean)
    .join(' · ')
  const differenceText =
    difference === 0 ? (
      baht(0)
    ) : (
      <>
        {difference > 0 ? '+' : '−'}
        {baht(Math.abs(difference))}
        <span className="max-sm:hidden">
          {' '}
          ({variancePct > 0 ? '+' : ''}
          {variancePct}%)
        </span>
      </>
    )

  return (
    <>
      <PageHeading hideTitle section="ขนส่ง" parent={{ label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }} title="บันทึกรับของ" />
      <SectionHeading as="h1" title="บันทึกรับของ" subtitle={subtitle} />

      <div className="flex flex-col gap-4">
        {stops.length === 0 && (
          <Card>
            <p className="text-muted">ไม่เหลือใบสั่งซื้อในใบวิ่งรถนี้ (ถูกยกเลิกทั้งหมด)</p>
          </Card>
        )}
        {stops.map((stop) => {
          const point = pickupPointById(stop.pickupPointId)
          const draft = drafts[stop.id]
          const checked = isChecked(stop)
          const showErrors = submitted || stopSubmitted.has(stop.id)
          return (
            <ReceiptStopCard
              key={stop.id}
              id={`stop-${stop.id}`}
              sequence={stop.sequence}
              point={point}
              lines={draft?.lines ?? []}
              notes={draft?.receivedNotes ?? ''}
              checked={checked}
              edited={dirty.has(stop.id)}
              collapsed={checked && !reopened.has(stop.id) && !(showErrors && stopHasErrors(stop.id))}
              showErrors={showErrors}
              poNumberOf={(poId) => purchaseOrders.find((p) => p.id === poId)?.poNumber ?? ''}
              materialName={materialName}
              materialOptions={materialOptionsFor}
              onMaterial={(line, rawMaterialId) => changeMaterial(stop.id, line, rawMaterialId)}
              onPatch={(key, patch) => patchLine(stop.id, key, patch)}
              onRemove={(key) => removeLine(stop.id, key)}
              onAdd={() => addLine(stop.id)}
              onNotes={(value) => setNotes(stop.id, value)}
              onSave={() => handleSaveStop(stop.id, point?.supplierName ?? 'จุดจอด')}
              onReopen={() => setReopened((s) => new Set(s).add(stop.id))}
            />
          )
        })}

        <SummaryBar
          progress={{ label: 'ตรวจแล้ว', done: stops.length - uncheckedCount, total: stops.length, unit: 'จุด' }}
          totals={[
            { label: 'ยอดสั่ง', value: baht(totalOrdered), hideOnPhone: true },
            { label: 'ยอดรับ', value: baht(totalReceived) },
            { label: 'ส่วนต่าง', value: differenceText, tone: difference < 0 ? 'danger' : difference > 0 ? 'warning' : undefined },
          ]}
          actionLabel="ยืนยันและปิดใบวิ่งรถ"
          shortActionLabel="ยืนยัน"
          onAction={handleConfirm}
          blocked={uncheckedCount > 0}
          disabled={stops.length === 0}
        />
      </div>
    </>
  )
}
