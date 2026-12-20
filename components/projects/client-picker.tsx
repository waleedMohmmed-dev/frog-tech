'use client'

import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Check, Loader2, Plus, Search, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useClients, revalidateAll } from '@/hooks/use-data'
import { createClient } from '@/lib/repo'
import { cn } from '@/lib/utils'
import type { Client } from '@/lib/types'

export interface ClientSelection {
  clientId?: string
  clientName?: string
}

interface ClientPickerProps {
  value: ClientSelection
  onChange: (selection: ClientSelection) => void
}

export function ClientPicker({ value, onChange }: ClientPickerProps) {
  const { data: clients } = useClients()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [savingNew, setSavingNew] = useState(false)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const selectedClient = clients?.find((c) => c.id === value.clientId)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = clients ?? []
    if (!q) return list.slice(0, 8)
    return list
      .filter((c) =>
        [c.name, c.companyName, c.email, c.phone].some((f) =>
          (f ?? '').toLowerCase().includes(q),
        ),
      )
      .slice(0, 8)
  }, [clients, query])

  function selectClient(c: Client) {
    onChange({ clientId: c.id, clientName: c.name })
    setQuery('')
    setOpen(false)
  }

  function clearSelection() {
    onChange({})
    setQuery('')
  }

  function handleQueryChange(v: string) {
    setQuery(v)
    setOpen(true)
    // Typed text is kept as a manual clientName until a real client is picked.
    onChange({ clientId: undefined, clientName: v.trim() || undefined })
  }

  async function handleCreateClient() {
    if (!newName.trim() || savingNew) return
    setSavingNew(true)
    try {
      const c = await createClient({ name: newName.trim() })
      await revalidateAll()
      onChange({ clientId: c.id, clientName: c.name })
      setNewName('')
      setCreating(false)
      setQuery('')
      setOpen(false)
      toast.success('تمت إضافة العميل وربطه بالمشروع')
    } catch (err) {
      toast.error('فشل إضافة العميل', {
        description: err instanceof Error ? err.message : undefined,
      })
    } finally {
      setSavingNew(false)
    }
  }

  // Selected state
  if (selectedClient || (value.clientId && !clients)) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Check className="size-4 text-primary" />
          {selectedClient?.name ?? value.clientName ?? 'عميل محدد'}
        </span>
        <button
          type="button"
          onClick={clearSelection}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="إلغاء اختيار العميل"
        >
          <X className="size-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setOpen(false), 150)
          }}
          placeholder="ابحث عن عميل أو اكتب اسماً يدوياً…"
          className="ps-9"
        />
      </div>

      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
          {matches.length === 0 && !query.trim() && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              لا يوجد عملاء بعد — أضف عميلاً جديداً أو اكتب اسماً يدوياً.
            </p>
          )}
          {matches.map((c) => (
            <button
              key={c.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectClient(c)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-surface"
            >
              <span className="min-w-0">
                <span className="block truncate font-bold text-foreground">{c.name}</span>
                {(c.companyName || c.email) && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {c.companyName ?? c.email}
                  </span>
                )}
              </span>
              <Check className={cn('size-4 shrink-0 text-primary', value.clientId === c.id ? 'opacity-100' : 'opacity-0')} />
            </button>
          ))}
          <div className="border-t border-border p-2">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setCreating((v) => !v)
                setNewName(query.trim())
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-bold text-primary hover:bg-primary/10"
            >
              <UserPlus className="size-4" />
              إضافة عميل جديد
            </button>
            {creating && (
              <div className="mt-2 flex gap-2" onMouseDown={(e) => e.stopPropagation()}>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="اسم العميل *"
                  className="h-9 text-sm"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleCreateClient())}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateClient}
                  disabled={!newName.trim() || savingNew}
                >
                  {savingNew ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  حفظ
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual name indicator */}
      {!selectedClient && value.clientName && !open && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          سيُحفظ «{value.clientName}» كاسم عميل بدون ربط بسجل —{' '}
          <button
            type="button"
            className="font-bold text-primary hover:underline"
            onClick={() => setOpen(true)}
          >
            اختر عميلاً موجوداً
          </button>
        </p>
      )}
    </div>
  )
}
