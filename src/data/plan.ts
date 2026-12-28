import type { AppState, SinkingFund } from '../types'

/**
 * The plan's shape, and a general one to start from.
 *
 * A person's own plan — their to-dos, employer, expected money, job links —
 * is never in this file. This repository and the site built from it are
 * public, so it lives on the device (`AppState.moneyPlan`), loaded once from
 * a private file in Settings. The same goes for every balance and name.
 */
export interface PlanTask {
  id: string
  text: string
  /** The day it is due by, where the plan names one. */
  due?: string
}

export interface PlanPhase {
  id: string
  title: string
  /** Shown from this day. */
  from: string
  /** Its window closes this day; anything left open carries on. */
  to: string
  tasks: PlanTask[]
}

export interface CostCut {
  id: string
  cut: string
  saves: string
  how: string
}

export interface EarnOption {
  option: string
  pay: string
  keep: string
  notes: string
  links?: { label: string; href: string }[]
}

export interface MoneyPlan {
  /** ISO date it was written. */
  updated: string
  intro: string
  phases: PlanPhase[]
  /** Money expected in one go, and the month it is counted on. */
  lump?: { amount: number; month: string; name: string }
  lumpTitle: string
  lumpSteps: PlanTask[]
  lumpNote?: string
  moneyComing: { source: string; amount: string; expected: string; status: string }[]
  costCuts: CostCut[]
  earning: EarnOption[]
  earningNotes: string[]
  rules: string[]
  paycheckOrder: string[]
  checkIn: PlanTask[]
}

export const GENERIC_PLAN: MoneyPlan = {
  updated: '2026-12-27',
  intro:
    'Keep a real cushion in checking, pay more than the minimum on whatever charges the most interest, and send any lump sum there the day it lands.',
  phases: [
    {
      id: 'start',
      title: 'Getting started',
      from: '2026-01-01',
      to: '2099-12-31',
      tasks: [
        { id: 'start-debts', text: 'Add every debt, with its balance, rate and next due date.' },
        { id: 'start-bank', text: 'Enter what your bank shows now.' },
        { id: 'budget-setup', text: 'Enter food, gas, phone and car insurance on Home, so "safe to spend" is a real number.' },
        { id: 'start-pay', text: 'Enter your pay and a payday on the Income tab.' },
        { id: 'start-backup', text: 'Export a backup from Settings, and again every month.' },
      ],
    },
  ],
  lumpTitle: 'When a lump sum lands',
  lumpSteps: [
    { id: 'lump-floor', text: 'Top checking back up to the floor if it has dipped below.' },
    { id: 'lump-card', text: 'Everything else goes on the highest-interest debt, the same day.' },
    { id: 'lump-rest', text: 'If any is left after that, pay the people you owe, smallest first.' },
  ],
  moneyComing: [],
  costCuts: [
    { id: 'cut-subs', cut: 'Cancel subscriptions you rarely use', saves: 'Varies', how: 'Go down the living costs list and ask when you last used each one.' },
    { id: 'cut-overdraft', cut: 'Debit overdraft coverage off', saves: 'A fee each time', how: 'Card purchases decline instead of overdrafting. Autopays can still overdraft, so keep the floor.' },
    { id: 'cut-no-plans', cut: 'No new payment plans', saves: 'The biggest one', how: 'They all start as "only $30 a month."' },
  ],
  earning: [],
  earningNotes: [],
  rules: [
    'If you can\'t pay cash today, the answer is "not yet." No new payment plans.',
    'The checking floor is untouchable.',
    'Minimum payments come before anything optional. If you are about to miss one, message the lender before the due date.',
    'Never borrow from one person to pay another. Skip payday loans and cash-advance apps entirely.',
    'Every lump sum follows the order above.',
  ],
  paycheckOrder: [
    'Top checking back up to the floor.',
    'Cover everything due before your next paycheck. Home shows it.',
    'Food and gas for the week.',
    'A little into each sinking fund.',
    'Everything left goes on the highest-interest debt.',
  ],
  checkIn: [
    { id: 'ci-balances', text: 'Update every balance.' },
    { id: 'ci-autopays', text: 'Look at every autopay due in the next 14 days, and move money so each one clears.' },
    { id: 'ci-gig', text: "Log this week's gig miles and earnings." },
  ],
}

/** The plan on this device, or the general one. */
export function planOf(state: Pick<AppState, 'moneyPlan'>): MoneyPlan {
  return state.moneyPlan ?? GENERIC_PLAN
}

/** Build checking to the floor in these steps. */
export const FLOOR_STEPS = [500, 1000, 1500]
export const FLOOR_TARGET = 1500

export const DEFAULT_FUNDS: SinkingFund[] = [
  { id: 'fund-car', name: 'Car', perWeek: 20, balance: 0, covers: 'Registration, inspection, oil, tires, repairs' },
  { id: 'fund-fun', name: 'Fun', perWeek: 10, balance: 0, covers: 'Going out, paid in cash', afterFloor: true },
]
