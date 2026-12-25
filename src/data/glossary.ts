import type { LocalizedText } from '../types';

export interface GlossaryEntry {
  id: string;
  term: string;
  category: 'clinical' | 'biology' | 'data' | 'standard';
  short: LocalizedText;
  detail: LocalizedText;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: 'pathogenesis',
    term: 'Patogenez',
    category: 'biology',
    short: {
      uz: 'Kasallikning paydo bo‘lishi va rivojlanish mexanizmi.',
      en: 'The biological mechanism by which a disease develops and progresses.',
      ru: 'Биологический механизм возникновения и развития заболевания.',
    },
    detail: {
      uz: 'Molekulyar o‘zgarishlardan tortib hujayra, to‘qima va organlar darajasidagi klinik belgilargacha bo‘lgan ketma-ket jarayonlarni tushuntiradi.',
      en: 'Traces the causal sequence from molecular perturbations to cellular, tissue, organ, and clinical manifestations.',
      ru: 'Описывает последовательность изменений от молекулярного уровня до клеток, тканей, органов и клинических проявлений.',
    },
  },
  {
    id: 'etiology',
    term: 'Etiologiya',
    category: 'biology',
    short: {
      uz: 'Kasallikni keltirib chiqaruvchi asosiy sabablar.',
      en: 'The primary causes or origins of a disease.',
      ru: 'Основные причины или происхождение заболевания.',
    },
    detail: {
      uz: 'Genetik, infeksion, atrof-muhit, metabolik yoki autoimmun omillar bo‘lishi mumkin. Ko‘p kasalliklar bir nechta sabablar uyg‘unligida yuzaga keladi.',
      en: 'Can include genetic, infectious, environmental, metabolic, or autoimmune factors; many conditions are multifactorial.',
      ru: 'Может включать генетические, инфекционные, средовые, метаболические или аутоиммунные факторы.',
    },
  },
  {
    id: 'biomarker',
    term: 'Biomarker',
    category: 'clinical',
    short: {
      uz: 'Organizmdagi holatni o‘lchash imkonini beruvchi obyektiv biologik ko‘rsatkich.',
      en: 'An objectively measurable biological indicator of a normal or pathogenic state.',
      ru: 'Объективно измеряемый биологический показатель нормального или патологического состояния.',
    },
    detail: {
      uz: 'Masalan, qondagi HbA1c, eGFR, troponin, CRP yoki gen ekspressiyasi qiymatlari.',
      en: 'Examples include HbA1c, eGFR, troponin, CRP, or specific gene expression signatures.',
      ru: 'Например, HbA1c, eGFR, тропонин, CRP или профили экспрессии генов.',
    },
  },
  {
    id: 'hba1c',
    term: 'HbA1c',
    category: 'clinical',
    short: {
      uz: 'Glikirlangan gemoglobin — oxirgi 2–3 oydagi o‘rtacha qon glukoza darajasini ko‘rsatadi.',
      en: 'Glycated hemoglobin reflecting average blood glucose over the past 2–3 months.',
      ru: 'Гликированный гемоглобин, отражающий средний уровень глюкозы за 2–3 месяца.',
    },
    detail: {
      uz: 'Diabetni baholash va uzoq muddatli glikemik nazoratni kuzatishda ishlatiladigan standart laboratoriya ko‘rsatkichi (o‘lchov birligi: % yoki mmol/mol).',
      en: 'Standard laboratory marker used in diabetes assessment and long-term glycemic monitoring (% or mmol/mol).',
      ru: 'Стандартный лабораторный показатель оценки диабета и контроля гликемии (% или ммоль/моль).',
    },
  },
  {
    id: 'egfr',
    term: 'eGFR',
    category: 'clinical',
    short: {
      uz: 'Taxminiy glomerulyar filtratsiya tezligi — buyraklar filtratsiya faoliyati ko‘rsatkichi.',
      en: 'Estimated glomerular filtration rate measuring kidney filtration function.',
      ru: 'Расчётная скорость клубочковой фильтрации — показатель работы почек.',
    },
    detail: {
      uz: 'Qondagi kreatinin, yosh va jins asosida hisoblanadi (mL/min/1.73 m²). Surunkali buyrak kasalligi bosqichlarini aniqlashda muhim.',
      en: 'Calculated from serum creatinine, age, and sex (mL/min/1.73 m²) to evaluate chronic kidney disease stages.',
      ru: 'Рассчитывается по креатинину, возрасту и полу (мл/мин/1.73 м²).',
    },
  },
  {
    id: 'ogtt',
    term: 'OGTT',
    category: 'clinical',
    short: {
      uz: 'Og‘iz orqali glukoza tolerantlik testi.',
      en: 'Oral glucose tolerance test assessing glucose clearance after a standardized load.',
      ru: 'Пероральный глюкозотолерантный тест.',
    },
    detail: {
      uz: 'Och qoringa va standart glukoza qabul qilingandan 2 soat o‘tgach qon glukoza darajasi o‘lchanadi.',
      en: 'Measures blood glucose at fasting baseline and 2 hours after a standardized oral glucose load.',
      ru: 'Измеряет глюкозу крови натощак и через 2 часа после стандартной нагрузки глюкозой.',
    },
  },
  {
    id: 'uacr',
    term: 'UACR',
    category: 'clinical',
    short: {
      uz: 'Siydikdagi albumin va kreatinin nisbati (buyrak shikastlanishining erta belgisi).',
      en: 'Urine albumin-to-creatinine ratio, an early marker of kidney damage.',
      ru: 'Соотношение альбумина и креатинина в моче — ранний маркер поражения почек.',
    },
    detail: {
      uz: 'Diabetik nefropatiya va yurak-qon tomir xavfini baholashda qo‘llaniladi (mg/g yoki mg/mmol).',
      en: 'Used to screen diabetic nephropathy and assess renal/cardiovascular risk (mg/g or mg/mmol).',
      ru: 'Применяется для скрининга диабетической нефропатии (мг/г или мг/ммоль).',
    },
  },
  {
    id: 'icd',
    term: 'ICD-10 / ICD-11',
    category: 'standard',
    short: {
      uz: 'JSST (WHO) tomonidan yuritiladigan Kasalliklarning xalqaro tasnifi.',
      en: 'WHO International Classification of Diseases diagnostic coding standards.',
      ru: 'Международная классификация болезней ВОЗ (МКБ-10 / МКБ-11).',
    },
    detail: {
      uz: 'Dunyo bo‘ylab kasalliklar va sog‘liq muammolarini yagona kod bilan belgilash uchun ishlatiladi (masalan, 2-tip diabet: E11 / 5A11).',
      en: 'Global coding system enabling consistent disease reporting across clinics and research (e.g., T2D: E11 / 5A11).',
      ru: 'Единая система кодирования заболеваний для клиник и научных исследований (например, СД 2 типа: E11 / 5A11).',
    },
  },
  {
    id: 'mondo',
    term: 'MONDO / DOID',
    category: 'standard',
    short: {
      uz: 'Kasalliklarni yagona biologik daraxtda birlashtiruvchi ochiq ontologiya kodlari.',
      en: 'Open biomedical disease ontologies harmonizing disease definitions and identifiers.',
      ru: 'Открытые биомедицинские онтологии, объединяющие определения заболеваний.',
    },
    detail: {
      uz: 'MONDO turli manbalarni (OMIM, Orphanet, DOID, ICD) o‘zaro bog‘lab, dublikatlarni kamaytiradi va graf qidiruvini ta’minlaydi.',
      en: 'MONDO harmonizes OMIM, Orphanet, DOID, and ICD terms to deduplicate diseases and power graph queries.',
      ru: 'MONDO связывает OMIM, Orphanet, DOID и ICD, устраняя дубликаты в графе знаний.',
    },
  },
  {
    id: 'insulin-resistance',
    term: 'Insulin qarshiligi',
    category: 'biology',
    short: {
      uz: 'Hujayralarning insulinga sezgirligi pasayib, glukozani samarali o‘zlashtira olmasligi.',
      en: 'Reduced cellular responsiveness to insulin, impairing glucose uptake.',
      ru: 'Снижение чувствительности клеток к инсулину и нарушение усвоения глюкозы.',
    },
    detail: {
      uz: 'Jigar, mushak va yog‘ to‘qimasida yuzaga kelib, 2-tip qandli diabet va metabolik sindrom rivojlanishining asosiy bo‘g‘inidir.',
      en: 'Occurs in liver, skeletal muscle, and adipose tissue and is central to type 2 diabetes pathophysiology.',
      ru: 'Развивается в печени, мышцах и жировой ткани и лежит в основе диабета 2 типа.',
    },
  },
  {
    id: 'raas',
    term: 'RAAS',
    category: 'biology',
    short: {
      uz: 'Renin–angiotenzin–aldosteron tizimi — qon bosimi va suyuqlik muvozanatini boshqaradi.',
      en: 'Renin–angiotensin–aldosterone system regulating blood pressure and fluid balance.',
      ru: 'Ренин–ангиотензин–альдостероновая система регуляции давления и водного баланса.',
    },
    detail: {
      uz: 'Arterial gipertenziya, yurak yetishmovchiligi va buyrak kasalliklarida asosiy fiziologik mexanizmlardan biridir.',
      en: 'Key physiological pathway implicated in hypertension, heart failure, and chronic kidney disease.',
      ru: 'Ключевой механизм при артериальной гипертензии, сердечной и почечной недостаточности.',
    },
  },
  {
    id: 'deidentification',
    term: 'De-identifikatsiya',
    category: 'data',
    short: {
      uz: 'Bemor ma’lumotlaridan shaxsni aniqlash mumkin bo‘lgan barcha belgilarni olib tashlash.',
      en: 'Removing personally identifiable information from clinical records to protect privacy.',
      ru: 'Удаление персональных идентификаторов из клинических данных для защиты конфиденциальности.',
    },
    detail: {
      uz: 'Ism, manzil, hujjat raqami kabi ma’lumotlar olib tashlanib, anonim kod bilan almashtiriladi.',
      en: 'Replaces direct identifiers with anonymous cohort codes before lawful research analysis.',
      ru: 'Заменяет личные данные анонимным кодом перед научным анализом.',
    },
  },
  {
    id: 'synthetic-data',
    term: 'Sintetik dataset',
    category: 'data',
    short: {
      uz: 'Haqiqiy bemorlardan emas, dasturiy modellar asosida yaratilgan sinov/o‘quv ma’lumotlari.',
      en: 'Computationally generated data rather than real clinical patient observations.',
      ru: 'Искусственно сгенерированные данные, не являющиеся реальными историями пациентов.',
    },
    detail: {
      uz: 'AVITSENNA II da sintetik datasetlar haqiqiy shaxssizlantirilgan ma’lumotlardan doim alohida belgilanadi.',
      en: 'AVITSENNA II strictly separates synthetic datasets from real de-identified clinical cohorts.',
      ru: 'В AVITSENNA II синтетические наборы данных всегда строго отделены от реальных.',
    },
  },
  {
    id: 'provenance',
    term: 'Provenance (kelib chiqishi)',
    category: 'data',
    short: {
      uz: 'Ma’lumot qayerdan, qaysi litsenziya bilan va qachon olinganini ko‘rsatuvchi tarix.',
      en: 'Documented lineage recording the source, license, version, and date of data.',
      ru: 'Документированная история источника, лицензии, версии и даты получения данных.',
    },
    detail: {
      uz: 'Ilmiy ishonchlilik va qayta tekshirish (reproducibility) uchun har bir rasm, dataset va bog‘lanishda manba saqlanadi.',
      en: 'Required for scientific reproducibility and transparent verification across assets, datasets, and links.',
      ru: 'Необходима для научной воспроизводимости и проверки каждого ресурса и связи.',
    },
  },
  {
    id: 'correlation',
    term: 'Korrelyatsiya ≠ sabab',
    category: 'data',
    short: {
      uz: 'Ikki ko‘rsatkichning birga o‘zgarishi biri ikkinchisini keltirib chiqarganini anglatmaydi.',
      en: 'Two variables moving together does not prove one causes the other.',
      ru: 'Совместное изменение двух показателей не доказывает причинно-следственную связь.',
    },
    detail: {
      uz: 'Uchinchi yashirin omil (confounder) yoki tasodifiy bog‘lanish sabab bo‘lishi mumkin; shuning uchun dalil sifatini tekshirish zarur.',
      en: 'Hidden confounders or coincidence can drive correlations; causal claims require controlled evidence.',
      ru: 'Причиной может быть скрытый фактор; для доказательства причинности нужны контролируемые исследования.',
    },
  },
  {
    id: 'hypothesis',
    term: 'Ilmiy gipoteza',
    category: 'data',
    short: {
      uz: 'Tekshirilishi kerak bo‘lgan, lekin hali to‘liq tasdiqlanmagan ilmiy taxmin.',
      en: 'A testable scientific proposition not yet confirmed as established fact.',
      ru: 'Проверяемое научное предположение, ещё не подтверждённое окончательно.',
    },
    detail: {
      uz: 'AVITSENNA II gipotezalarni tasdiqlangan klinik dalillardan alohida belgilaydi.',
      en: 'AVITSENNA II explicitly labels hypotheses separately from confirmed clinical evidence.',
      ru: 'AVITSENNA II всегда отделяет гипотезы от подтверждённых клинических фактов.',
    },
  },
];
