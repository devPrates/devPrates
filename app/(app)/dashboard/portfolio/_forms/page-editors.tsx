'use client'

// Editores de registro único: página inicial e currículo. Formulário inteiro
// na página, com a barra de salvar fixa no rodapé.
import { type FormEvent, type ReactNode, useId, useState, useTransition } from 'react'
import { Row, TextArea, TextInput } from '../../../_components/forms'
import * as actions from '../_actions'
import type { ActionResult } from '../_actions'
import { richTextIsEmpty } from '../_lib/rich-text'
import type { Asset, HomePage, Resume } from '../_lib/types'
import { FormSection } from '../_components/ui'
import { assetChange, ImageField, LinesInput, ListEditor, SaveBar, useUnsavedWarning } from './fields'
import { RichTextField } from './rich-text-field'

// Estado do formulário, comparação com o salvo e envio.
function useEditor<S>(initial: S, save: (state: S, saved: S) => Promise<ActionResult<unknown>>) {
  const [saved, setSaved] = useState(initial)
  const [state, setState] = useState(initial)
  const [error, setError] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(state) !== JSON.stringify(saved)
  useUnsavedWarning(dirty)
  const set = (patch: Partial<S>) => {
    setState((prev) => ({ ...prev, ...patch }))
    setJustSaved(false)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!dirty || pending) return
    setError('')
    start(async () => {
      try {
        const r = await save(state, saved)
        if (!r.ok) return setError(r.error)
        setSaved(state)
        setJustSaved(true)
      } catch {
        setError('Sem resposta do servidor. Confira se salvou antes de tentar de novo.')
      }
    })
  }
  return { state, set, submit, bar: { dirty, pending, error, saved: justSaved } }
}

function Field({ label, hint, optional = true, children }: { label: string; hint?: ReactNode; optional?: boolean; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <Row label={label} optional={optional} htmlFor={id} hint={hint}>
      {children(id)}
    </Row>
  )
}

// ---------- Página inicial ----------

type HomeState = Omit<HomePage, 'id' | 'coffeesPerWeek' | 'profilePicture'> & {
  coffeesPerWeek: string
  profilePicture: Asset | null
}

const TEXT_KEYS = [
  'heroTagline',
  'heroCardTitle',
  'heroCardBody',
  'heroStatus',
  'manifestoHeading',
  'manifestoBody',
  'servicesHeading',
  'specsHeading',
  'processHeading',
  'contactHeading',
  'contactBody',
  'contactEmail',
] as const

export function HomeEditor({ page }: { page: HomePage }) {
  const initial: HomeState = {
    ...Object.fromEntries(TEXT_KEYS.map((k) => [k, page[k] ?? ''])),
    coffeesPerWeek: page.coffeesPerWeek === null ? '' : String(page.coffeesPerWeek),
    services: page.services,
    specRows: page.specRows,
    processSteps: page.processSteps,
    profilePicture: page.profilePicture,
  } as HomeState
  const { state: s, set, submit, bar } = useEditor(initial, (st, saved) =>
    actions.saveHome({
      ...Object.fromEntries(TEXT_KEYS.map((k) => [k, st[k]])),
      coffeesPerWeek: st.coffeesPerWeek.trim() === '' ? null : Number(st.coffeesPerWeek),
      services: st.services,
      specRows: st.specRows,
      processSteps: st.processSteps,
      profilePicture: assetChange(saved.profilePicture, st.profilePicture),
    }),
  )
  const text = (key: (typeof TEXT_KEYS)[number], label: string, opts: { long?: boolean; hint?: ReactNode; type?: 'email' } = {}) => (
    <Field label={label} hint={opts.hint}>
      {(id) =>
        opts.long ? (
          <TextArea id={id} value={s[key] ?? ''} onChange={(v) => set({ [key]: v } as Partial<HomeState>)} rows={3} />
        ) : (
          <TextInput id={id} type={opts.type} value={s[key] ?? ''} onChange={(v) => set({ [key]: v } as Partial<HomeState>)} />
        )
      }
    </Field>
  )

  return (
    <form onSubmit={submit} className="grid gap-5">
      <p className="text-xs text-zinc-500">Campo vazio usa o texto padrão do site.</p>
      <FormSection title="Topo (hero)">
        {text('heroTagline', 'Frase principal')}
        <div className="grid gap-5 sm:grid-cols-2">
          {text('heroCardTitle', 'Título do cartão')}
          {text('heroStatus', 'Status', { hint: 'Ex.: Disponível para projetos' })}
        </div>
        {text('heroCardBody', 'Texto do cartão', { long: true })}
        <Row label="Foto de perfil" optional hint="Usada no perfil para os buscadores (Google).">
          <ImageField value={s.profilePicture} onChange={(profilePicture) => set({ profilePicture })} compact />
        </Row>
      </FormSection>

      <FormSection title="Sobre">
        {text('manifestoHeading', 'Título')}
        {text('manifestoBody', 'Texto', { long: true })}
      </FormSection>

      <FormSection title="Serviços" description="Seção “O que eu resolvo”.">
        {text('servicesHeading', 'Título da seção')}
        <ListEditor
          items={s.services}
          onChange={(services) => set({ services })}
          create={() => ({ title: '', body: '', tags: [] })}
          addLabel="Adicionar serviço"
        >
          {(item, update, i) => (
            <>
              <TextInput value={item.title} onChange={(title) => update({ title })} placeholder={`Serviço ${i + 1}`} />
              <TextArea value={item.body} onChange={(body) => update({ body })} rows={2} placeholder="Texto" />
              <LinesInput separator="comma" value={item.tags} onChange={(tags) => update({ tags })} placeholder="Tags, separadas por vírgula" />
            </>
          )}
        </ListEditor>
      </FormSection>

      <FormSection title="Ficha técnica">
        <div className="grid gap-5 sm:grid-cols-2">
          {text('specsHeading', 'Título da seção')}
          <Field label="Cafés por semana">
            {(id) => (
              <TextInput id={id} type="number" value={s.coffeesPerWeek} onChange={(coffeesPerWeek) => set({ coffeesPerWeek })} />
            )}
          </Field>
        </div>
        <p className="text-xs text-zinc-500">Anos de experiência, projetos e tecnologias são contados sozinhos. Aqui ficam as linhas extras.</p>
        <ListEditor
          items={s.specRows}
          onChange={(specRows) => set({ specRows })}
          create={() => ({ label: '', value: '' })}
          addLabel="Adicionar linha"
        >
          {(item, update) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <TextInput value={item.label} onChange={(label) => update({ label })} placeholder="Rótulo" />
              <TextInput value={item.value} onChange={(value) => update({ value })} placeholder="Valor" />
            </div>
          )}
        </ListEditor>
      </FormSection>

      <FormSection title="Como eu trabalho">
        {text('processHeading', 'Título da seção')}
        <ListEditor
          items={s.processSteps}
          onChange={(processSteps) => set({ processSteps })}
          create={() => ({ title: '', body: '' })}
          addLabel="Adicionar etapa"
        >
          {(item, update, i) => (
            <>
              <TextInput value={item.title} onChange={(title) => update({ title })} placeholder={`Etapa ${i + 1}`} />
              <TextArea value={item.body} onChange={(body) => update({ body })} rows={2} placeholder="Texto" />
            </>
          )}
        </ListEditor>
      </FormSection>

      <FormSection title="Contato">
        {text('contactHeading', 'Título')}
        {text('contactBody', 'Texto', { long: true })}
        {text('contactEmail', 'E-mail', { type: 'email' })}
      </FormSection>

      <SaveBar {...bar} />
    </form>
  )
}

// ---------- Currículo ----------

type ResumeState = Omit<Resume, 'id' | 'fullName' | 'location' | 'phone' | 'email'> & {
  fullName: string
  location: string
  phone: string
  email: string
}

export function ResumeEditor({ resume }: { resume: Resume }) {
  const [id, setId] = useState(resume.id ?? undefined)
  const { state: s, set, submit, bar } = useEditor<ResumeState>(
    {
      fullName: resume.fullName ?? '',
      location: resume.location ?? '',
      phone: resume.phone ?? '',
      email: resume.email ?? '',
      links: resume.links,
      objective: resume.objective,
      education: resume.education,
      skills: resume.skills,
      summary: resume.summary,
    },
    async (st) => {
      const r = await actions.saveResume(
        {
          ...st,
          objective: st.objective && !richTextIsEmpty(st.objective) ? st.objective : null,
          summary: st.summary && !richTextIsEmpty(st.summary) ? st.summary : null,
        },
        id,
      )
      if (r.ok) setId(r.data)
      return r
    },
  )
  const missing = s.fullName.trim() ? undefined : 'nome'

  return (
    <form onSubmit={submit} className="grid gap-5">
      <FormSection title="Cabeçalho">
        <Field label="Nome" optional={false}>
          {(fid) => <TextInput id={fid} value={s.fullName} onChange={(fullName) => set({ fullName })} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Cidade">{(fid) => <TextInput id={fid} value={s.location} onChange={(location) => set({ location })} />}</Field>
          <Field label="Telefone">{(fid) => <TextInput id={fid} type="tel" value={s.phone} onChange={(phone) => set({ phone })} />}</Field>
          <Field label="E-mail">{(fid) => <TextInput id={fid} type="email" value={s.email} onChange={(email) => set({ email })} />}</Field>
        </div>
        <Row label="Links" optional>
          <ListEditor items={s.links} onChange={(links) => set({ links })} create={() => ({ label: '', url: '' })} addLabel="Adicionar link">
            {(item, update) => (
              <div className="grid gap-2 sm:grid-cols-2">
                <TextInput value={item.label} onChange={(label) => update({ label })} placeholder="Texto (ex.: linkedin.com/in/…)" />
                <TextInput type="url" value={item.url} onChange={(url) => update({ url })} placeholder="https://" />
              </div>
            )}
          </ListEditor>
        </Row>
      </FormSection>

      <FormSection title="Objetivo profissional">
        <RichTextField value={s.objective} onChange={(objective) => set({ objective })} />
      </FormSection>

      <FormSection title="Formação">
        <ListEditor
          items={s.education}
          onChange={(education) => set({ education })}
          create={() => ({ course: '', institution: '', situation: '' })}
          addLabel="Adicionar formação"
        >
          {(item, update) => (
            <>
              <TextInput value={item.course} onChange={(course) => update({ course })} placeholder="Curso" />
              <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
                <TextInput value={item.institution} onChange={(institution) => update({ institution })} placeholder="Instituição" />
                <TextInput value={item.situation} onChange={(situation) => update({ situation })} placeholder="Situação (ex.: Cursando)" />
              </div>
            </>
          )}
        </ListEditor>
      </FormSection>

      <FormSection title="Principais competências">
        <Field label="Uma por linha">
          {(fid) => <LinesInput id={fid} value={s.skills} onChange={(skills) => set({ skills })} />}
        </Field>
      </FormSection>

      <FormSection title="Resumo profissional">
        <RichTextField value={s.summary} onChange={(summary) => set({ summary })} />
      </FormSection>

      <SaveBar {...bar} missing={missing} />
    </form>
  )
}
