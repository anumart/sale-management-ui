import { useState } from 'react'
import { IconUsers } from '@/components/icons'
import { Button, FormStatus, Modal, Select, TextArea, TextField, focusFirstInvalid, guardDiscard } from '@/components/ui'
import { toast } from '@/stores/toastStore'

const empty = { name: '', phone: '', market: '', credit: '', note: '' }

const MARKETS = ['ปากคลองตลาด', 'ตลาดสี่มุมเมือง', 'ตลาดไท'].map((v) => ({ value: v, label: v }))

/** Sample form modal of the UI Kit: errors, footer status and the discard question. Saves nothing. */
export function SupplierFormDemo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [values, setValues] = useState(empty)
  const [error, setError] = useState('')
  const set = (key: keyof typeof empty, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (key === 'name') setError('')
  }

  const close = () => {
    setValues(empty)
    setError('')
    onClose()
  }
  const requestClose = guardDiscard(Object.values(values).some(Boolean), close)

  const save = () => {
    if (!values.name.trim()) {
      setError('กรุณากรอกชื่อผู้ขาย')
      focusFirstInvalid()
      return
    }
    toast.success(`เพิ่ม ${values.name.trim()} แล้ว (ตัวอย่าง)`)
    close()
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      icon={<IconUsers />}
      title="เพิ่มผู้ขายด่วน"
      description="กรอกข้อมูลพื้นฐาน แก้ไขเพิ่มเติมได้ภายหลัง"
      footer={
        <>
          <FormStatus errorCount={error ? 1 : 0} />
          <Button variant="soft" onClick={requestClose}>
            ยกเลิก
          </Button>
          <Button onClick={save}>บันทึก</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <TextField label="ชื่อผู้ขาย" required placeholder="เช่น สวนกุหลาบตัวอย่าง" value={values.name} onChange={(e) => set('name', e.target.value)} error={error} />
        <TextField label="เบอร์โทร" type="tel" placeholder="08x-xxx-xxxx" value={values.phone} onChange={(e) => set('phone', e.target.value)} />
        <Select label="ตลาด" placeholder="เลือกตลาด" options={MARKETS} value={values.market} onChange={(v) => set('market', v)} />
        <TextField label="เครดิต (วัน)" type="number" min={0} inputMode="numeric" placeholder="0" value={values.credit} onChange={(e) => set('credit', e.target.value)} />
        <TextArea label="หมายเหตุ" placeholder="รายละเอียดเพิ่มเติม" value={values.note} onChange={(e) => set('note', e.target.value)} containerClassName="sm:col-span-2" />
      </div>
    </Modal>
  )
}
