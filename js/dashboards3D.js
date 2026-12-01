// 教室場景內各式各樣的 3D 立體儀表板與動態顯示器（即時 CanvasTexture 渲染波形與指針）：
// 1. 智慧黑板主顯示器（Smart Chalkboard Monitor）：完整元素數據、電子殼層分布圖與能量波
// 2. 原子發射光譜儀與示波器螢幕（Atomic Emission Spectrometer）：400~700nm 彩色特徵譜線與即時電磁波
// 3. 東牆工業風多指針監控儀表板（Multi-Gauge Panel）：溫度錶、通風櫥負壓錶、蓋革輻射計數指針錶與三色警示燈
// 4. 講台與學生實驗桌數位平板顯示器（Student & Teacher Consoles）：週期律指標與實驗反應狀態卡

import * as THREE from 'three';
import { getElementStateAtTemp, getStateLabelZh } from './elementsData.js';

// 將可見光波長（400~700nm）轉為真實視覺色碼
function wavelengthToCssColor(nm) {
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / (440 - 380);
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    g = (nm - 440) / (490 - 440);
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    g = 1;
    b = -(nm - 510) / (510 - 490);
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / (580 - 510);
    g = 1;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / (645 - 580);
  } else if (nm >= 645 && nm <= 750) {
    r = 1;
  }
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
}

export class SceneDashboards3D {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.interactables = [];
    this.currentElement = null;
    this.currentTempK = 298;
    this.fumeHoodActive = true;
    this.redrawAccum = 0;

    this.buildSmartChalkboard();
    this.buildSpectrometerMonitor();
    this.buildWallGaugeDashboard();
    this.buildDeskConsoles();
  }

  // ==================== 1. 北牆大型智慧黑板主顯示器 ====================
  buildSmartChalkboard() {
    // 位於北牆右側 (5.35, 3.32, -7.82)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(5.35, 3.32, -7.82);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(4.85, 2.75, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
    );
    frame.castShadow = true;
    boardGroup.add(frame);

    // 底部粉筆槽與彩色粉筆、板擦
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(4.85, 0.06, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 })
    );
    tray.position.set(0, -1.36, 0.08);
    boardGroup.add(tray);

    const eraser = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.06, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    eraser.position.set(-1.4, -1.3, 0.1);
    boardGroup.add(eraser);

    this.boardCanvas = document.createElement('canvas');
    this.boardCanvas.width = 1024;
    this.boardCanvas.height = 576;
    this.boardCtx = this.boardCanvas.getContext('2d');
    this.boardTex = new THREE.CanvasTexture(this.boardCanvas);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.65, 2.55),
      new THREE.MeshBasicMaterial({ map: this.boardTex })
    );
    screen.position.z = 0.055;
    screen.userData = {
      interactType: 'smartBoard',
      label: '智慧互動教學黑板顯示器',
      hint: '點擊拉近檢視當前元素的完整物理化學數據與電子殼層圖表'
    };
    boardGroup.add(screen);
    this.interactables.push(screen);

    this.group.add(boardGroup);
  }

  // ==================== 2. 實驗桌原子發射光譜儀與示波器螢幕 ====================
  buildSpectrometerMonitor() {
    // 右前實驗桌 (3.15, 0.915, 0.05)
    const specGroup = new THREE.Group();
    specGroup.position.set(3.15, 0.915, 0.05);
    specGroup.rotation.y = -0.38;

    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.14, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
    );
    baseBox.position.y = 0.07;
    baseBox.castShadow = true;
    specGroup.add(baseBox);

    const monitorHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.44, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.3 })
    );
    monitorHousing.position.set(0, 0.34, -0.05);
    monitorHousing.rotation.x = -0.22;
    specGroup.add(monitorHousing);

    this.specCanvas = document.createElement('canvas');
    this.specCanvas.width = 512;
    this.specCanvas.height = 320;
    this.specCtx = this.specCanvas.getContext('2d');
    this.specTex = new THREE.CanvasTexture(this.specCanvas);
    this.specTex.colorSpace = THREE.SRGBColorSpace;

    const specScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.38),
      new THREE.MeshBasicMaterial({ map: this.specTex })
    );
    specScreen.position.set(0, 0.34, -0.022);
    specScreen.rotation.x = -0.22;
    specScreen.userData = {
      interactType: 'spectrometer',
      label: '高解析原子發射光譜儀與電磁示波器',
      hint: '點擊聚焦檢視該元素在 400–700nm 的特徵發射譜線與動態光波'
    };
    specGroup.add(specScreen);
    this.interactables.push(specScreen);

    this.group.add(specGroup);
  }

  // ==================== 3. 東牆多指針環境與蓋革輻射監控儀表板 ====================
  buildWallGaugeDashboard() {
    // 東牆中後段 (9.82, 2.55, 3.45)，面向教室中央 (-X)
    const panelGroup = new THREE.Group();
    panelGroup.position.set(9.82, 2.55, 3.45);
    panelGroup.rotation.y = -Math.PI / 2;

    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.32, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    cabinet.castShadow = true;
    panelGroup.add(cabinet);

    // 頂部三顆立體警示狀態燈（綠：安全、黃：高溫/加熱、紅：放射性警報）
    this.beaconGreen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.3 })
    );
    this.beaconGreen.position.set(-0.45, 0.7, 0);
    panelGroup.add(this.beaconGreen);

    this.beaconAmber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.3 })
    );
    this.beaconAmber.position.set(0, 0.7, 0);
    panelGroup.add(this.beaconAmber);

    this.beaconRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.15 })
    );
    this.beaconRed.position.set(0.45, 0.7, 0);
    panelGroup.add(this.beaconRed);

    this.gaugeCanvas = document.createElement('canvas');
    this.gaugeCanvas.width = 640;
    this.gaugeCanvas.height = 480;
    this.gaugeCtx = this.gaugeCanvas.getContext('2d');
    this.gaugeTex = new THREE.CanvasTexture(this.gaugeCanvas);
    this.gaugeTex.colorSpace = THREE.SRGBColorSpace;

    const gaugeScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.18),
      new THREE.MeshBasicMaterial({ map: this.gaugeTex })
    );
    gaugeScreen.position.z = 0.075;
    gaugeScreen.userData = {
      interactType: 'gaugePanel',
      label: '實驗室環境與蓋革輻射監控儀表板',
      hint: '點擊近距離查看模擬溫度指針、通風負壓錶與放射性元素蓋革計數錶'
    };
    panelGroup.add(gaugeScreen);
    this.interactables.push(gaugeScreen);

    this.group.add(panelGroup);
  }

  // ==================== 4. 學生與講台數位平板終端機 ====================
  buildDeskConsoles() {
    this.tabletCanvas = document.createElement('canvas');
    this.tabletCanvas.width = 512;
    this.tabletCanvas.height = 340;
    this.tabletCtx = this.tabletCanvas.getContext('2d');
    this.tabletTex = new THREE.CanvasTexture(this.tabletCanvas);
    this.tabletTex.colorSpace = THREE.SRGBColorSpace;

    const placements = [
      { x: -3.75, y: 0.92, z: 3.75, rotY: 0.18, label: '學生週期律分析平板終端機' },
      { x: -0.32, y: 1.14, z: -4.12, rotY: -0.35, label: '講台教師實驗中控顯示器' }
    ];

    placements.forEach((p) => {
      const stand = new THREE.Group();
      stand.position.set(p.x, p.y, p.z);
      stand.rotation.y = p.rotY;

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.02, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      foot.position.y = 0.01;
      stand.add(foot);

      const neck = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.18, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
      );
      neck.position.set(0, 0.1, -0.04);
      neck.rotation.x = 0.25;
      stand.add(neck);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.31, 0.025),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.3 })
      );
      frame.position.set(0, 0.22, 0);
      frame.rotation.x = -0.35;
      stand.add(frame);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.275),
        new THREE.MeshBasicMaterial({ map: this.tabletTex })
      );
      screen.position.set(0, 0.223, 0.014);
      screen.rotation.x = -0.35;
      screen.userData = {
        interactType: 'deskTablet',
        label: p.label,
        hint: '點擊查看元素週期律指標與實驗參數終端畫面'
      };
      stand.add(screen);
      this.interactables.push(screen);

      this.group.add(stand);
    });
  }

  setState({ element, tempK, fumeHoodOpen }) {
    if (element) this.currentElement = element;
    if (typeof tempK === 'number') this.currentTempK = tempK;
    if (typeof fumeHoodOpen === 'boolean') this.fumeHoodActive = fumeHoodOpen;
    this.renderAllScreens(0);
  }

  // ==================== 繪製各立體螢幕動態內容 ====================
  renderAllScreens(elapsed) {
    const el = this.currentElement;
    if (!el) return;

    this.drawSmartChalkboard(el, elapsed);
    this.drawSpectrometer(el, elapsed);
    this.drawWallGauges(el, elapsed);
    this.drawTabletConsole(el, elapsed);
  }

  drawSmartChalkboard(el, elapsed) {
    const ctx = this.boardCtx;
    ctx.fillStyle = '#091526';
    ctx.fillRect(0, 0, 1024, 576);

    // 細緻方格背景線
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 576); ctx.stroke();
    }
    for (let y = 0; y < 576; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }

    // 頂部標題列
    ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
    ctx.fillRect(24, 20, 976, 62);
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 20, 976, 62);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`智慧化學教學看板 ｜ 當前解析元素：第 ${el.z} 號【${el.nameZh} ${el.symbol}】(${el.nameEn})`, 42, 61);

    // 左側大型元素徽章卡
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(32, 104, 240, 265);
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 5;
    ctx.strokeRect(32, 104, 240, 265);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.fillText(`Z = ${el.z}`, 50, 142);

    ctx.fillStyle = el.color;
    ctx.font = 'bold 88px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(el.symbol, 152, 232);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Microsoft JhengHei", sans-serif';
    ctx.fillText(el.nameZh, 152, 290);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '22px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`${el.categoryName} ｜ ${el.mass} u`, 152, 342);

    // 中間關鍵物理化學數據區
    const state = getElementStateAtTemp(el, this.currentTempK);
    const tempC = Math.round(this.currentTempK - 273.15);
    const props = [
      ['週期與族位置', `第 ${el.row <= 7 ? el.row : (el.row === 9 ? '6 (鑭系)' : '7 (錒系)')} 週期 ／ 第 ${el.col} 族`],
      [`目前物態 (${this.currentTempK}K / ${tempC}°C)`, getStateLabelZh(state)],
      ['標準熔點 ／ 沸點', `${el.meltK ? `${el.meltK} K` : '未知'} ／ ${el.boilK ? `${el.boilK} K` : '未知'}`],
      ['鮑林電負度', el.eneg != null ? String(el.eneg) : '無（惰性或超重元素）'],
      ['電子殼層排布 (K→Q)', el.shells.join(' - ')],
      ['特徵焰色 ／ 放射性', `${el.flame ? el.flame.label : '標準高溫焰'} ｜ ${el.radioactive ? '☢ 具放射性' : '穩定核種為主'}`]
    ];

    ctx.textAlign = 'left';
    props.forEach(([k, v], i) => {
      const py = 132 + i * 42;
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 21px "Microsoft JhengHei", sans-serif';
      ctx.fillText(`${k}：`, 300, py);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '21px "Microsoft JhengHei", sans-serif';
      ctx.fillText(v, 545, py);
    });

    // 右下角：各電子殼層容量長條圖 + 即時能量波
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(680, 378, 318, 172);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(680, 378, 318, 172);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 19px "Microsoft JhengHei", sans-serif';
    ctx.fillText('各殼層電子數分布 (K~Q)', 696, 405);

    const shellNames = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];
    el.shells.forEach((cnt, idx) => {
      const bx = 700 + idx * 41;
      const barH = Math.min(100, (cnt / 32) * 100 + 8);
      ctx.fillStyle = el.color;
      ctx.fillRect(bx, 520 - barH, 26, barH);
      ctx.fillStyle = '#ffffff';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(cnt), bx + 13, 514 - barH);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(shellNames[idx], bx + 13, 540);
    });

    // 左下角：科學與生活應用重點說明（自動換行）
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(32, 384, 630, 166);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(32, 384, 630, 166);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px "Microsoft JhengHei", sans-serif';
    ctx.fillText('★ 科學特性與生活應用解析：', 48, 418);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '21px "Microsoft JhengHei", sans-serif';
    const text = el.desc;
    const maxCharsPerLine = 27;
    for (let i = 0; i < Math.ceil(text.length / maxCharsPerLine); i++) {
      ctx.fillText(text.slice(i * maxCharsPerLine, (i + 1) * maxCharsPerLine), 48, 456 + i * 32);
    }

    // 頂部右上角動態量子脈衝裝飾波
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 140; i += 4) {
      const wx = 835 + i;
      const wy = 51 + Math.sin(elapsed * 5 + i * 0.12) * 14 * Math.sin((i / 140) * Math.PI);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    this.boardTex.needsUpdate = true;
  }

  drawSpectrometer(el, elapsed) {
    const ctx = this.specCtx;
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`原子發射光譜儀 ｜ ${el.z} ${el.nameZh} (${el.symbol})`, 18, 30);

    // 上半部：400nm ~ 700nm 特徵發射譜線視窗
    ctx.fillStyle = '#090d16';
    ctx.fillRect(18, 46, 476, 96);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 46, 476, 96);

    el.spectralLines.forEach((wl) => {
      const x = 18 + ((wl - 400) / 300) * 476;
      const col = wavelengthToCssColor(wl);
      ctx.strokeStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x, 48);
      ctx.lineTo(x, 140);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;

    // 波長刻度
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    for (const nm of [400, 450, 500, 550, 600, 650, 700]) {
      const x = 18 + ((nm - 400) / 300) * 476;
      ctx.fillText(`${nm}nm`, x, 160);
    }

    // 下半部：即時示波器光波干涉曲線
    ctx.fillStyle = '#06121c';
    ctx.fillRect(18, 174, 476, 128);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.strokeRect(18, 174, 476, 128);

    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const freqFactor = 0.04 + (el.z % 12) * 0.008;
    for (let x = 0; x <= 472; x += 4) {
      const y = 238
        + Math.sin(x * freqFactor - elapsed * 6.5) * 28
        + Math.cos(x * freqFactor * 1.7 + elapsed * 4.2) * 14;
      if (x === 0) ctx.moveTo(20 + x, y);
      else ctx.lineTo(20 + x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '14px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`特徵譜線：${el.spectralLines.map((n) => n.toFixed(0)).join(' / ')} nm`, 26, 294);

    this.specTex.needsUpdate = true;
  }

  drawAnalogDial(ctx, cx, cy, r, title, unitValue, ratio, accentColor, danger = false) {
    ctx.save();
    ctx.fillStyle = '#0b1324';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = danger ? '#ef4444' : '#475569';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 刻度弧線 (-210° 到 +30°)
    const startAng = (-210 * Math.PI) / 180;
    const endAng = (30 * Math.PI) / 180;
    for (let i = 0; i <= 10; i++) {
      const a = startAng + (i / 10) * (endAng - startAng);
      ctx.strokeStyle = i >= 8 ? '#ef4444' : '#94a3b8';
      ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
      ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
      ctx.stroke();
    }

    // 標題與數值
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, cy - 26);

    ctx.fillStyle = accentColor;
    ctx.font = 'bold 21px "Segoe UI", sans-serif';
    ctx.fillText(unitValue, cx, cy + 48);

    // 動態指針
    const clamped = Math.max(0, Math.min(1, ratio));
    const needleAng = startAng + clamped * (endAng - startAng);
    ctx.strokeStyle = danger ? '#ef4444' : accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * (r - 22), cy + Math.sin(needleAng) * (r - 22));
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWallGauges(el, elapsed) {
    const ctx = this.gaugeCtx;
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 640, 480);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 620, 460);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('實驗室環境與安全輻射監控儀表板', 320, 44);

    // 1. 模擬溫度指針錶
    const tempRatio = Math.min(1, this.currentTempK / 4000);
    this.drawAnalogDial(
      ctx, 165, 165, 96,
      '環境模擬溫度',
      `${this.currentTempK} K`,
      tempRatio,
      '#fb923c',
      this.currentTempK > 1500
    );

    // 2. 通風櫥負壓抽風速率錶
    const hoodFlow = this.fumeHoodActive
      ? 0.72 + Math.sin(elapsed * 4.3) * 0.04
      : 0.22 + Math.sin(elapsed * 2.1) * 0.02;
    this.drawAnalogDial(
      ctx, 475, 165, 96,
      '通風櫥排氣風速',
      `${(hoodFlow * 1.2).toFixed(2)} m/s`,
      hoodFlow,
      '#38bdf8',
      false
    );

    // 3. 蓋革－米勒放射性計數指針錶
    const radRatio = el.radioactive
      ? 0.78 + Math.sin(elapsed * 19) * 0.14 + Math.cos(elapsed * 31) * 0.06
      : 0.05 + Math.sin(elapsed * 5) * 0.015;
    const cpm = el.radioactive ? Math.round(2800 + radRatio * 1800) : Math.round(18 + radRatio * 40);
    this.drawAnalogDial(
      ctx, 165, 365, 92,
      '蓋革輻射計數',
      `${cpm} CPM`,
      radRatio,
      el.radioactive ? '#ef4444' : '#4ade80',
      el.radioactive
    );

    // 4. 右下角系統狀態數位監控面板
    ctx.fillStyle = '#090f1c';
    ctx.fillRect(320, 282, 286, 168);
    ctx.strokeStyle = el.radioactive ? '#ef4444' : '#334155';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(320, 282, 286, 168);

    ctx.textAlign = 'left';
    ctx.fillStyle = el.radioactive ? '#f87171' : '#4ade80';
    ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
    ctx.fillText(el.radioactive ? '⚠ 偵測到放射性同位素！' : '✔ 輻射背景值正常安全', 336, 318);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`監測目標：${el.z} ${el.nameZh} (${el.symbol})`, 336, 354);
    ctx.fillText(`外層價殼層電子：${el.shells[el.shells.length - 1]} e⁻`, 336, 388);
    ctx.fillText(`防護建議：${el.radioactive ? '啟動鉛屏蔽與通風櫥' : '一般護目鏡標準操作'}`, 336, 422);

    // 同步 3D 警示燈發光強度
    this.beaconGreen.material.emissiveIntensity = el.radioactive ? 0.15 : 1.4;
    this.beaconAmber.material.emissiveIntensity = this.currentTempK > 800 ? 1.5 : 0.25;
    this.beaconRed.material.emissiveIntensity = el.radioactive
      ? (Math.sin(elapsed * 10) > 0 ? 2.2 : 0.3)
      : 0.12;

    this.gaugeTex.needsUpdate = true;
  }

  drawTabletConsole(el, elapsed) {
    const ctx = this.tabletCtx;
    ctx.fillStyle = '#0b1324';
    ctx.fillRect(0, 0, 512, 340);

    ctx.fillStyle = el.color;
    ctx.fillRect(0, 0, 512, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`數位實驗終端 ｜ ${el.nameZh} (${el.symbol}) 週期律剖析`, 18, 40);

    const metrics = [
      { label: '原子質量指標', val: Math.min(1, el.mass / 294), txt: `${el.mass} u` },
      { label: '鮑林電負度', val: el.eneg ? el.eneg / 4.0 : 0.05, txt: el.eneg ? String(el.eneg) : 'N/A' },
      { label: '電子殼層數', val: el.shells.length / 7, txt: `${el.shells.length} 層` },
      { label: '耐熱熔點指標', val: el.meltK ? Math.min(1, el.meltK / 3900) : 0.15, txt: el.meltK ? `${el.meltK} K` : '預測中' }
    ];

    metrics.forEach((m, i) => {
      const y = 78 + i * 56;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '18px "Microsoft JhengHei", sans-serif';
      ctx.fillText(m.label, 20, y);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(150, y - 16, 250, 20);

      const pulse = 0.96 + Math.sin(elapsed * 3 + i) * 0.04;
      ctx.fillStyle = el.color;
      ctx.fillRect(150, y - 16, Math.max(8, 250 * m.val * pulse), 20);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px "Segoe UI", sans-serif';
      ctx.fillText(m.txt, 412, y);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.font = '17px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`電子排布：[ ${el.shells.join(', ')} ]`, 20, 314);

    this.tabletTex.needsUpdate = true;
  }

  update(dt, elapsed) {
    // 以約 20 FPS 更新立體螢幕動態波形與指針，兼顧極致流暢度與動態真實感
    this.redrawAccum += dt;
    if (this.redrawAccum >= 0.05) {
      this.redrawAccum = 0;
      this.renderAllScreens(elapsed);
    }
  }
}
