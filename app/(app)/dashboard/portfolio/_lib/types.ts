// Tipos do conteúdo do portfólio como o painel usa. Espelham os modelos do
// Hygraph (Page "home", Project, WorkExperience, Technology, Course, Social,
// Resume); campos vazios no Hygraph chegam como null.
import type { RichTextAST } from './rich-text'

export type Asset = { id: string; url: string; fileName: string }

export type Technology = { id: string; name: string; iconSvg: string | null; startDate: string | null }

export type Social = { id: string; name: string; url: string; iconSvg: string | null }

export type Course = { id: string; name: string; credential: string | null; completedAt: string | null }

export type Experience = {
  id: string
  companyName: string
  companyUrl: string | null
  role: string
  startDate: string | null
  endDate: string | null
  description: RichTextAST | null
  companyLogo: Asset | null
  technologyIds: string[]
}

export const PROJECT_CATEGORIES = [
  { id: 'SISTEMA_WEB', name: 'Sistema web' },
  { id: 'SITE', name: 'Site' },
  { id: 'ENSINO', name: 'Ensino' },
] as const
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number]['id']

export type ProjectSection = { title: string; image: Asset | null }

export type Project = {
  id: string
  title: string
  slug: string
  shortDescription: string
  category: ProjectCategory | null
  description: RichTextAST | null
  githubUrl: string | null
  liveProjectUrl: string | null
  thumbnail: Asset | null
  pageThumbnail: Asset | null
  sections: ProjectSection[]
  technologyIds: string[]
  createdAt: string
}

export type HomeService = { title: string; body: string; tags: string[] }
export type HomeSpecRow = { label: string; value: string }
export type HomeProcessStep = { title: string; body: string }

export type HomePage = {
  id: string
  heroTagline: string | null
  heroCardTitle: string | null
  heroCardBody: string | null
  heroStatus: string | null
  manifestoHeading: string | null
  manifestoBody: string | null
  servicesHeading: string | null
  specsHeading: string | null
  coffeesPerWeek: number | null
  processHeading: string | null
  contactHeading: string | null
  contactBody: string | null
  contactEmail: string | null
  services: HomeService[]
  specRows: HomeSpecRow[]
  processSteps: HomeProcessStep[]
  profilePicture: Asset | null
}

export type ResumeLink = { label: string; url: string }
export type ResumeEducation = { course: string; institution: string; situation: string }

export type Resume = {
  id: string | null
  fullName: string | null
  location: string | null
  phone: string | null
  email: string | null
  links: ResumeLink[]
  objective: RichTextAST | null
  education: ResumeEducation[]
  skills: string[]
  summary: RichTextAST | null
}

// Troca de imagem num formulário: id do asset novo, null remove, undefined
// mantém a atual.
export type AssetChange = string | null | undefined
