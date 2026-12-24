#!/usr/bin/env bash
# Run from the repository root in a personal Linux Codespace.
set -eo pipefail
cd "$(dirname "$0")/.."
root="$(pwd -P)"

if ! command -v flock >/dev/null; then
  echo "Abra a KYNEX em um Codespace Linux com flock disponível." >&2
  exit 1
fi
# Keep the lock for installation, login and Metro. Never remove the lock file:
# another process could otherwise lock a different inode.
git_dir="$(git rev-parse --absolute-git-dir)"
exec 9>"$git_dir/kynex-celular.lock"
if ! flock -n 9; then
  echo "A KYNEX já está iniciando ou rodando neste Codespace. Volte ao terminal anterior." >&2
  exit 1
fi

if ! node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major===24 && minor>=3 ? 0 : 1)' ; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ ! -s "$NVM_DIR/nvm.sh" ]; then
    echo "Use o Node 24 no Codespace e execute npm run celular novamente." >&2
    exit 1
  fi
  source "$NVM_DIR/nvm.sh"
  nvm install 24
  nvm use 24
fi

# Best-effort check for manual npm commands that do not use the launcher lock.
# Never stop another process or clean dependencies while it is known to run.
ensure_no_manual_install() {
  local proc title dir
  for proc in /proc/[0-9]*; do
    if ! { IFS= read -r -d '' title < "$proc/cmdline"; } 2>/dev/null; then
      continue
    fi
    case "$title" in
      "npm ci"|"npm ci "*|"npm install"|"npm install "*|"npm i"|"npm i "*|"npm update"|"npm update "*|"npm uninstall"|"npm uninstall "*|"npm dedupe"|"npm dedupe "*)
        dir="$(readlink "$proc/cwd" 2>/dev/null)" || continue
        case "$dir" in
          "$root"|"$root/"*)
            echo "Já existe uma instalação npm neste projeto. Aguarde terminar e execute npm run celular novamente." >&2
            return 1 ;;
        esac ;;
    esac
  done
}

stamp="$git_dir/kynex-celular-dependencies"
fingerprint="$(sha256sum package-lock.json package.json apps/mobile/package.json; node --version)"
expo_cli="$root/node_modules/.bin/expo"

dependencies_ready() {
  [ -x "$expo_cli" ] &&
    npm ls --depth=0 --workspaces --include-workspace-root >/dev/null 2>&1 &&
    "$expo_cli" --version >/dev/null 2>&1
}

ensure_no_manual_install
if [ ! -f "$stamp" ] || [ "$(cat "$stamp")" != "$fingerprint" ] || ! dependencies_ready; then
  echo "Preparando as dependências da KYNEX…"
  rm -f -- "$stamp"
  log="$(mktemp "$git_dir/kynex-celular-install.XXXXXX")"
  trap 'rm -f -- "$log"' EXIT
  if npm ci --no-audit --no-fund 2>&1 | tee "$log"; then
    :
  elif grep -Eq '(^|[[:space:]])ENOTEMPTY([[:space:]:]|$)' "$log"; then
    echo "A instalação encontrou uma pasta ocupada (ENOTEMPTY). Tentando novamente uma vez…"
    sleep 2
    ensure_no_manual_install
    if ! npm ci --no-audit --no-fund; then
      echo "Não foi possível concluir a instalação. Encerre outras instalações npm, confira o espaço disponível e tente novamente." >&2
      exit 1
    fi
  else
    echo "Não foi possível instalar as dependências. Confira o erro npm acima e tente novamente." >&2
    exit 1
  fi
  if ! dependencies_ready; then
    echo "A instalação terminou, mas as dependências ainda estão incompletas. Execute npm run celular novamente." >&2
    exit 1
  fi
  printf '%s\n' "$fingerprint" > "$stamp"
  rm -f -- "$log"
  trap - EXIT
fi

ensure_no_manual_install
cd apps/mobile
export EXPO_NO_DOTENV=1
if ! "$expo_cli" whoami; then
  echo "Entre no Expo com a mesma conta usada no Expo Go do iPhone."
  "$expo_cli" login --no-browser
  "$expo_cli" whoami
fi
echo "Confira a conta acima no Expo Go. Aguarde os links da KYNEX."
exec node ../../scripts/phone.mjs
