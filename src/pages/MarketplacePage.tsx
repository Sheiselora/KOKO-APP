// ---------------------------------------------------------------------------
// KOKO — Marketplace tab
// Campus food joints, photocopy shops and student vendors. Browse and filter
// listings, view clear prices, and "Message Vendor" to open a DM tagged with
// the listing. Vendors manage their own shop; KOKO admins can moderate any
// listing. All reads/writes are protected by RLS in Supabase.
// ---------------------------------------------------------------------------
import {
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import { type ChangeEvent, useMemo, useRef, useState } from 'react'
import { CampusLine, CampusScopeToggle } from '../components/identity'
import { EmptyState, Modal, SectionHeader } from '../components/ui'
import { VerifiedBadge } from '../components/VerifiedBadge'
import type { NavKey } from '../components/nav'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { fileToDataUrl } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { CampusScope, MarketplaceCategory, MarketplaceListing } from '../types'

const CATEGORIES: MarketplaceCategory[] = [
  'Food & Snacks',
  'Photocopy & Printing',
  'Books & Supplies',
  'Gadgets & Accessories',
  'Fashion & Beauty',
  'Services',
  'Lost & Found',
  'Hostel & Roommates',
]

const MAX_IMAGES = 3

interface ListingForm {
  shopName: string
  title: string
  category: MarketplaceCategory
  price: string
  priceNote: string
  description: string
  locationHint: string
}

const EMPTY_FORM: ListingForm = {
  shopName: '',
  title: '',
  category: 'Food & Snacks',
  price: '',
  priceNote: '',
  description: '',
  locationHint: '',
}

/** Format a numeric Naira price, e.g. 1500 -> "₦1,500". */
function formatPrice(price: number): string {
  return `₦${price.toLocaleString()}`
}

export function MarketplacePage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { user, isAdmin, listings, addListing, updateListing, setListingAvailability, deleteListing, openVendorChat } =
    useApp()

  const [scope, setScope] = useState<'browse' | 'mine'>('browse')
  const [campusScope, setCampusScope] = useState<CampusScope>('campus')
  const [category, setCategory] = useState<MarketplaceCategory | 'All'>('All')
  const [query, setQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<MarketplaceListing | null>(null)
  const [form, setForm] = useState<ListingForm>(EMPTY_FORM)
  const [existingImages, setExistingImages] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [saveBusy, setSaveBusy] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<MarketplaceListing | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return listings.filter((l) => {
      if (scope === 'mine') {
        if (l.sellerId !== user?.id) return false
      } else if (l.approvalStatus !== 'approved') {
        // The public Browse feed only shows admin-approved listings; a seller
        // finds their pending / rejected items in the "My shop" tab.
        return false
      }
      // "My University" / "My Country" narrow Browse to vendors from the
      // student's own campus or country; "All Africa" shows every approved shop.
      if (scope === 'browse' && campusScope === 'campus' && user?.university) {
        if (l.seller.university !== user.university) return false
      }
      if (scope === 'browse' && campusScope === 'country') {
        const mine = user?.nationalityCode || 'NG'
        if ((l.seller.nationalityCode ?? 'NG') !== mine) return false
      }
      if (category !== 'All' && l.category !== category) return false
      if (availableOnly && !l.isAvailable) return false
      if (q && !`${l.title} ${l.shopName} ${l.description}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [listings, scope, campusScope, category, availableOnly, query, user])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setExistingImages([])
    setNewFiles([])
    setPreviews([])
    setEditorOpen(true)
  }

  const openEdit = (listing: MarketplaceListing) => {
    setEditing(listing)
    setForm({
      shopName: listing.shopName,
      title: listing.title,
      category: listing.category,
      price: listing.price !== null ? String(listing.price) : '',
      priceNote: listing.priceNote,
      description: listing.description,
      locationHint: listing.locationHint,
    })
    setExistingImages(listing.images)
    setNewFiles([])
    setPreviews([])
    setEditorOpen(true)
  }

  const pickImages = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'))
    const room = MAX_IMAGES - existingImages.length - newFiles.length
    const accepted = picked.slice(0, Math.max(room, 0))
    if (accepted.length > 0) {
      setNewFiles((prev) => [...prev, ...accepted])
      const urls = await Promise.all(accepted.map((f) => fileToDataUrl(f)))
      setPreviews((prev) => [...prev, ...urls])
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const removeImageAt = (index: number) => {
    if (index < existingImages.length) {
      setExistingImages((prev) => prev.filter((_, i) => i !== index))
    } else {
      const localIndex = index - existingImages.length
      setNewFiles((prev) => prev.filter((_, i) => i !== localIndex))
      setPreviews((prev) => prev.filter((_, i) => i !== localIndex))
    }
  }

  const save = async () => {
    if (!form.title.trim() || saveBusy || !user) return
    setSaveBusy(true)
    try {
      const uploaded = await Promise.all(
        newFiles.map((f) => uploadToBucket(BUCKETS.marketplace, user.id, 'listings', f)),
      )
      const images = [...existingImages, ...uploaded]
      const price = form.price.trim() === '' ? null : Number(form.price)
      const payload = {
        shopName: form.shopName.trim(),
        title: form.title.trim(),
        category: form.category,
        price: price !== null && Number.isFinite(price) ? price : null,
        priceNote: form.priceNote.trim(),
        description: form.description.trim(),
        locationHint: form.locationHint.trim(),
        images,
      }
      if (editing) await updateListing(editing.id, payload)
      else await addListing(payload)
      setEditorOpen(false)
    } finally {
      setSaveBusy(false)
    }
  }

  const toggleAvailability = async (listing: MarketplaceListing) => {
    setBusyId(listing.id)
    try {
      await setListingAvailability(listing.id, !listing.isAvailable)
    } finally {
      setBusyId(null)
    }
  }

  const removeListing = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await deleteListing(deleteTarget.id)
    } finally {
      setBusyId(null)
      setDeleteTarget(null)
    }
  }

  const messageVendor = async (listing: MarketplaceListing) => {
    await openVendorChat(listing.sellerId, listing.title)
    onNavigate('messages')
  }

  const shownImages = [...existingImages, ...previews]

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Marketplace"
        subtitle="Food joints, photocopy shops and student vendors across campus."
        action={
          <button onClick={openCreate} className="btn-primary py-2 text-xs">
            <Plus size={14} /> Sell
          </button>
        }
      />

      {/* Search */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items, shops or services"
          className="w-full rounded-2xl border border-line bg-white py-3 pl-10 pr-4 text-sm focus:border-coral focus:outline-none"
        />
      </div>

      {/* Scope toggle */}
      <div className="flex rounded-full border border-line bg-white p-1">
        {(
          [
            { key: 'browse', label: 'Browse' },
            { key: 'mine', label: `My shop · ${listings.filter((l) => l.sellerId === user?.id).length}` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setScope(item.key)}
            className={`flex-1 rounded-full py-2 text-xs font-bold transition-colors ${
              scope === item.key ? 'bg-coral text-white' : 'text-taupe'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Category + availability filters */}
      <div className="space-y-2">
        {scope === 'browse' && <CampusScopeToggle value={campusScope} onChange={setCampusScope} />}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`chip whitespace-nowrap ${category === cat ? 'chip-active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>
        <button
          onClick={() => setAvailableOnly((v) => !v)}
          className={`chip ${availableOnly ? 'chip-active' : ''}`}
        >
          Available only
        </button>
      </div>

      {/* Listings */}
      {visible.length === 0 ? (
        <EmptyState
          emoji="🛍️"
          title={scope === 'mine' ? "You haven't listed anything yet" : 'No listings found'}
          hint={
            scope === 'mine'
              ? 'Tap Sell to showcase what you offer.'
              : 'Try another category or search term — or list your own items.'
          }
          action={{ label: 'Sell something', onClick: openCreate }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((l) => {
            const mine = l.sellerId === user?.id
            const canManage = mine || isAdmin
            return (
              <article key={l.id} className="card flex flex-col overflow-hidden">
                {l.images[0] ? (
                  <div className="relative">
                    <img src={l.images[0]} alt={l.title} className="h-40 w-full object-cover" />
                    {l.images.length > 1 && (
                      <span className="absolute right-2 top-2 rounded-full bg-cocoa/70 px-2 py-0.5 text-[10px] font-bold text-white">
                        +{l.images.length - 1}
                      </span>
                    )}
                    {!l.isAvailable && (
                      <span className="absolute left-2 top-2 rounded-full bg-cocoa/80 px-2 py-0.5 text-[10px] font-bold text-white">
                        Sold out
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-coral/20 via-cream to-amber-100">
                    <Store size={30} className="text-coral" />
                    {!l.isAvailable && (
                      <span className="absolute left-2 top-2 rounded-full bg-cocoa/80 px-2 py-0.5 text-[10px] font-bold text-white">
                        Sold out
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-1 flex-col p-3">
                  {mine && l.approvalStatus !== 'approved' && (
                    <span
                      className={`mb-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        l.approvalStatus === 'pending'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-coral/10 text-coral'
                      }`}
                    >
                      {l.approvalStatus === 'pending' ? <Clock size={10} /> : <X size={10} />}
                      {l.approvalStatus === 'pending' ? 'Pending Admin Approval' : 'Rejected by admin'}
                    </span>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 truncate font-bold text-cocoa">{l.title}</h3>
                    {canManage && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          onClick={() => openEdit(l)}
                          className="rounded-full p-1.5 text-taupe hover:bg-cream hover:text-coral"
                          aria-label="Edit listing"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(l)}
                          className="rounded-full p-1.5 text-taupe hover:bg-cream hover:text-coral"
                          aria-label="Delete listing"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-bold text-coral">
                    <Tag size={10} /> {l.category}
                  </span>

                  {l.shopName && (
                    <p className="mt-1.5 flex items-center gap-1 truncate text-xs font-semibold text-cocoa/80">
                      <span className="truncate">{l.shopName}</span>
                      <VerifiedBadge stage={l.seller.verificationStage} size="sm" showStage={false} />
                    </p>
                  )}
                  {(l.seller.university || l.seller.nationalityCode) && (
                    <CampusLine
                      nationality={l.seller.nationality}
                      nationalityCode={l.seller.nationalityCode}
                      university={l.seller.university}
                      className="mt-0.5"
                    />
                  )}

                  <p className="mt-1 text-sm font-bold text-coral">
                    {l.price !== null ? formatPrice(l.price) : l.priceNote || 'Price on request'}
                  </p>
                  {l.price !== null && l.priceNote && (
                    <p className="text-[11px] text-taupe">{l.priceNote}</p>
                  )}

                  {l.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-taupe">{l.description}</p>
                  )}
                  {mine && l.approvalStatus === 'rejected' && l.rejectionReason && (
                    <p className="mt-1 text-[11px] font-semibold text-coral">Reason: {l.rejectionReason}</p>
                  )}
                  {l.locationHint && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-taupe">
                      <MapPin size={11} /> {l.locationHint}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-2 pt-1">
                    {!mine ? (
                      <button
                        onClick={() => void messageVendor(l)}
                        className="btn-primary flex-1 justify-center py-2 text-xs"
                      >
                        <MessageCircle size={14} /> Message Vendor
                      </button>
                    ) : (
                      <button
                        onClick={() => void toggleAvailability(l)}
                        disabled={busyId === l.id}
                        className="btn-ghost flex-1 justify-center py-2 text-xs disabled:opacity-40"
                      >
                        {l.isAvailable ? 'Mark sold out' : 'Mark available'}
                      </button>
                    )}
                    {canManage && !mine && (
                      <button
                        onClick={() => void toggleAvailability(l)}
                        disabled={busyId === l.id}
                        className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                      >
                        {l.isAvailable ? 'Sold out' : 'Available'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Listing editor */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit listing' : 'New listing'}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setEditorOpen(false)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void save()}
              disabled={!form.title.trim() || saveBusy}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              {saveBusy ? 'Saving…' : editing ? 'Save changes' : 'Publish listing'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="rounded-xl bg-cream px-3 py-2 text-[11px] font-semibold text-taupe">
            New listings are reviewed by a KOKO admin before they appear in the public Marketplace.
          </p>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">Title</span>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Jollof rice plate"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Shop / vendor name
            </span>
            <input
              value={form.shopName}
              onChange={(e) => setForm((f) => ({ ...f, shopName: e.target.value }))}
              placeholder="e.g. Mama Ada Kitchen"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-taupe">Category</span>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  className={`chip whitespace-nowrap ${form.category === cat ? 'chip-active' : ''}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
                Price (₦)
              </span>
              <input
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                inputMode="numeric"
                placeholder="1500"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
                Price note
              </span>
              <input
                value={form.priceNote}
                onChange={(e) => setForm((f) => ({ ...f, priceNote: e.target.value }))}
                placeholder="₦50 per page"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Description
            </span>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="What are you selling? Add details students should know."
              className="w-full resize-none rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Location hint
            </span>
            <input
              value={form.locationHint}
              onChange={(e) => setForm((f) => ({ ...f, locationHint: e.target.value }))}
              placeholder="e.g. Mini Campus, opposite the gate"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Photos ({shownImages.length}/{MAX_IMAGES})
            </span>
            {shownImages.length > 0 && (
              <div className="mb-2 grid grid-cols-3 gap-2">
                {shownImages.map((src, i) => (
                  <div key={`${src}-${i}`} className="relative overflow-hidden rounded-xl border border-line">
                    <img src={src} alt="Listing" className="h-20 w-full object-cover" />
                    <button
                      onClick={() => removeImageAt(i)}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-cocoa/70 text-white"
                      aria-label="Remove photo"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {shownImages.length < MAX_IMAGES && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white py-5 text-xs font-semibold text-taupe hover:text-coral"
              >
                <ImagePlus size={16} /> Add photos
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={pickImages}
            />
          </div>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Remove listing"
        footer={
          <div className="flex gap-2">
            <button onClick={() => setDeleteTarget(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void removeListing()}
              disabled={busyId === deleteTarget?.id}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              <Loader2 size={15} className={busyId === deleteTarget?.id ? 'animate-spin' : 'hidden'} /> Remove
            </button>
          </div>
        }
      >
        <p className="text-sm text-taupe">
          Removing “{deleteTarget?.title}” takes it off the Marketplace for everyone. This can't be undone.
        </p>
      </Modal>
    </div>
  )
}
