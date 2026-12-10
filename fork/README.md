# Fork tools

Scripts for running this fork as Richard's daily Orca.
They live only on the `richard` branch and never go into an upstream PR.
`~/.local/bin` holds links to them, so each one runs as a plain command.

| Command | What it does |
| --- | --- |
| `orca-fork-update` | Rebase `richard` onto Stably's newest release, push it, then build |
| `orca-fork-build` | Build and ad-hoc sign `dist/mac-arm64/Orca.app`, about 15 to 30 minutes |
| `orca-fork-install` | Swap the build into `/Applications`. Refuses while Orca is open |
| `orca-fork-restore` | Put the official Orca back from `~/Orca-official.app` |

## Update to a new release

1. Ask an agent to "update orca" (the `orca-fork-update` skill), or run `orca-fork-update` yourself.
2. Quit Orca with Cmd+Q.
3. In Terminal.app, run `orca-fork-install`.
4. Allow the keychain prompt with Always Allow. Every rebuild asks again.

## Link the commands

```
for s in build install restore update; do ln -sfn ~/Documents/code/orca/fork/orca-fork-$s ~/.local/bin/orca-fork-$s; done
```
