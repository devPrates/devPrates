import { auth } from '@/app/lib/auth/server'

// Repassa as chamadas de autenticação do navegador para o Neon Auth. O handler
// é criado na primeira requisição, não no import (o build importa a rota).
type Handlers = ReturnType<typeof auth.handler>
type Handler = Handlers['GET']
let handlers: Handlers | undefined
const forward =
  (method: keyof Handlers): Handler =>
  (request, context) =>
    (handlers ??= auth.handler())[method](request, context)

export const GET = forward('GET')
export const POST = forward('POST')
export const PUT = forward('PUT')
export const PATCH = forward('PATCH')
export const DELETE = forward('DELETE')
