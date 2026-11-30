import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { IconPlus } from '@/components/icons'
import { Button, ListToolbar, SectionHeading, SegmentedControl } from '@/components/ui'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, matchesText } from '@/lib/criteria'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { AddSupplierModal } from './AddSupplierModal'
import { useProcurementStore } from './store'
import { SuppliersTable } from './SuppliersTable'
import type { Supplier, SupplierType } from './types'
import { supplierTypeLabel } from './utils'

/** On phones a filter spans the width with equal, touch-sized segments */
const filterClass = 'max-sm:flex max-sm:w-full max-sm:*:h-11 max-sm:*:flex-1 max-sm:*:px-2'

interface Criteria {
  query: string
  active: 'all' | 'active' | 'inactive'
  type: SupplierType | 'all'
}

const emptyCriteria: Criteria = { query: '', active: 'all', type: 'all' }

export function SuppliersListPage() {
  const suppliers = useProcurementStore((s) => s.suppliers)
  const toggleSupplierStatus = useProcurementStore((s) => s.toggleSupplierStatus)
  const [modalOpen, setModalOpen] = useState(false)
  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)

  const needle = criteria.query.trim().toLowerCase()
  const matches = (sp: Supplier, skip?: 'active' | 'type') => {
    if (skip !== 'active' && criteria.active !== 'all' && sp.isActive !== (criteria.active === 'active')) return false
    if (skip !== 'type' && criteria.type !== 'all' && sp.supplierType !== criteria.type) return false
    return matchesText(needle, sp.name, sp.taxId, sp.contactPerson, sp.phone, sp.address)
  }
  const rows = suppliers.filter((sp) => matches(sp))
  const activeCounts = countBy(suppliers.filter((sp) => matches(sp, 'active')), (sp) => (sp.isActive ? 'active' : 'inactive'))
  const typeCounts = countBy(suppliers.filter((sp) => matches(sp, 'type')), (sp) => sp.supplierType)
  const hasCriteria = !!criteria.query || criteria.active !== 'all' || criteria.type !== 'all'

  const handleToggle = async ({ id, name, isActive }: Supplier) => {
    const ok = await confirm({
      title: isActive ? `ปิดใช้งาน ${name}?` : `เปิดใช้งาน ${name}?`,
      message: isActive
        ? 'ซัพพลายเออร์รายนี้และจุดรับสินค้าจะไม่สามารถเลือกในแผนจัดซื้อใหม่ได้'
        : 'ซัพพลายเออร์รายนี้จะกลับมาเลือกในแผนจัดซื้อใหม่ได้',
      confirmLabel: isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน',
      tone: isActive ? 'danger' : 'primary',
    })
    if (!ok) return
    toggleSupplierStatus(id)
    toast.success(`${name} เปลี่ยนเป็น${isActive ? 'ปิดใช้งาน' : 'ใช้งาน'}`)
  }

  const typeTotal = (typeCounts.get('company') ?? 0) + (typeCounts.get('individual') ?? 0)
  const activeTotal = (activeCounts.get('active') ?? 0) + (activeCounts.get('inactive') ?? 0)

  return (
    <>
      <PageHeading section="จัดซื้อ" title="ซัพพลายเออร์" />
      <SectionHeading
        title="ซัพพลายเออร์ทั้งหมด"
        subtitle="ซัพพลายเออร์แต่ละรายมีจุดรับสินค้า (สวน/คลัง) ได้ตั้งแต่ 1 จุดขึ้นไป"
        action={
          <Button onClick={() => setModalOpen(true)}>
            <IconPlus />
            เพิ่มซัพพลายเออร์
          </Button>
        }
      />

      <ListToolbar
        searchLabel="ค้นหาซัพพลายเออร์"
        searchPlaceholder="ค้นหาชื่อ, เลขผู้เสียภาษี, ผู้ติดต่อ, โทรศัพท์, ที่อยู่"
        query={criteria.query}
        onQueryChange={(query) => update({ query })}
        filters={
          <>
            <SegmentedControl
              variant="ink"
              aria-label="สถานะ"
              value={criteria.active}
              onChange={(active) => update({ active })}
              options={[
                { value: 'all', label: 'ทั้งหมด', count: activeTotal },
                { value: 'active', label: 'ใช้งาน', count: activeCounts.get('active') ?? 0 },
                { value: 'inactive', label: 'ปิดใช้งาน', count: activeCounts.get('inactive') ?? 0 },
              ]}
              className={filterClass}
            />
            <SegmentedControl
              variant="ink"
              aria-label="ประเภท"
              value={criteria.type}
              onChange={(type) => update({ type })}
              options={[
                { value: 'all', label: 'ทุกประเภท', count: typeTotal },
                { value: 'company', label: supplierTypeLabel.company, count: typeCounts.get('company') ?? 0 },
                // Short form: the full label doesn't fit three segments on a phone
                { value: 'individual', label: 'บุคคล', count: typeCounts.get('individual') ?? 0 },
              ]}
              className={filterClass}
            />
          </>
        }
        resultText={`พบ ${rows.length} จาก ${suppliers.length} ราย`}
        hasCriteria={hasCriteria}
        onClear={clear}
      />

      <SuppliersTable
        suppliers={rows}
        page={page}
        onPageChange={setPage}
        onToggle={handleToggle}
        emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : 'เพิ่มซัพพลายเออร์เพื่อเริ่มต้น'}
      />

      <AddSupplierModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
