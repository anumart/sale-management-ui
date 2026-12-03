import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { IconCheck, IconClose, IconEdit, IconLock, IconPlus, IconPower } from '@/components/icons'
import { PageHeading } from '@/components/layout/PageHeading'
import { Alert, Button, FilterSelect, ListToolbar, Modal, RecordTable, SectionHeading, SegmentedControl, StatusPill, listFilterClass, type DataTableColumn } from '@/components/ui'
import { useMe } from '@/features/auth/api'
import { env } from '@/config/env'
import { useListCriteria } from '@/hooks/useListCriteria'
import { countBy, matchesText, sumCounts } from '@/lib/criteria'
import { formatDateTime } from '@/lib/format'
import { toApiError } from '@/lib/http'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useActivateUser, useDeactivateUser, useResetPassword, useUnlockUser, useUsers, userKeys } from './api'
import { roles, type Role, type UserRecord, type UserStatus } from './types'
import { UserFormModal } from './UserFormModal'
import { useUsersStore } from './store'
import { formatPhone, fullName, roleLabel, roleTone } from './utils'

const stateLabel: Record<UserStatus, string> = { active: 'ใช้งาน', inactive: 'ปิดบัญชี', locked: 'ล็อก' }
const stateTone = { active: 'success', inactive: 'neutral', locked: 'danger' } as const

interface Criteria {
  query: string
  state: UserStatus | 'all'
  role: Role | 'all'
}
const emptyCriteria: Criteria = { query: '', state: 'all', role: 'all' }
const wideOnly = 'max-[68.75rem]:hidden'

export function UsersPage() {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const usersQuery = useUsers()
  const users = usersQuery.data ?? []
  const resetPassword = useResetPassword()
  const unlockUser = useUnlockUser()
  const activateUser = useActivateUser()
  const deactivateUser = useDeactivateUser()

  const { criteria, update, clear, page, setPage } = useListCriteria(emptyCriteria)
  // `{}` = add, `{ item }` = edit, null = closed
  const [form, setForm] = useState<{ item?: UserRecord } | null>(null)
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null)

  const needle = criteria.query.trim().toLowerCase()
  const matches = (u: UserRecord, skip?: 'state' | 'role') => {
    if (skip !== 'state' && criteria.state !== 'all' && u.status !== criteria.state) return false
    if (skip !== 'role' && criteria.role !== 'all' && u.role !== criteria.role) return false
    return matchesText(needle, fullName(u), u.phone, formatPhone(u.phone))
  }
  const rows = users.filter((u) => matches(u))
  const stateCounts = countBy(users.filter((u) => matches(u, 'state')), (u) => u.status)
  const roleCounts = countBy(users.filter((u) => matches(u, 'role')), (u) => u.role)
  const hasCriteria = !!criteria.query || criteria.state !== 'all' || criteria.role !== 'all'

  const ask = (title: string, message: string, confirmLabel: string, tone: 'danger' | 'primary' = 'primary') => confirm({ title, message, confirmLabel, tone })

  // LINE unlink stays mock-only (ui-api-gaps: LINE is mock in round 1); hidden when /users hits the real API (no DELETE /users/{id}/line yet)
  const showLineUnlink = env.useMock && !env.realApiGroups.has('users')

  const handleUnlink = async (u: UserRecord) => {
    if (!(await ask(`ยกเลิกการเชื่อม LINE ของ ${fullName(u)}?`, 'ผู้ใช้จะได้รับแจ้งเตือนในระบบเท่านั้น', 'ยกเลิกการเชื่อม', 'danger'))) return
    useUsersStore.getState().unlinkLine(u.id)
    void queryClient.invalidateQueries({ queryKey: userKeys.all })
    toast.success('ยกเลิกการเชื่อม LINE แล้ว')
  }

  const handleActionError = (err: unknown) => {
    const apiErr = toApiError(err)
    toast.error(apiErr.message)
    if (apiErr.status === 409) void queryClient.invalidateQueries({ queryKey: userKeys.all })
  }

  const handleReset = async (u: UserRecord) => {
    if (!(await ask(`รีเซ็ตรหัสของ ${fullName(u)}?`, 'รหัสเดิมใช้ไม่ได้ทันที และผู้ใช้ต้องตั้งรหัสใหม่เมื่อเข้าสู่ระบบ', 'รีเซ็ตรหัส'))) return
    try {
      const res = await resetPassword.mutateAsync(u.id)
      setTemp({ name: fullName(u), password: res.temporaryPassword })
    } catch (err) {
      handleActionError(err)
    }
  }

  const handleToggle = async (u: UserRecord) => {
    const isActive = u.status !== 'inactive'
    const label = isActive ? 'ปิดบัญชี' : 'เปิดบัญชี'
    if (!(await ask(`${label} ${fullName(u)}?`, isActive ? 'ผู้ใช้จะออกจากระบบและเข้าใช้ไม่ได้ ชื่อยังอยู่ในเอกสารเดิม' : 'ผู้ใช้จะเข้าสู่ระบบได้อีกครั้ง', label, isActive ? 'danger' : 'primary'))) return
    try {
      if (isActive) await deactivateUser.mutateAsync(u.id)
      else await activateUser.mutateAsync(u.id)
      toast.success(`${label} ${fullName(u)} แล้ว`)
    } catch (err) {
      handleActionError(err)
    }
  }

  const handleUnlock = async (u: UserRecord) => {
    try {
      await unlockUser.mutateAsync(u.id)
      toast.success(`ปลดล็อก ${fullName(u)} แล้ว`)
    } catch (err) {
      handleActionError(err)
    }
  }

  const columns: DataTableColumn<UserRecord>[] = [
    {
      key: 'name',
      label: 'ผู้ใช้',
      sortValue: (u) => fullName(u),
      render: (u) => (
        <>
          <p className="font-semibold">
            {fullName(u)}
            {u.id === me?.id && <span className="font-normal text-muted"> (คุณ)</span>}
          </p>
          <p className="text-sm text-muted tabular-nums">{formatPhone(u.phone)}</p>
        </>
      ),
    },
    { key: 'role', label: 'Role', sortValue: (u) => u.role, render: (u) => <StatusPill tone={roleTone[u.role]}>{roleLabel[u.role]}</StatusPill> },
    {
      key: 'line',
      label: 'LINE',
      headerClassName: wideOnly,
      cellClassName: wideOnly,
      sortValue: (u) => (u.lineUserId ? 'linked' : 'unlinked'),
      render: (u) => <StatusPill tone={u.lineUserId ? 'success' : 'neutral'}>{u.lineUserId ? 'เชื่อมแล้ว' : 'ยังไม่เชื่อม'}</StatusPill>,
    },
    { key: 'login', label: 'เข้าใช้ล่าสุด', headerClassName: wideOnly, cellClassName: wideOnly, sortValue: (u) => u.lastLoginAt ?? '', render: (u) => (u.lastLoginAt ? formatDateTime(u.lastLoginAt) : '—') },
    { key: 'status', label: 'สถานะ', sortValue: (u) => u.status, render: (u) => <StatusPill tone={stateTone[u.status]}>{stateLabel[u.status]}</StatusPill> },
  ]

  const action = (label: string, u: UserRecord, variant: 'soft' | 'danger' | 'accent' | 'primary', icon: React.ReactNode, onClick: () => void) => (
    <Button size="sm" variant={variant} iconOnly round outlined aria-label={`${label} ${fullName(u)}`} tooltip={label} onClick={onClick}>
      {icon}
    </Button>
  )

  return (
    <>
      <PageHeading section="ผู้ดูแลระบบ" title="จัดการผู้ใช้" />
      <section>
        <SectionHeading
          title="ผู้ใช้ทั้งหมด"
          subtitle="ไม่มีการลบผู้ใช้ ให้ปิดบัญชีแทน"
          action={
            <Button onClick={() => setForm({})}>
              <IconPlus />
              เพิ่มผู้ใช้
            </Button>
          }
        />
        {usersQuery.isError ? (
          <Alert
            tone="danger"
            title={toApiError(usersQuery.error).message}
            action={
              <Button size="sm" variant="soft" onClick={() => void usersQuery.refetch()}>
                ลองใหม่
              </Button>
            }
          />
        ) : (
          <>
            <ListToolbar
              searchLabel="ค้นหาผู้ใช้"
              searchPlaceholder="ค้นหาชื่อ, เบอร์โทร"
              query={criteria.query}
              onQueryChange={(query) => update({ query })}
              filters={
                <>
                  <SegmentedControl
                    variant="ink"
                    aria-label="สถานะ"
                    value={criteria.state}
                    onChange={(state) => update({ state })}
                    options={[
                      { value: 'all' as const, label: 'ทั้งหมด', count: sumCounts(stateCounts) },
                      ...(['active', 'locked', 'inactive'] as UserStatus[]).map((s) => ({ value: s, label: stateLabel[s], count: stateCounts.get(s) ?? 0 })),
                    ]}
                    className={listFilterClass}
                  />
                  <FilterSelect
                    label="Role"
                    value={criteria.role}
                    neutralValue="all"
                    onChange={(role) => update({ role })}
                    options={[{ value: 'all' as const, label: 'ทุก role', count: sumCounts(roleCounts) }, ...roles.map((r) => ({ value: r, label: roleLabel[r], count: roleCounts.get(r) ?? 0 }))]}
                    className="w-full sm:w-56"
                  />
                </>
              }
              resultText={`พบ ${rows.length} จาก ${users.length} คน`}
              hasCriteria={hasCriteria}
              onClear={clear}
            />
            <RecordTable
              columns={columns}
              rows={rows}
              rowKey={(u) => u.id}
              page={page}
              onPageChange={setPage}
              loading={usersQuery.isPending}
              fetching={usersQuery.isFetching && !usersQuery.isPending}
              emptyTitle="ไม่พบผู้ใช้"
              emptyDescription={hasCriteria ? 'ลองลดเงื่อนไขหรือกด "ล้างเงื่อนไข"' : undefined}
              renderActions={(u) => (
                <>
                  {action('แก้ไข', u, 'soft', <IconEdit />, () => setForm({ item: u }))}
                  {action('รีเซ็ตรหัส', u, 'soft', <IconLock />, () => void handleReset(u))}
                  {u.status === 'locked' && action('ปลดล็อก', u, 'primary', <IconCheck />, () => void handleUnlock(u))}
                  {showLineUnlink && u.lineUserId && action('ยกเลิกการเชื่อม LINE', u, 'danger', <IconClose />, () => void handleUnlink(u))}
                  {u.id !== me?.id &&
                    action(u.status === 'inactive' ? 'เปิดบัญชี' : 'ปิดบัญชี', u, u.status === 'inactive' ? 'accent' : 'danger', <IconPower />, () => void handleToggle(u))}
                </>
              )}
            />
          </>
        )}
      </section>

      <UserFormModal open={!!form} onClose={() => setForm(null)} user={form?.item} onCreated={(name, password) => setTemp({ name, password })} />

      <Modal
        open={!!temp}
        onClose={() => setTemp(null)}
        centered
        tone="success"
        icon={<IconCheck />}
        title="รหัสชั่วคราว"
        description={`ส่งให้ ${temp?.name ?? ''} รหัสนี้แสดงครั้งเดียว`}
        detail={<code className="text-title font-semibold select-all">{temp?.password}</code>}
        footer={
          <Button variant="success" onClick={() => setTemp(null)}>
            รับทราบ
          </Button>
        }
      />
    </>
  )
}
