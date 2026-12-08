home_dir=$HOME/.agent-browser
profile=$home_dir/profiles/agent-browser
keeper=$home_dir/keeper.html
port=9333
devtools=http://127.0.0.1:$port
state=${XDG_RUNTIME_DIR:+$XDG_RUNTIME_DIR/agent-browser}
state=${state:-$home_dir}

browser_up() {
  curl -sf -o /dev/null "$devtools/json/version"
}
