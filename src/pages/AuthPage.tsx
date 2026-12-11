// ---------------------------------------------------------------------------
// KOKO — auth-first entry screen (Sign In / Create Account)
// ---------------------------------------------------------------------------
// Unauthenticated visitors land here before the app shell. It mirrors the
// clarity of a Facebook-style entry — a brand/value panel beside a single auth
// card — while keeping KOKO's warm cream, cocoa and coral identity.
//
// Create Account is a two-step flow: Step 1 collects the account basics
// (name / email / password) and Step 2 the nationwide identity (nationality
// with a live flag preview, university, department and multi-select skills).
// Both flows use live Supabase Auth; new accounts are always students
// (`profiles.role = 'student'`, enforced server-side by the new-user trigger).
// ---------------------------------------------------------------------------

import { ArrowLeft, Loader2, LogIn, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { ComboSelect, CountryPicker, SkillPicker, UniversityPicker } from '../components/identity'
import { BrandLogo } from '../components/ui'
import { DEFAULT_NATIONALITY, DEPARTMENTS, type Country } from '../data/nigeria'
import { useApp } from '../store/AppContext'

type Mode = 'signin' | 'signup'

const inputCls =
  'w-full rounded-2xl border border-line bg-white p-3 text-sm text-cocoa placeholder:text-taupe/70 focus:border-coral focus:outline-none'

const labelCls = 'mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe'

export function AuthPage() {
  const { supabase, signIn, signUp, branding } = useApp()
  const [mode, setMode] = useState<Mode>('signin')
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Step 2 — nationwide identity
  const [country, setCountry] = useState<Country>(DEFAULT_NATIONALITY)
  const [university, setUniversity] = useState('')
  const [department, setDepartment] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const switchMode = (next: Mode) => {
    setMode(next)
    setStep(1)
    setError(null)
    setNotice(null)
  }

  /** Validate Step 1 and advance to the campus & identity step. */
  const toStep2 = () => {
    setError(null)
    if (!name.trim()) {
      setError('Enter your full name.')
      return
    }
    if (!email.trim()) {
      setError('Enter your email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setStep(2)
  }

  const submit = async () => {
    setNotice(null)
    if (mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Enter your email and password.')
        return
      }
      setBusy(true)
      setError(null)
      try {
        await signIn(email.trim(), password)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      } finally {
        setBusy(false)
      }
      return
    }

    // Sign-up — both steps must be valid before we hit Supabase.
    if (!name.trim() || !email.trim() || password.length < 6) {
      setStep(1)
      setError('Your account details are incomplete.')
      return
    }
    if (!university.trim()) {
      setError('Pick your university (or add it with "Other / Add University").')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { needsEmailConfirmation } = await signUp({
        email: email.trim(),
        password,
        name: name.trim(),
        nationality: country.name,
        nationalityCode: country.code,
        university: university.trim(),
        department: department.trim(),
        skills,
      })
      if (needsEmailConfirmation) {
        setMode('signin')
        setStep(1)
        setPassword('')
        setNotice(
          `Almost there — we sent a confirmation link to ${email.trim()}. Confirm it, then sign in.`,
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-cream px-5 py-12 text-cocoa">
      <div className="flex w-full max-w-5xl flex-col items-center justify-center gap-10 lg:flex-row lg:items-center lg:gap-20">
        {/* Brand + value panel */}
        <section className="w-full max-w-md text-center lg:text-left">
          <div className="flex items-center justify-center gap-2 lg:justify-start">
            <BrandLogo size={40} className="rounded-2xl" />
            <span className="font-display text-5xl font-extrabold tracking-tight text-cocoa">
              {branding.appName}
            </span>
          </div>
          <h1 className="mt-5 text-xl font-bold text-cocoa lg:text-2xl">{branding.tagline}</h1>
          <p className="mt-2 text-sm text-taupe">
            One account for every African university — connect with students across the continent.
          </p>
        </section>

        {/* Auth card */}
        <section className="card w-full max-w-md p-5 shadow-soft sm:p-6">
          {!supabase.configured ? (
            <div className="space-y-3 py-4 text-center">
              <p className="font-display text-lg font-bold text-cocoa">Supabase isn’t connected yet</p>
              <p className="text-xs leading-relaxed text-taupe">
                Add your <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono">.env</code>, run <code>supabase/schema.sql</code>, then
                restart the dev server to enable sign-in.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mode switch */}
              <div className="flex rounded-full border border-line bg-cream p-1">
                {(
                  [
                    { key: 'signin', label: 'Sign In', icon: LogIn },
                    { key: 'signup', label: 'Create Account', icon: UserPlus },
                  ] as { key: Mode; label: string; icon: typeof LogIn }[]
                ).map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => switchMode(item.key)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition-colors ${
                        mode === item.key ? 'bg-coral text-white shadow-soft' : 'text-taupe'
                      }`}
                    >
                      <Icon size={14} /> {item.label}
                    </button>
                  )
                })}
              </div>

              {/* Step progress (sign-up only) */}
              {mode === 'signup' && (
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-taupe">
                    {step === 1 ? 'Step 1 of 2 · Account basics' : 'Step 2 of 2 · Campus & identity'}
                  </span>
                  <span className="flex flex-1 gap-1">
                    <span className="h-1 flex-1 rounded-full bg-coral" />
                    <span
                      className={`h-1 flex-1 rounded-full ${step === 2 ? 'bg-coral' : 'bg-line'}`}
                    />
                  </span>
                </div>
              )}

              {mode === 'signin' && (
                <>
                  <div>
                    <label className={labelCls} htmlFor="auth-email">
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="auth-password">
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && submit()}
                      placeholder="At least 6 characters"
                      autoComplete="current-password"
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {mode === 'signup' && step === 1 && (
                <>
                  <div>
                    <label className={labelCls} htmlFor="auth-name">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Amina Bello"
                      autoComplete="name"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="signup-email">
                      Email
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="signup-password">
                      Password
                    </label>
                    <input
                      id="signup-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && toStep2()}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {mode === 'signup' && step === 2 && (
                <>
                  <div>
                    <label className={labelCls}>Nationality</label>
                    <CountryPicker
                      value={country}
                      onChange={(next) => {
                        setCountry(next)
                        setUniversity('')
                      }}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>University</label>
                    <UniversityPicker country={country} value={university} onChange={setUniversity} />
                  </div>
                  <div>
                    <label className={labelCls}>Department</label>
                    <ComboSelect
                      value={department}
                      onChange={setDepartment}
                      options={DEPARTMENTS}
                      placeholder="Search departments…"
                      customLabel="Add department"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Skills</label>
                    <SkillPicker value={skills} onChange={setSkills} />
                  </div>
                </>
              )}

              {error && (
                <p className="rounded-xl bg-coral/10 px-3 py-2 text-xs font-semibold text-coral">
                  {error}
                </p>
              )}
              {notice && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  {notice}
                </p>
              )}

              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy}
                  className="btn-primary w-full disabled:opacity-60"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
                  {busy ? 'Please wait…' : 'Sign In'}
                </button>
              )}

              {mode === 'signup' && step === 1 && (
                <button type="button" onClick={toStep2} className="btn-primary w-full">
                  Continue <UserPlus size={16} />
                </button>
              )}

              {mode === 'signup' && step === 2 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1)
                      setError(null)
                    }}
                    className="btn-ghost shrink-0"
                  >
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button
                    type="button"
                    onClick={submit}
                    disabled={busy}
                    className="btn-primary flex-1 disabled:opacity-60"
                  >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                    {busy ? 'Creating…' : 'Create Account'}
                  </button>
                </div>
              )}

              <p className="text-center text-xs text-taupe">
                {mode === 'signin' ? (
                  <>
                    New to KOKO?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-bold text-coral"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-bold text-coral"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
