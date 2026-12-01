/**
 * In-memory data used by the mock API (src/mocks/handlers.ts).
 * Replace with a real backend by setting VITE_USE_MOCK=false.
 */
import { PROPERTY_STATUSES, PROPERTY_TYPES, type Property } from '@/features/properties/types'

const streets = ['Maple Avenue', 'Villa Street', 'Garden Street', 'Oak Lane', 'Sunset Blvd', 'River Road', 'Pine Court', 'Lake View', 'Hillside Drive', 'Cedar Street', 'Park Avenue', 'Ocean Drive']
export const cities = ['Springfield', 'Riverside', 'Fairview', 'Madison', 'Georgetown', 'Franklin', 'Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya', 'Hua Hin', 'Khon Kaen']

export const makeCode = (id: number) => '#PR' + (738465 + id * 7919).toString(36).toUpperCase()

export const properties: Property[] = Array.from({ length: 27 }, (_, i) => ({
  id: i + 1,
  code: makeCode(i + 1),
  name: `${100 + ((i * 37) % 900)} ${streets[i % streets.length]}`,
  type: PROPERTY_TYPES[(i * 7) % PROPERTY_TYPES.length],
  city: cities[(i * 5) % 6],
  price: 80_000 + ((i * 45_713) % 920_000),
  bedrooms: 1 + (i % 5),
  status: PROPERTY_STATUSES[(i * 11) % 3],
}))
