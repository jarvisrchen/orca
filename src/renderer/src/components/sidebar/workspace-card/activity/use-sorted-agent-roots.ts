import { useMemo } from 'react'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import type { AgentStatusProjection } from '@/store/slices/agent-status/projection/agent-status-projection'
import { orderByLatestActivity, useAgentRowSortMode } from './agent-row-sort-mode'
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

/** Orders a workspace card's root agent rows by the sidebar's chosen agent sort mode. */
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
  if (mode === 'tabs') {
    return tabOrdered
  }
  return mode === 'activity' ? activityOrdered : projectedRoots
}
