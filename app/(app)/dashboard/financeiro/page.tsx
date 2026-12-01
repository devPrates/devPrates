import type { Metadata } from 'next'
import { NewButton, NewEntryMenu } from './_forms/launchers'
import Link from 'next/link'
import { cn } from '@/app/lib/utils'
import { Card } from '../../_components/ui'
import { getLedger } from './_lib/data'
import { currentMonth, dayOfMonth, monthOf, parseMonth } from './_lib/dates'
import { money, monthLabel, shortDate } from './_lib/format'
import {
  CategoryLabel,
  EmptyState,
  MonthNav,
  PageHeader,
  Section,
  StatCard,
  StatusBadge,
} from './_components/ui'

export const metadata: Metadata = { title: 'Financeiro' }

const BASE = '/dashboard/financeiro'

export default async function FinanceOverview({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>
}) {
  const f = await getLedger()
  const month = parseMonth((await searchParams).mes)
  const now = currentMonth()
  const isCurrent = month === now
  const isPast = month < now

  // Mês corrente: o que está em aberto até o fim do mês (inclui atrasados de
  // meses anteriores). Outros meses: tudo que vence naquele mês, pago ou não.
  const inScope = (b: { status: string; dueDate: string }) =>
    isCurrent ? b.status !== 'paga' && monthOf(b.dueDate) <= month : monthOf(b.dueDate) === month
  const payables = f.payableRows()
  const receivables = f.receivableRows()
  const toPay = payables.filter(inScope)
  const toReceive = receivables.filter(inScope)
  const overdue = [...toPay, ...toReceive].filter((b) => b.status === 'vencida').length
  const billHint = (list: { status: string }[], noun: string, pending: string) => {
    if (isCurrent) return `${list.length} ${pending}`
    const paid = list.filter((b) => b.status === 'paga').length
    return `${list.length} ${noun} · ${paid} paga(s), ${list.length - paid} em aberto`
  }

  const expenses = f.expensesByCategory(month)
  const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0)
  const income = f.incomeOfMonth(month)
  const result = income - expenseTotal

  // Próximos vencimentos: vencidos primeiro, depois por data.
  const upcoming = [
    ...toPay.map((p) => ({ ...p, side: 'pagar' as const, href: `${BASE}/contas-a-pagar?mes=${monthOf(p.dueDate)}` })),
    ...toReceive.map((r) => ({
      id: r.id,
      description: r.description,
      dueDate: r.dueDate,
      amount: r.amount,
      status: r.status,
      categoryId: r.categoryId,
      side: 'receber' as const,
      href: `${BASE}/contas-a-receber?mes=${monthOf(r.dueDate)}`,
    })),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, isCurrent ? 8 : undefined)

  return (
    <div className="mx-auto grid w-full max-w-(--breakpoint-2xl) gap-8">
      <PageHeader
        title="Visão geral"
        description={`Resumo de ${monthLabel(month)}.`}
        actions={
          <>
            <NewEntryMenu />
            <MonthNav month={month} basePath={BASE} />
          </>
        }
      />

      {f.data.accounts.length === 0 && (
        <EmptyState>
          <p className="mb-4">Comece cadastrando suas contas bancárias e cartões: onde o dinheiro está e o que você usa no crédito.</p>
          <NewButton type="conta" label="Cadastrar banco ou cartão" />
        </EmptyState>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={isPast ? `Saldo no fim de ${monthLabel(month)}` : 'Saldo nos bancos'}
          value={money(isPast ? f.totalBalance(dayOfMonth(month, 31)) : f.totalBalance())}
          hint={isCurrent || isPast ? 'Contas bancárias e carteira' : 'Saldo de hoje'}
        />
        <StatCard
          label={isCurrent ? 'A pagar até o fim do mês' : 'Contas a pagar do mês'}
          value={money(toPay.reduce((s, p) => s + p.amount, 0))}
          hint={billHint(toPay, 'conta(s)', 'conta(s) em aberto')}
          tone="negative"
        />
        <StatCard
          label={isCurrent ? 'A receber até o fim do mês' : 'Contas a receber do mês'}
          value={money(toReceive.reduce((s, r) => s + r.amount, 0))}
          hint={billHint(toReceive, 'recebimento(s)', 'recebimento(s) pendente(s)')}
          tone="positive"
        />
        <StatCard
          label="Dívida em empréstimos"
          value={money(f.totalLoanDebt())}
          hint={
            <Link href={`${BASE}/emprestimos`} className="hover:text-zinc-300">
              {isCurrent ? 'Ver empréstimos →' : 'Posição de hoje · ver empréstimos →'}
            </Link>
          }
          tone="warning"
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <Section
          title={isCurrent ? 'Próximos vencimentos' : `Vencimentos de ${monthLabel(month)}`}
          action={
            overdue > 0 && (
              <span className="text-xs text-red-300">{overdue} vencido(s)</span>
            )
          }
        >
          <Card className="divide-y divide-zinc-800/70">
            {upcoming.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-zinc-500">
                {isCurrent ? 'Nada em aberto até o fim do mês.' : 'Nenhum vencimento neste mês.'}
              </p>
            )}
            {upcoming.map((bill) => (
              <Link
                key={bill.id}
                href={bill.href}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.02]"
              >
                <span
                  className={cn(
                    'w-12 shrink-0 text-xs tabular-nums',
                    bill.status === 'vencida' ? 'text-red-300' : 'text-zinc-500',
                  )}
                >
                  {shortDate(bill.dueDate)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-zinc-200">{bill.description}</span>
                  <span className="text-xs text-zinc-500">
                    {bill.side === 'pagar' ? 'A pagar' : 'A receber'}
                  </span>
                </span>
                <StatusBadge status={bill.status} labels={bill.side === 'receber' ? { vencida: 'Atrasada' } : undefined} />
                <span
                  className={cn(
                    'w-28 shrink-0 text-right text-sm tabular-nums',
                    bill.side === 'pagar' ? 'text-zinc-200' : 'text-emerald-400',
                  )}
                >
                  {bill.side === 'pagar' ? '−' : '+'} {money(bill.amount)}
                </span>
              </Link>
            ))}
          </Card>
        </Section>

        <div className="grid content-start gap-8">
          <Section title="Resultado do mês">
            <Card className="grid gap-3 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-400">Receitas</span>
                <span className="tabular-nums text-emerald-400">{money(income)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Despesas</span>
                <span className="tabular-nums text-zinc-200">− {money(expenseTotal)}</span>
              </div>
              <div className="flex justify-between border-t border-zinc-800 pt-3 font-medium">
                <span>Resultado</span>
                <span className={cn('tabular-nums', result >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                  {money(result)}
                </span>
              </div>
              <p className="text-xs text-zinc-500">
                Empréstimos recebidos e pagamentos de fatura ficam fora do resultado.
              </p>
            </Card>
          </Section>

          <Section title="Gastos por categoria">
            <Card className="grid gap-3 p-4">
              {expenses.length === 0 && <p className="text-sm text-zinc-500">Nenhum gasto neste mês.</p>}
              {expenses.map(({ category, amount }) => (
                <div key={category.id} className="grid gap-1.5">
                  <div className="flex justify-between text-sm">
                    <CategoryLabel categoryId={category.id} />
                    <span className="tabular-nums text-zinc-300">{money(amount)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={cn('h-full rounded-full', category.color)}
                      style={{ width: `${(amount / (expenses[0]?.amount || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </Card>
          </Section>
        </div>
      </div>
    </div>
  )
}
