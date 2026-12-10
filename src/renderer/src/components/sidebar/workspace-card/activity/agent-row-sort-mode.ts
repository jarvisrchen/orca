import { create } from 'zustand'

export type AgentRowSortMode = 'tabs' | 'activity' | 'started'

export const AGENT_ROW_SORT_MODES: readonly {
  id: AgentRowSortMode
  label: string
  description: string
}[] = [
  { id: 'tabs', label: 'Tab order', description: 'Match the tab strip; drag tabs to reorder' },
  {
    id: 'activity',
    label: 'Latest activity',
    description: 'Agent that last started or finished a turn first'
  },
  { id: 'started', label: 'Start time', description: 'Oldest agent first' }
]

// Fork-only setting: kept in localStorage instead of persisted UI state so upstream merges stay conflict-free.
const STORAGE_KEY = 'orca-fork.agentRowSortMode'

function readStoredMode(): AgentRowSortMode {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY)
    return AGENT_ROW_SORT_MODES.some((mode) => mode.id === stored)
      ? (stored as AgentRowSortMode)
      : 'tabs'
  } catch {
    return 'tabs'
  }
}

export const useAgentRowSortMode = create<{
  mode: AgentRowSortMode
  setMode: (mode: AgentRowSortMode) => void
}>((set) => ({
  mode: readStoredMode(),
  setMode: (mode) => {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, mode)
    } catch {
      // Storage can be unavailable in tests; the in-memory mode still applies.
    }
    set({ mode })
  }
}))

/** Newest turn start or finish first; rows without a status keep their incoming order at the end. */
export function orderByLatestActivity(
  roots: readonly string[],
  activityAt: (key: string) => number | undefined
): readonly string[] {
  const at = (key: string): number => activityAt(key) ?? Number.NEGATIVE_INFINITY
  const ordered = [...roots].sort((a, b) => at(b) - at(a))
  return ordered.every((key, index) => key === roots[index]) ? roots : ordered
}
