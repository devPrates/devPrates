'use client'

// Listas com cadastro em diálogo: tecnologias, redes sociais e cursos.
// Experiências e projetos têm página própria. A tela (do servidor) passa os
// dados; aqui ficam a lista, os formulários e a exclusão.
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { cn } from '@/app/lib/utils'
import { Card } from '../../../_components/ui'
import { Dialog, Row, TextInput } from '../../../_components/forms'
import * as actions from '../_actions'
import type { Deletable } from '../_actions'
import type { Course, Social, Technology } from '../_lib/types'
import { EmptyState } from '../_components/ui'
import { SvgField, svgError, SvgIcon } from './fields'
import { monthYear, year } from './format'
import { ConfirmDelete, type DeleteTarget, FormShell } from './shell'

// ---------- Estrutura comum ----------

type FormProps<T> = { initial?: T; onClose: () => void }

function Manager<T extends { id: string }>({
  items,
  newLabel,
  emptyText,
  model,
  nameOf,
  deleteText,
  wide,
  list,
  form,
}: {
  items: T[]
  newLabel: string
  emptyText: string
  model: Deletable
  nameOf: (item: T) => string
  deleteText?: string
  wide?: boolean
  list: (items: T[], actions: (item: T) => ReactNode) => ReactNode
  form: (props: FormProps<T>) => ReactNode
}) {
  // key remonta o formulário limpo a cada abertura.
  const [editing, setEditing] = useState<{ item?: T; key: number } | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const open = (item?: T) => setEditing({ item, key: Date.now() })
  const close = () => setEditing(null)
  const itemActions = (item: T) => (
    <div className="flex shrink-0 gap-0.5">
      <IconButton label={`Editar ${nameOf(item)}`} onClick={() => open(item)}>
        <Pencil className="size-3.5" />
      </IconButton>
      <IconButton
        label={`Excluir ${nameOf(item)}`}
        danger
        onClick={() => setDeleting({ model, id: item.id, name: nameOf(item), text: deleteText })}
      >
        <Trash2 className="size-3.5" />
      </IconButton>
    </div>
  )
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-zinc-500">
          {items.length} cadastrad{items.length === 1 ? 'o' : 'os'}
        </span>
        <button
          type="button"
          onClick={() => open()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-3 text-[13px] font-medium text-zinc-900 transition-colors hover:bg-white"
        >
          <Plus className="size-3.5" />
          {newLabel}
        </button>
      </div>
      {items.length === 0 ? <EmptyState>{emptyText}</EmptyState> : list(items, itemActions)}
      <Dialog open={!!editing} onClose={close} wide={wide}>
        {editing && <div key={editing.key}>{form({ initial: editing.item, onClose: close })}</div>}
      </Dialog>
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

function IconButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/5',
        danger ? 'hover:text-red-300' : 'hover:text-zinc-200',
      )}
    >
      {children}
    </button>
  )
}

function LinkOut({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-zinc-500 hover:text-zinc-300">
      <span className="truncate">{children}</span>
      <ExternalLink className="size-3 shrink-0" />
    </a>
  )
}

const missingText = (items: [boolean, string][]) =>
  items
    .filter(([ok]) => !ok)
    .map(([, name]) => name)
    .join(', ')

// ---------- Tecnologias ----------

export function TechnologiesManager({ items }: { items: Technology[] }) {
  return (
    <Manager
      items={items}
      newLabel="Nova tecnologia"
      emptyText="Nenhuma tecnologia cadastrada."
      model="Technology"
      nameOf={(t) => t.name}
      deleteText="Sai do site e dos projetos e experiências que a usam. Não dá para desfazer."
      list={(list, act) => (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <Card key={t.id} className="flex items-center gap-3 px-3 py-2.5">
              <SvgIcon svg={t.iconSvg} name={t.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-200">{t.name}</p>
                <p className="text-xs text-zinc-500">{t.startDate ? `desde ${year(t.startDate)}` : 'sem data de início'}</p>
              </div>
              {act(t)}
            </Card>
          ))}
        </div>
      )}
      form={(p) => <TechnologyForm {...p} />}
    />
  )
}

function TechnologyForm({ initial, onClose }: FormProps<Technology>) {
  const nameId = useId()
  const dateId = useId()
  const svgId = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [iconSvg, setIconSvg] = useState(initial?.iconSvg ?? '')
  const svgProblem = svgError(iconSvg)
  return (
    <FormShell
      title={initial ? 'Editar tecnologia' : 'Nova tecnologia'}
      description="Aparece nos projetos, nas experiências e na contagem da home."
      onClose={onClose}
      valid={!!name.trim() && !svgProblem}
      missing={missingText([[!!name.trim(), 'nome'], [!svgProblem, 'ícone válido']])}
      submitLabel={initial ? 'Salvar' : 'Cadastrar'}
      save={() => actions.saveTechnology({ name, startDate, iconSvg }, initial?.id)}
    >
      <Row label="Nome" htmlFor={nameId}>
        <TextInput id={nameId} value={name} onChange={setName} placeholder="Ex.: Next.js" maxLength={60} />
      </Row>
      <Row label="Usa desde" optional htmlFor={dateId} hint="A data mais antiga entre tecnologias e experiências vira os anos de experiência da home.">
        <TextInput id={dateId} type="date" value={startDate} onChange={setStartDate} />
      </Row>
      <Row label="Ícone (SVG)" optional htmlFor={svgId} hint="Cole o código do SVG. Sites como simpleicons.org têm os das tecnologias.">
        <SvgField id={svgId} name={name} value={iconSvg} onChange={setIconSvg} />
      </Row>
    </FormShell>
  )
}

// ---------- Redes sociais ----------

export function SocialsManager({ items }: { items: Social[] }) {
  return (
    <Manager
      items={items}
      newLabel="Nova rede"
      emptyText="Nenhuma rede social cadastrada."
      model="Social"
      nameOf={(s) => s.name}
      list={(list, act) => (
        <Card className="divide-y divide-zinc-800/70">
          {list.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <SvgIcon svg={s.iconSvg} name={s.name} />
              <div className="grid min-w-0 flex-1">
                <span className="text-sm font-medium text-zinc-200">{s.name}</span>
                <LinkOut href={s.url}>{s.url}</LinkOut>
              </div>
              {act(s)}
            </div>
          ))}
        </Card>
      )}
      form={(p) => <SocialForm {...p} />}
    />
  )
}

function SocialForm({ initial, onClose }: FormProps<Social>) {
  const nameId = useId()
  const urlId = useId()
  const svgId = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [url, setUrl] = useState(initial?.url ?? '')
  const [iconSvg, setIconSvg] = useState(initial?.iconSvg ?? '')
  const svgProblem = svgError(iconSvg)
  return (
    <FormShell
      title={initial ? 'Editar rede social' : 'Nova rede social'}
      description="Aparece no rodapé do site."
      onClose={onClose}
      valid={!!name.trim() && !!url.trim() && !svgProblem}
      missing={missingText([[!!name.trim(), 'nome'], [!!url.trim(), 'link'], [!svgProblem, 'ícone válido']])}
      submitLabel={initial ? 'Salvar' : 'Cadastrar'}
      save={() => actions.saveSocial({ name, url, iconSvg }, initial?.id)}
    >
      <Row label="Nome" htmlFor={nameId}>
        <TextInput id={nameId} value={name} onChange={setName} placeholder="Ex.: LinkedIn" maxLength={60} />
      </Row>
      <Row label="Link" htmlFor={urlId} hint="https://…, mailto:email ou https://wa.me/55… para WhatsApp.">
        <TextInput id={urlId} type="url" value={url} onChange={setUrl} placeholder="https://" />
      </Row>
      <Row label="Ícone (SVG)" optional htmlFor={svgId}>
        <SvgField id={svgId} name={name} value={iconSvg} onChange={setIconSvg} />
      </Row>
    </FormShell>
  )
}

// ---------- Cursos ----------

export function CoursesManager({ items }: { items: Course[] }) {
  return (
    <Manager
      items={items}
      newLabel="Novo curso"
      emptyText="Nenhum curso cadastrado."
      model="Course"
      nameOf={(c) => c.name}
      list={(list, act) => (
        <Card className="divide-y divide-zinc-800/70">
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-20 shrink-0 text-xs tabular-nums text-zinc-500">{monthYear(c.completedAt) || 'sem data'}</span>
              <div className="grid min-w-0 flex-1">
                <span className="text-sm font-medium text-zinc-200">{c.name}</span>
                {c.credential && <LinkOut href={c.credential}>Certificado</LinkOut>}
              </div>
              {act(c)}
            </div>
          ))}
        </Card>
      )}
      form={(p) => <CourseForm {...p} />}
    />
  )
}

function CourseForm({ initial, onClose }: FormProps<Course>) {
  const nameId = useId()
  const dateId = useId()
  const credId = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [completedAt, setCompletedAt] = useState(initial?.completedAt ?? '')
  const [credential, setCredential] = useState(initial?.credential ?? '')
  return (
    <FormShell
      title={initial ? 'Editar curso' : 'Novo curso'}
      description="Aparece em Formações complementares, no currículo."
      onClose={onClose}
      valid={!!name.trim()}
      missing="nome"
      submitLabel={initial ? 'Salvar' : 'Cadastrar'}
      save={() => actions.saveCourse({ name, completedAt, credential }, initial?.id)}
    >
      <Row label="Nome" htmlFor={nameId}>
        <TextInput id={nameId} value={name} onChange={setName} placeholder="Ex.: Formação em Next.js" maxLength={150} />
      </Row>
      <Row label="Concluído em" optional htmlFor={dateId} hint="O currículo mostra mês e ano, do mais recente para o mais antigo.">
        <TextInput id={dateId} type="date" value={completedAt} onChange={setCompletedAt} />
      </Row>
      <Row label="Link do certificado" optional htmlFor={credId}>
        <TextInput id={credId} type="url" value={credential} onChange={setCredential} placeholder="https://" />
      </Row>
    </FormShell>
  )
}
