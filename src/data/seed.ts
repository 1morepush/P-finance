import type { AppState } from '../types'
import { DEFAULT_FUNDS, FLOOR_TARGET } from './plan'

/** The date a bank balance carries until a first one is entered. */
export const NEVER = '2026-01-01'

/**
 * What a new device starts with: nothing of anyone's.
 *
 * This used to hold a real person's balances. The repository and the site are
 * public, so it must stay empty — figures reach a device by being typed in,
 * read from a screenshot, or loaded from a private file in Settings.
 */
export const emptyState: AppState = {
  bankBalance: { amount: 0, updatedAt: NEVER },
  savingsBalance: 0,
  settings: {
    strategy: 'tier',
    savingsPercent: 10,
    keepInCheckingPercent: 10,
    checkingFloor: FLOOR_TARGET,
  },
  debts: [],
  clearedDebts: [],
  pendingClaims: [],
  incomeSources: [],
  incomeEntries: [],
  expenses: [],
  payments: [],
  shifts: [],
  snapshots: [],
  depopItems: [],
  plannedCosts: [],
  planDone: {},
  funds: DEFAULT_FUNDS,
  // A middling petrol car, until the real one is entered.
  vehicle: { name: 'My car', cityMpg: 22, highwayMpg: 30, tankGallons: 15, reserveGallons: 2 },
}
