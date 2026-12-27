import { useEffect, useState } from 'react'
import type { AppState } from '../types'
import type { MoneyPlan } from '../data/plan'
import { emptyState } from '../data/seed'
import { replayManualPayments } from './payments'
import { mergePlannedCosts } from './plannedCosts'
import { today } from './schedule'
import { APP_VERSION } from '../version'

// v2 introduced products, priority tiers, `potential` status and the cleared-debt
// log. The key is versioned so a v1 payload is never read as a v2 shape — a stale
// v1 debt has no product/tier and would break ordering and the category colours.
const STORAGE_KEY = 'p-finance/state/v2'
const LEGACY_KEYS = ['p-finance/state/v1']

/**
 * Every localStorage call is guarded.
 *
 * Reaching `localStorage` is not merely unreliable — on iOS with "Block All
 * Cookies", and in some private modes, the property access itself throws. An
 * unguarded read here happens during the very first render, so it would not
 * lose data, it would white-screen the app before anything drew.
 */
function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    // Quota exhausted, or storage blocked. Nothing useful to do here, and
    // throwing out of an effect would take the whole app down.
    return false
  }
}

function loadState(): AppState {
  const raw = readRaw(STORAGE_KEY)
  if (!raw) {
    // Drop any v1 payload so it can't be picked up later, and start
    // empty.
    try {
      LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
    } catch {
      // Nothing to clean up if storage is unreachable.
    }
    // A device opening the app for the first time did not update to this
    // version, it started on it — so stamp the version rather than greet a
    // first-time user with a list of what changed since a version they never
    // had.
    return { ...emptyState, lastSeenVersion: APP_VERSION }
  }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return emptyState
    return merge(parsed as Partial<AppState>)
  } catch {
    return emptyState
  }
}

/** Collections that must be arrays for the app to run at all. */
const COLLECTIONS = [
  'debts',
  'clearedDebts',
  'payments',
  'incomeSources',
  'incomeEntries',
  'expenses',
  'shifts',
  'pendingClaims',
  'snapshots',
  'depopItems',
  'funds',
] as const

/** Whether this has everything the Plan tab draws, so a damaged file cannot blank it. */
function isPlan(p: unknown): p is MoneyPlan {
  if (!p || typeof p !== 'object') return false
  const m = p as Record<string, unknown>
  const lists = ['phases', 'lumpSteps', 'moneyComing', 'costCuts', 'earning', 'earningNotes', 'rules', 'paycheckOrder', 'checkIn']
  return (
    lists.every((k) => Array.isArray(m[k])) &&
    (m.phases as { tasks?: unknown }[]).length > 0 &&
    (m.phases as { tasks?: unknown }[]).every((x) => Array.isArray(x?.tasks)) &&
    ['updated', 'intro', 'lumpTitle'].every((k) => typeof m[k] === 'string')
  )
}

/**
 * Drops any collection that is not an array so the seed's own is used instead.
 * A hand-edited or truncated import with `payments: null` would otherwise
 * crash on the first `.filter` rather than being rejected.
 */
function sound(parsed: Partial<AppState>): Partial<AppState> {
  const out: Partial<AppState> = { ...parsed }
  for (const key of COLLECTIONS) {
    if (!Array.isArray(out[key])) delete out[key]
  }
  if (!out.bankBalance || typeof out.bankBalance.amount !== 'number') delete out.bankBalance
  if (typeof out.savingsBalance !== 'number') delete out.savingsBalance
  if (!isPlan(out.moneyPlan)) delete out.moneyPlan
  if (!out.planDone || typeof out.planDone !== 'object' || Array.isArray(out.planDone)) delete out.planDone
  if (out.checkIn && (typeof out.checkIn.week !== 'string' || !Array.isArray(out.checkIn.done))) delete out.checkIn
  // A vehicle missing its figures would divide by undefined and print NaN
  // across the fuel card; the seed's own is better than that.
  const v = out.vehicle
  if (
    !v ||
    typeof v.cityMpg !== 'number' ||
    typeof v.highwayMpg !== 'number' ||
    typeof v.tankGallons !== 'number' ||
    v.cityMpg <= 0 ||
    v.highwayMpg <= 0 ||
    v.tankGallons <= 0
  ) {
    delete out.vehicle
  }
  return out
}

/**
 * Layers a saved payload over the seed. `settings` is merged key-by-key rather
 * than replaced, so a payload written before a setting existed picks up its
 * default instead of leaving it undefined.
 */
function merge(raw: Partial<AppState>): AppState {
  const parsed = sound(raw)
  return {
    ...emptyState,
    ...parsed,
    // Must come from the saved payload alone. Spreading the seed over data that
    // predates stamping would hand it the current version and the device would
    // never be told its figures are stale — the very failure this guards against.
    seedVersion: parsed.seedVersion,
    // Same reasoning as seedVersion: taking this from the seed would tell a
    // device that has never exported that it is safely backed up.
    lastBackupAt: parsed.lastBackupAt,
    settings: { ...emptyState.settings, ...parsed.settings },
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState)

  const [persisted, setPersisted] = useState(true)

  useEffect(() => {
    setPersisted(writeRaw(STORAGE_KEY, JSON.stringify(state)))
  }, [state])

  // `persisted` is false when the browser refused the write — worth surfacing,
  // since the user would otherwise assume their entries are being kept.
  return [state, setState, persisted] as const
}

/**
 * The private file: a person's plan, and optionally a set of figures. Kept off
 * the public site and loaded by hand, it is the only way either gets here
 * other than being typed in.
 */
export interface PrivateFile {
  kind: 'p-finance-private'
  version: string
  figures?: Pick<
    AppState,
    'bankBalance' | 'debts' | 'clearedDebts' | 'pendingClaims' | 'incomeSources' | 'expenses' | 'plannedCosts' | 'vehicle'
  > & {
    version: string
    /** When the lender figures were taken; payments logged since are re-applied. */
    date: string
  }
  moneyPlan?: MoneyPlan
}

/** The file, if this text is one; null if it is something else, such as a backup. */
export function parsePrivateFile(raw: string): PrivateFile | null {
  const p = JSON.parse(raw) as PrivateFile | null
  if (!p || p.kind !== 'p-finance-private') return null
  if (p.moneyPlan !== undefined && !isPlan(p.moneyPlan)) throw new Error('The plan in that file is incomplete.')
  if (p.figures !== undefined && (!Array.isArray(p.figures.debts) || typeof p.figures.version !== 'string'))
    throw new Error('The figures in that file are incomplete.')
  return p
}

/** Whether loading it would replace this device's figures, or only its plan. */
export function bringsFigures(state: AppState, file: PrivateFile): boolean {
  return file.figures !== undefined && state.seedVersion !== file.figures.version
}

/** Loads the plan, and the figures only where this device does not already have that set. */
export function applyPrivateFile(state: AppState, file: PrivateFile): AppState {
  const next = file.figures && bringsFigures(state, file) ? applyFigures(state, file.figures) : state
  return file.moneyPlan ? { ...next, moneyPlan: file.moneyPlan } : next
}

/**
 * Takes newer figures. Debts, the cleared log and claims are replaced; what
 * was earned through use — savings, logged payments, shifts, settings — is not.
 *
 * Payments logged by hand since the figures' own date are re-applied to the
 * fresh balances: the table is what the lender knew that day, and money sent
 * the day after is not in it.
 */
function applyFigures(state: AppState, f: NonNullable<PrivateFile['figures']>): AppState {
  const merged = sound(f as Partial<AppState>)
  const next: AppState = {
    ...state,
    seedVersion: f.version,
    debts: merged.debts ?? state.debts,
    clearedDebts: merged.clearedDebts ?? state.clearedDebts,
    pendingClaims: merged.pendingClaims ?? state.pendingClaims,
    vehicle: state.vehicle?.observedMpg ? state.vehicle : (merged.vehicle ?? state.vehicle),
  }
  // Income sources and living costs added on this device are its own and stay.
  const sources = merged.incomeSources ?? []
  const costs = merged.expenses ?? []
  const has = (list: { id: string }[], id: string) => list.some((x) => x.id === id)
  next.incomeSources = [...sources, ...state.incomeSources.filter((x) => !has(sources, x.id))]
  // A due date set here survives where the figures have none to offer.
  next.expenses = [
    ...state.expenses.filter((x) => !has(costs, x.id)),
    ...costs.map((e) => {
      const here = state.expenses.find((x) => x.id === e.id)
      return !e.nextDue && here?.nextDue ? { ...e, nextDue: here.nextDue } : e
    }),
  ]
  next.plannedCosts = mergePlannedCosts(state.plannedCosts, f.plannedCosts ?? [])
  // Only a bank balance at least as recent replaces the one here.
  if (merged.bankBalance && merged.bankBalance.updatedAt >= state.bankBalance.updatedAt) next.bankBalance = merged.bankBalance
  return replayManualPayments(next, f.date)
}

export function exportStateAsJson(state: AppState): string {
  return JSON.stringify(state, null, 2)
}

/** Records that a backup was taken, so the app can say how stale the last one is. */
export function markBackedUp(state: AppState, when = today()): AppState {
  return { ...state, lastBackupAt: when }
}

/**
 * What an import would replace, so the confirmation can say what is at stake.
 * Throws the same way `parseImportedState` does on a file that is not ours.
 */
export function describeImport(raw: string): {
  state: AppState
  debts: number
  payments: number
  shifts: number
  seedVersion: string | null
} {
  const state = parseImportedState(raw)
  return {
    state,
    debts: state.debts.length,
    payments: state.payments.length,
    shifts: state.shifts.length,
    seedVersion: state.seedVersion ?? null,
  }
}

export function parseImportedState(raw: string): AppState {
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.debts)) {
    throw new Error('That file does not look like a P-Finance export.')
  }
  return merge(parsed as Partial<AppState>)
}

/**
 * The saved payload exactly as the browser holds it, for getting data out of a
 * device the app can no longer render on. Null when there is nothing stored or
 * storage cannot be reached.
 */
export function rawSavedState(): string | null {
  return readRaw(STORAGE_KEY)
}

/** Erases everything saved on this device. */
export function eraseAll(): AppState {
  try {
    localStorage.removeItem(STORAGE_KEY)
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
  } catch {
    // The in-memory reset below still applies.
  }
  return emptyState
}
