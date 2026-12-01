// 實驗室內可移動與運轉的 3D 科學設備：
// 1. 講台 3D 全息波耳原子結構投影儀（動態重建 1~118 號元素質子/中子核與 K~Q 多層公轉電子）
// 2. 本生燈焰色反應實驗台（真實化學焰色點光源與火焰粒子）
// 3. 磁力加熱攪拌器與發光溶液錐形瓶（磁子旋轉與上升氣泡）
// 4. 桌上型高速離心機（電動開闔透明蓋與高速轉子）
// 5. 東牆電動升降玻璃通風櫥（玻璃拉門升降與排氣風扇旋轉）
// 6. 北牆真實時間走動 3D 指針掛鐘

import * as THREE from 'three';

export class LabEquipmentManager {
  constructor(scene, audioEngine) {
    this.scene = scene;
    this.audio = audioEngine;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.interactables = [];
    this.currentElement = null;

    // 設備運轉狀態
    this.atomSpeedMode = 1; // 1: 正常, 0.3: 慢速觀察, 0: 暫停
    this.burnerOn = true;
    this.stirrerOn = true;
    this.centrifugeOn = false;
    this.fumeHoodOpen = true; // true: 半開操作中且抽風運轉

    this.atomShellGroups = [];
    this.bubbleTimer = 0;

    this.buildHoloAtomProjector();
    this.buildBunsenBurner();
    this.buildMagneticStirrer();
    this.buildCentrifuge();
    this.buildFumeHood();
    this.buildWallClock();
  }

  // ==================== 1. 講台 3D 全息波耳原子結構投影儀 ====================
  buildHoloAtomProjector() {
    this.projectorGroup = new THREE.Group();
    this.projectorGroup.position.set(-1.5, 1.14, -4.3);

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.8,
      roughness: 0.1
    });

    // 圓盤投影底座
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 32), metalMat);
    base.position.y = 0.05;
    base.castShadow = true;
    this.projectorGroup.add(base);

    const emitterLens = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 32), glowMat);
    emitterLens.position.y = 0.105;
    this.projectorGroup.add(emitterLens);

    // 外部旋轉科技環
    this.projectorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.018, 12, 40),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 1.1, metalness: 0.7 })
    );
    this.projectorRing.rotation.x = Math.PI / 2;
    this.projectorRing.position.y = 0.14;
    this.projectorGroup.add(this.projectorRing);

    // 半透明全息投射光錐
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.15, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    beamCone.rotation.x = Math.PI;
    beamCone.position.y = 0.68;
    this.projectorGroup.add(beamCone);

    // 全息原子懸浮根節點
    this.atomRoot = new THREE.Group();
    this.atomRoot.position.y = 1.05;
    this.projectorGroup.add(this.atomRoot);

    this.nucleusGroup = new THREE.Group();
    this.atomRoot.add(this.nucleusGroup);

    // 全息專屬點光源
    this.holoLight = new THREE.PointLight(0x38bdf8, 1.4, 4.5);
    this.holoLight.position.set(0, 1.05, 0);
    this.projectorGroup.add(this.holoLight);

    // 點擊互動盒
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.55, 1.85, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.92;
    hit.userData = {
      interactType: 'atomProjector',
      label: '3D 全息波耳原子軌道投影儀',
      hint: '點擊切換電子公轉速度（正常／慢動作觀察／暫停）'
    };
    this.projectorGroup.add(hit);
    this.interactables.push(hit);

    this.group.add(this.projectorGroup);
  }

  rebuildAtomModel(element) {
    // 清除舊電子殼層與原子核幾何
    while (this.nucleusGroup.children.length > 0) {
      const child = this.nucleusGroup.children.pop();
      child.geometry?.dispose();
    }
    this.atomShellGroups.forEach((sg) => {
      this.atomRoot.remove(sg.group);
      sg.group.traverse((obj) => {
        if (obj.isMesh) obj.geometry?.dispose();
      });
    });
    this.atomShellGroups = [];

    // 建立原子核團簇（上限視覺顯示 36 顆核子球以兼顧美觀與高幀率）
    const totalNucleons = Math.min(36, Math.max(1, Math.round(element.z * 0.55) + 2));
    const protonMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.7,
      roughness: 0.25
    });
    const neutronMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.5,
      roughness: 0.3
    });

    const nucRadius = totalNucleons === 1 ? 0 : 0.045 + Math.cbrt(totalNucleons) * 0.024;
    const sphereGeo = new THREE.SphereGeometry(0.036, 12, 12);

    for (let i = 0; i < totalNucleons; i++) {
      // 黃金角度球面均勻分布
      const phi = Math.acos(1 - (2 * (i + 0.5)) / totalNucleons);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = totalNucleons === 1 ? 0 : nucRadius * (0.65 + (i % 3) * 0.16);

      const m = new THREE.Mesh(sphereGeo, i % 2 === 0 ? protonMat : neutronMat);
      m.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      this.nucleusGroup.add(m);
    }

    // 建立 K~Q 各層電子軌道環與公轉電子
    const orbitColor = new THREE.Color(element.color);
    this.holoLight.color.copy(orbitColor);

    const ringMat = new THREE.MeshBasicMaterial({
      color: orbitColor,
      transparent: true,
      opacity: 0.42
    });
    const electronMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: orbitColor,
      emissiveIntensity: 2.0,
      roughness: 0.1
    });
    const elecGeo = new THREE.SphereGeometry(0.026, 10, 10);

    const numShells = element.shells.length;
    const minOrbitR = 0.22;
    const maxOrbitR = 0.82;
    const stepR = numShells > 1 ? (maxOrbitR - minOrbitR) / (numShells - 1) : 0;

    element.shells.forEach((elecCount, sIdx) => {
      const radius = numShells === 1 ? 0.32 : minOrbitR + sIdx * stepR;
      const shellGroup = new THREE.Group();

      // 交錯軌道立體傾角，讓多層殼層極具立體科技感
      shellGroup.rotation.x = Math.PI / 2 + ((sIdx % 3) - 1) * 0.32;
      shellGroup.rotation.y = (sIdx * 0.48);

      const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0045, 8, 64), ringMat);
      shellGroup.add(torus);

      for (let e = 0; e < elecCount; e++) {
        const angle = (e / elecCount) * Math.PI * 2;
        const eMesh = new THREE.Mesh(elecGeo, electronMat);
        eMesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        shellGroup.add(eMesh);
      }

      this.atomRoot.add(shellGroup);
      this.atomShellGroups.push({
        group: shellGroup,
        speed: (2.4 - sIdx * 0.24) * (sIdx % 2 === 0 ? 1 : -1),
        wobbleOffset: sIdx * 1.1
      });
    });
  }

  cycleAtomSpeed() {
    if (this.atomSpeedMode === 1) {
      this.atomSpeedMode = 0.25;
      return '全息原子投影儀已切換為【慢速電子雲觀察模式】（0.25x）。';
    } else if (this.atomSpeedMode === 0.25) {
      this.atomSpeedMode = 0;
      return '全息原子投影儀已【暫停公轉】，方便細看各殼層電子數量！';
    } else {
      this.atomSpeedMode = 1;
      return '全息原子投影儀已恢復【標準高速量子運轉模式】（1.0x）。';
    }
  }

  // ==================== 2. 本生燈焰色反應實驗台 ====================
  buildBunsenBurner() {
    // 左前實驗桌 (-4.55, 0.915, 0.12)
    this.burnerGroup = new THREE.Group();
    this.burnerGroup.position.set(-4.55, 0.915, 0.12);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.03, 20), darkMetal);
    base.position.y = 0.015;
    this.burnerGroup.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 16), brassMat);
    collar.position.y = 0.055;
    this.burnerGroup.add(collar);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 16), brassMat);
    tube.position.y = 0.18;
    this.burnerGroup.add(tube);

    // 鐵架與白金絲焰色測試棒
    const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 10), darkMetal);
    standPost.position.set(-0.22, 0.21, 0);
    this.burnerGroup.add(standPost);

    const wireArm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 8), darkMetal);
    wireArm.rotation.z = Math.PI / 2;
    wireArm.position.set(-0.1, 0.33, 0);
    this.burnerGroup.add(wireArm);

    // 雙層動態火焰幾何（外焰 + 內焰）
    this.outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 16), this.outerFlameMat);
    this.outerFlame.position.y = 0.41;
    this.burnerGroup.add(this.outerFlame);

    this.innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.12, 12), this.innerFlameMat);
    this.innerFlame.position.y = 0.35;
    this.burnerGroup.add(this.innerFlame);

    // 焰色照明點光源
    this.flameLight = new THREE.PointLight(0x38bdf8, 1.3, 2.8);
    this.flameLight.position.set(0, 0.45, 0);
    this.burnerGroup.add(this.flameLight);

    // 火焰火星粒子
    const sparkCount = 24;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 0.06;
      sparkPos[i * 3 + 1] = 0.32 + Math.random() * 0.28;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.06;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    this.flameSparksMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.025,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.flameSparks = new THREE.Points(sparkGeo, this.flameSparksMat);
    this.burnerGroup.add(this.flameSparks);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.58, 0.35),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(-0.05, 0.29, 0);
    hit.userData = {
      interactType: 'bunsenBurner',
      label: '本生燈焰色反應實驗台',
      hint: '點擊點燃／熄滅火焰（選取鈉、鋰、銅、鉀、鍶、鋇等元素可觀察真實特徵焰色！）'
    };
    this.burnerGroup.add(hit);
    this.interactables.push(hit);

    this.group.add(this.burnerGroup);
  }

  toggleBurner() {
    this.burnerOn = !this.burnerOn;
    this.outerFlame.visible = this.burnerOn;
    this.innerFlame.visible = this.burnerOn;
    this.flameSparks.visible = this.burnerOn;
    this.flameLight.intensity = this.burnerOn ? 1.4 : 0;
    this.audio.setBurnerActive(this.burnerOn, Boolean(this.currentElement?.flame));

    if (!this.burnerOn) {
      return '已關閉本生燈燃氣閥門，火焰熄滅。';
    }
    const flameInfo = this.currentElement?.flame
      ? `目前呈現【${this.currentElement.nameZh}】的${this.currentElement.flame.label}！`
      : '本生燈已點燃（標準高溫氧化藍焰，試著點選鈉 Na、銅 Cu、鋰 Li 或鍶 Sr 觀察焰色反應！）。';
    return flameInfo;
  }

  // ==================== 3. 磁力加熱攪拌器與錐形瓶 ====================
  buildMagneticStirrer() {
    // 右前實驗桌 (1.95, 0.915, 0.15)
    this.stirrerGroup = new THREE.Group();
    this.stirrerGroup.position.set(1.95, 0.915, 0.15);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.2 })
    );
    body.position.y = 0.04;
    body.castShadow = true;
    this.stirrerGroup.add(body);

    this.hotPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xef4444, emissiveIntensity: 0.45, metalness: 0.6 })
    );
    this.hotPlate.position.y = 0.088;
    this.stirrerGroup.add(this.hotPlate);

    // 兩個控制旋鈕
    for (const kx of [-0.08, 0.08]) {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.025, 14),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, 0.04, 0.175);
      this.stirrerGroup.add(knob);
    }

    // 透明錐形瓶與內部彩色溶液
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      roughness: 0.06,
      metalness: 0.05
    });
    const flaskCone = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.11, 0.22, 24), glassMat);
    flaskCone.position.y = 0.205;
    this.stirrerGroup.add(flaskCone);

    const flaskNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.09, 20), glassMat);
    flaskNeck.position.y = 0.355;
    this.stirrerGroup.add(flaskNeck);

    this.solutionMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.82,
      roughness: 0.15
    });
    this.solutionMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.102, 0.13, 24), this.solutionMat);
    this.solutionMesh.position.y = 0.162;
    this.stirrerGroup.add(this.solutionMesh);

    // 瓶底白色旋轉攪拌磁子（Stir Bar）
    this.stirBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.01, 0.045, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    this.stirBar.rotation.z = Math.PI / 2;
    this.stirBar.position.y = 0.108;
    this.stirrerGroup.add(this.stirBar);

    // 溶液內上升氣泡粒子
    const bubCount = 18;
    const bubPos = new Float32Array(bubCount * 3);
    for (let i = 0; i < bubCount; i++) {
      bubPos[i * 3] = (Math.random() - 0.5) * 0.09;
      bubPos[i * 3 + 1] = 0.11 + Math.random() * 0.11;
      bubPos[i * 3 + 2] = (Math.random() - 0.5) * 0.09;
    }
    const bubGeo = new THREE.BufferGeometry();
    bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
    this.bubbles = new THREE.Points(
      bubGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.018, transparent: true, opacity: 0.85 })
    );
    this.stirrerGroup.add(this.bubbles);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.45, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.22;
    hit.userData = {
      interactType: 'magneticStirrer',
      label: '磁力加熱攪拌器與反應錐形瓶',
      hint: '點擊切換磁力攪拌漩渦與恆溫加熱狀態'
    };
    this.stirrerGroup.add(hit);
    this.interactables.push(hit);

    this.group.add(this.stirrerGroup);
  }

  toggleStirrer() {
    this.stirrerOn = !this.stirrerOn;
    this.bubbles.visible = this.stirrerOn;
    this.hotPlate.material.emissiveIntensity = this.stirrerOn ? 0.55 : 0.0;
    return this.stirrerOn
      ? '磁力加熱攪拌器已啟動：磁子高速旋轉並加熱元素化合物溶液。'
      : '磁力加熱攪拌器已停止運轉。';
  }

  // ==================== 4. 桌上型高速離心機 ====================
  buildCentrifuge() {
    // 右後實驗桌 (2.05, 0.915, 3.72)
    this.centrifugeGroup = new THREE.Group();
    this.centrifugeGroup.position.set(2.05, 0.915, 3.72);

    const shellMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 });
    const chamberMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.2, 24), shellMat);
    housing.position.y = 0.1;
    housing.castShadow = true;
    this.centrifugeGroup.add(housing);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.04, 24), chamberMat);
    bowl.position.y = 0.19;
    this.centrifugeGroup.add(bowl);

    // 內部 6 孔試管轉子（Rotor）
    this.centrifugeRotor = new THREE.Group();
    this.centrifugeRotor.position.y = 0.2;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2 })
    );
    this.centrifugeRotor.add(hub);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.012, 0.09, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf43f5e : 0xfacc15, roughness: 0.2 })
      );
      tube.position.set(Math.cos(ang) * 0.1, 0.02, Math.sin(ang) * 0.1);
      tube.rotation.z = -Math.cos(ang) * 0.35;
      tube.rotation.x = Math.sin(ang) * 0.35;
      this.centrifugeRotor.add(tube);
    }
    this.centrifugeGroup.add(this.centrifugeRotor);

    // 可掀式透明防護上蓋（樞紐在後方 Z = -0.19）
    this.centrifugeLidPivot = new THREE.Group();
    this.centrifugeLidPivot.position.set(0, 0.2, -0.19);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.21, 0.045, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    lid.position.set(0, 0.02, 0.19);
    this.centrifugeLidPivot.add(lid);
    this.centrifugeLidPivot.rotation.x = -0.75; // 初始開蓋展示內部試管轉子
    this.centrifugeGroup.add(this.centrifugeLidPivot);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.42, 0.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.2;
    hit.userData = {
      interactType: 'centrifuge',
      label: '桌上型高速微量離心機',
      hint: '點擊閉蓋啟動 12,000 RPM 高速離心分離，或停機開蓋'
    };
    this.centrifugeGroup.add(hit);
    this.interactables.push(hit);

    this.group.add(this.centrifugeGroup);
  }

  toggleCentrifuge() {
    this.centrifugeOn = !this.centrifugeOn;
    this.audio.setCentrifugeActive(this.centrifugeOn);
    return this.centrifugeOn
      ? '離心機安全蓋已鎖定，轉子加速至 12,000 RPM 進行沉澱分離！'
      : '離心機減速停機，透明防護上蓋自動開啟。';
  }

  // ==================== 5. 電動升降玻璃通風櫥 ====================
  buildFumeHood() {
    // 東牆右側 (9.25, 0, 0.55) 面向 -X 教室內
    this.fumeHoodGroup = new THREE.Group();
    this.fumeHoodGroup.position.set(9.25, 0, 0.55);

    const cabMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.3 });
    const chamberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

    // 下方底櫃
    const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 2.2), cabMat);
    lowerCab.position.y = 0.45;
    lowerCab.castShadow = true;
    this.fumeHoodGroup.add(lowerCab);

    // 上方通風箱體（左、右、後、頂板）
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 2.2), chamberMat);
    backPanel.position.set(0.48, 1.72, 0);
    this.fumeHoodGroup.add(backPanel);

    for (const sz of [-1.05, 1.05]) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.65, 0.1), cabMat);
      sidePanel.position.set(0, 1.72, sz);
      this.fumeHoodGroup.add(sidePanel);
    }

    const topCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.25, 2.24), cabMat);
    topCanopy.position.set(0, 2.62, 0);
    this.fumeHoodGroup.add(topCanopy);

    // 頂部排氣管直通天花板
    const duct = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 3.5, 20),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
    );
    duct.position.set(0.15, 4.45, 0);
    this.fumeHoodGroup.add(duct);

    // 後壁可見的排氣風扇葉片
    this.hoodFan = new THREE.Group();
    this.hoodFan.position.set(0.4, 2.05, 0);
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.24, 0.07),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
      );
      blade.rotation.x = (i / 6) * Math.PI * 2;
      this.hoodFan.add(blade);
    }
    this.fumeHoodGroup.add(this.hoodFan);

    // 櫥內照明燈與揮發試劑（紫紅碘昇華瓶 & 紅棕溴瓶）
    this.hoodLight = new THREE.PointLight(0xe0f2fe, 1.1, 3.2);
    this.hoodLight.position.set(-0.05, 2.35, 0);
    this.fumeHoodGroup.add(this.hoodLight);

    const bottle1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.28, 16),
      new THREE.MeshStandardMaterial({ color: 0x9333ea, emissive: 0x581c87, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 })
    );
    bottle1.position.set(0.05, 1.05, -0.4);
    this.fumeHoodGroup.add(bottle1);

    const bottle2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.26, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x78350f, emissiveIntensity: 0.45, transparent: true, opacity: 0.85 })
    );
    bottle2.position.set(0.05, 1.04, 0.42);
    this.fumeHoodGroup.add(bottle2);

    // 電動升降防爆玻璃拉門（Sash）
    this.hoodSash = new THREE.Group();
    this.hoodSash.position.set(-0.52, 1.88, 0);
    const sashGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.95, 1.98),
      new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.34, roughness: 0.05 })
    );
    this.hoodSash.add(sashGlass);
    const sashHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 1.98),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5 })
    );
    sashHandle.position.y = -0.47;
    this.hoodSash.add(sashHandle);
    this.fumeHoodGroup.add(this.hoodSash);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.6, 2.25),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 1.35;
    hit.userData = {
      interactType: 'fumeHood',
      label: '排氣式化學安全通風櫥',
      hint: '點擊升降防爆玻璃拉門並調整負壓抽風機轉速'
    };
    this.fumeHoodGroup.add(hit);
    this.interactables.push(hit);

    this.group.add(this.fumeHoodGroup);
  }

  toggleFumeHood() {
    this.fumeHoodOpen = !this.fumeHoodOpen;
    return this.fumeHoodOpen
      ? '通風櫥玻璃拉門已升起至操作高度，強效負壓排氣扇高速運轉中！'
      : '通風櫥玻璃拉門已降下密閉，切換為低速維持排風模式。';
  }

  // ==================== 6. 真實系統時間走動 3D 教室掛鐘 ====================
  buildWallClock() {
    this.clockGroup = new THREE.Group();
    this.clockGroup.position.set(8.65, 4.95, -7.84);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.04, 14, 36),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.25 })
    );
    this.clockGroup.add(rim);

    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 256;
    faceCanvas.height = 256;
    const ctx = faceCanvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let h = 1; h <= 12; h++) {
      const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(String(h), 128 + Math.cos(ang) * 94, 128 + Math.sin(ang) * 94);
    }
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 32),
      new THREE.MeshBasicMaterial({ map: faceTex })
    );
    this.clockGroup.add(face);

    const handDark = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const handRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    this.hourHandPivot = new THREE.Group();
    const hourMesh = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.2, 0.01), handDark);
    hourMesh.position.y = 0.08;
    this.hourHandPivot.add(hourMesh);
    this.hourHandPivot.position.z = 0.015;
    this.clockGroup.add(this.hourHandPivot);

    this.minHandPivot = new THREE.Group();
    const minMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.29, 0.01), handDark);
    minMesh.position.y = 0.12;
    this.minHandPivot.add(minMesh);
    this.minHandPivot.position.z = 0.02;
    this.clockGroup.add(this.minHandPivot);

    this.secHandPivot = new THREE.Group();
    const secMesh = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.33, 0.01), handRed);
    secMesh.position.y = 0.13;
    this.secHandPivot.add(secMesh);
    this.secHandPivot.position.z = 0.026;
    this.clockGroup.add(this.secHandPivot);

    this.group.add(this.clockGroup);
  }

  // ==================== 連動當前選中元素 ====================
  applyElement(element) {
    this.currentElement = element;
    this.rebuildAtomModel(element);

    // 更新本生燈焰色與光源
    const flameHex = element.flame ? element.flame.hex : '#38bdf8';
    const fCol = new THREE.Color(flameHex);
    this.outerFlameMat.color.copy(fCol);
    this.flameSparksMat.color.copy(fCol);
    this.flameLight.color.copy(fCol);
    if (this.burnerOn) {
      this.audio.setBurnerActive(true, Boolean(element.flame));
    }

    // 更新磁力攪拌錐形瓶溶液顏色
    const sCol = new THREE.Color(element.solutionColor);
    this.solutionMat.color.copy(sCol);
    this.solutionMat.emissive.copy(sCol);
  }

  update(dt, elapsed) {
    // 1. 全息原子模型旋轉與電子公轉
    if (this.projectorRing) {
      this.projectorRing.rotation.z += dt * 0.9;
    }
    if (this.nucleusGroup) {
      this.nucleusGroup.rotation.y += dt * 0.8 * (this.atomSpeedMode === 0 ? 0.15 : 1);
      this.nucleusGroup.rotation.x = Math.sin(elapsed * 1.2) * 0.2;
    }
    if (this.atomSpeedMode > 0) {
      this.atomShellGroups.forEach((sg) => {
        sg.group.rotation.z += dt * sg.speed * this.atomSpeedMode;
      });
    }

    // 2. 本生燈火焰搖曳與火星上升
    if (this.burnerOn && this.outerFlame) {
      const flicker = 1 + Math.sin(elapsed * 26) * 0.08 + Math.cos(elapsed * 17) * 0.05;
      const tallScale = this.currentElement?.flame ? 1.25 : 1.0;
      this.outerFlame.scale.set(flicker, flicker * tallScale, flicker);
      this.innerFlame.scale.set(1, flicker, 1);

      const posAttr = this.flameSparks.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * 0.55;
        if (y > 0.65) y = 0.32;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // 3. 磁力攪拌磁子高速旋轉與氣泡音效
    if (this.stirrerOn && this.stirBar) {
      this.stirBar.rotation.y += dt * 22;
      const bPos = this.bubbles.geometry.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        let y = bPos.getY(i) + dt * 0.16;
        if (y > 0.22) y = 0.11;
        bPos.setY(i, y);
      }
      bPos.needsUpdate = true;

      this.bubbleTimer += dt;
      if (this.bubbleTimer > 0.95) {
        this.bubbleTimer = 0;
        if (Math.random() < 0.35) this.audio.triggerBubbleBlip();
      }
    }

    // 4. 離心機上蓋平滑開闔與轉子高速旋轉
    const targetLidRot = this.centrifugeOn ? 0 : -0.78;
    this.centrifugeLidPivot.rotation.x += (targetLidRot - this.centrifugeLidPivot.rotation.x) * Math.min(1, dt * 7);
    if (this.centrifugeOn) {
      this.centrifugeRotor.rotation.y += dt * 32;
    }

    // 5. 通風櫥玻璃拉門平滑升降與排氣扇旋轉
    const targetSashY = this.fumeHoodOpen ? 1.92 : 1.42;
    this.hoodSash.position.y += (targetSashY - this.hoodSash.position.y) * Math.min(1, dt * 6);
    this.hoodFan.rotation.x += dt * (this.fumeHoodOpen ? 14 : 3.5);

    // 6. 掛鐘真實本地時間走動
    const now = new Date();
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    this.secHandPivot.rotation.z = -(sec / 60) * Math.PI * 2;
    this.minHandPivot.rotation.z = -(min / 60) * Math.PI * 2;
    this.hourHandPivot.rotation.z = -(hr / 12) * Math.PI * 2;
  }
}
