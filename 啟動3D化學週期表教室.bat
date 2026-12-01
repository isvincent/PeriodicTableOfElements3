@echo off
chcp 65001 >nul
echo 正在啟動【3D 化學週期表互動實驗教室】本地伺服器...
start "" "http://127.0.0.1:18765/"
python -u -m http.server 18765 --bind 127.0.0.1 --directory "%~dp0"
