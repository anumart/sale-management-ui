import type { DataTableColumn, DataTableSort } from './DataTable'

/** Rows ordered by the sorted column's `sortValue`; the given order when nothing sortable is selected. */
export function sortRows<T>(rows: T[], columns: DataTableColumn<T>[], sort: DataTableSort | null): T[] {
  const sortValue = columns.find((c) => c.key === sort?.key)?.sortValue
  if (!sort || !sortValue) return rows
  return [...rows].sort((a, b) => {
    const av = sortValue(a)
    const bv = sortValue(b)
    const cmp = av < bv ? -1 : av > bv ? 1 : 0
    return sort.dir === 'asc' ? cmp : -cmp
  })
}
