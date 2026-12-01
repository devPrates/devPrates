// Leituras do painel do portfólio. Cada tela faz uma consulta só (o plano
// gratuito do Hygraph limita requisições) e confere o acesso antes.
import { cache } from 'react'
import { requireUser } from '@/app/lib/auth/require-user'
import { adminRequest } from './hygraph-admin'
import type { RichTextAST } from './rich-text'
import type {
  Asset,
  Course,
  Experience,
  HomePage,
  Project,
  ProjectCategory,
  Resume,
  Social,
  Technology,
} from './types'

const ASSET = 'id url fileName'
const TECH = 'id name iconSvg startDate'

const read = async <T>(query: string, variables?: Record<string, unknown>) => {
  await requireUser()
  return adminRequest<T>(query, variables)
}

const s = (v: string | null | undefined) => v ?? ''

export const getTechnologies = cache(async () => {
  const d = await read<{ technologies: Technology[] }>(
    `{ technologies(stage: DRAFT, first: 200, orderBy: name_ASC) { ${TECH} } }`,
  )
  return d.technologies.map((t) => ({ ...t, name: s(t.name) }))
})

export const getSocials = cache(async () => {
  const d = await read<{ socials: Social[] }>(`{ socials(stage: DRAFT, first: 100, orderBy: name_ASC) { id name url iconSvg } }`)
  return d.socials.map((x) => ({ ...x, name: s(x.name), url: s(x.url) }))
})

export const getCourses = cache(async () => {
  const d = await read<{ courses: Course[] }>(
    `{ courses(stage: DRAFT, first: 200, orderBy: completedAt_DESC) { id name credential completedAt } }`,
  )
  return d.courses.map((c) => ({ ...c, name: s(c.name) }))
})

type RawExperience = Omit<Experience, 'technologyIds' | 'description'> & {
  description: { raw: RichTextAST } | null
  technologies: { id: string }[]
}

const toExperience = (w: RawExperience): Experience => ({
  ...w,
  companyName: s(w.companyName),
  role: s(w.role),
  description: w.description?.raw ?? null,
  technologyIds: w.technologies.map((t) => t.id),
})

export const getExperiences = cache(async () => {
  const d = await read<{ workExperiences: RawExperience[]; technologies: Technology[] }>(`{
    workExperiences(stage: DRAFT, first: 100, orderBy: startDate_DESC) {
      id companyName companyUrl role startDate endDate
      description { raw } companyLogo { ${ASSET} } technologies { id }
    }
    technologies(stage: DRAFT, first: 200, orderBy: name_ASC) { ${TECH} }
  }`)
  return { experiences: d.workExperiences.map(toExperience), technologies: d.technologies }
})

// Experiência para o editor (ou null para uma nova) e as tecnologias para escolher.
export const getExperienceEditor = cache(async (id?: string) => {
  const d = await read<{ workExperience: RawExperience | null; technologies: Technology[] }>(
    `query($id: ID!, $skip: Boolean!) {
      workExperience(where: { id: $id }, stage: DRAFT) @skip(if: $skip) {
        id companyName companyUrl role startDate endDate
        description { raw } companyLogo { ${ASSET} } technologies { id }
      }
      technologies(stage: DRAFT, first: 200, orderBy: name_ASC) { ${TECH} }
    }`,
    { id: id ?? '', skip: !id },
  )
  return { experience: d.workExperience ? toExperience(d.workExperience) : null, technologies: d.technologies }
})

type RawProject =Omit<Project, 'technologyIds' | 'description' | 'sections'> & {
  description: { raw: RichTextAST } | null
  technologies: { id: string }[]
  sections: { title: string | null; image: Asset | null }[]
}

const PROJECT_FIELDS = `
  id title slug shortDescription category createdAt githubUrl liveProjectUrl
  description { raw } thumbnail { ${ASSET} } pageThumbnail { ${ASSET} }
  technologies { id } sections { title image { ${ASSET} } }
`

const toProject = (p: RawProject): Project => ({
  ...p,
  title: s(p.title),
  slug: s(p.slug),
  shortDescription: s(p.shortDescription),
  category: p.category as ProjectCategory | null,
  description: p.description?.raw ?? null,
  technologyIds: p.technologies.map((t) => t.id),
  sections: p.sections.map((x) => ({ title: s(x.title), image: x.image })),
})

export const getProjects = cache(async () => {
  const d = await read<{ projects: RawProject[] }>(
    `{ projects(stage: DRAFT, first: 100, orderBy: createdAt_DESC) { ${PROJECT_FIELDS} } }`,
  )
  return d.projects.map(toProject)
})

// Projeto para o editor (ou null para um novo) e as tecnologias para escolher.
export const getProjectEditor = cache(async (id?: string) => {
  const d = await read<{ project: RawProject | null; technologies: Technology[] }>(
    `query($id: ID!, $skip: Boolean!) {
      project(where: { id: $id }, stage: DRAFT) @skip(if: $skip) { ${PROJECT_FIELDS} }
      technologies(stage: DRAFT, first: 200, orderBy: name_ASC) { ${TECH} }
    }`,
    { id: id ?? '', skip: !id },
  )
  return { project: d.project ? toProject(d.project) : null, technologies: d.technologies }
})

type RawHome = Omit<HomePage, 'services'> & { services: (Omit<HomePage['services'][number], 'tags'> & { tags: string[] | null })[] }

export const getHomePage = cache(async () => {
  const d = await read<{ page: RawHome | null }>(`{
    page(where: { slug: "home" }, stage: DRAFT) {
      id heroTagline heroCardTitle heroCardBody heroStatus manifestoHeading manifestoBody
      servicesHeading specsHeading coffeesPerWeek processHeading contactHeading contactBody contactEmail
      services { title body tags } specRows { label value } processSteps { title body }
      profilePicture { ${ASSET} }
    }
  }`)
  if (!d.page) return null
  const p = d.page
  return {
    ...p,
    services: p.services.map((x) => ({ title: s(x.title), body: s(x.body), tags: x.tags ?? [] })),
    specRows: p.specRows.map((x) => ({ label: s(x.label), value: s(x.value) })),
    processSteps: p.processSteps.map((x) => ({ title: s(x.title), body: s(x.body) })),
  } satisfies HomePage
})

type RawResume = Omit<Resume, 'objective' | 'summary'> & {
  objective: { raw: RichTextAST } | null
  summary: { raw: RichTextAST } | null
}

export const getResume = cache(async (): Promise<Resume> => {
  const d = await read<{ resumes: RawResume[] }>(`{
    resumes(stage: DRAFT, first: 1) {
      id fullName location phone email skills
      links { label url } education { course institution situation }
      objective { raw } summary { raw }
    }
  }`)
  const r = d.resumes[0]
  if (!r)
    return { id: null, fullName: null, location: null, phone: null, email: null, links: [], objective: null, education: [], skills: [], summary: null }
  return {
    ...r,
    links: r.links.map((l) => ({ label: s(l.label), url: s(l.url) })),
    education: r.education.map((e) => ({ course: s(e.course), institution: s(e.institution), situation: s(e.situation) })),
    objective: r.objective?.raw ?? null,
    summary: r.summary?.raw ?? null,
  }
})

export const getOverview = cache(async () => {
  const d = await read<{
    projects: { aggregate: { count: number } }
    workExperiences: { aggregate: { count: number } }
    technologies: { aggregate: { count: number } }
    courses: { aggregate: { count: number } }
    socials: { aggregate: { count: number } }
  }>(`{
    projects: projectsConnection(stage: DRAFT) { aggregate { count } }
    workExperiences: workExperiencesConnection(stage: DRAFT) { aggregate { count } }
    technologies: technologiesConnection(stage: DRAFT) { aggregate { count } }
    courses: coursesConnection(stage: DRAFT) { aggregate { count } }
    socials: socialsConnection(stage: DRAFT) { aggregate { count } }
  }`)
  return {
    projects: d.projects.aggregate.count,
    experiences: d.workExperiences.aggregate.count,
    technologies: d.technologies.aggregate.count,
    courses: d.courses.aggregate.count,
    socials: d.socials.aggregate.count,
  }
})
