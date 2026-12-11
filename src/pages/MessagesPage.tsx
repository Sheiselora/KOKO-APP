// ---------------------------------------------------------------------------
// KOKO — Messages tab
// Conversation list + 1:1 chat. Students can only open a thread with an
// accepted friend (or the official KOKO Admin account); admins can reach any
// student directly. Includes an up-to-30s voice note recorder (audio uploaded
// to the `voice-notes` Storage bucket, rendered as an audio pill in the chat).
// All reads/writes are protected by RLS in Supabase.
// ---------------------------------------------------------------------------
import { ArrowLeft, Loader2, Mic, Send, ShieldCheck, Square, Store, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Avatar, EmptyState, OfficialAdminBadge, SectionHeader } from '../components/ui'
import { VerifiedBadge } from '../components/VerifiedBadge'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { relativeTime } from '../lib/time'
import { useApp } from '../store/AppContext'
import type { Author } from '../types'

/** Voice notes are stored in the message body behind this sentinel prefix. */
const VOICE_PREFIX = 'KOKO_VOICE::'
const VOICE_LIMIT_SECONDS = 30
const isVoiceBody = (body: string) => body.startsWith(VOICE_PREFIX)
const voiceBodyUrl = (body: string) => body.slice(VOICE_PREFIX.length)
/** Short label shown in the conversation list for a voice note. */
const previewText = (body: string) => (isVoiceBody(body) ? '🎤 Voice note' : body)

export function MessagesPage() {
  const {
    user,
    isAdmin,
    conversations,
    messages,
    activeConversationId,
    openConversation,
    closeConversation,
    sendMessage,
    requireAuth,
    friends,
    adminAccount,
    dmContext,
    branding,
  } = useApp()

  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // --- Voice note recorder (up to 30s) --------------------------------------
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null)
  const [voicePreview, setVoicePreview] = useState<string | null>(null)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const tickRef = useRef<number | null>(null)
  const limitRef = useRef<number | null>(null)

  const clearVoiceTimers = () => {
    if (tickRef.current !== null) window.clearInterval(tickRef.current)
    if (limitRef.current !== null) window.clearTimeout(limitRef.current)
    tickRef.current = null
    limitRef.current = null
  }

  const startRecording = async () => {
    setVoiceError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Voice notes are not supported on this device.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
        if (blob.size > 0) {
          setVoiceBlob(blob)
          setVoicePreview(URL.createObjectURL(blob))
        }
        stream.getTracks().forEach((t) => t.stop())
      }
      recorderRef.current = rec
      rec.start()
      setRecording(true)
      setSeconds(0)
      tickRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000)
      limitRef.current = window.setTimeout(() => stopRecording(), VOICE_LIMIT_SECONDS * 1000)
    } catch {
      setVoiceError('Microphone access was blocked.')
    }
  }

  const stopRecording = () => {
    clearVoiceTimers()
    setRecording(false)
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
  }

  const clearVoice = () => {
    clearVoiceTimers()
    setRecording(false)
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null
      rec.stop()
    }
    rec?.stream.getTracks().forEach((t) => t.stop())
    if (voicePreview) URL.revokeObjectURL(voicePreview)
    setVoiceBlob(null)
    setVoicePreview(null)
    setVoiceError(null)
    setSeconds(0)
  }

  const sendVoice = async () => {
    if (!voiceBlob || busy) return
    if (!requireAuth() || !user) return
    setBusy(true)
    try {
      const file = new File([voiceBlob], `voice-${Date.now()}.webm`, {
        type: voiceBlob.type || 'audio/webm',
      })
      const url = await uploadToBucket(BUCKETS.voiceNotes, user.id, 'dm', file)
      await sendMessage(`${VOICE_PREFIX}${url}`)
      if (voicePreview) URL.revokeObjectURL(voicePreview)
      setVoiceBlob(null)
      setVoicePreview(null)
      setSeconds(0)
    } catch {
      setVoiceError('Could not send that voice note. Try again.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(
    () => () => {
      if (tickRef.current !== null) window.clearInterval(tickRef.current)
      if (limitRef.current !== null) window.clearTimeout(limitRef.current)
      const rec = recorderRef.current
      if (rec && rec.state !== 'inactive') rec.stop()
      rec?.stream.getTracks().forEach((t) => t.stop())
    },
    [],
  )

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, activeConversationId])

  // When a chat is opened from a Marketplace listing, offer a ready-to-send
  // opener that references the listing.
  useEffect(() => {
    if (dmContext) setDraft(`Hi! I'm interested in “${dmContext}” on the KOKO Marketplace.`)
  }, [dmContext])

  const active = conversations.find((c) => c.id === activeConversationId) ?? null
  const other = active?.other ?? null

  const send = async () => {
    const body = draft.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      await sendMessage(body)
      setDraft('')
    } finally {
      setBusy(false)
    }
  }

  // --- Active thread --------------------------------------------------------
  if (activeConversationId) {
    return (
      <div className="flex min-h-[75vh] flex-col">
        <div className="card sticky top-[68px] z-10 flex items-center gap-3 p-3">
          <button
            onClick={closeConversation}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-cream text-taupe hover:text-cocoa"
            aria-label="Back to messages"
          >
            <ArrowLeft size={18} />
          </button>
          {other && <Avatar author={other} size={38} />}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-bold text-cocoa">{other?.name ?? 'Conversation'}</p>
              {other?.isAdmin && <OfficialAdminBadge label="Admin" />}
              {other && !other.isAdmin && (
                <VerifiedBadge stage={other.verificationStage} size="sm" showStage={false} />
              )}
            </div>
            {other?.isAdmin ? (
              <p className="truncate text-xs text-taupe">{branding.adminBio || 'Official KOKO support'}</p>
            ) : (
              <p className="truncate text-xs text-taupe">{other?.handle ?? 'Direct message'}</p>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-2 py-4">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-taupe">Say hi 👋 — start the conversation.</p>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === user?.id
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine ? 'bg-coral text-white' : 'border border-line bg-white text-cocoa'
                    }`}
                  >
                    {isVoiceBody(m.body) ? (
                      <div className="flex items-center gap-2">
                        <Mic size={15} className={mine ? 'text-white' : 'text-coral'} />
                        <audio
                          src={voiceBodyUrl(m.body)}
                          controls
                          preload="metadata"
                          className="h-9 max-w-[220px]"
                        />
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    )}
                    <p className={`mt-0.5 text-[10px] ${mine ? 'text-white/70' : 'text-taupe/80'}`}>
                      {relativeTime(m.createdAt)}
                    </p>
                  </div>
                </div>
              )
            })
          )}
          <div ref={bottomRef} />
        </div>

        {dmContext && (
          <div className="mb-2 flex items-center gap-2 rounded-2xl border border-coral/30 bg-coral/5 px-3 py-2 text-xs font-semibold text-coral">
            <Store size={14} /> Messaging about “{dmContext}”
          </div>
        )}

        <div className="sticky bottom-20 z-10 lg:bottom-4">
          {/* Voice note panel — recording / preview / error */}
          {(recording || voiceBlob || voiceError) && (
            <div className="mb-2 flex items-center gap-2 rounded-2xl border border-line bg-cream/70 px-3 py-2 text-xs">
              {recording ? (
                <>
                  <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-coral" />
                  <span className="shrink-0 font-semibold text-cocoa">
                    Recording… {Math.min(seconds, VOICE_LIMIT_SECONDS)}s / {VOICE_LIMIT_SECONDS}s
                  </span>
                  <span className="no-scrollbar ml-1 flex h-4 flex-1 items-end gap-0.5 overflow-hidden" aria-hidden>
                    {Array.from({ length: 14 }).map((_, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-coral/50"
                        style={{ height: `${7 + ((i * 7 + seconds * 5) % 13)}px` }}
                      />
                    ))}
                  </span>
                  <button
                    onClick={stopRecording}
                    className="btn-primary shrink-0 px-3 py-1 text-[11px]"
                    aria-label="Stop recording"
                  >
                    <Square size={12} /> Stop
                  </button>
                  <button onClick={clearVoice} className="shrink-0 text-taupe hover:text-coral" aria-label="Cancel recording">
                    <X size={15} />
                  </button>
                </>
              ) : voiceBlob ? (
                <>
                  <Mic size={15} className="shrink-0 text-coral" />
                  <audio src={voicePreview ?? undefined} controls className="h-8 max-w-[200px]" />
                  <button
                    onClick={sendVoice}
                    disabled={busy}
                    className="btn-primary ml-auto shrink-0 px-3 py-1 text-[11px] disabled:opacity-40"
                    aria-label="Send voice note"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Send
                  </button>
                  <button onClick={clearVoice} className="shrink-0 text-taupe hover:text-coral" aria-label="Discard voice note">
                    <Trash2 size={15} />
                  </button>
                </>
              ) : (
                <span className="font-semibold text-coral">{voiceError}</span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-3xl border border-line bg-white p-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              placeholder="Write a message…"
              className="w-full bg-transparent px-2 text-sm text-cocoa placeholder:text-taupe/70 focus:outline-none"
            />
            <button
              onClick={startRecording}
              disabled={busy || recording || !!voiceBlob}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-taupe transition-colors hover:bg-cream hover:text-coral disabled:opacity-40"
              aria-label="Record voice note"
              title="Record a voice note (up to 30s)"
            >
              <Mic size={16} />
            </button>
            <button onClick={send} disabled={!draft.trim() || busy} className="btn-primary shrink-0 p-2.5 disabled:opacity-40" aria-label="Send">
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- Conversation list ----------------------------------------------------
  const newChats: Author[] = [
    ...(adminAccount && adminAccount.id !== user?.id && !isAdmin ? [adminAccount] : []),
    ...friends.map((f) => f.other),
  ]

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Messages"
        subtitle={isAdmin ? 'Reach any student directly.' : 'Chat with your friends and KOKO Admin.'}
      />

      {/* Existing conversations */}
      <section className="card p-3">
        <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">Chats</p>
        {conversations.length === 0 ? (
          <EmptyState emoji="💬" title="No messages yet" hint="Start a chat with a friend below." />
        ) : (
          <ul className="space-y-1">
            {conversations.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => void openConversation(c.other.id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-cream"
                >
                  <Avatar author={c.other} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-cocoa">{c.other.name}</p>
                      {c.other.isAdmin && <OfficialAdminBadge label="Admin" />}
                      {!c.other.isAdmin && (
                        <VerifiedBadge stage={c.other.verificationStage} size="sm" showStage={false} />
                      )}
                    </div>
                    <p className="truncate text-xs text-taupe">
                      {c.lastBody ? previewText(c.lastBody) : 'No messages yet'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[10px] text-taupe">{relativeTime(c.lastMessageAt)}</span>
                    {c.unread > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-[10px] font-bold text-white">
                        {c.unread}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Start a new chat */}
      <section className="card p-3">
        <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">Start a new chat</p>
        {newChats.length === 0 ? (
          <p className="px-1 py-3 text-sm text-taupe">
            Add a friend first — students can only message accepted friends.
          </p>
        ) : (
          <ul className="space-y-1">
            {newChats.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => void openConversation(a.id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-cream"
                >
                  <span className="relative">
                    <Avatar author={a} size={40} />
                    {a.isAdmin && (
                      <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-coral text-white">
                        <ShieldCheck size={11} />
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-cocoa">{a.name}</p>
                      {a.isAdmin && <OfficialAdminBadge label="Admin" />}
                      {!a.isAdmin && (
                        <VerifiedBadge stage={a.verificationStage} size="sm" showStage={false} />
                      )}
                    </div>
                    {a.isAdmin ? null : <p className="truncate text-xs text-taupe">{a.handle}</p>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
