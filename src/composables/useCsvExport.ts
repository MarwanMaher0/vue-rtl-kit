import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { CsvExportOptions, CsvExportRow } from '../csvexport'
import { downloadCsv, toCsv } from '../csvexport'

/** Reactive CSV text and a download action returned by {@link useCsvExport}. */
export interface UseCsvExportReturn {
  /** The CSV text of the current rows and options, with the byte order mark unless `bom: false`. */
  csv: ComputedRef<string>
  /**
   * Save the current `csv` through a browser download with a sanitized
   * filename (default `'export.csv'`). Returns `false` on the server, where it
   * is a no-op.
   */
  download: (filename?: string) => boolean
}

/**
 * Export reactive rows as CSV for an Arabic user's Excel: `toCsv` over the
 * rows, and `downloadCsv` for a save button.
 *
 * `rows` and `options` accept a value, a ref, or a getter; `csv` recomputes
 * when the rows or the options change, and `download` always saves the current
 * text. Nothing here reaches for the DOM during setup or on the server
 * (`download` is a no-op there), and no lifecycle hooks or plugin are needed,
 * so the composable is SSR-safe and also works outside a component.
 */
export function useCsvExport(
  rows: MaybeRefOrGetter<readonly CsvExportRow[] | null | undefined>,
  options?: MaybeRefOrGetter<CsvExportOptions | undefined>,
): UseCsvExportReturn {
  const csv = computed(() => toCsv(toValue(rows) || [], toValue(options)))
  return {
    csv,
    download: filename => downloadCsv(filename ?? 'export.csv', csv.value),
  }
}
