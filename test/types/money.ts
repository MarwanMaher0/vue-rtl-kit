import { ref } from 'vue'
import { ARAB_CURRENCIES, currencyInfo, formatMoney, parseMoney, roundCash, splitMoney, useMoney } from 'vue-rtl-kit'
import type {
  CurrencyInfo, FormatMoneyOptions, MoneyAmount, MoneyNameForms, MoneyNumerals, MoneyStyle,
  ParsedMoney, ParseMoneyOptions, SplitMoney, UseMoneyReturn,
} from 'vue-rtl-kit'

const amount: MoneyAmount = '12.345'
const style: MoneyStyle = 'words'
const numerals: MoneyNumerals = 'arab'
const options: FormatMoneyOptions = { locale: 'ar-SA', style, numerals, cash: true }
export const text: string = formatMoney(amount, 'KWD', options)
export const info: CurrencyInfo | null = currencyInfo('SAR')
export const forms: MoneyNameForms | undefined = ARAB_CURRENCIES.SAR?.name
export const split: SplitMoney | null = splitMoney(1.005, 'SAR')
export const cash: number | null = roundCash(10.13, 'SAR')
const parseOptions: ParseMoneyOptions = { currency: 'SAR', locale: 'ar' }
export const parsed: ParsedMoney | null = parseMoney('١١ ريالًا', parseOptions)
export const minor: bigint | undefined = parsed?.minor
export const currency: string | null | undefined = parsed?.currency
// @ts-expect-error The table is read-only.
ARAB_CURRENCIES.SAR = info!
// @ts-expect-error Entries are read-only.
info!.digits = 3
// @ts-expect-error Unknown style.
formatMoney(1, 'SAR', { style: 'long' })
// @ts-expect-error Only latn, arab or auto numerals.
formatMoney(1, 'SAR', { numerals: 'hanidec' })
// @ts-expect-error Amounts are numbers or decimal strings.
splitMoney(1n, 'SAR')

const bound: UseMoneyReturn = useMoney(ref('SAR'), () => ({ style: 'name' as const }))
useMoney(() => 'KWD')
useMoney('KWD', ref<FormatMoneyOptions | undefined>(undefined))
export const formatted: string = bound.format(1, { numerals: 'latn' })
export const reparsed: ParsedMoney | null = bound.parse('1', { locale: 'en' })
export const digits: number | undefined = bound.info.value?.digits
export const locale: string = bound.locale.value
// @ts-expect-error The currency is a string source.
useMoney(840)
