import type { Metadata } from 'next'
import Link from 'next/link'
import { cn } from '@/app/lib/utils'
import { Card } from '../../../../_components/ui'
import {
  CategoryLabel,
  EmptyState,
  MonthNav,
  PageHeader,
  Section,
  StatCard,
  Table,
  Tag,
  td,
  th,
} from '../../_components/ui'
import { getLedger } from '../../_lib/data'
import { addMonths, currentMonth, parseMonth, todayISO } from '../../_lib/dates'
import type { CashFlow, FlowItem } from '../../_lib/finance'
import { money, monthLabel, shortDate, signedMoney, upperFirst, weekdayDate } from '../../_lib/format'
import { BalanceChart } from './_balance-chart'

export const metadata: Metadata = { title: 'Fluxo de caixa' }

const PATH = '/dashboard/financeiro/relatorios/fluxo-de-caixa'

const Value = ({ children }: { children: number }) => (
  <b className="font-semibold tabular-nums text-zinc-100">{money(children)}</b>
)

export default async function CashFlowPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const f = await getLedger()
  const month = parseMonth((await searchParams).mes)
  const now = currentMonth()
  const today = todayISO()
  const isPast = month < now
  const isFuture = month > now

  const flow = f.cashFlow(month)
  const { opening, closing, income, outcome, lowest, days, items } = flow
  const balanceOn = new Map(days.map((d) => [d.date, d]))
  const name = monthLabel(month)
  const ahead = [0, 1, 2, 3].map((i) => f.cashFlow(addMonths(month, i)))

  // O mesmo valor, separado entre o que já aconteceu e o que falta.
  const hint = (t: CashFlow['income'], done: string) =>
    isPast ? undefined : isFuture ? 'Previsto' : `${money(t.realized)} já ${done} · ${money(t.forecast)} previsto`

  return (
    <div className="mx-auto grid w-full max-w-(--breakpoint-2xl) gap-8">
      <PageHeader
        title="Fluxo de caixa"
        description="Quando o dinheiro entra e sai dos seus bancos e da carteira, e quanto sobra em cada dia."
        actions={<MonthNav month={month} basePath={PATH} />}
      />

      <Card className="p-5 text-[15px] leading-relaxed text-zinc-300">
        {isPast ? (
          <p>
            Você começou {name} com <Value>{opening}</Value>. Entraram <Value>{income.total}</Value>, saíram{' '}
            <Value>{outcome.total}</Value> e o mês terminou com <Value>{closing}</Value>.
          </p>
        ) : isFuture ? (
          <p>
            Pelo que está cadastrado, {name} começa com <Value>{opening}</Value>. Devem entrar{' '}
            <Value>{income.total}</Value> e sair <Value>{outcome.total}</Value>, e o mês termina com{' '}
            <Value>{closing}</Value>.
          </p>
        ) : (
          <p>
            Você começou {name} com <Value>{opening}</Value>. Até hoje entraram <Value>{income.realized}</Value> e saíram{' '}
            <Value>{outcome.realized}</Value>. Ainda devem entrar <Value>{income.forecast}</Value> e sair{' '}
            <Value>{outcome.forecast}</Value>. Se tudo que está cadastrado acontecer, o mês termina com{' '}
            <Value>{closing}</Value>.
          </p>
        )}
        {lowest && (
          <p className={cn('mt-3 border-l-2 pl-3 text-sm', lowest.balance < 0 ? 'border-red-400 text-red-300' : 'border-amber-300 text-zinc-300')}>
            {lowest.balance < 0 ? 'Vai faltar dinheiro: o' : 'O'} dia mais apertado é {shortDate(lowest.date)}, com saldo previsto de{' '}
            <b className="font-semibold tabular-nums">{money(lowest.balance)}</b>.
          </p>
        )}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Saldo no início do mês" value={money(opening)} hint={isFuture ? 'Previsto' : 'Contas bancárias e carteira'} />
        <StatCard label="Entradas" value={money(income.total)} tone="positive" hint={hint(income, 'entrou')} />
        <StatCard label="Saídas" value={money(outcome.total)} tone="negative" hint={hint(outcome, 'saiu')} />
        <StatCard
          label="Saldo no fim do mês"
          value={money(closing)}
          tone={closing < 0 ? 'negative' : 'default'}
          hint={isPast ? 'Contas bancárias e carteira' : 'Previsto'}
        />
      </div>

      <Section title="Saldo em cada dia">
        <Card className="p-4 sm:p-5">
          <BalanceChart opening={opening} days={days} today={today} lowest={lowest} label={`Saldo em cada dia de ${name}`} />
        </Card>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="De onde vem">
          <Categories rows={income.byCategory} empty="Nenhuma entrada neste mês." />
        </Section>
        <Section title="Para onde vai">
          <Categories rows={outcome.byCategory} empty="Nenhuma saída neste mês." />
        </Section>
      </div>

      <Section title="Próximos meses">
        <Table
          head={
            <tr>
              <th className={th}>Mês</th>
              {['Começa com', 'Entra', 'Sai', 'Termina com'].map((h) => (
                <th key={h} className={cn(th, 'text-right')}>{h}</th>
              ))}
            </tr>
          }
        >
          {ahead.map((m) => (
            <tr key={m.month} className={cn(m.month === month && 'bg-white/[0.03]')}>
              <td className={td}>
                <Link href={`${PATH}?mes=${m.month}`} className="text-zinc-200 hover:underline">
                  {upperFirst(monthLabel(m.month))}
                </Link>
              </td>
              <td className={cn(td, 'text-right tabular-nums text-zinc-400')}>{money(m.opening)}</td>
              <td className={cn(td, 'text-right tabular-nums text-emerald-400')}>{money(m.income.total)}</td>
              <td className={cn(td, 'text-right tabular-nums text-zinc-200')}>{money(m.outcome.total)}</td>
              <td className={cn(td, 'text-right font-medium tabular-nums', m.closing < 0 ? 'text-red-400' : 'text-zinc-100')}>
                {money(m.closing)}
              </td>
            </tr>
          ))}
        </Table>
        <p className="text-xs text-zinc-500">
          A previsão só conhece o que está cadastrado: contas a pagar, contas a receber e faturas. Gastos do dia a dia que
          ainda vão acontecer, como mercado e gasolina, não aparecem, então a sobra real tende a ser menor.
        </p>
      </Section>

      {items.length === 0 ? (
        <EmptyState>Nada entrou nem saiu em {name}.</EmptyState>
      ) : (
        <div className="grid gap-8">
          <DayList
            title="O que ainda vai acontecer"
            items={items.filter((i) => i.forecast)}
            balance={(date) => balanceOn.get(date)!.balance}
          />
          <DayList
            title="O que já aconteceu"
            items={items.filter((i) => !i.forecast).reverse()}
            balance={(date) => balanceOn.get(date)!.actual!}
          />
        </div>
      )}
      <p className="text-xs text-zinc-500">
        Transferências entre suas contas bancárias ficam de fora, porque o total não muda. Compras no crédito só aparecem
        quando a fatura é paga, e conta vencida sem pagamento entra como prevista para hoje.
      </p>
    </div>
  )
}

// Parte cheia da barra: já aconteceu. Parte clara: previsto.
function Categories({ rows, empty }: { rows: CashFlow['income']['byCategory']; empty: string }) {
  const max = rows[0]?.total || 1
  return (
    <Card className="grid content-start gap-3 p-4">
      {rows.length === 0 && <p className="text-sm text-zinc-500">{empty}</p>}
      {rows.map((r) => (
        <div key={r.categoryId ?? 'sem'} className="grid gap-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <CategoryLabel categoryId={r.categoryId} />
            <span className="text-right tabular-nums text-zinc-300">
              {r.realized > 0 && r.forecast > 0 && (
                <span className="mr-2 text-xs text-zinc-500">{money(r.forecast)} previsto</span>
              )}
              {r.realized === 0 && <span className="mr-2 text-xs text-zinc-500">previsto</span>}
              {money(r.total)}
            </span>
          </div>
          <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-zinc-800">
            {r.realized > 0 && <div className="rounded-full bg-zinc-300" style={{ width: `${(r.realized / max) * 100}%` }} />}
            {r.forecast > 0 && <div className="rounded-full bg-zinc-500" style={{ width: `${(r.forecast / max) * 100}%` }} />}
          </div>
        </div>
      ))}
    </Card>
  )
}

function DayList({ title, items, balance }: { title: string; items: FlowItem[]; balance: (date: string) => number }) {
  if (!items.length) return null
  const byDay = new Map<string, FlowItem[]>()
  for (const i of items) byDay.set(i.date, [...(byDay.get(i.date) ?? []), i])
  return (
    <Section title={title}>
      <div className="grid gap-5">
        {Array.from(byDay.entries()).map(([date, list]) => {
          const end = balance(date)
          return (
            <div key={date} className="grid gap-2">
              <div className="flex items-baseline justify-between gap-3 text-xs text-zinc-500">
                <h3 className="font-medium">{weekdayDate(date)}</h3>
                <span>
                  saldo no fim do dia{' '}
                  <b className={cn('font-medium tabular-nums', end < 0 ? 'text-red-400' : 'text-zinc-300')}>{money(end)}</b>
                </span>
              </div>
              <Card className="divide-y divide-zinc-800/70">
                {list.map((i) => (
                  <div key={i.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-zinc-200">{i.description}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <CategoryLabel categoryId={i.categoryId} />
                        {i.lateSince && <span className="text-red-300">venceu em {shortDate(i.lateSince)}</span>}
                      </div>
                    </div>
                    {i.forecast && <Tag>Previsto</Tag>}
                    <span
                      className={cn(
                        'shrink-0 text-right text-sm font-medium tabular-nums sm:w-28',
                        i.direction === 'entrada' ? 'text-emerald-400' : 'text-zinc-200',
                      )}
                    >
                      {signedMoney(i.amount, i.direction)}
                    </span>
                  </div>
                ))}
              </Card>
            </div>
          )
        })}
      </div>
    </Section>
  )
}
