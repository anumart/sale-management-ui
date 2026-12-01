import { useState } from 'react'
import { Button, Card, CardHeader, Switch, TextField } from '@/components/ui'
import { useMe } from '@/features/auth/api'
import { useUsersStore } from '@/features/users/store'
import { toast } from '@/stores/toastStore'
import { useLineConfigStore, type LineConfig, type LineSecrets } from './configStore'

const noSecrets: LineSecrets = { messagingSecret: '', messagingToken: '', loginSecret: '' }

/** The system builds these; the admin copies them into LINE Developers */
function CopyField({ label, value }: { label: string; value: string }) {
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => toast.success(`คัดลอก ${label} แล้ว`),
      () => toast.error('คัดลอกไม่ได้ ให้เลือกข้อความแล้วคัดลอกเอง'),
    )
  return (
    <div className="flex items-end gap-2">
      <TextField label={label} readOnly value={value} containerClassName="mb-0 min-w-0 flex-1" />
      <Button variant="soft" outlined onClick={copy}>
        คัดลอก
      </Button>
    </div>
  )
}

export function LineConfigCard() {
  const config = useLineConfigStore((s) => s.config)
  const save = useLineConfigStore((s) => s.save)
  const { data: me } = useMe()
  const myLine = useUsersStore((s) => s.users.find((u) => u.id === me?.id)?.lineStatus)
  const [draft, setDraft] = useState(config)
  const [secrets, setSecrets] = useState(noSecrets)

  const dirty = JSON.stringify(draft) !== JSON.stringify(config) || Object.values(secrets).some(Boolean)
  const set = (patch: Partial<LineConfig>) => setDraft((d) => ({ ...d, ...patch }))
  const base = draft.appBaseUrl.replace(/\/+$/, '')

  const secretField = (key: keyof LineSecrets, label: string, tail: string) => (
    <TextField
      label={label}
      type="password"
      autoComplete="new-password"
      placeholder={tail ? `••••${tail}` : 'ยังไม่ได้กรอก'}
      hint="กรอกเมื่อต้องการเปลี่ยน ดูค่าเดิมไม่ได้"
      value={secrets[key]}
      onChange={(e) => setSecrets((s) => ({ ...s, [key]: e.target.value }))}
    />
  )

  const submit = () => {
    if (base && !/^https:\/\//.test(base)) return toast.error('App base URL ต้องขึ้นต้นด้วย https://')
    if (!save({ ...draft, appBaseUrl: base }, secrets)) return
    setDraft({ ...useLineConfigStore.getState().config })
    setSecrets(noSecrets)
    toast.success('บันทึกค่า LINE OA แล้ว')
  }

  const test = () => {
    if (!config.enabled) return toast.error('การส่ง LINE ปิดอยู่')
    if (myLine !== 'linked') return toast.error('เชื่อมต่อ LINE ของคุณที่หน้าโปรไฟล์ก่อน')
    toast.success('ส่งข้อความทดสอบแล้ว (จำลอง)')
  }

  return (
    <Card inset>
      <CardHeader title="LINE OA" subtitle="ใช้ส่งแจ้งเตือนผ่าน LINE ของบริษัท ปิดแล้วจะแจ้งในระบบอย่างเดียว" />
      <Switch label="เปิดการส่ง LINE" checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="mb-5" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Messaging API: Channel ID" value={draft.messagingChannelId} onChange={(e) => set({ messagingChannelId: e.target.value })} />
        {secretField('messagingSecret', 'Messaging API: Channel secret', config.messagingSecretTail)}
        {secretField('messagingToken', 'Messaging API: Channel access token', config.messagingTokenTail)}
        <TextField label="LINE Login: Channel ID" value={draft.loginChannelId} onChange={(e) => set({ loginChannelId: e.target.value })} />
        {secretField('loginSecret', 'LINE Login: Channel secret', config.loginSecretTail)}
        <TextField label="Basic ID / ลิงก์เพิ่มเพื่อน" value={draft.basicId} onChange={(e) => set({ basicId: e.target.value })} />
        <TextField label="App base URL" placeholder="https://app.example.com" value={draft.appBaseUrl} onChange={(e) => set({ appBaseUrl: e.target.value })} containerClassName="sm:col-span-2" />
        <CopyField label="Webhook URL" value={`${base}/api/line/webhook`} />
        <CopyField label="Callback URL" value={`${base}/api/line/callback`} />
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="soft" outlined onClick={test}>
          ทดสอบส่ง
        </Button>
        <Button
          variant="outline"
          disabled={!dirty}
          onClick={() => {
            setDraft(config)
            setSecrets(noSecrets)
          }}
        >
          ยกเลิกการแก้
        </Button>
        <Button disabled={!dirty} onClick={submit}>
          บันทึก
        </Button>
      </div>
    </Card>
  )
}
