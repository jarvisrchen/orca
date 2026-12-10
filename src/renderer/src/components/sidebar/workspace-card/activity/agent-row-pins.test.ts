import { describe, expect, it } from 'vitest'
import { movePinnedRoot, pinRootsFirst } from './agent-row-pins'

describe('pinRootsFirst', () => {
  it('puts pinned roots first in pin order and keeps the rest in sort order', () => {
    expect(pinRootsFirst(['a', 'b', 'c', 'd'], ['d', 'b'])).toEqual({
      roots: ['d', 'b', 'a', 'c'],
      pinnedCount: 2
    })
  })

  it('ignores pins of sessions that are not shown', () => {
    const roots = ['a', 'b']
    expect(pinRootsFirst(roots, ['gone'])).toEqual({ roots, pinnedCount: 0 })
  })
})

describe('movePinnedRoot', () => {
  it('moves a pinned root above another and keeps hidden pins', () => {
    expect(movePinnedRoot(['a', 'gone', 'b', 'c'], ['a', 'b', 'c'], 'c', 'a')).toEqual([
      'c',
      'a',
      'b',
      'gone'
    ])
  })
})
