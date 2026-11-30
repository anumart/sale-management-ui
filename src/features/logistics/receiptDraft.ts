/** One row of the receipt form: an ordered PO line (lineIndex set) or a line staff added while checking (lineIndex null). */
export interface DraftLine {
  key: string
  poId: string
  lineIndex: number | null
  supplierId: string
  /** Material that was ordered ('' on an added line) */
  orderedRawMaterialId: string
  orderedQuantity: number
  orderedPrice: number
  /** Material actually received — starts as the ordered one */
  rawMaterialId: string
  qty: string
  price: string
}

const isAmount = (value: string) => value !== '' && !Number.isNaN(Number(value)) && Number(value) >= 0

export const lineErrors = (l: DraftLine) => ({
  material: !l.rawMaterialId ? 'เลือกวัตถุดิบ' : undefined,
  qty: isAmount(l.qty) ? undefined : 'กรอกจำนวน',
  price: isAmount(l.price) ? undefined : 'กรอกราคา',
})

export const hasLineErrors = (l: DraftLine) => Object.values(lineErrors(l)).some(Boolean)

export const orderedAmount = (l: DraftLine) => l.orderedQuantity * l.orderedPrice
export const receivedAmount = (l: DraftLine) => (Number(l.qty) || 0) * (Number(l.price) || 0)

/** Anything that is not exactly what the purchase order said */
export const differsFromOrder = (l: DraftLine) =>
  l.lineIndex === null || l.rawMaterialId !== l.orderedRawMaterialId || Number(l.qty) !== l.orderedQuantity || Number(l.price) !== l.orderedPrice

export const baht = (amount: number) => `฿${Math.round(amount).toLocaleString()}`
