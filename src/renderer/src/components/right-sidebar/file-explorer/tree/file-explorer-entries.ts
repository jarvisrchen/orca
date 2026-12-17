import type { DirEntry } from '../../../../../../shared/file-listing/directory-entry'
import {
  isPathInsideOrEqual,
  splitPathSegments
} from '../../../../../../shared/file-access/cross-platform-path'

export function shouldIncludeFileExplorerEntry(entry: DirEntry): boolean {
  return entry.name !== '.git' && entry.name !== 'node_modules'
}

function isDotfileSegment(segment: string): boolean {
  return segment.length > 1 && segment !== '..' && segment.startsWith('.')
}

export function isDotfileRelativePath(relativePath: string, rootPath?: string | null): boolean {
  return splitPathSegments(relativePath, rootPath).some(isDotfileSegment)
}

/** Rows above the project carry absolute paths, so only their own name decides; the project's ancestors stay shown. */
export function isFileExplorerRowDotfile(
  row: { name: string; path: string; relativePath: string },
  worktreePath: string
): boolean {
  if (row.relativePath !== row.path) {
    return isDotfileRelativePath(row.relativePath, worktreePath)
  }
  return isDotfileSegment(row.name) && !isPathInsideOrEqual(row.path, worktreePath)
}

/** The project root is -1 and its children 0; folders above the project go below -1. */
export function fileExplorerDirDepth(worktreePath: string | null, dirPath: string): number {
  return !worktreePath || dirPath === worktreePath
    ? -1
    : splitPathSegments(dirPath, dirPath).length -
        splitPathSegments(worktreePath, worktreePath).length -
        1
}
