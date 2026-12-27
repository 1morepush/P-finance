import { useState } from 'react'
import type { AppState, Expense, IncomeSource, Shift } from '../types'
import { Card } from '../components/Card'
import { Section } from '../components/Section'
import { Modal } from '../components/Modal'
import { IncomeForm } from '../components/IncomeForm'
import { ShiftForm } from '../components/ShiftForm'
import { ExpenseForm } from '../components/ExpenseForm'
import { FuelCard } from '../components/FuelCard'
import { PendingClaimsCard } from '../components/PendingClaimsCard'
import { DepopCard } from '../components/DepopCard'
import { MileageLogCard } from '../components/MileageLogCard'
import { PaycheckCard } from '../components/PaycheckCard'
import { PaycheckPlanCard } from '../components/PaycheckPlanCard'
import { formatCurrency, formatDate } from '../lib/finance'
import {
  addExpense,
  CADENCE_LABEL,
  expenseMonthly,
  monthlyExpenses,
  removeExpense,
  updateExpense,
  type ExpenseInput,
} from '../lib/budget'
import {
  addShift,
  last7Days,
  currentRate,
  formatRate,
  recentShifts,
  removeShift,
  shiftNet,
  shiftsInMonth,
  shiftsThisYear,
  summarize,
  updateShift,
  type ShiftInput,
} from '../lib/gig'
import { fuelShares, summariseShares } from '../lib/fuelShare'
import { formatMonth, formatShortDate, today } from '../lib/schedule'
import { uid } from '../lib/id'

export function Income({
  state,
  setState,
}: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}) {
  const [editing, setEditing] = useState<IncomeSource | 'new' | null>(null)
  const [shiftModal, setShiftModal] = useState<Shift | 'new' | null>(null)
  const [expenseModal, setExpenseModal] = useState<Expense | 'new' | null>(null)
  const [allShifts, setAllShifts] = useState(false)
  /** The shift whose Delete has been armed, so it takes a second tap. */
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  function save(form: Omit<IncomeSource, 'id'>) {
    setState((s) => {
      if (editing && editing !== 'new') {
        return {
          ...s,
          incomeSources: s.incomeSources.map((src) =>
            src.id === editing.id ? { ...form, id: editing.id } : src,
          ),
        }
      }
      return { ...s, incomeSources: [...s.incomeSources, { ...form, id: uid() }] }
    })
    setEditing(null)
  }

  function remove(id: string) {
    setState((s) => ({ ...s, incomeSources: s.incomeSources.filter((src) => src.id !== id) }))
    setEditing(null)
  }

  /** Opening or closing the shift editor always disarms a pending delete. */
  function showShift(target: Shift | 'new' | null) {
    setShiftModal(target)
    setConfirmDelete(null)
  }

  function saveShift(input: ShiftInput) {
    setState((s) =>
      shiftModal && shiftModal !== 'new' ? updateShift(s, shiftModal.id, input) : addShift(s, input),
    )
    showShift(null)
  }

  function deleteShift(id: string) {
    setState((s) => removeShift(s, id))
    showShift(null)
  }

  function saveExpense(input: ExpenseInput) {
    setState((s) =>
      expenseModal && expenseModal !== 'new'
        ? updateExpense(s, expenseModal.id, input)
        : addExpense(s, input),
    )
    setExpenseModal(null)
  }

  function deleteExpense(id: string) {
    setState((s) => removeExpense(s, id))
    setExpenseModal(null)
  }

  const recentEntries = [...state.incomeEntries].reverse().slice(0, 10)

  const month = today().slice(0, 7)
  const thisMonth = summarize(shiftsInMonth(state.shifts, month))
  const week = summarize(last7Days(state.shifts))
  const allTime = summarize(state.shifts)
  const year = summarize(shiftsThisYear(state.shifts))
  const yearLabel = today().slice(0, 4)
  // Capping the log at ten made anything older permanently uneditable, since
  // opening a shift is the only way to change it.
  const SHIFT_PREVIEW = 10
  const shiftLog = recentShifts(state.shifts, allShifts ? state.shifts.length : SHIFT_PREVIEW)
  const hiddenShifts = state.shifts.length - shiftLog.length
  // Computed over every shift, never the visible page: a share depends on the
  // whole stretch it sits in, so paging the list must not change the figures.
  const shares = fuelShares(state.shifts)
  const shareSummary = summariseShares(state.shifts)
  const expenseTotal = monthlyExpenses(state)
  const expenses = [...state.expenses].sort((a, b) => expenseMonthly(b) - expenseMonthly(a))

  const sourceRow = (src: IncomeSource) => (
    <Card key={src.id} className="cursor-pointer" >
      <div onClick={() => setEditing(src)} className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: src.active ? 'var(--status-good)' : 'var(--text-muted)' }}
            />
            <span className="font-medium">{src.name}</span>
          </div>
          {src.notes && (
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {src.notes}
            </p>
          )}
        </div>
        <div className="text-right">
          <div className="tabular-nums font-semibold">{formatCurrency(src.amount)}</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {src.frequency}
          </div>
          {src.endsOn && (
            <div className="text-xs font-medium" style={{ color: 'var(--status-warning)' }}>
              ends {formatDate(src.endsOn)}
            </div>
          )}
        </div>
      </div>
    </Card>
  )

  return (
    <div className="flex flex-col gap-4 p-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Income sources</h1>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="rounded-lg px-3 py-1.5 text-sm font-medium"
          style={{ background: 'var(--btn-main)', color: 'white' }}
        >
          + Add source
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {state.incomeSources.filter((src) => src.active).map(sourceRow)}
        {state.incomeSources.some((src) => !src.active) && (
          <Section
            id="income-ended"
            title="Ended"
            summary={`${state.incomeSources.filter((src) => !src.active).length} that no longer pay`}
          >
            {state.incomeSources.filter((src) => !src.active).map(sourceRow)}
          </Section>
        )}
      </div>

      <PendingClaimsCard state={state} />

      <PaycheckCard state={state} setState={setState} />
      <PaycheckPlanCard state={state} setState={setState} />

      <div className="mt-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Living costs
        </h2>
        <button
          type="button"
          onClick={() => setExpenseModal('new')}
          className="rounded-lg px-3 py-1.5 text-sm font-medium"
          style={{ background: 'var(--btn-main)', color: 'white' }}
        >
          + Add expense
        </button>
      </div>

      <Card>
        {expenses.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Nothing entered yet. Rent, groceries, phone, insurance — until these are here the app
            treats every dollar after debt minimums as spare, which it is not.
          </p>
        ) : (
          <>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Total each month
              </span>
              <span className="tabular-nums text-xl font-semibold">
                {formatCurrency(expenseTotal)}
              </span>
            </div>
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {expenses.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setExpenseModal(e)}
                  className="flex items-center justify-between gap-2 py-2 text-left text-sm first:pt-0 last:pb-0"
                >
                  <span className="min-w-0">
                    <span className="truncate font-medium">{e.name}</span>
                    {!e.essential && (
                      <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        optional
                      </span>
                    )}
                    <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
                      {formatCurrency(e.amount)} {CADENCE_LABEL[e.cadence]}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0">
                    {formatCurrency(expenseMonthly(e))}
                    <span style={{ color: 'var(--text-muted)' }}>/mo</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </Card>

      <div className="mt-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Gig work
        </h2>
        <button
          type="button"
          onClick={() => showShift('new')}
          className="rounded-lg px-3 py-1.5 text-sm font-medium"
          style={{ background: 'var(--btn-good)', color: 'white' }}
        >
          + Log shift
        </button>
      </div>

      {/* Gas sits with the gig work because that is what it is: the cost side
          of every shift, and the one figure you can check at the pump. */}
      <FuelCard state={state} setState={setState} />

      <Card>
        {allTime.count === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Log a DoorDash or delivery shift with what you earned and what you spent on gas, and
            you'll see the net profit — plus what it actually worked out to per hour.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {formatMonth(month)} net profit
              </div>
              <div
                className="tabular-nums text-2xl font-semibold"
                style={{ color: thisMonth.net >= 0 ? 'var(--status-good)' : 'var(--status-critical)' }}
              >
                {formatCurrency(thisMonth.net)}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {formatCurrency(thisMonth.gross)} earned − {formatCurrency(thisMonth.gas)} gas ·{' '}
                {thisMonth.count} {thisMonth.count === 1 ? 'shift' : 'shifts'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <Stat
                label="Per hour"
                value={thisMonth.netPerHour === null ? '—' : `${formatCurrency(thisMonth.netPerHour)}/hr`}
              />
              <Stat
                label="Gas share"
                value={thisMonth.gross > 0 ? `${Math.round(thisMonth.gasShare * 100)}%` : '—'}
              />
              <Stat label="Last 7 days" value={formatCurrency(week.net)} />
            </div>

            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              All time: {formatCurrency(allTime.net)} net across {allTime.count}{' '}
              {allTime.count === 1 ? 'shift' : 'shifts'}
              {allTime.miles > 0 && (
                <> · {allTime.miles.toLocaleString()} mi logged, worth {formatCurrency(allTime.mileageDeduction)} as a mileage deduction at tax time</>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* The figures a Schedule C wants, from the inputs already being logged.
          Mileage at the standard rate usually beats fuel alone, since it also
          covers wear — which is why miles are worth writing down. */}
      {year.count > 0 && (
        <Card>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {yearLabel} for tax time
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {year.count} shift{year.count === 1 ? '' : 's'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Gross</div>
              <div className="tabular-nums text-sm font-semibold">{formatCurrency(year.gross)}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Gas</div>
              <div className="tabular-nums text-sm font-semibold">{formatCurrency(year.gas)}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Net</div>
              <div className="tabular-nums text-sm font-semibold" style={{ color: 'var(--status-good)' }}>
                {formatCurrency(year.net)}
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>
              {year.businessMiles > 0
                ? `${year.businessMiles.toLocaleString('en-US', { maximumFractionDigits: 0 })} business miles at the IRS rate`
                : year.miles > 0
                  ? 'Only W-2 miles, which are not deductible'
                  : 'No miles logged'}
            </span>
            <span className="tabular-nums font-medium">
              {year.businessMiles > 0 ? `${formatCurrency(year.mileageDeduction)} deduction` : '—'}
            </span>
          </div>
          {year.businessMiles > 0 && year.mileageDeduction > year.gas && (
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Mileage beats the {formatCurrency(year.gas)} of fuel by{' '}
              {formatCurrency(year.mileageDeduction - year.gas)} — claim miles, not gas.
            </p>
          )}
          {/* How well those miles would stand up lives on the mileage log card below. */}
          {year.miles === 0 && (
            <p className="mt-1 text-[11px]" style={{ color: 'var(--status-warning)' }}>
              Add miles to each shift — the deduction is usually worth more than the fuel.
            </p>
          )}
        </Card>
      )}

      <MileageLogCard shifts={state.shifts} vehicle={state.vehicle?.name} />

      {shiftLog.length > 0 && (
        <Card>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Shift log
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Tap a shift to edit it
            </span>
          </div>

          {/*
            Without this the figures look wrong rather than different: a shift
            that bought fuel shows a profit while the bank says otherwise, and
            nothing on screen says why.
          */}
          {shareSummary.spent > 0 && (
            <p className="mb-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Fuel is spread across the shifts that burned it, not charged to whichever one
              stopped at the pump —{' '}
              {shareSummary.basis === 'miles'
                ? 'split by miles driven'
                : shareSummary.basis === 'hours'
                  ? 'split by hours, since not every shift has miles'
                  : 'split evenly, since neither miles nor hours are on every shift'}
              .
              {shareSummary.perMile !== null &&
                ` That works out at ${formatCurrency(shareSummary.perMile)} a mile.`}
              {shareSummary.untracked > 0 &&
                ` ${shareSummary.untracked} shift${shareSummary.untracked === 1 ? '' : 's'} ran on fuel bought before the log starts, so ${shareSummary.untracked === 1 ? 'it carries' : 'they carry'} none.`}
            </p>
          )}

          {shareSummary.basis !== 'miles' && state.shifts.length > 0 && (
            <p className="mb-2 text-[11px]" style={{ color: 'var(--status-warning)' }}>
              Add miles to every shift and the split follows the driving instead of the clock —
              and the mileage deduction at {formatRate(currentRate())} a mile is usually worth
              more than the fuel itself.
            </p>
          )}
          <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
            {shiftLog.map((shift) => (
              // The whole row opens the editor. It used to share the row with a
              // Delete button, which both hid the edit and put an irreversible
              // action under the thumb aiming for it — deleting now lives inside
              // the editor, behind the tap that opens it.
              <button
                key={shift.id}
                type="button"
                onClick={() => showShift(shift)}
                className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm first:pt-0 last:pb-0"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{shift.platform}</span>
                  <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
                    {formatShortDate(shift.date)} · {formatCurrency(shift.earnings)} −{' '}
                    {/* The share of the tank, not the fill-up. A shift that
                        stopped at the pump is not the shift that burned it. */}
                    {formatCurrency(shares.get(shift.id)?.share ?? shift.gasCost)} fuel
                    {shift.hours ? ` · ${shift.hours}h` : ''}
                    {shift.miles ? ` · ${shift.milesFrom === 'range' ? '~' : ''}${shift.miles}mi` : ''}
                    {shift.miles && shift.milesFrom === 'range' ? ' est.' : ''}
                  </span>
                  {shift.gasCost > 0 && (
                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {formatCurrency(shift.gasCost)} left the bank on this one
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span
                    className="tabular-nums font-semibold"
                    style={{
                      color:
                        (shares.get(shift.id)?.profit ?? shiftNet(shift)) >= 0
                          ? 'var(--status-good)'
                          : 'var(--status-critical)',
                    }}
                  >
                    {formatCurrency(shares.get(shift.id)?.profit ?? shiftNet(shift))}
                  </span>
                  <span
                    aria-hidden
                    className="text-xs leading-none"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    ›
                  </span>
                </span>
              </button>
            ))}
          </div>

          {(hiddenShifts > 0 || allShifts) && (
            <button
              type="button"
              onClick={() => setAllShifts((v) => !v)}
              className="mt-2 w-full rounded-lg py-1.5 text-xs font-medium"
              style={{ background: 'var(--surface-page)', color: 'var(--text-secondary)' }}
            >
              {allShifts
                ? `Show the last ${SHIFT_PREVIEW}`
                : `Show all ${state.shifts.length} shifts`}
            </button>
          )}
        </Card>
      )}

      <DepopCard state={state} setState={setState} />

      {recentEntries.length > 0 && (
        <>
          <h2 className="mt-2 text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Logged income
          </h2>
          <Card>
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {recentEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0">
                  <span style={{ color: 'var(--text-secondary)' }}>{formatDate(entry.date)}</span>
                  <span className="tabular-nums">{formatCurrency(entry.amount)}</span>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add income source' : 'Edit income source'} onClose={() => setEditing(null)}>
          <IncomeForm
            initial={editing === 'new' ? undefined : editing}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
          {editing !== 'new' && (
            <button
              type="button"
              onClick={() => remove(editing.id)}
              className="mt-3 w-full rounded-lg py-2 text-sm font-medium"
              style={{ background: 'transparent', color: 'var(--status-critical)' }}
            >
              Delete source
            </button>
          )}
        </Modal>
      )}

      {shiftModal && (
        <Modal
          title={shiftModal === 'new' ? 'Log a shift' : 'Edit shift'}
          onClose={() => showShift(null)}
        >
          <ShiftForm
            initial={shiftModal === 'new' ? undefined : shiftModal}
            vehicle={state.vehicle}
            gasPrice={state.lastGasPrice}
            lastArea={recentShifts(state.shifts, state.shifts.length).find((x) => x.area)?.area}
            onSave={saveShift}
            onCancel={() => showShift(null)}
          />
          {/* Deleting a shift cannot be undone — unlike a payment, there is no
              record left to restore it from — so it asks once. */}
          {shiftModal !== 'new' && (
            <button
              type="button"
              onClick={() =>
                confirmDelete === shiftModal.id
                  ? deleteShift(shiftModal.id)
                  : setConfirmDelete(shiftModal.id)
              }
              className="mt-3 w-full rounded-lg py-2 text-sm font-medium"
              style={{
                background:
                  confirmDelete === shiftModal.id ? 'var(--status-critical)' : 'transparent',
                color: confirmDelete === shiftModal.id ? 'white' : 'var(--status-critical)',
              }}
            >
              {confirmDelete !== shiftModal.id
                ? 'Delete shift'
                : shiftModal.addedToBank
                  ? `Delete for good — ${formatCurrency(shiftNet(shiftModal))} comes back off the bank`
                  : 'Delete for good'}
            </button>
          )}
        </Modal>
      )}

      {expenseModal && (
        <Modal
          title={expenseModal === 'new' ? 'Add a living cost' : 'Edit living cost'}
          onClose={() => setExpenseModal(null)}
        >
          <ExpenseForm
            initial={expenseModal === 'new' ? undefined : expenseModal}
            onSave={saveExpense}
            onCancel={() => setExpenseModal(null)}
          />
          {expenseModal !== 'new' && (
            <button
              type="button"
              onClick={() => deleteExpense(expenseModal.id)}
              className="mt-3 w-full rounded-lg py-2 text-sm font-medium"
              style={{ background: 'transparent', color: 'var(--status-critical)' }}
            >
              Delete
            </button>
          )}
        </Modal>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div className="tabular-nums text-sm font-semibold">{value}</div>
    </div>
  )
}
