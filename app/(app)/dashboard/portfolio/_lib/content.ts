// Gravação no Hygraph: monta os inputs das mutações a partir dos dados já
// validados (schemas.ts), salva e publica. "Salvar já publica": o site lê o
// stage PUBLISHED, o painel lê DRAFT.
import type { z } from 'zod'
import { adminRequest } from './hygraph-admin'
import type * as schemas from './schemas'

export type Model = 'Technology' | 'Social' | 'Course' | 'WorkExperience' | 'Project' | 'Page' | 'Resume'

type Mode = 'create' | 'update'

// ---------- Peças dos inputs ----------

export function assetInput(change: string | null | undefined, mode: Mode) {
  if (change === undefined) return undefined
  if (change === null) return mode === 'update' ? { disconnect: true } : undefined
  return { connect: { id: change } }
}

export const relationInput = (ids: string[], mode: Mode) =>
  mode === 'create' ? { connect: ids.map((id) => ({ id })) } : { set: ids.map((id) => ({ id })) }

// Listas de componentes (serviços, seções, links...) são trocadas inteiras: o
// formulário manda a lista na ordem nova; os itens antigos são apagados.
export function componentsInput<T>(items: T[], mode: Mode, existingIds: string[] = []) {
  if (mode === 'create') return { create: items }
  return {
    ...(existingIds.length ? { delete: existingIds.map((id) => ({ id })) } : {}),
    ...(items.length ? { create: items.map((data) => ({ data })) } : {}),
  }
}

const compact = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

// ---------- Inputs por modelo ----------

export const technologyInput = (d: z.output<typeof schemas.technologySchema>) => ({ ...d })
export const socialInput = (d: z.output<typeof schemas.socialSchema>) => ({ ...d })
export const courseInput = (d: z.output<typeof schemas.courseSchema>) => ({ ...d })

export const experienceInput = (d: z.output<typeof schemas.experienceSchema>, mode: Mode) =>
  compact({
    companyName: d.companyName,
    companyUrl: d.companyUrl,
    role: d.role,
    startDate: d.startDate,
    endDate: d.endDate,
    description: d.description,
    technologies: relationInput(d.technologyIds, mode),
    companyLogo: assetInput(d.companyLogo, mode),
  })

export const projectInput = (d: z.output<typeof schemas.projectSchema>, mode: Mode, sectionIds: string[] = []) =>
  compact({
    title: d.title,
    slug: d.slug,
    shortDescription: d.shortDescription,
    category: d.category,
    description: d.description,
    githubUrl: d.githubUrl,
    liveProjectUrl: d.liveProjectUrl,
    technologies: relationInput(d.technologyIds, mode),
    thumbnail: assetInput(d.thumbnail, mode),
    pageThumbnail: assetInput(d.pageThumbnail, mode),
    sections: componentsInput(
      d.sections.map((s) => compact({ title: s.title, image: s.imageId ? { connect: { id: s.imageId } } : undefined })),
      mode,
      sectionIds,
    ),
  })

export const homeInput = (
  d: z.output<typeof schemas.homeSchema>,
  existing: { services: string[]; specRows: string[]; processSteps: string[] },
) => {
  const { services, specRows, processSteps, profilePicture, ...texts } = d
  return compact({
    ...texts,
    services: componentsInput(services, 'update', existing.services),
    specRows: componentsInput(specRows, 'update', existing.specRows),
    processSteps: componentsInput(processSteps, 'update', existing.processSteps),
    profilePicture: assetInput(profilePicture, 'update'),
  })
}

export const resumeInput = (
  d: z.output<typeof schemas.resumeSchema>,
  mode: Mode,
  existing: { links: string[]; education: string[] } = { links: [], education: [] },
) => ({
  ...d,
  links: componentsInput(d.links, mode, existing.links),
  education: componentsInput(d.education, mode, existing.education),
})

// ---------- Mutações ----------

const lower = (m: Model) => m[0].toLowerCase() + m.slice(1)

export async function publish(model: Model, id: string) {
  await adminRequest(`mutation($id: ID!) { publish${model}(where: { id: $id }, to: PUBLISHED) { id } }`, { id })
}

// Cria ou atualiza e publica. Devolve o id.
export async function save(model: Model, data: Record<string, unknown>, id?: string): Promise<string> {
  const op = id ? `update${model}` : `create${model}`
  const where = id ? 'where: { id: $id }, ' : ''
  const vars = id ? '$id: ID!, ' : ''
  const result = await adminRequest<Record<string, { id: string } | null>>(
    `mutation(${vars}$data: ${model}${id ? 'Update' : 'Create'}Input!) { ${op}(${where}data: $data) { id } }`,
    id ? { id, data } : { data },
  )
  const saved = result[op]
  if (!saved) throw new NotFound()
  await publish(model, saved.id)
  return saved.id
}

export async function remove(model: Model, id: string) {
  const result = await adminRequest<Record<string, { id: string } | null>>(
    `mutation($id: ID!) { delete${model}(where: { id: $id }) { id } }`,
    { id },
  )
  if (!result[`delete${model}`]) throw new NotFound()
}

// Ids dos componentes atuais de um registro (para trocar a lista inteira).
export async function componentIds<F extends string>(model: Model, id: string, fields: F[]) {
  const result = await adminRequest<Record<string, Record<F, { id: string }[]> | null>>(
    `query($id: ID!) { ${lower(model)}(where: { id: $id }, stage: DRAFT) { ${fields.map((f) => `${f} { id }`).join(' ')} } }`,
    { id },
  )
  const entry = result[lower(model)]
  if (!entry) throw new NotFound()
  return Object.fromEntries(fields.map((f) => [f, entry[f].map((c) => c.id)])) as Record<F, string[]>
}

export class NotFound extends Error {
  constructor() {
    super('Registro não encontrado. Ele pode ter sido apagado; recarregue a página.')
  }
}

// Já existe outro projeto com este endereço?
export async function slugTaken(slug: string, exceptId?: string) {
  const r = await adminRequest<{ projects: { id: string }[] }>(
    `query($slug: String!) { projects(stage: DRAFT, where: { slug: $slug }, first: 2) { id } }`,
    { slug },
  )
  return r.projects.some((p) => p.id !== exceptId)
}

// ---------- Imagens ----------

export type UploadTicket = {
  id: string
  url: string
  fields: Record<string, string>
}

// Cria o asset e devolve o formulário de upload direto para o storage do
// Hygraph (o arquivo não passa pelo servidor do site).
export async function createUpload(fileName: string): Promise<UploadTicket> {
  const r = await adminRequest<{
    createAsset: {
      id: string
      upload: {
        requestPostData: {
          url: string
          date: string
          key: string
          signature: string
          algorithm: string
          policy: string
          credential: string
          securityToken: string | null
        }
      } | null
    }
  }>(
    `mutation($name: String!) { createAsset(data: { fileName: $name }) {
      id upload { requestPostData { url date key signature algorithm policy credential securityToken } }
    } }`,
    { name: fileName },
  )
  const post = r.createAsset.upload?.requestPostData
  if (!post) throw new Error('O Hygraph não devolveu os dados de upload.')
  return {
    id: r.createAsset.id,
    url: post.url,
    fields: compact({
      'X-Amz-Date': post.date,
      key: post.key,
      'X-Amz-Signature': post.signature,
      'X-Amz-Algorithm': post.algorithm,
      policy: post.policy,
      'X-Amz-Credential': post.credential,
      'X-Amz-Security-Token': post.securityToken ?? undefined,
    }) as Record<string, string>,
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Espera o Hygraph processar o arquivo enviado e publica o asset.
export async function finishUpload(id: string) {
  for (let i = 0; i < 15; i++) {
    const r = await adminRequest<{
      asset: { id: string; url: string; fileName: string; upload: { status: string; error: { message: string } | null } | null } | null
    }>(
      `query($id: ID!) { asset(where: { id: $id }, stage: DRAFT) { id url fileName upload { status error { message } } } }`,
      { id },
    )
    const asset = r.asset
    if (!asset) throw new NotFound()
    const status = asset.upload?.status
    if (status === 'ASSET_ERROR_UPLOAD') throw new Error(asset.upload?.error?.message ?? 'O Hygraph recusou o arquivo.')
    if (!status || status === 'ASSET_UPLOAD_COMPLETE') {
      await adminRequest(`mutation($id: ID!) { publishAsset(where: { id: $id }, to: PUBLISHED) { id } }`, { id })
      return { id: asset.id, url: asset.url, fileName: asset.fileName }
    }
    await sleep(800)
  }
  throw new Error('O envio da imagem demorou demais. Tente de novo.')
}

// Apaga um asset que ficou sem uso (envio cancelado).
export async function discardUpload(id: string) {
  await adminRequest(`mutation($id: ID!) { deleteAsset(where: { id: $id }) { id } }`, { id })
}
