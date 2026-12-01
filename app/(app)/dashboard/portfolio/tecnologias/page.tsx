import type { Metadata } from 'next'
import { LoadError, PageHeader } from '../_components/ui'
import { TechnologiesManager } from '../_forms/managers'
import { getTechnologies } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Tecnologias' }

export default async function TechnologiesPage() {
  const r = await load(getTechnologies)
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader
        title="Tecnologias"
        description="O que você usa. Aparecem nos projetos e experiências, e a quantidade entra nos números da home."
      />
      {r.ok ? <TechnologiesManager items={r.data} /> : <LoadError error={r.error} />}
    </div>
  )
}
