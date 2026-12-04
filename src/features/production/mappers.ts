/**
 * DTO <-> UI model conversion for production lines (R2, ใบงาน C6).
 * Incoming DTOs are parsed with the zod schema in `@/api/validators`: a capacity that arrives as a string is coerced
 * once, a status outside available / in_use / maintenance fails loudly. `in_use` is only ever shown as the API sends
 * it (set when a production order starts) — the UI never derives it.
 */
import type { components } from '@/api/schema'
import { productionLineDtoSchema } from '@/api/validators'
import type { ProductionLine } from './types'

type Schemas = components['schemas']
export type ProductionLineRequest = Schemas['ProductionLineRequest']

/* ---------- DTO -> UI ---------- */

/** `createdAt` is dropped: the page has nowhere to show it. */
export function toProductionLine(dto: unknown): ProductionLine {
  const d = productionLineDtoSchema.parse(dto)
  return {
    id: d.id,
    code: d.code,
    name: d.name,
    capacityPerHour: d.capacityPerHour,
    compatibleFinishedGoodIds: d.compatibleFinishedGoodIds,
    status: d.status,
  }
}

/* ---------- UI -> request ---------- */

/** What the line form sends; `id` is server-side and the status only changes through maintenance / end-maintenance. */
export type ProductionLineInput = Omit<ProductionLine, 'id' | 'status'>

/** Same body for POST and PUT (PUT replaces the compatible products as a whole). Capacity is a rate, decimals allowed (จ-4). */
export function toProductionLineRequest(input: ProductionLineInput): ProductionLineRequest {
  return {
    code: input.code.trim(),
    name: input.name.trim(),
    capacityPerHour: input.capacityPerHour,
    compatibleFinishedGoodIds: [...input.compatibleFinishedGoodIds],
  }
}
