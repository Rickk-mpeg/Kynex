#!/usr/bin/env bash
# Run from the repository root in a personal Codespace.
set -e
cd "$(dirname "$0")/.."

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

if [ ! -x node_modules/.bin/expo ]; then
  echo "Preparando a primeira abertura da KYNEX…"
  npm ci --no-audit --no-fund
fi

cd apps/mobile
export EXPO_NO_DOTENV=1
expo_cli=../../node_modules/.bin/expo
if ! "$expo_cli" whoami; then
  echo "Entre no Expo com a mesma conta usada no Expo Go do iPhone."
  "$expo_cli" login --no-browser
  "$expo_cli" whoami
fi
echo "Confira a conta acima no Expo Go. Aguarde os links da KYNEX."
exec node ../../scripts/phone.mjs
