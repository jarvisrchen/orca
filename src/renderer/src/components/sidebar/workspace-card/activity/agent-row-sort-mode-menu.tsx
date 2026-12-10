import type { JSX } from 'react'
import { OptionChoiceSubmenu } from '../../worktree-list/controls/OptionChoiceSubmenu'
import { AGENT_ROW_SORT_MODES, useAgentRowSortMode } from './agent-row-sort-mode'

/** "Agent order  Tab order ›": how agent rows sort inside each workspace card. */
export function AgentRowSortModeOption({
  preserveWorkspaceBoardOpen
}: {
  preserveWorkspaceBoardOpen: boolean
}): JSX.Element {
  const mode = useAgentRowSortMode((s) => s.mode)
  const setMode = useAgentRowSortMode((s) => s.setMode)
  return (
    <OptionChoiceSubmenu
      label="Agent order"
      choices={AGENT_ROW_SORT_MODES}
      value={mode}
      onChange={setMode}
      preserveWorkspaceBoardOpen={preserveWorkspaceBoardOpen}
    />
  )
}
