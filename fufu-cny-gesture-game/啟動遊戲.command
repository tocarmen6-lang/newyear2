#!/bin/zsh
cd "$(dirname "$0")"
PORT=8000
echo "正在啟動「福福手勢迎新春」本機伺服器..."
echo "請在瀏覽器開啟：http://localhost:$PORT"
echo "（用完後可以直接關閉此視窗）"
(sleep 1 && open "http://localhost:$PORT") &

if command -v python3 >/dev/null 2>&1 && python3 -c "import http.server" >/dev/null 2>&1; then
  python3 -m http.server "$PORT"
elif command -v ruby >/dev/null 2>&1; then
  ruby -run -e httpd . -p "$PORT"
else
  echo "找不到內建伺服器工具，你仍可直接雙擊 index.html 用滑鼠／鍵盤遊玩！"
fi
