import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { IconEye } from '@/components/icons'
import { PageHeading } from '@/components/layout/PageHeading'
import { Button, DateRangePicker, FilterSheet, ListToolbar, Modal, MultiSelectList, RecordTable, SectionHeading, useFilterSheet, type CriteriaChip, type DataTableColumn } from '@/components/ui'
import { roleLabel } from '@/features/users/utils'
import type { Role } from '@/features/users/types'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, dateRangeText, inDateRange, matchesText } from '@/lib/criteria'
import { formatDateTime } from '@/lib/format'
import { toast } from '@/stores/toastStore'
import { logAudit, useAuditStore } from './store'
import type { AuditAction, AuditLog } from './types'
import { actionLabel, entityLabel, entityLink } from './utils'

interface Criteria {
  query: string
  actors: string[]
  actions: string[]
  entities: string[]
  from: string
  to: string
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The page opens on the last 7 days */
const defaults = (): Criteria => ({ query: '', actors: [], actions: [], entities: [], from: ymd(new Date(Date.now() - 6 * 86_400_000)), to: ymd(new Date()) })

const roleName = (role: string | null) => (role ? (roleLabel[role as Role] ?? role) : '')

function downloadCsv(rows: AuditLog[]) {
  // A leading = + - @ would run as a formula in a spreadsheet
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`
  const lines = [
    ['เวลา', 'ผู้ใช้', 'role', 'การกระทำ', 'ชนิดข้อมูล', 'ข้อมูล', 'สรุป', 'สิ่งที่เปลี่ยน'],
    ...rows.map((l) => [
      l.occurredAt,
      l.actorName,
      roleName(l.actorRole),
      actionLabel[l.action],
      entityLabel(l.entityType),
      l.entityLabel ?? '',
      l.summary,
      l.changes.map((c) => `${c.label}: ${c.from} → ${c.to}`).join(' | '),
    ]),
  ]
  // The BOM makes Excel read Thai text as UTF-8
  const url = URL.createObjectURL(new Blob(['﻿' + lines.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `audit-log-${ymd(new Date())}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AuditLogPage() {
  const logs = useAuditStore((s) => s.logs)
  const [initial] = useState(defaults)
  const { criteria, update, clear, page, setPage } = useListCriteria(initial)
  const sheet = useFilterSheet()
  const [opened, setOpened] = useState<AuditLog | null>(null)

  const needle = criteria.query.trim().toLowerCase()
  const rows = logs.filter(
    (l) =>
      (!criteria.actors.length || criteria.actors.includes(l.actorName)) &&
      (!criteria.actions.length || criteria.actions.includes(l.action)) &&
      (!criteria.entities.length || criteria.entities.includes(l.entityType)) &&
      inDateRange(l.occurredAt, criteria.from, criteria.to) &&
      matchesText(needle, l.entityLabel, l.summary),
  )

  const actorCounts = countBy(logs, (l) => l.actorName)
  const actionCounts = countBy(logs, (l) => l.action)
  const entityCounts = countBy(logs, (l) => l.entityType)

  const chipsFor = (key: 'actors' | 'actions' | 'entities', label: string, text: (v: string) => string): CriteriaChip[] =>
    criteria[key].map((v) => ({ key: `${key}-${v}`, label, value: text(v), onRemove: () => update({ [key]: criteria[key].filter((x) => x !== v) }) }))
  const chips: CriteriaChip[] = [
    ...(criteria.from || criteria.to ? [{ key: 'date', label: 'ช่วงวัน', value: dateRangeText(criteria.from, criteria.to), onRemove: () => update({ from: '', to: '' }) }] : []),
    ...chipsFor('actors', 'ผู้ใช้', (v) => v),
    ...chipsFor('actions', 'การกระทำ', (v) => actionLabel[v as AuditAction]),
    ...chipsFor('entities', 'ข้อมูล', entityLabel),
  ]

  const exportCsv = () => {
    if (rows.length === 0) return toast.error('ไม่มีรายการให้ส่งออก')
    downloadCsv(rows)
    logAudit({ action: 'export', entityType: 'AuditLog', summary: `ส่งออก CSV ${rows.length} รายการ` })
  }

  const columns: DataTableColumn<AuditLog>[] = [
    { key: 'at', label: 'เวลา', sortValue: (l) => l.occurredAt, render: (l) => formatDateTime(l.occurredAt) },
    {
      key: 'actor',
      label: 'ผู้ใช้',
      sortValue: (l) => l.actorName,
      render: (l) => (
        <>
          <p className="font-semibold">{l.actorName}</p>
          <p className="text-sm text-muted">{roleName(l.actorRole)}</p>
        </>
      ),
    },
    { key: 'action', label: 'การกระทำ', sortValue: (l) => actionLabel[l.action], render: (l) => actionLabel[l.action] },
    {
      key: 'entity',
      label: 'ข้อมูล',
      sortValue: (l) => l.entityLabel ?? '',
      render: (l) => {
        const to = entityLink(l)
        return (
          <>
            <p>{to ? <Link to={to} className="font-semibold hover:underline">{l.entityLabel}</Link> : (l.entityLabel ?? '—')}</p>
            <p className="text-sm text-muted">{entityLabel(l.entityType)}</p>
          </>
        )
      },
    },
    { key: 'summary', label: 'สรุป', sortValue: (l) => l.summary, render: (l) => <span className="text-muted">{l.summary}</span> },
  ]

  return (
    <>
      <PageHeading section="ผู้ดูแลระบบ" title="Audit Log" />
      <section>
        <SectionHeading
          title="บันทึกการใช้งาน"
          subtitle="เพิ่มได้อย่างเดียว แก้หรือลบไม่ได้"
          action={
            <Button variant="outline" onClick={exportCsv}>
              ส่งออก CSV
            </Button>
          }
        />
        <ListToolbar
          searchLabel="ค้นหา Audit Log"
          searchPlaceholder="ค้นหาเลขเอกสาร, ชื่อ"
          query={criteria.query}
          onQueryChange={(query) => update({ query })}
          sheetCount={chips.length}
          onOpenSheet={sheet.openSheet}
          chips={chips}
          resultText={`พบ ${rows.length} จาก ${logs.length} รายการ`}
          hasCriteria={JSON.stringify(criteria) !== JSON.stringify(initial)}
          onClear={clear}
        />
        <RecordTable
          columns={columns}
          rows={rows}
          rowKey={(l) => l.id}
          defaultSort={{ key: 'at', dir: 'desc' }}
          page={page}
          onPageChange={setPage}
          emptyTitle="ไม่พบรายการ"
          emptyDescription="ลองขยายช่วงวันหรือลดเงื่อนไข"
          renderActions={(l) => (
            <Button size="sm" variant="soft" iconOnly round outlined aria-label="รายละเอียด" tooltip="รายละเอียด" onClick={() => setOpened(l)}>
              <IconEye />
            </Button>
          )}
        />
      </section>

      <FilterSheet open={sheet.open} onClose={sheet.closeSheet} title="ตัวกรอง Audit Log" resultCount={rows.length} onClear={() => update({ actors: [], actions: [], entities: [], from: '', to: '' })}>
        <DateRangePicker label="ช่วงวัน" from={criteria.from} to={criteria.to} onChange={(from, to) => update({ from, to })} />
        <MultiSelectList label="ผู้ใช้" options={[...actorCounts].map(([value, count]) => ({ value, label: value, count }))} value={criteria.actors} onChange={(actors) => update({ actors })} />
        <MultiSelectList label="การกระทำ" options={[...actionCounts].map(([value, count]) => ({ value, label: actionLabel[value as AuditAction], count }))} value={criteria.actions} onChange={(actions) => update({ actions })} />
        <MultiSelectList label="ชนิดข้อมูล" options={[...entityCounts].map(([value, count]) => ({ value, label: entityLabel(value), count }))} value={criteria.entities} onChange={(entities) => update({ entities })} />
      </FilterSheet>

      <Modal
        open={!!opened}
        onClose={() => setOpened(null)}
        title={opened ? actionLabel[opened.action] : ''}
        description={opened ? `${entityLabel(opened.entityType)} ${opened.entityLabel ?? ''} · ${opened.actorName} · ${formatDateTime(opened.occurredAt)}` : ''}
        footer={
          <Button variant="soft" onClick={() => setOpened(null)}>
            ปิด
          </Button>
        }
      >
        {opened && (
          <div className="space-y-4">
            <p>{opened.summary}</p>
            {opened.changes.length > 0 && (
              <div className="overflow-x-auto">
                <table className="data-table w-full text-sm">
                  <thead>
                    <tr>
                      <th>ฟิลด์</th>
                      <th>ค่าเดิม</th>
                      <th>ค่าใหม่</th>
                    </tr>
                  </thead>
                  <tbody>
                    {opened.changes.map((c) => (
                      <tr key={c.field}>
                        <td className="font-semibold">{c.label}</td>
                        <td className="wrap-anywhere">{c.from}</td>
                        <td className="wrap-anywhere">{c.to}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <dl className="text-sm text-muted wrap-anywhere">
              <div>IP: {opened.ipAddress ?? '—'}</div>
              <div>อุปกรณ์: {opened.userAgent ?? '—'}</div>
              <div>Request id: {opened.requestId ?? '—'}</div>
            </dl>
          </div>
        )}
      </Modal>
    </>
  )
}
