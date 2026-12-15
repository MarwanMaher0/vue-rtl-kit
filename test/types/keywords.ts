import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  ArabicToken,
  ExtractKeywordsOptions,
  Keyword,
  LightStemOptions,
  StemLevel,
  TokenizeArabicOptions,
  UseKeywordsReturn,
} from 'vue-rtl-kit'
import {
  extractKeywords,
  lightStem,
  stopwordsFor,
  tokenizeArabic,
  useKeywords,
} from 'vue-rtl-kit'

const tokenizeOpts: TokenizeArabicOptions = { keepNumbers: true, minLength: 3, includeLatin: false }
export const tokens: ArabicToken[] = tokenizeArabic('الْكِتَابُ، كِتَابٌ', tokenizeOpts)
export const firstToken: ArabicToken | undefined = tokens[0]
export const surface: string = firstToken ? firstToken.text : ''
export const folded: string = firstToken ? firstToken.folded : ''
export const start: number = firstToken ? firstToken.start : 0
export const end: number = firstToken ? firstToken.end : 0
export const fromNull: ArabicToken[] = tokenizeArabic(null)

const stemOpts: LightStemOptions = { level: 'light' }
export const stem: string = lightStem('وَالْمُعَلِّمُونَ', stemOpts)
export const stemNone: string = lightStem('الكتاب', { level: 'none' })
export const stemLevel: StemLevel = 'light'
export const stopwordSet: ReadonlySet<string> = stopwordsFor('ar')
export const isStopword: boolean = stopwordSet.has('في')

const extractOpts: ExtractKeywordsOptions = { limit: 5, minCount: 2, locale: 'ar', ngrams: 2, stopwords: ['في', 'من'] }
export const keywords: Keyword[] = extractKeywords('الكتاب كتاب الكتاب', extractOpts)
export const firstKeyword: Keyword | undefined = keywords[0]
export const term: string = firstKeyword ? firstKeyword.term : ''
export const keywordStem: string = firstKeyword ? firstKeyword.stem : ''
export const count: number = firstKeyword ? firstKeyword.count : 0
export const score: number = firstKeyword ? firstKeyword.score : 0
export const positions: number[] = firstKeyword ? firstKeyword.positions : []

const source = ref('الكتاب كتاب الكتاب')
const reactiveOpts = ref<ExtractKeywordsOptions | undefined>(undefined)
const api: UseKeywordsReturn = useKeywords(source, reactiveOpts)
export const tokensRef: ComputedRef<ArabicToken[]> = api.tokens
export const keywordsRef: ComputedRef<Keyword[]> = api.keywords

export const fromPlain = useKeywords('مرحبا بالعالم')
export const fromGetter = useKeywords(() => source.value, () => ({ limit: 3, ngrams: 1 }))
export const fromNullable = useKeywords(ref<string | null | undefined>(null))

// @ts-expect-error Keyword computed refs are read-only.
api.keywords.value = []
// @ts-expect-error StemLevel only allows 'none' or 'light'.
const _badLevel: StemLevel = 'heavy'
void _badLevel
// @ts-expect-error ngrams only allows 1 or 2.
const _badNgrams: ExtractKeywordsOptions = { ngrams: 3 }
void _badNgrams
// @ts-expect-error tokenizeArabic does not accept a number.
tokenizeArabic(42)