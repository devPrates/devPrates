import type { Metadata } from 'next'
import { LoadError, PageHeader } from '../_components/ui'
import { CoursesManager } from '../_forms/managers'
import { getCourses } from '../_lib/data'
import { load } from '../_lib/load'

export const metadata: Metadata = { title: 'Cursos' }

export default async function CoursesPage() {
  const r = await load(getCourses)
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader title="Cursos" description="Formações complementares do currículo, do mais recente para o mais antigo." />
      {r.ok ? <CoursesManager items={r.data} /> : <LoadError error={r.error} />}
    </div>
  )
}
