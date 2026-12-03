import { useState } from 'react'
import { PageHeading } from '@/components/layout/PageHeading'
import { Alert, Button, Card, CardHeader, DataTable, TextField, type DataTableColumn } from '@/components/ui'
import { shouldUseRealApi } from '@/config/env'
import { useAuditStore } from '@/features/audit/store'
import type { AuditLog } from '@/features/audit/types'
import { LineConfigCard } from '@/features/line/LineConfigCard'
import { formatDateTime, formatNumber } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import { useSettingsQuery, useUpdateSettings } from './api'
import { defaultSettings, settingByKey, settingDefinitions, settingGroups, validateSettings, type SettingKey, type Settings } from './definitions'

type Draft = Record<SettingKey, string>

const fromDraft = (draft: Draft) => Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim() === '' ? NaN : Number(v)])) as Settings

const withUnit = (key: SettingKey, value: number) => `${formatNumber(value)} ${settingByKey(key).unit}`

/** System-wide business rules, admin only. Every value only drives warnings; reports always use the current value. */
export function SettingsPage() {
  const settingsQuery = useSettingsQuery()
  const values = settingsQuery.data ?? defaultSettings
  const updateSettings = useUpdateSettings()
  const isRealSettings = shouldUseRealApi('/settings')
  const logs = useAuditStore((s) => s.logs)
  const history = isRealSettings ? [] : logs.filter((l) => l.entityType === 'SystemSetting')

  const [edits, setEdits] = useState<Partial<Draft>>({})
  const [serverErrors, setServerErrors] = useState<Partial<Record<SettingKey, string>>>({})
  const [submitError, setSubmitError] = useState('')

  const draft = Object.fromEntries(settingDefinitions.map((d) => [d.key, edits[d.key] ?? String(values[d.key])])) as Draft
  const next = fromDraft(draft)
  const clientErrors = validateSettings(next)
  const errors: Partial<Record<SettingKey, string>> = { ...serverErrors, ...clientErrors }
  const dirty = settingDefinitions.some((d) => next[d.key] !== values[d.key])

  const set = (key: SettingKey, value: string) => {
    setEdits((e) => ({ ...e, [key]: value }))
    setServerErrors((prev) => ({ ...prev, [key]: undefined }))
    setSubmitError('')
  }

  const resetEdits = () => {
    setEdits({})
    setServerErrors({})
    setSubmitError('')
  }

  const submit = async () => {
    if (updateSettings.isPending || Object.keys(clientErrors).length > 0) return
    const changedCount = settingDefinitions.filter((d) => next[d.key] !== values[d.key]).length
    if (changedCount === 0) return
    setSubmitError('')
    setServerErrors({})
    try {
      await updateSettings.mutateAsync(next)
      setEdits({})
      toast.success(`บันทึกแล้ว ${changedCount} ค่า`)
    } catch (err) {
      const apiErr = toApiError(err)
      const mapped: Partial<Record<SettingKey, string>> = {}
      const validKeys = new Set<string>(settingDefinitions.map((d) => d.key))
      for (const [field, msg] of Object.entries(apiErr.fieldErrors)) {
        const key = field.startsWith('values.') ? field.slice('values.'.length) : field
        if (validKeys.has(key)) mapped[key as SettingKey] = msg
      }
      setServerErrors(mapped)
      setSubmitError(apiErr.message)
    }
  }

  const right = { headerClassName: 'text-right', cellClassName: 'text-right tabular-nums' }
  const columns: DataTableColumn<AuditLog>[] = [
    { key: 'at', label: 'เมื่อ', sortValue: (l) => l.occurredAt, render: (l) => formatDateTime(l.occurredAt) },
    { key: 'setting', label: 'ค่า', sortValue: (l) => l.entityLabel ?? '', render: (l) => l.entityLabel },
    { key: 'from', label: 'จาก', sortable: false, render: (l) => l.changes[0]?.from, ...right },
    { key: 'to', label: 'เป็น', sortable: false, render: (l) => l.changes[0]?.to, ...right },
    { key: 'by', label: 'โดย', sortValue: (l) => l.actorName, render: (l) => l.actorName },
  ]

  return (
    <>
      <PageHeading section="ผู้ดูแลระบบ" title="ตั้งค่าระบบ" subtitle="เกณฑ์ใช้เตือนเท่านั้น ไม่บล็อกการทำงาน และรายงานย้อนหลังคิดใหม่ตามค่าปัจจุบัน" />
      <div className="flex flex-col gap-4">
        <LineConfigCard />
        {settingsQuery.isError && (
          <Alert
            tone="danger"
            title={toApiError(settingsQuery.error).message}
            action={
              <Button size="sm" variant="soft" onClick={() => void settingsQuery.refetch()}>
                ลองใหม่
              </Button>
            }
          />
        )}
        {submitError && <Alert tone="danger" title={submitError} />}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {settingGroups.map((g) => (
            <Card key={g.id} inset>
              <CardHeader title={g.label} subtitle={g.description} />
              <div className="flex flex-col gap-5">
                {settingDefinitions
                  .filter((d) => d.group === g.id)
                  .map((d) => {
                    const changed = next[d.key] !== d.defaultValue
                    return (
                      <div key={d.key} className="flex items-start gap-2">
                        <TextField
                          containerClassName="flex-1"
                          label={`${d.label} (${d.unit})`}
                          type="number"
                          inputMode="decimal"
                          min={d.min}
                          max={d.max}
                          value={draft[d.key]}
                          onChange={(e) => set(d.key, e.target.value)}
                          error={errors[d.key]}
                          hint={d.hint}
                        />
                        {changed && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="mt-8 shrink-0"
                            tooltip={`ค่าเริ่มต้น ${withUnit(d.key, defaultSettings[d.key])}`}
                            onClick={() => set(d.key, String(defaultSettings[d.key]))}
                          >
                            คืนค่าเริ่มต้น
                          </Button>
                        )}
                      </div>
                    )
                  })}
              </div>
            </Card>
          ))}
        </div>

        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={!dirty || updateSettings.isPending} onClick={resetEdits}>
            ยกเลิกการแก้
          </Button>
          <Button disabled={!dirty || Object.keys(clientErrors).length > 0} loading={updateSettings.isPending} onClick={() => void submit()}>
            บันทึก
          </Button>
        </div>

        <Card>
          <CardHeader title="ประวัติการแก้ค่า" subtitle="เก็บไว้ตรวจสอบเท่านั้น ไม่มีผลกับการคำนวณ" />
          {isRealSettings ? (
            <p className="text-sm text-muted">ประวัติการแก้ค่ายังไม่เปิดใช้งานกับระบบจริง</p>
          ) : (
            <DataTable
              columns={columns}
              rows={history}
              rowKey={(l) => l.id}
              defaultSort={{ key: 'at', dir: 'desc' }}
              pageSize={10}
              emptyTitle="ยังไม่มีการแก้ค่า"
              emptyDescription="ทุกค่ายังเป็นค่าเริ่มต้น"
            />
          )}
        </Card>
      </div>
    </>
  )
}
