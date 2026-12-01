import { useState, type ReactNode } from 'react'
import * as I from '@/components/icons'
import * as U from '@/components/ui'
import { StatCard } from '@/features/dashboard/components/StatCard'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">
    <span className="w-28 shrink-0 text-sm text-muted">{label}</span>
    {children}
  </div>
)
const Stack = ({ children }: { children: ReactNode }) => <div className="flex flex-col gap-5">{children}</div>
const Panel = ({ children }: { children: ReactNode }) => <div className="rounded-card glass p-6 shadow-card">{children}</div>
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const intents = ['primary', 'success', 'warning', 'info', 'danger', 'accent'] as const

function Button() {
  return (
    <Stack>
      <Row label="Variants">{([...intents, 'dark', 'soft', 'outline', 'ghost'] as const).map((v) => <U.Button key={v} variant={v}>{cap(v)}</U.Button>)}</Row>
      <Row label="Outlined">{intents.map((v) => <U.Button key={v} variant={v} outlined>{cap(v)}</U.Button>)}</Row>
      <Row label="Sizes"><U.Button size="sm">Small</U.Button><U.Button>Medium</U.Button><U.Button size="lg">Large</U.Button></Row>
      <Row label="Icon">
        <U.Button><I.IconPlus /> เพิ่มรายการ</U.Button>
        <U.Button variant="outline"><I.IconDownload /> Export</U.Button>
        <U.Button iconOnly aria-label="Add"><I.IconPlus /></U.Button>
        <U.Button iconOnly round variant="outline" aria-label="Edit"><I.IconEdit /></U.Button>
      </Row>
      <Row label="Row actions">
        <U.Button size="sm" iconOnly outlined variant="soft" aria-label="View"><I.IconEye /></U.Button>
        <U.Button size="sm" iconOnly outlined variant="accent" aria-label="Activate"><I.IconPower /></U.Button>
        <U.Button size="sm" iconOnly outlined variant="primary" aria-label="Confirm"><I.IconCheck /></U.Button>
        <U.Button size="sm" iconOnly outlined variant="danger" aria-label="Delete"><I.IconTrash /></U.Button>
      </Row>
      <Row label="States"><U.Button loading>Loading…</U.Button><U.Button disabled>Disabled</U.Button><U.Button variant="outline" disabled>Disabled</U.Button></Row>
    </Stack>
  )
}

function CtaButton() {
  return (
    <Stack>
      <Row label="Tone">{(['theme', 'accent', 'warning', 'danger', 'info'] as const).map((t) => <U.Button key={t} variant="cta" tone={t}>{cap(t)}</U.Button>)}</Row>
      <Row label="States">
        <U.Button variant="cta" icon={<I.IconLogin />}>เข้าสู่ระบบ</U.Button>
        <U.Button variant="cta" loading>กำลังบันทึก</U.Button>
        <U.Button variant="cta" disabled>Disabled</U.Button>
        <U.Button variant="cta" size="sm">Small</U.Button>
      </Row>
      <div className="max-w-96"><U.Button variant="cta" wide>Wide</U.Button></div>
    </Stack>
  )
}

function SectionHeading() {
  return (
    <Stack>
      <U.Card>
        <U.CardHeader title="ซัพพลายเออร์ทั้งหมด" subtitle="หัวข้ออยู่บนพื้นหน้า เหนือแผงข้อมูล" action={<U.Button size="sm"><I.IconPlus /> เพิ่ม</U.Button>} />
        <p>เนื้อหาในแผง (Card + CardHeader)</p>
      </U.Card>
      <U.Card inset>
        <U.CardHeader title="Card inset" subtitle="หัวข้ออยู่ในแผง ใช้กับการ์ดที่เป็นของชิ้นเดียว" action={<U.CardLink href="#">ดูทั้งหมด</U.CardLink>} />
        <p>เนื้อหา</p>
      </U.Card>
    </Stack>
  )
}

function StatCards() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StatCard variant="theme" label="ยอดขายวันนี้" value="฿128,400" hint="+8% จากเมื่อวาน" icon={<I.IconReceipt />} />
      <StatCard variant="accent" label="จัดส่งสำเร็จ" value="42" hint="จาก 48 ออเดอร์" icon={<I.IconTruck />} />
      <StatCard variant="primary" label="สินค้าในคลัง" value="1,256" hint="อัปเดตล่าสุด 09:30" icon={<I.IconBox />} />
      <StatCard variant="warning" label="รอดำเนินการ" value="17" hint="ต้องตรวจสอบ 3 รายการ" icon={<I.IconWarning />} />
      <StatCard variant="plain" label="ลูกค้าใหม่" value="9" hint="เดือนนี้" icon={<I.IconCheck />} />
      <StatCard size="sm" label="ขนาด sm" value="฿2,567" hint="คอลัมน์ข้าง" icon={<I.IconWallet />} />
    </div>
  )
}

function TextFields() {
  const [kind, setKind] = useState('')
  const [q, setQ] = useState('')
  const countries = ['Thailand', 'Japan', 'Singapore', 'Vietnam', 'Malaysia'].filter((c) => c.toLowerCase().includes(q.toLowerCase()))
  return (
    <Panel>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <U.TextField label="Textbox" placeholder="พิมพ์ข้อความ" hint="ข้อความช่วยเหลือใต้ช่อง" />
        <U.TextField label="With prefix" prefix="฿" type="number" placeholder="0.00" />
        <U.TextField label="Invalid" required defaultValue="abc" error="ค่านี้ไม่ถูกต้อง" />
        <U.TextField label="Disabled" disabled defaultValue="Read only" />
        <U.Select label="Select" placeholder="เลือกหนึ่งรายการ" value={kind} onChange={setKind} options={[{ value: 'a', label: 'ดอกกุหลาบ' }, { value: 'b', label: 'ดอกมะลิ' }]} />
        <U.Autocomplete label="Autocomplete" placeholder="ค้นหาประเทศ…" inputValue={q} onInputChange={setQ} options={countries} getOptionLabel={(c) => c} onSelect={setQ} />
        <U.TextArea label="Text area" placeholder="ข้อความยาว…" containerClassName="sm:col-span-2" />
      </div>
    </Panel>
  )
}

function DatePickers() {
  const [d, setD] = useState('2026-12-01')
  const [from, setFrom] = useState('2026-12-01')
  const [to, setTo] = useState('2026-12-07')
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <U.DatePicker label="วันที่" value={d} onChange={setD} clearable />
      <U.DateRangePicker label="ช่วงวันที่" from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b) }} />
    </div>
  )
}

function Choices() {
  const [chip, setChip] = useState('m')
  const [plan, setPlan] = useState('standard')
  const [align, setAlign] = useState<string[]>(['left'])
  const [multi, setMulti] = useState<string[]>(['a'])
  return (
    <Panel>
      <Stack>
        <Row label="Checkbox"><U.Checkbox label="Checked" defaultChecked /><U.Checkbox label="Unchecked" /><U.Checkbox label="Indeterminate" indeterminate /></Row>
        <Row label="Switch"><U.Switch label="On" defaultChecked /><U.Switch label="Off" /></Row>
        <U.ChipGroup label="Chip group" value={chip} onChange={setChip} options={['xs', 's', 'm', 'l', 'xl'].map((v) => ({ value: v, label: v.toUpperCase() }))} />
        <U.RadioGroup variant="card" aria-label="Delivery" value={plan} onChange={setPlan} options={[{ value: 'standard', label: 'Standard', description: 'รอบเช้าวันถัดไป · ฟรี' }, { value: 'express', label: 'Express', description: 'ภายใน 18:00 · ฿150' }]} />
        <Row label="Toggle group"><U.ToggleGroup single outline aria-label="Align" value={align} onChange={setAlign} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} /></Row>
        <U.MultiSelectList label="Multi select" value={multi} onChange={setMulti} options={[{ value: 'a', label: 'ตลาดปากคลอง', count: 12 }, { value: 'b', label: 'ตลาดไท', count: 4 }]} />
      </Stack>
    </Panel>
  )
}

function Segmented() {
  const [v, setV] = useState('all')
  const options = [{ value: 'all', label: 'ทั้งหมด', count: 24 }, { value: 'open', label: 'ใช้งาน', count: 20 }, { value: 'closed', label: 'ปิด', count: 4 }]
  return (
    <Stack>
      {(['ink', 'dark', 'light', 'mask', 'aurora'] as const).map((variant) => (
        <Row key={variant} label={variant}><U.SegmentedControl variant={variant} aria-label={variant} value={v} onChange={setV} options={options} /></Row>
      ))}
    </Stack>
  )
}

function Tabs() {
  const [a, setA] = useState<string>('account')
  const [b, setB] = useState<string>('overview')
  return (
    <Panel>
      <Stack>
        <U.Tabs value={a} onChange={setA} items={[{ value: 'account', label: 'บัญชี', content: <p>ข้อมูลบัญชี</p> }, { value: 'password', label: 'รหัสผ่าน', content: <p>เปลี่ยนรหัสผ่าน</p> }]} />
        <U.Tabs variant="line" value={b} onChange={setB} items={[{ value: 'overview', label: 'ภาพรวม', content: <p>แผนที่ใช้งาน 42 รายการ</p> }, { value: 'orders', label: 'คำสั่งซื้อ', content: <p>รอรับของ 18 ใบ</p> }]} />
      </Stack>
    </Panel>
  )
}

function Badges() {
  return (
    <Stack>
      <Row label="StatusPill">{(['primary', 'success', 'warning', 'info', 'danger', 'accent', 'neutral', 'gray'] as const).map((t) => <U.StatusPill key={t} tone={t}>{cap(t)}</U.StatusPill>)}</Row>
      <Row label="DeltaBadge"><U.DeltaBadge value={20} /><U.DeltaBadge value={-10} /></Row>
      <Row label="CountBadge"><U.CountBadge count={3} /><U.CountBadge count={128} /></Row>
      <Row label="IconButton"><U.IconButton aria-label="การแจ้งเตือน" icon={<I.IconBell />} count={3} /></Row>
    </Stack>
  )
}

function Modal() {
  const [open, setOpen] = useState<'info' | 'success' | null>(null)
  const close = () => setOpen(null)
  return (
    <Row label="เปิดดู">
      <U.Button onClick={() => setOpen('info')}>Modal</U.Button>
      <U.Button variant="success" onClick={() => setOpen('success')}>Result (centered)</U.Button>
      <U.Button variant="danger" onClick={async () => { if (await confirm({ title: 'ลบรายการนี้?', message: 'ลบแล้วกู้คืนไม่ได้', tone: 'danger', confirmLabel: 'ลบ' })) toast.success('ลบแล้ว') }}>Confirm</U.Button>
      <U.Modal open={open === 'info'} onClose={close} icon={<I.IconInfo />} title="เพิ่มซัพพลายเออร์" description="กรอกข้อมูลหลักของซัพพลายเออร์"
        footer={<><U.Button variant="outline" onClick={close}>ยกเลิก</U.Button><U.Button onClick={close}>บันทึก</U.Button></>}>
        <U.FormSection title="ข้อมูลทั่วไป"><U.TextField label="ชื่อ" required /><U.TextField label="เบอร์โทร" /></U.FormSection>
      </U.Modal>
      <U.Modal open={open === 'success'} onClose={close} centered size="sm" tone="success" icon={<I.IconCheck />} title="บันทึกสำเร็จ" description="ข้อมูลถูกบันทึกแล้ว" footer={<U.Button onClick={close}>ตกลง</U.Button>} />
      <U.ConfirmHost />
      <U.Toaster />
    </Row>
  )
}

function Feedback() {
  return (
    <Stack>
      <Row label="Toast">
        <U.Button variant="outline" size="sm" onClick={() => toast.success('บันทึกแล้ว')}>Success</U.Button>
        <U.Button variant="outline" size="sm" onClick={() => toast.error('เกิดข้อผิดพลาด')}>Error</U.Button>
        <U.Button variant="outline" size="sm" onClick={() => toast.info('โปรดทราบ')}>Info</U.Button>
      </Row>
      {(['primary', 'success', 'warning', 'info', 'danger', 'neutral'] as const).map((t) => <U.Alert key={t} tone={t} title={cap(t)}>ข้อความแจ้งเตือนในหน้า</U.Alert>)}
      <U.Toaster />
    </Stack>
  )
}

function Loading() {
  const [v, setV] = useState(60)
  return (
    <Panel>
      <Stack>
        {(['primary', 'success', 'warning', 'theme'] as const).map((t, i) => <U.Progress key={t} value={82 - i * 15} tone={t} aria-label={t} />)}
        <U.Slider aria-label="งบ" value={v} onChange={setV} />
        <Row label="Spinner"><U.Spinner /></Row>
        <div className="flex items-center gap-4"><U.Skeleton className="size-12 rounded-full" /><div className="flex flex-1 flex-col gap-2"><U.Skeleton className="h-4 w-3/4" /><U.Skeleton className="h-4 w-1/2" /></div></div>
      </Stack>
    </Panel>
  )
}

type Supplier = { id: string; name: string; area: string; items: number; active: boolean }
const suppliers: Supplier[] = [
  { id: '1', name: 'สวนกุหลาบพบพระ', area: 'ตาก', items: 12, active: true },
  { id: '2', name: 'ร้านมะลิปากคลอง', area: 'กรุงเทพฯ', items: 4, active: true },
  { id: '3', name: 'ฟาร์มดาวเรืองนครปฐม', area: 'นครปฐม', items: 7, active: false },
  { id: '4', name: 'กล้วยไม้สามพราน', area: 'นครปฐม', items: 9, active: true },
]
function Table() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const rows = suppliers.filter((s) => s.name.includes(q) && (status === 'all' || (status === 'on') === s.active))
  return (
    <div className="flex flex-col gap-4">
      <U.ListToolbar searchLabel="ค้นหา" searchPlaceholder="ค้นหาซัพพลายเออร์" query={q} onQueryChange={setQ}
        filters={<U.FilterSelect label="สถานะ" value={status} onChange={setStatus} neutralValue="all" options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'on', label: 'ใช้งาน', tone: 'success' }, { value: 'off', label: 'ปิด', tone: 'neutral' }]} />}
        resultText={`${rows.length} รายการ`} hasCriteria={q !== '' || status !== 'all'} onClear={() => { setQ(''); setStatus('all') }} />
      <U.RecordTable<Supplier> rows={rows} rowKey={(s) => s.id} pageSize={3} emptyTitle="ไม่พบข้อมูล" emptyDescription="ลองเปลี่ยนคำค้น"
        columns={[
          { key: 'name', label: 'ชื่อ', sortValue: (s) => s.name, render: (s) => <div><a href="#" className="font-medium text-primary-fg">{s.name}</a><p className="text-sm text-muted">{s.area}</p></div> },
          { key: 'items', label: 'วัตถุดิบ', sortValue: (s) => s.items, render: (s) => <span className="tabular-nums">{s.items} รายการ</span> },
          { key: 'status', label: 'สถานะ', sortValue: (s) => Number(s.active), render: (s) => <U.StatusPill tone={s.active ? 'success' : 'neutral'}>{s.active ? 'ใช้งาน' : 'ปิด'}</U.StatusPill> },
        ]}
        renderActions={(s) => <U.Button size="sm" iconOnly round outlined variant={s.active ? 'danger' : 'accent'} aria-label="สลับสถานะ"><I.IconPower /></U.Button>} />
    </div>
  )
}

function Paging() {
  const [p, setP] = useState(5)
  return (
    <Stack>
      <U.Pagination page={p} pageCount={12} onChange={setP} />
      <U.Pagination variant="jump" page={p} pageCount={12} onChange={setP} />
      <U.EmptyState title="ยังไม่มีข้อมูล" description="เพิ่มรายการแรกเพื่อเริ่มต้น" />
    </Stack>
  )
}

function Progression() {
  return (
    <Stack>
      <U.StepProgress current={1} steps={[{ label: 'เลือกแหล่งความต้องการ' }, { label: 'จัดซัพพลายเออร์' }, { label: 'ยืนยัน' }]} />
      <U.StageTracker current={1} stages={[{ label: 'ร่าง', icon: I.IconEdit }, { label: 'ส่งแล้ว', icon: I.IconTruck }, { label: 'รับของ', icon: I.IconBox }]} />
      <U.Timeline>
        <U.TimelineStep number={1} done><Panel>จุดรับสินค้า 1</Panel></U.TimelineStep>
        <U.TimelineStep number={2}><Panel>จุดรับสินค้า 2</Panel></U.TimelineStep>
      </U.Timeline>
      <U.SummaryBar progress={{ label: 'ตรวจแล้ว', done: 2, total: 5, unit: 'จุด' }} totals={[{ label: 'ยอดรวม', value: '฿12,400' }]} actionLabel="บันทึกใบรับของ" shortActionLabel="บันทึก" onAction={() => {}} blocked />
    </Stack>
  )
}

function Overlays() {
  const [sheet, setSheet] = useState(false)
  return (
    <div className="flex min-h-72 flex-col gap-5">
      <Row label="Tooltip">{(['top', 'bottom', 'right'] as const).map((s) => <U.Tooltip key={s} side={s} content={`Tooltip ${s}`}><U.Button variant="outline" size="sm">{cap(s)}</U.Button></U.Tooltip>)}</Row>
      <Row label="Dropdown">
        <U.Dropdown id="profile" placement="bottom-end" className="w-52 p-2" trigger={(p) => <U.Button variant="outline" size="sm" {...p}>เมนู <I.IconChevronDown /></U.Button>}>
          <U.DropdownItem icon={<I.IconSettings />}>ตั้งค่า</U.DropdownItem>
          <U.DropdownItem icon={<I.IconLogout />} danger>ออกจากระบบ</U.DropdownItem>
        </U.Dropdown>
      </Row>
      <Row label="Popover"><U.Popover trigger={(p) => <U.Button variant="outline" size="sm" {...p}>เปิด Popover</U.Button>}>{(close) => <div className="flex flex-col gap-3"><p>ตั้งค่าขนาดช่อ</p><U.Button size="sm" onClick={close}>ตกลง</U.Button></div>}</U.Popover></Row>
      <Row label="Sheet"><U.Button variant="soft" size="sm" onClick={() => setSheet(true)}>เปิด Sheet</U.Button></Row>
      <U.Sheet open={sheet} side="right" onClose={() => setSheet(false)} title="แก้ไขซัพพลายเออร์" description="บันทึกเมื่อเสร็จ" footer={<U.Button onClick={() => setSheet(false)}>บันทึก</U.Button>}><U.TextField label="ชื่อ" /></U.Sheet>
    </div>
  )
}

function Misc() {
  const [code, setCode] = useState('12')
  return (
    <Panel>
      <Stack>
        <U.Breadcrumb items={[{ label: 'จัดซื้อ', href: '#' }, { label: 'แผน', href: '#' }, { label: 'PL-2026-0093' }]} />
        <U.Separator />
        <U.Accordion defaultValue={['a']} items={[{ value: 'a', title: 'ตัดรอบคำสั่งซื้อกี่โมง', content: 'ก่อน 14:00 จัดซื้อในรอบเช้าวันถัดไป' }, { value: 'b', title: 'ตรวจคุณภาพอย่างไร', content: 'ตรวจทุกครั้งที่รับของ' }]} />
        <U.InputOTP aria-label="OTP" value={code} onChange={setCode} separatorAfter={3} />
        <Row label="Avatar"><U.InitialsAvatar name="Nan Thanawat" /><U.AvatarGroup names={['Nan T', 'Somchai K', 'Ploy S', 'Arun C', 'Mali B']} /></Row>
        <Row label="Kbd"><U.Kbd>Ctrl</U.Kbd><U.Kbd>K</U.Kbd></Row>
      </Stack>
    </Panel>
  )
}

export const demos = { Button, CtaButton, SectionHeading, StatCard: StatCards, TextField: TextFields, DatePicker: DatePickers, Choices, SegmentedControl: Segmented, Tabs, Badge: Badges, Modal, Feedback, Loading, DataTable: Table, Pagination: Paging, Progression, Overlays, Misc }
