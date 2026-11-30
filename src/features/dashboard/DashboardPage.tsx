import { Topbar } from '@/components/layout/Topbar'
import { IconBox, IconCart, IconMoneyBag, IconReceipt } from '@/components/icons'
import { SectionHeading } from '@/components/ui'
import { useMe } from '@/features/auth/api'
import { formatCurrency, formatNumber } from '@/lib/format'
import { PipelineCard } from './components/PipelineCard'
import { ProductionCard } from './components/ProductionCard'
import { RisksCard } from './components/RisksCard'
import { RunSheetsCard } from './components/RunSheetsCard'
import { StatCard } from './components/StatCard'
import { TodoCard } from './components/TodoCard'
import { TodoHero } from './components/TodoHero'
import { buildTodos } from './todos'
import { SALES_DAYS, useDashboard } from './useDashboard'

/**
 * Operations overview across the whole flow in the spec: purchasing → pickup → production → finished goods → sales.
 * Work first: what needs doing, then what could go wrong, then where work is piling up. Numbers come from the in-memory stores.
 */
export function DashboardPage() {
  const data = useDashboard()
  const { data: me } = useMe()
  const todos = buildTodos(data)
  const today = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      <Topbar hideTitle />
      <div className="flex flex-col gap-6">
        <SectionHeading as="h1" className="mb-0" title={`สวัสดี คุณ${me?.name.split(' ')[0] ?? ''}`} subtitle={`ภาพรวมงาน${today}`} />

        <TodoHero todos={todos} />

        <div className="grid grid-cols-1 items-start gap-6 min-[71.875rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <TodoCard todos={todos} data={data} />
            <RunSheetsCard data={data} />
            <ProductionCard data={data} />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <RisksCard data={data} />
            <section>
              <SectionHeading title="ตัวเลขสำคัญ" subtitle="ยอดขายและของในมือ" />
              <div className="grid grid-cols-2 gap-2.5">
                <StatCard
                  size="sm"
                  icon={<IconMoneyBag />}
                  label={`ยอดขาย ${SALES_DAYS} วันล่าสุด`}
                  value={formatCurrency(data.recentSales)}
                  hint={`ชำระแล้ว ${formatCurrency(data.recentPaid)}`}
                  to="/sales/invoices"
                />
                <StatCard
                  size="sm"
                  icon={<IconCart />}
                  label="ใบสั่งซื้อรอรับของ"
                  value={`${formatNumber(data.openPos.length)} ใบ`}
                  hint={`มูลค่า ${formatCurrency(data.openPoValue)}`}
                  to="/procurement/purchase-orders"
                />
                <StatCard
                  size="sm"
                  icon={<IconReceipt />}
                  label="คำสั่งซื้อที่ยังไม่ส่ง"
                  value={`${formatNumber(data.openCustomerOrders.length)} รายการ`}
                  hint={`พร้อมส่ง ${formatNumber(data.readyToShip.length)} รายการ`}
                  to="/sales/orders"
                />
                <StatCard
                  size="sm"
                  icon={<IconBox />}
                  label="สินค้าพร้อมขาย"
                  value={`${formatNumber(data.availableUnits)} ชิ้น`}
                  hint={`จาก ${formatNumber(data.liveLots.length)} LOT ในคลัง`}
                  to="/production/finished-goods"
                />
              </div>
            </section>
          </div>
        </div>

        <PipelineCard data={data} />
      </div>
    </>
  )
}
