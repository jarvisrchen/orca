import { create } from 'zustand'

type PinsByWorktree = Readonly<Record<string, readonly string[]>>

// Fork-only setting: kept in localStorage instead of persisted UI state so upstream merges stay conflict-free.
// shortcut: pins of closed sessions stay stored (one short key each); prune by live tabs if it ever matters.
const STORAGE_KEY = 'orca-fork.pinnedAgentRows'

function readStoredPins(): PinsByWorktree {
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string[]] =>
          Array.isArray(entry[1]) && entry[1].every((key) => typeof key === 'string')
      )
    )
  } catch {
    return {}
  }
}

function storePins(pins: PinsByWorktree): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(pins))
  } catch {
    // Storage can be unavailable in tests; the in-memory pins still apply.
  }
}

export const NO_PINS: readonly string[] = []

export const useAgentRowPins = create<{
  byWorktree: PinsByWorktree
  togglePin: (worktreeId: string, paneKey: string) => void
  setPinnedOrder: (worktreeId: string, paneKeys: readonly string[]) => void
}>((set, get) => {
  const update = (worktreeId: string, paneKeys: readonly string[]): void => {
    const { [worktreeId]: _previous, ...rest } = get().byWorktree
    const byWorktree = paneKeys.length ? { ...rest, [worktreeId]: paneKeys } : rest
    storePins(byWorktree)
    set({ byWorktree })
  }
  return {
    byWorktree: readStoredPins(),
    togglePin: (worktreeId, paneKey) => {
      const pinned = get().byWorktree[worktreeId] ?? NO_PINS
      update(
        worktreeId,
        pinned.includes(paneKey) ? pinned.filter((key) => key !== paneKey) : [...pinned, paneKey]
      )
    },
    setPinnedOrder: update
  }
})

/** Pinned roots first, in pin order; the rest keep their incoming order. */
export function pinRootsFirst(
  roots: readonly string[],
  pinned: readonly string[]
): { roots: readonly string[]; pinnedCount: number } {
  const present = new Set(roots)
  const top = pinned.filter((key) => present.has(key))
  if (top.length === 0) {
    return { roots, pinnedCount: 0 }
  }
  const pinnedSet = new Set(top)
  const ordered = [...top, ...roots.filter((key) => !pinnedSet.has(key))]
  return {
    roots: ordered.every((key, index) => key === roots[index]) ? roots : ordered,
    pinnedCount: top.length
  }
}

/**
 * Moves one pinned root to another pinned root's place, keeping pins of closed sessions.
 * @param visible The pinned roots on screen, in order.
 */
export function movePinnedRoot(
  pinned: readonly string[],
  visible: readonly string[],
  from: string,
  to: string
): readonly string[] {
  const fromIndex = visible.indexOf(from)
  const toIndex = visible.indexOf(to)
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return pinned
  }
  const reordered = [...visible]
  reordered.splice(fromIndex, 1)
  reordered.splice(toIndex, 0, from)
  const visibleSet = new Set(visible)
  return [...reordered, ...pinned.filter((key) => !visibleSet.has(key))]
}
