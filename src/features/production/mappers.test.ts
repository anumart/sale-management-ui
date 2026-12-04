import { describe, expect, it } from 'vitest'
import { toProductionLine, toProductionLineRequest } from './mappers'

const dto = {
  id: '0193a5e2-7b1c-7d2e-9f00-000000000001',
  code: 'LINE-1',
  name: 'ไลน์ผลิตหลัก',
  capacityPerHour: '12.5',
  status: 'available',
  compatibleFinishedGoodIds: ['0193a5e2-7b1c-7d2e-9f00-0000000000f1'],
  createdAt: '2026-11-01T00:00:00Z',
}

describe('production line mappers (ใบงาน C6)', () => {
  it('coerces a capacity that arrives as a string once and keeps its decimals (จ-4)', () => {
    expect(toProductionLine(dto)).toEqual({
      id: dto.id,
      code: 'LINE-1',
      name: 'ไลน์ผลิตหลัก',
      capacityPerHour: 12.5,
      compatibleFinishedGoodIds: dto.compatibleFinishedGoodIds,
      status: 'available',
    })
  })

  it('accepts the three statuses the API stores, shown as sent (in_use is never derived by the UI)', () => {
    for (const status of ['available', 'in_use', 'maintenance'] as const) {
      expect(toProductionLine({ ...dto, status }).status).toBe(status)
    }
  })

  it('fails loudly on an unknown status', () => {
    expect(() => toProductionLine({ ...dto, status: 'broken' })).toThrow()
  })

  it('builds the same request for POST and PUT: trimmed text, no status', () => {
    const request = toProductionLineRequest({ code: ' LINE-2 ', name: ' ไลน์จัดช่อ 2 ', capacityPerHour: 7.5, compatibleFinishedGoodIds: ['fg-1'] })
    expect(request).toEqual({ code: 'LINE-2', name: 'ไลน์จัดช่อ 2', capacityPerHour: 7.5, compatibleFinishedGoodIds: ['fg-1'] })
    expect(Object.keys(request)).not.toContain('status')
  })
})
