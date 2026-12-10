import { useMemo } from 'react'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import type { AgentStatusProjection } from '@/store/slices/agent-status/projection/agent-status-projection'
import { orderByLatestActivity, useAgentRowSortMode } from './agent-row-sort-mode'
import { NO_PINS, pinRootsFirst, useAgentRowPins } from './agent-row-pins'
import { useTabOrderedAgentRoots } from './use-tab-ordered-agent-roots'

const SEPARATOR = '\0'

function latestActivityOrderKey(
  projection: AgentStatusProjection,
  roots: readonly string[]
): string {
  return orderByLatestActivity(roots, (key) => projection.row(key)?.entry.stateStartedAt).join(
    SEPARATOR
  )
}

/** Orders a workspace card's root agent rows: pinned rows first, then the chosen agent sort mode. */
export function useSortedAgentRoots(
  worktreeId: string,
  projectedRoots: readonly string[]
): readonly string[] {
  const mode = useAgentRowSortMode((s) => s.mode)
  const tabOrdered = useTabOrderedAgentRoots(worktreeId, projectedRoots)
  // A joined string keeps the selector's result stable until the order itself changes.
  const activityOrder = useAppStateValue((s) =>
    mode === 'activity'
      ? latestActivityOrderKey(s.agentStatusByPaneKey.projection, projectedRoots)
      : ''
  )
  const activityOrdered = useMemo(
    () => (activityOrder ? activityOrder.split(SEPARATOR) : projectedRoots),
    [activityOrder, projectedRoots]
  )
  const pinned = useAgentRowPins((s) => s.byWorktree[worktreeId] ?? NO_PINS)
  const sorted =
    mode === 'tabs' ? tabOrdered : mode === 'activity' ? activityOrdered : projectedRoots
  return useMemo(() => pinRootsFirst(sorted, pinned).roots, [sorted, pinned])
}
