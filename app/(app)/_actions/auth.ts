'use server'

import { redirect } from 'next/navigation'
import { isAllowedEmail } from '@/app/lib/auth/allowed'
import { recordLoginAttempt, type Visitor } from '@/app/lib/auth/login-log'
import { auth } from '@/app/lib/auth/server'

// `intruder`: e-mail fora do ALLOWED_EMAILS; a tela mostra IP e local.
export type FormState = { error: string; intruder?: Visitor } | null

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? '').trim()

// E-mail desconhecido ou senha errada: mensagem única. E-mail fora da lista
// ganha o aviso de intruso.
const INVALID = 'E-mail ou senha inválidos.'

export async function signIn(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = field(formData, 'email').toLowerCase()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: 'Preencha e-mail e senha.' }
  if (!isAllowedEmail(email)) {
    const intruder = await recordLoginAttempt(email, 'nao_autorizado')
    return { error: 'Acesso não autorizado, vamos atrás de você.', intruder }
  }

  const { error } = await auth.signIn.email({ email, password })
  if (error) {
    await recordLoginAttempt(email, 'senha_invalida')
    return { error: INVALID }
  }

  await recordLoginAttempt(email, 'sucesso')
  redirect('/dashboard')
}

export async function signOut() {
  await auth.signOut()
  redirect('/login')
}
