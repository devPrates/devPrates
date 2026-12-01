import { createNeonAuth } from '@neon/auth/next/server'

// Instância única do Neon Auth (Better Auth gerenciado) no servidor: rota da
// API (`handler`), proteção de rotas no proxy.ts (`middleware`) e os métodos
// de sessão usados em Server Components e Server Actions.
function connect() {
  return createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    cookies: {
      secret: process.env.NEON_AUTH_COOKIE_SECRET!,
    },
  })
}

type Auth = ReturnType<typeof connect>
let instance: Auth | undefined

// Criada só no primeiro uso, como o getDb(): o build importa as rotas para
// ler a configuração delas, e não pode depender dos segredos do ambiente.
export const auth = new Proxy({} as Auth, {
  get(_target, key) {
    instance ??= connect()
    const value = Reflect.get(instance, key, instance)
    return typeof value === 'function' ? value.bind(instance) : value
  },
})
