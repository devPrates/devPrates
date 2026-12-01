import type { RichTextContent } from '@graphcms/rich-text-types'
import { fetchHygraphQuery } from '@/app/utils/fetch-hygraoh-query'

// Dados do /curriculo: o modelo Resume (registro único), as experiências e os
// cursos, numa consulta só. Editados em /dashboard/portfolio/curriculo.

type Rich = { raw: RichTextContent } | null

export type ResumeData = {
  fullName: string
  location: string | null
  phone: string | null
  email: string | null
  links: { label: string; url: string }[]
  objective: Rich
  education: { course: string; institution: string | null; situation: string | null }[]
  skills: string[]
  summary: Rich
  experiences: { role: string; companyName: string; startDate: string | null; endDate: string | null; description: Rich }[]
  courses: { name: string; completedAt: string | null }[]
}

type Query = {
  resumes: Omit<ResumeData, 'experiences' | 'courses'>[]
  workExperiences: ResumeData['experiences']
  courses: ResumeData['courses']
}

const QUERY = `{
  resumes(first: 1) {
    fullName location phone email skills
    links { label url } education { course institution situation }
    objective { raw } summary { raw }
  }
  workExperiences(orderBy: startDate_DESC, first: 50) { role companyName startDate endDate description { raw } }
  courses(orderBy: completedAt_DESC, first: 100) { name completedAt }
}`

const p = (...children: { text: string; bold?: boolean }[]) => ({ raw: { children: [{ type: 'paragraph', children }] } as RichTextContent })

// Se o Hygraph falhar (ou o currículo ainda não existir), o essencial continua no ar.
const FALLBACK: ResumeData = {
  fullName: 'Gabriel Prates Bitencourt',
  location: 'Naviraí – MS',
  phone: null,
  email: 'devprates@gmail.com',
  links: [
    { label: 'linkedin.com/in/devprates', url: 'https://www.linkedin.com/in/devprates' },
    { label: 'devprates.vercel.app', url: 'https://devprates.vercel.app' },
  ],
  objective: p({ text: 'Atuar como ' }, { text: 'Programador e Analista de Dados', bold: true }, { text: '.' }),
  education: [
    {
      course: 'Análise e Desenvolvimento de Sistemas',
      institution: 'Instituto Federal de Ciência e Tecnologia do Mato Grosso do Sul (IFMS) – Naviraí',
      situation: 'Cursando',
    },
  ],
  skills: [],
  summary: null,
  experiences: [],
  courses: [],
}

// O editor do Hygraph costuma deixar um parágrafo vazio no fim.
type Block = { type?: string; children?: { text?: string }[] }
function trim(rich: Rich): Rich {
  if (!rich) return null
  const raw = rich.raw
  const blocks = [...((Array.isArray(raw) ? raw : raw.children) as Block[])]
  const empty = (b: Block) => b.type === 'paragraph' && !(b.children ?? []).some((c) => c.text?.trim())
  while (blocks.length && empty(blocks[blocks.length - 1])) blocks.pop()
  return blocks.length ? { raw: { children: blocks } as RichTextContent } : null
}

export async function getResume(): Promise<ResumeData> {
  try {
    const d = await fetchHygraphQuery<Query>(QUERY, 60 * 60 * 24)
    const experiences = d.workExperiences.map((e) => ({ ...e, description: trim(e.description) }))
    const r = d.resumes[0]
    if (!r) return { ...FALLBACK, experiences, courses: d.courses }
    return {
      ...r,
      fullName: r.fullName || FALLBACK.fullName,
      objective: trim(r.objective),
      summary: trim(r.summary),
      experiences,
      courses: d.courses,
    }
  } catch (error) {
    console.error('[curriculo] Hygraph indisponível, usando o conteúdo de reserva', error)
    return FALLBACK
  }
}
