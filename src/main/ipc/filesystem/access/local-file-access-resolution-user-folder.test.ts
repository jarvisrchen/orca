import { mkdtemp, mkdir, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Store } from '../../../persistence/loading-store/store'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir() } }))
vi.mock('../../../workspaces/catalog/repo-worktrees', () => ({
  listRepoWorktreeGraph: vi.fn(async () => [])
}))

import {
  resolveLocalFileRequestPath,
  resolveLocalListRequestPath,
  resolveLocalRequestPath
} from './local-file-access-resolution'
import { PATH_OUTSIDE_ALLOWED_DIRECTORIES } from '../../../../shared/file-access/local-file-access'

const USER_FOLDER = { kind: 'user-folder' }

describe('user-folder access', () => {
  let parent: string
  let repo: string
  let store: Store

  beforeAll(async () => {
    parent = await realpath(await mkdtemp(join(tmpdir(), 'orca-user-folder-')))
    repo = join(parent, 'repo')
    await mkdir(repo)
    await mkdir(join(parent, 'other'))
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: authorization reads only these Store members.
    store = {
      getRepos: () => [
        { id: 'repo', path: repo, displayName: 'repo', badgeColor: '#000', addedAt: 0 }
      ],
      getProjects: () => [],
      getProjectGroups: () => [],
      getFolderWorkspaces: () => [],
      getSettings: () => ({ nestWorkspaces: false, workspaceDir: '' })
    } as unknown as Store
  })

  afterAll(async () => {
    await rm(parent, { recursive: true, force: true })
  })

  it('lists a folder above the project', async () => {
    await expect(resolveLocalListRequestPath(parent, USER_FOLDER, store)).resolves.toBe(parent)
    await expect(
      resolveLocalListRequestPath(join(parent, 'other'), USER_FOLDER, store)
    ).resolves.toBe(join(parent, 'other'))
  })

  it('still refuses listing outside the project without it', async () => {
    await expect(resolveLocalListRequestPath(parent, undefined, store)).rejects.toThrow(
      PATH_OUTSIDE_ALLOWED_DIRECTORIES
    )
  })

  it('refuses a relative path', async () => {
    await expect(resolveLocalListRequestPath('other', USER_FOLDER, store)).rejects.toThrow()
  })

  it.each(['read', 'write', 'rename-from', 'rename-to', 'import-into'] as const)(
    'refuses %s outside the project',
    async (operation) => {
      await expect(
        resolveLocalRequestPath(join(parent, 'other', 'x.md'), USER_FOLDER, store, operation)
      ).rejects.toThrow(PATH_OUTSIDE_ALLOWED_DIRECTORIES)
    }
  )

  it('keeps ordinary access inside the project', async () => {
    await expect(resolveLocalFileRequestPath(repo, USER_FOLDER, store)).resolves.toBe(repo)
  })
})
