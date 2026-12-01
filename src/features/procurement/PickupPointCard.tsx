import { IconEdit, IconMapPin, IconPower, IconTrash } from '@/components/icons'
import { Button, StatusPill } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { SupplierRoute } from './types'
import { routeMapUrl, splitOperatingHours } from './utils'

export interface PickupPointCardProps {
  route: SupplierRoute
  /** False when the supplier is inactive: the hours block loses its highlight */
  supplierActive: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

/** One pickup point of a supplier: opening hours as the hero block, then address, contact and map. */
export function PickupPointCard({ route, supplierActive, onToggle, onEdit, onDelete }: PickupPointCardProps) {
  const hours = route.operatingHours ? splitOperatingHours(route.operatingHours) : undefined
  const mapUrl = routeMapUrl(route)
  const live = route.isActive && supplierActive

  return (
    <article className="flex flex-wrap overflow-hidden rounded-card glass shadow-card">
      <div className={cn('flex flex-[1_1_13rem] flex-col p-5', live ? 'bg-theme bg-[image:var(--hero-bg)] text-on-theme' : 'bg-fill-strong text-ink')}>
        <p className="text-sm font-medium">เวลารับสินค้า</p>
        {hours?.range ? (
          <>
            <p className="mt-auto pt-5 text-hero font-semibold whitespace-nowrap tabular-nums">{hours.range}</p>
            {hours.note && <p className="text-[0.9375rem] font-medium">{hours.note}</p>}
          </>
        ) : (
          <p className="mt-auto pt-5 text-title font-semibold">{hours?.note || 'ไม่ระบุ'}</p>
        )}
      </div>

      <div className="min-w-0 flex-[999_1_21rem] px-5 pt-4 pb-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-lg font-bold">{route.routeName}</h3>
              <StatusPill tone={route.isActive ? 'success' : 'neutral'}>{route.isActive ? 'ใช้งาน' : 'ปิดใช้งาน'}</StatusPill>
            </div>
            <p className="text-sm text-muted tabular-nums">{route.routeCode}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="soft" iconOnly round outlined aria-label={`แก้ไข ${route.routeName}`} tooltip="แก้ไข" className="max-sm:size-11" onClick={onEdit}>
            <IconEdit />
          </Button>
          <Button size="sm" variant="danger" iconOnly round outlined aria-label={`ลบ ${route.routeName}`} tooltip="ลบ" className="max-sm:size-11" onClick={onDelete}>
            <IconTrash />
          </Button>
          <Button
            size="sm"
            outlined
            variant={route.isActive ? 'danger' : 'accent'}
            // The visible label alone doesn't say which pickup point it acts on
            aria-label={`${route.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} ${route.routeName}`}
            className="max-sm:h-11"
            onClick={onToggle}
          >
            <IconPower />
            {route.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
          </Button>
          </div>
        </div>

        <p className="mt-3 font-medium">{route.address}</p>
        {route.directions && <p className="text-sm text-muted">{route.directions}</p>}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-2.5 text-sm tabular-nums">
          <p>
            <span className="text-muted">ผู้ติดต่อ</span> <span className="font-semibold">{route.contactPerson}</span> ·{' '}
            <a href={`tel:${route.phone}`} className="hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
              {route.phone}
            </a>
          </p>
          {mapUrl && (
            <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:text-theme-fg hover:underline sm:min-h-8">
              <IconMapPin className="size-4" />
              เปิดแผนที่
              {route.latitude != null && route.longitude != null && ` ${route.latitude.toFixed(5)}, ${route.longitude.toFixed(5)}`}
            </a>
          )}
        </div>
        {!mapUrl && route.latitude != null && route.longitude != null && (
          <p className="text-sm text-muted tabular-nums">
            {route.latitude.toFixed(5)}, {route.longitude.toFixed(5)}
          </p>
        )}
      </div>
    </article>
  )
}
