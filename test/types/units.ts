import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import { convertQuantity, formatQuantity, parseQuantity, UNIT_DIMENSIONS, useQuantity } from 'vue-rtl-kit'
import type {
  FormatQuantityOptions,
  ParsedQuantity,
  ParseQuantityFailure,
  ParseQuantityOptions,
  ParseQuantityReason,
  ParseQuantityResult,
  UnitDimension,
  UnitId,
  UseQuantityOptions,
  UseQuantityReturn,
} from 'vue-rtl-kit'

const parseOptions: ParseQuantityOptions = { dimension: 'length' }
export const result: ParseQuantityResult = parseQuantity('٥ كم', parseOptions)
export const fromNull: ParseQuantityResult = parseQuantity(null)
export const fromUndefined: ParseQuantityResult = parseQuantity(undefined)
if (result.ok) {
  const quantity: ParsedQuantity = result
  const value: number = quantity.value
  const unit: UnitId = quantity.unit
  const dimension: UnitDimension = quantity.dimension
  // @ts-expect-error A parsed quantity has no reason.
  void result.reason
  void [value, unit, dimension]
}
else {
  const failure: ParseQuantityFailure = result
  const reason: ParseQuantityReason = failure.reason
  // @ts-expect-error A failure has no value.
  void result.value
  // @ts-expect-error There are four reasons.
  void (reason === 'overflow')
}
// @ts-expect-error A dimension is one of six names.
parseQuantity('5 km', { dimension: 'distance' })
// @ts-expect-error The text is a string.
parseQuantity(5)

export const miles: number = convertQuantity(5, 'km', 'mi')
export const kelvin: number = convertQuantity(-459.67, 'fahrenheit', 'kelvin')
// @ts-expect-error A unit is one of the 26 ids.
convertQuantity(5, 'km', 'parsec')
// @ts-expect-error The value is a number.
convertQuantity('5', 'km', 'mi')

const formatOptions: FormatQuantityOptions = { locale: 'ar-EG', unitDisplay: 'long', numberingSystem: 'latn' }
export const text: string = formatQuantity(3, 'feddan', formatOptions)
export const short: string = formatQuantity(5, 'km/h')
// @ts-expect-error unitDisplay is short, long or narrow.
formatQuantity(5, 'km', { unitDisplay: 'tiny' })
// @ts-expect-error A unit is one of the 26 ids.
formatQuantity(5, 'yard')

export const dimension: UnitDimension = UNIT_DIMENSIONS.feddan
export const units: UnitId[] = Object.keys(UNIT_DIMENSIONS) as UnitId[]
// @ts-expect-error The table is read-only.
UNIT_DIMENSIONS.km = 'mass'

const input = ref<string | null>('٥ كم')
const options: UseQuantityOptions = { to: 'mi', dimension: () => 'length', locale: ref('ar'), unitDisplay: 'short' }
export const quantity: UseQuantityReturn = useQuantity(input, options)
export const fromGetter: UseQuantityReturn = useQuantity(() => input.value, { to: ref<UnitId>('feddan') })
export const fromString: UseQuantityReturn = useQuantity('70 F', { to: 'celsius' })
export const parsed: ComputedRef<ParseQuantityResult> = quantity.parsed
export const converted: ComputedRef<number | null> = quantity.converted
export const formatted: ComputedRef<string> = quantity.formatted
export const error: ComputedRef<ParseQuantityReason | null> = quantity.error
// @ts-expect-error The result is computed and read-only.
quantity.converted.value = 1
// @ts-expect-error The target unit is required.
useQuantity(input, {})
// @ts-expect-error A number is not a text.
useQuantity(42, { to: 'mi' })
