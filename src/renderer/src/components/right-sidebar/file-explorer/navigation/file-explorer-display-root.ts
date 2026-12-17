import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import { dirname, getRelativePathInsideRoot, joinPath } from '@/lib/path'
import { fileExplorerDirDepth } from '../tree/file-explorer-entries'
import { FILE_EXPLORER_FULL_ROOT } from '../../../../../../shared/file-listing/file-explorer-display-root'
import {
  isRuntimePathAbsolute,
  splitPathSegments
} from '../../../../../../shared/file-access/cross-platform-path'

export type ExplorerRootOption = { value: string; label: string }

/** Returns deduplicated safe sparse-directory choices plus full root, or null when scoping is unavailable. */
export function getExplorerDisplayRootOptions(
  worktree: {
    isSparse?: boolean
    sparseDirectories?: string[]
  } | null,
  t: Translate = translate
): ExplorerRootOption[] | null {
  if (!worktree?.isSparse) {
    return null
  }
  const dirs = [
    ...new Set(
      (worktree.sparseDirectories ?? [])
        .filter(
          (dir) =>
            Boolean(dir) &&
            !/^[\\/]|^[A-Za-z]:/.test(dir) &&
            !splitPathSegments(dir).some((part) => part === '..' || part === '.')
        )
        .map((dir) => splitPathSegments(dir).join('/'))
    )
  ].filter(Boolean)
  return dirs.length
    ? [
        {
          value: FILE_EXPLORER_FULL_ROOT,
          label: t('fileExplorer.root.full', 'Repository root')
        },
        ...dirs.map((dir) => ({ value: dir, label: dir }))
      ]
    : null
}

/** Focuses a sole sparse directory; multiple directories retain repository context unless explicitly scoped. */
export function resolveExplorerDisplayRootChoice(
  options: ExplorerRootOption[] | null,
  saved?: string
): string {
  return options?.some((option) => option.value === saved)
    ? saved!
    : options?.length === 2
      ? options[1].value
      : FILE_EXPLORER_FULL_ROOT
}

/** Resolves a display choice against the actual workspace root; the full-root sentinel leaves that root intact. */
export function getExplorerDisplayRootPath(
  worktreePath: string | null,
  choice: string
): string | null {
  return worktreePath && choice !== FILE_EXPLORER_FULL_ROOT
    ? joinPath(worktreePath, choice)
    : worktreePath
}

/** Returns the depth to subtract from cached row indentation, without rebasing file identities; negative above the project. */
export function getExplorerDisplayDepth(
  worktreePath: string | null,
  displayRootPath: string | null
): number {
  return worktreePath && displayRootPath
    ? fileExplorerDirDepth(worktreePath, displayRootPath) + 1
    : 0
}

/** Includes the displayed root for loading and refresh without persisting it as a user-expanded folder. */
export function getExplorerEffectiveExpanded(
  expanded: Set<string>,
  displayRootPath: string | null,
  worktreePath: string | null = null
): Set<string> {
  const forced = [
    displayRootPath,
    ...getExplorerProjectChain(worktreePath, displayRootPath)
  ].filter((path): path is string => path !== null && !expanded.has(path))
  return forced.length ? new Set([...expanded, ...forced]) : expanded
}

/** Folders from below an ancestor display root down to the project, which stay open so the project shows. */
export function getExplorerProjectChain(
  worktreePath: string | null,
  displayRootPath: string | null
): string[] {
  if (
    !worktreePath ||
    !displayRootPath ||
    !isExplorerRootAboveProject(worktreePath, displayRootPath)
  ) {
    return []
  }
  const chain: string[] = []
  let path = worktreePath
  while (getRelativePathInsideRoot(path, displayRootPath)) {
    chain.push(path)
    path = dirname(path)
  }
  return chain
}

export function isExplorerRootAboveProject(worktreePath: string, displayRootPath: string): boolean {
  return (
    displayRootPath !== worktreePath &&
    getRelativePathInsideRoot(worktreePath, displayRootPath) !== null &&
    getRelativePathInsideRoot(displayRootPath, worktreePath) === null
  )
}

/** The nearest folder holding both paths; the filesystem root when they share nothing else. */
export function commonAncestorPath(a: string, b: string): string {
  let path = a
  while (getRelativePathInsideRoot(b, path) === null) {
    const parent = dirname(path)
    if (parent === path) {
      return path
    }
    path = parent
  }
  return path
}

/** Stored choices above the project carry this prefix, since the full-root sentinel is itself `/`. */
export const EXPLORER_ANCESTOR_ROOT_PREFIX = 'ancestor:'

export function explorerAncestorRootChoice(path: string): string {
  return `${EXPLORER_ANCESTOR_ROOT_PREFIX}${path}`
}

/** An absolute folder strictly above the project, or null for a sparse or full-root choice. */
export function readExplorerAncestorRoot(
  worktreePath: string | null,
  saved: string | undefined
): string | null {
  if (!worktreePath || !saved?.startsWith(EXPLORER_ANCESTOR_ROOT_PREFIX)) {
    return null
  }
  const path = saved.slice(EXPLORER_ANCESTOR_ROOT_PREFIX.length)
  return isRuntimePathAbsolute(path) && isExplorerRootAboveProject(worktreePath, path) ? path : null
}
