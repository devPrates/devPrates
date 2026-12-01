'use client'

// Editor de projeto em página inteira: textos, capa, seções com imagem e
// tecnologias. Salvar já publica; projeto novo vira a página de edição dele.
import { ExternalLink, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useId, useState, useTransition } from 'react'
import { ChoicePicker, Row, TextArea, TextInput } from '../../../_components/forms'
import * as actions from '../_actions'
import { richTextIsEmpty } from '../_lib/rich-text'
import { type Asset, PROJECT_CATEGORIES, type Project, type ProjectCategory, type Technology } from '../_lib/types'
import { FormSection } from '../_components/ui'
import { assetChange, ImageField, ListEditor, SaveBar, TechPicker, useUnsavedWarning } from './fields'
import { slugify, slugTyping } from './format'
import { RichTextField } from './rich-text-field'
import { ConfirmDelete } from './shell'

const LIST = '/dashboard/portfolio/projetos'

type State = {
  title: string
  slug: string
  shortDescription: string
  category: ProjectCategory | ''
  description: Project['description']
  githubUrl: string
  liveProjectUrl: string
  technologyIds: string[]
  thumbnail: Asset | null
  pageThumbnail: Asset | null
  sections: { title: string; image: Asset | null }[]
}

const stateOf = (p: Project | null): State => ({
  title: p?.title ?? '',
  slug: p?.slug ?? '',
  shortDescription: p?.shortDescription ?? '',
  category: p?.category ?? '',
  description: p?.description ?? null,
  githubUrl: p?.githubUrl ?? '',
  liveProjectUrl: p?.liveProjectUrl ?? '',
  technologyIds: p?.technologyIds ?? [],
  thumbnail: p?.thumbnail ?? null,
  pageThumbnail: p?.pageThumbnail ?? null,
  sections: p?.sections ?? [],
})

export function ProjectEditor({ project, technologies }: { project: Project | null; technologies: Technology[] }) {
  const router = useRouter()
  const ids = { title: useId(), slug: useId(), short: useId(), desc: useId(), live: useId(), github: useId() }
  const [saved, setSaved] = useState(() => stateOf(project))
  const [s, setS] = useState(saved)
  const [slugTouched, setSlugTouched] = useState(!!project)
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

  const missing = [!s.title.trim() && 'título', !s.slug && 'endereço'].filter(Boolean).join(', ')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!dirty || missing || pending) return
    setError('')
    start(async () => {
      try {
        const r = await actions.saveProject(
          {
            title: s.title,
            slug: s.slug,
            shortDescription: s.shortDescription,
            category: s.category || null,
            description: s.description && !richTextIsEmpty(s.description) ? s.description : null,
            githubUrl: s.githubUrl,
            liveProjectUrl: s.liveProjectUrl,
            technologyIds: s.technologyIds,
            thumbnail: assetChange(saved.thumbnail, s.thumbnail),
            pageThumbnail: assetChange(saved.pageThumbnail, s.pageThumbnail),
            sections: s.sections.map((x) => ({ title: x.title, imageId: x.image?.id ?? null })),
          },
          project?.id,
        )
        if (!r.ok) return setError(r.error)
        setSaved(s)
        setJustSaved(true)
        if (!project) router.replace(`${LIST}/${r.data}`)
      } catch {
        setError('Sem resposta do servidor. Confira se salvou antes de tentar de novo.')
      }
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <FormSection title="Projeto">
        <Row label="Título" htmlFor={ids.title}>
          <TextInput
            id={ids.title}
            value={s.title}
            onChange={(title) => set(slugTouched ? { title } : { title, slug: slugify(title) })}
            maxLength={150}
          />
        </Row>
        <Row
          label="Endereço"
          htmlFor={ids.slug}
          hint={
            <>
              devprates.vercel.app/projects/<strong className="font-medium text-zinc-300">{s.slug || '…'}</strong>
              {project && s.slug !== saved.slug && ' · Mudar o endereço quebra links antigos para este projeto.'}
            </>
          }
        >
          <TextInput
            id={ids.slug}
            value={s.slug}
            onChange={(v) => {
              setSlugTouched(true)
              set({ slug: slugTyping(v) })
            }}
            onBlur={() => set({ slug: slugify(s.slug) })}
            maxLength={100}
          />
        </Row>
        <Row label="Categoria" optional>
          <ChoicePicker<ProjectCategory | ''>
            options={[...PROJECT_CATEGORIES, { id: '', name: 'Sem categoria' }]}
            value={s.category}
            onChange={(category) => set({ category })}
          />
        </Row>
        <Row label="Resumo" optional htmlFor={ids.short} hint="Uma ou duas frases. Aparece no card do projeto.">
          <TextArea id={ids.short} value={s.shortDescription} onChange={(shortDescription) => set({ shortDescription })} rows={2} />
        </Row>
        <Row label="Descrição" optional htmlFor={ids.desc} hint="Texto completo da página do projeto.">
          <RichTextField id={ids.desc} value={s.description} onChange={(description) => set({ description })} />
        </Row>
        <div className="grid gap-5 sm:grid-cols-2">
          <Row label="Projeto no ar" optional htmlFor={ids.live}>
            <TextInput id={ids.live} type="url" value={s.liveProjectUrl} onChange={(liveProjectUrl) => set({ liveProjectUrl })} placeholder="https://" />
          </Row>
          <Row label="Código (GitHub)" optional htmlFor={ids.github}>
            <TextInput id={ids.github} type="url" value={s.githubUrl} onChange={(githubUrl) => set({ githubUrl })} placeholder="https://github.com/…" />
          </Row>
        </div>
      </FormSection>

      <FormSection title="Imagens">
        <Row label="Capa do card" optional hint="Usada na lista de projetos e na home.">
          <ImageField value={s.thumbnail} onChange={(thumbnail) => set({ thumbnail })} />
        </Row>
        <Row label="Capa da página" optional hint="Topo da página do projeto. Sem ela, usa a capa do card.">
          <ImageField value={s.pageThumbnail} onChange={(pageThumbnail) => set({ pageThumbnail })} />
        </Row>
      </FormSection>

      <FormSection title="Seções" description="Telas ou partes do projeto, cada uma com título e imagem, na ordem da página.">
        <ListEditor
          items={s.sections}
          onChange={(sections) => set({ sections })}
          create={() => ({ title: '', image: null })}
          addLabel="Adicionar seção"
        >
          {(item, update, i) => (
            <>
              <TextInput value={item.title} onChange={(title) => update({ title })} placeholder={`Título da seção ${i + 1}`} maxLength={150} />
              <ImageField value={item.image} onChange={(image) => update({ image })} />
            </>
          )}
        </ListEditor>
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
        label={project ? 'Salvar e publicar' : 'Criar e publicar'}
        extra={
          project && (
            <>
              <Link
                href={`/projects/${saved.slug}`}
                target="_blank"
                className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-zinc-400 hover:text-zinc-200"
              >
                Ver no site <ExternalLink className="size-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setDeleting(true)}
                aria-label="Excluir projeto"
                title="Excluir projeto"
                className="inline-flex size-9 items-center justify-center rounded-md border border-zinc-800 text-zinc-400 transition-colors hover:border-red-900 hover:text-red-300"
              >
                <Trash2 className="size-4" />
              </button>
            </>
          )
        }
      />
      {project && (
        <ConfirmDelete
          target={deleting ? { model: 'Project', id: project.id, name: saved.title || 'este projeto' } : null}
          onClose={() => setDeleting(false)}
          onDone={() => router.push(LIST)}
        />
      )}
    </form>
  )
}
