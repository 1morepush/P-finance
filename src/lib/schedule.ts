import type { Debt, DebtProduct, Expense } from '../types'
import { PRODUCT_CADENCE, PRODUCT_LABEL, type Cadence } from '../types'
import { activeDebts, estimatePayoffMonths, potentialDebts } from './finance'

export type { Cadence }

/**
 * How often each product bills. Pay-in-4 plans run every two weeks, not monthly —
 * modelling them as monthly would put their payments in the wrong months entirely.
 */
export const PAYMENT_CADENCE: Record<DebtProduct, Cadence> = PRODUCT_CADENCE

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function isDate(value: string | undefined): value is string {
  return Boolean(value && ISO_DATE.test(value))
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Adds months, clamping to the last day of a shorter target month (Jan 31 -> Feb 28). */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  const daysInMonth = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  t.setUTCDate(Math.min(d, daysInMonth))
  return t.toISOString().slice(0, 10)
}

/**
 * How many payments are left: balance ÷ payment, rounded up — but to the cent
 * first. Two payments off a three-payment balance can leave a stray fraction of a cent in floating
 * point, which a bare ceil reads as two payments rather than one.
 */
export function paymentsLeft(balance: number, payment: number): number {
  return Math.ceil(Math.round((balance / payment) * 1e6) / 1e6)
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/**
 * Days between instalments of a two-weekly plan. Usually 14, but not always:
 * PayPal can space a plan 16 days apart rather than 14. When
 * the recorded final date splits the remaining payments into equal whole-day
 * gaps, those gaps are the schedule; otherwise it is the usual fortnight.
 */
export function cycleDays(debt: Debt): number {
  const payment = debt.monthlyPayment ?? 0
  if (payment <= 0 || !isDate(debt.nextDue) || !isDate(debt.finalPaymentDate)) return 14
  const gaps = paymentsLeft(debt.balance, payment) - 1
  if (gaps < 1) return 14
  const span = daysBetween(debt.nextDue, debt.finalPaymentDate)
  const gap = span / gaps
  return Number.isInteger(gap) && gap >= 7 && gap <= 21 ? gap : 14
}

function step(debt: Debt & { nextDue: string }, cadence: Cadence, n: number): string {
  return cadence === 'biweekly' ? addDays(debt.nextDue, cycleDays(debt) * n) : addMonths(debt.nextDue, n)
}

export interface ScheduledPayment {
  /** The debt's id — or, for a recurring cost, `bill:` and the cost's id, so the two can never collide. */
  debtId: string
  debtName: string
  /** `bill` marks a subscription or bill: money that leaves on a day, but not a debt. */
  product: DebtProduct | 'bill'
  /** Set only on a subscription or bill, naming the living cost it came from. */
  expenseId?: string
  date: string
  amount: number
  isFinal: boolean
  /** From an unconfirmed debt — shown, but kept out of the confirmed totals. */
  isPotential: boolean
  /**
   * Set on a planned cost known only as a range: the bottom of it. `amount`
   * is then the top, which is what gets budgeted.
   */
  estimateLow?: number
}

/**
 * Projects the remaining payments for one debt.
 *
 * Fixed installment plans (Affirm/Klarna/PayPal) quote a balance that already
 * includes their financing charge, so the count is simply balance / payment.
 * Revolving credit accrues interest on the outstanding balance instead, so its
 * count comes from amortisation — dividing would badly understate it.
 */
export function projectPayments(debt: Debt): ScheduledPayment[] {
  if (debt.balance <= 0 || !isDate(debt.nextDue)) return []
  const cadence = PAYMENT_CADENCE[debt.product]
  const payment = debt.monthlyPayment ?? 0
  const base = {
    debtId: debt.id,
    debtName: debt.name,
    product: debt.product,
    isPotential: debt.status === 'potential',
  }

  // No recurring plan (an informal debt with a date on it): a single settlement
  // of the whole balance on that date.
  if (!cadence || payment <= 0) {
    return [{ ...base, date: debt.nextDue, amount: debt.balance, isFinal: true }]
  }

  const count =
    debt.product === 'credit_card' && debt.apr > 0
      ? (estimatePayoffMonths(debt.balance, debt.apr, payment) ?? 0)
      : paymentsLeft(debt.balance, payment)
  if (count <= 0) return []

  const out: ScheduledPayment[] = []
  for (let i = 0; i < count; i++) {
    const isFinal = i === count - 1
    // Only fixed plans have a clean remainder; a revolving final payment is an
    // approximation either way, so keep it at the regular amount.
    const remainder = debt.balance - payment * (count - 1)
    const amount =
      isFinal && debt.product !== 'credit_card' && remainder > 0 && remainder < payment
        ? remainder
        : payment
    out.push({ ...base, date: step({ ...debt, nextDue: debt.nextDue }, cadence, i), amount, isFinal })
  }
  return out
}

/** Every remaining payment, earliest first. Unconfirmed debts are opt-in. */
export function allPayments(debts: Debt[], includePotential = false): ScheduledPayment[] {
  const pool = includePotential ? [...activeDebts(debts), ...potentialDebts(debts)] : activeDebts(debts)
  return pool
    .flatMap(projectPayments)
    .sort((a, b) => a.date.localeCompare(b.date) || a.debtName.localeCompare(b.debtName))
}

/** Sums only confirmed payments, leaving unconfirmed ones out of the figure. */
export function sumConfirmed(payments: ScheduledPayment[]): number {
  return sumPayments(payments.filter((p) => !p.isPotential))
}

export function sumPotential(payments: ScheduledPayment[]): number {
  return sumPayments(payments.filter((p) => p.isPotential))
}

/** The YYYY-MM after the given one. */
export function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
}

/** The YYYY-MM before the given one. */
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
}

/**
 * What lands in the opening stretch of the following month — the figure to have
 * ready before a month closes, so a month-end balance isn't mistaken for slack.
 */
export function openingOfNextMonth(
  payments: ScheduledPayment[],
  month: string,
  days = 14,
): ScheduledPayment[] {
  const start = `${nextMonth(month)}-01`
  return paymentsBetween(payments, start, addDays(start, days - 1))
}

export function paymentsBetween(
  payments: ScheduledPayment[],
  fromISO: string,
  toISO: string,
): ScheduledPayment[] {
  return payments.filter((p) => p.date >= fromISO && p.date <= toISO)
}

export function sumPayments(payments: ScheduledPayment[]): number {
  return payments.reduce((s, p) => s + p.amount, 0)
}

/**
 * Total falling due within the next `days` days, today included — so 14 means
 * today through the 13th day out, the same count `scheduledInDays` uses. They
 * used to differ by a day, which put a $286 payment inside one figure and
 * outside the other on the same screen.
 */
export function dueWithin(debts: Debt[], days: number, todayISO = today()): number {
  return sumPayments(paymentsBetween(allPayments(debts), todayISO, addDays(todayISO, days - 1)))
}

/**
 * Overdue plus what falls in the next `days` days: everything that has to be
 * found by then. The forward window alone is what every headline figure used,
 * and an instalment that went unpaid dropped out of all of them the day after
 * it was due — the one payment most worth seeing.
 */
export function owedWithin(
  debts: Debt[],
  days: number,
  todayISO = today(),
): { overdue: number; upcoming: number; total: number } {
  const overdue = overdueTotal(debts, todayISO)
  const upcoming = dueWithin(debts, days, todayISO)
  return { overdue, upcoming, total: overdue + upcoming }
}

/**
 * Payments whose date has already gone by and that are still standing.
 *
 * Only debts flagged `autoMarkPaid: false` can be here: everything else is
 * settled the moment its date passes. They matter because every other figure in
 * the app looks forward from today, so an unpaid instalment from last week is
 * invisible in all of them — the one kind of money most worth seeing.
 */
export function overduePayments(debts: Debt[], todayISO = today()): ScheduledPayment[] {
  return allPayments(debts).filter((p) => p.date < todayISO && !p.isPotential)
}

export function overdueTotal(debts: Debt[], todayISO = today()): number {
  return sumPayments(overduePayments(debts, todayISO))
}

/** The Sunday on or before the given date. Weeks run Sunday to Saturday. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -new Date(`${iso}T00:00:00Z`).getUTCDay())
}

/**
 * What is actually scheduled in a forward window, from real due dates.
 *
 * Replaces the old smoothed estimate. Spreading a monthly rate over the year
 * assumes every plan bills forever; the Pay-in-4 plans here are three payments
 * that finish in October, so any rate-based figure disagrees with the calendar
 * the moment you look at a specific month.
 */
export function scheduledInDays(debts: Debt[], days: number, from = today()): number {
  return sumConfirmed(paymentsBetween(allPayments(debts), from, addDays(from, days - 1)))
}

/**
 * The weekly share of what is genuinely coming. A 28-day window over exactly 4
 * weeks, so this is the mean of four whole weeks rather than an approximation
 * of one. Pass a Sunday to make it the mean of four calendar weeks.
 */
export function weeklyCommitment(debts: Debt[], from = today()): number {
  return scheduledInDays(debts, 28, from) / 4
}

/** Actual scheduled total for each of the next `count` calendar months. */
export function monthlyScheduled(
  debts: Debt[],
  count: number,
  from = today(),
): { month: string; total: number }[] {
  const all = allPayments(debts)
  const out: { month: string; total: number }[] = []
  let month = from.slice(0, 7)
  for (let i = 0; i < count; i++) {
    const start = i === 0 ? from : `${month}-01`
    const end = `${nextMonth(month)}-01`
    out.push({
      month,
      total: sumConfirmed(paymentsBetween(all, start, addDays(end, -1))),
    })
    month = nextMonth(month)
  }
  return out
}

/** The computed final payment date for one debt, or null if it has no schedule. */
export function projectedPayoffDate(debt: Debt): string | null {
  const p = projectPayments(debt)
  return p.length ? p[p.length - 1].date : null
}

/** When the last fixed-schedule (non-revolving) plan finishes. */
export function installmentFreeDate(debts: Debt[]): string | null {
  const dates = activeDebts(debts)
    .filter((d) => d.product !== 'credit_card')
    .map(projectedPayoffDate)
    .filter((d): d is string => Boolean(d))
  return dates.length ? dates.sort().at(-1)! : null
}

/** When every scheduled debt, revolving included, finishes. */
export function debtFreeDate(debts: Debt[]): string | null {
  const dates = activeDebts(debts)
    .map(projectedPayoffDate)
    .filter((d): d is string => Boolean(d))
  return dates.length ? dates.sort().at(-1)! : null
}

export interface ScheduleMismatch {
  debt: Debt
  stated: string
  computed: string
}

/**
 * Debts whose recorded final payment date disagrees with the schedule implied by
 * their balance, payment and cadence — usually a stale date rather than a real one.
 */
export function scheduleMismatches(debts: Debt[]): ScheduleMismatch[] {
  return activeDebts(debts).flatMap((debt) => {
    const computed = projectedPayoffDate(debt)
    if (!computed || !isDate(debt.finalPaymentDate) || debt.finalPaymentDate === computed) return []
    return [{ debt, stated: debt.finalPaymentDate, computed }]
  })
}

/**
 * The calendar date where the user is, as YYYY-MM-DD.
 *
 * Not `toISOString()`, which is UTC: from 8pm Eastern that reads as tomorrow,
 * so the app settled instalments the night before they fell due, moved the
 * "today" ring a day early, and started each week on Saturday evening. Every
 * date the app stamps on a record goes through here.
 */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

export function today(): string {
  return localDate(new Date())
}

/** Groups payments by calendar month, preserving date order. */
export function groupByMonth(payments: ScheduledPayment[]): { month: string; items: ScheduledPayment[] }[] {
  const out: { month: string; items: ScheduledPayment[] }[] = []
  for (const p of payments) {
    const month = p.date.slice(0, 7)
    const last = out[out.length - 1]
    if (last && last.month === month) last.items.push(p)
    else out.push({ month, items: [p] })
  }
  return out
}

export function formatMonth(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

export function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function daysUntil(iso: string, todayISO = today()): number {
  return Math.round(
    (new Date(`${iso}T00:00:00Z`).getTime() - new Date(`${todayISO}T00:00:00Z`).getTime()) / 86400000,
  )
}

/**
 * Subscriptions and bills, projected onto the days they come out.
 *
 * Only costs with a due date are drawn; the rest have no day to put them on.
 * Each date is counted from the original one, not from the one before it —
 * stepping month to month would carry a Jan 31 charge to Feb 28 and leave it
 * on the 28th for good.
 *
 * A due date already past rolls forward rather than showing as overdue:
 * these renew on their own, so a date behind today means it was charged.
 */
export function billPayments(expenses: Expense[], from: string, until: string): ScheduledPayment[] {
  const out: ScheduledPayment[] = []
  for (const e of expenses) {
    if (!e.nextDue || !(e.amount > 0)) continue
    for (let k = 0; k < 1000; k++) {
      const date =
        e.cadence === 'weekly'
          ? addDays(e.nextDue, 7 * k)
          : e.cadence === 'biweekly'
            ? addDays(e.nextDue, 14 * k)
            : addMonths(e.nextDue, e.cadence === 'yearly' ? 12 * k : k)
      if (date > until) break
      if (date < from) continue
      out.push({
        debtId: `bill:${e.id}`,
        debtName: e.name,
        product: 'bill',
        expenseId: e.id,
        date,
        amount: e.amount,
        isFinal: false,
        isPotential: false,
      })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.debtName.localeCompare(b.debtName))
}

/** What a payment row is labelled: the lender product, or "Subscription / bill". */
export function paymentLabel(p: ScheduledPayment): string {
  if (p.estimateLow !== undefined) return `Estimate, $${p.estimateLow.toFixed(0)}–${p.amount.toFixed(0)}`
  return p.product === 'bill' ? 'Subscription / bill' : PRODUCT_LABEL[p.product]
}
