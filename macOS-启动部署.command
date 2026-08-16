#!/bin/zsh

cd -- "$(dirname -- "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 Node.js，请先安装 Node.js 20 或更高版本："
  echo "https://nodejs.org/zh-cn/download"
  echo
  read -r "?按回车键关闭窗口……"
  exit 1
fi

node src/launcher.js
exit_code=$?

echo
read -r "?执行结束，按回车键关闭窗口……"
exit "$exit_code"

