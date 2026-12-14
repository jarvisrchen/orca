#!/bin/zsh
# Install or update the Orca fork: Stably's Orca plus Richard's changes (unofficial, jarvisrchen/orca branch richard).
#   Install or update:  curl -fsSL https://raw.githubusercontent.com/jarvisrchen/orca/richard/fork/install.sh | zsh
#   Back to official:   curl -fsSL https://raw.githubusercontent.com/jarvisrchen/orca/richard/fork/install.sh | zsh -s -- --restore
# The first run adds orca-update and orca-restore to ~/.zshrc for those two commands. See fork/INSTALL.md.
# It keeps Orca's app ID and data folder, so projects, settings and running agents carry over.
set -euo pipefail

REPO=jarvisrchen/orca
SCRIPT_URL=https://raw.githubusercontent.com/$REPO/richard/fork/install.sh
ASSET=Orca-fork-mac-arm64.zip
APP=/Applications/Orca.app
BACKUP=$HOME/Orca-official.app
OFFICIAL_TEAM=6CX3WHS9HZ
# Every fork build is signed with Richard's "Orca Local Signing" certificate (SHA-1 below).
# A stable signer is what lets macOS keep keychain, Accessibility and Screen Recording grants across updates.
FORK_REQ='identifier "com.stablyai.orca" and certificate leaf = H"fd085d457a7dc0c2164cc9f2f8cfba3266589587"'
BUNDLE_IDS=(com.stablyai.orca com.stablyai.orca.computer-use)

fail() { print -u2 -- "Error: $*"; exit 1; }
app_version() { defaults read "$1/Contents/Info.plist" CFBundleShortVersionString 2>/dev/null || true; }
app_team() { codesign -dv "$1" 2>&1 | sed -n 's/^TeamIdentifier=//p'; }
is_fork() { codesign --verify -R="$FORK_REQ" "$1" 2>/dev/null || [[ $(app_version "$1") == *-local.* ]]; }

# 0 when version $1 is newer than $2, comparing only major.minor.patch.
newer_than() {
  local -a a b
  a=(${(s:.:)${1%%-*}}) b=(${(s:.:)${2%%-*}})
  local i
  for i in 1 2 3; do
    (( ${a[i]:-0} > ${b[i]:-0} )) && return 0
    (( ${a[i]:-0} < ${b[i]:-0} )) && return 1
  done
  return 1
}

# -a matches ancestors too: run from an Orca terminal, this script descends from Orca.
orca_running() { pgrep -af "^$APP/Contents/MacOS/Orca\$" >/dev/null; }

quit_orca() {
  orca_running || return 0
  print "Quitting Orca. Running agents keep going and reattach when it reopens."
  osascript -e 'tell application id "com.stablyai.orca" to quit' >/dev/null
  local _
  for _ in {1..120}; do
    orca_running || return 0
    sleep 1
  done
  fail "Orca did not quit within 2 minutes. Check it for an open dialog, then rerun."
}

# Grants made for one signer do not apply to another, but System Settings can still show them as on.
reset_permissions() {
  local id
  for id in $BUNDLE_IDS; do
    tccutil reset All "$id" >/dev/null 2>&1 || true
  done
  print "Cleared Orca's old privacy permissions. macOS asks again the first time Orca needs one."
}

add_shortcuts() {
  local rc=$HOME/.zshrc marker='# Orca fork: orca-update and orca-restore'
  grep -qF "$marker" "$rc" 2>/dev/null && return 0
  print -l "" "$marker" \
    "alias orca-update='curl -fsSL $SCRIPT_URL | zsh'" \
    "alias orca-restore='curl -fsSL $SCRIPT_URL | zsh -s -- --restore'" >> "$rc"
  print "Added orca-update and orca-restore to ~/.zshrc. They work in new Terminal windows."
}

restore() {
  [[ -d $BACKUP ]] || fail "No official Orca backup at $BACKUP. Download Orca from https://github.com/stablyai/orca/releases instead."
  quit_orca
  rm -rf "$APP"
  mv "$BACKUP" "$APP"
  reset_permissions
  print "Restored the official Orca $(app_version "$APP")."
  open "$APP"
}

[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || fail "The Orca fork is built for Apple silicon Macs only."
if [[ ${1:-} == --restore ]]; then
  restore
  exit 0
fi
add_shortcuts

# The newest release tag ends with its build commit, which the fork's version also ends with.
tag=$(curl -fsSI "https://github.com/$REPO/releases/latest" | sed -n 's|^location: .*/tag/||ip' | tr -d '\r')
[[ -n $tag ]] || fail "Could not find the newest Orca fork release."
if [[ -d $APP && $(app_version "$APP") == *.${tag##*-} ]]; then
  print "Orca fork $(app_version "$APP") is already the newest. Nothing to do."
  exit 0
fi

tmp=$(mktemp -d -t orca-fork)
trap 'rm -rf "$tmp"' EXIT
base=https://github.com/$REPO/releases/latest/download
curl -fsSL -o "$tmp/$ASSET.sha256" "$base/$ASSET.sha256"
curl -fsSL -o "$tmp/$ASSET.parts" "$base/$ASSET.parts"
parts=(${(f)"$(<"$tmp/$ASSET.parts")"})
print "Downloading the newest Orca fork build (${#parts} parts, about $(( ${#parts} * 20 )) MB)"
for part in $parts; do
  [[ $part == $ASSET.part-[a-z][a-z] ]] || fail "Unexpected file name in the release: $part"
  curl -fsSL -o "$tmp/$part" "$base/$part"
  print -n .
done
print
for part in $parts; do cat "$tmp/$part"; done > "$tmp/$ASSET"
(cd "$tmp" && shasum -a 256 -c "$ASSET.sha256" >/dev/null) || fail "The download is corrupt. Rerun to try again."
ditto -x -k "$tmp/$ASSET" "$tmp/unpacked"
new=$tmp/unpacked/Orca.app
codesign --verify --deep --strict -R="$FORK_REQ" "$new" 2>/dev/null ||
  fail "The download is not signed by the Orca fork certificate. Nothing was installed."
new_version=$(app_version "$new")

first_install=0
if [[ -d $APP ]]; then
  current=$(app_version "$APP")
  if [[ $(app_team "$APP") == $OFFICIAL_TEAM ]]; then
    newer_than "$current" "$new_version" &&
      fail "Your Orca ($current) is newer than the fork ($new_version). Orca cannot open a profile from a newer version, so wait for the next fork release."
    first_install=1
  elif ! is_fork "$APP"; then
    fail "$APP is neither the official Orca nor the fork. Move it away, then rerun."
  fi
fi

quit_orca
if (( first_install )); then
  rm -rf "$BACKUP"
  mv "$APP" "$BACKUP"
  print "Kept the official Orca at $BACKUP. Undo everything with --restore."
else
  rm -rf "$APP"
fi
ditto "$new" "$APP"
(( first_install )) && reset_permissions
print "Installed Orca fork $new_version."
open "$APP"
