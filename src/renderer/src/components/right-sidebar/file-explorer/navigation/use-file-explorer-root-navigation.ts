import { useCallback, useMemo, useState } from 'react'
import { useAppStore } from '@/store/index'
import { dirname, getRelativePathInsideRoot } from '@/lib/path'
import { useAppStoreFields } from '@/store/use-app-store-keys'
import {
  commonAncestorPath,
  explorerAncestorRootChoice,
  getExplorerDisplayRootPath,
  getExplorerEffectiveExpanded,
  readExplorerAncestorRoot,
  type ExplorerRootOption
} from './file-explorer-display-root'
import { isWslUncPath } from '../../../../../../shared/file-access/wsl-paths'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../../../shared/workspace/identity/floating-workspace-id'
import { FILE_EXPLORER_FULL_ROOT } from '../../../../../../shared/file-listing/file-explorer-display-root'

export function useFileExplorerRootNavigation(
  worktreeId: string | null,
  choice: string,
  options: ExplorerRootOption[] | null,
  {
    worktreePath,
    savedRoot,
    isLocalHost,
    readOnly,
    connectionId
  }: {
    worktreePath: string | null
    savedRoot: string | undefined
    isLocalHost: boolean
    readOnly: boolean
    connectionId: string | null | undefined
  }
) {
  // Only this computer's own folders can be browsed above a project.
  const canBrowseAboveProject =
    isLocalHost &&
    !readOnly &&
    !connectionId &&
    worktreeId !== FLOATING_TERMINAL_WORKTREE_ID &&
    Boolean(worktreePath && !isWslUncPath(worktreePath))
  const displayRootPath =
    (canBrowseAboveProject ? readExplorerAncestorRoot(worktreePath, savedRoot) : null) ??
    getExplorerDisplayRootPath(worktreePath, choice)
  const canLocateActiveFile = useAppStoreFields(['activeFileId', 'openFiles'], (s) =>
    s.openFiles.some((file) => file.id === s.activeFileId && file.worktreeId === worktreeId)
  )
  const [returnTarget, setReturnTarget] = useState<{ worktreeId: string; choice: string } | null>(
    null
  )
  const selectRoot = useCallback(
    (value: string) => {
      if (!worktreeId) {
        return
      }
      setReturnTarget(null)
      const state = useAppStore.getState()
      state.clearPendingExplorerReveal()
      state.setExplorerDisplayRootForWorktree(worktreeId, value)
    },
    [worktreeId]
  )
  const revealOutsideRoot = useCallback(() => {
    if (!worktreeId || choice === FILE_EXPLORER_FULL_ROOT) {
      return
    }
    setReturnTarget({ worktreeId, choice })
    useAppStore.getState().setExplorerDisplayRootForWorktree(worktreeId, FILE_EXPLORER_FULL_ROOT)
  }, [worktreeId, choice])
  const returnRoot =
    choice === FILE_EXPLORER_FULL_ROOT && returnTarget?.worktreeId === worktreeId
      ? (options?.find((option) => option.value === returnTarget.choice) ?? null)
      : null

  const rootAboveProject =
    canBrowseAboveProject &&
    Boolean(worktreePath && displayRootPath) &&
    getRelativePathInsideRoot(displayRootPath!, worktreePath) === null
  const parentPath = displayRootPath ? dirname(displayRootPath) : null
  const canGoUp = canBrowseAboveProject && parentPath !== null && parentPath !== displayRootPath

  const goUp = useCallback(() => {
    if (!canGoUp || !worktreePath || !parentPath) {
      return
    }
    // A sparse subfolder steps back to the project before going above it.
    selectRoot(
      getRelativePathInsideRoot(parentPath, worktreePath) === null
        ? explorerAncestorRootChoice(parentPath)
        : FILE_EXPLORER_FULL_ROOT
    )
  }, [canGoUp, parentPath, selectRoot, worktreePath])

  const resetToProject = useCallback(() => selectRoot(FILE_EXPLORER_FULL_ROOT), [selectRoot])

  const locateActiveFile = useCallback(() => {
    const state = useAppStore.getState()
    const file = state.openFiles.find((openFile) => openFile.id === state.activeFileId)
    if (!worktreeId || !worktreePath || !displayRootPath || file?.worktreeId !== worktreeId) {
      return
    }
    const insideRoot = getRelativePathInsideRoot(file.filePath, displayRootPath) !== null
    const insideProject = getRelativePathInsideRoot(file.filePath, worktreePath) !== null
    if (!insideRoot && !insideProject) {
      if (!canBrowseAboveProject) {
        return
      }
      setReturnTarget(null)
      state.setExplorerDisplayRootForWorktree(
        worktreeId,
        explorerAncestorRootChoice(commonAncestorPath(displayRootPath, file.filePath))
      )
    }
    // A file in the project but outside a sparse root restores the full root through the reveal.
    state.revealInExplorer(worktreeId, file.filePath)
  }, [canBrowseAboveProject, displayRootPath, worktreeId, worktreePath])

  return {
    displayRootPath,
    canLocateActiveFile,
    selectRoot,
    revealOutsideRoot,
    returnRoot,
    rootAboveProject,
    canGoUp,
    goUp,
    resetToProject,
    locateActiveFile
  }
}

/** Coordinates scoped navigation while retaining the actual worktree root for file operations and runtime routing. */
export function useExpandedDirectories(
  expanded: Set<string>,
  root: string | null,
  worktreePath: string | null
): Set<string> {
  return useMemo(
    () => getExplorerEffectiveExpanded(expanded, root, worktreePath),
    [expanded, root, worktreePath]
  )
}
