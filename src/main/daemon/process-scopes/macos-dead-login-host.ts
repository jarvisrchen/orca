import { userInfo } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { classifyMacSystemResolverHealth } from '../../network/macos-system-resolver-health'
import type {
  HostPtySpawner,
  RetireOrphanedHost
} from '../../pty/rust-pty-host/rust-pty-host-options'
import {
  LOGIN_PREFLIGHT_MARKER,
  runMacosLoginSessionPtyProbe,
  type LoginPreflightOutcome
} from '../../providers/shell-launch/macos/login-session-pty-probe'

const REQUIRED_REJECTIONS = 3
const REJECTION_RECHECK_MS = 1_000
const PROBE_TIMEOUT_MS = 4_000
const HOST_EXIT_TIMEOUT_MS = 12_000
const HOST_EXIT_POLL_MS = 50

/** Output so far once `isDone`, the command's exit, or the timeout ends the wait. */
async function runInHost(
  host: HostPtySpawner,
  file: string,
  args: string[],
  isDone: (output: string) => boolean = () => false
): Promise<string> {
  const pty = await host.spawnPty(file, args, {
    cwd: userInfo().homedir,
    env: { ...process.env },
    spawnTimeoutMs: PROBE_TIMEOUT_MS
  })
  let output = ''
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, PROBE_TIMEOUT_MS)
    const finish = (): void => {
      clearTimeout(timer)
      resolve()
    }
    pty.onData((data) => {
      output += data
      if (isDone(output)) {
        finish()
      }
    })
    pty.onExit(finish)
  })
  // login(1) ignores the hangup from a closed PTY and would spin (#30806).
  pty.kill('SIGKILL')
  pty.destroy()
  return output
}

const isLoginVerdict = (output: string): boolean =>
  output.includes(LOGIN_PREFLIGHT_MARKER) || output.includes('Login incorrect')

async function probeHostLogin(host: HostPtySpawner): Promise<'accepted' | 'rejected' | 'unclear'> {
  const output = await runInHost(
    host,
    '/usr/bin/login',
    ['-flpq', userInfo().username, '/usr/bin/printf', LOGIN_PREFLIGHT_MARKER],
    isLoginVerdict
  )
  if (output.includes(LOGIN_PREFLIGHT_MARKER)) {
    return 'accepted'
  }
  return output.includes('Login incorrect') ? 'rejected' : 'unclear'
}

const probeOwnLogin = (): Promise<LoginPreflightOutcome> => {
  const { username, homedir } = userInfo()
  return runMacosLoginSessionPtyProbe(username, homedir, PROBE_TIMEOUT_MS, 1024)
}

async function waitForExit(pid: number): Promise<boolean> {
  const deadline = Date.now() + HOST_EXIT_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0)
    } catch {
      return true
    }
    await delay(HOST_EXIT_POLL_MS)
  }
  return false
}

/**
 * A detached host outlives a macOS logout, but login(1) then fails inside it for every new terminal.
 * Stopping a host ends its sessions, so anything short of repeated proof keeps it.
 */
export function createMacosDeadLoginHostRetirement(deps: {
  log: (event: string, details?: Record<string, unknown>) => void
  probeOwnLogin?: () => Promise<LoginPreflightOutcome>
}): RetireOrphanedHost {
  const ownLogin = deps.probeOwnLogin ?? probeOwnLogin

  const judgeLoginSession = async (host: HostPtySpawner): Promise<'alive' | 'dead' | 'unclear'> => {
    for (let rejections = 0; rejections < REQUIRED_REJECTIONS; rejections += 1) {
      if (rejections > 0) {
        await delay(REJECTION_RECHECK_MS)
      }
      const hostLogin = await probeHostLogin(host)
      if (hostLogin === 'accepted') {
        return 'alive'
      }
      // Our own accepted login rules out a machine-wide PAM or directory failure.
      if (hostLogin === 'unclear' || !(await ownLogin()).ok) {
        return 'unclear'
      }
    }
    const resolver = await runInHost(host, '/usr/sbin/scutil', ['--dns'])
    return classifyMacSystemResolverHealth(resolver) === 'unhealthy' ? 'dead' : 'unclear'
  }

  return async (hostPid, shutdownHost, host) => {
    let session: 'alive' | 'dead' | 'unclear' = 'unclear'
    let message: string | undefined
    try {
      session = await judgeLoginSession(host)
    } catch (error) {
      message = String(error)
    }
    if (session === 'unclear') {
      deps.log('terminal-host-login-check-unclear', { hostPid, ...(message ? { message } : {}) })
    }
    if (session !== 'dead') {
      return false
    }
    deps.log('terminal-host-dead-login-retire', { hostPid })
    await shutdownHost()
    if (!(await waitForExit(hostPid))) {
      throw new Error(`terminal host ${hostPid} from an ended login is still running`)
    }
    return true
  }
}
