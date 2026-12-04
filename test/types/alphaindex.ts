import { ref } from 'vue'
import { alphabetLetters, getInitial, groupByInitial, useAlphabetIndex } from 'vue-rtl-kit'
import type {
  AlphabetIndexOptions,
  AlphabetJumpLetter,
  AlphabetOrder,
  AlphabetSection,
  InitialOptions,
  UseAlphabetIndexOptions,
  UseAlphabetIndexReturn,
} from 'vue-rtl-kit'

type Contact = { name: string; id: number }
const contacts = ref<Contact[]>([{ name: 'أحمد', id: 1 }])
const order: AlphabetOrder = 'abjadi'
const folding: InitialOptions = { stripArticle: true }
const options: AlphabetIndexOptions<Contact> = { ...folding, order, key: contact => contact.name }
const scrollOptions: UseAlphabetIndexOptions<Contact> = { ...options, sectionElement: () => null }

export const initial: string = getInitial('الشمس', folding)
export const jumpBar: string[] = alphabetLetters(order)
export const grouped: AlphabetSection<Contact>[] = groupByInitial(contacts.value, options)
export const index: UseAlphabetIndexReturn<Contact> = useAlphabetIndex(contacts, scrollOptions)
export const first: AlphabetJumpLetter | undefined = index.letters.value[0]
export const id: number | undefined = index.sections.value[0]?.items[0]?.id

// @ts-expect-error Only the two named orders are supported.
alphabetLetters('latin')
// @ts-expect-error The label selector must return a string.
groupByInitial(contacts.value, { key: contact => contact.id })
// @ts-expect-error The index exposes computed refs, not writable refs.
index.sections.value = []
