// ---------------------------------------------------------------------------
// KOKO — admin editor for the single active Daily Challenge
// Creating/publishing is admin-only (enforced in the UI and by RLS).
// ---------------------------------------------------------------------------
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../store/AppContext'
import { Modal } from './ui'

const inputCls =
  'w-full rounded-2xl border border-line bg-white p-3 text-sm focus:border-coral focus:outline-none'

export function ChallengeEditorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { saveChallenge, challenge } = useApp()
  const [title, setTitle] = useState(challenge?.title ?? '')
  const [theme, setTheme] = useState(challenge?.theme ?? '')
  const [description, setDescription] = useState(challenge?.description ?? '')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!title.trim()) return
    setBusy(true)
    try {
      await saveChallenge({ title: title.trim(), theme: theme.trim(), description: description.trim() })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={challenge ? 'Update Daily Challenge' : 'Launch Daily Challenge'}
      footer={
        <button onClick={submit} disabled={!title.trim() || busy} className="btn-primary w-full disabled:opacity-40">
          <Sparkles size={16} /> {challenge ? 'Publish update' : 'Launch challenge'}
        </button>
      }
    >
      <div className="space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Challenge title" className={inputCls} />
        <input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Theme" className={inputCls} />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="What should students do? Keep it short and clear."
          className={`${inputCls} resize-none`}
        />
        <p className="text-[11px] text-taupe">
          Publishing retires the current challenge and makes this the live one until midnight.
        </p>
      </div>
    </Modal>
  )
}
