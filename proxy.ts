import type { NextRequest } from 'next/server'
import { auth } from '@/app/lib/auth/server'

// Next 16: proxy.ts substitui o middleware.ts. Quem não tem sessão e tenta
// abrir a área restrita vai para /login. A checagem de quem pode entrar (lista
// de e-mails) fica no layout da dashboard, que roda no servidor. O middleware
// é criado na primeira requisição, para o build não depender dos segredos.
let middleware: ReturnType<typeof auth.middleware> | undefined

export default function proxy(request: NextRequest) {
  middleware ??= auth.middleware({ loginUrl: '/login' })
  return middleware(request)
}

export const config = {
  matcher: ['/dashboard/:path*'],
}
