// ---------------------------------------------------------------------------
// KOKO — pan-African student catalogue
// ---------------------------------------------------------------------------
// Static configuration (no user content) powering the pan-African upgrade:
//   • COUNTRIES             — all 54 African countries + flag preview
//   • NIGERIAN_UNIVERSITIES — federal, state & private universities
//   • AFRICAN_UNIVERSITIES  — major universities for the other 53 countries
//   • DEPARTMENTS           — common department options
//   • SKILLS                — preset skill chips (with emoji badges)
// Helpers convert a country code into a crisp flag emoji, resolve a country's
// university list, and map a skill label to its badge emoji.
// ---------------------------------------------------------------------------

/** A selectable nationality with its ISO-3166 alpha-2 code. */
export interface Country {
  name: string
  /** ISO-3166 alpha-2 code, e.g. "NG". */
  code: string
}

/**
 * All 54 African countries — Nigeria first (the default), then the rest
 * alphabetically. Each carries its ISO-3166 alpha-2 code so the flag emoji and
 * country-aware university list resolve instantly.
 */
export const COUNTRIES: Country[] = [
  { name: 'Nigeria', code: 'NG' },
  { name: 'Algeria', code: 'DZ' },
  { name: 'Angola', code: 'AO' },
  { name: 'Benin', code: 'BJ' },
  { name: 'Botswana', code: 'BW' },
  { name: 'Burkina Faso', code: 'BF' },
  { name: 'Burundi', code: 'BI' },
  { name: 'Cabo Verde', code: 'CV' },
  { name: 'Cameroon', code: 'CM' },
  { name: 'Central African Republic', code: 'CF' },
  { name: 'Chad', code: 'TD' },
  { name: 'Comoros', code: 'KM' },
  { name: 'Congo', code: 'CG' },
  { name: "Côte d'Ivoire", code: 'CI' },
  { name: 'DR Congo', code: 'CD' },
  { name: 'Djibouti', code: 'DJ' },
  { name: 'Egypt', code: 'EG' },
  { name: 'Equatorial Guinea', code: 'GQ' },
  { name: 'Eritrea', code: 'ER' },
  { name: 'Eswatini', code: 'SZ' },
  { name: 'Ethiopia', code: 'ET' },
  { name: 'Gabon', code: 'GA' },
  { name: 'Gambia', code: 'GM' },
  { name: 'Ghana', code: 'GH' },
  { name: 'Guinea', code: 'GN' },
  { name: 'Guinea-Bissau', code: 'GW' },
  { name: 'Kenya', code: 'KE' },
  { name: 'Lesotho', code: 'LS' },
  { name: 'Liberia', code: 'LR' },
  { name: 'Libya', code: 'LY' },
  { name: 'Madagascar', code: 'MG' },
  { name: 'Malawi', code: 'MW' },
  { name: 'Mali', code: 'ML' },
  { name: 'Mauritania', code: 'MR' },
  { name: 'Mauritius', code: 'MU' },
  { name: 'Morocco', code: 'MA' },
  { name: 'Mozambique', code: 'MZ' },
  { name: 'Namibia', code: 'NA' },
  { name: 'Niger', code: 'NE' },
  { name: 'Rwanda', code: 'RW' },
  { name: 'São Tomé & Príncipe', code: 'ST' },
  { name: 'Senegal', code: 'SN' },
  { name: 'Seychelles', code: 'SC' },
  { name: 'Sierra Leone', code: 'SL' },
  { name: 'Somalia', code: 'SO' },
  { name: 'South Africa', code: 'ZA' },
  { name: 'South Sudan', code: 'SS' },
  { name: 'Sudan', code: 'SD' },
  { name: 'Tanzania', code: 'TZ' },
  { name: 'Togo', code: 'TG' },
  { name: 'Tunisia', code: 'TN' },
  { name: 'Uganda', code: 'UG' },
  { name: 'Zambia', code: 'ZM' },
  { name: 'Zimbabwe', code: 'ZW' },
]

/** Convert an ISO-3166 alpha-2 country code into its flag emoji (e.g. NG → 🇳🇬). */
export function flagEmoji(code: string | null | undefined): string {
  if (!code || code.trim().length !== 2) return '🏳️'
  const base = 0x1f1e6
  return code
    .trim()
    .toUpperCase()
    .split('')
    .map((c) => String.fromCodePoint(base + c.charCodeAt(0) - 65))
    .join('')
}

/** Resolve a country's flag from its name (falls back to a neutral flag). */
export function flagForCountry(name: string | null | undefined): string {
  const match = COUNTRIES.find((c) => c.name.toLowerCase() === (name ?? '').trim().toLowerCase())
  return flagEmoji(match?.code)
}

/** The default nationality every new student starts with. */
export const DEFAULT_NATIONALITY: Country = COUNTRIES[0]

/**
 * Nigerian universities — federal, state and private — plus common ones students
 * search for. The picker also allows a custom "Other / Add University" entry.
 */
export const NIGERIAN_UNIVERSITIES: string[] = [
  // Federal
  'University of Abuja',
  'University of Lagos (UNILAG)',
  'University of Ibadan (UI)',
  'Obafemi Awolowo University (OAU), Ile-Ife',
  'University of Nigeria, Nsukka (UNN)',
  'Ahmadu Bello University (ABU), Zaria',
  'University of Benin (UNIBEN)',
  'University of Port Harcourt (UNIPORT)',
  'Bayero University Kano (BUK)',
  'University of Ilorin (UNILORIN)',
  'Nnamdi Azikiwe University (UNIZIK), Awka',
  'University of Calabar (UNICAL)',
  'University of Jos (UNIJOS)',
  'University of Maiduguri (UNIMAID)',
  'Usmanu Danfodiyo University, Sokoto (UDUS)',
  'University of Uyo (UNIUYO)',
  'Federal University of Technology, Akure (FUTA)',
  'Federal University of Technology, Minna (FUTMINNA)',
  'Federal University of Technology, Owerri (FUTO)',
  'Federal University of Agriculture, Abeokuta (FUNAAB)',
  'Michael Okpara University of Agriculture, Umudike (MOUAU)',
  'Federal University, Lokoja (FUL)',
  'Federal University, Dutse (FUD)',
  'Federal University, Oye-Ekiti (FUOYE)',
  'Federal University, Ndufu-Alike Ikwo (FUNAI)',
  'Federal University of Petroleum Resources, Effurun (FUPRE)',
  'Modibbo Adama University, Yola (MAU)',
  'Nigerian Defence Academy, Kaduna (NDA)',
  'National Open University of Nigeria (NOUN)',
  'University of Medical Sciences, Ondo (UNIMED)',
  'University of Delta, Agbor',
  'Federal University of Health Sciences, Azare',
  'Nigerian Maritime University, Okerenkoko',
  'Air Force Institute of Technology, Kaduna',
  // State
  'Lagos State University (LASU)',
  'Lagos State University of Science and Technology (LASUSTECH)',
  'Kaduna State University (KASU)',
  'Kwara State University (KWASU)',
  'Ekiti State University (EKSU)',
  'Olabisi Onabanjo University (OOU), Ago-Iwoye',
  'Tai Solarin University of Education (TASUED)',
  'Adekunle Ajasin University, Akungba (AAUA)',
  'Abia State University (ABSU)',
  'Imo State University (IMSU)',
  'Enugu State University of Science and Technology (ESUT)',
  'Chukwuemeka Odumegwu Ojukwu University (COOU)',
  'Rivers State University (RSU)',
  'Delta State University, Abraka (DELSU)',
  'Benue State University (BSU)',
  'Nasarawa State University, Keffi (NSUK)',
  'Kogi State University, Anyigba',
  'Osun State University (UNIOSUN)',
  'Sokoto State University',
  'Bauchi State University, Gadau',
  "Umaru Musa Yar'adua University, Katsina (UMYU)",
  'Gombe State University',
  'Yobe State University',
  'Niger Delta University (NDU)',
  'Ignatius Ajuru University of Education',
  'Ondo State University of Science and Technology (OSUSTECH)',
  'Edo University, Iyamho',
  'Adekunle Ajasin University',
  // Private
  'Covenant University, Ota',
  'Babcock University, Ilishan-Remo',
  'Bowen University, Iwo',
  'Afe Babalola University, Ado-Ekiti (ABUAD)',
  'American University of Nigeria, Yola (AUN)',
  "Redeemer's University, Ede",
  'Pan-Atlantic University, Lagos',
  'Caleb University, Lagos',
  'Lead City University, Ibadan',
  'Ajayi Crowther University, Oyo',
  'Benson Idahosa University, Benin',
  'Madonna University, Okija',
  'Igbinedion University, Okada',
  'Godfrey Okoye University, Enugu',
  'Gregory University, Uturu',
  'Evangel University, Akaeze',
  'Elizade University, Ilara-Mokin',
  'Adeleke University, Ede',
  'Achievers University, Owo',
  'Wesley University, Ondo',
  'Al-Hikmah University, Ilorin',
  'Fountain University, Osogbo',
  'Salem University, Lokoja',
  'Veritas University, Abuja',
  'Baze University, Abuja',
  'Nile University of Nigeria, Abuja',
  'Bingham University, Karu',
  'Skyline University Nigeria, Kano',
  'Maryam Abacha American University of Nigeria',
  'Anchor University, Lagos',
  'Augustine University, Ilara-Epe',
  'Kola Daisi University, Ibadan',
  'Dominion University, Ibadan',
  'Christopher University, Mowe',
  'Wellspring University, Benin',
  'Hallmark University, Ijebu-Itele',
  'Mountain Top University, Ogun',
  'Precious Cornerstone University, Ibadan',
  'Eko University of Medicine and Health Sciences',
  'Thomas Adewumi University, Omu-Aran',
]

/**
 * Major universities for the other 53 African countries, keyed by country name.
 * Students who don't find theirs type it in instantly (see `universitiesForCountry`).
 */
export const AFRICAN_UNIVERSITIES: Record<string, string[]> = {
  Algeria: [
    'University of Algiers',
    'University of Oran',
    'University of Constantine',
    'University of Tlemcen',
    'University of Batna',
    'University of Sétif',
  ],
  Angola: ['Agostinho Neto University', 'Catholic University of Angola', 'University of Luanda'],
  Benin: [
    'University of Abomey-Calavi',
    'University of Parakou',
    'National University of Sciences & Technology (UNSTIM)',
  ],
  Botswana: [
    'University of Botswana',
    'Botswana International University of Science and Technology (BIUST)',
  ],
  'Burkina Faso': [
    'University of Ouagadougou',
    'Université Nazi Boni, Bobo-Dioulasso',
    'Université Thomas Sankara',
  ],
  Burundi: ['University of Burundi', 'Université Lumière de Bujumbura', 'Université de Ngozi'],
  'Cabo Verde': ['University of Cape Verde', 'Jean Piaget University of Cape Verde'],
  Cameroon: [
    'University of Yaoundé I',
    'University of Yaoundé II',
    'University of Douala',
    'University of Buea',
    'University of Dschang',
    'University of Ngaoundéré',
  ],
  'Central African Republic': ['University of Bangui'],
  Chad: ["University of N'Djamena", 'University of Moundou'],
  Comoros: ['University of the Comoros'],
  Congo: ['Marien Ngouabi University'],
  "Côte d'Ivoire": [
    'Université Félix Houphouët-Boigny',
    'Université Nangui Abrogoua',
    'Université Alassane Ouattara',
    'INP-HB Yamoussoukro',
  ],
  'DR Congo': [
    'University of Kinshasa',
    'University of Lubumbashi',
    'Université Pédagogique Nationale',
    'University of Kisangani',
  ],
  Djibouti: ['University of Djibouti'],
  Egypt: [
    'Cairo University',
    'Alexandria University',
    'Ain Shams University',
    'The American University in Cairo',
    'Al-Azhar University',
    'Mansoura University',
  ],
  'Equatorial Guinea': ['National University of Equatorial Guinea'],
  Eritrea: ['University of Asmara', 'Eritrea Institute of Technology'],
  Eswatini: ['University of Eswatini'],
  Ethiopia: [
    'Addis Ababa University',
    'Jimma University',
    'Bahir Dar University',
    'Mekelle University',
    'Hawassa University',
    'Haramaya University',
  ],
  Gabon: ['Omar Bongo University', 'Université des Sciences et Techniques de Masuku'],
  Gambia: ['University of the Gambia', 'American International University West Africa'],
  Ghana: [
    'University of Ghana, Legon',
    'Kwame Nkrumah University of Science and Technology (KNUST)',
    'University of Cape Coast',
    'University of Education, Winneba',
    'University for Development Studies',
    'Ashesi University',
  ],
  Guinea: ['Gamal Abdel Nasser University of Conakry', 'Université Général Lansana Conté'],
  'Guinea-Bissau': ['Amílcar Cabral University', 'Universidade Colinas de Boé'],
  Kenya: [
    'University of Nairobi',
    'Kenyatta University',
    'Strathmore University',
    'Moi University',
    'Jomo Kenyatta University of Agriculture and Technology',
    'Egerton University',
  ],
  Lesotho: ['National University of Lesotho'],
  Liberia: ['University of Liberia', 'Cuttington University', 'African Methodist Episcopal University'],
  Libya: ['University of Tripoli', 'University of Benghazi', 'Libyan International Medical University'],
  Madagascar: ['University of Antananarivo', 'University of Toamasina', 'University of Fianarantsoa'],
  Malawi: [
    'University of Malawi',
    'Mzuzu University',
    'Malawi University of Science and Technology',
  ],
  Mali: ['University of Bamako', 'Université des Sciences, des Techniques et des Technologies de Bamako'],
  Mauritania: ['University of Nouakchott'],
  Mauritius: ['University of Mauritius', 'University of Technology, Mauritius'],
  Morocco: [
    'Mohammed V University, Rabat',
    'University of Al Quaraouiyine',
    'Hassan II University, Casablanca',
    'Cadi Ayyad University, Marrakesh',
    'Al Akhawayn University',
  ],
  Mozambique: ['Eduardo Mondlane University', 'Universidade Pedagógica', 'Universidade Lúrio'],
  Namibia: ['University of Namibia', 'Namibia University of Science and Technology'],
  Niger: ['Abdou Moumouni University'],
  Rwanda: ['University of Rwanda', 'Kigali Independent University'],
  'São Tomé & Príncipe': ['University of São Tomé and Príncipe'],
  Senegal: ['Cheikh Anta Diop University', 'Université Gaston Berger', 'Université Alioune Diop de Bambey'],
  Seychelles: ['University of Seychelles'],
  'Sierra Leone': ['University of Sierra Leone', 'Njala University'],
  Somalia: ['Somali National University', 'SIMAD University', 'University of Hargeisa'],
  'South Africa': [
    'University of Cape Town',
    'University of the Witwatersrand',
    'Stellenbosch University',
    'University of Pretoria',
    'University of Johannesburg',
    'University of KwaZulu-Natal',
  ],
  'South Sudan': ['University of Juba', 'University of Bahr El-Ghazal'],
  Sudan: [
    'University of Khartoum',
    'Sudan University of Science and Technology',
    'University of Gezira',
    'Ahfad University for Women',
  ],
  Tanzania: [
    'University of Dar es Salaam',
    'Sokoine University of Agriculture',
    'Muhimbili University of Health and Allied Sciences',
    'University of Dodoma',
  ],
  Togo: ['University of Lomé', 'University of Kara'],
  Tunisia: ['University of Tunis', 'University of Sfax', 'University of Sousse', 'University of Carthage'],
  Uganda: [
    'Makerere University',
    'Kyambogo University',
    'Makerere University Business School',
    'Uganda Christian University',
    'Mbarara University of Science and Technology',
  ],
  Zambia: ['University of Zambia', 'Copperbelt University', 'Mulungushi University'],
  Zimbabwe: [
    'University of Zimbabwe',
    'Midlands State University',
    'National University of Science and Technology',
    'Africa University',
  ],
}

/**
 * The university options for a selected country: the full Nigerian catalogue for
 * Nigeria 🇳🇬, the country's major universities for the other 53, and an empty
 * list (the picker then offers a "Type Your University Name" row) as a fallback.
 */
export function universitiesForCountry(country: Country | string | null | undefined): string[] {
  const name = typeof country === 'string' ? country : country?.name
  if (!name || name.trim().toLowerCase() === 'nigeria') return NIGERIAN_UNIVERSITIES
  return AFRICAN_UNIVERSITIES[name] ?? []
}

/** Common university departments across Africa (custom entry also allowed). */
export const DEPARTMENTS: string[] = [
  'Mathematics',
  'Computer Science',
  'Software Engineering',
  'Cyber Security',
  'Information Technology',
  'Statistics',
  'Physics',
  'Chemistry',
  'Industrial Chemistry',
  'Biology',
  'Microbiology',
  'Biochemistry',
  'Biotechnology',
  'Geology',
  'Botany',
  'Zoology',
  'Medicine & Surgery',
  'Nursing Science',
  'Pharmacy',
  'Medical Laboratory Science',
  'Anatomy',
  'Physiology',
  'Pharmacology',
  'Public Health',
  'Dentistry',
  'Veterinary Medicine',
  'Agriculture',
  'Agricultural Economics',
  'Animal Science',
  'Crop Science',
  'Fisheries & Aquaculture',
  'English & Literary Studies',
  'Linguistics',
  'Nigerian Languages',
  'French',
  'Arabic',
  'History & International Studies',
  'Philosophy',
  'Christian Religious Studies',
  'Islamic Studies',
  'Theatre Arts',
  'Music',
  'Fine & Applied Arts',
  'Mass Communication',
  'Journalism & Media Studies',
  'Broadcasting',
  'Public Relations',
  'Law',
  'Accounting',
  'Banking & Finance',
  'Business Administration',
  'Marketing',
  'Insurance',
  'Economics',
  'Political Science',
  'Public Administration',
  'Sociology',
  'Psychology',
  'Geography',
  'International Relations',
  'Social Work',
  'Education & Biology',
  'Education & Mathematics',
  'Guidance & Counselling',
  'Library & Information Science',
  'Civil Engineering',
  'Mechanical Engineering',
  'Electrical & Electronics Engineering',
  'Chemical Engineering',
  'Petroleum Engineering',
  'Computer Engineering',
  'Mechatronics Engineering',
  'Agricultural Engineering',
  'Architecture',
  'Building',
  'Estate Management',
  'Quantity Surveying',
  'Urban & Regional Planning',
  'Surveying & Geoinformatics',
]

/** A preset skill chip, with the emoji shown on its profile badge. */
export interface SkillOption {
  label: string
  emoji: string
}

/** Preset multi-select skills; students can also add their own custom ones. */
export const SKILLS: SkillOption[] = [
  { label: 'Tech & Coding', emoji: '💻' },
  { label: 'UI/UX Design', emoji: '🖌️' },
  { label: 'Graphic Design', emoji: '🎨' },
  { label: 'Photography & Video', emoji: '📸' },
  { label: 'Content Creation', emoji: '🎬' },
  { label: 'Music & Singing', emoji: '🎵' },
  { label: 'Dancing', emoji: '💃' },
  { label: 'Writing & Poetry', emoji: '✍️' },
  { label: 'Public Speaking', emoji: '🎤' },
  { label: 'Fashion & Styling', emoji: '👗' },
  { label: 'Baking & Cooking', emoji: '🍳' },
  { label: 'Sports', emoji: '⚽' },
]

const SKILL_EMOJI = new Map(SKILLS.map((s) => [s.label.toLowerCase(), s.emoji]))

/** The badge emoji for a skill — preset emoji, else a sparkle for custom skills. */
export function skillEmoji(label: string): string {
  return SKILL_EMOJI.get(label.trim().toLowerCase()) ?? '✨'
}

/** The default quick-filter universities shown in the "All Nigeria" scope. */
export const FEATURED_UNIVERSITIES: string[] = [
  'University of Abuja',
  'University of Lagos (UNILAG)',
  'University of Ibadan (UI)',
  'Obafemi Awolowo University (OAU), Ile-Ife',
  'University of Nigeria, Nsukka (UNN)',
  'Ahmadu Bello University (ABU), Zaria',
  'Covenant University, Ota',
  'Lagos State University (LASU)',
]
