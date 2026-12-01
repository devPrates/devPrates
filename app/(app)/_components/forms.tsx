'use client'

// Peças de formulário da área restrita, usadas pelo financeiro e pelo
// portfólio. Nada aqui sabe de regra de negócio.
import { X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { cn } from '@/app/lib/utils'

// ---------- Estrutura ----------

export function Dialog({
  open,
  onClose,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Clique no fundo (fora da caixa) fecha.
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-0 text-zinc-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-[2px]',
        wide ? 'max-w-2xl' : 'max-w-lg',
      )}
    >
      {open && children}
    </dialog>
  )
}

export function FormHeader({
  title,
  description,
  docHref,
  onClose,
}: {
  title: string
  description: string
  docHref?: string
  onClose: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-5 py-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-0.5 text-[13px] text-zinc-500">
          {description}
          {docHref && (
            <>
              {' '}
              <a href={docHref} className="text-zinc-400 underline decoration-zinc-700 underline-offset-2 hover:text-zinc-200">
                Como funciona
              </a>
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

export function FormBody({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 px-5 py-5">{children}</div>
}

export function Label({ children, htmlFor, optional }: { children: ReactNode; htmlFor?: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="text-[13px] font-medium text-zinc-300">
      {children}
      {optional && <span className="ml-1 font-normal text-zinc-600">(opcional)</span>}
    </label>
  )
}

export function Row({ label, optional, htmlFor, hint, children }: {
  label: string
  optional?: boolean
  htmlFor?: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={htmlFor} optional={optional}>
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
    </div>
  )
}

export const inputCls =
  'h-10 w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus-visible:border-zinc-500 focus-visible:ring-2 focus-visible:ring-zinc-500/30'

export function TextInput({
  value,
  onChange,
  placeholder,
  id,
  type = 'text',
  maxLength,
  onBlur,
}: {
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  placeholder?: string
  id?: string
  type?: 'text' | 'url' | 'email' | 'tel' | 'date' | 'number'
  maxLength?: number
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      placeholder={placeholder}
      className={cn(inputCls, type === 'date' && 'w-fit [color-scheme:dark]')}
    />
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  id,
  rows = 3,
  mono,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  id?: string
  rows?: number
  mono?: boolean
}) {
  return (
    <textarea
      id={id}
      value={value}
      rows={rows}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      spellCheck={!mono}
      className={cn(
        'w-full resize-y rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus-visible:border-zinc-500 focus-visible:ring-2 focus-visible:ring-zinc-500/30',
        mono && 'font-mono text-xs',
      )}
    />
  )
}

// ---------- Escolhas ----------

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[13px] transition-colors',
        active
          ? 'border-zinc-500 bg-white/10 text-zinc-100'
          : 'border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function ChoicePicker<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; name: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.id} active={o.id === value} onClick={() => onChange(o.id)}>
          {o.name}
        </Chip>
      ))}
    </div>
  )
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-zinc-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 accent-zinc-200"
      />
      <span>{children}</span>
    </label>
  )
}

// ---------- Rodapé e erro ----------

export function FormFooter({
  onCancel,
  submitLabel,
  disabled,
  missing,
  danger,
}: {
  onCancel: () => void
  submitLabel: string
  disabled: boolean
  missing?: string
  danger?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-zinc-800 px-5 py-3">
      <span className="text-xs text-zinc-500">{disabled && missing ? `Falta: ${missing}` : ''}</span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-md border border-zinc-800 px-3 text-sm text-zinc-300 transition-colors hover:bg-white/5"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={disabled}
          className={cn(
            'h-9 rounded-md px-4 text-sm font-medium transition-colors disabled:opacity-40',
            danger ? 'bg-red-500 text-white hover:bg-red-400' : 'bg-zinc-100 text-zinc-900 hover:bg-white',
          )}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-md border border-red-900/70 bg-red-950/40 px-3 py-2 text-[13px] text-red-200">
      {children}
    </p>
  )
}
