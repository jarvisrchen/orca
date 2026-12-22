import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HostPtySpawner } from '../../pty/rust-pty-host/rust-pty-host-options'
import { createMacosDeadLoginHostRetirement } from './macos-dead-login-host'

const REJECTED = 'Login incorrect\r\nlogin: '
const ACCEPTED = 'ORCA_LOGIN_PREFLIGHT_OK'
const NO_DNS = 'No DNS configuration available\r\n'
const DNS = 'DNS configuration\r\n\r\nresolver #1\r\n  nameserver[0] : 1.1.1.1\r\n'

/** Replies with the next login output, repeating the last; null never answers. */
function fakeHost(loginOutputs: (string | null)[], dnsOutput: string): HostPtySpawner {
  const logins = [...loginOutputs]
  return {
    spawnPty: vi.fn(async (file: string) => {
      const isLogin = file === '/usr/bin/login'
      const output = isLogin ? (logins.length > 1 ? logins.shift() : logins[0]) : dnsOutput
      return {
        onData: (listener: (data: string) => void) => {
          if (typeof output === 'string') {
            setImmediate(() => listener(output))
          }
          return { dispose: () => {} }
        },
        onExit: (listener: (event: { exitCode: number }) => void) => {
          if (!isLogin) {
            setTimeout(() => listener({ exitCode: 0 }), 5)
          }
          return { dispose: () => {} }
        },
        kill: vi.fn(),
        destroy: vi.fn()
      }
    })
  }
}

const accepted = async () => ({ ok: true, conclusive: true, reason: 'accepted' }) as const
const rejected = async () => ({ ok: false, conclusive: true, reason: 'rejected' }) as const

describe('macOS terminal host from an ended login', () => {
  let hostProcess: ReturnType<typeof spawn> | null = null

  afterEach(() => {
    hostProcess?.kill('SIGKILL')
    hostProcess = null
  })

  const retire = async (host: HostPtySpawner, probeOwnLogin: typeof accepted | typeof rejected) => {
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
    hostProcess = child
    await once(child, 'spawn')
    const retired = await createMacosDeadLoginHostRetirement({ log: () => {}, probeOwnLogin })(
      child.pid!,
      async () => void child.kill('SIGKILL'),
      host
    )
    return { retired, hostStopped: child.killed }
  }

  it('stops a host that rejects logins its daemon can still make', async () => {
    expect(await retire(fakeHost([REJECTED], NO_DNS), accepted)).toEqual({
      retired: true,
      hostStopped: true
    })
  })

  it.each([
    ['the host still logs in', fakeHost([ACCEPTED], DNS), accepted],
    ['the host still logs in while offline', fakeHost([ACCEPTED], NO_DNS), accepted],
    ['the host never answers', fakeHost([null], NO_DNS), accepted],
    ['the host recovers on a recheck', fakeHost([REJECTED, REJECTED, ACCEPTED], NO_DNS), accepted],
    ['the login output is unfamiliar', fakeHost(['login: PAM Error'], NO_DNS), accepted],
    ['the daemon cannot log in either', fakeHost([REJECTED], NO_DNS), rejected],
    ['the host still resolves DNS', fakeHost([REJECTED], DNS), accepted],
    [
      'the host refuses the check',
      { spawnPty: () => Promise.reject(new Error('spawn timed out')) },
      accepted
    ]
  ] as const)('keeps the host when %s', async (_name, host, probeOwnLogin) => {
    expect(await retire(host, probeOwnLogin)).toEqual({ retired: false, hostStopped: false })
  })
})
