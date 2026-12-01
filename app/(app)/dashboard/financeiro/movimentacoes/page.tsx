import type { Metadata } from 'next'
import Link from 'next/link'
import { NewButton, RowMenu } from '../_forms/launchers'
import { cn } from '@/app/lib/utils'
import { AccountLogo, AccountName } from '../_components/account-logo'
import { getLedger } from '../_lib/data'
import { monthOf, parseMonth } from '../_lib/dates'
import { movementItems } from '../_lib/row-items'
import { money, signedMoney, weekdayDate } from '../_lib/format'
import type { Movement, MovementSource } from '../_lib/types'
import {
  CategoryLabel,
  EmptyState,
  MonthNav,
  PageHeader,
  StatCard,
  Tabs,
  Tag,
  TagChip,
  tagHref,
} from '../_components/ui'
import { Card } from '../../../_components/ui'

export const metadata: Metadata = { title: 'Movimentações' }

const PATH = '/dashboard/financeiro/movimentacoes'

const SOURCE_LABEL: Record<MovementSource, string> = {
  a_vista: 'À vista',
  baixa_pagar: 'Conta paga',
  baixa_receber: 'Recebimento',
  emprestimo: 'Empréstimo',
  fatura: 'Fatura paga',
  transferencia: 'Transferência',
}

// Colunas fixas, iguais em todos os dias, para tudo alinhar na vertical.
const ROW =
  'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_11rem_6.5rem_7.5rem_auto]'

const FILTERS = [
  { key: 'todas', label: 'Todas' },
  { key: 'entradas', label: 'Entradas' },
  { key: 'saidas', label: 'Saídas' },
  { key: 'transferencias', label: 'Transferências' },
]

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; tipo?: string; conta?: string; tag?: string }>
}) {
  const f = await getLedger()
  const params = await searchParams
  const month = parseMonth(params.mes)
  const type = FILTERS.some((f) => f.key === params.tipo) ? params.tipo! : 'todas'

  const account = f.moneyAccounts.find((a) => a.id === params.conta)
  const tag = f.tagOf(params.tag)

  const ofMonth = f.movements.filter(
    (mv) =>
      monthOf(mv.date) === month &&
      (!account || mv.accountId === account.id) &&
      (!tag || !!mv.tagIds?.includes(tag.id)),
  )
  const isTransfer = (mv: Movement) => mv.source === 'transferencia'
  const list = ofMonth.filter((mv) => {
    if (type === 'transferencias') return isTransfer(mv)
    if (type === 'entradas') return mv.direction === 'entrada'
    if (type === 'saidas') return mv.direction === 'saida'
    return true
  })
  // Visão de todas as contas: transferência só troca dinheiro de lugar (as
  // duas pernas se anulam), então fica fora de entradas e saídas. Numa conta
  // só, ela conta, porque mexe de verdade no saldo daquela conta.
  const counted = account ? ofMonth : ofMonth.filter((mv) => !isTransfer(mv))
  const inflow = counted.filter((m) => m.direction === 'entrada').reduce((s, m) => s + m.amount, 0)
  const outflow = counted.filter((m) => m.direction === 'saida').reduce((s, m) => s + m.amount, 0)
  const transferred = ofMonth
    .filter((mv) => isTransfer(mv) && mv.direction === 'saida')
    .reduce((s, m) => s + m.amount, 0)

  const href = (q: { mes?: string; tipo?: string; conta?: string; tag?: string }) => {
    const search = new URLSearchParams()
    const merged = { mes: month, tipo: type, conta: account?.id, tag: tag?.id, ...q }
    for (const [k, v] of Object.entries(merged)) if (v && !(k === 'tipo' && v === 'todas')) search.set(k, v)
    return `${PATH}?${search.toString()}`
  }

  // Agrupa por dia (já vem ordenado do mais recente).
  const byDay = new Map<string, Movement[]>()
  for (const mv of list) byDay.set(mv.date, [...(byDay.get(mv.date) ?? []), mv])

  return (
    <div className="mx-auto grid w-full max-w-(--breakpoint-2xl) gap-6">
      <PageHeader
        title="Movimentações"
        description="O que de fato entrou e saiu das suas contas bancárias e da carteira: despesas à vista, contas pagas, recebimentos, empréstimos, faturas pagas e transferências entre contas bancárias."
        actions={
          <>
            <NewButton type="despesa" label="Nova saída" />
            <NewButton type="receita" label="Nova entrada" variant="ghost" />
            <NewButton type="transferencia" label="Transferência" variant="ghost" />
            <MonthNav month={month} basePath={PATH} params={{ tipo: type, conta: account?.id, tag: tag?.id }} />
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 text-[13px]">
        {[{ id: undefined, name: 'Todos os bancos', logo: undefined }, ...f.moneyAccounts.filter((a) => !a.archived || a.id === account?.id)].map((a) => (
          <Link
            key={a.id ?? 'todas'}
            href={href({ conta: a.id ?? '' })}
            aria-current={account?.id === a.id ? 'page' : undefined}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors',
              account?.id === a.id
                ? 'border-zinc-600 bg-white/10 text-zinc-100'
                : 'border-zinc-800 text-zinc-400 hover:text-zinc-200',
            )}
          >
            {a.id && <AccountLogo account={a} />}
            {a.name}
          </Link>
        ))}
      </div>

      {tag && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[13px] text-zinc-400">
          Filtrando pela tag <TagChip tagId={tag.id} />
          <Link href={href({ tag: '' })} className="text-zinc-300 hover:text-zinc-100">
            limpar
          </Link>
          <span className="text-zinc-600">·</span>
          <Link href={tagHref(tag.id)} className="text-zinc-300 hover:text-zinc-100">
            ver relatório da tag (inclui compras no crédito) →
          </Link>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Entradas"
          value={money(inflow)}
          tone="positive"
          hint={account ? undefined : 'sem transferências'}
        />
        <StatCard
          label="Saídas"
          value={money(outflow)}
          tone="negative"
          hint={account ? undefined : 'sem transferências'}
        />
        <StatCard
          label="Transferido"
          value={money(transferred)}
          hint={account ? 'enviado deste banco' : 'entre seus bancos'}
        />
        <StatCard
          label="Saldo do mês"
          value={money(inflow - outflow)}
          tone={inflow - outflow >= 0 ? 'positive' : 'negative'}
        />
      </div>

      <Tabs
        active={type}
        items={FILTERS.map((f) => ({
          ...f,
          href: href({ tipo: f.key }),
        }))}
      />

      {byDay.size === 0 ? (
        <EmptyState>Nenhuma movimentação neste mês.</EmptyState>
      ) : (
        <div className="grid gap-5">
          <div className={cn(ROW, 'hidden py-0 text-[11px] font-medium uppercase tracking-wide text-zinc-600 sm:grid')}>
            <span>Descrição</span>
            <span>Categoria</span>
            <span>Banco</span>
            <span>Origem</span>
            <span className="text-right">Valor</span>
            <span className="w-7" />
          </div>
          {Array.from(byDay.entries()).map(([day, items]) => (
            <section key={day} className="grid gap-2">
              <h2 className="text-xs font-medium text-zinc-500">{weekdayDate(day)}</h2>
              <Card className="divide-y divide-zinc-800/70">
                {items.map((mv) => {
                  const from = f.accountOf(mv.accountId)
                  const other = mv.counterpartAccountId ? f.accountOf(mv.counterpartAccountId) : undefined
                  const bank = (
                    <span className="grid min-w-0 gap-0.5 text-xs text-zinc-400">
                      <AccountName account={from} />
                      {other && (
                        <Link
                          href={href({ conta: other.id })}
                          className="flex min-w-0 items-center gap-1 text-zinc-500 hover:text-zinc-200"
                        >
                          <span className="w-4 shrink-0 text-center">{mv.direction === 'saida' ? '→' : '←'}</span>
                          <AccountName account={other} />
                        </Link>
                      )}
                    </span>
                  )
                  return (
                    <div key={mv.id} className={ROW}>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-zinc-200">{mv.description}</p>
                        {/* No celular, categoria e banco ficam aqui embaixo. */}
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:hidden">
                          <CategoryLabel categoryId={mv.categoryId} />
                          {bank}
                        </div>
                        {!!mv.tagIds?.length && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {mv.tagIds.map((id) => (
                              <TagChip key={id} tagId={id} href={href({ tag: id })} />
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="hidden min-w-0 truncate text-xs sm:block">
                        <CategoryLabel categoryId={mv.categoryId} />
                      </span>
                      <span className="hidden min-w-0 sm:block">{bank}</span>
                      <span className="hidden sm:block">
                        <Tag>{SOURCE_LABEL[mv.source]}</Tag>
                      </span>
                      <span
                        className={cn(
                          'text-right text-sm font-medium tabular-nums',
                          mv.source === 'transferencia'
                            ? 'text-zinc-400'
                            : mv.direction === 'entrada'
                              ? 'text-emerald-400'
                              : 'text-zinc-200',
                        )}
                      >
                        {signedMoney(mv.amount, mv.direction)}
                      </span>
                      <RowMenu items={movementItems(f, mv)} label={mv.description} />
                    </div>
                  )
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
