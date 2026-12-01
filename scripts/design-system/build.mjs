// Builds the Design System artifact files from the app source into .design-system/.
// Run from sale-management-ui: npm run ds:build (see ./README.md)
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const slash = (p) => p.replaceAll('\\', '/')
const src = slash(path.dirname(fileURLToPath(import.meta.url)))
const app = slash(path.resolve(src, '../..'))
const here = `${app}/.design-system`
fs.mkdirSync(here, { recursive: true })
const req = createRequire(app + '/package.json')
const load = async (name) => import(pathToFileURL(req.resolve(name)).href)
const { build } = await load('vite')
const tailwind = (await load('@tailwindcss/vite')).default

const w = (rel, text) => {
  const f = `${here}/${rel}`
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, text)
}

w('router-shim.tsx', `export function Link({ to, activeOptions, children, ...p }: any) { return <a href="#" onClickCapture={(e) => e.preventDefault()} {...p}>{children}</a> }\n`)
w('entry.tsx', `import './styles.css'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { demos } from '${src}/demos'
export * from '@/components/ui'
export * as Icons from '@/components/icons'
export { StatCard } from '@/features/dashboard/components/StatCard'
export { toast } from '@/stores/toastStore'
export { confirm } from '@/stores/confirmStore'
export { createElement, createRoot }
export function render(name: keyof typeof demos, el: Element) { createRoot(el).render(createElement(demos[name])) }
`)
w('styles.css', `@import '${app}/src/styles/index.css';
@source '${app}/src/components';
@source '${app}/src/features/dashboard/components';
@source '${src}/demos.tsx';
`)

await build({
  configFile: false,
  root: here,
  logLevel: 'warn',
  plugins: [tailwind()],
  define: { 'process.env.NODE_ENV': '"production"' },
  resolve: {
    alias: [
      { find: '@tanstack/react-router', replacement: `${here}/router-shim.tsx` },
      { find: /^react(\/jsx-runtime|\/jsx-dev-runtime)?$/, replacement: 'react$1', customResolver: (id) => req.resolve(id) },
      { find: /^react-dom(\/client)?$/, replacement: 'react-dom$1', customResolver: (id) => req.resolve(id) },
      { find: '@', replacement: `${app}/src` },
    ],
  },
  oxc: { jsx: { runtime: 'automatic' } },
  build: {
    outDir: `${here}/out`,
    emptyOutDir: true,
    lib: { entry: `${here}/entry.tsx`, formats: ['iife'], name: 'SaleUI', fileName: () => 'bundle.js', cssFileName: 'bundle' },
  },
})

// ---- tokens from @theme ----
const css = fs.readFileSync(`${app}/src/styles/index.css`, 'utf8')
const theme = css.slice(css.indexOf('@theme {'), css.indexOf('@layer base'))
const decl = [...theme.matchAll(/^\s*--([\w-]+):\s*([^;{]+);(?:\s*\/\*\s*(.*?)\s*\*\/)?/gm)].map((m) => ({ n: m[1], v: m[2].trim(), c: m[3] }))
const usage = {
  'color-bg': 'พื้นหลังหน้า สีเรียบ', 'color-surface': 'ขาวทึบ: input, ตาราง, modal', 'color-glass': 'พื้นการ์ด', 'color-glass-strong': 'พื้นชั้นลอย', 'color-glass-edge': 'ขอบการ์ด',
  'color-field': 'พื้น form control', 'color-field-edge': 'ขอบ form control (บน field ไม่ถึง 3:1)', 'color-line': 'เส้นคั่น', 'color-line-strong': 'เส้นขอบเข้มขึ้น', 'color-fill': 'พื้นกลางๆ', 'color-fill-strong': 'พื้นกลางๆ เข้มขึ้น', 'color-hover': 'แถวตารางตอน hover',
  'color-ink': 'ตัวอักษรหลัก บน bg และ surface', 'color-ink-2': 'label ของฟอร์ม บน surface', 'color-muted': 'caption, หัวตาราง บน bg และ surface', 'color-placeholder': 'placeholder ในช่องกรอก (contrast ต่ำกว่า 4.5:1)',
  'color-theme': 'coral: ระบุตัวตนและเน้น ไม่ใช้เป็นสีตัวอักษรบนพื้นสว่าง', 'color-theme-fg': 'coral สำหรับตัวอักษร/ไอคอนบนพื้นสว่าง', 'color-on-theme': 'ตัวอักษรบนพื้น theme',
  'color-primary': 'ink: action หลัก, selection, focus', 'color-primary-fg': 'ลิงก์', 'color-on-primary': 'ตัวอักษรบน primary', 'color-brand': 'โลโก้ Flower ในหน้า login เท่านั้น', 'color-theme-light': 'ปลาย gradient หัวข้อหน้า login',
}
const role = (n) => {
  const s = n.replace('color-', '')
  if (s.startsWith('nav')) return 'Sidebar และ bottom bar (Ink Coral)'
  if (s.startsWith('chart')) return 'สีข้อมูลในกราฟ ลำดับที่ ' + s.slice(-1)
  const base = s.replace(/^on-/, '').replace(/-(hover|soft|soft-hover|fg|fg-hover|bg|bg-hover|dark)$/, '')
  if (s.startsWith('on-')) return `ตัวอักษร/ไอคอนบนพื้น ${base}`
  if (s.endsWith('-hover')) return `สถานะ hover ของ ${s.replace('-hover', '')}`
  if (s.endsWith('-fg') || s.endsWith('-dark')) return `ตัวอักษรสี ${base} บนพื้นสว่าง`
  if (s.endsWith('-bg') || s.endsWith('-soft')) return `พื้นอ่อนของ ${base}`
  return { success: 'สถานะเชิงบวก', danger: 'ลบ / error', warning: 'ต้องดูแล', info: 'ข้อมูลทั่วไป', accent: 'เหมือน success: switch, เปิดใช้งาน', dark: 'พื้นเข้ม', seg: 'segmented control ที่เลือกอยู่' }[base] ?? s
}
const pick = (p) => decl.filter((d) => d.n.startsWith(p))
const color = pick('color-').map((d) => ({ name: d.n, value: d.v, usage: usage[d.n] ?? role(d.n) }))
const radius = pick('radius-').map((d) => ({ name: d.n, value: d.v, usage: { 'radius-card': 'การ์ด', 'radius-panel': 'ตารางและแผงด้านใน', 'radius-control': 'input และปุ่ม' }[d.n] }))
const shadow = pick('shadow-').map((d) => ({ name: d.n, value: d.v, usage: { 'shadow-card': 'การ์ด', 'shadow-pop': 'ชั้นลอย และ CTA ตอน hover', 'shadow-modal': 'modal และ toast', 'shadow-seg': 'ตัวเลือกที่เลือกอยู่', 'shadow-badge': 'CountBadge', 'shadow-primary': 'ปุ่ม primary', 'shadow-theme': 'ไอคอนสี theme' }[d.n] }))
const sizes = Object.fromEntries(pick('text-').map((d) => [d.n.slice(5), d.v]))
const style = (name, weight, use) => ({ name: `text-${name}`, fontSize: sizes[name] ?? { sm: '0.875rem', xs: '0.75rem' }[name], lineHeight: Number(sizes[`${name}--line-height`] ?? { sm: 1.43, xs: 1.33 }[name]), fontWeight: weight, usage: use, sample: 'ระบบจัดการการขาย Bangkok Flower ฿128,400' })
const tokens = {
  name: 'Sale Management UI Kit', version: 1,
  meta: { source: 'local', paths: { tokens: ['sale-management-ui/src/styles/index.css'] }, synced: new Date().toISOString().slice(0, 10) },
  color: { themes: [{ id: 'light', name: 'Blush Orbit' }], tokens: color },
  type: {
    fonts: [], families: { sans: "'Sofia Sans', 'IBM Plex Sans Thai', 'Noto Sans Thai', sans-serif" },
    groups: [{ name: 'Type scale', family: 'sans', styles: [
      style('hero', 600, 'ค่าใหญ่ค่าเดียวของหน้ารายละเอียด'), style('stat', 500, 'ค่าบนการ์ดสรุป'), style('page', 600, 'ชื่อหน้า'), style('title', 600, 'หัวข้อการ์ดและ section'), style('display', 600, 'ชื่อ modal, จำนวนเงิน'),
      style('body', 400, 'เนื้อความ, เซลล์ตาราง'), style('control', 500, 'ปุ่ม, แท็บ, label'), style('sm', 400, 'caption, หัวตาราง, pill'), style('xs', 400, 'ตัวพิมพ์เล็กเท่านั้น'),
    ] }],
  },
  spacing: { note: 'ค่าตามข้อตกลงใน DESIGN.md ยังไม่เป็น CSS variable ในโค้ด', tokens: [
    { name: 'space-grid', value: '1rem', usage: 'gap ระหว่างการ์ด (gap-4)' }, { name: 'space-card', value: '1.5rem', usage: 'padding การ์ด (p-6)' }, { name: 'space-card-xl', value: '1.75rem', usage: 'padding การ์ดจอ 1280px ขึ้นไป (p-7)' },
  ] },
  radius: { tokens: radius },
  shadow: { tokens: shadow },
}
w('project/tokens.json', JSON.stringify(tokens, null, 1))

// ---- bundle: strip the variables that tokens.css now owns, so edits on the page win ----
const owned = new Set([...color, ...radius].map((t) => '--' + t.name))
let bcss = fs.readFileSync(`${here}/out/bundle.css`, 'utf8')
bcss = bcss.replace(/(--[\w-]+):[^;{}]*(;|(?=\}))/g, (m, n) => (owned.has(n) ? '' : m))
const fonts = "@import url('https://fonts.googleapis.com/css2?family=Sofia+Sans:wght@300;400;500;600;700&family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&display=swap');\n"
w('project/components/bundle.css', fonts + bcss)
const names = [...fs.readFileSync(`${src}/demos.tsx`, 'utf8').match(/export const demos = \{(.*)\}/)[1].split(',')].map((s) => s.split(':')[0].trim())
const header = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: 'SaleUI', components: names.map((name) => ({ name })) })} */\n`
const js = fs.readFileSync(`${here}/out/bundle.js`, 'utf8').replaceAll('</script', '<\\/script').replaceAll('<!--', '\\x3C!--')
w('project/components/bundle.js', header + js)

// ---- previews + guidelines ----
const C = {
  Button: ['Actions', 520, 'Button', 'ปุ่มมาตรฐานของระบบ ใช้ primary หนึ่งปุ่มต่อพื้นที่ ปุ่มรองใช้ outline การลบใช้ danger และต้องผ่าน confirm. Props: variant, size (sm|md|lg), outlined, iconOnly, round, loading, tooltip. ปุ่มในแถวตารางใช้ size="sm" iconOnly outlined พร้อม aria-label.'],
  CtaButton: ['Actions', 220, 'Button variant="cta"', 'ปุ่มเด่นหนึ่งเดียวของหน้าจอ เช่น เข้าสู่ระบบ. Props: tone (theme|accent|warning|danger|info), size (sm|md), wide, href, icon, loading. tone accent มี contrast ประมาณ 3.9:1.'],
  SectionHeading: ['Layout', 420, 'SectionHeading, Card, CardHeader, CardLink', 'หัวข้อบังคับของการ์ดและ section ที่มีข้อมูล: แถบ coral, ชื่อ, คำอธิบายหนึ่งบรรทัด, action ด้านขวา. ใช้ Card + CardHeader ห้ามเขียนแถบเอง.'],
  StatCard: ['Layout', 440, 'StatCard', 'การ์ดสรุป (features/dashboard/components/StatCard). variant เปลี่ยนสีเฉพาะวงไอคอน. Props: label, value, hint, icon, to, variant, size (md|sm).'],
  TextField: ['Forms', 600, 'TextField, Select, Autocomplete, TextArea', 'ช่องกรอกข้อมูล ใช้ label, required, error, hint, prefix, suffix. แสดง error ใต้ช่องและล้างเมื่อผู้ใช้พิมพ์.'],
  DatePicker: ['Forms', 520, 'DatePicker, DateRangePicker', 'ตัวเลือกวันที่และช่วงวันที่ ค่าเป็น string YYYY-MM-DD.'],
  Choices: ['Forms', 560, 'Checkbox, Switch, ChipGroup, RadioGroup, ToggleGroup, MultiSelectList', 'ตัวเลือกแบบต่างๆ ตัวเลือกเดียวที่บังคับเลือกให้ใช้ SegmentedControl แทน ToggleGroup.'],
  SegmentedControl: ['Navigation', 360, 'SegmentedControl', 'ตัวกรองของหน้ารายการใช้ variant="ink" พร้อม count (ไม่เกินประมาณ 4 ตัวเลือก), dark สำหรับแท็บ, light สำหรับกลุ่มปุ่ม.'],
  Tabs: ['Navigation', 280, 'Tabs', 'variant="pill" หรือ "line" เลื่อนด้วยปุ่มลูกศรได้.'],
  Badge: ['Feedback', 260, 'StatusPill, DeltaBadge, CountBadge, IconButton', 'ป้ายสถานะและตัวเลข สีสถานะใช้ตามความหมายเท่านั้น.'],
  Modal: ['Feedback', 620, 'Modal, ConfirmDialog, confirm(), FormSection', 'กล่องโต้ตอบ header, body เลื่อนได้, footer คงที่. centered ใช้กับกล่องยืนยันและผลลัพธ์เท่านั้น. กดปุ่มเพื่อเปิดดู.'],
  Feedback: ['Feedback', 620, 'Alert, toast, Toaster', 'Alert คือข้อความในหน้า ส่วน toast.success/error/info คือข้อความชั่วคราวมุมขวาล่าง.'],
  Loading: ['Feedback', 420, 'Progress, Slider, Spinner, Skeleton', 'ใช้ Skeleton ตอนโหลดครั้งแรก ระหว่าง refetch ให้คงข้อมูลเดิมไว้.'],
  DataTable: ['Data', 520, 'RecordTable, DataTable, ListToolbar, FilterSelect', 'ตารางรายการทุกตารางใช้ RecordTable หรือ DataTable ห้ามเขียน <table> เอง ทุกคอลัมน์ข้อมูลต้อง sort ได้.'],
  Pagination: ['Data', 380, 'Pagination, EmptyState', 'variant numbers หรือ jump (เมื่อหน้าเยอะ). EmptyState ใช้ภาพเดียวกันทุกตาราง.'],
  Progression: ['Data', 620, 'StepProgress, StageTracker, Timeline, SummaryBar', 'แสดงขั้นตอนของเอกสารและแถบสรุปท้ายหน้ากรอกข้อมูล.'],
  Overlays: ['Overlays', 400, 'Tooltip, Dropdown, Popover, Sheet', 'ชั้นลอย ปิดด้วยการคลิกข้างนอกหรือ Esc. Dropdown เปิดได้ครั้งละหนึ่ง.'],
  Misc: ['Navigation', 520, 'Breadcrumb, Separator, Accordion, InputOTP, Avatar, Kbd', 'ส่วนประกอบเสริม.'],
}
for (const name of names) {
  const [group, height, subtitle, doc] = C[name]
  w(`project/components/${name}/preview.html`, `<!-- @dsCard group="${group}" height=${height} subtitle='${subtitle.replaceAll('"', '')}' -->
<!doctype html><html lang="th"><head><meta charset="utf-8"></head><body style="margin:0;background:var(--color-bg)"><div id="root" style="padding:1.25rem"></div><script>SaleUI.render('${name}', document.getElementById('root'))</script></body></html>
`)
  w(`project/components/${name}/README.md`, `# ${name}\n\n${doc}\n\nExport: ${subtitle}. Import จาก \`@/components/ui\`${name === 'StatCard' ? ' ไม่ได้ ให้ import จาก feature dashboard' : ''}.\n`)
}

// local check page
w('check.html', `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="check-tokens.css"><link rel="stylesheet" href="project/components/bundle.css"></head><body style="margin:0;width:1100px"><script src="project/components/bundle.js"></script><script>
window.onerror=(m)=>{document.body.insertAdjacentHTML('afterbegin','<pre>ERR '+m+'</pre>')}
for (const n of ${JSON.stringify(names)}) { const h=document.createElement('h2'); h.textContent=n; const d=document.createElement('div'); d.style.padding='1rem'; document.body.append(h,d); try { SaleUI.render(n,d) } catch(e) { d.textContent=e.message } }
setTimeout(()=>{ const empty=[...document.querySelectorAll('body>div')].filter(d=>!d.children.length).length; document.title='empty='+empty+' height='+document.body.scrollHeight },800)
</script></body></html>`)
w('check-tokens.css', ':root{' + [...color, ...radius, ...shadow].map((t) => `--${t.name}:${t.value};`).join('') + '}')
console.log('colors', color.length, 'radius', radius.length, 'shadow', shadow.length, 'components', names.length, 'js', js.length, 'css', bcss.length)
