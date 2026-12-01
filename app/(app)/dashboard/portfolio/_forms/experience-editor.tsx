'use client'

// Cadastro e edição de experiência em página inteira (não em diálogo): mais
// espaço para a descrição e nada se perde com um clique fora. Salvar já publica.
import { Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useId, useState, useTransition } from 'react'
import { Checkbox, Row, TextInput } from '../../../_components/forms'
import * as actions from '../_actions'
import { richTextIsEmpty } from '../_lib/rich-text'
import type { Asset, Experience, Technology } from '../_lib/types'
import { FormSection } from '../_components/ui'
import { assetChange, ImageField, SaveBar, TechPicker, useUnsavedWarning } from './fields'
import { RichTextField } from './rich-text-field'
import { ConfirmDelete } from './shell'

const LIST = '/dashboard/portfolio/experiencias'

type State = {
  role: string
  companyName: string
  companyUrl: string
  startDate: string
  current: boolean
  endDate: string
  companyLogo: Asset | null
  description: Experience['description']
  technologyIds: string[]
}

const stateOf = (e: Experience | null): State => ({
  role: e?.role ?? '',
  companyName: e?.companyName ?? '',
  companyUrl: e?.companyUrl ?? '',
  startDate: e?.startDate ?? '',
  current: !!e && !e.endDate,
  endDate: e?.endDate ?? '',
  companyLogo: e?.companyLogo ?? null,
  description: e?.description ?? null,
  technologyIds: e?.technologyIds ?? [],
})

export function ExperienceEditor({ experience, technologies }: { experience: Experience | null; technologies: Technology[] }) {
  const router = useRouter()
  const ids = { role: useId(), company: useId(), url: useId(), start: useId(), end: useId(), desc: useId() }
  const [saved, setSaved] = useState(() => stateOf(experience))
  const [s, setS] = useState(saved)
  const [error, setError] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pending, start] = useTransition()
  const set = (patch: Partial<State>) => {
    setS((prev) => ({ ...prev, ...patch }))
    setJustSaved(false)
  }
  const dirty = JSON.stringify(s) !== JSON.stringify(saved)
  useUnsavedWarning(dirty)

  const end = s.current ? '' : s.endDate
  const missing = [
    !s.role.trim() && 'cargo',
    !s.companyName.trim() && 'empresa',
    !s.startDate && 'início',
    !s.current && !s.endDate && 'fim',
    end && s.startDate && end < s.startDate && 'fim depois do início',
  ]
    .filter(Boolean)
    .join(', ')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!dirty || missing || pending) return
    setError('')
    start(async () => {
      try {
        const r = await actions.saveExperience(
          {
            role: s.role,
            companyName: s.companyName,
            companyUrl: s.companyUrl,
            startDate: s.startDate,
            endDate: end,
            description: s.description && !richTextIsEmpty(s.description) ? s.description : null,
            technologyIds: s.technologyIds,
            companyLogo: assetChange(saved.companyLogo, s.companyLogo),
          },
          experience?.id,
        )
        if (!r.ok) return setError(r.error)
        setSaved(s)
        setJustSaved(true)
        if (!experience) router.replace(`${LIST}/${r.data}`)
      } catch {
        setError('Sem resposta do servidor. Confira se salvou antes de tentar de novo.')
      }
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <FormSection title="Cargo e empresa">
        <div className="grid gap-5 sm:grid-cols-2">
          <Row label="Cargo" htmlFor={ids.role}>
            <TextInput id={ids.role} value={s.role} onChange={(role) => set({ role })} placeholder="Ex.: Analista de Redes" maxLength={120} />
          </Row>
          <Row label="Empresa" htmlFor={ids.company}>
            <TextInput id={ids.company} value={s.companyName} onChange={(companyName) => set({ companyName })} maxLength={120} />
          </Row>
        </div>
        <Row label="Site da empresa" optional htmlFor={ids.url}>
          <TextInput id={ids.url} type="url" value={s.companyUrl} onChange={(companyUrl) => set({ companyUrl })} placeholder="https://" />
        </Row>
        <Row label="Logo da empresa" optional>
          <ImageField value={s.companyLogo} onChange={(companyLogo) => set({ companyLogo })} compact />
        </Row>
      </FormSection>

      <FormSection title="Período">
        <div className="grid gap-5 sm:grid-cols-2">
          <Row label="Início" htmlFor={ids.start}>
            <TextInput id={ids.start} type="date" value={s.startDate} onChange={(startDate) => set({ startDate })} />
          </Row>
          <Row label="Fim" htmlFor={ids.end}>
            {s.current ? (
              <p className="flex h-10 items-center text-sm text-zinc-400">Atual</p>
            ) : (
              <TextInput id={ids.end} type="date" value={s.endDate} onChange={(endDate) => set({ endDate })} />
            )}
          </Row>
        </div>
        <Checkbox checked={s.current} onChange={(current) => set({ current })}>
          Trabalho aqui atualmente
        </Checkbox>
      </FormSection>

      <FormSection
        title="Descrição"
        description="A home mostra só o primeiro parágrafo. O currículo mostra tudo; uma lista vira “Principais atividades”."
      >
        <RichTextField id={ids.desc} value={s.description} onChange={(description) => set({ description })} />
      </FormSection>

      <FormSection title="Tecnologias">
        <TechPicker technologies={technologies} value={s.technologyIds} onChange={(technologyIds) => set({ technologyIds })} />
      </FormSection>

      <SaveBar
        dirty={dirty}
        pending={pending}
        error={error}
        saved={justSaved}
        missing={missing || undefined}
        label={experience ? 'Salvar e publicar' : 'Cadastrar e publicar'}
        extra={
          experience && (
            <button
              type="button"
              onClick={() => setDeleting(true)}
              aria-label="Excluir experiência"
              title="Excluir experiência"
              className="inline-flex size-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-400 transition-colors hover:border-red-900 hover:text-red-300"
            >
              <Trash2 className="size-4" />
            </button>
          )
        }
      />
      {experience && (
        <ConfirmDelete
          target={deleting ? { model: 'WorkExperience', id: experience.id, name: `${saved.role} · ${saved.companyName}` } : null}
          onClose={() => setDeleting(false)}
          onDone={() => router.push(LIST)}
        />
      )}
    </form>
  )
}
