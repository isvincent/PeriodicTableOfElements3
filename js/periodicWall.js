// 118 個化學元素 3D 立體互動週期表主牆
// 位於教室前方主牆，每個元素為獨立 3D 發光方塊，支援點擊、懸停浮出、分類篩選與溫度物態動態顯示
import * as THREE from 'three';
import { ELEMENTS, getElementStateAtTemp } from './elementsData.js';

function createElementTileTexture(el, state = 'solid') {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  // 深色科技底板 + 分類色邊框與漸層
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#131c2e');
  grad.addColorStop(1, '#0b1120');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 192, 192);

  // 頂部族系色帶
  ctx.fillStyle = el.color;
  ctx.fillRect(0, 0, 192, 14);

  // 外框（根據物態呈現不同視覺角標）
  ctx.strokeStyle = el.color;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 184, 184);

  // 原子序（左上）
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Segoe UI", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(el.z), 14, 42);

  // 物態小標章（右上：固/液/氣/放）
  const stateMap = {
    solid: { txt: '固', bg: '#334155', fg: '#f8fafc' },
    liquid: { txt: '液', bg: '#0284c7', fg: '#e0f2fe' },
    gas: { txt: '氣', bg: '#ca8a04', fg: '#fef9c3' },
    unknown: { txt: '預', bg: '#475569', fg: '#cbd5e1' }
  };
  const st = stateMap[state] || stateMap.solid;
  ctx.fillStyle = st.bg;
  ctx.beginPath();
  ctx.roundRect(142, 18, 36, 30, 6);
  ctx.fill();
  ctx.fillStyle = st.fg;
  ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.txt, 160, 40);

  // 放射性小標記
  if (el.radioactive) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('☢', 122, 40);
  }

  // 元素化學符號（正中央大字）
  ctx.fillStyle = el.color;
  ctx.font = 'bold 58px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(el.symbol, 96, 102);

  // 繁體中文元素名稱
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
  ctx.fillText(el.nameZh, 96, 146);

  // 原子量
  ctx.fillStyle = '#94a3b8';
  ctx.font = '19px "Segoe UI", sans-serif';
  ctx.fillText(String(el.mass), 96, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWallHeaderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090f1c';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 1012, 116);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 44px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('互動立體化學元素週期表（1–118 號元素全圖鑑）', 512, 62);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px "Microsoft JhengHei", sans-serif';
  ctx.fillText('點擊任一 3D 元素方塊：即時連動全息原子軌道、發射光譜儀、焰色反應與林老師講解', 512, 104);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PeriodicTableWall3D {
  constructor(scene) {
    this.scene = scene;
    // 掛載於前方北牆左側至中央區域（X 中心約 -2.4, Y 中心約 3.45, Z = -7.78）
    this.group = new THREE.Group();
    this.group.position.set(-2.4, 3.45, -7.78);
    this.scene.add(this.group);

    this.tiles = []; // { element, mesh, baseZ, targetZ, currentState, frontMat }
    this.tileByZ = new Map();
    this.interactables = [];

    this.selectedZ = 6; // 預設選中第 6 號「碳 C」或可由主程式切換
    this.hoveredZ = null;
    this.activeCategory = 'all';
    this.currentTempK = 298;

    this.buildBackingBoard();
    this.buildElementTiles();
  }

  buildBackingBoard() {
    // 立體背板外框：寬 9.8m, 高 4.45m
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(9.9, 4.55, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0b1324, roughness: 0.4, metalness: 0.5 })
    );
    frame.position.set(0, -0.05, -0.06);
    frame.castShadow = true;
    this.group.add(frame);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(9.98, 4.62, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.25 })
    );
    trim.position.set(0, -0.05, -0.09);
    this.group.add(trim);

    // 頂部標題燈箱
    const header = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 0.56),
      new THREE.MeshBasicMaterial({ map: createWallHeaderTexture() })
    );
    header.position.set(0.2, 1.92, 0.01);
    this.group.add(header);
  }

  buildElementTiles() {
    const tileW = 0.47;
    const tileH = 0.36;
    const tileD = 0.11;
    const spacingX = 0.52;
    const spacingY = 0.40;

    // 18 行中心對齊：col 1..18 -> (col - 9.5) * spacingX
    // 10 列（列 1..7 為第 1~7 週期，列 9..10 為鑭系與錒系，留半格間距）
    const boxGeo = new THREE.BoxGeometry(tileW, tileH, tileD);

    ELEMENTS.forEach((el) => {
      const x = (el.col - 9.5) * spacingX;
      const rowOffset = el.row >= 9 ? el.row - 0.55 : el.row;
      const y = 1.48 - (rowOffset - 1) * spacingY;

      const initState = getElementStateAtTemp(el, this.currentTempK);
      const tex = createElementTileTexture(el, initState);

      const sideMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(el.color),
        emissive: new THREE.Color(el.emissive),
        emissiveIntensity: 0.5,
        roughness: 0.32,
        metalness: 0.35
      });

      const frontMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(el.emissive),
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.12
      });

      // BoxGeometry 6 個面材質：右、左、上、下、前(+Z)、後(-Z)
      const materials = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
      const mesh = new THREE.Mesh(boxGeo, materials);
      mesh.position.set(x, y, 0.04);
      mesh.castShadow = true;

      mesh.userData = {
        interactType: 'elementTile',
        z: el.z,
        element: el,
        label: `${el.z} ${el.nameZh} (${el.symbol})`,
        hint: `點擊檢視【${el.nameZh} ${el.symbol}】3D 原子軌道、光譜與實驗反應`
      };

      this.group.add(mesh);
      this.interactables.push(mesh);

      const tileObj = {
        element: el,
        mesh,
        baseZ: 0.04,
        targetZ: 0.04,
        currentState: initState,
        frontMat,
        sideMat
      };
      this.tiles.push(tileObj);
      this.tileByZ.set(el.z, tileObj);
    });

    this.refreshVisualStates();
  }

  setSelectedElement(z) {
    this.selectedZ = z;
    this.refreshVisualStates();
  }

  setHoveredElement(z) {
    if (this.hoveredZ === z) return;
    this.hoveredZ = z;
    this.refreshVisualStates();
  }

  setCategoryFilter(category) {
    this.activeCategory = category;
    this.refreshVisualStates();
  }

  setTemperature(tempK) {
    this.currentTempK = tempK;
    this.tiles.forEach((t) => {
      const nextState = getElementStateAtTemp(t.element, tempK);
      if (nextState !== t.currentState) {
        t.currentState = nextState;
        const oldMap = t.frontMat.map;
        t.frontMat.map = createElementTileTexture(t.element, nextState);
        t.frontMat.needsUpdate = true;
        if (oldMap) oldMap.dispose();
      }
    });
    this.refreshVisualStates();
  }

  refreshVisualStates() {
    this.tiles.forEach((t) => {
      const z = t.element.z;
      const isSelected = z === this.selectedZ;
      const isHovered = z === this.hoveredZ;
      const matchesFilter = this.activeCategory === 'all' || t.element.category === this.activeCategory;

      if (isSelected) {
        t.targetZ = 0.28;
        t.frontMat.emissiveIntensity = 1.15;
        t.sideMat.emissiveIntensity = 1.4;
        t.mesh.scale.set(1.12, 1.12, 1.15);
      } else if (isHovered) {
        t.targetZ = 0.18;
        t.frontMat.emissiveIntensity = 0.85;
        t.sideMat.emissiveIntensity = 1.0;
        t.mesh.scale.set(1.06, 1.06, 1.08);
      } else if (matchesFilter) {
        t.targetZ = this.activeCategory === 'all' ? 0.04 : 0.12;
        t.frontMat.emissiveIntensity = this.activeCategory === 'all' ? 0.35 : 0.7;
        t.sideMat.emissiveIntensity = this.activeCategory === 'all' ? 0.5 : 0.9;
        t.mesh.scale.set(1, 1, 1);
      } else {
        t.targetZ = 0.0;
        t.frontMat.emissiveIntensity = 0.06;
        t.sideMat.emissiveIntensity = 0.08;
        t.mesh.scale.set(0.95, 0.95, 0.85);
      }
    });
  }

  getTileWorldPosition(z) {
    const t = this.tileByZ.get(z);
    if (!t) return new THREE.Vector3(-2.4, 3.4, -7.5);
    const v = new THREE.Vector3();
    t.mesh.getWorldPosition(v);
    return v;
  }

  update(dt, elapsed) {
    // 平滑插值元素方塊浮出位置與選中元素的呼吸微光
    const lerpFactor = Math.min(1, dt * 10);
    this.tiles.forEach((t) => {
      t.mesh.position.z += (t.targetZ - t.mesh.position.z) * lerpFactor;
      if (t.element.z === this.selectedZ) {
        t.sideMat.emissiveIntensity = 1.3 + Math.sin(elapsed * 4.5) * 0.45;
      }
    });
  }
}
