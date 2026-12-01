// Validação do que os formulários do portfólio mandam. Roda no servidor (nas
// actions); textos vazios viram null para limpar o campo no Hygraph.
import { z } from 'zod'
import { normalizeSvg } from '@/app/lib/svg'

const text = (label: string, max = 200) =>
  z.string().trim().min(1, `Preencha ${label}.`).max(max, `${label[0].toUpperCase()}${label.slice(1)} está longo demais.`)

const optText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max, 'Texto longo demais.')
    .nullish()
    .transform((v) => v || null)

// Links aceitos: http(s), e-mail e telefone (WhatsApp usa https://wa.me).
const URL_RE = /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s()-]+)$/i
const optUrl = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null)
  .refine((v) => v === null || URL_RE.test(v), 'Link inválido. Comece com https://, mailto: ou tel:.')

const reqUrl = (label: string) => text(label, 500).refine((v) => URL_RE.test(v), 'Link inválido. Comece com https://, mailto: ou tel:.')

const optDate = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Data inválida.')

export const idSchema = z.string().trim().min(1).max(64).regex(/^[a-z0-9]+$/i, 'Id inválido.')

// id de asset novo, null para remover, undefined para manter.
const assetChange = idSchema.nullish()

const optSvg = z
  .string()
  .nullish()
  .transform((v, ctx) => {
    if (!v?.trim()) return null
    const r = normalizeSvg(v)
    if (!r.ok) {
      ctx.addIssue({ code: 'custom', message: r.error })
      return z.NEVER
    }
    return r.svg
  })

// RichText do Hygraph (AST). A estrutura vem do conversor do editor; aqui só
// limita o tamanho.
const richText = z
  .object({ children: z.array(z.record(z.string(), z.unknown())).max(500) })
  .nullish()
  .transform((v) => v ?? null)
  .refine((v) => !v || JSON.stringify(v).length < 200_000, 'Texto longo demais.')

const ids = z.array(idSchema).max(100).default([])

export const technologySchema = z.object({
  name: text('o nome', 60),
  iconSvg: optSvg,
  startDate: optDate,
})

export const socialSchema = z.object({
  name: text('o nome', 60),
  url: reqUrl('o link'),
  iconSvg: optSvg,
})

export const courseSchema = z.object({
  name: text('o nome', 150),
  credential: optUrl,
  completedAt: optDate,
})

export const experienceSchema = z
  .object({
    companyName: text('a empresa', 120),
    companyUrl: optUrl,
    role: text('o cargo', 120),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Preencha o início.'),
    endDate: optDate,
    description: richText,
    technologyIds: ids,
    companyLogo: assetChange,
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { message: 'O fim é antes do início.', path: ['endDate'] })

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const projectSchema = z.object({
  title: text('o título', 150),
  slug: text('o endereço', 100).refine((v) => SLUG_RE.test(v), 'Endereço só com letras minúsculas, números e hífen.'),
  shortDescription: optText(400),
  category: z.enum(['SISTEMA_WEB', 'SITE', 'ENSINO']).nullish().transform((v) => v ?? null),
  description: richText,
  githubUrl: optUrl,
  liveProjectUrl: optUrl,
  technologyIds: ids,
  thumbnail: assetChange,
  pageThumbnail: assetChange,
  sections: z
    .array(z.object({ title: optText(150), imageId: idSchema.nullish().transform((v) => v ?? null) }))
    .max(30)
    .default([]),
})

const item = <S extends z.ZodRawShape>(shape: S) => z.array(z.object(shape)).max(30).default([])

export const homeSchema = z.object({
  heroTagline: optText(300),
  heroCardTitle: optText(200),
  heroCardBody: optText(1000),
  heroStatus: optText(200),
  manifestoHeading: optText(300),
  manifestoBody: optText(3000),
  servicesHeading: optText(300),
  specsHeading: optText(300),
  coffeesPerWeek: z.number({ message: 'Cafés por semana precisa ser um número.' }).int('Cafés por semana precisa ser um número inteiro.').min(0).max(1000).nullish().transform((v) => v ?? null),
  processHeading: optText(300),
  contactHeading: optText(300),
  contactBody: optText(1000),
  contactEmail: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v || null)
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail inválido.'),
  services: item({ title: text('o título do serviço', 150), body: optText(1000), tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]) }),
  specRows: item({ label: text('o rótulo da ficha', 100), value: optText(200) }),
  processSteps: item({ title: text('o título da etapa', 150), body: optText(1000) }),
  profilePicture: assetChange,
})

export const resumeSchema = z.object({
  fullName: text('o nome', 150),
  location: optText(200),
  phone: optText(40),
  email: optText(200),
  links: item({ label: text('o texto do link', 100), url: reqUrl('o link') }),
  objective: richText,
  education: item({ course: text('o curso', 200), institution: optText(300), situation: optText(100) }),
  skills: z.array(z.string().trim().min(1).max(200)).max(40).default([]),
  summary: richText,
})

export const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  size: z.number().int().positive().max(10 * 1024 * 1024, 'A imagem passa de 10 MB.'),
  type: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml'], {
    message: 'Envie uma imagem PNG, JPG, WebP, GIF, AVIF ou SVG.',
  }),
})
