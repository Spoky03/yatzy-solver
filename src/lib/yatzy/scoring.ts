import type { Category, DieValue } from './types'

function counts(dice: DieValue[]): Map<number, number> {
  const m = new Map<number, number>()
  for (const d of dice) {
    m.set(d, (m.get(d) ?? 0) + 1)
  }
  return m
}

function sumDice(dice: DieValue[]): number {
  return dice.reduce((a, b) => a + b, 0)
}

function hasStraight(dice: DieValue[], length: number): boolean {
  const unique = [...new Set(dice)].sort((a, b) => a - b)
  if (unique.length < length) return false
  for (let start = 1; start <= 7 - length; start++) {
    const seq = Array.from({ length }, (_, i) => start + i)
    if (seq.every((v) => unique.includes(v as DieValue))) return true
  }
  return false
}

export function scoreCategory(dice: DieValue[], category: Category): number {
  const c = counts(dice)

  switch (category) {
    case 'ones':
      return dice.filter((d) => d === 1).reduce((a, b) => a + b, 0)
    case 'twos':
      return dice.filter((d) => d === 2).reduce((a, b) => a + b, 0)
    case 'threes':
      return dice.filter((d) => d === 3).reduce((a, b) => a + b, 0)
    case 'fours':
      return dice.filter((d) => d === 4).reduce((a, b) => a + b, 0)
    case 'fives':
      return dice.filter((d) => d === 5).reduce((a, b) => a + b, 0)
    case 'sixes':
      return dice.filter((d) => d === 6).reduce((a, b) => a + b, 0)

    case 'onePair': {
      let best = 0
      for (const [face, n] of c) {
        if (n >= 2) best = Math.max(best, face * 2)
      }
      return best
    }

    case 'twoPairs': {
      const pairs: number[] = []
      for (const [face, n] of c) {
        if (n >= 2) pairs.push(face * 2)
      }
      if (pairs.length < 2) return 0
      pairs.sort((a, b) => b - a)
      return pairs[0] + pairs[1]
    }

    case 'threeOfAKind': {
      let best = 0
      for (const [face, n] of c) {
        if (n >= 3) best = Math.max(best, face * 3)
      }
      return best
    }

    case 'fourOfAKind': {
      let best = 0
      for (const [face, n] of c) {
        if (n >= 4) best = Math.max(best, face * 4)
      }
      return best
    }

    case 'smallStraight':
      return hasStraight(dice, 4) ? 30 : 0

    case 'largeStraight':
      return hasStraight(dice, 5) ? 40 : 0

    case 'fullHouse': {
      const vals = [...c.values()].sort((a, b) => a - b)
      const isFull = vals.length === 2 && vals[0] === 2 && vals[1] === 3
      return isFull ? sumDice(dice) : 0
    }

    case 'yatzy':
      return c.size === 1 ? 50 : 0

    case 'chance':
      return sumDice(dice)

    default:
      return 0
  }
}
