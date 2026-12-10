# Fork tools

Scripts for running this fork as Richard's daily Orca.
They live only on the `richard` branch and never go into an upstream PR.
`~/.local/bin` holds links to them, so each one runs as a plain command.

| Command | What it does |
| --- | --- |
| `orca-fork-update` | Rebase `richard` onto Stably's newest release, push it, then build |
| `orca-fork-build` | Build and ad-hoc sign `dist/mac-arm64/Orca.app`, about 15 to 30 minutes |
| `orca-fork-install` | Swap the build into `/Applications`. `--restart` quits and reopens Orca |
| `orca-fork-restore` | Put the official Orca back from `~/Orca-official.app`. Also takes `--restart` |

## Update to a new release

1. Ask an agent to "update orca" (the `orca-fork-update` skill), or run `orca-fork-update` yourself.
2. Run `orca-fork-install --restart`. Agents keep running: their terminals live in Orca's terminal host service.
3. Allow the keychain prompt with Always Allow. Every rebuild asks again.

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
for s in build install restore update; do ln -sfn ~/Documents/code/orca/fork/orca-fork-$s ~/.local/bin/orca-fork-$s; done
```
