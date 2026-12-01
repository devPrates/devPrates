'use server'

// Server Actions do portfólio. Cada uma confere o acesso (o layout não protege
// actions), valida, grava e publica no Hygraph, e atualiza o cache do site
// (tag 'hygraph', a mesma do webhook) para a mudança aparecer na hora.
import { revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'
import { currentUser } from '@/app/lib/auth/require-user'
import { HygraphError } from '@/app/utils/fetch-hygraoh-query'
import * as content from '../_lib/content'
import { adminRequest } from '../_lib/hygraph-admin'
import * as schemas from '../_lib/schemas'
import type { Asset } from '../_lib/types'

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

class UserError extends Error {}

function messageOf(error: unknown): string {
  if (error instanceof UserError || error instanceof content.NotFound) return error.message
  console.error('[portfolio]', error)
  if (error instanceof HygraphError && /too many|concurrent|rate/i.test(error.message))
    return 'O Hygraph está recebendo pedidos demais agora. Espere alguns segundos e tente de novo.'
  return 'Não foi possível salvar no Hygraph. Tente de novo.'
}

async function run<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<T>,
  { site = true }: { site?: boolean } = {},
): Promise<ActionResult<T>> {
  let data: T
  try {
    if (!(await currentUser())) return { ok: false, error: 'Sua sessão expirou. Entre de novo.' }
    const parsed = schema.safeParse(input)
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Confira os campos.' }
    data = await work(parsed.data)
  } catch (error) {
    return { ok: false, error: messageOf(error) }
  }
  if (site) updateTag('hygraph')
  revalidatePath('/dashboard/portfolio', 'layout')
  return { ok: true, data }
}

const withId = <S extends z.ZodType>(data: S) => z.object({ id: schemas.idSchema.optional(), data })
const idOnly = z.object({ id: schemas.idSchema })

// ---------- Cadastros simples ----------

export async function saveTechnology(data: unknown, id?: string) {
  return run(withId(schemas.technologySchema), { id, data }, (v) => content.save('Technology', content.technologyInput(v.data), v.id))
}

export async function saveSocial(data: unknown, id?: string) {
  return run(withId(schemas.socialSchema), { id, data }, async (v) => {
    const saved = await content.save('Social', content.socialInput(v.data), v.id)
    // O site lê as redes pela página inicial: uma rede nova já entra nela.
    if (!v.id) await linkSocialToHome(saved)
    return saved
  })
}

async function linkSocialToHome(socialId: string) {
  const home = await homeId()
  if (!home) return
  await content.save('Page', { socials: { connect: [{ id: socialId }] } }, home)
}

export async function saveCourse(data: unknown, id?: string) {
  return run(withId(schemas.courseSchema), { id, data }, (v) => content.save('Course', content.courseInput(v.data), v.id))
}

export async function saveExperience(data: unknown, id?: string) {
  return run(withId(schemas.experienceSchema), { id, data }, (v) =>
    content.save('WorkExperience', content.experienceInput(v.data, v.id ? 'update' : 'create'), v.id),
  )
}

export async function saveProject(data: unknown, id?: string) {
  return run(withId(schemas.projectSchema), { id, data }, async (v) => {
    if (await content.slugTaken(v.data.slug, v.id)) throw new UserError('Já existe um projeto com este endereço.')
    if (!v.id) return content.save('Project', content.projectInput(v.data, 'create'))
    const { sections } = await content.componentIds('Project', v.id, ['sections'])
    return content.save('Project', content.projectInput(v.data, 'update', sections), v.id)
  })
}

// ---------- Página inicial e currículo (um registro só) ----------

async function homeId() {
  const r = await adminRequest<{ page: { id: string } | null }>('{ page(where: { slug: "home" }, stage: DRAFT) { id } }')
  return r.page?.id
}

export async function saveHome(data: unknown) {
  return run(schemas.homeSchema, data, async (v) => {
    const id = await homeId()
    if (!id) throw new UserError('A página "home" não existe no Hygraph.')
    const existing = await content.componentIds('Page', id, ['services', 'specRows', 'processSteps'])
    return content.save('Page', content.homeInput(v, existing), id)
  })
}

export async function saveResume(data: unknown, id?: string) {
  return run(withId(schemas.resumeSchema), { id, data }, async (v) => {
    if (!v.id) return content.save('Resume', content.resumeInput(v.data, 'create'))
    const existing = await content.componentIds('Resume', v.id, ['links', 'education'])
    return content.save('Resume', content.resumeInput(v.data, 'update', existing), v.id)
  })
}

// ---------- Excluir ----------

const DELETABLE = z.enum(['Technology', 'Social', 'Course', 'WorkExperience', 'Project'])
export type Deletable = z.infer<typeof DELETABLE>

export async function deleteEntry(model: unknown, id: unknown) {
  return run(z.object({ model: DELETABLE, id: schemas.idSchema }), { model, id }, (v) => content.remove(v.model, v.id))
}

// ---------- Imagens ----------

// 1) cria o asset e devolve para onde o navegador envia o arquivo.
export async function startUpload(file: unknown) {
  return run(schemas.uploadSchema, file, (v) => content.createUpload(v.fileName), { site: false })
}

// 2) depois do envio, espera o processamento e publica.
export async function finishUpload(id: unknown): Promise<ActionResult<Asset>> {
  return run(idOnly, { id }, (v) => content.finishUpload(v.id), { site: false })
}

// Envio cancelado ou com erro: não deixa o arquivo solto no Hygraph.
export async function discardUpload(id: unknown) {
  return run(idOnly, { id }, (v) => content.discardUpload(v.id), { site: false })
}
