# Orca fork

Stably's Orca plus a few of Richard's changes.
Unofficial and not supported by Stably. Apple silicon Macs only.

## Install

Paste into Terminal:

```
curl -fsSL https://raw.githubusercontent.com/jarvisrchen/orca/richard/fork/install.sh | zsh
```

Orca closes and reopens. Your projects, settings and running agents stay as they were.

Then, in a new Terminal window:

| Command | What it does |
| --- | --- |
| `orca-update` | Install the newest fork build |
| `orca-restore` | Go back to the official Orca |

## What's different

- Pin sessions to the top of a workspace: right-click a session row.
- Agent order (tab order, latest activity or start time) in the workspace options menu.
- A stronger highlight on the focused agent row.
- Orca no longer updates itself and says "Your team manages Orca updates". Run `orca-update` instead.

## Permissions

macOS asks once for keychain access (choose Always Allow), and for Accessibility and Screen Recording when you first use Computer Use.
Updates keep those grants, because every build carries the same signature.

## How it works

`install.sh` downloads the newest release from this repo, checks its checksum and signature, keeps your official Orca at `~/Orca-official.app`, and swaps in the fork.
It refuses when your Orca is newer than the fork, since Orca cannot open data from a newer version.
