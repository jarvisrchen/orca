import { describe, expect, it } from 'vitest'
import {
  createVisibleFileExplorerRowProjection,
  getFileExplorerIgnoredQueryRelativePaths
} from './useFileExplorerVisibleRowProjection'
import { fileExplorerEntriesToTreeNodes } from './file-explorer-directory-listing'
import type { DirCache } from './file-explorer-types'
import { getExplorerEffectiveExpanded } from '../navigation/file-explorer-display-root'

const owner = { kind: 'local' } as const
const dir = (name: string, isDirectory = true) => ({ name, isDirectory, isSymlink: false })

function cache(): Record<string, DirCache> {
  return {
    '/code': {
      children: fileExplorerEntriesToTreeNodes(
        [dir('.hidden'), dir('other'), dir('repo')],
        '/code',
        -2,
        '/code/repo',
        owner,
        true
      )
    },
    '/code/repo': {
      children: fileExplorerEntriesToTreeNodes(
        [dir('.github'), dir('a.md', false)],
        '/code/repo',
        -1,
        '/code/repo',
        owner
      )
    }
  }
}

describe('a display root above the project', () => {
  const input = {
    dirCache: cache(),
    expanded: getExplorerEffectiveExpanded(new Set(), '/code', '/code/repo'),
    worktreePath: '/code/repo',
    displayRootPath: '/code'
  }

  it('shows the project row expanded with its own rows beneath it', () => {
    const rows = createVisibleFileExplorerRowProjection(input, {
      ignoredSet: new Set(),
      showDotfiles: false,
      showGitIgnoredFiles: false
    })
    expect(rows.getOrderedPaths()).toEqual(['/code/other', '/code/repo', '/code/repo/a.md'])
    expect(rows.getParentIndex(2)).toBe(1)
    expect(rows.getParentIndex(1)).toBeNull()
  })

  it('asks Git only about project rows', () => {
    expect(getFileExplorerIgnoredQueryRelativePaths(input, true)).toEqual(['.github', 'a.md'])
  })
})
