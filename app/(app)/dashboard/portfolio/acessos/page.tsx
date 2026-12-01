import type { Metadata } from 'next'
import { and, count, desc, eq, gte, ne } from 'drizzle-orm'
import { ExternalLink } from 'lucide-react'
import { requireUser } from '@/app/lib/auth/require-user'
import { getDb } from '@/app/lib/db'
import { loginAttempts } from '@/app/lib/db/schema'
import { cn } from '@/app/lib/utils'
import { Card } from '../../../_components/ui'

export const metadata: Metadata = { title: 'Acessos' }

const RESULT = {
  sucesso: { label: 'Entrou', className: 'border-emerald-900/70 bg-emerald-950/40 text-emerald-300' },
  senha_invalida: { label: 'Senha inválida', className: 'border-red-900/70 bg-red-950/40 text-red-300' },
  nao_autorizado: { label: 'E-mail não autorizado', className: 'border-amber-900/70 bg-amber-950/40 text-amber-300' },
} as const

// Data e hora no fuso de Naviraí (o servidor da Vercel roda em UTC).
const dateTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Campo_Grande',
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// "Há 5 min", "Há 2 horas", "Há 3 dias" até 30 dias; depois, data e hora.
function when(date: Date, now: number) {
  const diff = Math.max(0, now - date.getTime())
  if (diff < MINUTE) return 'Agora'
  if (diff < HOUR) return `Há ${Math.floor(diff / MINUTE)} min`
  if (diff < DAY) {
    const h = Math.floor(diff / HOUR)
    return `Há ${h} ${h === 1 ? 'hora' : 'horas'}`
  }
  if (diff < 30 * DAY) {
    const d = Math.floor(diff / DAY)
    return `Há ${d} ${d === 1 ? 'dia' : 'dias'}`
  }
  return dateTime.format(date)
}

// "Chrome · Windows" a partir do user agent; o texto completo fica no title.
function device(ua: string | null) {
  if (!ua) return '—'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : /curl|bot|python|go-http/i.test(ua)
              ? 'Robô/script'
              : 'Outro'
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : ''
  return os ? `${browser} · ${os}` : browser
}

function place(a: { city: string | null; region: string | null; country: string | null }) {
  const parts = [a.city, a.region, a.country].filter(Boolean)
  return parts.length ? parts.join(', ') : '—'
}

const COLS =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[8.5rem_minmax(0,1fr)_10rem_minmax(0,12rem)_9rem_9rem]'

export default async function AccessPage() {
  await requireUser()
  const db = getDb()
  const now = Date.now()
  const since = new Date(now - 30 * DAY)

  const [rows, [last30], [failed30], [lastSuccess]] = await Promise.all([
    db.select().from(loginAttempts).orderBy(desc(loginAttempts.createdAt)).limit(100),
    db.select({ n: count() }).from(loginAttempts).where(gte(loginAttempts.createdAt, since)),
    db
      .select({ n: count() })
      .from(loginAttempts)
      .where(and(gte(loginAttempts.createdAt, since), ne(loginAttempts.result, 'sucesso'))),
    db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.result, 'sucesso'))
      .orderBy(desc(loginAttempts.createdAt))
      .limit(1),
  ])

  return (
    <div className="mx-auto grid w-full max-w-(--breakpoint-2xl) gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Acessos</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Tentativas de entrar na área restrita. Quantas pessoas viram o site fica no Analytics da Vercel.
          </p>
        </div>
        <a
          href="https://vercel.com/dashboard"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 px-3 py-1.5 text-sm text-zinc-300 transition-colors hover:bg-white/5 hover:text-zinc-100"
        >
          Visitas do site (Vercel) <ExternalLink className="size-3.5" strokeWidth={1.5} />
        </a>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Tentativas nos últimos 30 dias</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums">{last30?.n ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Falharam</p>
          <p className={cn('mt-1.5 text-xl font-semibold tabular-nums', (failed30?.n ?? 0) > 0 && 'text-red-400')}>
            {failed30?.n ?? 0}
          </p>
          <p className="mt-1 text-xs text-zinc-500">senha errada ou e-mail fora da lista</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Última entrada com sucesso</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums">
            {lastSuccess ? when(lastSuccess.createdAt, now) : '—'}
          </p>
          {lastSuccess && <p className="mt-1 text-xs text-zinc-500">{place(lastSuccess)}</p>}
        </Card>
      </div>

      <section className="grid gap-2">
        <h2 className="text-sm font-medium text-zinc-300">Últimas tentativas de login</h2>
        <div className={cn(COLS, 'hidden py-0 text-[11px] font-medium uppercase tracking-wide text-zinc-600 md:grid')}>
          <span>Quando</span>
          <span>E-mail</span>
          <span>Resultado</span>
          <span>Local</span>
          <span>IP</span>
          <span>Navegador</span>
        </div>
        <Card className="divide-y divide-zinc-800/70">
          {rows.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-zinc-500">Nenhuma tentativa registrada ainda.</p>
          )}
          {rows.map((a) => (
            <div key={a.id} className={cn(COLS, 'text-sm')}>
              <span className="text-xs tabular-nums text-zinc-500 md:text-sm" title={dateTime.format(a.createdAt)}>
                {when(a.createdAt, now)}
              </span>
              <span className="col-span-full min-w-0 truncate text-zinc-200 md:col-span-1">{a.email}</span>
              <span className="row-start-1 justify-self-end md:row-start-auto md:justify-self-start">
                <span
                  className={cn(
                    'inline-flex rounded-md border px-1.5 py-0.5 text-[11px]',
                    RESULT[a.result].className,
                  )}
                >
                  {RESULT[a.result].label}
                </span>
              </span>
              <span className="col-span-full min-w-0 truncate text-xs text-zinc-400 md:col-span-1 md:text-sm">
                {place(a)}
              </span>
              <span className="min-w-0 truncate font-mono text-xs text-zinc-500">{a.ip ?? '—'}</span>
              <span className="min-w-0 truncate text-xs text-zinc-500" title={a.userAgent ?? undefined}>
                {device(a.userAgent)}
              </span>
            </div>
          ))}
        </Card>
      </section>
    </div>
  )
}
