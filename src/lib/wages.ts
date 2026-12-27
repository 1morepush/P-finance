import type { IncomeSource } from '../types'

export const WAGES_ID = 'income-paycheck'

/**
 * The income source the paycheck estimate saved. Older devices saved it under
 * another id, so it is also known by the note the estimate writes on it.
 */
export function isWages(s: IncomeSource): boolean {
  return s.id === WAGES_ID || /^Estimated take-home:/.test(s.notes ?? '')
}
