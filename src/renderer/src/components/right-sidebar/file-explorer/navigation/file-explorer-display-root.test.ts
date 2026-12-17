import { describe, expect, it } from 'vitest'
import {
  commonAncestorPath,
  explorerAncestorRootChoice,
  getExplorerDisplayDepth,
  getExplorerEffectiveExpanded,
  readExplorerAncestorRoot
} from './file-explorer-display-root'
import { FILE_EXPLORER_FULL_ROOT } from '../../../../../../shared/file-listing/file-explorer-display-root'

describe('getExplorerDisplayDepth', () => {
  it('keeps a backslash inside a POSIX folder name', () => {
    expect(getExplorerDisplayDepth('/repo', '/repo/docs\\drafts')).toBe(1)
  })

  it('splits on backslashes under a Windows root', () => {
    expect(getExplorerDisplayDepth('C:\\repo', 'C:\\repo\\a\\b')).toBe(2)
  })

  it('goes negative for a root above the project', () => {
    expect(getExplorerDisplayDepth('/code/repo', '/code/repo')).toBe(0)
    expect(getExplorerDisplayDepth('/code/repo', '/code')).toBe(-1)
    expect(getExplorerDisplayDepth('/code/repo', '/')).toBe(-2)
  })
})

describe('readExplorerAncestorRoot', () => {
  it('accepts an absolute strict ancestor of the project', () => {
    expect(readExplorerAncestorRoot('/code/repo', explorerAncestorRootChoice('/code'))).toBe(
      '/code'
    )
    expect(readExplorerAncestorRoot('/code/repo', explorerAncestorRootChoice('/'))).toBe('/')
  })

  it('rejects the project itself, a descendant, a sibling and relative paths', () => {
    for (const path of ['/code/repo', '/code/repo/docs', '/code/other', 'code', '../code']) {
      expect(readExplorerAncestorRoot('/code/repo', explorerAncestorRootChoice(path))).toBeNull()
    }
  })

  it('leaves the full-root sentinel and sparse choices alone', () => {
    expect(readExplorerAncestorRoot('/code/repo', FILE_EXPLORER_FULL_ROOT)).toBeNull()
    expect(readExplorerAncestorRoot('/code/repo', 'src')).toBeNull()
    expect(readExplorerAncestorRoot('/code/repo', '/code')).toBeNull()
  })
})

describe('commonAncestorPath', () => {
  it('finds the nearest folder holding the root and the file', () => {
    expect(
      commonAncestorPath(
        '/Users/me/code/_vault',
        '/Users/me/code/rich-money/docs/remaining-work.md'
      )
    ).toBe('/Users/me/code')
  })

  it('returns the root when it already holds the file', () => {
    expect(commonAncestorPath('/code', '/code/a/b.md')).toBe('/code')
  })

  it('stops at the filesystem root', () => {
    expect(commonAncestorPath('/code/repo', '/etc/hosts')).toBe('/')
  })
})

describe('getExplorerEffectiveExpanded', () => {
  it('keeps the project and the folders down to it open under an ancestor root', () => {
    const expanded = getExplorerEffectiveExpanded(new Set(['/a/b/repo/src']), '/a', '/a/b/repo')
    expect([...expanded].sort()).toEqual(['/a', '/a/b', '/a/b/repo', '/a/b/repo/src'])
  })

  it('adds only the root for a sparse subfolder', () => {
    const expanded = getExplorerEffectiveExpanded(new Set(), '/repo/src', '/repo')
    expect([...expanded]).toEqual(['/repo/src'])
  })
})
