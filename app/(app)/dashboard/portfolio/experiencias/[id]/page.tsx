import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LoadError, PageHeader } from '../../_components/ui'
import { ExperienceEditor } from '../../_forms/experience-editor'
import { getExperienceEditor } from '../../_lib/data'
import { load } from '../../_lib/load'

type Params = Promise<{ id: string }>

// "nova" abre o cadastro vazio; qualquer outro valor é o id da experiência.
const idOf = (id: string) => (id === 'nova' ? undefined : id)

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params
  return { title: idOf(id) ? 'Editar experiência' : 'Nova experiência' }
}

export default async function ExperienceEditorPage({ params }: { params: Params }) {
  const { id } = await params
  if (id !== 'nova' && !/^[a-z0-9]+$/i.test(id)) notFound()
  const r = await load(() => getExperienceEditor(idOf(id)))
  if (r.ok && idOf(id) && !r.data.experience) notFound()
  const e = r.ok ? r.data.experience : null
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Link href="/dashboard/portfolio/experiencias" className="flex w-fit items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300">
        <ArrowLeft className="size-3" /> Todas as experiências
      </Link>
      <PageHeader title={e ? `${e.role} · ${e.companyName}` : 'Nova experiência'} />
      {r.ok ? (
        // key: depois de cadastrar, a rota muda para o id e o editor recomeça do salvo.
        <ExperienceEditor key={id} experience={r.data.experience} technologies={r.data.technologies} />
      ) : (
        <LoadError error={r.error} />
      )}
    </div>
  )
}
