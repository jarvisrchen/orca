import type { RustPtyHandle } from './rust-pty-handle'
import type { RustPtyHostLaunchWrapper } from './rust-pty-host-endpoint'
import type { RustPtySpawnOptions } from './rust-pty-wire'

export type HostPtySpawner = {
  spawnPty: (
    file: string,
    args: string[],
    options?: RustPtySpawnOptions
  ) => Promise<Pick<RustPtyHandle, 'onData' | 'onExit' | 'kill' | 'destroy'>>
}

/** True once a host from a dead daemon or an ended login is stopped, so the caller launches a fresh one. */
export type RetireOrphanedHost = (
  hostPid: number,
  shutdownHost: () => Promise<void>,
  host: HostPtySpawner
) => Promise<boolean>

export type DetachedRustPtyHostOptions = {
  wrapLaunch?: RustPtyHostLaunchWrapper
  onControllerChange?: (c: {
    hostPid: number | null
    commitOwner?: boolean
    cleanRelease?: boolean
  }) => unknown
  commitHostOwnership?: () => Promise<void>
  isOwnedByAnotherDaemon?: () => Promise<boolean>
  retireOrphanedHost?: RetireOrphanedHost
}
