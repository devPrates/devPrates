// Gravações do financeiro. Recebem a transação já aberta e conferem o que o
// banco não confere (tipo da conta, natureza da categoria, item arquivado,
// fatura paga). Erros que o usuário pode resolver são FinanceError.
import { randomUUID } from 'node:crypto'
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm'
import type { Tx } from '@/app/lib/db'
import * as s from '@/app/lib/db/schema'
import { addMonths, dayOfMonth } from './dates'
import { createLedger, planMonths } from './finance'
import { loadFinance } from './load'
import type {
  AccountInput,
  BillInput,
  CashInput,
  CategoryInput,
  LoanInput,
  PayInvoiceInput,
  PurchaseInput,
  SettleInput,
  TagInput,
  TransferInput,
} from './schemas'

export class FinanceError extends Error {}

const NOT_FOUND = 'Este registro não existe mais. Atualize a página.'

const monthOf = (date: string) => date.slice(0, 7)

// ---------- Conferências ----------

// `current` é a conta/categoria que o registro já usava: continua valendo ao
// editar, mesmo arquivada.
async function checkAccount(tx: Tx, id: string, type: 'dinheiro' | 'credito', current?: string | null) {
  const [account] = await tx.select().from(s.accounts).where(eq(s.accounts.id, id))
  if (!account) throw new FinanceError('Conta bancária ou cartão não encontrado.')
  if ((account.kind === 'credito') !== (type === 'credito'))
    throw new FinanceError(type === 'credito' ? 'Escolha um cartão ou crédito.' : 'Escolha uma conta bancária ou carteira.')
  if (account.archivedAt && id !== current) throw new FinanceError(`${account.name} está arquivado(a).`)
}

async function checkCategory(tx: Tx, id: string, kind: 'despesa' | 'receita', current?: string, allowLoan = false) {
  const [category] = await tx.select().from(s.categories).where(eq(s.categories.id, id))
  if (!category) throw new FinanceError('Categoria não encontrada.')
  // Empréstimo de pessoa (entra e é devolvido) não é receita nem despesa.
  const loan = allowLoan && category.systemKey === 'emprestimo-recebido'
  if (category.kind !== kind && !loan) throw new FinanceError(`Escolha uma categoria de ${kind}.`)
  if (category.archivedAt && id !== current) throw new FinanceError(`A categoria ${category.name} está arquivada.`)
}

// Trava compartilhada pelas gravações de crédito: impede que um pagamento de
// fatura e um item novo na mesma fatura aconteçam ao mesmo tempo.
async function lockCreditAccounts(tx: Tx, ids: string[]) {
  const unique = Array.from(new Set(ids)).sort()
  await tx.select({ id: s.accounts.id }).from(s.accounts).where(inArray(s.accounts.id, unique)).orderBy(s.accounts.id).for('update')
}

type PlanRow = { creditAccountId: string; installments: number; firstInstallment: number; firstInvoiceMonth: string }

async function hasPaidInvoice(tx: Tx, plan: PlanRow) {
  const months = planMonths({ ...plan, firstInvoiceMonth: monthOf(plan.firstInvoiceMonth) }).map((p) => `${p.month}-01`)
  const [paid] = await tx
    .select({ id: s.invoicePayments.id })
    .from(s.invoicePayments)
    .where(and(eq(s.invoicePayments.creditAccountId, plan.creditAccountId), inArray(s.invoicePayments.invoiceMonth, months)))
    .limit(1)
  return !!paid
}

async function checkOpenInvoices(tx: Tx, plan: PlanRow) {
  if (await hasPaidInvoice(tx, plan))
    throw new FinanceError('Uma das faturas dessas parcelas já está paga. Desfaça o pagamento dela antes.')
}

// ---------- Tags ----------

const TAG_TABLES = {
  cash: { table: s.cashEntryTags, owner: s.cashEntryTags.cashEntryId },
  payable: { table: s.payableTags, owner: s.payableTags.payableId },
  receivable: { table: s.receivableTags, owner: s.receivableTags.receivableId },
  purchase: { table: s.creditPurchaseTags, owner: s.creditPurchaseTags.creditPurchaseId },
} as const

async function setTags(
  tx: Tx,
  kind: keyof typeof TAG_TABLES,
  ownerId: string,
  input: { tagIds: string[]; newTags: string[] },
) {
  const ids = new Set(input.tagIds)
  for (const name of input.newTags) {
    await tx.insert(s.tags).values({ name, color: 'bg-zinc-400' }).onConflictDoNothing()
    const [tag] = await tx.select().from(s.tags).where(sql`lower(${s.tags.name}) = lower(${name})`)
    ids.add(tag.id)
    // Reusar o nome de uma tag arquivada traz ela de volta.
    if (tag.archivedAt) await tx.update(s.tags).set({ archivedAt: null }).where(eq(s.tags.id, tag.id))
  }
  const { table, owner } = TAG_TABLES[kind]
  await tx.delete(table).where(eq(owner, ownerId))
  const tagIds = Array.from(ids)
  if (!tagIds.length) return
  switch (kind) {
    case 'cash':
      return void (await tx.insert(s.cashEntryTags).values(tagIds.map((tagId) => ({ cashEntryId: ownerId, tagId }))))
    case 'payable':
      return void (await tx.insert(s.payableTags).values(tagIds.map((tagId) => ({ payableId: ownerId, tagId }))))
    case 'receivable':
      return void (await tx.insert(s.receivableTags).values(tagIds.map((tagId) => ({ receivableId: ownerId, tagId }))))
    case 'purchase':
      return void (await tx.insert(s.creditPurchaseTags).values(tagIds.map((tagId) => ({ creditPurchaseId: ownerId, tagId }))))
  }
}

// ---------- Contas ----------

async function accountInUse(tx: Tx, id: string) {
  const rows = await Promise.all([
    tx.select({ id: s.cashEntries.id }).from(s.cashEntries).where(eq(s.cashEntries.accountId, id)).limit(1),
    tx.select({ id: s.transfers.id }).from(s.transfers).where(or(eq(s.transfers.fromAccountId, id), eq(s.transfers.toAccountId, id))).limit(1),
    tx.select({ id: s.payables.id }).from(s.payables).where(eq(s.payables.settledAccountId, id)).limit(1),
    tx.select({ id: s.receivables.id }).from(s.receivables).where(eq(s.receivables.settledAccountId, id)).limit(1),
    tx.select({ id: s.creditPurchases.id }).from(s.creditPurchases).where(eq(s.creditPurchases.creditAccountId, id)).limit(1),
    tx.select({ id: s.loans.id }).from(s.loans).where(or(eq(s.loans.creditAccountId, id), eq(s.loans.depositAccountId, id))).limit(1),
    tx.select({ id: s.invoicePayments.id }).from(s.invoicePayments).where(or(eq(s.invoicePayments.creditAccountId, id), eq(s.invoicePayments.paidFromAccountId, id))).limit(1),
  ])
  return rows.some((r) => r.length > 0)
}

export async function saveAccount(tx: Tx, input: AccountInput, id?: string) {
  if (!id) {
    const [row] = await tx.insert(s.accounts).values(input).returning({ id: s.accounts.id })
    return row.id
  }
  const [old] = await tx.select().from(s.accounts).where(eq(s.accounts.id, id)).for('update')
  if (!old) throw new FinanceError(NOT_FOUND)
  // Corrente, carteira e poupança funcionam igual. Crédito não tem saldo, então
  // a troca só vale antes do primeiro lançamento.
  if ((old.kind === 'credito') !== (input.kind === 'credito') && (await accountInUse(tx, id)))
    throw new FinanceError('Já há lançamentos neste cadastro, então não dá para trocar entre banco e crédito. Crie outro e arquive este.')
  await tx.update(s.accounts).set(input).where(eq(s.accounts.id, id))
  return id
}

export async function archiveAccount(tx: Tx, id: string, archived: boolean) {
  if (archived) {
    const ledger = createLedger(await loadFinance(tx))
    const account = ledger.accountOf(id)
    if (!account) throw new FinanceError(NOT_FOUND)
    if (account.kind === 'credito') {
      if (ledger.creditUsage(id).used > 0) throw new FinanceError('Ainda há faturas em aberto neste cartão ou crédito.')
    } else if (ledger.balanceOf(id) !== 0) {
      throw new FinanceError('Zere o saldo (com uma transferência, por exemplo) antes de arquivar.')
    }
  }
  await tx.update(s.accounts).set({ archivedAt: archived ? new Date() : null }).where(eq(s.accounts.id, id))
}

export async function deleteAccount(tx: Tx, id: string) {
  await tx.delete(s.accounts).where(eq(s.accounts.id, id))
}

// ---------- Categorias e tags ----------

async function editableCategory(tx: Tx, id: string) {
  const [old] = await tx.select().from(s.categories).where(eq(s.categories.id, id))
  if (!old) throw new FinanceError(NOT_FOUND)
  if (old.systemKey) throw new FinanceError('Esta categoria é do sistema e não pode ser alterada.')
  return old
}

export async function saveCategory(tx: Tx, input: CategoryInput, id?: string) {
  if (!id) {
    const [row] = await tx.insert(s.categories).values(input).returning({ id: s.categories.id })
    return row.id
  }
  const old = await editableCategory(tx, id)
  if (old.kind !== input.kind) throw new FinanceError('A natureza da categoria não pode mudar.')
  await tx.update(s.categories).set(input).where(eq(s.categories.id, id))
  return id
}

export async function archiveCategory(tx: Tx, id: string, archived: boolean) {
  await editableCategory(tx, id)
  await tx.update(s.categories).set({ archivedAt: archived ? new Date() : null }).where(eq(s.categories.id, id))
}

export async function deleteCategory(tx: Tx, id: string) {
  await editableCategory(tx, id)
  await tx.delete(s.categories).where(eq(s.categories.id, id))
}

export async function saveTag(tx: Tx, input: TagInput, id?: string) {
  if (!id) {
    const [row] = await tx.insert(s.tags).values(input).returning({ id: s.tags.id })
    return row.id
  }
  const rows = await tx.update(s.tags).set(input).where(eq(s.tags.id, id)).returning({ id: s.tags.id })
  if (!rows.length) throw new FinanceError(NOT_FOUND)
  return id
}

export async function archiveTag(tx: Tx, id: string, archived: boolean) {
  await tx.update(s.tags).set({ archivedAt: archived ? new Date() : null }).where(eq(s.tags.id, id))
}

export async function deleteTag(tx: Tx, id: string) {
  await tx.delete(s.tags).where(eq(s.tags.id, id))
}

// ---------- À vista e transferências ----------

export async function saveCash(tx: Tx, input: CashInput, id?: string) {
  const { amount, tagIds, newTags, ...rest } = input
  const [old] = id ? await tx.select().from(s.cashEntries).where(eq(s.cashEntries.id, id)) : []
  if (id && !old) throw new FinanceError(NOT_FOUND)
  await checkAccount(tx, rest.accountId, 'dinheiro', old?.accountId)
  await checkCategory(tx, rest.categoryId, rest.direction === 'saida' ? 'despesa' : 'receita', old?.categoryId, true)
  const values = { ...rest, amountCents: amount }
  let rowId = id
  if (rowId) await tx.update(s.cashEntries).set(values).where(eq(s.cashEntries.id, rowId))
  else rowId = (await tx.insert(s.cashEntries).values(values).returning({ id: s.cashEntries.id }))[0].id
  await setTags(tx, 'cash', rowId, { tagIds, newTags })
  return rowId
}

export async function deleteCash(tx: Tx, id: string) {
  await tx.delete(s.cashEntries).where(eq(s.cashEntries.id, id))
}

export async function saveTransfer(tx: Tx, input: TransferInput, id?: string) {
  const { amount, ...rest } = input
  const [old] = id ? await tx.select().from(s.transfers).where(eq(s.transfers.id, id)) : []
  if (id && !old) throw new FinanceError(NOT_FOUND)
  await checkAccount(tx, rest.fromAccountId, 'dinheiro', old?.fromAccountId)
  await checkAccount(tx, rest.toAccountId, 'dinheiro', old?.toAccountId)
  const values = { ...rest, amountCents: amount }
  if (id) {
    await tx.update(s.transfers).set(values).where(eq(s.transfers.id, id))
    return id
  }
  return (await tx.insert(s.transfers).values(values).returning({ id: s.transfers.id }))[0].id
}

export async function deleteTransfer(tx: Tx, id: string) {
  await tx.delete(s.transfers).where(eq(s.transfers.id, id))
}

// ---------- Contas a pagar e a receber ----------

export type BillKind = 'pagar' | 'receber'

const UNDO_FIRST = 'Esta conta já foi baixada. Desfaça a baixa antes.'

// FOR UPDATE: duas baixas ao mesmo tempo não podem passar as duas.
async function findBill(tx: Tx, kind: BillKind, id: string) {
  const [row] =
    kind === 'pagar'
      ? await tx.select().from(s.payables).where(eq(s.payables.id, id)).for('update')
      : await tx.select().from(s.receivables).where(eq(s.receivables.id, id)).for('update')
  if (!row) throw new FinanceError(NOT_FOUND)
  return row
}

type BillRow = {
  description: string
  categoryId: string
  amountCents: number
  dueDate: string
  party: string | null
  recurrenceId: string | null
}

// As duas tabelas só diferem no nome do fornecedor/cliente.
const payableRow = ({ party, ...row }: Partial<BillRow>) => ({ ...row, ...(party !== undefined ? { supplier: party } : {}) })
const receivableRow = ({ party, ...row }: Partial<BillRow>) => ({ ...row, ...(party !== undefined ? { customer: party } : {}) })

async function insertBill(tx: Tx, kind: BillKind, row: BillRow) {
  const { party, ...rest } = row
  const [created] =
    kind === 'pagar'
      ? await tx.insert(s.payables).values({ ...rest, supplier: party }).returning({ id: s.payables.id })
      : await tx.insert(s.receivables).values({ ...rest, customer: party }).returning({ id: s.receivables.id })
  return created.id
}

async function updateBill(tx: Tx, kind: BillKind, id: string, row: Partial<BillRow>) {
  if (!Object.keys(row).length) return
  if (kind === 'pagar') await tx.update(s.payables).set(payableRow(row)).where(eq(s.payables.id, id))
  else await tx.update(s.receivables).set(receivableRow(row)).where(eq(s.receivables.id, id))
}

// Próximas da mesma série, ainda em aberto.
async function nextBills(tx: Tx, kind: BillKind, bill: { recurrenceId: string | null; dueDate: string }) {
  if (!bill.recurrenceId) return []
  const t = kind === 'pagar' ? s.payables : s.receivables
  return tx
    .select({ id: t.id, dueDate: t.dueDate })
    .from(t)
    .where(and(eq(t.recurrenceId, bill.recurrenceId), gt(t.dueDate, bill.dueDate), isNull(t.settledAt)))
    .for('update')
}

async function billTags(tx: Tx, kind: BillKind, id: string) {
  const rows =
    kind === 'pagar'
      ? await tx.select({ id: s.payableTags.tagId }).from(s.payableTags).where(eq(s.payableTags.payableId, id))
      : await tx.select({ id: s.receivableTags.tagId }).from(s.receivableTags).where(eq(s.receivableTags.receivableId, id))
  return rows.map((r) => r.id).sort()
}

export async function saveBill(tx: Tx, kind: BillKind, input: BillInput, id?: string) {
  const { amount, tagIds, newTags, repeat, scope, ...rest } = input
  const old = id ? await findBill(tx, kind, id) : undefined
  if (old?.settledAt && old.amountCents !== amount)
    throw new FinanceError('O valor não pode mudar depois da baixa. Desfaça a baixa antes.')
  if (old?.settledAt && scope === 'proximas') throw new FinanceError('Para mudar as próximas, edite uma que ainda esteja em aberto.')
  if (old?.recurrenceId && repeat > 1) throw new FinanceError('Esta conta já é mensal.')
  await checkCategory(tx, rest.categoryId, kind === 'pagar' ? 'despesa' : 'receita', old?.categoryId, true)

  const values = { ...rest, amountCents: amount }
  const tagKind = kind === 'pagar' ? 'payable' : 'receivable'
  const recurrenceId = repeat > 1 ? randomUUID() : (old?.recurrenceId ?? null)
  const oldTags = id ? await billTags(tx, kind, id) : []
  const next = old && scope === 'proximas' ? await nextBills(tx, kind, old) : []

  const rowId = id ?? (await insertBill(tx, kind, { ...values, recurrenceId }))
  if (id) await updateBill(tx, kind, id, { ...values, recurrenceId })
  await setTags(tx, tagKind, rowId, { tagIds, newTags })
  // Já com as tags novas criadas.
  const tags = await billTags(tx, kind, rowId)

  const [y, m] = values.dueDate.split('-')
  const day = Number(values.dueDate.slice(8))
  for (let i = 1; i < repeat; i++) {
    const dueDate = dayOfMonth(addMonths(`${y}-${m}`, i), day)
    const copy = await insertBill(tx, kind, { ...values, dueDate, recurrenceId })
    await setTags(tx, tagKind, copy, { tagIds: tags, newTags: [] })
  }

  if (old && next.length) {
    // Só o que mudou: não apaga o valor ajustado de um mês específico.
    const oldParty = 'supplier' in old ? old.supplier : old.customer
    const changed: Partial<BillRow> = {
      ...(old.description !== values.description ? { description: values.description } : {}),
      ...(old.categoryId !== values.categoryId ? { categoryId: values.categoryId } : {}),
      ...(old.amountCents !== amount ? { amountCents: amount } : {}),
      ...(oldParty !== values.party ? { party: values.party } : {}),
    }
    const tagsChanged = oldTags.join() !== tags.join()
    const dayChanged = old.dueDate.slice(8) !== values.dueDate.slice(8)
    for (const bill of next) {
      await updateBill(tx, kind, bill.id, {
        ...changed,
        ...(dayChanged ? { dueDate: dayOfMonth(monthOf(bill.dueDate), day) } : {}),
      })
      if (tagsChanged) await setTags(tx, tagKind, bill.id, { tagIds: tags, newTags: [] })
    }
  }
  return rowId
}

export async function deleteBill(tx: Tx, kind: BillKind, id: string) {
  const old = await findBill(tx, kind, id)
  if (old.settledAt) throw new FinanceError(UNDO_FIRST)
  if (kind === 'pagar') await tx.delete(s.payables).where(eq(s.payables.id, id))
  else await tx.delete(s.receivables).where(eq(s.receivables.id, id))
}

// Esta e as próximas em aberto da série.
export async function deleteBillSeries(tx: Tx, kind: BillKind, id: string) {
  const old = await findBill(tx, kind, id)
  if (old.settledAt) throw new FinanceError(UNDO_FIRST)
  const ids = [id, ...(await nextBills(tx, kind, old)).map((n) => n.id)]
  if (kind === 'pagar') await tx.delete(s.payables).where(inArray(s.payables.id, ids))
  else await tx.delete(s.receivables).where(inArray(s.receivables.id, ids))
}

export async function settleBill(tx: Tx, kind: BillKind, id: string, input: SettleInput) {
  const old = await findBill(tx, kind, id)
  if (old.settledAt) throw new FinanceError('Esta conta já foi baixada.')
  await checkAccount(tx, input.accountId, 'dinheiro')
  const values = {
    settledAt: input.date,
    settledAccountId: input.accountId,
    // Em contas a receber, o valor é sempre o combinado.
    settledAmountCents: kind === 'pagar' ? input.amount : old.amountCents,
  }
  if (kind === 'pagar') await tx.update(s.payables).set(values).where(eq(s.payables.id, id))
  else await tx.update(s.receivables).set(values).where(eq(s.receivables.id, id))
}

export async function undoSettle(tx: Tx, kind: BillKind, id: string) {
  await findBill(tx, kind, id)
  const values = { settledAt: null, settledAccountId: null, settledAmountCents: null }
  if (kind === 'pagar') await tx.update(s.payables).set(values).where(eq(s.payables.id, id))
  else await tx.update(s.receivables).set(values).where(eq(s.receivables.id, id))
}

// ---------- Compras no crédito e empréstimos ----------

// Só o que muda as faturas: descrição, categoria e tags são livres.
const samePlan = (a: PlanRow, b: PlanRow) =>
  a.creditAccountId === b.creditAccountId &&
  a.installments === b.installments &&
  a.firstInstallment === b.firstInstallment &&
  monthOf(a.firstInvoiceMonth) === monthOf(b.firstInvoiceMonth)

export async function savePurchase(tx: Tx, input: PurchaseInput, id?: string) {
  const { total, tagIds, newTags, ...rest } = input
  const [old] = id ? await tx.select().from(s.creditPurchases).where(eq(s.creditPurchases.id, id)).for('update') : []
  if (id && !old) throw new FinanceError(NOT_FOUND)
  await checkAccount(tx, rest.creditAccountId, 'credito', old?.creditAccountId)
  await checkCategory(tx, rest.categoryId, 'despesa', old?.categoryId)
  if (!old || !samePlan(old, rest) || old.totalCents !== total) {
    await lockCreditAccounts(tx, [rest.creditAccountId, ...(old ? [old.creditAccountId] : [])])
    if (old) await checkOpenInvoices(tx, old)
    await checkOpenInvoices(tx, rest)
  }
  const values = { ...rest, totalCents: total }
  let rowId = id
  if (rowId) await tx.update(s.creditPurchases).set(values).where(eq(s.creditPurchases.id, rowId))
  else rowId = (await tx.insert(s.creditPurchases).values(values).returning({ id: s.creditPurchases.id }))[0].id
  await setTags(tx, 'purchase', rowId, { tagIds, newTags })
  return rowId
}

export async function deletePurchase(tx: Tx, id: string) {
  const [old] = await tx.select().from(s.creditPurchases).where(eq(s.creditPurchases.id, id)).for('update')
  if (!old) throw new FinanceError(NOT_FOUND)
  await lockCreditAccounts(tx, [old.creditAccountId])
  await checkOpenInvoices(tx, old)
  await tx.delete(s.creditPurchases).where(eq(s.creditPurchases.id, id))
}

export async function saveLoan(tx: Tx, input: LoanInput, id?: string) {
  const { principal, installmentAmount, ...rest } = input
  const [old] = id ? await tx.select().from(s.loans).where(eq(s.loans.id, id)).for('update') : []
  if (id && !old) throw new FinanceError(NOT_FOUND)
  await checkAccount(tx, rest.creditAccountId, 'credito', old?.creditAccountId)
  if (rest.depositAccountId) await checkAccount(tx, rest.depositAccountId, 'dinheiro', old?.depositAccountId)
  if (!old || !samePlan(old, rest) || old.installmentAmountCents !== installmentAmount) {
    await lockCreditAccounts(tx, [rest.creditAccountId, ...(old ? [old.creditAccountId] : [])])
    if (old) await checkOpenInvoices(tx, old)
    await checkOpenInvoices(tx, rest)
  }
  const values = { ...rest, principalCents: principal, installmentAmountCents: installmentAmount }
  if (id) {
    await tx.update(s.loans).set(values).where(eq(s.loans.id, id))
    return id
  }
  return (await tx.insert(s.loans).values(values).returning({ id: s.loans.id }))[0].id
}

export async function deleteLoan(tx: Tx, id: string) {
  const [old] = await tx.select().from(s.loans).where(eq(s.loans.id, id)).for('update')
  if (!old) throw new FinanceError(NOT_FOUND)
  await lockCreditAccounts(tx, [old.creditAccountId])
  await checkOpenInvoices(tx, old)
  await tx.delete(s.loans).where(eq(s.loans.id, id))
}

// ---------- Faturas ----------

// O total vem dos itens no banco, não do navegador.
export async function payInvoice(tx: Tx, input: PayInvoiceInput) {
  await lockCreditAccounts(tx, [input.creditAccountId])
  await checkAccount(tx, input.accountId, 'dinheiro')
  const ledger = createLedger(await loadFinance(tx))
  const invoice = ledger.invoiceOf(input.creditAccountId, monthOf(input.month))
  if (!invoice) throw new FinanceError('Não há fatura nesse mês.')
  if (invoice.payment) throw new FinanceError('Esta fatura já está paga.')
  const [row] = await tx
    .insert(s.invoicePayments)
    .values({
      creditAccountId: input.creditAccountId,
      invoiceMonth: input.month,
      paidAt: input.date,
      paidFromAccountId: input.accountId,
      amountCents: Math.round(invoice.total * 100),
    })
    .returning({ id: s.invoicePayments.id })
  return row.id
}

export async function undoInvoicePayment(tx: Tx, id: string) {
  await tx.delete(s.invoicePayments).where(eq(s.invoicePayments.id, id))
}
