// ---------------------------------------------------------------------------
// KOKO — Study Vault
// Browse Faculty → Department → Level → Course (→ resource type) or search
// directly by course code / title. Students can submit new courses + materials
// (which land as "Pending Verification"); admins get Verify + Edit/Delete
// controls on anything unverified.
// ---------------------------------------------------------------------------
import {
  ArrowLeft,
  BadgeCheck,
  BookMarked,
  Bookmark,
  BookOpen,
  ChevronRight,
  Clock,
  Download,
  FileText,
  FolderUp,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Chip, EmptyState, Modal, SectionHeader } from '../components/ui'
import {
  UNIABUJA_FACULTIES,
  levelsForFaculty,
  sameDepartment,
  type FacultyData,
} from '../data/uniabujaDirectory'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Course, StudyResource } from '../types'

const RESOURCE_TYPES: StudyResource['type'][] = ['PDF', 'Slides', 'Past Question', 'Note']
type TypeFilter = 'All' | StudyResource['type']
const TYPE_FILTERS: TypeFilter[] = ['All', ...RESOURCE_TYPES]

const TYPE_ICON = {
  PDF: FileText,
  Slides: Layers,
  'Past Question': GraduationCap,
  Note: BookMarked,
} as const

const selectCls =
  'w-full rounded-2xl border border-line bg-white p-3 text-sm focus:border-coral focus:outline-none'

/** Normalise a course code for comparison, e.g. "mth 301" → "MTH 301". */
const courseKey = (code: string) => code.trim().toUpperCase()

/** Human-readable file size, e.g. 2_400_000 → "2.3 MB". */
const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Does a material belong to a given course folder? */
const materialMatchesCourse = (resource: StudyResource, course: Course) =>
  courseKey(resource.course) === courseKey(course.code) &&
  sameDepartment(resource.department, course.department) &&
  resource.level === course.level

// --- Shared bits ------------------------------------------------------------

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold text-taupe">{label}</span>
      {children}
    </div>
  )
}

/** Amber "Pending Verification" badge for student submissions; green once verified. */
function VerificationBadge({ verified }: { verified: boolean }) {
  if (verified) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
        <BadgeCheck size={10} /> Verified
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
      <Clock size={10} /> Pending Verification
    </span>
  )
}

/** Admin-only Verify / Edit-Delete row shown on unverified items. */
function AdminActions({ onVerify, onEdit }: { onVerify: () => void; onEdit: () => void }) {
  return (
    <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5">
      <button onClick={onVerify} className="btn-ghost px-3 py-1.5 text-xs">
        <BadgeCheck size={13} /> Verify ✓
      </button>
      <button onClick={onEdit} className="btn-ghost px-3 py-1.5 text-xs">
        <Pencil size={13} /> Edit / Delete
      </button>
    </div>
  )
}

/** A single course material card, reused by the course view and search. */
function ResourceCard({
  resource,
  onEdit,
}: {
  resource: StudyResource
  onEdit: (resource: StudyResource) => void
}) {
  const { isAdmin, toggleResourceSaved, verifyResource } = useApp()
  const Icon = TYPE_ICON[resource.type]

  return (
    <article className="card p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-coral">
              {resource.course}
            </span>
            <VerificationBadge verified={resource.verified} />
          </div>
          <h3 className="mt-0.5 text-sm font-bold leading-snug text-cocoa">{resource.title}</h3>
          <p className="mt-0.5 truncate text-xs text-taupe">
            {resource.department} · {resource.level}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-taupe">
            <span className="rounded-full bg-cream px-2 py-0.5 font-semibold">{resource.type}</span>
            <span>{resource.size}</span>
            <span>{formatNumber(resource.downloads)} downloads</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button className="btn-primary px-3 py-1.5 text-xs">
              <Download size={13} /> Open
            </button>
            <button
              onClick={() => toggleResourceSaved(resource.id)}
              className={`btn-ghost px-3 py-1.5 text-xs ${
                resource.saved ? 'border-coral/40 text-coral' : ''
              }`}
            >
              <Bookmark size={13} fill={resource.saved ? 'currentColor' : 'none'} />
              {resource.saved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {isAdmin && !resource.verified && (
        <AdminActions
          onVerify={() => verifyResource(resource.id)}
          onEdit={() => onEdit(resource)}
        />
      )}
    </article>
  )
}

/** A course folder card shown after picking a level. */
function CourseCard({
  course,
  count,
  onOpen,
  onEdit,
}: {
  course: Course
  count: number
  onOpen: () => void
  onEdit: () => void
}) {
  const { isAdmin, verifyCourse } = useApp()

  return (
    <div className="card p-3.5">
      <button onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
          <BookOpen size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-cocoa">{course.code}</span>
            <VerificationBadge verified={course.verified} />
          </div>
          <p className="truncate text-xs text-taupe">{course.title}</p>
          <p className="text-[11px] text-taupe/80">
            {count} material{count === 1 ? '' : 's'} · {course.level}
          </p>
        </div>
        <ChevronRight size={16} className="shrink-0 text-taupe" />
      </button>

      {isAdmin && !course.verified && (
        <AdminActions onVerify={() => verifyCourse(course.id)} onEdit={onEdit} />
      )}
    </div>
  )
}

// --- Admin modals -----------------------------------------------------------

function CourseAdminModal({ course, onClose }: { course: Course; onClose: () => void }) {
  const { updateCourse, deleteCourse } = useApp()
  const [code, setCode] = useState(course.code)
  const [title, setTitle] = useState(course.title)

  return (
    <Modal
      open
      onClose={onClose}
      title="Manage course"
      footer={
        <div className="flex gap-2">
          <button
            onClick={() => {
              deleteCourse(course.id)
              onClose()
            }}
            className="btn-ghost flex-1 justify-center text-coral"
          >
            <Trash2 size={15} /> Delete
          </button>
          <button
            onClick={() => {
              if (code.trim() && title.trim()) {
                updateCourse(course.id, { code: courseKey(code), title: title.trim() })
                onClose()
              }
            }}
            className="btn-primary flex-1 justify-center"
          >
            Save changes
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <VerificationBadge verified={course.verified} />
        <Field label="Course code">
          <input value={code} onChange={(e) => setCode(e.target.value)} className={selectCls} />
        </Field>
        <Field label="Course title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={selectCls} />
        </Field>
        <p className="text-[11px] text-taupe">
          Deleting a course also removes every material filed under it.
        </p>
      </div>
    </Modal>
  )
}

function ResourceAdminModal({
  resource,
  onClose,
}: {
  resource: StudyResource
  onClose: () => void
}) {
  const { updateResource, deleteResource } = useApp()
  const [title, setTitle] = useState(resource.title)
  const [course, setCourse] = useState(resource.course)
  const [type, setType] = useState<StudyResource['type']>(resource.type)

  return (
    <Modal
      open
      onClose={onClose}
      title="Manage material"
      footer={
        <div className="flex gap-2">
          <button
            onClick={() => {
              deleteResource(resource.id)
              onClose()
            }}
            className="btn-ghost flex-1 justify-center text-coral"
          >
            <Trash2 size={15} /> Delete
          </button>
          <button
            onClick={() => {
              if (title.trim() && course.trim()) {
                updateResource(resource.id, {
                  title: title.trim(),
                  course: courseKey(course),
                  type,
                })
                onClose()
              }
            }}
            className="btn-primary flex-1 justify-center"
          >
            Save changes
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <VerificationBadge verified={resource.verified} />
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={selectCls} />
        </Field>
        <Field label="Course code">
          <input value={course} onChange={(e) => setCourse(e.target.value)} className={selectCls} />
        </Field>
        <Field label="Resource type">
          <div className="flex flex-wrap gap-2">
            {RESOURCE_TYPES.map((t) => (
              <Chip key={t} active={type === t} onClick={() => setType(t)}>
                {t}
              </Chip>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}

// --- Upload modal -----------------------------------------------------------

function UploadResourceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, courses, addCourse, addResource, requireAuth } = useApp()
  const firstFaculty = UNIABUJA_FACULTIES[0]

  const [facultyId, setFacultyId] = useState(firstFaculty.id)
  const [department, setDepartment] = useState(firstFaculty.departments[0])
  const [level, setLevel] = useState('100L')
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [courseId, setCourseId] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [type, setType] = useState<StudyResource['type']>('PDF')
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const faculty = UNIABUJA_FACULTIES.find((f) => f.id === facultyId) ?? firstFaculty

  const existingCourses = useMemo(
    () =>
      courses
        .filter((c) => sameDepartment(c.department, department) && c.level === level)
        .sort((a, b) => a.code.localeCompare(b.code)),
    [courses, department, level],
  )
  const pickingExisting = mode === 'existing' && existingCourses.length > 0
  const selectedExisting = existingCourses.find((c) => c.id === courseId)

  const resolvedCode = pickingExisting ? selectedExisting?.code ?? '' : courseKey(newCode)
  const valid = Boolean(
    resolvedCode && title.trim() && (pickingExisting || newTitle.trim()),
  )

  const resetCourse = () => {
    setMode('existing')
    setCourseId('')
    setNewCode('')
    setNewTitle('')
  }

  const reset = () => {
    setFacultyId(firstFaculty.id)
    setDepartment(firstFaculty.departments[0])
    setLevel('100L')
    resetCourse()
    setType('PDF')
    setTitle('')
    setFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const changeFaculty = (id: string) => {
    const next = UNIABUJA_FACULTIES.find((f) => f.id === id) ?? firstFaculty
    setFacultyId(next.id)
    setDepartment(next.departments[0])
    setLevel(levelsForFaculty(next)[0])
    resetCourse()
  }

  const submit = async () => {
    if (!valid) return
    if (!requireAuth() || !user) return
    setBusy(true)
    try {
      const code = resolvedCode
      const courseTitle = pickingExisting ? selectedExisting!.title : newTitle.trim()

      // File a new course folder if this code doesn't exist yet for the dept/level.
      const exists = courses.some(
        (c) =>
          courseKey(c.code) === code &&
          sameDepartment(c.department, department) &&
          c.level === level,
      )
      if (!exists) {
        await addCourse({ code, title: courseTitle, facultyId, department, level })
      }

      // Upload the attachment (if any) into `study-vault/{uid}/{code}/…`.
      const fileUrl = file
        ? await uploadToBucket(BUCKETS.studyVault, user.id, code, file)
        : undefined

      await addResource({
        title: title.trim(),
        course: code,
        department,
        level,
        type,
        size: file ? formatBytes(file.size) : '1.8 MB',
        fileUrl,
      })

      reset()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Upload to Study Vault"
      footer={
        <button
          onClick={submit}
          disabled={!valid || busy}
          className="btn-primary w-full disabled:opacity-40"
        >
          <FolderUp size={16} /> {busy ? 'Uploading…' : 'Add resource'}
        </button>
      }
    >
      <div className="space-y-3">
        <Field label="Faculty">
          <select
            value={facultyId}
            onChange={(e) => changeFaculty(e.target.value)}
            className={selectCls}
          >
            {UNIABUJA_FACULTIES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Department">
          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value)
              resetCourse()
            }}
            className={selectCls}
          >
            {faculty.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Level">
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value)
              resetCourse()
            }}
            className={selectCls}
          >
            {levelsForFaculty(faculty).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </Field>

        {/* Course: pick an existing one, or add a brand-new course */}
        <Field label="Course">
          <div className="flex items-center gap-1 rounded-full border border-line bg-white p-0.5">
            <button
              type="button"
              disabled={existingCourses.length === 0}
              onClick={() => setMode('existing')}
              className={`flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-40 ${
                pickingExisting ? 'bg-coral text-white' : 'text-taupe'
              }`}
            >
              Existing course
            </button>
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                !pickingExisting ? 'bg-coral text-white' : 'text-taupe'
              }`}
            >
              New course
            </button>
          </div>

          {pickingExisting ? (
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className={`${selectCls} mt-2`}
            >
              <option value="">Select a course…</option>
              {existingCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          ) : (
            <div className="mt-2 space-y-2">
              <input
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="New course code, e.g. MTH 301"
                className={selectCls}
              />
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New course title, e.g. Metric Spaces"
                className={selectCls}
              />
            </div>
          )}
        </Field>

        <Field label="Resource type">
          <div className="flex flex-wrap gap-2">
            {RESOURCE_TYPES.map((t) => (
              <Chip key={t} active={type === t} onClick={() => setType(t)}>
                {t}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Metric Spaces Lecture Notes"
            className={selectCls}
          />
        </Field>

        <Field label="File upload">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex h-20 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cream text-sm font-semibold text-taupe hover:border-coral hover:text-coral"
          >
            <FolderUp size={18} />
            {file ? file.name : 'Attach PDF / slides (optional)'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,image/*,.ppt,.pptx"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>

        <p className="text-[11px] text-taupe">
          New courses and uploads appear immediately with a “Pending Verification” badge.
        </p>
      </div>
    </Modal>
  )
}

// --- Page -------------------------------------------------------------------

export function StudyVaultPage() {
  const { resources, courses } = useApp()
  const [query, setQuery] = useState('')
  const [facultyId, setFacultyId] = useState<string | null>(null)
  const [department, setDepartment] = useState<string | null>(null)
  const [level, setLevel] = useState('All Levels')
  const [courseId, setCourseId] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('All')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [editCourse, setEditCourse] = useState<Course | null>(null)
  const [editResource, setEditResource] = useState<StudyResource | null>(null)

  const faculty: FacultyData | null = UNIABUJA_FACULTIES.find((f) => f.id === facultyId) ?? null
  const selectedCourse = courses.find((c) => c.id === courseId) ?? null
  const searching = query.trim().length > 0

  const countForFaculty = (target: FacultyData) =>
    resources.filter((r) => target.departments.some((d) => sameDepartment(r.department, d))).length

  const materialCount = (course: Course) =>
    resources.filter((r) => materialMatchesCourse(r, course)).length

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return resources.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q),
    )
  }, [resources, query])

  const departmentCourses = useMemo(
    () =>
      faculty && department
        ? courses
            .filter(
              (c) =>
                sameDepartment(c.department, department) &&
                (level === 'All Levels' || c.level === level),
            )
            .sort((a, b) => a.code.localeCompare(b.code))
        : [],
    [courses, faculty, department, level],
  )

  const courseMaterials = useMemo(
    () =>
      selectedCourse
        ? resources.filter(
            (r) =>
              materialMatchesCourse(r, selectedCourse) &&
              (typeFilter === 'All' || r.type === typeFilter),
          )
        : [],
    [resources, selectedCourse, typeFilter],
  )

  const selectFaculty = (id: string) => {
    setFacultyId(id)
    setDepartment(null)
    setLevel('All Levels')
    setCourseId(null)
    setTypeFilter('All')
  }

  const selectDepartment = (name: string) => {
    setDepartment(name)
    setLevel('All Levels')
    setCourseId(null)
    setTypeFilter('All')
  }

  const selectLevel = (value: string) => {
    setLevel(value)
    setCourseId(null)
    setTypeFilter('All')
  }

  const backToFaculties = () => {
    setFacultyId(null)
    setDepartment(null)
    setLevel('All Levels')
    setCourseId(null)
    setTypeFilter('All')
  }

  const backToDepartments = () => {
    setDepartment(null)
    setLevel('All Levels')
    setCourseId(null)
    setTypeFilter('All')
  }

  const backToCourses = () => {
    setCourseId(null)
    setTypeFilter('All')
  }

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Study Vault"
        subtitle={`${resources.length} resources · ${courses.length} courses`}
        action={
          <button onClick={() => setUploadOpen(true)} className="btn-ghost px-3 py-2 text-xs">
            <FolderUp size={14} /> Upload
          </button>
        }
      />

      {/* Global search — search directly by course code or title */}
      <div className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5">
        <Search size={17} className="text-taupe" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search course code, title or department…"
          className="flex-1 bg-transparent text-sm placeholder:text-taupe/60 focus:outline-none"
        />
      </div>

      {searching ? (
        // --- Search results ---
        <section className="space-y-3">
          <SectionHeader
            title="Search results"
            subtitle={`${searchResults.length} match${searchResults.length === 1 ? '' : 'es'} for “${query.trim()}”`}
          />
          {searchResults.length === 0 ? (
            <EmptyState
              emoji="🔍"
              title="No resources match your search"
              hint="Try a different course code or title."
            />
          ) : (
            <div className="space-y-3">
              {searchResults.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} onEdit={setEditResource} />
              ))}
            </div>
          )}
        </section>
      ) : !faculty ? (
        // --- Step 1: choose a faculty ---
        <section>
          <SectionHeader
            title="Browse by Faculty"
            subtitle="Drill down into departments, levels and courses"
          />
          <div className="grid grid-cols-2 gap-3">
            {UNIABUJA_FACULTIES.map((f) => (
              <button
                key={f.id}
                onClick={() => selectFaculty(f.id)}
                className="card flex flex-col items-start gap-2 p-3.5 text-left transition-colors hover:border-coral/40"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-coral/10 text-coral">
                  <GraduationCap size={18} />
                </span>
                <p className="text-sm font-bold leading-snug text-cocoa">{f.name}</p>
                <p className="text-[11px] text-taupe">
                  {f.departments.length} dept{f.departments.length === 1 ? '' : 's'} ·{' '}
                  {countForFaculty(f)} resources
                </p>
              </button>
            ))}
          </div>
        </section>
      ) : !department ? (
        // --- Step 2: choose a department ---
        <section className="space-y-3">
          <button
            onClick={backToFaculties}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-coral"
          >
            <ArrowLeft size={14} /> All Faculties
          </button>
          <SectionHeader
            title={faculty.name}
            subtitle={`${faculty.departments.length} department${
              faculty.departments.length === 1 ? '' : 's'
            }`}
          />
          <div className="space-y-2">
            {faculty.departments.map((d) => {
              const count = resources.filter((r) => sameDepartment(r.department, d)).length
              return (
                <button
                  key={d}
                  onClick={() => selectDepartment(d)}
                  className="card flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:border-coral/40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-cream text-cocoa">
                    <BookMarked size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-cocoa">{d}</p>
                    <p className="text-[11px] text-taupe">
                      {count} resource{count === 1 ? '' : 's'}
                    </p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-taupe" />
                </button>
              )
            })}
          </div>
        </section>
      ) : !selectedCourse ? (
        // --- Step 3: choose a level, then a course ---
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button onClick={backToFaculties} className="font-bold text-coral">
              All Faculties
            </button>
            <ChevronRight size={12} className="text-taupe" />
            <button onClick={backToDepartments} className="font-bold text-coral">
              {faculty.name}
            </button>
          </div>

          <SectionHeader
            title={department}
            subtitle={level === 'All Levels' ? 'Pick a level to see courses' : `${level} courses`}
          />

          {/* Level pills */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {['All Levels', ...levelsForFaculty(faculty)].map((l) => (
              <Chip key={l} active={level === l} onClick={() => selectLevel(l)}>
                {l}
              </Chip>
            ))}
          </div>

          {departmentCourses.length === 0 ? (
            <EmptyState
              emoji="📚"
              title="No courses here yet"
              hint="Be the first to add a course and its materials."
              action={{ label: 'Add a course & material', onClick: () => setUploadOpen(true) }}
            />
          ) : (
            <div className="space-y-2">
              {departmentCourses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  count={materialCount(course)}
                  onOpen={() => {
                    setCourseId(course.id)
                    setTypeFilter('All')
                  }}
                  onEdit={() => setEditCourse(course)}
                />
              ))}
            </div>
          )}

          <button
            onClick={() => setUploadOpen(true)}
            className="btn-ghost w-full justify-center py-2.5 text-xs"
          >
            <Plus size={14} /> Add a course & material
          </button>
        </section>
      ) : (
        // --- Step 4: view materials inside a course ---
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button onClick={backToFaculties} className="font-bold text-coral">
              All Faculties
            </button>
            <ChevronRight size={12} className="text-taupe" />
            <button onClick={backToDepartments} className="font-bold text-coral">
              {faculty.name}
            </button>
            <ChevronRight size={12} className="text-taupe" />
            <button onClick={backToCourses} className="font-bold text-coral">
              {department}
            </button>
          </div>

          <SectionHeader
            title={`${selectedCourse.code} — ${selectedCourse.title}`}
            subtitle={`${courseMaterials.length} material${
              courseMaterials.length === 1 ? '' : 's'
            } · ${selectedCourse.level}`}
          />
          <div className="-mt-1">
            <VerificationBadge verified={selectedCourse.verified} />
          </div>

          {/* Resource type chips */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {TYPE_FILTERS.map((f) => (
              <Chip key={f} active={typeFilter === f} onClick={() => setTypeFilter(f)}>
                {f}
              </Chip>
            ))}
          </div>

          {courseMaterials.length === 0 ? (
            <EmptyState
              emoji="📂"
              title="No materials for this course yet"
              hint="Upload the first PDF, slide deck, past question or note."
              action={{ label: 'Upload the first material', onClick: () => setUploadOpen(true) }}
            />
          ) : (
            <div className="space-y-3">
              {courseMaterials.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} onEdit={setEditResource} />
              ))}
            </div>
          )}
        </section>
      )}

      <UploadResourceModal open={uploadOpen} onClose={() => setUploadOpen(false)} />

      {editCourse && (
        <CourseAdminModal
          key={editCourse.id}
          course={editCourse}
          onClose={() => setEditCourse(null)}
        />
      )}
      {editResource && (
        <ResourceAdminModal
          key={editResource.id}
          resource={editResource}
          onClose={() => setEditResource(null)}
        />
      )}
    </div>
  )
}
