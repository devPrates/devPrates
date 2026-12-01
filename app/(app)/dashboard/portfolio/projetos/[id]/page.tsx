import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LoadError, PageHeader } from '../../_components/ui'
import { ProjectEditor } from '../../_forms/project-editor'
import { getProjectEditor } from '../../_lib/data'
import { load } from '../../_lib/load'

type Params = Promise<{ id: string }>

// "novo" abre o editor vazio; qualquer outro valor é o id do projeto.
const idOf = (id: string) => (id === 'novo' ? undefined : id)

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params
  return { title: idOf(id) ? 'Editar projeto' : 'Novo projeto' }
}

export default async function ProjectEditorPage({ params }: { params: Params }) {
  const { id } = await params
  if (id !== 'novo' && !/^[a-z0-9]+$/i.test(id)) notFound()
  const r = await load(() => getProjectEditor(idOf(id)))
  if (r.ok && idOf(id) && !r.data.project) notFound()
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Link href="/dashboard/portfolio/projetos" className="flex w-fit items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300">
        <ArrowLeft className="size-3" /> Todos os projetos
      </Link>
      <PageHeader title={r.ok && r.data.project ? r.data.project.title || 'Projeto sem título' : 'Novo projeto'} />
      {r.ok ? (
        // key: depois de criar, a rota muda para o id e o editor recomeça do salvo.
        <ProjectEditor key={id} project={r.data.project} technologies={r.data.technologies} />
      ) : (
        <LoadError error={r.error} />
      )}
    </div>
  )
}
