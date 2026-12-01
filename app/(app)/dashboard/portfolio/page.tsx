import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '../../_components/ui'
import { MODULES, type NavItem } from '../../_components/dashboard/nav-config'
import { getOverview } from './_lib/data'
import { load } from './_lib/load'

export const metadata: Metadata = { title: 'Portfólio' }

const portfolio = MODULES.find((m) => m.id === 'portfolio')!

// Quantidade mostrada em cada cartão, por slug da seção.
const COUNT: Record<string, (c: Awaited<ReturnType<typeof getOverview>>) => string> = {
  projetos: (c) => `${c.projects} projeto${c.projects === 1 ? '' : 's'}`,
  experiencias: (c) => `${c.experiences} experiência${c.experiences === 1 ? '' : 's'}`,
  tecnologias: (c) => `${c.technologies} tecnologia${c.technologies === 1 ? '' : 's'}`,
  cursos: (c) => `${c.courses} curso${c.courses === 1 ? '' : 's'}`,
  'redes-sociais': (c) => `${c.socials} rede${c.socials === 1 ? '' : 's'}`,
}

const HINT: Record<string, string> = {
  'pagina-inicial': 'Textos, serviços, ficha técnica e contato',
  curriculo: 'Cabeçalho, objetivo, formação e competências',
  mensagens: 'Em construção',
}

const slugOf = (item: NavItem) => item.href?.split('/').pop() ?? ''

export default async function PortfolioOverview() {
  const r = await load(getOverview)
  const groups = portfolio.groups
    .map((g) => ({ heading: g.heading, items: g.items.filter((i) => !i.action && i.href !== portfolio.href) }))
    .filter((g) => g.items.length)
  return (
    <div className="mx-auto grid max-w-5xl gap-8">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900">
          <portfolio.icon className="size-5" strokeWidth={1.75} />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Portfólio</h1>
          <p className="text-sm text-zinc-400">Tudo o que aparece no site, editado aqui. Salvar já publica.</p>
        </div>
      </div>
      {groups.map((g) => (
        <section key={g.heading} className="grid gap-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g.heading}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((item) => {
              const slug = slugOf(item)
              const sub = r.ok && COUNT[slug] ? COUNT[slug](r.data) : HINT[slug]
              const body = (
                <Card className="flex h-full items-start gap-3 p-4 transition-colors group-hover:border-zinc-700 group-hover:bg-zinc-900">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-400">
                    <item.icon className="size-4" strokeWidth={1.5} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 text-sm font-medium text-zinc-200">
                      {item.title}
                      {item.external && <ArrowUpRight className="size-3.5 text-zinc-500" />}
                    </span>
                    {sub && <span className="mt-0.5 block truncate text-xs text-zinc-500">{sub}</span>}
                  </span>
                </Card>
              )
              return item.external ? (
                <a key={item.id} href={item.href} target="_blank" rel="noreferrer" className="group">
                  {body}
                </a>
              ) : (
                <Link key={item.id} href={item.href!} className="group">
                  {body}
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
