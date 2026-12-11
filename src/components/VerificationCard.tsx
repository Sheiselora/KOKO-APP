// ---------------------------------------------------------------------------
// KOKO — "Get Verified / Upgrade Badge" card
// ---------------------------------------------------------------------------
// Rendered inside Profile and Settings & Privacy. Shows all ten stages
// (1–5 Blue Tier, 6–10 Black Tier) with their milestones and pricing, and lets
// an eligible student queue a badge-upgrade request for Admin review. Strict
// rules apply: 0 guideline strikes, a complete profile, and either a paid
// monetization receipt or the earned consistency/influencer milestones.
// Submitting never grants the badge — it only enters the Admin Verification
// Queue (status = pending). All writes are RLS-protected.
// ---------------------------------------------------------------------------
import {
  BadgeCheck,
  Check,
  Crown,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { stageConfig, tierPrice, type VerificationStageConfig } from '../lib/appConfig'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { relativeTime } from '../lib/time'
import { cx, formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { VerificationMetrics, VerificationPath } from '../types'
import { Modal } from './ui'
import { VerifiedBadge } from './VerifiedBadge'

const ZERO_METRICS: VerificationMetrics = {
  posts: 0,
  comments: 0,
  likes: 0,
  friends: 0,
  strikes: 0,
  accountDays: 0,
}

/** One milestone row for the earned-consistency path. */
interface Milestone {
  label: string
  need: number
  have: number
  suffix?: string
}

function milestonesFor(cfg: VerificationStageConfig, metrics: VerificationMetrics): Milestone[] {
  return [
    { label: 'Account age', need: cfg.requirements.accountDays, have: metrics.accountDays, suffix: 'days' },
    { label: 'Posts', need: cfg.requirements.posts, have: metrics.posts },
    { label: 'Comments', need: cfg.requirements.comments, have: metrics.comments },
    { label: 'Likes received', need: cfg.requirements.likes, have: metrics.likes },
    { label: 'Friends', need: cfg.requirements.friends, have: metrics.friends },
  ]
}

export function VerificationCard({ className }: { className?: string }) {
  const {
    user,
    verificationConfig,
    myVerificationMetrics,
    myVerificationRequests,
    submitVerification,
  } = useApp()

  const metrics = myVerificationMetrics ?? ZERO_METRICS
  const [open, setOpen] = useState(false)
  const [selectedStage, setSelectedStage] = useState<number | null>(null)
  const [path, setPath] = useState<VerificationPath>('earned_consistency')
  const [paymentRef, setPaymentRef] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  // --- Strict eligibility gates (shared by every stage upgrade) ------------
  const profileComplete = !!(
    user &&
    user.avatarUrl &&
    user.university?.trim() &&
    user.department?.trim() &&
    user.bio?.trim()
  )
  const strikesOk = metrics.strikes === 0
  const eligible = profileComplete && strikesOk

  const selectedCfg = useMemo(
    () => (selectedStage ? stageConfig(verificationConfig, selectedStage) : undefined),
    [verificationConfig, selectedStage],
  )

  const milestones = useMemo(
    () => (selectedCfg ? milestonesFor(selectedCfg, metrics) : []),
    [selectedCfg, metrics],
  )
  const earnedSatisfied = milestones.every((m) => m.have >= m.need)

  const paidPrice = selectedCfg ? tierPrice(verificationConfig, selectedCfg.tier) : 0
  const paidReady = paymentRef.trim().length >= 4

  const pendingRequest = useMemo(
    () => myVerificationRequests.find((r) => r.status === 'pending'),
    [myVerificationRequests],
  )

  if (!user || user.role === 'admin') return null

  const openStage = (stage: number) => {
    setSelectedStage(stage)
    setPath(eligible ? 'earned_consistency' : 'paid')
    setPaymentRef('')
    setProofUrl('')
    setError(null)
    setDone(false)
    setOpen(true)
  }

  const onPickProof = async (file: File | null) => {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const url = await uploadToBucket(BUCKETS.verificationProofs, user.id, 'proof', file)
      setProofUrl(url)
    } catch {
      setError('Could not upload that receipt — try a smaller image or PDF.')
    } finally {
      setUploading(false)
    }
  }

  const canSubmit =
    !!selectedCfg &&
    eligible &&
    (path === 'paid' ? paidReady : earnedSatisfied) &&
    !submitting

  const submit = async () => {
    if (!selectedCfg || !canSubmit) return
    setSubmitting(true)
    setError(null)
    try {
      await submitVerification({
        userId: user.id,
        requestedStage: selectedCfg.stage,
        tierType: selectedCfg.tier,
        qualificationPath: path,
        paymentReference: path === 'paid' ? paymentRef.trim() : '',
        paymentAmount: path === 'paid' ? paidPrice : null,
        paymentProofUrl: path === 'paid' ? proofUrl : '',
        metricsSnapshot: metrics,
      })
      setDone(true)
    } catch {
      setError('Could not submit your request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className={cx('card p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-coral/10 text-coral">
            <BadgeCheck size={18} />
          </span>
          <div>
            <h2 className="font-display text-base font-extrabold text-cocoa">Get Verified</h2>
            <p className="text-xs text-taupe">Upgrade to a Blue or Black KOKO badge</p>
          </div>
        </div>
        <span className="flex items-center gap-1">
          <VerifiedBadge stage={user.verificationStage} size="md" />
        </span>
      </div>

      {/* Current stage */}
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-cream px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wide text-taupe">Your badge</p>
          <p className="truncate text-sm font-bold text-cocoa">
            {user.verificationStage > 0
              ? stageConfig(verificationConfig, user.verificationStage)?.label ??
                `Stage ${user.verificationStage}`
              : 'Not verified yet'}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-cocoa/80 shadow-sm">
          Boost ×{user.boostMultiplier.toFixed(1)}
        </span>
      </div>

      {pendingRequest && (
        <p className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700">
          <Sparkles size={12} /> Request for Stage {pendingRequest.requestedStage} is in the Admin queue.
        </p>
      )}

      {/* Eligibility warnings */}
      {!strikesOk && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-coral/30 bg-coral/5 px-3 py-2 text-[11px] font-semibold text-coral">
          <ShieldAlert size={13} className="mt-0.5 shrink-0" />
          You have {metrics.strikes} active community guideline strike
          {metrics.strikes === 1 ? '' : 's'}. Clear them before requesting a badge.
        </p>
      )}
      {!profileComplete && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-coral/30 bg-coral/5 px-3 py-2 text-[11px] font-semibold text-coral">
          <Lock size={13} className="mt-0.5 shrink-0" />
          Complete your profile first — you need a photo, university, department and bio.
        </p>
      )}

      {/* The ten stages */}
      <div className="mt-3 space-y-2">
        {verificationConfig.stages.map((s) => {
          const black = s.tier === 'black'
          const price = tierPrice(verificationConfig, s.tier)
          const isCurrent = user.verificationStage === s.stage
          return (
            <button
              key={s.stage}
              onClick={() => openStage(s.stage)}
              disabled={!eligible || !strikesOk}
              className={cx(
                'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors',
                isCurrent ? 'border-coral/40 bg-coral/5' : 'border-line bg-white hover:bg-cream',
                (!eligible || !strikesOk) && 'cursor-not-allowed opacity-60',
              )}
            >
              <span className="flex shrink-0 items-center gap-1">
                <VerifiedBadge stage={s.stage} size="md" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-cocoa">
                  Stage {s.stage} · {s.label}
                </p>
                <p className="truncate text-[11px] text-taupe">
                  {black ? 'Black Tier' : 'Blue Tier'} · Boost ×{s.boost.toFixed(1)} ·{' '}
                  {formatNumber(s.requirements.posts)} posts, {formatNumber(s.requirements.likes)} likes
                </p>
              </div>
              <span
                className={cx(
                  'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold',
                  black ? 'bg-[#111111] text-[#F2C14E]' : 'bg-[#1D9BF0]/10 text-[#1281C4]',
                )}
              >
                {verificationConfig.currency} {formatNumber(price)}
              </span>
            </button>
          )
        })}
      </div>

      {myVerificationRequests.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">Recent requests</p>
          <ul className="space-y-1">
            {myVerificationRequests.slice(0, 3).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-cocoa/80">
                  Stage {r.requestedStage} · {r.tierType === 'black' ? 'Black' : 'Blue'} Tier
                  <span className="ml-1.5 text-taupe">· {relativeTime(r.createdAt)}</span>
                </span>
                <span
                  className={cx(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize',
                    r.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-600'
                      : r.status === 'rejected'
                        ? 'bg-coral/10 text-coral'
                        : 'bg-amber-50 text-amber-700',
                  )}
                >
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Request modal */}
      {selectedCfg && (
        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title={`Upgrade to Stage ${selectedCfg.stage}`}
        >
          {done ? (
            <div className="space-y-3 py-4 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <Check size={22} />
              </span>
              <p className="font-display text-lg font-extrabold text-cocoa">Request submitted</p>
              <p className="text-sm text-taupe">
                Your Stage {selectedCfg.stage} request is now pending review. KOKO Admin will approve,
                adjust or decline it — you'll get a notification.
              </p>
              <button onClick={() => setOpen(false)} className="btn-primary w-full justify-center">
                Done
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-2.5">
                <VerifiedBadge stage={selectedCfg.stage} size="lg" />
                <div>
                  <p className="text-sm font-bold text-cocoa">{selectedCfg.label}</p>
                  <p className="text-[11px] text-taupe">
                    {selectedCfg.tier === 'black' ? 'Black Tier' : 'Blue Tier'} · Boost ×
                    {selectedCfg.boost.toFixed(1)}
                  </p>
                </div>
              </div>

              {/* Qualification path */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setPath('earned_consistency')}
                  className={cx(
                    'rounded-2xl border px-3 py-2 text-xs font-bold',
                    path === 'earned_consistency'
                      ? 'border-coral bg-coral/5 text-coral'
                      : 'border-line bg-white text-cocoa',
                  )}
                >
                  Earned milestones
                </button>
                <button
                  onClick={() => setPath('paid')}
                  className={cx(
                    'rounded-2xl border px-3 py-2 text-xs font-bold',
                    path === 'paid' ? 'border-coral bg-coral/5 text-coral' : 'border-line bg-white text-cocoa',
                  )}
                >
                  Paid badge
                </button>
              </div>

              {path === 'earned_consistency' ? (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">
                    Consistency &amp; influencer milestones
                  </p>
                  <ul className="space-y-1.5">
                    {milestones.map((m) => {
                      const met = m.have >= m.need
                      return (
                        <li key={m.label} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-cocoa/80">
                            <span
                              className={cx(
                                'flex h-4 w-4 items-center justify-center rounded-full text-white',
                                met ? 'bg-emerald-500' : 'bg-taupe/40',
                              )}
                            >
                              {met && <Check size={10} />}
                            </span>
                            {m.label}
                          </span>
                          <span className={cx('font-bold', met ? 'text-emerald-600' : 'text-taupe')}>
                            {formatNumber(m.have)}
                            {m.suffix ? ` ${m.suffix}` : ''} / {formatNumber(m.need)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                  {!earnedSatisfied && (
                    <p className="mt-2 text-[11px] font-semibold text-coral">
                      Keep growing — you haven't met every milestone for this stage yet.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="rounded-xl bg-cream px-3 py-2 text-[11px] text-cocoa/80">
                    {verificationConfig.paymentNote}
                  </p>
                  <p className="text-sm font-bold text-coral">
                    {verificationConfig.currency} {formatNumber(paidPrice)} · {selectedCfg.tier === 'black' ? 'Black' : 'Blue'} Tier
                  </p>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
                      Payment / transfer reference
                    </label>
                    <input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="e.g. KOKO-48213"
                      className="w-full rounded-2xl border border-line bg-white px-3 py-2.5 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
                      Receipt
                    </label>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => void onPickProof(e.target.files?.[0] ?? null)}
                    />
                    <button
                      onClick={() => fileInput.current?.click()}
                      disabled={uploading}
                      className="btn-ghost w-full justify-center py-2.5 text-xs disabled:opacity-60"
                    >
                      {uploading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      {proofUrl ? 'Receipt attached — replace' : 'Attach payment receipt'}
                    </button>
                  </div>
                </div>
              )}

              {!eligible && (
                <p className="flex items-start gap-1.5 rounded-xl border border-coral/30 bg-coral/5 px-3 py-2 text-[11px] font-semibold text-coral">
                  <ShieldAlert size={13} className="mt-0.5 shrink-0" />
                  Resolve your strikes and complete your profile before submitting.
                </p>
              )}

              {error && <p className="text-[11px] font-semibold text-coral">{error}</p>}

              <div className="rounded-xl bg-cream px-3 py-2 text-[11px] text-taupe">
                <Crown size={12} className="-mt-0.5 mr-1 inline text-coral" />
                Badges are never granted automatically — KOKO Admin reviews every request.
              </div>

              <button
                onClick={() => void submit()}
                disabled={!canSubmit}
                className="btn-primary w-full justify-center py-2.5 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                Submit for Admin review
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  )
}
