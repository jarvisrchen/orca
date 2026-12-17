import { describe, expect, it } from 'vitest'
import { fileExplorerDirDepth } from './file-explorer-entries'
import { fileExplorerEntriesToTreeNodes } from './file-explorer-directory-listing'

describe('fileExplorerDirDepth', () => {
  it('keeps a backslash inside a POSIX folder name', () => {
    expect(fileExplorerDirDepth('/repo', '/repo/docs\\drafts')).toBe(0)
  })

  it('splits on backslashes under a Windows root', () => {
    expect(fileExplorerDirDepth('C:\\repo', 'C:\\repo\\a\\b')).toBe(1)
  })

  it('goes below the project root for folders above it', () => {
    expect(fileExplorerDirDepth('/code/repo', '/code/repo')).toBe(-1)
    expect(fileExplorerDirDepth('/code/repo', '/code')).toBe(-2)
    expect(fileExplorerDirDepth('/code/repo', '/')).toBe(-3)
  })

  it('gives a sibling of the project the project root depth', () => {
    expect(fileExplorerDirDepth('/code/repo', '/code/other')).toBe(-1)
    expect(fileExplorerDirDepth('/code/repo', '/code/other/docs')).toBe(0)
  })
})

describe('fileExplorerEntriesToTreeNodes above the project', () => {
  const entries = [
    { name: 'repo', isDirectory: true, isSymlink: false },
    { name: 'other', isDirectory: true, isSymlink: false }
  ]

  it('marks every row outside the project, including the project row, with absolute paths', () => {
    const nodes = fileExplorerEntriesToTreeNodes(entries, '/code', -2, '/code/repo', {
      kind: 'local'
    })
    expect(nodes).toEqual([
      expect.objectContaining({
        path: '/code/repo',
        relativePath: '/code/repo',
        depth: -1,
        outsideProject: true
      }),
      expect.objectContaining({
        path: '/code/other',
        relativePath: '/code/other',
        depth: -1,
        outsideProject: true
      })
    ])
  })

  it('keeps project rows relative and writable', () => {
    const [node] = fileExplorerEntriesToTreeNodes(
      [{ name: 'a.md', isDirectory: false, isSymlink: false }],
      '/code/repo',
      -1,
      '/code/repo',
      { kind: 'local' }
    )
    expect(node).toMatchObject({ relativePath: 'a.md', depth: 0 })
    expect(node.outsideProject).toBeUndefined()
  })
})
