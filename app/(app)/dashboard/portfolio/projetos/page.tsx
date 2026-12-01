import { ImageOff, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '../../../_components/ui'
import { EmptyState, LoadError, PageHeader } from '../_components/ui'
import { getProjects } from '../_lib/data'
import { load } from '../_lib/load'
import { PROJECT_CATEGORIES } from '../_lib/types'

export const metadata: Metadata = { title: 'Projetos' }

const categoryName = (id: string | null) => PROJECT_CATEGORIES.find((c) => c.id === id)?.name

export default async function ProjectsPage() {
  const r = await load(getProjects)
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader
        title="Projetos"
        description="Do mais novo para o mais antigo, como no site. A home mostra os 6 mais recentes."
        actions={
          <Link
            href="/dashboard/portfolio/projetos/novo"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-3 text-[13px] font-medium text-zinc-900 transition-colors hover:bg-white"
          >
            <Plus className="size-3.5" />
            Novo projeto
          </Link>
        }
      />
      {!r.ok ? (
        <LoadError error={r.error} />
      ) : r.data.length === 0 ? (
        <EmptyState>Nenhum projeto cadastrado.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {r.data.map((p) => (
            <Link key={p.id} href={`/dashboard/portfolio/projetos/${p.id}`} className="group">
              <Card className="h-full overflow-hidden transition-colors group-hover:border-zinc-700">
                <div className="flex aspect-video items-center justify-center bg-zinc-950">
                  {p.thumbnail ? (
                    <img src={p.thumbnail.url} alt="" className="size-full object-cover" />
                  ) : (
                    <ImageOff className="size-6 text-zinc-700" strokeWidth={1.5} />
                  )}
                </div>
                <div className="grid gap-1 p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    {categoryName(p.category) ?? 'Sem categoria'}
                  </p>
                  <p className="font-medium text-zinc-100">{p.title || 'Sem título'}</p>
                  {p.shortDescription && <p className="line-clamp-2 text-xs text-zinc-500">{p.shortDescription}</p>}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
