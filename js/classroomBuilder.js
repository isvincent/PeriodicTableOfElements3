// 建構擬真 3D 化學實驗教室建築、採光窗景、實驗桌椅、藥品櫃、安全設備與可移動實驗推車
import * as THREE from 'three';

function createFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // 現代實驗室淺暖灰防酸鹼石英磚拼花紋理
  ctx.fillStyle = '#2b3340';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const size = 512 / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const shade = 48 + ((r + c) % 2) * 5 + (Math.random() * 4 - 2);
      ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 16})`;
      ctx.fillRect(c * size + 3, r * size + 3, size - 6, size - 6);

      // 微細石材斑點
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect(c * size + Math.random() * size, r * size + Math.random() * size, 3, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPosterTexture(title, subtitle, accentColor, diagramType) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 680);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 644);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 38px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 86);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '22px "Microsoft JhengHei", sans-serif';
  ctx.fillText(subtitle, 256, 130);

  if (diagramType === 'orbitals') {
    // 繪製 s, p, d 電子雲示意圖
    const colors = ['#38bdf8', '#f472b6', '#facc15'];
    const labels = ['s 軌域（球形對稱）', 'p 軌域（啞鈴雙葉）', 'd 軌域（四葉花瓣）'];
    for (let i = 0; i < 3; i++) {
      const cy = 235 + i * 155;
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(70, cy);
      ctx.lineTo(230, cy);
      ctx.moveTo(150, cy - 55);
      ctx.lineTo(150, cy + 55);
      ctx.stroke();

      ctx.fillStyle = colors[i];
      ctx.globalAlpha = 0.75;
      if (i === 0) {
        ctx.beginPath();
        ctx.arc(150, cy, 42, 0, Math.PI * 2);
        ctx.fill();
      } else if (i === 1) {
        ctx.beginPath();
        ctx.ellipse(115, cy, 34, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(185, cy, 34, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (const ang of [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4]) {
          ctx.save();
          ctx.translate(150, cy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(26, 0, 26, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(labels[i], 255, cy + 8);
    }
  } else {
    // 實驗室安全守則海報
    const rules = [
      '1. 進入實驗區請全程配戴護目鏡與實驗袍',
      '2. 揮發性與刺激性試劑請於通風櫥內操作',
      '3. 觀察焰色反應時請保持安全觀察距離',
      '4. 放射性同位素標本須置於鉛屏蔽容器內',
      '5. 熟悉緊急沖淋洗眼器與滅火器位置'
    ];
    ctx.textAlign = 'left';
    rules.forEach((line, idx) => {
      const y = 215 + idx * 82;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(42, y - 34, 428, 54);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '21px "Microsoft JhengHei", sans-serif';
      ctx.fillText(line, 56, y);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ClassroomEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.interactables = [];
    this.ceilingFans = [];
    this.ceilingFanRunning = true;

    // 實驗推車運動狀態
    this.cart = null;
    this.cartWheels = [];
    this.cartMoving = false;
    this.cartTargetZ = 3.2;
    this.cartDir = 1;

    this.buildRoomShell();
    this.buildWindowsAndExterior();
    this.buildCeilingAndFans();
    this.buildTeacherPodium();
    this.buildStudentLabBenches();
    this.buildSafetyAndCabinets();
    this.buildSpecimenShowcaseAndPosters();
    this.buildMovableLabCart();
    this.buildSunbeamDustParticles();
  }

  buildRoomShell() {
    // 地板 20m x 16m
    const floorMat = new THREE.MeshStandardMaterial({
      map: createFloorTexture(),
      roughness: 0.45,
      metalness: 0.1
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 16), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.82,
      metalness: 0.05
    });
    const wainscotMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.6,
      metalness: 0.15
    });

    // 北牆（前方週期表與黑板主牆 Z = -8）
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(20.2, 6.2, 0.25), wallMat);
    northWall.position.set(0, 3.1, -8);
    northWall.receiveShadow = true;
    this.group.add(northWall);

    const northWainscot = new THREE.Mesh(new THREE.BoxGeometry(20, 1.1, 0.28), wainscotMat);
    northWainscot.position.set(0, 0.55, -7.98);
    this.group.add(northWainscot);

    // 南牆（後方牆 Z = +8）
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(20.2, 6.2, 0.25), wallMat);
    southWall.position.set(0, 3.1, 8);
    southWall.receiveShadow = true;
    this.group.add(southWall);

    // 東牆（右側設備牆 X = +10）
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.2, 16.2), wallMat);
    eastWall.position.set(10, 3.1, 0);
    eastWall.receiveShadow = true;
    this.group.add(eastWall);

    const eastWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.1, 16), wainscotMat);
    eastWainscot.position.set(9.98, 0.55, 0);
    this.group.add(eastWainscot);

    // 東牆教室門（Z = -5.4）
    const doorGroup = new THREE.Group();
    doorGroup.position.set(9.86, 0, -5.4);
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.55, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    doorFrame.position.y = 1.275;
    doorGroup.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 2.4, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.55 })
    );
    doorPanel.position.y = 1.2;
    doorGroup.add(doorPanel);

    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.75, 0.45),
      new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, roughness: 0.1, transmission: 0.5, transparent: true, opacity: 0.7 })
    );
    doorGlass.position.y = 1.72;
    doorGroup.add(doorGlass);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(-0.1, 1.1, 0.4);
    doorGroup.add(handle);
    this.group.add(doorGroup);
  }

  buildWindowsAndExterior() {
    // 西牆（X = -10）留出三扇大型採光窗開口：下牆 + 上樑 + 窗間柱
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 });

    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 16.2), wallMat);
    lowWall.position.set(-10, 0.625, 0);
    this.group.add(lowWall);

    const topWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 16.2), wallMat);
    topWall.position.set(-10, 5.525, 0);
    this.group.add(topWall);

    const pillarZ = [-7.5, -2.5, 2.5, 7.5];
    pillarZ.forEach((pz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 1.0), wallMat);
      pillar.position.set(-10, 3.05, pz);
      pillar.castShadow = true;
      this.group.add(pillar);
    });

    // 三扇大窗框與半透明玻璃
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.1
    });

    [-5.0, 0.0, 5.0].forEach((wz) => {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 3.55), glassMat);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(-9.95, 3.05, wz);
      this.group.add(glass);

      // 橫向與縱向窗櫺
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 4.05), frameMat);
      hBar.position.set(-9.95, 3.05, wz);
      this.group.add(hBar);

      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.55, 0.07), frameMat);
      vBar.position.set(-9.95, 3.05, wz);
      this.group.add(vBar);

      // 窗台木質台面
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.06, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
      );
      sill.position.set(-9.82, 1.26, wz);
      this.group.add(sill);
    });

    // 窗外校園藍天與綠樹景觀（X = -14.5）
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 256;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.65, '#bae6fd');
    grad.addColorStop(0.7, '#86efac');
    grad.addColorStop(1, '#22c55e');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const skyBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 12),
      new THREE.MeshBasicMaterial({ map: skyTex })
    );
    skyBackdrop.rotation.y = Math.PI / 2;
    skyBackdrop.position.set(-15, 3.6, 0);
    this.group.add(skyBackdrop);

    // 窗外立體校園綠樹
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
    [-4.8, 0.6, 5.2].forEach((tz, i) => {
      const tree = new THREE.Group();
      tree.position.set(-12.5 - (i % 2) * 0.9, 0, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8), trunkMat);
      trunk.position.y = 1.2;
      tree.add(trunk);

      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 1), leafMat);
      crown1.position.y = 2.9;
      tree.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat);
      crown2.position.set(0.4, 3.6, 0.3);
      tree.add(crown2);
      this.group.add(tree);
    });
  }

  buildCeilingAndFans() {
    // 天花板主結構與工業風橫樑燈組
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, side: THREE.DoubleSide });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 16.4), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 6.2;
    this.group.add(ceiling);

    const beamMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.6 });
    for (const bz of [-5.2, -1.6, 2.0, 5.6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.22, 0.28), beamMat);
      beam.position.set(0, 6.08, bz);
      this.group.add(beam);
    }

    // 6 組懸吊式 LED 面板燈具
    const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.4
    });

    for (const lx of [-4.5, 3.5]) {
      for (const lz of [-4.2, 0.2, 4.2]) {
        const fixture = new THREE.Group();
        fixture.position.set(lx, 5.65, lz);
        const housing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.45), lampHousingMat);
        fixture.add(housing);
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.36), lampGlowMat);
        panel.rotation.x = Math.PI / 2;
        panel.position.y = -0.045;
        fixture.add(panel);
        this.group.add(fixture);
      }
    }

    // 兩具可旋轉互動的天花板循環吊扇
    const fanMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
    [-1.2, 3.2].forEach((fz, idx) => {
      const fanRoot = new THREE.Group();
      fanRoot.position.set(-0.5, 5.95, fz);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 12), fanMat);
      rod.position.y = -0.2;
      fanRoot.add(rod);

      const rotor = new THREE.Group();
      rotor.position.y = -0.42;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), fanMat);
      rotor.add(hub);

      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.025, 0.18), fanMat);
        blade.rotation.y = (b * Math.PI) / 2;
        blade.position.set(Math.cos((b * Math.PI) / 2) * 0.68, 0, Math.sin((b * Math.PI) / 2) * 0.68);
        rotor.add(blade);
      }

      fanRoot.add(rotor);
      this.group.add(fanRoot);
      this.ceilingFans.push(rotor);

      hub.userData = {
        interactType: 'ceilingFan',
        label: `教室循環排氣吊扇 #${idx + 1}`,
        hint: '點擊切換吊扇運轉／停止'
      };
      this.interactables.push(hub);
    });
  }

  buildTeacherPodium() {
    // 教師實驗示範講台（X = -1.5, Z = -4.3）
    const podium = new THREE.Group();
    podium.position.set(-1.5, 0, -4.3);

    // 講台木質地台階
    const riser = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.14, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    );
    riser.position.y = 0.07;
    riser.receiveShadow = true;
    podium.add(riser);

    // 講桌主體與耐酸鹼深黑理化檯面
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.92, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 })
    );
    body.position.y = 0.6;
    body.castShadow = true;
    body.receiveShadow = true;
    podium.add(body);

    const top = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.08, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.3 })
    );
    top.position.y = 1.1;
    top.castShadow = true;
    top.receiveShadow = true;
    podium.add(top);

    // 講桌正面科技發光飾條
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.04, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.5 })
    );
    strip.position.set(0, 0.95, 0.58);
    podium.add(strip);

    this.group.add(podium);
  }

  buildStudentLabBenches() {
    // 4 張雙人化學實驗桌，含水槽、鵝頸龍頭、實驗圓凳與試管架
    const benchPositions = [
      { x: -4.2, z: 0.2 },
      { x: 2.6, z: 0.2 },
      { x: -4.2, z: 3.8 },
      { x: 2.6, z: 3.8 }
    ];

    const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.25 });
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5, metalness: 0.15 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });

    benchPositions.forEach((pos, idx) => {
      const bench = new THREE.Group();
      bench.position.set(pos.x, 0, pos.z);

      // 桌面 3.2m x 1.25m, 高度 0.88m
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 1.25), topMat);
      tableTop.position.y = 0.88;
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      bench.add(tableTop);

      // 桌腳與下方儲物櫃體
      for (const lx of [-1.45, 1.45]) {
        for (const lz of [-0.52, 0.52]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), legMat);
          leg.position.set(lx, 0.425, lz);
          leg.castShadow = true;
          bench.add(leg);
        }
      }

      const sideCab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 1.05), cabinetMat);
      sideCab.position.set(-0.98, 0.48, 0);
      sideCab.castShadow = true;
      bench.add(sideCab);

      // 中央側邊實驗水槽與鵝頸水龍頭
      const sinkRim = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.03, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
      );
      sinkRim.position.set(1.2, 0.915, -0.32);
      bench.add(sinkRim);

      const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 10), chromeMat);
      faucetStem.position.set(1.2, 1.08, -0.5);
      bench.add(faucetStem);

      const faucetNeck = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 16, Math.PI), chromeMat);
      faucetNeck.rotation.y = Math.PI / 2;
      faucetNeck.position.set(1.2, 1.25, -0.41);
      bench.add(faucetNeck);

      // 兩張實驗高腳圓凳（置於桌子後方 Z + 0.88）
      for (const sx of [-0.65, 0.65]) {
        const stool = new THREE.Group();
        stool.position.set(sx, 0, 0.88);
        const seat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
        );
        seat.position.y = 0.58;
        seat.castShadow = true;
        stool.add(seat);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.56, 12), legMat);
        post.position.y = 0.28;
        stool.add(post);

        const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 20), legMat);
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = 0.03;
        stool.add(baseRing);
        bench.add(stool);
      }

      // 每桌附帶一組彩色試管架裝飾
      if (idx % 2 === 0) {
        const rack = this.createTestTubeRack();
        rack.position.set(0.65, 0.915, 0.25);
        bench.add(rack);
      }

      this.group.add(bench);
    });
  }

  createTestTubeRack() {
    const rack = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.12), woodMat);
    base.position.y = 0.012;
    rack.add(base);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.12), woodMat);
    topPlate.position.y = 0.14;
    rack.add(topPlate);

    for (const px of [-0.19, 0.19]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.1), woodMat);
      post.position.set(px, 0.08, 0);
      rack.add(post);
    }

    const tubeColors = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xfacc15];
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      roughness: 0.1
    });

    tubeColors.forEach((col, i) => {
      const tx = -0.12 + i * 0.08;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), glassMat);
      tube.position.set(tx, 0.13, 0);
      rack.add(tube);

      const liq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.11, 10),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 })
      );
      liq.position.set(tx, 0.078, 0);
      rack.add(liq);
    });
    return rack;
  }

  buildSafetyAndCabinets() {
    // 1. 緊急安全沖淋洗眼站（東牆 X = 9.4, Z = -3.0）
    const shower = new THREE.Group();
    shower.position.set(9.45, 0, -3.0);
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.35 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 });

    const standPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.45, 12), pipeMat);
    standPipe.position.y = 1.225;
    shower.add(standPipe);

    const topArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 10), pipeMat);
    topArm.rotation.z = Math.PI / 2;
    topArm.position.set(-0.22, 2.42, 0);
    shower.add(topArm);

    const showerHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 16), greenMat);
    showerHead.position.set(-0.42, 2.34, 0);
    shower.add(showerHead);

    const washBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.12, 16), greenMat);
    washBowl.position.set(-0.18, 1.05, 0);
    shower.add(washBowl);

    // 滅火器
    const extTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.48, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.3, roughness: 0.35 })
    );
    extTank.position.set(0.15, 0.35, -0.55);
    shower.add(extTank);
    this.group.add(shower);

    // 2. 化學藥品試劑儲物高櫃（東牆 X = 9.35, Z = +6.0）
    const cab = new THREE.Group();
    cab.position.set(9.35, 0, 6.0);
    const cabBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25 });
    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.3, 2.2), cabBodyMat);
    cabBack.position.y = 1.15;
    cabBack.castShadow = true;
    cab.add(cabBack);

    // 內部層板與彩色試劑瓶陣列
    const bottleColors = [0x38bdf8, 0xf59e0b, 0x10b981, 0xa855f7, 0xef4444, 0xeab308];
    for (let s = 0; s < 3; s++) {
      const sy = 0.75 + s * 0.52;
      for (let b = 0; b < 5; b++) {
        const bz = -0.75 + b * 0.37;
        const bCol = bottleColors[(s * 5 + b) % bottleColors.length];
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12),
          new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.25, metalness: 0.1 })
        );
        bottle.position.set(-0.46, sy, bz);
        cab.add(bottle);
      }
    }

    const glassDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.9, 2.0),
      new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.08 })
    );
    glassDoor.position.set(-0.45, 1.25, 0);
    cab.add(glassDoor);
    this.group.add(cab);
  }

  buildSpecimenShowcaseAndPosters() {
    // 南牆（後方牆 Z = +7.85）海報與元素單質礦物標本展示櫃
    const p1 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.4),
      new THREE.MeshStandardMaterial({
        map: createPosterTexture('原子電子雲軌域圖鑑', 'Quantum Atomic Orbitals (s, p, d)', '#38bdf8', 'orbitals'),
        roughness: 0.5
      })
    );
    p1.rotation.y = Math.PI;
    p1.position.set(-5.8, 3.2, 7.85);
    this.group.add(p1);

    const p2 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.4),
      new THREE.MeshStandardMaterial({
        map: createPosterTexture('化學實驗室安全守則', 'Laboratory Safety Guidelines', '#facc15', 'safety'),
        roughness: 0.5
      })
    );
    p2.rotation.y = Math.PI;
    p2.position.set(5.8, 3.2, 7.85);
    this.group.add(p2);

    // 後方中央元素礦物標本展示櫃（Z = +7.1, X = 0）
    const showcase = new THREE.Group();
    showcase.position.set(0, 0, 7.1);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 })
    );
    base.position.y = 0.475;
    base.castShadow = true;
    showcase.add(base);

    const glassHood = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.85, 0.82),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.25, roughness: 0.05 })
    );
    glassHood.position.y = 1.375;
    showcase.add(glassHood);

    // 櫃內展示：黃金礦塊、鉍彩虹結晶、紫水晶矽礦、銅結晶、氖放電管
    const specimens = [
      { x: -1.4, color: 0xfacc15, metal: 0.95, rough: 0.15, geo: new THREE.DodecahedronGeometry(0.16, 0) },
      { x: -0.7, color: 0xc084fc, metal: 0.65, rough: 0.2, geo: new THREE.OctahedronGeometry(0.18, 0) },
      { x: 0.0, color: 0x38bdf8, metal: 0.3, rough: 0.1, geo: new THREE.IcosahedronGeometry(0.17, 0) },
      { x: 0.7, color: 0xf97316, metal: 0.85, rough: 0.25, geo: new THREE.DodecahedronGeometry(0.16, 1) },
      { x: 1.4, color: 0xf43f5e, metal: 0.2, rough: 0.1, emissive: 0xf43f5e, geo: new THREE.CylinderGeometry(0.06, 0.06, 0.36, 16) }
    ];

    specimens.forEach((sp) => {
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
      );
      pedestal.position.set(sp.x, 0.99, 0);
      showcase.add(pedestal);

      const item = new THREE.Mesh(
        sp.geo,
        new THREE.MeshStandardMaterial({
          color: sp.color,
          metalness: sp.metal,
          roughness: sp.rough,
          emissive: sp.emissive || 0x000000,
          emissiveIntensity: sp.emissive ? 1.2 : 0
        })
      );
      item.position.set(sp.x, 1.2, 0);
      showcase.add(item);
    });

    this.group.add(showcase);
  }

  buildMovableLabCart() {
    // 走道中央可移動雙層不鏽鋼實驗推車（X = -0.8, Z = -1.2）
    const cart = new THREE.Group();
    cart.position.set(-0.8, 0, -1.0);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    // 上下兩層托盤
    for (const ty of [0.32, 0.78]) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 1.02), steelMat);
      tray.position.y = ty;
      tray.castShadow = true;
      cart.add(tray);
    }

    // 四支立柱與推把
    for (const px of [-0.31, 0.31]) {
      for (const pz of [-0.48, 0.48]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.86, 10), steelMat);
        post.position.set(px, 0.48, pz);
        cart.add(post);

        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 14), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(px, 0.065, pz);
        cart.add(wheel);
        this.cartWheels.push(wheel);
      }
    }

    const pushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), steelMat);
    pushHandle.rotation.z = Math.PI / 2;
    pushHandle.position.set(0, 0.92, -0.48);
    cart.add(pushHandle);

    // 推車上放置燒杯與試劑瓶
    const flask1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8, roughness: 0.15 })
    );
    flask1.position.set(-0.14, 0.92, 0.15);
    cart.add(flask1);

    const flask2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.82, roughness: 0.15 })
    );
    flask2.position.set(0.15, 0.91, -0.12);
    cart.add(flask2);

    // 互動點擊碰撞盒
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.05, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.52;
    hitBox.userData = {
      interactType: 'labCart',
      label: '不鏽鋼化學試劑推車',
      hint: '點擊讓實驗推車沿教室走道自動推行運送器材'
    };
    cart.add(hitBox);
    this.interactables.push(hitBox);

    this.cart = cart;
    this.group.add(cart);
  }

  buildSunbeamDustParticles() {
    // 採光窗斜射陽光中的空氣微塵粒子
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -9.2 + Math.random() * 6.5;
      positions[i * 3 + 1] = 0.6 + Math.random() * 4.6;
      positions[i * 3 + 2] = -6.5 + Math.random() * 13.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 0.045,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.group.add(this.dustPoints);
  }

  toggleLabCartMove() {
    if (!this.cartMoving) {
      this.cartMoving = true;
      this.cartTargetZ = this.cart.position.z < 1.2 ? 3.8 : -1.4;
      this.cartDir = this.cartTargetZ > this.cart.position.z ? 1 : -1;
      return '實驗推車開始沿走道運送化學試劑！';
    } else {
      this.cartMoving = false;
      return '實驗推車已停妥待命。';
    }
  }

  toggleCeilingFans() {
    this.ceilingFanRunning = !this.ceilingFanRunning;
    return this.ceilingFanRunning ? '已開啟教室天花板循環吊扇。' : '已暫停教室天花板循環吊扇。';
  }

  update(dt, elapsed) {
    // 吊扇旋轉
    if (this.ceilingFanRunning) {
      this.ceilingFans.forEach((rotor) => {
        rotor.rotation.y += dt * 4.2;
      });
    }

    // 實驗推車推行與車輪轉動
    if (this.cartMoving && this.cart) {
      const speed = 1.65;
      const step = this.cartDir * speed * dt;
      this.cart.position.z += step;
      this.cartWheels.forEach((w) => {
        w.rotation.x += this.cartDir * speed * dt * 12;
      });
      if ((this.cartDir > 0 && this.cart.position.z >= this.cartTargetZ) ||
          (this.cartDir < 0 && this.cart.position.z <= this.cartTargetZ)) {
        this.cart.position.z = this.cartTargetZ;
        this.cartMoving = false;
      }
    }

    // 陽光微塵緩慢漂浮
    if (this.dustPoints) {
      this.dustPoints.rotation.y = Math.sin(elapsed * 0.08) * 0.03;
      this.dustPoints.position.y = Math.sin(elapsed * 0.35) * 0.08;
    }
  }
}
