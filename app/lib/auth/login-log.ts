import { headers } from 'next/headers'
import { getDb } from '@/app/lib/db'
import { loginAttempts } from '@/app/lib/db/schema'

export type LoginResult = (typeof loginAttempts.$inferInsert)['result']

const cut = (value: string | null, max: number) => (value ? value.slice(0, max) : null)

// A Vercel manda a cidade codificada (ex.: "S%C3%A3o%20Paulo").
function decode(value: string | null) {
  if (!value) return null
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// Grava uma tentativa de login. Nunca derruba o login: se o banco falhar, só
// registra no console. A senha não passa por aqui.
export async function recordLoginAttempt(email: string, result: LoginResult) {
  try {
    const h = await headers()
    const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')
    await getDb()
      .insert(loginAttempts)
      .values({
        email: email.slice(0, 254),
        result,
        ip: cut(ip, 64),
        city: cut(decode(h.get('x-vercel-ip-city')), 120),
        region: cut(h.get('x-vercel-ip-country-region'), 16),
        country: cut(h.get('x-vercel-ip-country'), 8),
        userAgent: cut(h.get('user-agent'), 512),
      })
  } catch (error) {
    console.error('[login-log] não foi possível gravar a tentativa', error)
  }
}
