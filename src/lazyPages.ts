import { lazy } from 'react'

/**
 * Everything but Home, split out of the first download so the app opens
 * sooner. Each is fetched right after Home is on screen (see `loadTheRest`),
 * so by the time a tab is tapped it is already here.
 */
const load = {
  debts: () => import('./pages/Debts'),
  calendar: () => import('./pages/Calendar'),
  income: () => import('./pages/Income'),
  plan: () => import('./pages/Plan'),
  settings: () => import('./pages/Settings'),
  finder: () => import('./components/Finder'),
}

export const Debts = lazy(() => load.debts().then((m) => ({ default: m.Debts })))
export const Calendar = lazy(() => load.calendar().then((m) => ({ default: m.Calendar })))
export const Income = lazy(() => load.income().then((m) => ({ default: m.Income })))
export const Plan = lazy(() => load.plan().then((m) => ({ default: m.Plan })))
export const Settings = lazy(() => load.settings().then((m) => ({ default: m.Settings })))
export const Finder = lazy(() => load.finder().then((m) => ({ default: m.Finder })))

/**
 * Fetches the other tabs once Home has settled. This is also what keeps an
 * open app whole across a deploy: the new version clears the old files, and a
 * tab not yet loaded by then would have nothing to load from.
 */
export function loadTheRest(): () => void {
  const id = setTimeout(() => {
    for (const get of Object.values(load)) void get().catch(() => {})
  }, 300)
  return () => clearTimeout(id)
}
