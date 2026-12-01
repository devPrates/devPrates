import type { Metadata } from 'next'
import { LoadError, PageHeader } from '../_components/ui'
import { SocialsManager } from '../_forms/managers'
import { getSocials } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Redes sociais' }

export default async function SocialsPage() {
  const r = await load(getSocials)
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader title="Redes sociais" description="Links do rodapé do site (e do perfil para os buscadores)." />
      {r.ok ? <SocialsManager items={r.data} /> : <LoadError error={r.error} />}
    </div>
  )
}
