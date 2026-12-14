# Sourced by orca-fork-install and orca-fork-restore.
# Agents survive the quit: their terminals live in Orca's terminal host service, not the app.

# -a: also match ancestors, since an agent running this script inside Orca descends from it.
orca_running() { pgrep -af "^/Applications/Orca.app/Contents/MacOS/Orca\$" >/dev/null }

# With --restart, quit Orca and wait for it. Without it, refuse while Orca runs.
quit_orca_or_exit() {
  orca_running || return 0
  if [[ ${1:-} != --restart ]]; then
    echo "Orca is still running. Quit it with Cmd+Q, or rerun with --restart."
    exit 1
  fi
  echo "Quitting Orca"
  osascript -e 'tell application id "com.stablyai.orca" to quit'
  for _ in {1..120}; do orca_running || return 0; sleep 1; done
  echo "Orca did not quit within 2 minutes. Check it for an open dialog, then rerun."
  exit 1
}
