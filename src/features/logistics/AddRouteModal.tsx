import { useEffect, useState } from 'react'
import { IconMapPin } from '@/components/icons'
import { Button, Checkbox, Modal, TextField } from '@/components/ui'
import { toast } from '@/stores/toastStore'
import { useLogisticsStore } from './store'
import { dayLabel, daysOfWeek, type DayOfWeek, type VehicleRoute } from './types'

export interface AddRouteModalProps {
  open: boolean
  onClose: () => void
  /** Editing this route; omit to create a new one */
  route?: VehicleRoute
}

const weekdays: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

export function AddRouteModal({ open, onClose, route }: AddRouteModalProps) {
  const addVehicleRoute = useLogisticsStore((s) => s.addVehicleRoute)
  const updateVehicleRoute = useLogisticsStore((s) => s.updateVehicleRoute)
  const [routeName, setRouteName] = useState('')
  const [description, setDescription] = useState('')
  const [runDays, setRunDays] = useState<DayOfWeek[]>(weekdays)
  const [error, setError] = useState('')
  const [daysError, setDaysError] = useState('')

  useEffect(() => {
    if (!open) return
    setRouteName(route?.routeName ?? '')
    setDescription(route?.description ?? '')
    setRunDays(route?.runDays ?? weekdays)
    setError('')
    setDaysError('')
  }, [open, route])

  const handleClose = onClose

  const toggleDay = (day: DayOfWeek) => {
    setDaysError('')
    setRunDays((days) => daysOfWeek.filter((d) => (d === day ? !days.includes(d) : days.includes(d))))
  }

  const handleSave = () => {
    if (!routeName.trim()) setError('กรุณากรอกชื่อเส้นทาง')
    if (runDays.length === 0) setDaysError('เลือกวันวิ่งอย่างน้อย 1 วัน')
    if (!routeName.trim() || runDays.length === 0) return
    const fields = { routeName: routeName.trim(), description: description.trim() || undefined, runDays }
    if (route) updateVehicleRoute(route.id, fields)
    else addVehicleRoute({ id: `vr-${Date.now()}`, ...fields, isActive: true, stops: [] })
    toast.success(route ? `บันทึกเส้นทาง "${fields.routeName}" แล้ว` : `สร้างเส้นทาง "${fields.routeName}" แล้ว เพิ่มจุดจอดต่อได้เลย`)
    handleClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={route ? 'แก้ไขเส้นทางรถ' : 'สร้างเส้นทางรถ'}
      description="เส้นทางไม่ผูกกับรถ เลือกรถตอนสร้างใบวิ่งรถ"
      icon={<IconMapPin />}
      footer={
        <>
          <Button variant="outline" onClick={handleClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave}>{route ? 'บันทึก' : 'สร้างเส้นทาง'}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="ชื่อเส้นทาง"
          required
          placeholder="เส้นทาง A (วนเหนือ)"
          value={routeName}
          onChange={(e) => {
            setRouteName(e.target.value)
            setError('')
          }}
          error={error}
        />
        <TextField label="คำอธิบาย" placeholder="สวนโซนนครปฐม ออกเช้า" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div>
          <p className="mb-2 text-control font-medium text-ink-2">วันที่วิ่ง</p>
          <div className="flex flex-wrap gap-3">
            {daysOfWeek.map((day) => (
              <Checkbox key={day} label={dayLabel[day]} checked={runDays.includes(day)} onChange={() => toggleDay(day)} />
            ))}
          </div>
          {daysError && <p className="mt-2 text-sm text-danger-fg">{daysError}</p>}
        </div>
      </div>
    </Modal>
  )
}
