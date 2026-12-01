import { unstable_rethrow } from 'next/navigation'

// Leitura de uma tela: erro do Hygraph vira aviso na tela em vez de quebrar a
// página. Redirecionamento (sessão expirada) continua passando.
export async function load<T>(read: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: unknown }> {
  try {
    return { ok: true, data: await read() }
  } catch (error) {
    unstable_rethrow(error)
    return { ok: false, error }
  }
}
