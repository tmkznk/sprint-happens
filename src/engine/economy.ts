import { B } from "../data/balance"
import type { Game, Entry, Refusal } from "./types"
import { dailySalary } from "./util"

export function book(
  g: Game,
  key: string,
  type: Entry["type"],
  amount: number,
  subject: number | null = null,
): Refusal | undefined {
  if (g.ledger.some((entry) => entry.key === key)) return "duplicateOperation"
  g.ledger = [...g.ledger, { key, type, day: g.day, amount: amount || 0, subject }]
  g.cash += amount
}

export function today(g: Game) {
  const entries = g.ledger.filter((l) => l.day === g.day && l.type !== "capital")
  const income = entries.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  const expense = entries.reduce((sum, e) => sum - Math.min(0, e.amount), 0)
  const salary = g.payroll.reduce((sum, id) => sum + dailySalary(id), 0)
  const rent = B.rent[g.chapter]
  const forecast = g.cash - (g.phase === "settled" ? 0 : salary + rent)
  return { income, expense, salary, rent, forecast, entries }
}

export function settle(g: Game, goal: "won" | "lost" | null): Refusal | undefined {
  const { salary, rent } = today(g)
  const failure = book(g, "salary-" + g.day, "salary", -salary) ?? book(g, "rent-" + g.day, "rent", -rent)
  if (failure) return failure
  const { income, expense } = today(g)
  g.report = { day: g.day, income, expense, salary, rent, balance: g.cash, goal }
  g.phase = "settled"
  if (g.cash >= 0) g.deadline = null
  else g.deadline ??= g.day + B.graceDays
  if (g.deadline !== null && g.day >= g.deadline) {
    g.result = "lost"
    return
  }
  const t = B.targets[g.chapter]
  if (t && g.delivered >= t.projects && g.cash >= t.cash && g.rep >= t.rep) g.result = "won"
}
