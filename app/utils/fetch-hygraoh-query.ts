const MAX_RETRIES = 5

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// O plano gratuito do Hygraph limita requisições (por segundo e operações
// simultâneas). Espera e tenta de novo; o resto do erro sobe.
const isRateLimit = (message: string) => /too many requests|concurrent operations|rate limit/i.test(message)

export class HygraphError extends Error {}

// Requisição crua ao Content API, com as novas tentativas. Usada pelo site
// (fetchHygraphQuery, com cache) e pelo painel (token de escrita, sem cache).
export async function hygraphRequest<T>({
  query,
  variables,
  token,
  init,
}: {
  query: string
  variables?: Record<string, unknown>
  token: string | undefined
  init?: Omit<RequestInit, 'method' | 'headers' | 'body'> & { next?: { revalidate?: number; tags?: string[] } }
}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(process.env.HYGRAPH_URL!, {
      ...init,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
    })

    const retry = async () => {
      const retryAfter = Number(response.headers.get('retry-after'))
      await sleep(retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt + Math.random() * 250)
    }

    if (response.status === 429 && attempt < MAX_RETRIES) {
      await retry()
      continue
    }

    if (!response.ok) {
      throw new HygraphError(`Hygraph respondeu ${response.status} ${response.statusText}`)
    }

    const { data, errors } = await response.json()

    if (errors?.length) {
      const message = errors.map((e: { message: string }) => e.message).join('; ')
      if (isRateLimit(message) && attempt < MAX_RETRIES) {
        await retry()
        continue
      }
      throw new HygraphError(`Erro na query do Hygraph: ${message}`)
    }

    return data
  }
}

export const fetchHygraphQuery = <T>(
  query: string,
  revalidate?: number,
  variables?: Record<string, unknown>,
): Promise<T> =>
  hygraphRequest<T>({
    query,
    variables,
    token: process.env.HYGRAPH_TOKEN,
    // A tag deixa o webhook (app/api/revalidate) e o painel invalidarem tudo
    // de uma vez; o revalidate por tempo fica de reserva.
    init: { next: { revalidate, tags: ['hygraph'] } },
  })
