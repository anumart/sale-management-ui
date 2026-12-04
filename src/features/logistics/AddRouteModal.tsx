import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { IconMapPin } from '@/components/icons'
import { Alert, Button, Checkbox, Modal, TextField } from '@/components/ui'
import { toCatalogFormError } from '@/features/catalog/utils'
import { toast } from '@/stores/toastStore'
import { useCreateVehicleRoute, useUpdateVehicleRoute, vehicleRouteKeys } from './api'
import type { VehicleRouteInput } from './mappers'
import { dayLabel, daysOfWeek, type DayOfWeek, type VehicleRoute } from './types'

export interface AddRouteModalProps {
  open: boolean
  onClose: () => void
  /** Editing this route; omit to create a new one */
  route?: VehicleRoute
}

const weekdays: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const formKeySet = new Set(['routeName', 'routeDescription', 'runDays'])

export function AddRouteModal({ open, onClose, route }: AddRouteModalProps) {
  const queryClient = useQueryClient()
  const createRoute = useCreateVehicleRoute()
  const updateRoute = useUpdateVehicleRoute()
  const saving = createRoute.isPending || updateRoute.isPending
  const [failure, setFailure] = useState('')
  const [descriptionError, setDescriptionError] = useState('')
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
    setDescriptionError('')
    setFailure('')
  }, [open, route])

  const handleClose = onClose

  const toggleDay = (day: DayOfWeek) => {
    setDaysError('')
    setRunDays((days) => daysOfWeek.filter((d) => (d === day ? !days.includes(d) : days.includes(d))))
  }

  const handleSave = async () => {
    if (saving) return
    setFailure('')
    if (!routeName.trim()) setError('กรุณากรอกชื่อเส้นทาง')
    if (runDays.length === 0) setDaysError('เลือกวันวิ่งอย่างน้อย 1 วัน')
    if (!routeName.trim() || runDays.length === 0) return
    // isActive is part of every PUT: keep the route's current status
    const input: VehicleRouteInput = { routeName: routeName.trim(), description: description.trim() || undefined, runDays, isActive: route?.isActive ?? true }
    try {
      if (route) await updateRoute.mutateAsync({ id: route.id, input })
      else await createRoute.mutateAsync(input)
      toast.success(route ? `บันทึกเส้นทาง "${input.routeName}" แล้ว` : `สร้างเส้นทาง "${input.routeName}" แล้ว เพิ่มจุดจอดต่อได้เลย`)
      handleClose()
    } catch (err) {
      const failed = toCatalogFormError<'routeName' | 'routeDescription' | 'runDays'>(err, formKeySet)
      if (failed.fieldErrors.routeName) setError(failed.fieldErrors.routeName)
      if (failed.fieldErrors.runDays) setDaysError(failed.fieldErrors.runDays)
      if (failed.fieldErrors.routeDescription) setDescriptionError(failed.fieldErrors.routeDescription)
      setFailure(failed.failure)
      if (failed.conflict) void queryClient.invalidateQueries({ queryKey: vehicleRouteKeys.all })
    }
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
          <Button variant="outline" onClick={handleClose} disabled={saving}>
            ยกเลิก
          </Button>
          <Button onClick={() => void handleSave()} loading={saving}>
            {route ? 'บันทึก' : 'สร้างเส้นทาง'}
          </Button>
        </>
      }
    >
      {failure && <Alert tone="danger" title={failure} className="mb-4" />}
      <div className="flex flex-col gap-4">
        <TextField
          label="ชื่อเส้นทาง"
          required
          maxLength={200}
          placeholder="เส้นทาง A (วนเหนือ)"
          value={routeName}
          onChange={(e) => {
            setRouteName(e.target.value)
            setError('')
          }}
          error={error}
        />
        <TextField
          label="คำอธิบาย"
          maxLength={500}
          placeholder="สวนโซนนครปฐม ออกเช้า"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            setDescriptionError('')
          }}
          error={descriptionError}
        />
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
