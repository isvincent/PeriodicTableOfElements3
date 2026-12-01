// 教室內擬真關節式 3D 師生人物系統（含呼吸、走路巡視、轉頭、揮手動作與元素互動對話）
import * as THREE from 'three';
import { getElementStateAtTemp, getStateLabelZh } from './elementsData.js';

function createNameTagSprite(name, role, accentColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 304, 80, 18);
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, 160, 44);

  ctx.fillStyle = accentColor;
  ctx.font = '20px "Microsoft JhengHei", sans-serif';
  ctx.fillText(role, 160, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.88, 0.26, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export class ClassroomCharacters {
  constructor(scene, audioEngine) {
    this.scene = scene;
    this.audio = audioEngine;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.characters = [];
    this.interactables = [];

    this.buildAllCharacters();
  }

  createArticulatedPerson(cfg) {
    const root = new THREE.Group();
    root.position.copy(cfg.position);
    root.rotation.y = cfg.rotY || 0;

    const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor || 0xfcd5b5, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor || 0x1e293b, roughness: 0.75 });
    const coatMat = new THREE.MeshStandardMaterial({ color: cfg.coatColor, roughness: 0.55 });
    const innerMat = new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor || 0x1e293b, roughness: 0.7 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // 雙腿與鞋子（支援坐姿或站姿與行走擺動）
    const leftLegPivot = new THREE.Group();
    const rightLegPivot = new THREE.Group();
    const hipY = cfg.seated ? 0.58 : 0.78;
    leftLegPivot.position.set(-0.1, hipY, 0);
    rightLegPivot.position.set(0.1, hipY, 0);

    [leftLegPivot, rightLegPivot].forEach((legPivot) => {
      if (cfg.seated) {
        // 坐姿大腿向前、小腿向下
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 8, 12), pantsMat);
        thigh.rotation.x = Math.PI / 2;
        thigh.position.set(0, 0, 0.16);
        legPivot.add(thigh);

        const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 8, 12), pantsMat);
        calf.position.set(0, -0.2, 0.3);
        legPivot.add(calf);

        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.2), shoeMat);
        shoe.position.set(0, -0.4, 0.34);
        legPivot.add(shoe);
      } else {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.56, 8, 12), pantsMat);
        leg.position.y = -0.34;
        leg.castShadow = true;
        legPivot.add(leg);

        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), shoeMat);
        shoe.position.set(0, -0.7, 0.04);
        shoe.castShadow = true;
        legPivot.add(shoe);
      }
      bodyPivot.add(legPivot);
    });

    // 軀幹與實驗袍
    const torsoBaseY = cfg.seated ? 0.88 : 1.08;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.36, 10, 16), coatMat);
    torso.position.y = torsoBaseY;
    torso.scale.set(1.08, 1, 0.78);
    torso.castShadow = true;
    bodyPivot.add(torso);

    // 內搭襯衫領口色塊
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.265), innerMat);
    shirtFront.position.set(0, torsoBaseY + 0.03, 0.015);
    bodyPivot.add(shirtFront);

    // 教師長版白袍下擺與紅領帶
    if (cfg.isTeacher) {
      const coatSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.24, 0.36, 16),
        coatMat
      );
      coatSkirt.scale.set(1.05, 1, 0.78);
      coatSkirt.position.y = torsoBaseY - 0.3;
      bodyPivot.add(coatSkirt);

      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.24, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 })
      );
      tie.position.set(0, torsoBaseY + 0.05, 0.145);
      bodyPivot.add(tie);
    }

    // 頸部與頭部樞紐
    const headPivot = new THREE.Group();
    headPivot.position.y = torsoBaseY + 0.34;
    bodyPivot.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 12), skinMat);
    neck.position.y = 0.02;
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 20), skinMat);
    head.position.y = 0.16;
    head.castShadow = true;
    headPivot.add(head);

    // 髮型
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.163, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.position.y = 0.175;
    hairCap.rotation.x = -0.18;
    headPivot.add(hairCap);

    if (cfg.ponytail) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 12), hairMat);
      tail.position.set(0, 0.15, -0.18);
      tail.rotation.x = -0.65;
      headPivot.add(tail);
    }

    // 雙眼與實驗室透明安全護目鏡
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const ex of [-0.052, 0.052]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), eyeMat);
      eye.position.set(ex, 0.165, 0.142);
      headPivot.add(eye);
    }

    const gogglesFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.068, 0.05),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.45,
        roughness: 0.08
      })
    );
    gogglesFrame.position.set(0, 0.17, 0.145);
    headPivot.add(gogglesFrame);

    // 左右肩膀與手臂樞紐
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.23, torsoBaseY + 0.18, 0);
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.23, torsoBaseY + 0.18, 0);

    [leftArmPivot, rightArmPivot].forEach((armPiv) => {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 8, 12), coatMat);
      sleeve.position.y = -0.2;
      sleeve.castShadow = true;
      armPiv.add(sleeve);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), skinMat);
      hand.position.y = -0.42;
      armPiv.add(hand);
      bodyPivot.add(armPiv);
    });

    // 專屬手持道具
    if (cfg.prop === 'pointer') {
      const wand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.012, 0.68, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85 })
      );
      wand.position.set(0, -0.52, 0.24);
      wand.rotation.x = Math.PI / 3;
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      tip.position.y = -0.34;
      wand.add(tip);
      rightArmPivot.add(wand);
      rightArmPivot.rotation.x = -0.55;
    } else if (cfg.prop === 'clipboard') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.24, 0.015),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
      );
      board.position.set(0.04, -0.38, 0.12);
      board.rotation.x = -0.8;
      leftArmPivot.add(board);
      leftArmPivot.rotation.x = -0.65;
    } else if (cfg.prop === 'magnifier') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.01, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 })
      );
      ring.position.set(0, -0.48, 0.1);
      rightArmPivot.add(ring);
      rightArmPivot.rotation.x = -0.7;
    }

    if (cfg.seated) {
      leftArmPivot.rotation.x = -0.75;
      rightArmPivot.rotation.x = -0.75;
    }

    // 頭頂懸浮名牌
    const tag = createNameTagSprite(cfg.name, cfg.role, cfg.tagColor);
    tag.position.set(0, torsoBaseY + 0.86, 0);
    root.add(tag);

    // 點擊互動碰撞盒
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 1.85, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.92;
    hit.userData = {
      interactType: 'character',
      charId: cfg.id,
      label: `${cfg.name}（${cfg.role}）`,
      hint: `點擊與【${cfg.name}】對話，聽取當前元素的實驗與理論解析`
    };
    root.add(hit);
    this.interactables.push(hit);

    this.group.add(root);

    const charRecord = {
      ...cfg,
      root,
      bodyPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      baseRightArmX: rightArmPivot.rotation.x,
      waveTimer: 0,
      walkDir: 1
    };
    this.characters.push(charRecord);
    return charRecord;
  }

  buildAllCharacters() {
    // 1. 林老師：在講台與立體週期表牆前巡視講解
    this.createArticulatedPerson({
      id: 'teacher_lin',
      name: '林老師',
      role: '化學專任教師',
      tagColor: '#38bdf8',
      position: new THREE.Vector3(-3.2, 0, -5.55),
      rotY: 0.2,
      coatColor: 0xf8fafc,
      shirtColor: 0x1d4ed8,
      pantsColor: 0x1e293b,
      hairColor: 0x1f2937,
      isTeacher: true,
      patrolMinX: -4.6,
      patrolMaxX: -0.2,
      prop: 'pointer',
      pitch: 310
    });

    // 2. 學生小宇：左前實驗桌本生燈旁觀察焰色與反應
    this.createArticulatedPerson({
      id: 'student_yu',
      name: '小宇',
      role: '焰色反應實驗員',
      tagColor: '#fb923c',
      position: new THREE.Vector3(-5.15, 0, 0.72),
      rotY: 2.55,
      coatColor: 0xe2e8f0,
      shirtColor: 0x0ea5e9,
      pantsColor: 0x334155,
      hairColor: 0x27272a,
      prop: 'clipboard',
      pitch: 390
    });

    // 3. 學生小晴：坐在左後實驗桌操作數位平板分析週期律
    this.createArticulatedPerson({
      id: 'student_qing',
      name: '小晴',
      role: '光譜與電子組態分析員',
      tagColor: '#f472b6',
      position: new THREE.Vector3(-3.55, 0, 4.68),
      rotY: Math.PI,
      coatColor: 0xf1f5f9,
      shirtColor: 0xec4899,
      pantsColor: 0x1e3a8a,
      hairColor: 0x3f2314,
      ponytail: true,
      seated: true,
      pitch: 470
    });

    // 4. 學生阿哲：站在後方單質標本展示櫃旁持放大鏡觀察
    this.createArticulatedPerson({
      id: 'student_zhe',
      name: '阿哲',
      role: '元素礦物標本觀察員',
      tagColor: '#4ade80',
      position: new THREE.Vector3(1.55, 0, 6.05),
      rotY: -0.35,
      coatColor: 0xe2e8f0,
      shirtColor: 0x10b981,
      pantsColor: 0x1e293b,
      hairColor: 0x18181b,
      prop: 'magnifier',
      pitch: 350
    });
  }

  interactWithCharacter(charId, element, tempK, cameraPos) {
    const ch = this.characters.find((c) => c.id === charId);
    if (!ch) return null;

    // 觸發揮手打招呼動畫與轉向鏡頭（坐姿僅轉頭與揮手）
    ch.waveTimer = 3.2;
    if (!ch.seated && cameraPos) {
      const dx = cameraPos.x - ch.root.position.x;
      const dz = cameraPos.z - ch.root.position.z;
      ch.root.rotation.y = Math.atan2(dx, dz);
    }

    this.audio.playCharacterGreeting(ch.pitch);

    const stateZh = getStateLabelZh(getElementStateAtTemp(element, tempK));
    let dialogue = '';

    if (charId === 'teacher_lin') {
      dialogue = `同學你好！我們目前在週期表與全息投影儀展示的是第 ${element.z} 號元素【${element.nameZh}（${element.symbol}）】，屬於「${element.categoryName}」。${element.desc}`;
    } else if (charId === 'student_yu') {
      if (element.flame) {
        dialogue = `快看我桌上的本生燈！【${element.nameZh}（${element.symbol}）】受熱激發躍遷時，火焰已經變成超明顯的「${element.flame.label}」了！點擊本生燈還可以控制開關喔！`;
      } else if (element.radioactive) {
        dialogue = `哇！你選到了具放射性的【${element.nameZh}（${element.symbol}）】！聽到東牆蓋革計數器咔嗒作響了嗎？這類元素可不能直接拿來燒焰色，要在屏蔽通風環境下研究！`;
      } else {
        dialogue = `我正在紀錄實驗數據：【${element.nameZh}（${element.symbol}）】沒有明顯可見光焰色，你可以試著點選週期表第 1、2 族的鋰（Li）、鈉（Na）、鉀（K）、鍶（Sr）或銅（Cu）看看絢麗焰色！`;
      }
    } else if (charId === 'student_qing') {
      const valence = element.shells[element.shells.length - 1];
      dialogue = `我從平板終端機算出【${element.nameZh}（${element.symbol}）】共有 ${element.shells.length} 個電子殼層（排布：${element.shells.join('-')}），最外層有 ${valence} 顆電子，電負度為 ${element.eneg ?? '未定義'}。抬頭看講台的全息原子儀就能數出每一層電子喔！`;
    } else {
      dialogue = `我在對照單質標本櫃的資料：在目前教室設定溫度 ${tempK} K（${Math.round(tempK - 273.15)}°C）下，【${element.nameZh}（${element.symbol}）】呈現「${stateZh}」，原子量為 ${element.mass} u！試著拉動溫度滑桿觀察週期表物態變化吧！`;
    }

    return {
      speaker: `${ch.name}（${ch.role}）`,
      color: ch.tagColor,
      text: dialogue,
      focusPos: ch.root.position.clone().add(new THREE.Vector3(0, 1.35, 0))
    };
  }

  update(dt, elapsed) {
    this.characters.forEach((ch, idx) => {
      // 自然呼吸起伏
      ch.bodyPivot.position.y = Math.sin(elapsed * 2.2 + idx) * 0.012;

      // 揮手與講解動作
      if (ch.waveTimer > 0) {
        ch.waveTimer = Math.max(0, ch.waveTimer - dt);
        ch.rightArmPivot.rotation.x = -2.35 + Math.sin(elapsed * 12) * 0.32;
        ch.rightArmPivot.rotation.z = -0.25 + Math.cos(elapsed * 12) * 0.22;
        ch.headPivot.rotation.y = Math.sin(elapsed * 4) * 0.15;
      } else {
        ch.rightArmPivot.rotation.x += (ch.baseRightArmX - ch.rightArmPivot.rotation.x) * Math.min(1, dt * 6);
        ch.rightArmPivot.rotation.z += (0 - ch.rightArmPivot.rotation.z) * Math.min(1, dt * 6);

        // 林老師未處於對話狀態時，在週期表與講台前緩慢巡視走動
        if (ch.isTeacher) {
          const walkSpeed = 0.55;
          ch.root.position.x += ch.walkDir * walkSpeed * dt;
          ch.root.rotation.y = ch.walkDir > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
          ch.leftLegPivot.rotation.x = Math.sin(elapsed * 4.5) * 0.28;
          ch.rightLegPivot.rotation.x = -Math.sin(elapsed * 4.5) * 0.28;
          ch.leftArmPivot.rotation.x = -Math.sin(elapsed * 4.5) * 0.2;

          if (ch.root.position.x > ch.patrolMaxX) ch.walkDir = -1;
          if (ch.root.position.x < ch.patrolMinX) ch.walkDir = 1;
        } else {
          // 學生平時自然微轉頭觀察實驗與打字動作
          ch.headPivot.rotation.y = Math.sin(elapsed * 1.1 + idx * 2) * 0.22;
          if (ch.seated) {
            ch.leftArmPivot.rotation.x = -0.75 + Math.sin(elapsed * 6) * 0.06;
            ch.rightArmPivot.rotation.x = -0.75 + Math.cos(elapsed * 6) * 0.06;
          }
        }
      }
    });
  }
}
