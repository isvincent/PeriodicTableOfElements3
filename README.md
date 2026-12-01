# 3D 化學週期表互動實驗教室（Periodic Table 3D Classroom）

![Three.js](https://img.shields.io/badge/Three.js-r165-000000?logo=threedotjs&logoColor=white)
![Tone.js](https://img.shields.io/badge/Tone.js-14.9-f43f5e)
![RWD](https://img.shields.io/badge/RWD-跨裝置響應式設計-0ea5e9)
![PWA](https://img.shields.io/badge/PWA-支援離線快取與安裝-8b5cf6)
![Language](https://img.shields.io/badge/語言-繁體中文-10b981)

以 **【1～118 號化學元素週期表】** 為知識核心、**【擬真 3D 科學實驗教室】** 為互動空間的免建置 Web 3D 教學應用程式。結合 **Three.js** 即時立體幾何建模、多層次光影與動態 `CanvasTexture` 儀表板，以及 **Tone.js** 即時合成音訊引擎，並完整支援 **RWD 跨裝置響應式版面** 與 **PWA 漸進式網頁應用程式（離線快取與桌面／行動裝置安裝）**。

---

## ✨ 核心功能亮點

### 1. 完整 118 元素 3D 立體發光週期表主牆
- 獨立建立第 1 號 **氫（H）** 至第 118 號 **氣奧（Og）** 的 3D 立體元素方塊（含鑭系、錒系雙排）。
- 每顆元素方塊動態繪製原子序、化學符號、繁體中文名稱、原子量、族系專屬色帶、放射性標記與物態角標（固／液／氣／預測態）。
- 支援 **10 大元素族系高亮篩選** 與 **1 K ～ 4500 K 環境模擬溫度滑桿**，拖動溫度時 118 個元素的三相物態即時連動更新。

### 2. 可運轉與移動的擬真實驗室設備
- **講台 3D 全息波耳原子投影儀**：依當前選中元素即時重建 **3D 質子／中子原子核叢集** 與 **K～Q 多層公轉電子軌道**，點擊可切換「標準高速／0.25x 慢動作觀察／暫停公轉」。
- **本生燈焰色反應實驗台**：點擊可點火或熄滅；選取鋰（紫紅）、鈉（金黃）、鉀（淺紫）、鈣（磚紅）、鍶（鮮紅）、鋇（黃綠）、銅（藍綠）等元素時，3D 火焰與照明點光源即時呈現真實化學焰色。
- **磁力加熱攪拌器與錐形瓶**：點擊切換運轉，瓶底鐵氟龍磁子高速旋轉、上升氣泡粒子動畫，溶液色澤隨元素代表性離子變化。
- **桌上型高速離心機**：點擊自動閉合透明安全蓋並加速 6 孔試管轉子至高速離心狀態，停機自動掀蓋。
- **電動升降玻璃通風櫥**：點擊升降防爆玻璃拉門（Sash），同步切換後壁負壓排氣扇葉片轉速。
- **可移動不鏽鋼實驗推車**：點擊走道雙層試劑推車，車輪同步滾動並沿教室走道自動往返運送燒杯與試劑。
- **天花板循環吊扇與真實走動 3D 指針掛鐘**：吊扇支援點擊開關；牆面掛鐘時針、分針、秒針與系統本地時間精準同步。

### 3. 場景內 4 大類即時動態 3D 儀表板與顯示器
- **智慧化學教學黑板**：即時渲染選中元素的完整物化數據、生活應用解析、各殼層電子數長條圖與量子脈衝波。
- **高解析原子發射光譜儀與示波器**：繪製 `400nm ～ 700nm` 可見光特徵發射譜線與即時干涉正弦電磁波。
- **東牆工業風多指針環境與蓋革輻射監控儀表板**：含環境溫度錶、通風櫥風速錶、三色立體警示燈與 **蓋革－米勒放射性計數錶（CPM）**；選取鈾（U）、鈽（Pu）、鐳（Ra）等放射性元素時紅燈閃爍且指針劇烈擺動。
- **講台與學生桌面數位平板終端機**：即時分析原子質量、鮑林電負度、電子殼層數與耐熱熔點指標。

### 4. 4 位關節式立體師生角色互動與 Tone.js 合成音訊
- **互動人物**：巡視講解的 **林老師**、觀察焰色的 **小宇**、操作平板分析週期律的 **小晴**、以及觀察單質礦物標本的 **阿哲**；點擊任一角色皆會揮手打招呼並針對當前選中元素提供專屬解說。
- **Tone.js 互動音訊**：依元素原子序與電子殼層合成專屬和弦聲紋，並具火焰燃燒聲、氣泡音、離心機變頻馬達音、放射性蓋革「咔嗒」脈衝聲與人物語音合成回饋（可隨時切換靜音）。

---

## 📱 跨裝置操控、RWD 與 PWA 支援

| 裝置類型 | 鏡頭與互動方式 | RWD 與 PWA 體驗最佳化 |
| :--- | :--- | :--- |
| **桌面電腦（滑鼠）** | 左鍵拖曳旋轉、右鍵拖曳平移、滾輪縮放、懸停預覽提示、左鍵點擊物件互動 | 寬螢幕雙側毛玻璃 HUD 佈局；支援 Chrome / Edge 網址列或頂部按鈕一鍵安裝桌面獨立視窗 APP |
| **手機／平板（直向）** | 單指滑動旋轉、雙指捏合縮放與平移、輕點 3D 物件互動（具防拖曳誤觸機制） | 自動補償擴大 3D 垂直視野角（FOV）防止週期表裁切；底部面板預設收合為抽屜，支援 `100dvh` 與瀏海安全區 `safe-area-inset` |
| **手機／平板（橫向）** | 單指旋轉、雙指縮放平移，點擊頂部「🏠 回到全景」隨時復位 | 自動切換緊湊單列頂欄與側邊捲動面板，最大化全螢幕 3D 實驗室視野 |
| **離線模式（PWA）** | 首次開啟後由 Service Worker 自動快取全站程式碼、圖示與 CDN 模組 | 無網路環境下仍可開啟完整 3D 教室、切換 118 元素與播放合成音效，並顯示「⚡ 離線可用」狀態徽章 |

---

## 📂 上傳 GitHub 完整專案目錄架構

本專案採用標準原生 ES Modules 免打包架構，**根目錄首頁即為 `index.html`**，所有路徑皆使用相對路徑（`./`），可直接上傳至 GitHub 並零設定啟用 **GitHub Pages**：

```text
periodic-table-classroom/          # GitHub 儲存庫根目錄
├── index.html                     # 專案首頁入口（含 HUD 介面、PWA 設定與 Import Map）
├── styles.css                     # 全斷點 RWD 響應式樣式表（支援桌面、平板、手機直橫向與安全區）
├── manifest.webmanifest           # PWA 應用程式清單（名稱、啟動設定、圖示與桌面快速捷徑）
├── sw.js                          # PWA Service Worker（預先快取核心檔案 + CDN 離線快取策略）
├── README.md                      # 專案完整說明文件（本檔案）
├── .nojekyll                      # GitHub Pages 靜態資源直通標記檔
├── .gitignore                     # Git 版本控制忽略清單
├── 啟動3D化學週期表教室.bat        # Windows 本機一鍵啟動預覽批次檔（選用）
├── icons/                         # PWA 與跨平台網頁圖示目錄
│   ├── icon.svg                   # 向量主圖示（波耳原子軌道與週期表徽章）
│   ├── favicon-32.png             # 瀏覽器分頁 32x32 圖示
│   ├── apple-touch-icon.png       # iOS Safari 加入主畫面 180x180 圖示
│   ├── icon-192.png               # Android / Chrome PWA 192x192 圖示
│   ├── icon-512.png               # PWA 高解析啟動畫面 512x512 圖示
│   └── maskable-icon-512.png      # Android 自適應遮罩 512x512 圖示
└── js/                            # 核心 3D 場景、資料庫與音訊模組目錄
    ├── main.js                    # 主程式：Three.js 渲染、RWD 相機、OrbitControls、Raycaster 與 PWA 註冊
    ├── elementsData.js            # 1～118 號化學元素完整繁體中文資料庫与物態計算函式
    ├── periodicWall.js            # 北牆 118 元素 3D 立體互動週期表方塊與溫度／族系視覺更新
    ├── classroomBuilder.js        # 教室建築外殼、落地窗校園景觀、實驗桌椅、藥品櫃、吊扇與可移動推車
    ├── labEquipment.js            # 全息波耳原子儀、本生燈焰色、磁力攪拌器、離心機、通風櫥與真時掛鐘
    ├── dashboards3D.js            # 智慧黑板、原子發射光譜示波器、東牆多指針與蓋革輻射錶、桌面平板終端
    ├── characters.js              # 4 位關節式 3D 師生角色建模、巡視與揮手動畫、元素互動對話系統
    └── audioEngine.js             # Tone.js 合成音訊引擎（元素和弦、火焰、氣泡、離心機、蓋革脈衝、語音）
```

---

## 🚀 本地端執行方式

由於專案使用原生 JavaScript ES Modules（`<script type="module">`）與 PWA Service Worker，請透過任意本地靜態 HTTP 伺服器開啟（請勿直接以 `file://` 協定開啟）：

### 方法一：使用 Python 內建伺服器（推薦）
```bash
cd periodic-table-classroom
python -m http.server 8080 --bind 127.0.0.1
```
接著於瀏覽器開啟：`http://127.0.0.1:8080/`（Windows 使用者亦可直接雙擊 `啟動3D化學週期表教室.bat`）。

### 方法二：使用 Node.js `npx serve` 或 VS Code Live Server
```bash
npx serve . -l 8080
```

---

## 🌐 上傳至 GitHub 與啟用 GitHub Pages 步驟

1. **在 GitHub 建立一個新的公開儲存庫**（例如命名為 `periodic-table-3d-classroom`）。
2. **於專案資料夾初始化 Git 並推送所有檔案**：
   ```bash
   cd periodic-table-classroom
   git init
   git add .
   git commit -m "feat: 建立 3D 化學週期表互動實驗教室（含 RWD 與 PWA 支援）"
   git branch -M main
   git remote add origin https://github.com/<您的GitHub帳號>/periodic-table-3d-classroom.git
   git push -u origin main
   ```
3. **開啟 GitHub Pages 線上展示（自動具備 HTTPS，完整啟用 PWA 安裝功能）**：
   - 進入 GitHub 儲存庫頁面的 **Settings** ➔ 左側選單點擊 **Pages**。
   - 在 **Build and deployment** 下的 **Source** 選擇 `Deploy from a branch`。
   - **Branch** 選擇 `main`、資料夾選擇 `/ (root)`，點擊 **Save**。
   - 等待約 1 分鐘後，即可透過 `https://<您的GitHub帳號>.github.io/periodic-table-3d-classroom/` 在電腦與手機瀏覽器直接體驗並安裝為 PWA 應用程式！

---

## 📜 授權條款

本專案採用 MIT License 開源授權，歡迎自由應用於科學教育、課堂互動展示與延伸開發。
