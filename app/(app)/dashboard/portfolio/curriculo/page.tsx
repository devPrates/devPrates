import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { LoadError, PageHeader } from '../_components/ui'
import { ResumeEditor } from '../_forms/page-editors'
import { getResume } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Currículo' }

const link = 'inline-flex items-center gap-1 text-zinc-300 underline decoration-zinc-700 underline-offset-2 hover:text-white'

export default async function ResumePage() {
  const r = await load(getResume)
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader
        title="Currículo"
        description={
          <>
            Textos do <Link href="/curriculo" target="_blank" className={link}>/curriculo<ArrowUpRight className="size-3" /></Link>. A
            experiência vem de <Link href="/dashboard/portfolio/experiencias" className={link}>Experiências</Link> e as formações
            complementares, de <Link href="/dashboard/portfolio/cursos" className={link}>Cursos</Link>.
          </>
        }
      />
      {r.ok ? <ResumeEditor resume={r.data} /> : <LoadError error={r.error} />}
    </div>
  )
}
