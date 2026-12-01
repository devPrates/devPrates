import { HiArrowNarrowLeft } from 'react-icons/hi'
import { Link } from '@/app/components/link'
import { baseOpenGraph } from '@/app/lib/site'
import type { Metadata } from 'next'
import { getResume } from './get-resume'
import { ResumeRichText } from './resume-rich-text'

const description =
  'Currículo de Gabriel Prates Bitencourt: objetivo profissional, experiências, formação e competências.'

export const metadata: Metadata = {
  title: 'Currículo',
  description,
  alternates: { canonical: '/curriculo' },
  openGraph: {
    ...baseOpenGraph,
    type: 'profile',
    title: 'Currículo | Gabriel Prates',
    description,
    url: '/curriculo',
  },
}

// Mês e ano em minúsculas, como no currículo impresso: "jun 2025".
const monthYear = (d: string) =>
  new Date(`${d}T12:00:00`)
    .toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
    .replace('. de ', ' ')
    .replace(' de ', ' ')

const period = (start: string | null, end: string | null) =>
  start ? `${monthYear(start)} – ${end ? monthYear(end) : 'atual'}` : ''

// Conteúdo editado em /dashboard/portfolio (Currículo, Experiências e Cursos).
export default async function Curriculo() {
  const r = await getResume()
  const contacts = [
    r.location && <p key="location">{r.location}</p>,
    r.phone && <p key="phone">{r.phone}</p>,
    r.email && (
      <a key="email" href={`mailto:${r.email}`} className="underline">
        {r.email}
      </a>
    ),
    ...r.links.map((l) => (
      <a key={l.url} href={l.url} className="underline" target="_blank" rel="noreferrer">
        {l.label}
      </a>
    )),
  ].filter(Boolean)

  return (
    <>
      <section className="w-full bg-hero-image flex flex-col pb-10 sm:pb-32 ">
        <div className="container mt-32">
          <Link href="/" className="inline-flex text-sm mb-2">
            <HiArrowNarrowLeft />
            Voltar para a Home
          </Link>
          <div className="bg-white text-black px-16 py-20">
            <h1 className="text-4xl font-semibold">{r.fullName}</h1>
            <div className="flex flex-wrap gap-2 text-sm mt-2">
              {contacts.map((c, i) => (
                <span key={i} className="contents">
                  {i > 0 && <span>|</span>}
                  {c}
                </span>
              ))}
            </div>

            {r.objective && (
              <>
                <h2 className="text-2xl mt-10 font-semibold">Objetivo Profissional</h2>
                <div className="mt-1">
                  <ResumeRichText content={r.objective.raw} />
                </div>
              </>
            )}

            {r.experiences.length > 0 && (
              <>
                <h2 className="text-2xl mt-10 font-semibold mb-3">Experiência</h2>
                {r.experiences.map((e, i) => (
                  <div key={i} className={i > 0 ? 'mt-5' : undefined}>
                    <span className="text-sm text-gray-600">{period(e.startDate, e.endDate)}</span>
                    <h3 className="font-semibold">
                      {e.role} | {e.companyName}
                    </h3>
                    {e.description && <ResumeRichText content={e.description.raw} activities />}
                  </div>
                ))}
              </>
            )}

            {r.education.length > 0 && (
              <>
                <h2 className="text-2xl mt-10 font-semibold">Formação</h2>
                <ul className="list-disc list-inside">
                  {r.education.map((e, i) => (
                    <li key={i} className="ml-4">
                      <strong>{e.course}</strong>
                      {e.institution && <> - {e.institution}</>}
                      {e.situation && (
                        <>
                          {' '}
                          | <em>{e.situation}</em>
                        </>
                      )}
                      .
                    </li>
                  ))}
                </ul>
              </>
            )}

            {r.courses.length > 0 && (
              <>
                <h2 className="text-2xl mt-10 font-semibold">Formações Complementares</h2>
                <ul className="list-disc list-inside">
                  {r.courses.map((c, i) => (
                    <li key={i} className="ml-4">
                      <strong>{c.name.replace(/^Formação em /i, '')}</strong>
                      {c.completedAt && <> – {monthYear(c.completedAt)}</>}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {r.skills.length > 0 && (
              <>
                <h2 className="text-2xl mt-10 font-semibold">Principais Competências</h2>
                <ul className="list-disc list-inside">
                  {r.skills.map((skill) => (
                    <li key={skill} className="ml-4">
                      {skill}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {r.summary && (
              <>
                <h2 className="text-2xl mt-10 font-semibold">Resumo Profissional</h2>
                <div className="mt-1">
                  <ResumeRichText content={r.summary.raw} />
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
