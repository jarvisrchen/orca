import { describe, expect, it } from 'vitest'
import { orderByLatestActivity } from './agent-row-sort-mode'

describe('orderByLatestActivity', () => {
  it('puts the most recent turn first and rows without status last in incoming order', () => {
    const at: Record<string, number> = { old: 100, newest: 300, mid: 200 }
    expect(
      orderByLatestActivity(['old', 'missing-a', 'newest', 'missing-b', 'mid'], (key) => at[key])
    ).toEqual(['newest', 'mid', 'old', 'missing-a', 'missing-b'])
  })

  it('returns the same array when the order does not change', () => {
    const roots = ['b', 'a']
    expect(orderByLatestActivity(roots, (key) => (key === 'b' ? 2 : 1))).toBe(roots)
  })
})
