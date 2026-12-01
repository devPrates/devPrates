// Acesso do painel ao Hygraph com o token de escrita (HYGRAPH_PERMANENT_TOKEN).
// Só roda no servidor: o token não tem NEXT_PUBLIC_ e só é lido aqui. Lê o
// stage DRAFT sem cache, para o painel ver o que acabou de salvar.
import { hygraphRequest } from '@/app/utils/fetch-hygraoh-query'

export function adminRequest<T>(query: string, variables?: Record<string, unknown>) {
  const token = process.env.HYGRAPH_PERMANENT_TOKEN
  if (!token) throw new Error('HYGRAPH_PERMANENT_TOKEN não configurado')
  return hygraphRequest<T>({ query, variables, token, init: { cache: 'no-store' } })
}
