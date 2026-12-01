import { ChevronRight, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '../../../_components/ui'
import { EmptyState, LoadError, PageHeader } from '../_components/ui'
import { SvgIcon } from '../_forms/fields'
import { period } from '../_forms/format'
import { getExperiences } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Experiências' }

const BASE = '/dashboard/portfolio/experiencias'

export default async function ExperiencesPage() {
  const r = await load(getExperiences)
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader
        title="Experiências"
        description="Onde você trabalhou. A home mostra o primeiro parágrafo de cada uma; o currículo mostra tudo."
        actions={
          <Link
            href={`${BASE}/nova`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-3 text-[13px] font-medium text-zinc-900 transition-colors hover:bg-white"
          >
            <Plus className="size-3.5" />
            Nova experiência
          </Link>
        }
      />
      {!r.ok ? (
        <LoadError error={r.error} />
      ) : r.data.experiences.length === 0 ? (
        <EmptyState>Nenhuma experiência cadastrada.</EmptyState>
      ) : (
        <Card className="divide-y divide-zinc-800/70">
          {r.data.experiences.map((e) => {
            const techs = e.technologyIds.map((id) => r.data.technologies.find((t) => t.id === id)?.name).filter(Boolean)
            return (
              <Link key={e.id} href={`${BASE}/${e.id}`} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                {e.companyLogo ? (
                  <img src={e.companyLogo.url} alt="" className="size-10 shrink-0 rounded-md bg-white object-contain p-0.5" />
                ) : (
                  <SvgIcon svg={null} name={e.companyName} className="size-10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-200">
                    {e.role} <span className="font-normal text-zinc-500">· {e.companyName}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">{period(e.startDate, e.endDate)}</p>
                  {techs.length > 0 && <p className="mt-1 truncate text-xs text-zinc-600">{techs.join(' · ')}</p>}
                </div>
                <ChevronRight className="mt-2.5 size-4 shrink-0 text-zinc-600" />
              </Link>
            )
          })}
        </Card>
      )}
    </div>
  )
}
