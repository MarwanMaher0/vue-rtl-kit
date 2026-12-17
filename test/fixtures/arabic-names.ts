/**
 * Sixty full names, fifteen for each regional style, with the split a person
 * from that region would make by hand. Used by test/personname.spec.ts.
 *
 * `auto: false` marks the names whose split needs the regional rules (a
 * trailing `بن` that is a Maghreb family name, the Gulf `بو` kunya), so the
 * test also checks that `style: 'auto'` gives the same split for the rest.
 */
import type { ArabicNameStyle } from '../../src/personname'

export interface NameFixture {
  full: string
  style: Exclude<ArabicNameStyle, 'auto'>
  given: string
  middle: string[]
  family: string
  kunya?: string
  auto?: false
}

export const ARABIC_NAMES: readonly NameFixture[] = [
  // Gulf: nasab chains with بن / bint, آل and Al family names.
  { style: 'gulf', full: 'محمد بن سلمان بن عبدالعزيز آل سعود', given: 'محمد', middle: ['بن سلمان', 'بن عبدالعزيز'], family: 'آل سعود' },
  { style: 'gulf', full: 'خالد بن محمد بن زايد آل نهيان', given: 'خالد', middle: ['بن محمد', 'بن زايد'], family: 'آل نهيان' },
  { style: 'gulf', full: 'عبد الله بن ناصر العتيبي', given: 'عبد الله', middle: ['بن ناصر'], family: 'العتيبي' },
  { style: 'gulf', full: 'سعود بن فيصل', given: 'سعود', middle: ['بن فيصل'], family: '' },
  { style: 'gulf', full: 'أبو فهد سلطان بن عبد الرحمن القحطاني', given: 'سلطان', middle: ['بن عبد الرحمن'], family: 'القحطاني', kunya: 'أبو فهد' },
  { style: 'gulf', full: 'نورة بنت عبد الله الدوسري', given: 'نورة', middle: ['بنت عبد الله'], family: 'الدوسري' },
  { style: 'gulf', full: 'Mohammed bin Rashid Al Maktoum', given: 'Mohammed', middle: ['bin Rashid'], family: 'Al Maktoum' },
  { style: 'gulf', full: 'Abdulaziz bin Abdullah Al-Shehri', given: 'Abdulaziz', middle: ['bin Abdullah'], family: 'Al-Shehri' },
  { style: 'gulf', full: 'بو خالد راشد المري', given: 'راشد', middle: [], family: 'المري', kunya: 'بو خالد', auto: false },
  { style: 'gulf', full: 'فاطمة سالم الكعبي', given: 'فاطمة', middle: ['سالم'], family: 'الكعبي' },
  { style: 'gulf', full: 'Hamad bin Khalifa Al Thani', given: 'Hamad', middle: ['bin Khalifa'], family: 'Al Thani' },
  { style: 'gulf', full: 'عبدالرحمن بن صالح بن علي الغامدي', given: 'عبدالرحمن', middle: ['بن صالح', 'بن علي'], family: 'الغامدي' },
  { style: 'gulf', full: 'أم سالم مريم المهيري', given: 'مريم', middle: [], family: 'المهيري', kunya: 'أم سالم' },
  { style: 'gulf', full: 'تركي بن عبد الله بن عبد العزيز', given: 'تركي', middle: ['بن عبد الله', 'بن عبد العزيز'], family: '' },
  { style: 'gulf', full: 'Saud ibn Abd al-Aziz Al Saud', given: 'Saud', middle: ['ibn Abd al-Aziz'], family: 'Al Saud' },

  // Levant: given, father, family; Abu family names; Christian names.
  { style: 'levant', full: 'محمد أحمد الخطيب', given: 'محمد', middle: ['أحمد'], family: 'الخطيب' },
  { style: 'levant', full: 'رامي سمير أبو خليل', given: 'رامي', middle: ['سمير'], family: 'أبو خليل' },
  { style: 'levant', full: 'ليلى يوسف حداد', given: 'ليلى', middle: ['يوسف'], family: 'حداد' },
  { style: 'levant', full: 'Rami Samir Abu Khalil', given: 'Rami', middle: ['Samir'], family: 'Abu Khalil' },
  { style: 'levant', full: 'أبو محمود خالد عيسى النابلسي', given: 'خالد', middle: ['عيسى'], family: 'النابلسي', kunya: 'أبو محمود' },
  { style: 'levant', full: 'عبد الكريم سليم الحسيني', given: 'عبد الكريم', middle: ['سليم'], family: 'الحسيني' },
  { style: 'levant', full: 'George Antoun Haddad', given: 'George', middle: ['Antoun'], family: 'Haddad' },
  { style: 'levant', full: 'نور الدين محمود الزعبي', given: 'نور الدين', middle: ['محمود'], family: 'الزعبي' },
  { style: 'levant', full: 'سارة إبراهيم العلي', given: 'سارة', middle: ['إبراهيم'], family: 'العلي' },
  { style: 'levant', full: 'Omar Al Khatib', given: 'Omar', middle: [], family: 'Al Khatib' },
  { style: 'levant', full: 'هالة جورج خوري', given: 'هالة', middle: ['جورج'], family: 'خوري' },
  { style: 'levant', full: 'Abd al-Rahim Mahmoud al-Masri', given: 'Abd al-Rahim', middle: ['Mahmoud'], family: 'al-Masri' },
  { style: 'levant', full: 'يزن عماد الدين القاسم', given: 'يزن', middle: ['عماد الدين'], family: 'القاسم' },
  { style: 'levant', full: 'أم أحمد سعاد الشامي', given: 'سعاد', middle: [], family: 'الشامي', kunya: 'أم أحمد' },
  { style: 'levant', full: 'ريم (رومي) عادل صعب', given: 'ريم', middle: ['عادل'], family: 'صعب' },

  // Egypt: four plain parts, Abdel and El spellings, Abou family names.
  { style: 'egypt', full: 'محمد أحمد علي حسن', given: 'محمد', middle: ['أحمد', 'علي'], family: 'حسن' },
  { style: 'egypt', full: 'أحمد عبد الفتاح السيسي', given: 'أحمد', middle: ['عبد الفتاح'], family: 'السيسي' },
  { style: 'egypt', full: 'Mohamed Abdel Aziz El Sayed', given: 'Mohamed', middle: ['Abdel Aziz'], family: 'El Sayed' },
  { style: 'egypt', full: 'منى عبد الحميد محمد إبراهيم', given: 'منى', middle: ['عبد الحميد', 'محمد'], family: 'إبراهيم' },
  { style: 'egypt', full: 'Ahmed El-Sayed Mostafa', given: 'Ahmed', middle: ['El-Sayed'], family: 'Mostafa' },
  { style: 'egypt', full: 'حسام الدين محمود عبده', given: 'حسام الدين', middle: ['محمود'], family: 'عبده' },
  { style: 'egypt', full: 'محمد أبو تريكة', given: 'محمد', middle: [], family: 'أبو تريكة' },
  { style: 'egypt', full: 'Mahmoud Abou Zeid', given: 'Mahmoud', middle: [], family: 'Abou Zeid' },
  { style: 'egypt', full: 'ياسمين عبد الرحمن مصطفى كامل', given: 'ياسمين', middle: ['عبد الرحمن', 'مصطفى'], family: 'كامل' },
  { style: 'egypt', full: 'عمرو محمد السيد', given: 'عمرو', middle: ['محمد'], family: 'السيد' },
  { style: 'egypt', full: 'Abdel Rahman Mohamed Hassan Ali', given: 'Abdel Rahman', middle: ['Mohamed', 'Hassan'], family: 'Ali' },
  { style: 'egypt', full: 'شيرين سيد الشافعي', given: 'شيرين', middle: ['سيد'], family: 'الشافعي' },
  { style: 'egypt', full: 'مُصْطَفَى كَامِل مُرَاد', given: 'مُصْطَفَى', middle: ['كَامِل'], family: 'مُرَاد' },
  { style: 'egypt', full: 'Salah El Din Ahmed', given: 'Salah El Din', middle: [], family: 'Ahmed' },
  { style: 'egypt', full: 'أمـــيرة فتحي عبد العال', given: 'أميرة', middle: ['فتحي'], family: 'عبد العال' },

  // Maghreb: Ben and Ould family names, Ait, Bou, El.
  { style: 'maghreb', full: 'Mohamed Ben Ali', given: 'Mohamed', middle: [], family: 'Ben Ali' },
  { style: 'maghreb', full: 'Zine El Abidine Ben Ali', given: 'Zine El Abidine', middle: [], family: 'Ben Ali' },
  { style: 'maghreb', full: 'Ahmed Ould Abdallah', given: 'Ahmed', middle: [], family: 'Ould Abdallah' },
  { style: 'maghreb', full: 'Fatima-Zahra Bennani', given: 'Fatima-Zahra', middle: [], family: 'Bennani' },
  { style: 'maghreb', full: 'Hocine Ait Ahmed', given: 'Hocine', middle: [], family: 'Ait Ahmed' },
  { style: 'maghreb', full: 'محمد بن عبد الله الإدريسي', given: 'محمد', middle: ['بن عبد الله'], family: 'الإدريسي' },
  { style: 'maghreb', full: 'يوسف بن علي', given: 'يوسف', middle: [], family: 'بن علي', auto: false },
  { style: 'maghreb', full: 'Abdelkader Bensalah', given: 'Abdelkader', middle: [], family: 'Bensalah' },
  { style: 'maghreb', full: 'Khalid El Amrani', given: 'Khalid', middle: [], family: 'El Amrani' },
  { style: 'maghreb', full: 'سعيد آيت أحمد', given: 'سعيد', middle: [], family: 'آيت أحمد' },
  { style: 'maghreb', full: 'Mohamed Ould Ghazouani', given: 'Mohamed', middle: [], family: 'Ould Ghazouani' },
  { style: 'maghreb', full: 'Driss Bou Ali', given: 'Driss', middle: [], family: 'Bou Ali', auto: false },
  { style: 'maghreb', full: 'عبد الإله بن كيران', given: 'عبد الإله', middle: [], family: 'بن كيران', auto: false },
  { style: 'maghreb', full: 'Leila Ben Youssef Trabelsi', given: 'Leila', middle: ['Ben Youssef'], family: 'Trabelsi' },
  { style: 'maghreb', full: 'الطاهر بن جلون', given: 'الطاهر', middle: [], family: 'بن جلون', auto: false },
]
