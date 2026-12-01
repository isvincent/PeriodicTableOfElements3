// 3D 化學週期表互動實驗教室主程式
// 整合 Three.js 場景、RWD 自適應視野、OrbitControls（桌面滑鼠拖曳滾輪 + 手機單指旋轉雙指縮放 + 回到全景）、PWA 離線快取與安裝支援

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ELEMENTS, CATEGORY_INFO, getElementStateAtTemp, getStateLabelZh } from './elementsData.js';
import { ClassroomAudioEngine } from './audioEngine.js';
import { ClassroomEnvironment } from './classroomBuilder.js';
import { PeriodicTableWall3D } from './periodicWall.js';
import { LabEquipmentManager } from './labEquipment.js';
import { SceneDashboards3D } from './dashboards3D.js';
import { ClassroomCharacters } from './characters.js';

// 預設全景與各區域快速導覽視角座標
const CAMERA_PRESETS = {
  panorama: {
    pos: new THREE.Vector3(0.8, 4.25, 7.35),
    target: new THREE.Vector3(-0.8, 2.25, -3.2),
    label: '教室全景視角'
  },
  periodicWall: {
    pos: new THREE.Vector3(-3.2, 3.25, -0.9),
    target: new THREE.Vector3(-3.0, 3.25, -7.75),
    label: '立體化學週期表主牆'
  },
  atomHolo: {
    pos: new THREE.Vector3(-0.35, 2.55, -2.15),
    target: new THREE.Vector3(-1.5, 2.05, -4.3),
    label: '講台 3D 全息波耳原子投影儀'
  },
  labBench: {
    pos: new THREE.Vector3(-2.3, 2.25, 2.35),
    target: new THREE.Vector3(-4.4, 1.15, 0.2),
    label: '本生燈焰色反應實驗桌'
  },
  dashboards: {
    pos: new THREE.Vector3(6.2, 2.55, 2.6),
    target: new THREE.Vector3(9.7, 2.45, 3.35),
    label: '環境指針與蓋革輻射儀表板'
  },
  smartBoard: {
    pos: new THREE.Vector3(4.65, 3.25, -2.9),
    target: new THREE.Vector3(4.75, 3.25, -7.8),
    label: '智慧教學黑板顯示器'
  }
};

class PeriodicClassroomApp {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.tooltipEl = document.getElementById('hover-tooltip');
    this.toastEl = document.getElementById('dialogue-toast');
    this.toastSpeakerEl = document.getElementById('toast-speaker');
    this.toastTextEl = document.getElementById('toast-text');

    this.audio = new ClassroomAudioEngine();
    this.currentTempK = 298;
    this.selectedElement = ELEMENTS.find((e) => e.z === 11) || ELEMENTS[0]; // 預設展示第 11 號【鈉 Na】
    this.deferredInstallPrompt = null;
    this.userToggledPanel = false;

    // 平滑鏡頭過渡動畫狀態
    this.camTween = null;

    // 防拖曳誤觸紀錄
    this.pointerDownPos = { x: 0, y: 0, time: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    this.initThree();
    this.initLights();
    this.initSubsystems();
    this.initUI();
    this.initPWA();
    this.initPointerInteraction();

    // 套用初始元素至全場景
    this.selectElementByZ(this.selectedElement.z, { playSound: false, focusCamera: false });

    // 支援 PWA 捷徑網址參數（如 ?view=periodicWall）
    this.applyInitialUrlParams();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);
    this.scene.fog = new THREE.FogExp2(0x0b1220, 0.014);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.15,
      65
    );
    this.camera.position.copy(CAMERA_PRESETS.panorama.pos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    // OrbitControls 支援桌面滑鼠拖曳旋轉／滾輪縮放，以及手機單指旋轉／雙指縮放平移
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.panorama.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 1.35;
    this.controls.maxDistance = 17.5;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.12;

    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    // 使用者主動操作控制器時，立即中斷自動飛移，確保操控手感零阻礙
    this.controls.addEventListener('start', () => {
      this.camTween = null;
    });

    this.updateResponsiveViewport();
    window.addEventListener('resize', () => this.updateResponsiveViewport());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.updateResponsiveViewport(), 120);
    });
  }

  // RWD 3D 視野角自適應：針對手機直向窄螢幕自動補償垂直 FOV，確保 118 元素週期表與教室不裁切
  updateResponsiveViewport() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;

    // 基準橫向 FOV 為 52 度；當螢幕轉為直向 (aspect < 1) 時平滑擴大垂直 FOV 至最高 72 度
    if (aspect < 1.0) {
      this.camera.fov = THREE.MathUtils.clamp(52 + (1.0 - aspect) * 34, 52, 72);
    } else if (aspect < 1.35) {
      this.camera.fov = 55;
    } else {
      this.camera.fov = 52;
    }

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);

    // 若使用者未手動切換過面板，隨 RWD 斷點智慧展開（桌面）或收合（手機）
    if (!this.userToggledPanel) {
      const cardEl = document.getElementById('element-info-panel');
      const collapseBtn = document.getElementById('btn-toggle-panel');
      if (cardEl && collapseBtn) {
        const shouldCollapse = w <= 768;
        cardEl.classList.toggle('collapsed', shouldCollapse);
        collapseBtn.textContent = shouldCollapse ? '展開元素面板 ▲' : '收合面板 ▼';
      }
    }
  }

  initLights() {
    // 環境半球光（提升室內家具與牆面立體明亮度）
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.25);
    hemi.position.set(0, 6, 0);
    this.scene.add(hemi);

    // 左側採光大窗斜射陽光（產生立體桌面與人物陰影）
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    sunLight.position.set(-12, 7.5, 2.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 28;
    sunLight.shadow.camera.left = -11;
    sunLight.shadow.camera.right = 11;
    sunLight.shadow.camera.top = 10;
    sunLight.shadow.camera.bottom = -10;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);

    // 教室天花板均勻室內照明
    const ceilingLight1 = new THREE.PointLight(0xe0f2fe, 1.15, 18, 1.2);
    ceilingLight1.position.set(-2.5, 5.4, -2.5);
    this.scene.add(ceilingLight1);

    const ceilingLight2 = new THREE.PointLight(0xfef3c7, 0.95, 18, 1.2);
    ceilingLight2.position.set(3.0, 5.4, 3.0);
    this.scene.add(ceilingLight2);

    // 週期表主牆重點洗牆聚光燈
    const wallSpot = new THREE.SpotLight(0xbae6fd, 1.6, 16, Math.PI / 3, 0.45, 1);
    wallSpot.position.set(-2.4, 5.7, -2.2);
    wallSpot.target.position.set(-2.4, 3.3, -7.8);
    this.scene.add(wallSpot);
    this.scene.add(wallSpot.target);
  }

  initSubsystems() {
    this.classroom = new ClassroomEnvironment(this.scene);
    this.periodicWall = new PeriodicTableWall3D(this.scene);
    this.equipment = new LabEquipmentManager(this.scene, this.audio);
    this.dashboards = new SceneDashboards3D(this.scene);
    this.characters = new ClassroomCharacters(this.scene, this.audio);

    this.allInteractables = [
      ...this.periodicWall.interactables,
      ...this.equipment.interactables,
      ...this.dashboards.interactables,
      ...this.characters.interactables,
      ...this.classroom.interactables
    ];
  }

  // 針對手機直向模式微調全景與週期表退後距離
  getResponsivePreset(key) {
    const base = CAMERA_PRESETS[key] || CAMERA_PRESETS.panorama;
    const isPortrait = window.innerWidth < window.innerHeight;
    const pos = base.pos.clone();
    const target = base.target.clone();

    if (isPortrait && key === 'panorama') {
      pos.set(0.4, 4.45, 7.6);
      target.set(-1.1, 2.35, -3.6);
    } else if (isPortrait && key === 'periodicWall') {
      pos.set(-2.4, 3.25, 1.25);
      target.set(-2.4, 3.3, -7.75);
    } else if (isPortrait && key === 'smartBoard') {
      pos.set(5.35, 3.25, -1.2);
      target.set(5.35, 3.3, -7.8);
    }
    return { pos, target };
  }

  flyTo(pos, target, duration = 0.95) {
    this.camTween = {
      startPos: this.camera.position.clone(),
      endPos: pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: target.clone(),
      elapsed: 0,
      duration
    };
  }

  selectElementByZ(z, { playSound = true, focusCamera = false } = {}) {
    const el = ELEMENTS.find((item) => item.z === z);
    if (!el) return;
    this.selectedElement = el;

    this.periodicWall.setSelectedElement(z);
    this.equipment.applyElement(el);
    this.dashboards.setState({
      element: el,
      tempK: this.currentTempK,
      fumeHoodOpen: this.equipment.fumeHoodOpen
    });

    this.updateElementHUDCard(el);

    if (playSound) {
      this.audio.playElementChord(el);
    }

    if (focusCamera) {
      const tileWorld = this.periodicWall.getTileWorldPosition(z);
      const viewPos = tileWorld.clone().add(new THREE.Vector3(0, 0.05, 3.4));
      this.flyTo(viewPos, tileWorld, 0.85);
    }
  }

  updateElementHUDCard(el) {
    const badge = document.getElementById('el-badge');
    badge.style.borderColor = el.color;
    badge.style.boxShadow = `0 0 18px ${el.color}44`;
    document.getElementById('el-z').textContent = `#${el.z}`;
    const symEl = document.getElementById('el-symbol');
    symEl.textContent = el.symbol;
    symEl.style.color = el.color;
    document.getElementById('el-name-zh').textContent = el.nameZh;
    document.getElementById('el-name-en').textContent = el.nameEn;
    document.getElementById('el-category').textContent = el.categoryName;
    document.getElementById('el-category').style.background = `${el.color}28`;
    document.getElementById('el-category').style.color = el.color;

    const state = getElementStateAtTemp(el, this.currentTempK);
    document.getElementById('el-state').textContent = getStateLabelZh(state);
    document.getElementById('el-mass').textContent = `${el.mass} u`;
    document.getElementById('el-shells').textContent = el.shells.join(' - ');
    document.getElementById('el-melt-boil').textContent =
      `${el.meltK ? `${el.meltK} K` : '未知'} ／ ${el.boilK ? `${el.boilK} K` : '未知'}`;
    document.getElementById('el-flame').textContent =
      el.flame ? el.flame.label : (el.radioactive ? '☢ 放射性同位素（蓋革監測中）' : '標準氧化藍焰');
    document.getElementById('el-desc').textContent = el.desc;

    const selectEl = document.getElementById('element-quick-select');
    if (selectEl && Number(selectEl.value) !== el.z) {
      selectEl.value = String(el.z);
    }
  }

  showDialogueToast(speaker, text, accentColor = '#38bdf8') {
    this.toastSpeakerEl.textContent = speaker;
    this.toastSpeakerEl.style.color = accentColor;
    this.toastTextEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    this.toastEl.style.borderColor = accentColor;

    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 8500);
  }

  initUI() {
    // 1. 回到全景按鈕與快速視角導覽列
    document.getElementById('btn-panorama').addEventListener('click', () => {
      this.audio.playCameraWhoosh();
      const p = this.getResponsivePreset('panorama');
      this.flyTo(p.pos, p.target, 1.0);
      this.showDialogueToast('鏡頭導覽系統', '已回到教室全景視角！您可拖曳旋轉、滾輪／雙指縮放，或點擊任意物件互動。', '#38bdf8');
    });

    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-cam');
        if (!CAMERA_PRESETS[key]) return;
        this.audio.playCameraWhoosh();
        const p = this.getResponsivePreset(key);
        this.flyTo(p.pos, p.target, 0.9);
      });
    });

    // 2. 118 元素下拉選單與熱門元素快捷鍵
    const selectEl = document.getElementById('element-quick-select');
    ELEMENTS.forEach((el) => {
      const opt = document.createElement('option');
      opt.value = String(el.z);
      opt.textContent = `${el.z}. ${el.nameZh} (${el.symbol}) - ${el.categoryName}`;
      selectEl.appendChild(opt);
    });
    selectEl.addEventListener('change', (e) => {
      this.selectElementByZ(Number(e.target.value), { playSound: true, focusCamera: false });
    });

    document.querySelectorAll('[data-pick-z]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const z = Number(btn.getAttribute('data-pick-z'));
        this.selectElementByZ(z, { playSound: true, focusCamera: false });
      });
    });

    document.getElementById('btn-random-el').addEventListener('click', () => {
      const randZ = 1 + Math.floor(Math.random() * 118);
      this.selectElementByZ(randZ, { playSound: true, focusCamera: false });
    });

    // 3. 元素族系分類篩選器
    const catSelect = document.getElementById('category-filter');
    Object.entries(CATEGORY_INFO).forEach(([key, info]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = info.name;
      catSelect.appendChild(opt);
    });
    catSelect.addEventListener('change', (e) => {
      this.periodicWall.setCategoryFilter(e.target.value);
      this.audio.playCameraWhoosh();
    });

    // 4. 溫度物態模擬滑桿（1 K ~ 4500 K）
    const tempSlider = document.getElementById('temp-slider');
    const tempLabel = document.getElementById('temp-label');
    tempSlider.addEventListener('input', (e) => {
      this.currentTempK = Number(e.target.value);
      const celsius = Math.round(this.currentTempK - 273.15);
      tempLabel.textContent = `${this.currentTempK} K (${celsius >= 0 ? '+' : ''}${celsius}°C)`;
      this.periodicWall.setTemperature(this.currentTempK);
      this.dashboards.setState({ tempK: this.currentTempK });
      this.updateElementHUDCard(this.selectedElement);
    });

    // 5. 音效開關按鈕
    const muteBtn = document.getElementById('btn-audio-toggle');
    muteBtn.addEventListener('click', async () => {
      if (!this.audio.initialized) {
        await this.audio.ensureStarted();
        muteBtn.textContent = '🔊 音效：開啟';
        this.audio.playElementChord(this.selectedElement);
        return;
      }
      const isMuted = this.audio.toggleMute();
      muteBtn.textContent = isMuted ? '🔇 音效：靜音' : '🔊 音效：開啟';
    });

    // 6. RWD 資訊卡收合切換（手機窄螢幕預設收合，釋放最大 3D 操作視野）
    const cardEl = document.getElementById('element-info-panel');
    const collapseBtn = document.getElementById('btn-toggle-panel');
    const initCollapsed = window.innerWidth <= 768;
    cardEl.classList.toggle('collapsed', initCollapsed);
    collapseBtn.textContent = initCollapsed ? '展開元素面板 ▲' : '收合面板 ▼';

    collapseBtn.addEventListener('click', () => {
      this.userToggledPanel = true;
      const collapsed = cardEl.classList.toggle('collapsed');
      collapseBtn.textContent = collapsed ? '展開元素面板 ▲' : '收合面板 ▼';
    });

    document.getElementById('btn-close-toast').addEventListener('click', () => {
      this.toastEl.classList.add('hidden');
    });
  }

  // PWA Service Worker 註冊、安裝提示與離線狀態偵測
  initPWA() {
    if ('serviceWorker' in navigator) {
      const registerSW = () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
          console.warn('Service Worker 註冊略過或失敗：', err);
        });
      };
      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW);
      }
    }

    const installBtn = document.getElementById('btn-pwa-install');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      const { outcome } = await this.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        installBtn.classList.add('hidden');
      }
      this.deferredInstallPrompt = null;
    });

    window.addEventListener('appinstalled', () => {
      installBtn.classList.add('hidden');
      this.deferredInstallPrompt = null;
      this.showDialogueToast('PWA 應用程式安裝成功', '已將「3D 化學週期表互動教室」安裝至您的裝置，支援獨立視窗與離線啟動！', '#c084fc');
    });

    // 連線／離線即時狀態徽章
    const offlineBadge = document.getElementById('offline-badge');
    const syncNetworkBadge = () => {
      if (navigator.onLine) {
        offlineBadge.classList.add('hidden');
      } else {
        offlineBadge.classList.remove('hidden');
      }
    };
    window.addEventListener('online', syncNetworkBadge);
    window.addEventListener('offline', syncNetworkBadge);
    syncNetworkBadge();
  }

  applyInitialUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const zParam = Number(params.get('z'));

    if (zParam >= 1 && zParam <= 118) {
      this.selectElementByZ(zParam, { playSound: false, focusCamera: false });
    }
    if (view && CAMERA_PRESETS[view]) {
      const p = this.getResponsivePreset(view);
      this.camera.position.copy(p.pos);
      this.controls.target.copy(p.target);
    } else {
      const p = this.getResponsivePreset('panorama');
      this.camera.position.copy(p.pos);
      this.controls.target.copy(p.target);
    }
  }

  initPointerInteraction() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
      this.pointerDownPos.time = performance.now();
    });

    dom.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.updateNDC(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.allInteractables, false);

      if (hits.length > 0) {
        const data = hits[0].object.userData;
        dom.style.cursor = 'pointer';
        this.tooltipEl.classList.remove('hidden');
        this.tooltipEl.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 14)}px`;
        this.tooltipEl.style.top = `${Math.max(12, e.clientY - 18)}px`;
        this.tooltipEl.innerHTML = `<strong>${data.label}</strong><span>${data.hint || ''}</span>`;

        if (data.interactType === 'elementTile') {
          if (this.periodicWall.hoveredZ !== data.z) {
            this.periodicWall.setHoveredElement(data.z);
            this.audio.playHoverTick(data.z);
          }
        } else {
          this.periodicWall.setHoveredElement(null);
        }
      } else {
        dom.style.cursor = 'grab';
        this.tooltipEl.classList.add('hidden');
        this.periodicWall.setHoveredElement(null);
      }
    });

    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const dist = Math.hypot(dx, dy);
      const dt = performance.now() - this.pointerDownPos.time;

      // 僅在未拖曳旋轉畫面（移動小於 9px 且時間短於 550ms）時判定為精準點擊互動
      if (dist > 9 || dt > 550) return;

      this.updateNDC(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.allInteractables, false);
      if (hits.length === 0) return;

      this.handleObjectClick(hits[0].object);
    });
  }

  updateNDC(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  handleObjectClick(mesh) {
    const data = mesh.userData;
    if (!data) return;

    switch (data.interactType) {
      case 'elementTile': {
        this.selectElementByZ(data.z, { playSound: true, focusCamera: false });
        this.showDialogueToast(
          `週期表元素選取：#${data.element.z} ${data.element.nameZh} (${data.element.symbol})`,
          `已同步更新講台 3D 全息波耳原子軌道、原子發射光譜儀、本生燈焰色與智慧黑板！點擊上方視角按鈕可拉近細看。`,
          data.element.color
        );
        break;
      }
      case 'atomProjector': {
        this.audio.playCameraWhoosh();
        const msg = this.equipment.cycleAtomSpeed();
        this.showDialogueToast('3D 全息波耳原子投影儀', msg, '#38bdf8');
        break;
      }
      case 'bunsenBurner': {
        const msg = this.equipment.toggleBurner();
        this.showDialogueToast('本生燈焰色反應實驗台', msg, '#fb923c');
        break;
      }
      case 'magneticStirrer': {
        this.audio.playCameraWhoosh();
        const msg = this.equipment.toggleStirrer();
        this.showDialogueToast('磁力加熱攪拌器', msg, '#38bdf8');
        break;
      }
      case 'centrifuge': {
        const msg = this.equipment.toggleCentrifuge();
        this.showDialogueToast('桌上型高速離心機', msg, '#a855f7');
        break;
      }
      case 'fumeHood': {
        this.audio.playCameraWhoosh();
        const msg = this.equipment.toggleFumeHood();
        this.dashboards.setState({ fumeHoodOpen: this.equipment.fumeHoodOpen });
        this.showDialogueToast('排氣式化學安全通風櫥', msg, '#2dd4bf');
        break;
      }
      case 'labCart': {
        this.audio.playCameraWhoosh();
        const msg = this.classroom.toggleLabCartMove();
        this.showDialogueToast('可移動化學試劑推車', msg, '#94a3b8');
        break;
      }
      case 'ceilingFan': {
        this.audio.playCameraWhoosh();
        const msg = this.classroom.toggleCeilingFans();
        this.showDialogueToast('教室空調循環吊扇', msg, '#7dd3fc');
        break;
      }
      case 'smartBoard': {
        this.audio.playCameraWhoosh();
        const p = this.getResponsivePreset('smartBoard');
        this.flyTo(p.pos, p.target, 0.85);
        this.showDialogueToast('智慧教學黑板顯示器', '已將鏡頭聚焦至智慧黑板，可清楚檢視電子殼層長條圖與物化性質。', '#38bdf8');
        break;
      }
      case 'spectrometer': {
        this.audio.playCameraWhoosh();
        this.flyTo(new THREE.Vector3(2.65, 1.48, 1.05), new THREE.Vector3(3.15, 1.22, 0.05), 0.85);
        this.showDialogueToast('原子發射光譜儀與示波器', `正在顯示【${this.selectedElement.nameZh}】的特徵發射光譜波長與即時電磁干涉波！`, '#38bdf8');
        break;
      }
      case 'gaugePanel': {
        this.audio.playCameraWhoosh();
        const p = this.getResponsivePreset('dashboards');
        this.flyTo(p.pos, p.target, 0.85);
        this.showDialogueToast('環境與蓋革輻射監控儀表板', '可觀察環境溫度錶、通風櫥排氣速率錶與蓋革放射性計數指針（試著選取 92 號鈾 U 測試警報！）。', '#facc15');
        break;
      }
      case 'deskTablet': {
        this.audio.playCameraWhoosh();
        const worldPos = new THREE.Vector3();
        mesh.getWorldPosition(worldPos);
        this.flyTo(worldPos.clone().add(new THREE.Vector3(0, 0.38, 0.65)), worldPos, 0.85);
        this.showDialogueToast(data.label, `顯示【${this.selectedElement.nameZh}】的原子質量、鮑林電負度與耐熱指標分析。`, '#f472b6');
        break;
      }
      case 'character': {
        const res = this.characters.interactWithCharacter(
          data.charId,
          this.selectedElement,
          this.currentTempK,
          this.camera.position
        );
        if (res) {
          this.showDialogueToast(res.speaker, res.text, res.color);
        }
        break;
      }
    }
  }

  animate() {
    requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // 處理平滑鏡頭飛移動畫
    if (this.camTween) {
      this.camTween.elapsed += dt;
      const t = Math.min(1, this.camTween.elapsed / this.camTween.duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.camTween.startPos, this.camTween.endPos, ease);
      this.controls.target.lerpVectors(this.camTween.startTarget, this.camTween.endTarget, ease);

      if (t >= 1) {
        this.camTween = null;
      }
    }

    this.controls.update();

    // 限制鏡頭保持在教室空間內部，避免穿牆看不到內容
    this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -9.4, 9.4);
    this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.65, 5.85);
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -7.2, 7.8);

    // 更新所有動態子系統
    this.classroom.update(dt, elapsed);
    this.periodicWall.update(dt, elapsed);
    this.equipment.update(dt, elapsed);
    this.dashboards.update(dt, elapsed);
    this.characters.update(dt, elapsed);

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.classroomApp = new PeriodicClassroomApp();
});
