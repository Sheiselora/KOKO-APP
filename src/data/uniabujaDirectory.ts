// ---------------------------------------------------------------------------
// KOKO — University of Abuja academic directory
// ---------------------------------------------------------------------------
// The authoritative faculty → department hierarchy used by the Study Vault
// drill-down and the upload modal. Sourced from the official UniAbuja faculty
// listing (uniabuja.edu.ng/faculties). `maxLevel` drives which level pills are
// shown (e.g. 500L for Engineering/Law, 500L–600L for Medicine & Surgery and
// Veterinary Medicine).
// ---------------------------------------------------------------------------

export interface FacultyData {
  id: string
  name: string
  maxLevel: number
  departments: string[]
}

export const UNIABUJA_FACULTIES: FacultyData[] = [
  {
    id: 'agriculture',
    name: 'Agriculture',
    maxLevel: 500,
    departments: ['Agriculture'],
  },
  {
    id: 'arts',
    name: 'Arts',
    maxLevel: 400,
    departments: [
      'Arabic',
      'Christian Religious Studies',
      'English',
      'History and Diplomatic Studies',
      'Islamic Studies',
      'Linguistics and African Languages',
      'Philosophy',
      'Theatre Arts',
    ],
  },
  {
    id: 'basic-medical-science',
    name: 'Basic Medical Science',
    maxLevel: 400,
    departments: ['Anatomy', 'Medical Biochemistry', 'Pharmacology', 'Physiology'],
  },
  {
    id: 'clinical-science',
    name: 'Clinical Science',
    maxLevel: 600,
    departments: ['Medicine and Surgery'],
  },
  {
    id: 'communication-media-studies',
    name: 'Communication & Media Studies',
    maxLevel: 400,
    departments: [
      'Advertising and Public Relations',
      'Broadcasting, Film and Multi-Media Studies',
      'Development and Strategic Communication',
      'Information, Journalism and Media Studies',
    ],
  },
  {
    id: 'education',
    name: 'Education',
    maxLevel: 400,
    departments: [
      'Agricultural Science and Education',
      'Education and Arabic',
      'Education and Biology',
      'Education and Christian Religious Studies',
      'Education and Economics',
      'Education and English Language',
      'Education and English Language and Literature',
      'Education and Geography',
      'Education and History',
      'Education and Integrated Science',
      'Education and Islamic Studies',
      'Education and Mathematics',
      'Education and Physics',
      'Education and Social Studies',
      'Educational Management and Planning',
      'Environmental Education',
      'Guidance and Counseling',
      'Library and Information Science',
      'Primary Education Studies',
      'Teacher Education Science',
    ],
  },
  {
    id: 'engineering',
    name: 'Engineering',
    maxLevel: 500,
    departments: [
      'Chemical Engineering',
      'Civil Engineering',
      'Electrical Engineering',
      'Mechanical Engineering',
    ],
  },
  {
    id: 'environmental-science',
    name: 'Environmental Science',
    maxLevel: 500,
    departments: [
      'Architecture',
      'Estate Management',
      'Surveying and Geo-Informatics',
      'Urban and Regional Planning',
    ],
  },
  {
    id: 'law',
    name: 'Law',
    maxLevel: 500,
    departments: ['Law'],
  },
  {
    id: 'life-sciences',
    name: 'Life Sciences',
    maxLevel: 400,
    departments: ['Biology', 'Microbiology'],
  },
  {
    id: 'management-science',
    name: 'Management Science',
    maxLevel: 400,
    departments: [
      'Accountancy / Accounting',
      'Banking and Finance',
      'Business Administration',
      'Public Administration',
    ],
  },
  {
    id: 'nursing-allied-health-science',
    name: 'Nursing & Allied Health Science',
    maxLevel: 500,
    departments: ['Medical Laboratory Science', 'Nursing Science'],
  },
  {
    id: 'pharmaceutical-sciences',
    name: 'Pharmaceutical Sciences',
    maxLevel: 500,
    departments: ['Pharmacy'],
  },
  {
    id: 'physical-science',
    name: 'Physical Science',
    maxLevel: 400,
    departments: [
      'Artificial Intelligence',
      'Chemistry',
      'Computer Science',
      'Mathematics',
      'Physics',
      'Statistics',
    ],
  },
  {
    id: 'social-science',
    name: 'Social Science',
    maxLevel: 400,
    departments: [
      'Economics',
      'Geography',
      'Political Science',
      'Political Science and International Relations',
      'Sociology',
    ],
  },
  {
    id: 'veterinary-medicine',
    name: 'Veterinary Medicine',
    maxLevel: 600,
    departments: ['Veterinary Medicine'],
  },
]

/** Every level pill in ascending order. */
export const LEVELS = ['100L', '200L', '300L', '400L', '500L', '600L'] as const

/** The levels offered by a faculty, e.g. up to 500L for Engineering. */
export function levelsForFaculty(faculty: FacultyData): string[] {
  return LEVELS.filter((level) => Number.parseInt(level, 10) <= faculty.maxLevel)
}

/**
 * Loose department match — treats "&"/"and" and punctuation spacing as equal so
 * seeded resource departments ("Medicine & Surgery") line up with the official
 * directory names ("Medicine and Surgery").
 */
export function sameDepartment(a: string, b: string): boolean {
  const norm = (value: string) =>
    value
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]/g, '')
  return norm(a) === norm(b)
}
