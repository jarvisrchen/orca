# Fork tools

Scripts for running this fork as Richard's daily Orca.
They live only on the `richard` branch and never go into an upstream PR.
`~/.local/bin` holds links to them, so each one runs as a plain command.

| Command | What it does |
| --- | --- |
| `orca-fork-update` | Rebase `richard` onto Stably's newest release, push it, then build |
| `orca-fork-build` | Build `dist/mac-arm64/Orca.app` and sign it with the Orca Local Signing certificate, about 15 to 30 minutes |
| `orca-fork-install` | Swap the build into `/Applications`. `--restart` quits and reopens Orca |
| `orca-fork-restore` | Put the official Orca back from `~/Orca-official.app`. Also takes `--restart` |
| `orca-fork-release` | Publish the build as the newest GitHub release, which friends install with `install.sh` |

## Update to a new release

1. Ask an agent to "update orca" (the `orca-fork-update` skill), or run `orca-fork-update` yourself.
2. Run `orca-fork-install --restart`. Agents keep running: their terminals live in Orca's terminal host service.
3. Run `orca-fork-release` so friends get the update.

## Make a change

Fork-only change:

1. Commit it on `richard`.
2. Try it with `pnpm dev`, which runs a separate Orca with its own `orca-dev` profile next to the daily one.
3. Run `orca-fork-build`, then `orca-fork-install --restart`.

Change meant for upstream too:

1. Build it in a worktree on a branch from `upstream/main`, then open the PR from there.
2. Cherry-pick the PR commit onto `richard`, then build and install as above.
3. Once upstream merges it, the next `orca-fork-update` drops the fork copy or flags it as a conflict to skip.

## Link the commands

```
for s in build install restore update release; do ln -sfn ~/Documents/code/orca/fork/orca-fork-$s ~/.local/bin/orca-fork-$s; done
```

## Friends

A friend installs the fork with one command in Terminal, and runs the same command to update:

```
curl -fsSL https://raw.githubusercontent.com/jarvisrchen/orca/richard/fork/install.sh | zsh
```

- It downloads the newest release, checks its checksum and signing certificate, quits Orca, and swaps the app.
- The first time, it moves the official Orca to `~/Orca-official.app` and clears Orca's old privacy permissions, so macOS asks once for keychain, Accessibility and Screen Recording.
- Projects, settings and running agents carry over, because the fork keeps Orca's app ID and data folder.
- It refuses when their Orca is newer than the fork, since Orca cannot open a profile from a newer version.
- The fork turns off Stably's in-app updates and shows "Your team manages Orca updates."
- Apple silicon only.
- `brew upgrade --greedy` would put the official app back.
- Back to official: add `-s -- --restore` after `zsh`.

Every build is signed with the "Orca Local Signing" certificate in Richard's login keychain.
That fixed signer is what keeps macOS permissions across updates.
Losing the certificate means a new one, and every install asks for permissions once more.
