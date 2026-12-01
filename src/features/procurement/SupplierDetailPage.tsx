import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconBuilding, IconClose, IconEdit, IconMessage, IconPhone, IconPlus, IconPower, IconTrash, IconUsers } from '@/components/icons'
import { Alert, Button, Card, EmptyState, SectionHeading, StatusPill } from '@/components/ui'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddSupplierModal } from './AddSupplierModal'
import { AddSupplierRouteModal } from './AddSupplierRouteModal'
import { rawMaterialById } from './mockData'
import { PickupPointCard } from './PickupPointCard'
import { useProcurementStore } from './store'
import { SupplierMaterialModal } from './SupplierMaterialModal'
import { SupplierMaterials } from './SupplierMaterials'
import type { Supplier, SupplierRawMaterial, SupplierRoute } from './types'
import { pickupPointDeleteBlocker, supplierDeleteBlocker } from './usage'
import { supplierTypeLabel } from './utils'

export interface SupplierDetailPageProps {
  supplierId: string
}

const parent = { label: 'ซัพพลายเออร์', to: '/procurement/suppliers' }

const contactLink =
  'flex h-11 flex-1 items-center justify-center gap-2 rounded-control border border-field-edge bg-field px-4 text-control font-semibold whitespace-nowrap transition-colors hover:border-field-edge-active [&>svg]:size-[1.125rem]'

/** Side card: who to talk to and the supplier's registration details. */
function SupplierContact({ supplier }: { supplier: Supplier }) {
  const company = supplier.supplierType === 'company'
  const details = [
    { label: 'โทรศัพท์', value: supplier.phone },
    { label: 'อีเมล', value: supplier.email },
    { label: 'เลขประจำตัวผู้เสียภาษี', value: supplier.taxId },
    { label: 'สาขา', value: company ? (supplier.branchCode === '00000' ? 'สำนักงานใหญ่' : supplier.branchCode) : undefined },
    { label: 'ที่อยู่', value: supplier.address },
  ].filter((d) => d.value)

  return (
    <aside aria-label="ข้อมูลติดต่อ" className="min-w-0 flex-[1_1_17rem] rounded-card glass px-5 pt-5 pb-2 shadow-card">
      <p className="text-sm font-semibold text-muted">{company ? 'ผู้ติดต่อ' : 'เจ้าของ'}</p>
      <h2 className="text-xl font-bold">{supplier.contactPerson}</h2>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <a href={`tel:${supplier.phone}`} className={contactLink}>
          <IconPhone />
          โทร
        </a>
        {supplier.email && (
          <a href={`mailto:${supplier.email}`} className={contactLink}>
            <IconMessage />
            อีเมล
          </a>
        )}
      </div>
      {/* Two columns while the card spans the page under the content (tablet) */}
      <dl className="mt-5 sm:max-nav:grid sm:max-nav:grid-cols-2 sm:max-nav:gap-x-6">
        {details.map((d) => (
          <div key={d.label} className="border-t border-line py-3">
            <dt className="text-sm text-muted">{d.label}</dt>
            <dd className="mt-0.5 font-semibold wrap-anywhere tabular-nums">{d.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}

export function SupplierDetailPage({ supplierId }: SupplierDetailPageProps) {
  const supplier = useProcurementStore((s) => s.suppliers.find((sup) => sup.id === supplierId))
  const allSupplierRoutes = useProcurementStore((s) => s.supplierRoutes)
  const routes = allSupplierRoutes.filter((r) => r.supplierId === supplierId)
  const toggleSupplierStatus = useProcurementStore((s) => s.toggleSupplierStatus)
  const toggleSupplierRouteStatus = useProcurementStore((s) => s.toggleSupplierRouteStatus)
  const deleteSupplier = useProcurementStore((s) => s.deleteSupplier)
  const deleteSupplierRoute = useProcurementStore((s) => s.deleteSupplierRoute)
  const deleteSupplierMaterial = useProcurementStore((s) => s.deleteSupplierMaterial)
  const allOffers = useProcurementStore((s) => s.supplierMaterials)
  const navigate = useNavigate()
  const [editSupplierOpen, setEditSupplierOpen] = useState(false)
  // `{}` = add, `{ item }` = edit, null = closed
  const [routeForm, setRouteForm] = useState<{ item?: SupplierRoute } | null>(null)
  const [offerForm, setOfferForm] = useState<{ item?: SupplierRawMaterial } | null>(null)
  const [alertDismissed, setAlertDismissed] = useState(false)

  if (!supplier) {
    return (
      <>
        <PageHeading section="จัดซื้อ" parent={parent} title="ซัพพลายเออร์" />
        <Card>
          <p className="text-muted">ไม่พบซัพพลายเออร์</p>
        </Card>
      </>
    )
  }

  const handleToggleSupplier = async () => {
    const ok = await confirm({
      title: supplier.isActive ? `ปิดใช้งาน ${supplier.name}?` : `เปิดใช้งาน ${supplier.name}?`,
      message: supplier.isActive
        ? 'ซัพพลายเออร์รายนี้และจุดรับสินค้าจะไม่สามารถเลือกในแผนจัดซื้อใหม่ได้'
        : 'ซัพพลายเออร์รายนี้จะกลับมาเลือกในแผนจัดซื้อใหม่ได้',
      confirmLabel: supplier.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: supplier.isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    toggleSupplierStatus(supplier.id)
    setAlertDismissed(false)
    toast.success(`${supplier.name} เปลี่ยนเป็น${supplier.isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  const handleToggleRoute = async ({ id, routeName, isActive }: SupplierRoute) => {
    const ok = await confirm({
      title: isActive ? `ปิดใช้งาน ${routeName}?` : `เปิดใช้งาน ${routeName}?`,
      message: isActive
        ? 'จุดรับสินค้านี้จะไม่สามารถเพิ่มเป็นจุดจอดในเส้นทางรถใหม่ได้'
        : 'จุดรับสินค้านี้จะกลับมาใช้เป็นจุดจอดของเส้นทางรถได้',
      confirmLabel: isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    toggleSupplierRouteStatus(id)
    toast.success(`${routeName} เปลี่ยนเป็น${isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  const handleDeleteSupplier = async () => {
    const blocker = supplierDeleteBlocker(supplier.id)
    if (blocker) return toast.error(`ลบ "${supplier.name}" ไม่ได้ (${blocker}) — ปิดใช้งานแทน`)
    const ok = await confirm({ title: `ลบ ${supplier.name}?`, message: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    await navigate({ to: '/procurement/suppliers' })
    deleteSupplier(supplier.id)
    toast.success(`ลบ "${supplier.name}" แล้ว`)
  }

  const handleDeleteRoute = async ({ id, routeName }: SupplierRoute) => {
    const blocker = pickupPointDeleteBlocker(id)
    if (blocker) return toast.error(`ลบ "${routeName}" ไม่ได้ (${blocker}) — ปิดใช้งานแทน`)
    const ok = await confirm({ title: `ลบ ${routeName}?`, message: 'ลบแล้วกู้คืนไม่ได้', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    deleteSupplierRoute(id)
    toast.success(`ลบ "${routeName}" แล้ว`)
  }

  const handleDeleteOffer = async ({ rawMaterialId }: SupplierRawMaterial) => {
    const name = rawMaterialById(rawMaterialId)?.nameTh ?? rawMaterialId
    const ok = await confirm({ title: `ลบ ${name} ออกจากรายการขาย?`, message: 'ใบสั่งซื้อเดิมไม่เปลี่ยน', confirmLabel: 'ลบ', tone: 'danger' })
    if (!ok) return
    deleteSupplierMaterial(supplier.id, rawMaterialId)
    toast.success(`ลบ ${name} ออกจากรายการขายแล้ว`)
  }

  const activeRouteCount = routes.filter((r) => r.isActive).length
  const offers = allOffers.filter((o) => o.supplierId === supplierId)
  const memberSince = new Date(supplier.createdAt).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })

  return (
    <>
      <PageHeading section="จัดซื้อ" parent={parent} title={supplier.name} hideTitle />

      <div className="mb-7 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3.5 gap-y-4 border-b border-line pb-6 sm:flex sm:flex-wrap sm:items-center sm:gap-5">
        <span
          aria-hidden="true"
          className={
            'grid size-13 shrink-0 place-items-center rounded-full sm:size-[4.5rem] [&>svg]:size-6 sm:[&>svg]:size-8 ' +
            (supplier.isActive ? 'bg-primary text-on-primary' : 'bg-fill-strong text-muted')
          }
        >
          {supplier.supplierType === 'company' ? <IconBuilding /> : <IconUsers />}
        </span>
        <div className="min-w-0 sm:flex-[1_1_21rem]">
          <p className="text-sm font-semibold text-muted">ซัพพลายเออร์ · {supplierTypeLabel[supplier.supplierType]}</p>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <h1 className="min-w-0 text-page font-bold tracking-tight wrap-anywhere">{supplier.name}</h1>
            <StatusPill tone={supplier.isActive ? 'success' : 'neutral'}>{supplier.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>
          </div>
          <p className="text-muted">
            ขายวัตถุดิบ <strong className="font-semibold text-ink">{offers.length} รายการ</strong> · จุดรับสินค้าที่ใช้งาน{' '}
            <strong className="font-semibold text-ink">
              {activeRouteCount} จาก {routes.length} จุด
            </strong>{' '}
            · เป็นซัพพลายเออร์ตั้งแต่ {memberSince}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:col-span-2 max-sm:*:flex-1">
        <Button variant="soft" outlined onClick={() => setEditSupplierOpen(true)}>
          <IconEdit />
          แก้ไข
        </Button>
        <Button variant="danger" outlined onClick={handleDeleteSupplier}>
          <IconTrash />
          ลบ
        </Button>
        <Button variant={supplier.isActive ? 'danger' : 'primary'} outlined={supplier.isActive} onClick={handleToggleSupplier}>
          <IconPower />
          {supplier.isActive ? 'ปิดใช้งานซัพพลายเออร์' : 'เปิดใช้งานซัพพลายเออร์'}
        </Button>
        </div>
      </div>

      {!supplier.isActive && !alertDismissed && (
        <Alert
          tone="warning"
          title="ซัพพลายเออร์ปิดใช้งานอยู่"
          className="mb-7"
          action={
            <Button variant="ghost" iconOnly round size="sm" aria-label="ปิดข้อความนี้" onClick={() => setAlertDismissed(true)}>
              <IconClose />
            </Button>
          }
        >
          ซัพพลายเออร์รายนี้และจุดรับสินค้าจะไม่สามารถเลือกในแผนจัดซื้อใหม่ได้
        </Alert>
      )}

      <div className="flex flex-wrap items-start gap-7">
        <div className="flex min-w-0 flex-[999_1_37.5rem] flex-col gap-8">
          <section>
            <SectionHeading
              title="วัตถุดิบที่ซัพพลายเออร์ขาย"
              subtitle="ราคาและหน่วยขายผูกกับซัพพลายเออร์ ใช้ร่วมกันทุกสวน/จุดรับสินค้า"
              action={
                <Button onClick={() => setOfferForm({})}>
                  <IconPlus />
                  เพิ่มวัตถุดิบ
                </Button>
              }
            />
            <SupplierMaterials offers={offers} onEdit={(item) => setOfferForm({ item })} onDelete={handleDeleteOffer} />
          </section>

          <section>
            <SectionHeading
              title="จุดรับสินค้า"
              subtitle="สวน / คลังที่ไปรับสินค้าของซัพพลายเออร์รายนี้ได้"
              action={
                <Button onClick={() => setRouteForm({})}>
                  <IconPlus />
                  เพิ่มจุดรับสินค้า
                </Button>
              }
            />
            {routes.length === 0 ? (
              <Card>
                <EmptyState title="ยังไม่มีจุดรับสินค้า" description="เพิ่มจุดรับสินค้าเพื่อบันทึกว่าไปรับสินค้าของซัพพลายเออร์รายนี้ได้ที่ไหน" className="text-center" />
              </Card>
            ) : (
              <div className="flex flex-col gap-4">
                {routes.map((r) => (
                  <PickupPointCard key={r.id} route={r} supplierActive={supplier.isActive} onToggle={() => handleToggleRoute(r)} onEdit={() => setRouteForm({ item: r })} onDelete={() => handleDeleteRoute(r)} />
                ))}
              </div>
            )}
          </section>
        </div>

        <SupplierContact supplier={supplier} />
      </div>

      <AddSupplierModal open={editSupplierOpen} onClose={() => setEditSupplierOpen(false)} supplier={supplier} />
      <AddSupplierRouteModal open={!!routeForm} onClose={() => setRouteForm(null)} supplierId={supplier.id} route={routeForm?.item} />
      <SupplierMaterialModal open={!!offerForm} onClose={() => setOfferForm(null)} supplierId={supplier.id} offer={offerForm?.item} />
    </>
  )
}
