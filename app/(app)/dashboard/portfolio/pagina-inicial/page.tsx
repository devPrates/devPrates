import type { Metadata } from 'next'
import { EmptyState, LoadError, PageHeader } from '../_components/ui'
import { HomeEditor } from '../_forms/page-editors'
import { getHomePage } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Página inicial' }

export default async function HomePageEditor() {
  const r = await load(getHomePage)
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader
        title="Página inicial"
        description="Textos da home, na ordem em que aparecem. Projetos, experiências e tecnologias têm telas próprias."
      />
      {!r.ok ? (
        <LoadError error={r.error} />
      ) : r.data ? (
        <HomeEditor page={r.data} />
      ) : (
        <EmptyState>A página com slug “home” não existe no Hygraph.</EmptyState>
      )}
    </div>
  )
}
