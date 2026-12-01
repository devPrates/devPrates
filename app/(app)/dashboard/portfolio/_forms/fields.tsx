'use client'

// Campos próprios do portfólio: imagem (upload direto para o Hygraph), ícone
// SVG, tecnologias, listas editáveis e a barra de salvar das telas grandes.
import { ArrowDown, ArrowUp, Check, ImageUp, Plus, Search, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { normalizeSvg, svgDataUri } from '@/app/lib/svg'
import { cn } from '@/app/lib/utils'
import { ErrorBox, inputCls, TextArea } from '../../../_components/forms'
import * as actions from '../_actions'
import type { Asset, AssetChange, Technology } from '../_lib/types'

// ---------- Imagem ----------

// O que mandar para a action: só muda se a imagem foi trocada ou removida.
export const assetChange = (initial: Asset | null | undefined, current: Asset | null): AssetChange =>
  (initial?.id ?? null) === (current?.id ?? null) ? undefined : (current?.id ?? null)

async function uploadImage(file: File): Promise<Asset> {
  const start = await actions.startUpload({ fileName: file.name, size: file.size, type: file.type })
  if (!start.ok) throw new Error(start.error)
  const { id, url, fields } = start.data
  try {
    const form = new FormData()
    for (const [k, v] of Object.entries(fields)) form.append(k, v)
    form.append('file', file)
    // O storage do Hygraph pode não liberar a leitura da resposta (CORS); quem
    // confirma o envio é o finishUpload, que consulta o status do asset.
    await fetch(url, { method: 'POST', body: form, mode: 'no-cors' })
    const done = await actions.finishUpload(id)
    if (!done.ok) throw new Error(done.error)
    return done.data
  } catch (error) {
    void actions.discardUpload(id)
    throw error
  }
}

export function ImageField({
  value,
  onChange,
  aspect = 'aspect-video',
  compact,
}: {
  value: Asset | null
  onChange: (asset: Asset | null) => void
  aspect?: string
  compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      onChange(await uploadImage(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a imagem.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="grid gap-2">
      <div className={cn('flex gap-3', compact ? 'items-center' : 'flex-col sm:flex-row sm:items-end')}>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void pick(e.dataTransfer.files[0])
          }}
          className={cn(
            'relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-zinc-700 bg-zinc-900 text-zinc-500 transition-colors hover:border-zinc-500 hover:text-zinc-300',
            compact ? 'size-16' : cn('w-full sm:w-72', aspect),
          )}
        >
          {value ? (
            <img src={value.url} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs">
              <ImageUp className="size-5" strokeWidth={1.5} />
              {!compact && 'Escolher ou arrastar imagem'}
            </span>
          )}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-zinc-950/80 text-xs text-zinc-200">Enviando…</span>}
        </button>
        <div className="flex flex-wrap gap-3 text-xs">
          {value && (
            <>
              <button type="button" onClick={() => input.current?.click()} disabled={busy} className="text-zinc-400 underline underline-offset-2 hover:text-zinc-200">
                Trocar
              </button>
              <button type="button" onClick={() => onChange(null)} disabled={busy} className="text-zinc-400 underline underline-offset-2 hover:text-red-300">
                Remover
              </button>
            </>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
        hidden
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      <ErrorBox>{error}</ErrorBox>
    </div>
  )
}

// ---------- Ícone SVG ----------

export const svgError = (value: string) => {
  if (!value.trim()) return undefined
  const r = normalizeSvg(value)
  return r.ok ? undefined : r.error
}

export function SvgIcon({ svg, name, className }: { svg: string | null; name: string; className?: string }) {
  const r = svg ? normalizeSvg(svg) : undefined
  const base = cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md', className ?? 'size-8')
  if (r?.ok)
    return (
      <span className={cn(base, 'bg-zinc-100 p-1')}>
        <img src={svgDataUri(r.svg)} alt="" className="size-full object-contain" />
      </span>
    )
  return (
    <span aria-hidden className={cn(base, 'bg-zinc-800 text-xs font-semibold text-zinc-300')}>
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}

export function SvgField({ id, name, value, onChange }: { id?: string; name: string; value: string; onChange: (v: string) => void }) {
  const error = svgError(value)
  return (
    <div className="grid gap-2">
      <div className="flex items-start gap-3">
        <SvgIcon svg={error ? null : value} name={name || '?'} className="size-12" />
        <div className="min-w-0 flex-1">
          <TextArea id={id} value={value} onChange={onChange} rows={3} mono placeholder="<svg …>…</svg>" />
        </div>
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}
    </div>
  )
}

// ---------- Tecnologias ----------

export function TechPicker({
  technologies,
  value,
  onChange,
}: {
  technologies: Technology[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  const shown = technologies.filter((t) => !query || t.name.toLowerCase().includes(query.toLowerCase()))
  return (
    <div className="grid gap-2">
      {technologies.length > 10 && (
        <label className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar"
            aria-label="Filtrar tecnologias"
            className={cn(inputCls, 'h-8 pl-8 text-[13px]')}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-1.5">
        {shown.map((t) => {
          const on = value.includes(t.id)
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => toggle(t.id)}
              aria-pressed={on}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[13px] transition-colors',
                on ? 'border-zinc-500 bg-white/10 text-zinc-100' : 'border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200',
              )}
            >
              {on ? <Check className="size-3.5" /> : <SvgIcon svg={t.iconSvg} name={t.name} className="size-4 rounded-sm" />}
              {t.name}
            </button>
          )
        })}
        {shown.length === 0 && <span className="text-xs text-zinc-500">Nenhuma tecnologia com esse nome.</span>}
      </div>
      <p className="text-xs text-zinc-500">
        {value.length} selecionada{value.length === 1 ? '' : 's'}. Falta alguma? Cadastre em Tecnologias.
      </p>
    </div>
  )
}

// ---------- Listas ----------

const iconBtn = 'inline-flex size-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200 disabled:opacity-30 disabled:hover:bg-transparent'

// Lista de itens com adicionar, remover e mudar a ordem.
export function ListEditor<T>({
  items,
  onChange,
  create,
  addLabel,
  children,
}: {
  items: T[]
  onChange: (items: T[]) => void
  create: () => T
  addLabel: string
  children: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode
}) {
  const move = (i: number, d: number) => {
    const next = [...items]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <div className="grid gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
          <div className="grid min-w-0 flex-1 gap-3">
            {children(item, (patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it))), i)}
          </div>
          <div className="flex shrink-0 flex-col gap-0.5">
            <button type="button" className={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" className={iconBtn} onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Descer">
              <ArrowDown className="size-3.5" />
            </button>
            <button type="button" className={cn(iconBtn, 'hover:text-red-300')} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remover">
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, create()])}
        className="inline-flex w-fit items-center gap-1.5 rounded-md border border-dashed border-zinc-700 px-3 py-1.5 text-[13px] text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-200"
      >
        <Plus className="size-3.5" />
        {addLabel}
      </button>
    </div>
  )
}

// Lista de textos curtos, um por linha (competências) ou separados por vírgula (tags).
export function LinesInput({
  id,
  value,
  onChange,
  separator = 'line',
  placeholder,
}: {
  id?: string
  value: string[]
  onChange: (v: string[]) => void
  separator?: 'line' | 'comma'
  placeholder?: string
}) {
  const join = (v: string[]) => v.join(separator === 'line' ? '\n' : ', ')
  const [raw, setRaw] = useState(() => join(value))
  const split = (s: string) =>
    s
      .split(separator === 'line' ? '\n' : ',')
      .map((x) => x.trim())
      .filter(Boolean)
  if (separator === 'line')
    return (
      <TextArea
        id={id}
        value={raw}
        rows={Math.max(3, value.length + 1)}
        placeholder={placeholder}
        onChange={(s) => {
          setRaw(s)
          onChange(split(s))
        }}
      />
    )
  return (
    <input
      id={id}
      value={raw}
      placeholder={placeholder}
      onChange={(e) => {
        setRaw(e.target.value)
        onChange(split(e.target.value))
      }}
      className={inputCls}
    />
  )
}

// ---------- Telas grandes ----------

// Avisa antes de sair da página com alterações não salvas.
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
}

export function SaveBar({
  dirty,
  pending,
  error,
  saved,
  missing,
  label = 'Salvar e publicar',
  extra,
}: {
  dirty: boolean
  pending: boolean
  error: string
  saved: boolean
  missing?: string
  label?: string
  extra?: ReactNode
}) {
  const status = pending
    ? 'Salvando e publicando…'
    : missing
      ? `Falta: ${missing}`
      : dirty
        ? 'Alterações não salvas'
        : saved
          ? 'Salvo e publicado no site.'
          : 'Sem alterações.'
  return (
    <div className="sticky bottom-0 z-10 -mx-4 border-t border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
      {error && (
        <div className="mb-3">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span role="status" className={cn('text-xs', saved && !dirty && !pending ? 'text-emerald-400' : 'text-zinc-500')}>
          {status}
        </span>
        <div className="flex items-center gap-2">
          {extra}
          <button
            type="submit"
            disabled={!dirty || pending || !!missing}
            className="h-9 rounded-md bg-zinc-100 px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-white disabled:opacity-40"
          >
            {pending ? 'Salvando…' : label}
          </button>
        </div>
      </div>
    </div>
  )
}
