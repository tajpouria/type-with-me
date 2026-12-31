set -e
cd "$(dirname "$0")"
web=$PWD
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
cp package.blood web.blood ../core.blood ../room.blood ../art.blood ../packs.blood ../sound.blood ../os.blood "$t"
[ -f package.lock ] && cp package.lock "$t"
cd "$t"
swap() { grep -qF "$2" "$1" || { echo "missing in $1: $2"; exit 1; }; python -I -c 'import sys;f,a,b=sys.argv[1:];s=open(f,encoding="utf-8").read();open(f,"w",encoding="utf-8",newline="\n").write(s.replace(a,b))' "$1" "$2" "$3"; }
[ -f package.lock ] || blood pkg lock > /dev/null
make() { blood build twm --target wasm32-unknown-unknown --emit cdylib --opt z -o game.wasm; }
if [ "$1" = gifs ]; then
  swap web.blood 'if t == .Keys { return 2 }' ''
  make
  mkdir -p "$web/../../.github/readme"
  node "$web/gifs.mjs" game.wasm "$web/../../.github/readme" $2
  exit
fi
swap core.blood '* 0.018' '* 0.034'
swap core.blood '[50u64, 100, 200, 300, 500]' '[4u64, 10, 20, 30, 50]'
swap core.blood '{ goal(done) / 10 }' '{ if done == 0 { 200 } else { 50 } }'
make
cp package.lock "$web/"
printf 'WASM="%s"\n' "$(base64 -w0 game.wasm)" > "$web/../docs/game.js"
python -I "$web/sounds.py" "$web/.." "$web/../docs/sounds.js"
