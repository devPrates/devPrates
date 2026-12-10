'use client'

// Peças dos formulários do financeiro. Cada formulário usa só as que precisa;
// nada aqui sabe de regra de negócio.
import { Check, ChevronDown, Plus, X } from 'lucide-react'
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/app/lib/utils'
import { Chip, inputCls, Row } from '../../../_components/forms'
import { AccountLogo } from '../_components/account-logo'
import { addDays, addMonths, currentMonth, todayISO } from '../_lib/dates'
import { fullDate, money, monthLabel } from '../_lib/format'
import { maskMoney, moneyText, parseMoney, pasteMoney, toggleSign } from '../_lib/money'
import { normalizeSvg, svgDataUri } from '@/app/lib/svg'
import type { Account, Category, FinanceTag, ISODate } from '../_lib/types'

// ---------- Valor ----------

export { moneyText, parseMoney }

// Peças genéricas, compartilhadas com o portfólio.
export {
  Checkbox,
  ChoicePicker,
  Dialog,
  FormBody,
  FormFooter,
  FormHeader,
  Label,
  Row,
  TextInput,
} from '../../../_components/forms'

export const isPositive = (n: number) => Number.isFinite(n) && n > 0

// Input de reais: digita só números e a pontuação entra sozinha (money.ts).
function MaskedMoney({
  value,
  onChange,
  negative,
  className,
  ...props
}: {
  value: string
  onChange: (v: string) => void
  negative?: boolean
  className: string
  id?: string
  autoFocus?: boolean
  disabled?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  // Cursor sempre no fim, para o número não embaralhar. Seleção de trecho
  // (para substituir) continua valendo.
  const toEnd = () => {
    const el = ref.current
    if (!el || el.selectionStart !== el.selectionEnd || el.selectionEnd === el.value.length) return
    el.setSelectionRange(el.value.length, el.value.length)
  }
  useLayoutEffect(() => {
    if (document.activeElement === ref.current) toEnd()
  }, [value])
  return (
    <input
      {...props}
      ref={ref}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0,00"
      value={value}
      onChange={(e) => onChange(maskMoney(e.target.value, value, negative))}
      onPaste={(e) => {
        e.preventDefault()
        const pasted = pasteMoney(e.clipboardData.getData('text'), negative)
        if (pasted !== undefined) onChange(pasted)
      }}
      onSelect={toEnd}
      className={cn('min-w-0 flex-1 bg-transparent tabular-nums text-zinc-100 outline-none', className)}
    />
  )
}

// Campo de valor em destaque: é o primeiro de todo formulário.
export function MoneyInput({
  value,
  onChange,
  label = 'Valor',
  hint,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  label?: string
  hint?: ReactNode
  disabled?: boolean
}) {
  const id = useId()
  return (
    <Row label={label} htmlFor={id} hint={hint}>
      <div className="flex h-14 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 focus-within:border-zinc-500 focus-within:ring-2 focus-within:ring-zinc-500/30">
        <span className="text-lg text-zinc-500">R$</span>
        <MaskedMoney
          id={id}
          autoFocus={!disabled}
          disabled={disabled}
          value={value}
          onChange={onChange}
          className="text-2xl font-semibold placeholder:text-zinc-700 disabled:text-zinc-500"
        />
      </div>
    </Row>
  )
}

// Campo de valor secundário (parcela, limite, valor pago).
export function MoneyField({
  value,
  onChange,
  negative,
  id,
}: {
  value: string
  onChange: (v: string) => void
  negative?: boolean
  id?: string
}) {
  return (
    <div className="flex h-10 items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3 focus-within:border-zinc-500">
      <span className="text-sm text-zinc-500">R$</span>
      <MaskedMoney id={id} value={value} onChange={onChange} negative={negative} className="text-sm placeholder:text-zinc-600" />
      {negative && (
        <button
          type="button"
          onClick={() => onChange(toggleSign(value))}
          aria-label="Trocar entre positivo e negativo"
          aria-pressed={value.startsWith('-')}
          className="rounded border border-zinc-700 px-1.5 py-0.5 text-xs text-zinc-400 transition-colors hover:text-zinc-100"
        >
          +/−
        </button>
      )}
    </div>
  )
}

export function NumberField({
  value,
  onChange,
  min,
  max,
  id,
}: {
  value: string
  onChange: (v: string) => void
  min: number
  max: number
  id?: string
}) {
  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(inputCls, 'w-24')}
    />
  )
}

// Cores dos marcadores. Escritas por extenso para o Tailwind gerar as classes.
export const COLORS = [
  'bg-sky-400', 'bg-cyan-400', 'bg-teal-400', 'bg-emerald-400', 'bg-green-400', 'bg-lime-400',
  'bg-yellow-400', 'bg-amber-400', 'bg-orange-400', 'bg-red-400', 'bg-rose-400', 'bg-pink-400',
  'bg-fuchsia-400', 'bg-violet-400', 'bg-indigo-400', 'bg-stone-400', 'bg-zinc-400', 'bg-zinc-500', 'bg-zinc-600',
]

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-label={c.replace('bg-', '')}
          aria-pressed={c === value}
          className={cn('size-6 rounded-full', c, c === value && 'ring-2 ring-zinc-100 ring-offset-2 ring-offset-zinc-950')}
        />
      ))}
    </div>
  )
}

export function MonthSelect({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const now = currentMonth()
  const months = Array.from({ length: 37 }, (_, i) => addMonths(now, i - 24))
  if (!months.includes(value)) months.unshift(value)
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(inputCls, '[color-scheme:dark]')}
    >
      {months.map((m) => (
        <option key={m} value={m}>
          {monthLabel(m)}
        </option>
      ))}
    </select>
  )
}

// ---------- Escolhas ----------

// Para buscar sem ligar para acentos e maiúsculas.
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function AccountPicker({
  accounts,
  value,
  onChange,
}: {
  accounts: Account[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {accounts.map((a) => (
        <Chip
          key={a.id}
          active={a.id === value}
          onClick={() => onChange(a.id)}
        >
          <AccountLogo account={a} />
          {a.name}
        </Chip>
      ))}
    </div>
  )
}

export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: Category[]
  value: string
  onChange: (id: string) => void
}) {
  // Select com busca: digita para filtrar, setas para andar, Enter escolhe.
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const selected = categories.find((c) => c.id === value)
  const shown = categories.filter((c) => fold(c.name).includes(fold(query.trim())))

  const openList = () => {
    setQuery('')
    setActive(Math.max(0, categories.findIndex((c) => c.id === value)))
    setOpen(true)
  }
  const pick = (c: Category) => {
    onChange(c.id)
    setOpen(false)
  }
  useLayoutEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  return (
    <div className="relative">
      <div className={cn(inputCls, 'flex items-center gap-2 focus-within:border-zinc-500 focus-within:ring-2 focus-within:ring-zinc-500/30')}>
        {!open && selected && <span className={cn('size-2 shrink-0 rounded-full', selected.color)} />}
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && shown[active] ? `${listId}-${shown[active].id}` : undefined}
          autoComplete="off"
          value={open ? query : (selected?.name ?? '')}
          placeholder={open ? 'Buscar categoria…' : 'Escolha a categoria'}
          onFocus={openList}
          onClick={() => !open && openList()}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (!open) return openList()
              const step = e.key === 'ArrowDown' ? 1 : -1
              setActive((i) => (shown.length ? (i + step + shown.length) % shown.length : 0))
            } else if (e.key === 'Enter' && open) {
              e.preventDefault()
              if (shown[active]) pick(shown[active])
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-zinc-600"
        />
        <ChevronDown className="size-4 shrink-0 text-zinc-500" />
      </div>
      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-md border border-zinc-800 bg-zinc-900 py-1 shadow-xl"
        >
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">Nenhuma categoria encontrada.</li>}
          {shown.map((c, i) => (
            <li
              key={c.id}
              id={`${listId}-${c.id}`}
              role="option"
              aria-selected={c.id === value}
              // mousedown em vez de click: o blur do input fecharia a lista antes.
              onMouseDown={(e) => {
                e.preventDefault()
                pick(c)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-300',
                i === active && 'bg-white/10 text-zinc-100',
              )}
            >
              <span className={cn('size-2 shrink-0 rounded-full', c.color)} />
              <span className="flex-1 truncate">{c.name}</span>
              {c.id === value && <Check className="size-3.5 text-zinc-400" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Hoje / Ontem / outra data. Para vencimentos, `future` troca Ontem por
// atalhos para a frente.
export function DatePicker({
  value,
  onChange,
  future,
}: {
  value: ISODate
  onChange: (d: ISODate) => void
  future?: boolean
}) {
  const today = todayISO()
  const presets = future
    ? [
        { label: 'Hoje', date: today },
        { label: 'Em 7 dias', date: addDays(today, 7) },
        { label: 'Em 30 dias', date: addDays(today, 30) },
      ]
    : [
        { label: 'Hoje', date: today },
        { label: 'Ontem', date: addDays(today, -1) },
      ]
  const isPreset = presets.some((p) => p.date === value)
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {presets.map((p) => (
        <Chip key={p.label} active={p.date === value} onClick={() => onChange(p.date)}>
          {p.label}
        </Chip>
      ))}
      <input
        type="date"
        max={future ? undefined : today}
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className={cn(
          'h-[34px] rounded-md border bg-zinc-900 px-2 text-[13px] text-zinc-300 outline-none [color-scheme:dark] focus-visible:border-zinc-500',
          isPreset ? 'border-zinc-800' : 'border-zinc-500 text-zinc-100',
        )}
      />
    </div>
  )
}

export function InstallmentsPicker({
  value,
  onChange,
  total,
}: {
  value: number
  onChange: (n: number) => void
  total: number
}) {
  const options = [1, 2, 3, 4, 5, 6, 10, 12]
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((n) => (
        <Chip key={n} active={n === value} onClick={() => onChange(n)}>
          {n === 1 ? 'À vista' : `${n}x`}
        </Chip>
      ))}
      <input
        type="number"
        min={1}
        max={120}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
        aria-label="Outro número de parcelas"
        className="h-[34px] w-16 rounded-md border border-zinc-800 bg-zinc-900 px-2 text-[13px] text-zinc-300 outline-none focus-visible:border-zinc-500"
      />
      {value > 1 && isPositive(total) && (
        <span className="text-xs text-zinc-500">
          {value}x de {money(total / value)}
        </span>
      )}
    </div>
  )
}

// Marca as tags que ainda não existem: "nova:Nome".
const NEW_TAG = 'nova:'
export const newTagName = (id: string) => (id.startsWith(NEW_TAG) ? id.slice(NEW_TAG.length) : undefined)
export const splitTags = (ids: string[]) => ({
  tagIds: ids.filter((id) => !newTagName(id)),
  newTags: ids.flatMap((id) => newTagName(id) ?? []),
})

export function TagPicker({
  tags,
  value,
  onChange,
}: {
  tags: FinanceTag[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  // Select com busca de várias escolhas. Digitar um nome que não existe
  // oferece criar a tag; ela só vai para o banco junto com o lançamento.
  const [extra, setExtra] = useState<FinanceTag[]>([])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const all = [...tags, ...extra]
  const selected = value.flatMap((id) => all.find((t) => t.id === id) ?? [])
  const q = query.trim()
  const shown = all.filter((t) => fold(t.name).includes(fold(q)))
  const canCreate = !!q && !all.some((t) => fold(t.name) === fold(q))
  const count = shown.length + (canCreate ? 1 : 0)

  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  const create = () => {
    const tag = { id: NEW_TAG + q, name: q, color: 'bg-zinc-400', archived: false }
    setExtra([...extra, tag])
    onChange([...value, tag.id])
    setQuery('')
    setActive(0)
  }
  const choose = (i: number) => (i < shown.length ? toggle(shown[i].id) : canCreate && create())

  useLayoutEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  return (
    <div className="relative">
      <div
        onMouseDown={(e) => {
          if (e.target !== inputRef.current) e.preventDefault()
          inputRef.current?.focus()
          setOpen(true)
        }}
        className="flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-sm transition-colors focus-within:border-zinc-500 focus-within:ring-2 focus-within:ring-zinc-500/30"
      >
        {selected.map((t) => (
          <span key={t.id} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-white/5 py-0.5 pl-2 pr-1 text-xs text-zinc-200">
            <span className={cn('size-1.5 rounded-full', t.color)} />
            {t.name}
            <button
              type="button"
              aria-label={`Tirar a tag ${t.name}`}
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                toggle(t.id)
              }}
              className="rounded-full p-0.5 text-zinc-500 hover:text-zinc-100"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active < count ? `${listId}-${active}` : undefined}
          autoComplete="off"
          maxLength={40}
          value={query}
          placeholder={selected.length ? 'Buscar…' : 'Buscar ou criar tag'}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            setQuery('')
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (!open) return setOpen(true)
              const step = e.key === 'ArrowDown' ? 1 : -1
              setActive((i) => (count ? (i + step + count) % count : 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (open && active < count) choose(active)
            } else if (e.key === 'Backspace' && !query && value.length) {
              onChange(value.slice(0, -1))
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-zinc-100 outline-none placeholder:text-zinc-600"
        />
        <ChevronDown className="size-4 shrink-0 text-zinc-500" />
      </div>
      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-multiselectable
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-md border border-zinc-800 bg-zinc-900 py-1 shadow-xl"
        >
          {count === 0 && <li className="px-3 py-2 text-sm text-zinc-500">Digite para criar a primeira tag.</li>}
          {shown.map((t, i) => (
            <li
              key={t.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={value.includes(t.id)}
              // mousedown em vez de click: o blur do input fecharia a lista antes.
              onMouseDown={(e) => {
                e.preventDefault()
                choose(i)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-300',
                i === active && 'bg-white/10 text-zinc-100',
              )}
            >
              <span className={cn('size-2 shrink-0 rounded-full', t.color)} />
              <span className="flex-1 truncate">{t.name}</span>
              {value.includes(t.id) && <Check className="size-3.5 text-zinc-400" />}
            </li>
          ))}
          {canCreate && (
            <li
              id={`${listId}-${shown.length}`}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault()
                create()
              }}
              onMouseEnter={() => setActive(shown.length)}
              className={cn(
                'flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-400',
                active === shown.length && 'bg-white/10 text-zinc-100',
              )}
            >
              <Plus className="size-3.5 shrink-0" />
              Criar tag <b className="font-medium text-zinc-100">{q}</b>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

// ---------- Logo ----------

// undefined mantém a atual, null remove, texto troca.
export type LogoChange = string | null | undefined

export const logoError = (value: LogoChange) => {
  if (!value?.trim()) return undefined
  const result = normalizeSvg(value)
  return result.ok ? undefined : result.error
}

export function LogoField({
  id,
  name,
  current,
  value,
  onChange,
}: {
  id?: string
  name: string
  current?: string
  value: LogoChange
  onChange: (v: LogoChange) => void
}) {
  const [brokenSrc, setBrokenSrc] = useState<string>()
  const result = value?.trim() ? normalizeSvg(value) : undefined
  const src = result ? (result.ok ? svgDataUri(result.svg) : undefined) : value === null ? undefined : current
  const error = result && !result.ok ? result.error : src && src === brokenSrc ? 'O navegador não conseguiu desenhar este SVG. Confira se o código está completo.' : undefined
  return (
    <div className="grid gap-2">
      <div className="flex items-start gap-3">
        <AccountLogo account={{ name: name || '?' }} src={src} size="lg" />
        <textarea
          id={id}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          rows={3}
          spellCheck={false}
          placeholder={current && value !== null ? 'Cole aqui para trocar a logo atual' : '<svg …>…</svg>'}
          className="min-w-0 flex-1 resize-y rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus-visible:border-zinc-500"
        />
      </div>
      {/* Só para saber se a imagem abre. */}
      {src?.startsWith('data:') && <img key={src} src={src} alt="" hidden onError={() => setBrokenSrc(src)} />}
      {error && <p className="text-xs text-red-300">{error}</p>}
      {current && value === undefined && (
        <button type="button" onClick={() => onChange(null)} className="w-fit text-xs text-zinc-400 underline underline-offset-2 hover:text-zinc-200">
          Remover logo
        </button>
      )}
      {value === null && (
        <button type="button" onClick={() => onChange(undefined)} className="w-fit text-xs text-zinc-400 underline underline-offset-2 hover:text-zinc-200">
          A logo será removida ao salvar. Manter
        </button>
      )}
    </div>
  )
}

// ---------- Prévia e rodapé ----------

export type PreviewLine = { tone?: 'in' | 'out' | 'neutral' | 'warn'; text: ReactNode }

// "O que vai acontecer": atualiza enquanto você digita. É o antídoto contra o
// formulário genérico: dá para ver antes de lançar onde cada valor vai cair.
export function Preview({ lines, title = 'O que vai acontecer' }: { lines: PreviewLine[]; title?: string }) {
  if (!lines.length) return null
  return (
    <div className="grid gap-2 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{title}</p>
      <ul className="grid gap-1.5 text-[13px]">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-2">
            <span
              className={cn(
                'mt-1.5 size-1.5 shrink-0 rounded-full',
                l.tone === 'in' && 'bg-emerald-400',
                l.tone === 'out' && 'bg-red-400',
                l.tone === 'warn' && 'bg-amber-400',
                (!l.tone || l.tone === 'neutral') && 'bg-zinc-500',
              )}
            />
            <span className="text-zinc-300">{l.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="rounded-md border-l-2 border-sky-600 bg-sky-950/20 px-3 py-2 text-xs text-sky-100/80">{children}</p>
}

// Tela depois de salvar um lançamento novo.
export function Done({
  title,
  lines,
  onAgain,
  onClose,
}: {
  title: string
  lines: PreviewLine[]
  onAgain?: () => void
  onClose: () => void
}) {
  return (
    <div className="grid gap-4 px-5 py-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-emerald-950 text-emerald-300">
          <Check className="size-4" />
        </span>
        <p className="font-semibold">{title}</p>
      </div>
      <Preview lines={lines} title="O que aconteceu" />
      <div className="flex justify-end gap-2">
        {onAgain && (
          <button
            type="button"
            onClick={onAgain}
            className="h-9 rounded-md border border-zinc-800 px-3 text-sm text-zinc-300 transition-colors hover:bg-white/5"
          >
            Lançar outro
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-zinc-100 px-4 text-sm font-medium text-zinc-900 hover:bg-white"
        >
          Fechar
        </button>
      </div>
    </div>
  )
}

export const dateText = (d: ISODate) => (d === todayISO() ? 'hoje' : fullDate(d))
