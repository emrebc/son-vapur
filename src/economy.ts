import { chapters } from './campaign'

export type Payouts = Record<string, number>
export const rates = {
  kill: 8,
  precision: 3,
  kit: 35,
  task: 45,
  boss: 70,
  exit: 135,
  encore: 75,
  finale: 165,
  revisit: 145,
}
export const combatLimit = (i: number) => 180 + 12 * i
// A retry can improve the combat record. Claiming cash on the same stretch of
// road after respawn or farming a summoned squad cannot print more currency.
export class Earnings {
  score = 0
  constructor(
    private index: number,
    private paid: Payouts
  ) {}
  claim(event: string, amount: number) {
    const key = chapters[this.index].key + '/' + event
    const high = this.paid[key] ?? 0
    if (high >= amount) return 0
    this.paid[key] = amount
    return amount - high
  }
  finish(repeat: boolean, cleared: boolean) {
    if (repeat) return rates.encore + (cleared ? this.claim('revisit', rates.revisit) : 0)
    return (
      this.claim('exit', rates.exit) +
      (this.index === chapters.length - 1 ? this.claim('finale', rates.finale) : 0)
    )
  }
  defeat(boss: boolean, head: boolean) {
    if (boss) return this.claim('boss', rates.boss)
    this.score = Math.min(combatLimit(this.index), this.score + rates.kill + (head ? rates.precision : 0))
    return this.claim('combat', this.score)
  }
}
