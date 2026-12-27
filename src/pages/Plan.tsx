import type { AppState } from '../types'
import { Card } from '../components/Card'
import { Section } from '../components/Section'
import { PlanTaskRow } from '../components/PlanTaskRow'
import { CheckInCard } from '../components/CheckInCard'
import { FloorCard, FundsCard } from '../components/SavingCards'
import { PayoffCard } from '../components/PayoffCard'
import { planOf } from '../data/plan'
import { currentPhase, isDone, phaseProgress, toggleTask } from '../lib/recovery'
import { formatDate } from '../lib/finance'
import { today } from '../lib/schedule'

const muted = { color: 'var(--text-muted)' }
const secondary = { color: 'var(--text-secondary)' }

/** The plan to work through: this device's own, or the general one. */
export function Plan({
  state,
  setState,
}: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState>>
}) {
  const now = today()
  const plan = planOf(state)
  const current = currentPhase(state, now)
  const toggle = (id: string) => setState((s) => toggleTask(s, id, now))

  return (
    <div className="flex flex-col gap-4 p-4 pb-24">
      <div>
        <h1 className="text-lg font-semibold">Money plan</h1>
        <p className="text-xs" style={muted}>
          {state.moneyPlan
            ? `Your plan, written ${formatDate(plan.updated)}. Live balances are on the Debts tab.`
            : 'A general plan to start from. If you have your own private file, load it under Settings → Import.'}
        </p>
      </div>

      <p className="text-sm" style={secondary}>
        {plan.intro}
      </p>

      <PayoffCard state={state} setState={setState} />

      {plan.moneyComing.length > 0 && (
      <Section id="plan-coming" title="Money that's coming" summary="Don't spend any of it before it's in your account">
        <Card>
          <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
            {plan.moneyComing.map((m) => (
              <div key={m.source} className="py-2 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{m.source}</span>
                  <span className="shrink-0 tabular-nums" style={{ color: 'var(--status-warning)' }}>
                    {m.amount}
                  </span>
                </div>
                <div className="text-xs" style={muted}>
                  {m.expected} · {m.status}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs" style={secondary}>
            None of this has a confirmed date.
          </p>
        </Card>
      </Section>
      )}

      {plan.phases.map((phase) => {
        const { done, total } = phaseProgress(state, phase)
        const isCurrent = phase.id === current.id
        return (
          <Section
            key={phase.id}
            id={`plan-${phase.id}`}
            title={phase.title}
            summary={`${done} of ${total} done${isCurrent ? ' · now' : phase.to < now && done < total ? ' · still open' : ''}`}
            defaultOpen={isCurrent}
          >
            <Card>
              {phase.tasks.map((t) => (
                <PlanTaskRow
                  key={t.id}
                  text={t.text}
                  due={t.due}
                  done={isDone(state, t.id)}
                  doneOn={state.planDone?.[t.id]}
                  today={now}
                  onToggle={() => toggle(t.id)}
                />
              ))}
            </Card>
          </Section>
        )
      })}

      <Section
        id="plan-lump"
        title={plan.lumpTitle}
        summary={`${phaseProgress(state, { tasks: plan.lumpSteps }).done} of ${plan.lumpSteps.length} done · in this order`}
      >
        <Card>
          <p className="text-xs" style={muted}>
            Use it in this order. Don't spend any of it before it is in your account.
          </p>
          <ol className="mt-1">
            {plan.lumpSteps.map((t, i) => (
              <li key={t.id} className="flex gap-1">
                <span className="mt-1.5 w-4 shrink-0 text-sm tabular-nums" style={muted}>
                  {i + 1}.
                </span>
                <div className="flex-1">
                  <PlanTaskRow
                    text={t.text}
                    done={isDone(state, t.id)}
                    doneOn={state.planDone?.[t.id]}
                    today={now}
                    onToggle={() => toggle(t.id)}
                  />
                </div>
              </li>
            ))}
          </ol>
          {plan.lumpNote && (
            <p className="mt-2 text-xs" style={secondary}>
              {plan.lumpNote}
            </p>
          )}
        </Card>
      </Section>

      <CheckInCard state={state} setState={setState} now={now} />

      <Section
        id="plan-cuts"
        title="Cost cutters"
        summary={`${plan.costCuts.filter((c) => isDone(state, c.id)).length} of ${plan.costCuts.length} done`}
      >
        <Card>
          <div className="mt-1 flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
            {plan.costCuts.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-start gap-2 py-2 text-sm">
                <input type="checkbox" checked={isDone(state, c.id)} onChange={() => toggle(c.id)} className="mt-1 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-medium"
                      style={{ textDecoration: isDone(state, c.id) ? 'line-through' : undefined, color: isDone(state, c.id) ? 'var(--text-muted)' : undefined }}
                    >
                      {c.cut}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums" style={{ color: 'var(--status-good)' }}>
                      {c.saves}
                    </span>
                  </span>
                  <span className="block text-xs" style={muted}>
                    {c.how}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </Card>
      </Section>

      <Section id="plan-saving" title="Saving" summary="The checking floor, sinking funds, and how to split each paycheck">
        <p className="text-sm" style={secondary}>
          For now, saving means a protected checking floor and small sinking funds. Real savings start
          once nothing charges interest.
        </p>
        <FloorCard state={state} />
        <FundsCard state={state} setState={setState} />
        <Card>
          <h2 className="text-sm font-semibold" style={secondary}>
            Splitting each paycheck now
          </h2>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-sm">
            {plan.paycheckOrder.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold" style={secondary}>
            After the debt is gone
          </h2>
          <p className="mt-1 text-sm">
            Split take-home pay roughly 50% essentials, 15% Roth IRA, 10% emergency fund, 10% investing,
            10% fun and 5% leftover debts.
          </p>
          <p className="mt-1 text-xs" style={muted}>
            Once the emergency fund covers 3-6 months of expenses, its 10% moves to investing. If your
            job matches retirement contributions, take the match.
          </p>
        </Card>
      </Section>

      {plan.earning.length > 0 && (
      <Section id="plan-earning" title="Earning more" summary={`${plan.earning.length} options, best first`}>
        <Card>
          <div className="mt-1 flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
            {plan.earning.map((e, i) => (
              <div key={e.option} className="py-2 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {i + 1}. {e.option}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums">{e.pay}</span>
                </div>
                <div className="text-xs" style={{ color: 'var(--status-good)' }}>
                  Keep: {e.keep}
                </div>
                <div className="text-xs" style={muted}>
                  {e.notes}
                </div>
                {e.links && (
                  <ul className="mt-1 flex flex-col gap-0.5 text-xs">
                    {e.links.map((l) => (
                      <li key={l.href}>
                        <a href={l.href} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: 'var(--cat-installment)' }}>
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {plan.earningNotes.map((n) => (
            <p key={n} className="mt-2 text-xs" style={secondary}>
              {n}
            </p>
          ))}
        </Card>
      </Section>
      )}

      <Section id="plan-rules" title="The rules" summary="What keeps new debt from coming back" defaultOpen>
        <Card>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            {plan.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </Card>
      </Section>

    </div>
  )
}
