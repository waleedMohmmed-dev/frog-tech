import type {
  Payment,
  PaymentStatus,
  Project,
  ProjectPaymentState,
} from '@/lib/types'

// All money math is done in integer minor units (cents) to avoid float drift.
// Amounts are stored as major units (e.g. 1500.50) and converted on the fly.

export function toMinor(amount: number): number {
  return Math.round(amount * 100)
}

export function toMajor(minor: number): number {
  return minor / 100
}

/** Defensive: treat legacy statuses ('paid'/'partial') as confirmed. */
export function isConfirmedPayment(p: Pick<Payment, 'status'>): boolean {
  const s = p.status as string
  return s === 'confirmed' || s === 'paid' || s === 'partial'
}

export function confirmedPayments(payments: Payment[]): Payment[] {
  return payments.filter(isConfirmedPayment)
}

export function pendingPayments(payments: Payment[]): Payment[] {
  return payments.filter((p) => p.status === 'pending')
}

export function cancelledPayments(payments: Payment[]): Payment[] {
  return payments.filter((p) => p.status === 'cancelled')
}

export function sumConfirmedMinor(payments: Payment[], currency?: string): number {
  return confirmedPayments(payments)
    .filter((p) => !currency || p.currency === currency)
    .reduce((acc, p) => acc + toMinor(p.amount), 0)
}

export function sumByCurrency(payments: Payment[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const p of confirmedPayments(payments)) {
    map.set(p.currency, (map.get(p.currency) ?? 0) + toMinor(p.amount))
  }
  return map
}

export interface ProjectFinance {
  price: number | null
  currency: string
  paidMinor: number
  paid: number
  balance: number | null
  progressPct: number | null
  state: ProjectPaymentState
  hasAgreement: boolean
}

export function computeProjectFinance(
  project: Pick<Project, 'id' | 'price' | 'currency'>,
  payments: Payment[],
): ProjectFinance {
  const projectPayments = payments.filter((p) => p.projectId === project.id)
  return computeFinanceFor(project.price, project.currency ?? 'EGP', projectPayments)
}

export function computeFinanceFor(
  price: number | null | undefined,
  currency: string,
  payments: Payment[],
): ProjectFinance {
  const validPrice =
    typeof price === 'number' && Number.isFinite(price) && price >= 0 ? price : null
  const paidMinor = sumConfirmedMinor(payments, validPrice != null ? currency : undefined)
  const paid = toMajor(paidMinor)

  let state: ProjectPaymentState = 'unpaid'
  let balance: number | null = null
  let progressPct: number | null = null

  if (validPrice != null && validPrice > 0) {
    balance = toMajor(toMinor(validPrice) - paidMinor)
    progressPct = Math.min(100, Math.round((paidMinor / toMinor(validPrice)) * 100))
    if (paidMinor === 0) state = 'unpaid'
    else if (paidMinor < toMinor(validPrice)) state = 'partial'
    else if (paidMinor === toMinor(validPrice)) state = 'fully_paid'
    else state = 'overpaid'
  } else if (paidMinor > 0) {
    // Payments exist but no agreed price — treat as fully covered unknown.
    state = 'fully_paid'
    progressPct = 100
  }

  return {
    price: validPrice,
    currency,
    paidMinor,
    paid,
    balance,
    progressPct,
    state,
    hasAgreement: validPrice != null,
  }
}

export interface ClientFinanceSummary {
  byCurrency: Map<string, { value: number; received: number; outstanding: number }>
  totalValue: Map<string, number>
  totalReceived: Map<string, number>
  totalOutstanding: Map<string, number>
  paidProjects: number
  partialProjects: number
  unpaidProjects: number
}

export function computeClientFinance(
  clientProjects: Project[],
  payments: Payment[],
): ClientFinanceSummary {
  const summary: ClientFinanceSummary = {
    byCurrency: new Map(),
    totalValue: new Map(),
    totalReceived: new Map(),
    totalOutstanding: new Map(),
    paidProjects: 0,
    partialProjects: 0,
    unpaidProjects: 0,
  }

  for (const project of clientProjects) {
    const currency = project.currency ?? 'EGP'
    const projectPayments = payments.filter((p) => p.projectId === project.id)
    const finance = computeFinanceFor(project.price, currency, projectPayments)

    if (finance.hasAgreement) {
      const cur = finance.currency
      summary.totalValue.set(cur, (summary.totalValue.get(cur) ?? 0) + toMinor(finance.price!))
      summary.totalReceived.set(
        cur,
        (summary.totalReceived.get(cur) ?? 0) + finance.paidMinor,
      )
      const outstandingMinor = Math.max(0, toMinor(finance.price!) - finance.paidMinor)
      summary.totalOutstanding.set(
        cur,
        (summary.totalOutstanding.get(cur) ?? 0) + outstandingMinor,
      )

      const entry = summary.byCurrency.get(cur) ?? { value: 0, received: 0, outstanding: 0 }
      entry.value += toMinor(finance.price!)
      entry.received += finance.paidMinor
      entry.outstanding += outstandingMinor
      summary.byCurrency.set(cur, entry)
    } else if (finance.paidMinor > 0) {
      const cur = finance.currency
      summary.totalReceived.set(
        cur,
        (summary.totalReceived.get(cur) ?? 0) + finance.paidMinor,
      )
      const entry = summary.byCurrency.get(cur) ?? { value: 0, received: 0, outstanding: 0 }
      entry.received += finance.paidMinor
      summary.byCurrency.set(cur, entry)
    }

    if (finance.state === 'fully_paid' || finance.state === 'overpaid') {
      summary.paidProjects++
    } else if (finance.state === 'partial') {
      summary.partialProjects++
    } else {
      summary.unpaidProjects++
    }
  }

  return summary
}

export const PAYMENT_STATE_BADGE: Record<
  ProjectPaymentState,
  'default' | 'primary' | 'success' | 'warning' | 'danger'
> = {
  unpaid: 'default',
  partial: 'warning',
  fully_paid: 'success',
  overpaid: 'danger',
}
