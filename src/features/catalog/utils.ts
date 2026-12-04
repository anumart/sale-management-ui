import type { QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { BomStatus, Category, CategoryKind, RawMaterial } from '@/features/procurement/types'
import type { DataTableServerPagination, PillTone } from '@/components/ui'
import { toApiError } from '@/lib/http'
import { toast } from '@/stores/toastStore'
import { catalogKeys } from './api'
import { toFormFieldErrors } from './mappers'

export const bomStatusLabel: Record<BomStatus, string> = { draft: 'ร่าง', active: 'ใช้งานอยู่', archived: 'เก็บถาวร' }
export const bomStatusTone: Record<BomStatus, PillTone> = { draft: 'warning', active: 'success', archived: 'gray' }

export const categoryKindLabel: Record<CategoryKind, string> = { raw_material: 'วัตถุดิบ', finished_good: 'สินค้าสำเร็จรูป' }

/** "ดอกไม้สด › หวาย (Dendrobium)" for a child, or just the group name. Pass the categories from `useCategories`. */
export function categoryPath(categories: Category[], id?: string): string {
  const category = categories.find((c) => c.id === id)
  if (!category) return '—'
  const parent = categories.find((c) => c.id === category.parentCategoryId)
  return parent ? `${parent.name} › ${category.name}` : category.name
}

/** Top-level group of a category (itself when it has no parent) — what group-level reports roll up to. */
export function categoryGroupId(categories: Category[], id: string): string {
  return categories.find((c) => c.id === id)?.parentCategoryId ?? id
}

/** Picker options for one kind: each group followed by its children, ordered by `sortOrder`. */
export function categoryOptions(categories: Category[], kind: CategoryKind) {
  const bySort = (a: Category, b: Category) => a.sortOrder - b.sortOrder
  const ofKind = categories.filter((c) => c.kind === kind)
  return ofKind
    .filter((c) => !c.parentCategoryId)
    .sort(bySort)
    .flatMap((group) => [group, ...ofKind.filter((c) => c.parentCategoryId === group.id).sort(bySort)])
    .map((c) => ({ value: c.id, label: categoryPath(categories, c.id) }))
}

/** Combined stock of a family's SKUs (base units; the family itself holds none). */
export const sumStock = (members: RawMaterial[]) => members.reduce((total, r) => total + r.onHandQuantity, 0)

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Today's local date as `YYYY-MM-DD` — the default "effective from" of a new BOM draft. */
export function todayIsoDate(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/** Toasts the Thai message from the error envelope (R12); on 409 also refetches the catalog so the page shows the latest data. */
export function notifyCatalogError(err: unknown, queryClient: QueryClient) {
  const apiErr = toApiError(err)
  toast.error(apiErr.message)
  if (apiErr.status === 409 || apiErr.status === 404) void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
}

/** Filter sheet description for single-value filters (the API filters one category / family at a time). */
export const singleFilterDescription = 'เลือกได้ค่าเดียวต่อหัวข้อ (One value per filter)'

/** Rows per page on the catalog list pages (server paging). */
export const CATALOG_PAGE_SIZE = 10

/** DataTable footer for an API page (`items/total/page/limit`). */
export function serverPagination(page: number, total: number, rowsOnPage: number, onPageChange: (page: number) => void): DataTableServerPagination {
  const start = (page - 1) * CATALOG_PAGE_SIZE
  return {
    page,
    pageCount: Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE)),
    onPageChange,
    total,
    start,
    end: start + rowsOnPage,
  }
}

/** Steps back to the last page when a delete or filter leaves the current page beyond the end. */
export function useClampPage(page: number, total: number | undefined, setPage: (page: number) => void) {
  useEffect(() => {
    if (total === undefined) return
    const last = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE))
    if (page > last) setPage(last)
  }, [page, total, setPage])
}

/**
 * Splits a failed save into what a catalog form shows (R12): 400 field errors that match a form key go under the
 * fields; anything else (and every 409, e.g. duplicate SKU) becomes the Thai message above the form.
 */
export function toCatalogFormError<K extends string>(err: unknown, formKeys: ReadonlySet<string>) {
  const apiErr = toApiError(err)
  const fieldErrors = Object.fromEntries(Object.entries(toFormFieldErrors(apiErr.fieldErrors)).filter(([field]) => formKeys.has(field))) as Partial<Record<K, string>>
  const hasFieldError = Object.keys(fieldErrors).length > 0
  return {
    fieldErrors,
    hasFieldError,
    failure: !hasFieldError || apiErr.status === 409 ? apiErr.message : '',
    conflict: apiErr.status === 409,
  }
}
