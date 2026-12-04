import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, shallowRef, toValue } from 'vue'
import type {
  CsvEncoding,
  CsvRow,
  CsvRowError,
  CsvSchema,
  DecodeCsvOptions,
  HeaderMatch,
  ParseCsvOptions,
  ParsedCsv,
} from '../csvimport'
import { checkCsvRows, decodeCsvBytes, matchHeaders, parseArabicCsv } from '../csvimport'

/** Where a {@link useCsvImport} file is: not chosen, being read, parsed, or unreadable. */
export type CsvImportStatus = 'idle' | 'reading' | 'ready' | 'error'

/** Options for {@link useCsvImport}. `encoding`, `fallback`, and `delimiter` are read on each `load`. */
export interface UseCsvImportOptions extends DecodeCsvOptions, ParseCsvOptions {
  /** How many data rows `preview` holds. Defaults to `10`. */
  previewRows?: number
}

/** Reactive state and actions returned by {@link useCsvImport}. */
export interface UseCsvImportReturn<S extends CsvSchema = CsvSchema> {
  /** `'idle'` before a file, `'reading'` while it loads, `'ready'` once parsed, `'error'` when it could not be read. */
  status: ComputedRef<CsvImportStatus>
  /** What the read failed with while `status` is `'error'`, otherwise `undefined`. */
  error: ComputedRef<unknown>
  /** The encoding the file was decoded with; `undefined` until `status` is `'ready'`. */
  encoding: ComputedRef<CsvEncoding | undefined>
  /** The field separator of the file; `undefined` until `status` is `'ready'`. */
  delimiter: ComputedRef<string | undefined>
  /** The header cells as written in the file. */
  headers: ComputedRef<string[]>
  /**
   * Which column each schema key is in, with the missing and unknown headers.
   * Without a parsed file it is the match against no headers at all, so read
   * it once `status` is `'ready'`.
   */
  mapping: ComputedRef<HeaderMatch<keyof S & string>>
  /** The first `previewRows` entries of `rows`. */
  preview: ComputedRef<CsvRow<S>[]>
  /** Every data row with its file row number and its values keyed by the schema. */
  rows: ComputedRef<CsvRow<S>[]>
  /** Every problem of every row, in row order: the parser's, empty required cells, and cells a `parse` rejects. */
  errors: ComputedRef<CsvRowError<keyof S & string>[]>
  /** Read a `File` or `Blob`. Resolves once `status` has left `'reading'` and never rejects; no file resets. */
  load: (file: Blob | null | undefined) => Promise<void>
  /** Drop the file and return to `'idle'`. A read still in flight is ignored. */
  reset: () => void
}

interface State extends Pick<ParsedCsv, 'headers' | 'rows' | 'rowNumbers' | 'errors'> {
  status: CsvImportStatus
  error?: unknown
  encoding?: CsvEncoding
  delimiter?: string
}

/**
 * Import a CSV file an Arabic user picked: decode it, parse it, match its
 * headers against `schema`, and check its rows.
 *
 * `schema` and `options` accept a value, a ref, or a getter; the mapping,
 * preview, rows, and errors follow a schema change without reading the file
 * again. The file is read with `Blob.arrayBuffer()` and only inside `load`,
 * so nothing here reaches for the DOM during setup or on the server
 * (SSR-safe), and no lifecycle hooks or plugin are needed.
 */
export function useCsvImport<S extends CsvSchema>(
  schema: MaybeRefOrGetter<S>,
  options?: MaybeRefOrGetter<UseCsvImportOptions | undefined>,
): UseCsvImportReturn<S> {
  const state = shallowRef<State>(null!)
  // Counts reads and resets, so a read that finishes late can tell it was replaced.
  let run = 0
  const set = (status: CsvImportStatus, patch?: Partial<State>): void => {
    state.value = Object.assign({ status, headers: [], rows: [], rowNumbers: [], errors: [] }, patch)
  }
  const pick = <K extends keyof State>(key: K): ComputedRef<State[K]> => computed(() => state.value[key])
  const opts = (): UseCsvImportOptions => toValue(options) || {}
  const reset = (): void => {
    run++
    set('idle')
  }
  reset()

  const mapping = computed(() => matchHeaders(state.value.headers, toValue(schema)))
  const checked = computed(() => checkCsvRows(state.value, toValue(schema), mapping.value.columns))

  return {
    status: pick('status'),
    error: pick('error'),
    encoding: pick('encoding'),
    delimiter: pick('delimiter'),
    headers: pick('headers'),
    mapping,
    preview: computed(() => {
      const limit = opts().previewRows
      return checked.value.rows.slice(0, limit! >= 0 ? limit : 10)
    }),
    rows: computed(() => checked.value.rows),
    errors: computed(() => checked.value.errors),
    async load(file) {
      if (!file) return reset()
      const id = ++run
      set('reading')
      try {
        const bytes = await file.arrayBuffer()
        if (id !== run) return
        const decoded = decodeCsvBytes(bytes, opts())
        set('ready', Object.assign(parseArabicCsv(decoded.text, opts()), { encoding: decoded.encoding }))
      }
      catch (error) {
        if (id === run) set('error', { error })
      }
    },
    reset,
  }
}
