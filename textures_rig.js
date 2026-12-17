    function build3DTelescopeModel() {
      laptopScreenMesh = null;
      while (scopeRig.children.length > 0) scopeRig.remove(scopeRig.children[0]);
      if (typeof scopeGroundLight !== 'undefined' && typeof warmRimLight !== 'undefined') scopeRig.add(scopeGroundLight, warmRimLight);
      const sc = getScope();
      const ep = getEp();
      const tripod = (typeof getTripod === 'function') ? getTripod() : { tier: 1, full360: false };

      const metalDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
      const metalSilver = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
      const metalOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.65 });
      const tubeColors = {
        binoc: 0x334155,
        f30070m: 0xcbd5e1,
        ref70: 0xf1f5f9,
        ref90: 0xe2e8f0,
        newt130: 0x0f766e,
        newt150: 0x1e3a8a,
        mak127: 0x020617,
        dob250: 0xf8fafc,
        dob600: 0xf1f5f9,
        astro350: 0x1e293b,
        rc500: 0x27272a,
        rc800: 0x18181b,
        admin_hyper: 0x0f172a
      };
      const isCarbonScope = (sc.id === 'mak127' || sc.id === 'astro350' || sc.id === 'rc500' || sc.id === 'rc800' || sc.id === 'admin_hyper');
      if (!window._carbonTubeTex) {
        const cc = document.createElement('canvas'); cc.width = 256; cc.height = 256;
        const cg = cc.getContext('2d');
        cg.fillStyle = '#d4d8e0'; cg.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 8) {
          for (let x = 0; x < 256; x += 8) {
            const alt = ((x + y) / 8) % 2 === 0;
            cg.fillStyle = alt ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.28)';
            cg.fillRect(x, y, 4, 4);
            cg.fillRect(x + 4, y + 4, 4, 4);
          }
        }
        const ct = new THREE.CanvasTexture(cc);
        ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
        ct.repeat.set(6, 4);
        window._carbonTubeTex = ct;
      }
      if (!window._enamelTubeTex) {
        const ec = document.createElement('canvas'); ec.width = 256; ec.height = 256;
        const eg = ec.getContext('2d');
        eg.fillStyle = '#f8fafc'; eg.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 2) {
          eg.fillStyle = (y % 4 === 0) ? 'rgba(15,23,42,0.035)' : 'rgba(255,255,255,0.04)';
          eg.fillRect(0, y, 256, 1);
        }
        eg.fillStyle = 'rgba(15,23,42,0.12)';
        eg.fillRect(0, 126, 256, 3);
        const et = new THREE.CanvasTexture(ec);
        et.wrapS = et.wrapT = THREE.RepeatWrapping;
        window._enamelTubeTex = et;
      }
      const tubeMat = new THREE.MeshStandardMaterial({
        color: tubeColors[sc.id] || 0x94a3b8,
        map: isCarbonScope ? window._carbonTubeTex : window._enamelTubeTex,
        bumpMap: isCarbonScope ? window._carbonTubeTex : window._enamelTubeTex,
        bumpScale: isCarbonScope ? 0.008 : 0.003,
        roughness: isCarbonScope ? 0.28 : 0.26,
        metalness: isCarbonScope ? 0.56 : 0.42
      });

      const isOrbitRig = (typeof getLocation === 'function' && getLocation().id === 'orbit');
      const isDob = !isOrbitRig && (sc.id === 'dob250' || sc.id === 'dob600') && tripod.tier < 5;
      const isOmni = !!tripod.full360;
      const isPier = !isOrbitRig && tripod.tier === 5 && !isOmni;
      const mountWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.18 });
      const mountGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.32, metalness: 0.45 });
      if (isOrbitRig) {
        // Space-grade bolted orbital gimbal pedestal with gold Kapton MLI sleeve & passive radiator fins
        const orbGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.90, emissive: 0x451a03, emissiveIntensity: 0.10 });
        const orbTiMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.30, metalness: 0.85 });
        const orbFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.35, 0.08, 8), orbTiMat);
        orbFlange.position.y = 0.04;
        const orbGoldRing = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.28, 16), orbGoldMat);
        orbGoldRing.position.y = 0.21;
        const orbCol = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.64, 20), orbTiMat);
        orbCol.position.y = 0.64;
        for (let fi = 0; fi < 4; fi++) {
          const fa = (fi * Math.PI) / 2 + Math.PI / 4;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.36, 0.11), metalSilver);
          fin.position.set(Math.cos(fa) * 0.18, 0.62, Math.sin(fa) * 0.18);
          fin.rotation.y = -fa;
          scopeRig.add(fin);
        }
        scopeRig.add(orbFlange, orbGoldRing, orbCol);
      } else if (isDob) {
        const dobWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b1c0a, roughness: 0.78 });
        const dobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.78, 24), dobWoodMat);
        dobBase.position.y = 0.39;
        const dobGroundBoard = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.035, 24), metalDark);
        dobGroundBoard.position.y = 0.018;
        [-0.24, 0.24].forEach(dx => {
          const sideCheek = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.44, 0.36), dobWoodMat);
          sideCheek.position.set(dx, 0.78, 0);
          const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.036, 20), metalDark);
          trunnion.rotation.z = Math.PI / 2;
          trunnion.position.set(dx * 0.92, 0.94, 0);
          scopeRig.add(sideCheek, trunnion);
        });
        scopeRig.add(dobBase, dobGroundBoard);
      } else if (isPier) {
        // Heavy observatory pier (Tier 5 EQ-6R)
        const pierMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.82 });
        const pierFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.08, 24), metalDark);
        pierFoot.position.y = 0.04;
        const pierCol = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.90, 24), pierMat);
        pierCol.position.y = 0.50;
        scopeRig.add(pierFoot, pierCol);
      } else {
        // Detailed two-section tripod legs scaled by tripod tier (T1 light -> T4 HEQ-5 -> T6 heavy steel EQ-360°)
        const legScale = isOmni ? 1.48 : (0.68 + tripod.tier * 0.14);
        const legMat = tripod.tier === 1 ? new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.55 }) : metalSilver;
        if (tripod.tier >= 2) {
          const trayY = 0.50;
          const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.016, 20), metalDark);
          tray.position.y = trayY;
          const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.008, 8, 20), metalSilver);
          trayRim.rotation.x = Math.PI / 2;
          trayRim.position.y = trayY + 0.008;
          scopeRig.add(tray, trayRim);
          [[-0.06, 0.02, metalOrange], [0.05, 0.03, metalSilver], [0.0, -0.06, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.7 })]].forEach(([ox, oz, ringM]) => {
            const epSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 12), metalSilver);
            epSkirt.position.set(ox, trayY + 0.018, oz);
            const epBody = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.018, 0.034, 12), metalDark);
            epBody.position.set(ox, trayY + 0.044, oz);
            const epAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.007, 12), ringM);
            epAccent.position.set(ox, trayY + 0.054, oz);
            scopeRig.add(epSkirt, epBody, epAccent);
          });
        }
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.45;
          const legPivot = new THREE.Group();
          legPivot.position.set(0, 0.96, 0);
          legPivot.rotation.y = -a;
          const legGroup = new THREE.Group();
          legGroup.rotation.z = -0.30;
          const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.020 * legScale, 0.018 * legScale, 0.52, 10), legMat);
          upper.position.y = -0.26;
          const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * legScale, 0.025 * legScale, 0.055, 10), metalDark);
          clamp.position.y = -0.52;
          const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * legScale, 0.011 * legScale, 0.52, 10), legMat);
          lower.position.y = -0.76;
          const rubberFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * legScale, 0.024 * legScale, 0.036, 10), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }));
          rubberFoot.position.y = -1.02;
          const legLever = new THREE.Mesh(new THREE.BoxGeometry(0.018 * legScale, 0.032, 0.022), metalOrange);
          legLever.position.set(0.022 * legScale, -0.52, 0);
          legGroup.add(upper, clamp, lower, rubberFoot, legLever);
          legPivot.add(legGroup);
          scopeRig.add(legPivot);
          if (tripod.tier >= 2) {
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 8), metalDark);
            strut.position.set(Math.cos(a) * 0.075, 0.50, Math.sin(a) * 0.075);
            strut.rotation.y = -a;
            strut.rotation.z = Math.PI / 2;
            scopeRig.add(strut);
          }
        }
      }

      // Mount head & counterweights (EQ-3+ / Sky-Watcher white-green GEM on Tier 6 EQ-360°; rotates with scope)
      const headMat = (isOmni || tripod.tier >= 4) ? mountWhite : metalDark;
      const mountBase = new THREE.Mesh(new THREE.CylinderGeometry(isOmni ? 0.105 : 0.085, isOmni ? 0.115 : 0.10, 0.12, 20), isOmni ? metalDark : headMat);
      mountBase.position.y = isDob ? 0.84 : 0.98;
      scopeRig.add(mountBase);

      window.scopeMountHeadPivot = new THREE.Group();
      scopeRig.add(window.scopeMountHeadPivot);

      if (!isDob && tripod.tier >= 3) {
        const raHousing = new THREE.Mesh(new THREE.CylinderGeometry(isOmni ? 0.062 : 0.052, isOmni ? 0.062 : 0.052, isOmni ? 0.23 : 0.20, 18), headMat);
        raHousing.position.set(0, 1.09, 0);
        raHousing.rotation.x = 0.68;
        window.scopeMountHeadPivot.add(raHousing);

        if (isOmni) {
          const decHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.19, 18), mountWhite);
          decHousing.position.set(0, 1.13, 0.02);
          decHousing.rotation.z = Math.PI / 2;
          const greenRing1 = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.016, 18), mountGreen);
          greenRing1.position.set(0, 1.09, 0.04);
          greenRing1.rotation.x = 0.68;
          const greenRing2 = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.015, 18), mountGreen);
          greenRing2.position.set(0.05, 1.13, 0.02);
          greenRing2.rotation.z = Math.PI / 2;
          [-0.08, 0.08].forEach(kx => {
            const clutchKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.032, 12), metalDark);
            clutchKnob.position.set(kx, 1.03, 0.07);
            clutchKnob.rotation.x = 0.68;
            window.scopeMountHeadPivot.add(clutchKnob);
          });
          window.scopeMountHeadPivot.add(decHousing, greenRing1, greenRing2);
        }

        const cwGroup = new THREE.Group();
        cwGroup.position.set(0, 1.09, 0);
        cwGroup.rotation.z = 2.48;
        const cwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, isOmni ? 0.48 : 0.42, 10), metalSilver);
        cwRod.position.y = isOmni ? 0.24 : 0.21;
        cwGroup.add(cwRod);
        const weights = isOmni ? [0.22, 0.30, 0.38] : (tripod.tier >= 4 ? [0.24, 0.31, 0.38] : [0.28]);
        const cwMat = (isOmni || tripod.tier >= 4) ? mountWhite : metalDark;
        weights.forEach(wy => {
          const cwWeight = new THREE.Mesh(new THREE.CylinderGeometry(isOmni ? 0.062 : 0.052, isOmni ? 0.062 : 0.052, isOmni ? 0.054 : 0.045, 20), cwMat);
          cwWeight.position.y = wy;
          cwGroup.add(cwWeight);
        });
        const cwCap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 12), metalOrange);
        cwCap.position.y = isOmni ? 0.48 : 0.42;
        cwGroup.add(cwCap);
        const polarHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.045, 14), metalDark);
        polarHousing.position.set(0, 1.01, -0.078);
        polarHousing.rotation.x = 0.68;
        const polarCap = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
        polarCap.position.set(0, 0.992, -0.095);
        polarCap.rotation.x = Math.PI - 0.68;
        const latBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.065, 10), metalSilver);
        latBolt.position.set(0, 0.99, 0.078);
        latBolt.rotation.x = -0.55;
        const latKnob = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.010, 0.010), metalDark);
        latKnob.position.set(0, 0.972, 0.096);
        const latScale = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 16, 1, false, 0, Math.PI), metalSilver);
        latScale.rotation.z = Math.PI / 2;
        latScale.position.set(0.056, 1.03, 0);
        const bubbleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 12), metalDark);
        bubbleRing.position.set(-0.048, 1.03, 0.042);
        const bubbleGlass = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        bubbleGlass.rotation.x = -Math.PI / 2;
        bubbleGlass.position.set(-0.048, 1.034, 0.042);
        window.scopeMountHeadPivot.add(cwGroup, polarHousing, polarCap, latBolt, latKnob, latScale, bubbleRing, bubbleGlass);
      }

      const tRadius = Math.min(0.155, 0.040 + (sc.aperture / 380) * 0.085);
      const tLen = Math.min(1.22, 0.36 + (sc.focal / 1800) * 0.64);

      scopeTubePivot = new THREE.Group();
      scopeTubePivot.position.y = (isDob ? 0.90 : (tripod.tier >= 3 ? 1.21 : 1.07)) + tRadius + 0.024;
      scopeRig.add(scopeTubePivot);
      const isBinoc = (sc.id === 'binoc');
      const isMak = (sc.id === 'mak127');
      const isTruss = (sc.id === 'dob600' || sc.id === 'rc500' || sc.id === 'rc800' || sc.id === 'admin_hyper');
      const isReflector = (sc.id === 'newt130' || sc.id === 'newt150' || isDob || sc.id === 'dob600' || sc.id === 'rc500' || sc.id === 'rc800' || sc.id === 'admin_hyper');
      const isNewt = (sc.id === 'newt130' || sc.id === 'newt150' || isDob || sc.id === 'dob600');
      const accentColorMap = {
        binoc: 0x38bdf8, f30070m: 0x38bdf8, ref70: 0xf59e0b, ref90: 0xe11d48,
        newt130: 0x14b8a6, newt150: 0x3b82f6, mak127: 0xf97316,
        dob250: 0x94a3b8, dob600: 0xf59e0b, astro350: 0x38bdf8,
        rc500: 0xf59e0b, rc800: 0xe11d48, admin_hyper: 0x22d3ee
      };
      const accentMat = new THREE.MeshStandardMaterial({ color: accentColorMap[sc.id] || 0xf97316, roughness: 0.25, metalness: 0.78 });
      const baffleMat = new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.96, metalness: 0.05 });

      if (isBinoc) {
        // Real Twin-Barrel 10x50 Binoculars on L-bracket tripod adapter
        const bMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 });
        const bLensMat = new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x10b981, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.88, side: THREE.DoubleSide });
        const lAdapter = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.065, 0.032), metalDark);
        lAdapter.position.set(0, -0.025, 0);
        const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 12), metalDark);
        bridge.rotation.z = Math.PI / 2;
        const focusWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 14), metalSilver);
        focusWheel.rotation.x = Math.PI / 2;
        focusWheel.position.set(0, 0.005, 0.02);
        scopeTubePivot.add(lAdapter, bridge, focusWheel);
        [-0.038, 0.038].forEach(bx => {
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.19, 18), bMat);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.set(bx, 0, -0.01);
          const prismHousing = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.065), bMat);
          prismHousing.position.set(bx * 0.85, 0, 0.05);
          const objRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 8, 18), accentMat);
          objRing.position.set(bx, 0, -0.105);
          const objLens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), bLensMat);
          objLens.rotation.y = Math.PI;
          objLens.position.set(bx, 0, -0.104);
          const eyecup = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.024, 14), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }));
          eyecup.rotation.x = Math.PI / 2;
          eyecup.position.set(bx * 0.72, 0, 0.11);
          scopeTubePivot.add(barrel, prismHousing, objRing, objLens, eyecup);
        });
      } else if (isTruss) {
        // Open Truss-Tube Observatory / Giant Truss Dobsonians (dob600, rc500, rc800, admin_hyper)
        const rearCageLen = tLen * 0.24;
        const frontCageLen = tLen * 0.18;
        const rearCage = new THREE.Mesh(new THREE.CylinderGeometry(tRadius, tRadius, rearCageLen, 32, 1, true), tubeMat);
        rearCage.rotation.x = Math.PI / 2;
        rearCage.position.z = tLen * 0.5 - rearCageLen * 0.5;
        const rearInner = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.96, tRadius * 0.96, rearCageLen, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x030508, roughness: 0.98, side: THREE.BackSide }));
        rearInner.rotation.x = Math.PI / 2;
        rearInner.position.z = rearCage.position.z;
        const frontCage = new THREE.Mesh(new THREE.CylinderGeometry(tRadius, tRadius, frontCageLen, 32, 1, true), tubeMat);
        frontCage.rotation.x = Math.PI / 2;
        frontCage.position.z = -tLen * 0.5 + frontCageLen * 0.5;
        const frontInner = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.96, tRadius * 0.96, frontCageLen, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x030508, roughness: 0.98, side: THREE.BackSide }));
        frontInner.rotation.x = Math.PI / 2;
        frontInner.position.z = frontCage.position.z;
        const rearSeal = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.96, 28), new THREE.MeshStandardMaterial({ color: 0x020306, roughness: 0.98, side: THREE.DoubleSide }));
        rearSeal.position.z = tLen * 0.48;
        scopeTubePivot.add(rearCage, rearInner, frontCage, frontInner, rearSeal);

        // 8 Carbon/Aluminum Truss Struts connecting rear mirror box to upper cage
        const zA = rearCage.position.z - rearCageLen * 0.45;
        const zB = frontCage.position.z + frontCageLen * 0.45;
        const trussMat = new THREE.MeshStandardMaterial({ color: sc.id === 'dob600' ? 0x1e293b : 0x0f172a, roughness: 0.35, metalness: 0.72 });
        for (let t = 0; t < 8; t++) {
          const a1 = (Math.floor(t / 2) / 4) * Math.PI * 2 + 0.38;
          const a2 = a1 + (t % 2 === 0 ? 0.36 : -0.36);
          const p1 = new THREE.Vector3(Math.cos(a1) * tRadius * 0.96, Math.sin(a1) * tRadius * 0.96, zA);
          const p2 = new THREE.Vector3(Math.cos(a2) * tRadius * 0.96, Math.sin(a2) * tRadius * 0.96, zB);
          const dist = p1.distanceTo(p2);
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, dist, 8), trussMat);
          strut.position.copy(p1).add(p2).multiplyScalar(0.5);
          strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
          scopeTubePivot.add(strut);
        }
        // Admin Hyper Laser Guide Star Projector
        if (sc.id === 'admin_hyper') {
          const lgsBox = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.09), metalDark);
          lgsBox.position.set(tRadius + 0.024, 0, -tLen * 0.32);
          const lgsLens = new THREE.Mesh(new THREE.CircleGeometry(0.009, 10), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
          lgsLens.rotation.y = Math.PI;
          lgsLens.position.set(tRadius + 0.024, 0, -tLen * 0.32 - 0.046);
          scopeTubePivot.add(lgsBox, lgsLens);
        }
      } else {
        // Hollow open-ended optical tube + matte black velvet interior + internal light-baffle rings
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(tRadius, tRadius, tLen, 48, 1, true), tubeMat);
        tube.rotation.x = Math.PI / 2;
        const innerTube = new THREE.Mesh(
          new THREE.CylinderGeometry(tRadius * 0.96, tRadius * 0.96, tLen * 0.99, 48, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x030508, roughness: 0.98, metalness: 0.02, side: THREE.BackSide })
        );
        innerTube.rotation.x = Math.PI / 2;
        [-0.36, -0.22, -0.08, 0.06, 0.20, 0.34].forEach(frac => {
          const baf = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 0.925, 0.0045, 6, 28), baffleMat);
          baf.position.z = tLen * frac;
          scopeTubePivot.add(baf);
        });
        const rearSeal = new THREE.Mesh(
          new THREE.CircleGeometry(tRadius * 0.96, 28),
          new THREE.MeshStandardMaterial({ color: 0x020306, roughness: 0.98, side: THREE.DoubleSide })
        );
        rearSeal.position.z = tLen * 0.46;
        const rearFlange = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.02, Math.max(0.005, tRadius * 0.018), 10, 32), metalDark);
        rearFlange.position.z = tLen * 0.495;
        scopeTubePivot.add(tube, innerTube, rearSeal, rearFlange);
        if (isReflector) {
          for (let colI = 0; colI < 3; colI++) {
            const ca = (colI / 3) * Math.PI * 2 + 0.35;
            const colKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 10), metalSilver);
            colKnob.rotation.x = Math.PI / 2;
            colKnob.position.set(Math.cos(ca) * tRadius * 0.62, Math.sin(ca) * tRadius * 0.62, tLen * 0.506);
            const colLock = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.018, 8), accentMat);
            colLock.rotation.x = Math.PI / 2;
            colLock.position.set(Math.cos(ca + 0.25) * tRadius * 0.62, Math.sin(ca + 0.25) * tRadius * 0.62, tLen * 0.504);
            scopeTubePivot.add(colKnob, colLock);
          }
          if (sc.aperture >= 200) {
            const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.26, tRadius * 0.26, 0.016, 16), metalDark);
            fanHub.rotation.x = Math.PI / 2;
            fanHub.position.z = tLen * 0.505;
            const fanRing = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 0.26, 0.004, 8, 20), metalSilver);
            fanRing.position.z = tLen * 0.514;
            scopeTubePivot.add(fanHub, fanRing);
          }
        }
      }

      if (!isBinoc) {
        // Anodized CNC tube rings with top hinge bolts + dovetail rail
        const ringZs = sc.id === 'astro350' ? [-tLen * 0.26, 0, tLen * 0.26] : (isTruss ? [-tLen * 0.40, tLen * 0.38] : [-tLen * 0.20, tLen * 0.20]);
        ringZs.forEach(zPos => {
          const ringClamp = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 1.06, tRadius * 1.06, 0.026, 24, 1, true), metalSilver);
          ringClamp.rotation.x = Math.PI / 2;
          ringClamp.position.z = zPos;
          const ringBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.020, 8), accentMat);
          ringBolt.position.set(tRadius * 1.04, 0.015, zPos);
          scopeTubePivot.add(ringClamp, ringBolt);
        });
        // Decorative anodized accent stripe ring near front cell
        const stripeRing = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.015, 0.004, 8, 36), accentMat);
        stripeRing.position.z = -tLen * 0.41;
        scopeTubePivot.add(stripeRing);

        const dovetail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, tLen * 0.46), accentMat);
        dovetail.position.set(0, -tRadius - 0.01, 0);
        scopeTubePivot.add(dovetail);

        // Top carry handle / accessory rail + brass dovetail locking knobs
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, tLen * 0.44), metalDark);
        topRail.position.set(0, tRadius + 0.032, 0);
        scopeTubePivot.add(topRail);
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.11), metalDark);
        saddle.position.set(0, -tRadius - 0.022, 0);
        scopeTubePivot.add(saddle);

        // Dew Heater Strap around front OTA for Tier 3+ or Carbon/Mak/Astrograph models
        if (tripod.tier >= 3 || isCarbonScope || sc.id === 'ref90') {
          const dewStrap = new THREE.Mesh(
            new THREE.CylinderGeometry(tRadius * 1.022, tRadius * 1.022, 0.028, 28, 1, true),
            new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 })
          );
          dewStrap.rotation.x = Math.PI / 2;
          dewStrap.position.z = -tLen * 0.46;
          const strapTrim = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.024, 0.0025, 6, 28), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
          strapTrim.position.z = -tLen * 0.448;
          scopeTubePivot.add(dewStrap, strapTrim);
        }

        // Mini 32mm Guide Scope + red anodized guide camera on top rail for Tier 3+ or GoTo/Laptop rigs
        if (tripod.tier >= 3 || ownedOptics.includes('laptop') || (ownedOptics.includes('goto_mount') && sc.tier >= 3)) {
          const gY = tRadius + 0.070;
          const gTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 14), metalDark);
          gTube.rotation.x = Math.PI / 2;
          gTube.position.set(0, gY, -0.02);
          const gDew = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.017, 0.045, 14), metalSilver);
          gDew.rotation.x = Math.PI / 2;
          gDew.position.set(0, gY, -0.11);
          const gLens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x10b981, emissiveIntensity: 0.45, metalness: 0.9, roughness: 0.1 }));
          gLens.rotation.y = Math.PI;
          gLens.position.set(0, gY, -0.133);
          const gCam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.042, 14), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.28, metalness: 0.72 }));
          gCam.rotation.x = Math.PI / 2;
          gCam.position.set(0, gY, 0.075);
          [-0.06, 0.02].forEach(gz => {
            const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 8, 16), metalSilver);
            gRing.position.set(0, gY, gz);
            const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.028, 8), metalDark);
            gPost.position.set(0, tRadius + 0.048, gz);
            scopeTubePivot.add(gRing, gPost);
          });
          scopeTubePivot.add(gTube, gDew, gLens, gCam);
        }
        ringZs.slice(0, 2).forEach(rz => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.028, 8), metalSilver);
          post.position.set(0, tRadius + 0.016, rz * 0.8);
          scopeTubePivot.add(post);
        });
        const brassKnobMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
        [-0.08, 0.08].forEach(kz => {
          const lockKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.032, 10), brassKnobMat);
          lockKnob.rotation.z = Math.PI / 2;
          lockKnob.position.set(0.036, -tRadius - 0.01, kz);
          scopeTubePivot.add(lockKnob);
        });

        // Realistic Dew Shield (Бленда) with double-walled thickness, machined rounded front lip & exterior anodized trim
        const dewLen = isMak ? tLen * 0.14 : tLen * 0.22;
        const dewZ = -tLen * 0.5 - dewLen * 0.45;
        const dewFrontZ = -tLen * 0.5 - dewLen * 0.95;
        const dewOuterMat = new THREE.MeshStandardMaterial({ color: (sc.id === 'ref70' || sc.id === 'ref90' || sc.id === 'dob250') ? 0xf1f5f9 : 0x162032, roughness: 0.34, metalness: 0.52 });
        const dewInnerMat = new THREE.MeshStandardMaterial({ color: 0x03050a, roughness: 0.96, metalness: 0.04, side: THREE.BackSide });
        const dewShield = new THREE.Mesh(
          new THREE.CylinderGeometry(tRadius * 1.055, tRadius * 1.025, dewLen, 48, 1, true),
          dewOuterMat
        );
        dewShield.rotation.x = Math.PI / 2;
        dewShield.position.z = dewZ;
        const dewInner = new THREE.Mesh(
          new THREE.CylinderGeometry(tRadius * 1.002, tRadius * 0.985, dewLen, 48, 1, true),
          dewInnerMat
        );
        dewInner.rotation.x = Math.PI / 2;
        dewInner.position.z = dewZ;
        const dewLipMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.80 });
        const dewFrontLip = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.028, Math.max(0.008, tRadius * 0.026), 14, 48), dewLipMat);
        dewFrontLip.position.z = dewFrontZ;
        const dewFrontWall = new THREE.Mesh(new THREE.RingGeometry(tRadius * 1.002, tRadius * 1.055, 48), dewLipMat);
        dewFrontWall.position.z = dewFrontZ;
        dewFrontWall.rotation.y = Math.PI;
        scopeTubePivot.add(dewShield, dewInner, dewFrontLip, dewFrontWall);

        const frontRing = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.032, Math.max(0.006, tRadius * 0.018), 12, 48), accentMat);
        frontRing.position.z = -tLen * 0.5;
        scopeTubePivot.add(frontRing);

        if (isReflector) {
          // Real recessed Primary Parabolic Mirror at the back of the open tube
          if (!window._primaryMirrorTex) {
            const mc = document.createElement('canvas'); mc.width = 256; mc.height = 256;
            const mg = mc.getContext('2d');
            const g = mg.createRadialGradient(128, 128, 8, 128, 128, 126);
            g.addColorStop(0, '#94a3b8');
            g.addColorStop(0.35, '#cbd5e1');
            g.addColorStop(0.75, '#475569');
            g.addColorStop(1, '#1e293b');
            mg.fillStyle = g; mg.fillRect(0, 0, 256, 256);
            mg.fillStyle = 'rgba(186,230,253,0.35)';
            for (let s = 0; s < 28; s++) {
              mg.beginPath(); mg.arc((s * 53) % 220 + 18, (s * 97) % 220 + 18, 1.4, 0, Math.PI * 2); mg.fill();
            }
            mg.strokeStyle = 'rgba(255,255,255,0.85)'; mg.lineWidth = 3;
            mg.beginPath(); mg.arc(128, 128, 11, 0, Math.PI * 2); mg.stroke();
            window._primaryMirrorTex = new THREE.CanvasTexture(mc);
          }
          const mirrorMat = new THREE.MeshStandardMaterial({
            map: window._primaryMirrorTex,
            emissive: 0xcbd5e1,
            emissiveMap: window._primaryMirrorTex,
            emissiveIntensity: 0.48,
            roughness: 0.06,
            metalness: 0.85,
            side: THREE.DoubleSide
          });
          const primaryMirror = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.90, 28), mirrorMat);
          primaryMirror.rotation.y = Math.PI;
          primaryMirror.position.z = tLen * 0.44;
          scopeTubePivot.add(primaryMirror);

          for (let c = 0; c < 3; c++) {
            const ca = (c / 3) * Math.PI * 2 + 0.4;
            const clip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.012), metalDark);
            clip.position.set(Math.cos(ca) * tRadius * 0.88, Math.sin(ca) * tRadius * 0.88, tLen * 0.432);
            scopeTubePivot.add(clip);
          }

          const spiderMat = new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.5 });
          const v1 = new THREE.Mesh(new THREE.BoxGeometry(tRadius * 1.88, 0.0035, 0.018), spiderMat);
          const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.0035, tRadius * 1.88, 0.018), spiderMat);
          const secZ = isNewt ? (-tLen * 0.34) : (-tLen * 0.38);
          v1.position.z = v2.position.z = secZ;
          scopeTubePivot.add(v1, v2);

          if (isNewt) {
            const secHolder = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.21, tRadius * 0.21, 0.022, 16), metalDark);
            secHolder.rotation.x = Math.PI / 2;
            secHolder.position.z = secZ;
            const secFace = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.19, 16), mirrorMat);
            secFace.position.set(-0.004, 0, secZ + 0.012);
            secFace.rotation.y = -Math.PI / 4;
            scopeTubePivot.add(secHolder, secFace);
          } else {
            const casBaffle = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.12, tRadius * 0.18, tLen * 0.28, 16), baffleMat);
            casBaffle.rotation.x = Math.PI / 2;
            casBaffle.position.z = tLen * 0.30;
            const sec = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.25, tRadius * 0.27, 0.032, 18), metalDark);
            sec.rotation.x = Math.PI / 2;
            sec.position.z = secZ;
            scopeTubePivot.add(casBaffle, sec);
          }
        } else {
          // Multi-coated Refractor / Maksutov Corrector Objective Lens
          if (!window._refractorLensTex) {
            const lc = document.createElement('canvas'); lc.width = 256; lc.height = 256;
            const lg = lc.getContext('2d');
            const g = lg.createRadialGradient(96, 92, 10, 128, 128, 126);
            g.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
            g.addColorStop(0.35, 'rgba(16, 185, 129, 0.45)');
            g.addColorStop(0.70, 'rgba(99, 102, 241, 0.45)');
            g.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
            lg.fillStyle = g; lg.fillRect(0, 0, 256, 256);
            lg.strokeStyle = 'rgba(255,255,255,0.28)'; lg.lineWidth = 4;
            lg.beginPath(); lg.arc(128, 128, 106, -0.9, -0.2); lg.stroke();
            window._refractorLensTex = new THREE.CanvasTexture(lc);
          }
          const frontGlassMat = new THREE.MeshStandardMaterial({
            map: window._refractorLensTex,
            emissiveMap: window._refractorLensTex,
            color: isMak ? 0x1e1b4b : 0x065f46,
            emissive: isMak ? 0x6366f1 : 0x10b981,
            emissiveIntensity: 0.55,
            roughness: 0.05,
            metalness: 0.82,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide
          });
          const innerGlassMat = new THREE.MeshStandardMaterial({
            color: 0x312e81,
            emissive: 0x4f46e5,
            emissiveIntensity: 0.32,
            roughness: 0.06,
            metalness: 0.88,
            transparent: true,
            opacity: 0.72
          });
          const frontLens = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.90, 28), frontGlassMat);
          frontLens.rotation.y = Math.PI;
          frontLens.position.z = -tLen * 0.47;
          const innerLens = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.88, 28), innerGlassMat);
          innerLens.rotation.y = Math.PI;
          innerLens.position.z = -tLen * 0.44;
          const retainRing = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 0.90, 0.008, 8, 28), metalDark);
          retainRing.position.z = -tLen * 0.475;
          scopeTubePivot.add(frontLens, innerLens, retainRing);
          // Maksutov central aluminized secondary mirror spot on front meniscus
          if (isMak) {
            const makSpot = new THREE.Mesh(new THREE.CircleGeometry(tRadius * 0.28, 20), metalSilver);
            makSpot.rotation.y = Math.PI;
            makSpot.position.z = -tLen * 0.472;
            const makFocusKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 12), brassKnobMat);
            makFocusKnob.rotation.x = Math.PI / 2;
            makFocusKnob.position.set(tRadius * 0.48, -tRadius * 0.32, tLen * 0.5 + 0.022);
            scopeTubePivot.add(makSpot, makFocusKnob);
          }
        }
      }

      if (!isBinoc) {
      // Finder scope with two sturdy silver brackets
      const fOff = tRadius + 0.042;
      const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.24, 14), metalDark);
      finder.rotation.x = Math.PI / 2;
      finder.position.set(fOff * 0.72, fOff * 0.72, -tLen * 0.12);
      const finderRing1 = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.016, 12), metalSilver);
      finderRing1.rotation.x = Math.PI / 2;
      finderRing1.position.set(fOff * 0.72, fOff * 0.72, -tLen * 0.18);
      const finderRing2 = finderRing1.clone();
      finderRing2.position.z = -tLen * 0.06;
      const finderLens = new THREE.Mesh(new THREE.CircleGeometry(0.015, 14), new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x047857, emissiveIntensity: 0.4, metalness: 0.9, roughness: 0.1 }));
      finderLens.rotation.y = Math.PI;
      finderLens.position.set(fOff * 0.72, fOff * 0.72, -tLen * 0.12 - 0.121);
      const finderShoe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.045), metalDark);
      finderShoe.position.set(fOff * 0.56, fOff * 0.56, -tLen * 0.12);
      finderShoe.rotation.z = -Math.PI / 4;
      const finderEyecup = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.022, 12), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }));
      finderEyecup.rotation.x = Math.PI / 2;
      finderEyecup.position.set(fOff * 0.72, fOff * 0.72, -tLen * 0.12 + 0.125);
      [-tLen * 0.18, -tLen * 0.06].forEach(fz => {
        const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8), metalSilver);
        thumb.rotation.z = -Math.PI / 4;
        thumb.position.set(fOff * 0.72 + 0.016, fOff * 0.72 + 0.016, fz);
        scopeTubePivot.add(thumb);
      });
      scopeTubePivot.add(finder, finderRing1, finderRing2, finderLens, finderShoe, finderEyecup);

      [-tLen * 0.18, -tLen * 0.06].forEach(fz => {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.055, 8), metalSilver);
        stalk.rotation.z = -Math.PI / 4;
        stalk.position.set((tRadius + 0.02) * 0.71, (tRadius + 0.02) * 0.71, fz);
        scopeTubePivot.add(stalk);
      });

      const focuser = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.095, 16), metalDark);
      if (isNewt) {
        focuser.rotation.z = Math.PI / 2;
        focuser.position.set(-tRadius - 0.03, 0.02, -tLen * 0.34);
      } else {
        focuser.rotation.x = Math.PI / 2;
        focuser.position.set(0, 0, tLen * 0.5 + 0.04);
      }
      scopeTubePivot.add(focuser);

      const drawtube = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.055, 16), metalSilver);
      const brassComp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 }));
      if (isNewt) {
        drawtube.rotation.z = brassComp.rotation.z = Math.PI / 2;
        drawtube.position.set(-tRadius - 0.062, 0.02, -tLen * 0.34);
        brassComp.position.set(-tRadius - 0.075, 0.02, -tLen * 0.34);
      } else {
        drawtube.rotation.x = brassComp.rotation.x = Math.PI / 2;
        drawtube.position.set(0, 0, tLen * 0.5 + 0.068);
        brassComp.position.set(0, 0, tLen * 0.5 + 0.078);
      }
      scopeTubePivot.add(drawtube, brassComp);
      // Dual-speed 1:10 Crayford focuser knobs + EAF motor option
      [-1, 1].forEach(side => {
        const fKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 16), metalDark);
        const fFine = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.014, 14), accentMat);
        if (isNewt) {
          fKnob.rotation.x = fFine.rotation.x = Math.PI / 2;
          fKnob.position.set(-tRadius - 0.036, 0.02, -tLen * 0.34 + side * 0.036);
          fFine.position.set(-tRadius - 0.036, 0.02, -tLen * 0.34 + side * 0.048);
        } else {
          fKnob.rotation.z = fFine.rotation.z = Math.PI / 2;
          fKnob.position.set(side * 0.038, -0.014, tLen * 0.5 + 0.038);
          fFine.position.set(side * 0.050, -0.014, tLen * 0.5 + 0.038);
        }
        scopeTubePivot.add(fKnob, fFine);
      });
      if (ownedOptics.includes('autofocus') && sc.tier >= 3) {
        const eafBox = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.042), new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3, metalness: 0.7 }));
        if (isNewt) eafBox.position.set(-tRadius - 0.036, 0.02, -tLen * 0.34 - 0.055);
        else eafBox.position.set(-0.056, -0.014, tLen * 0.5 + 0.038);
        scopeTubePivot.add(eafBox);
      }
      // 90-degree 2" Dielectric Star Diagonal prism for refractors / astrograph
      if (!isNewt) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.054), metalDark);
        diag.position.set(0, 0, tLen * 0.5 + 0.098);
        const diagPlate = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.036, 0.040), metalSilver);
        diagPlate.position.set(0, 0, tLen * 0.5 + 0.098);
        const diagScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 10), metalSilver);
        diagScrew.rotation.z = Math.PI / 2;
        diagScrew.position.set(0.028, 0.024, tLen * 0.5 + 0.098);
        scopeTubePivot.add(diag, diagPlate, diagScrew);
      }

      // Dual-speed Crayford focuser (coarse silver wheel + 1:10 brass fine knob)
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.082, 14), metalSilver);
      const fineKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.098, 12), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 }));
      if (isNewt) {
        knob.rotation.x = fineKnob.rotation.x = Math.PI / 2;
        knob.position.set(-tRadius - 0.035, 0.02, -tLen * 0.34);
        fineKnob.position.copy(knob.position);
      } else {
        knob.rotation.z = fineKnob.rotation.z = Math.PI / 2;
        knob.position.set(0, -0.025, tLen * 0.5 + 0.04);
        fineKnob.position.copy(knob.position);
      }
      scopeTubePivot.add(knob, fineKnob);
      if (ownedOptics.includes('autofocus') && sc.tier >= 3) {
        const eafBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.044, 0.044),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.72 })
        );
        eafBox.position.set(isNewt ? (-tRadius - 0.042) : 0.048, isNewt ? 0.02 : -0.025, isNewt ? (knob.position.z - 0.042) : knob.position.z);
        const eafLed = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        eafLed.position.set(eafBox.position.x, eafBox.position.y + 0.023, eafBox.position.z + 0.016);
        scopeTubePivot.add(eafBox, eafLed);
      }

      // Rear mirror cell / cooling fan housing + collimation knobs
      const rearCell = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 1.02, tRadius * 0.96, 0.045, 24), metalDark);
      rearCell.rotation.x = Math.PI / 2;
      rearCell.position.z = tLen * 0.5 + 0.012;
      scopeTubePivot.add(rearCell);
      if (isReflector) {
        const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.34, tRadius * 0.34, 0.018, 16), metalSilver);
        fanHub.rotation.x = Math.PI / 2;
        fanHub.position.z = tLen * 0.5 + 0.036;
        scopeTubePivot.add(fanHub);
        for (let k = 0; k < 3; k++) {
          const ka = (k / 3) * Math.PI * 2 + 0.3;
          const colKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.020, 10), metalOrange);
          colKnob.rotation.x = Math.PI / 2;
          colKnob.position.set(Math.cos(ka) * tRadius * 0.65, Math.sin(ka) * tRadius * 0.65, tLen * 0.5 + 0.038);
          scopeTubePivot.add(colKnob);
        }
      }

      }

      scopeFocuserBarlowMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.020, 0.020, 0.080, 14),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.75 })
      );
      if (isNewt) {
        scopeFocuserBarlowMesh.rotation.z = Math.PI / 2;
        scopeFocuserBarlowMesh.position.set(-tRadius - 0.09, 0.02, -tLen * 0.34);
      } else {
        scopeFocuserBarlowMesh.position.set(0, 0.055, tLen * 0.5 + 0.095);
      }
      const bf3d = getBarlowFactor();
      scopeFocuserBarlowMesh.visible = bf3d > 1;
      scopeTubePivot.add(scopeFocuserBarlowMesh);

      const epR = ep.focal >= 40 ? 0.030 : ep.focal >= 20 ? 0.024 : ep.focal >= 10 ? 0.019 : ep.focal >= 4 ? 0.015 : 0.012;
      const epAccent = ep.focal >= 40 ? 0xfbbf24 : ep.focal >= 20 ? 0x38bdf8 : ep.focal >= 10 ? 0x4ade80 : ep.focal >= 4 ? 0xf43f5e : 0xa855f7;
      scopeFocuserEpMesh = new THREE.Group();
      const epBody = new THREE.Mesh(new THREE.CylinderGeometry(epR, epR * 0.85, 0.065, 14), metalDark);
      const epBand = new THREE.Mesh(new THREE.CylinderGeometry(epR * 1.04, epR * 1.04, 0.014, 14), new THREE.MeshBasicMaterial({ color: epAccent }));
      epBand.position.y = 0.01;
      const epEyeLens = new THREE.Mesh(
        new THREE.CircleGeometry(epR * 0.64, 14),
        new THREE.MeshStandardMaterial({ color: 0x064e3b, emissive: 0x10b981, emissiveIntensity: 0.45, roughness: 0.06, metalness: 0.92 })
      );
      epEyeLens.rotation.x = -Math.PI / 2;
      epEyeLens.position.y = 0.033;
      scopeFocuserEpMesh.add(epBody, epBand, epEyeLens);

      const barlowOff = bf3d > 1 ? 0.065 + (bf3d - 2) * 0.006 : 0;
      if (isBinoc) {
        scopeFocuserEpMesh.visible = false;
      } else if (isNewt) {
        scopeFocuserEpMesh.rotation.z = Math.PI / 2;
        scopeFocuserEpMesh.position.set(-tRadius - 0.08 - barlowOff, 0.02, -tLen * 0.34);
      } else {
        scopeFocuserEpMesh.position.set(0, 0.05 + barlowOff, tLen * 0.5 + 0.095);
      }
      scopeFocuserEpMesh.userData.basePos = scopeFocuserEpMesh.position.clone();
      scopeFocuserEpMesh.userData.isNewt = isNewt;
      scopeTubePivot.add(scopeFocuserEpMesh);

      const hasVideoCam = ownedOptics.includes('videocam') && videoCamActive;
      const hasLaptop = ownedOptics.includes('laptop');
      const hasGoTo = ownedOptics.includes('goto_mount') && sc.tier >= 3;

      // Video-Eyepiece (Red anodized CMOS AstroCam cylinder) replacing visual cup when active
      if (hasVideoCam) {
        const cmosMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.28, metalness: 0.72 });
        const cmosBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.075, 18), cmosMat);
        const cmosRing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 18), metalDark);
        cmosRing.position.y = 0.02;
        scopeFocuserEpMesh.add(cmosBody, cmosRing);
      }

      // GoTo Stepper Motors + Hand Controller on tripod leg
      if (hasGoTo && sc.id !== 'binoc') {
        const motorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
        const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.095), motorMat);
        m1.position.set(0.095, 1.05, 0.02);
        const mLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
        mLed.position.set(0.138, 1.06, 0.04);
        const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.085), motorMat);
        m2.position.set(-0.085, 1.12, -0.02);
        const handCtrl = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.022), motorMat);
        handCtrl.position.set(-0.22, 0.68, 0.14);
        handCtrl.rotation.z = 0.25;
        const hcScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.045), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        hcScreen.position.set(-0.22, 0.71, 0.153);
        hcScreen.rotation.z = 0.25;
        scopeRig.add(m1, mLed, m2, handCtrl, hcScreen);

        // Coiled GoTo cable from hand controller to RA motor
        const hcCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.22, 0.74, 0.14),
          new THREE.Vector3(-0.18, 0.88, 0.12),
          new THREE.Vector3(-0.05, 0.96, 0.08),
          new THREE.Vector3(0.09, 1.04, 0.03)
        ]);
        const hcCable = new THREE.Mesh(
          new THREE.TubeGeometry(hcCurve, 18, 0.0045, 6, false),
          new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.7 })
        );
        scopeRig.add(hcCable);
      }

      // Field Table + Glowing 3D Laptop + 12V Battery Box + Cables!
      if (hasLaptop || hasVideoCam || hasGoTo) {
        const cableMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.65 });
        const usbMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

        if (!isOrbitRig) {
        // 12V LiFePO4 Power Station with digital voltmeter screen & carry handle
        const batBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.23, 0.145, 0.165),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.50, metalness: 0.45 })
        );
        batBox.position.set(-0.56, 0.073, 0.34);
        const batHandle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.028), metalDark);
        batHandle.position.set(-0.56, 0.155, 0.34);
        const batScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.032), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
        batScreen.position.set(-0.56, 0.095, 0.424);
        const batLed = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
        batLed.position.set(-0.48, 0.095, 0.424);
        scopeRig.add(batBox, batHandle, batScreen, batLed);

        }

        if (hasGoTo && !isOrbitRig) {
          const pwrCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.54, 0.14, 0.32),
            new THREE.Vector3(-0.24, 0.35, 0.15),
            new THREE.Vector3(-0.06, 0.65, 0.06),
            new THREE.Vector3(0.09, 1.03, 0.02)
          ]);
          scopeRig.add(new THREE.Mesh(new THREE.TubeGeometry(pwrCurve, 20, 0.005, 6, false), cableMat));
        }

        if (hasLaptop && isOrbitRig) {
          // Hermetic pressurized orbital flight console + armored space monitor bolted to JWST deck
          const tblX = -0.82, tblZ = 0.16, tblY = 0.88;
          const orbTiMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.30, metalness: 0.85 });
          const orbGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.90, emissive: 0x451a03, emissiveIntensity: 0.10 });
          const conFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 8), orbTiMat);
          conFoot.position.set(tblX, 0.03, tblZ);
          const conMli = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.28, 12), orbGoldMat);
          conMli.position.set(tblX, 0.19, tblZ);
          const conPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.56, 12), orbTiMat);
          conPillar.position.set(tblX, 0.58, tblZ);
          const conDeck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.30), orbTiMat);
          conDeck.position.set(tblX, tblY, tblZ);
          // Flight-deck status strip & passive rear radiator fins
          const conStrip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.04), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          conStrip.position.set(tblX, tblY + 0.036, tblZ + 0.09);
          for (let ri = -2; ri <= 2; ri++) {
            const rFin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.05), metalSilver);
            rFin.position.set(tblX + ri * 0.065, tblY + 0.14, tblZ - 0.17);
            scopeRig.add(rFin);
          }
          const monHousing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.032), orbTiMat);
          monHousing.position.set(tblX, tblY + 0.145, tblZ - 0.13);
          monHousing.rotation.x = -0.18;
          const monGoldBack = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.21, 0.012), orbGoldMat);
          monGoldBack.position.set(tblX, tblY + 0.145, tblZ - 0.148);
          monGoldBack.rotation.x = -0.18;
          if (!window._laptopScreenTex || window._laptopScreenTexIsOrbit !== true) {
            window._laptopScreenTexIsOrbit = true;
            const lc = document.createElement('canvas'); lc.width = 256; lc.height = 160;
            const lg = lc.getContext('2d');
            lg.fillStyle = '#020617'; lg.fillRect(0, 0, 256, 160);
            lg.strokeStyle = '#0ea5e9'; lg.lineWidth = 2; lg.strokeRect(8, 8, 240, 144);
            lg.fillStyle = '#38bdf8'; lg.font = 'bold 14px monospace'; lg.fillText('AGENTSCOPE ORBITAL LINK', 18, 28);
            lg.strokeStyle = 'rgba(56,189,248,0.45)';
            lg.beginPath(); lg.arc(92, 92, 42, 0, Math.PI * 2); lg.stroke();
            lg.fillStyle = '#fde047'; lg.beginPath(); lg.arc(92, 92, 9, 0, Math.PI * 2); lg.fill();
            lg.fillStyle = '#4ade80'; lg.font = '11px monospace';
            lg.fillText('CMOS: LIVE', 150, 62);
            lg.fillText('GOTO: LOCKED', 150, 82);
            lg.fillText('TRACK: L2-SYNC', 150, 102);
            window._laptopScreenTex = new THREE.CanvasTexture(lc);
          }
          const orbScreen = new THREE.Mesh(
            new THREE.PlaneGeometry(0.31, 0.195),
            new THREE.MeshBasicMaterial({ map: window._laptopScreenTex, toneMapped: false })
          );
          orbScreen.position.set(tblX, tblY + 0.145, tblZ - 0.112);
          orbScreen.rotation.x = -0.18;
          laptopScreenMesh = orbScreen;
          // Gold-braided aerospace umbilical from console to orbital mount
          const umbCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(tblX + 0.16, 0.22, tblZ),
            new THREE.Vector3(-0.42, 0.10, 0.10),
            new THREE.Vector3(-0.18, 0.20, 0.04)
          ]);
          scopeRig.add(conFoot, conMli, conPillar, conDeck, conStrip, monHousing, monGoldBack, orbScreen);
          scopeRig.add(new THREE.Mesh(new THREE.TubeGeometry(umbCurve, 16, 0.009, 8, false), orbGoldMat));
        } else if (hasLaptop) {
          // Detailed aluminum/carbon folding field table with cross-braces, rubber feet, eyepiece case & red astro-torch
          const tblX = -0.78, tblZ = 0.16, tblY = 0.88;
          if (!window._tableTopTex) {
            const tc = document.createElement('canvas'); tc.width = 256; tc.height = 192;
            const tg = tc.getContext('2d');
            tg.fillStyle = '#182130'; tg.fillRect(0, 0, 256, 192);
            tg.strokeStyle = 'rgba(148,163,184,0.22)'; tg.lineWidth = 2;
            for (let y = 16; y < 192; y += 24) { tg.beginPath(); tg.moveTo(0, y); tg.lineTo(256, y); tg.stroke(); }
            tg.strokeStyle = '#64748b'; tg.lineWidth = 6; tg.strokeRect(3, 3, 250, 186);
            window._tableTopTex = new THREE.CanvasTexture(tc);
          }
          const tblTop = new THREE.Mesh(
            new THREE.BoxGeometry(0.58, 0.024, 0.40),
            new THREE.MeshStandardMaterial({ map: window._tableTopTex, roughness: 0.45, metalness: 0.65 })
          );
          tblTop.position.set(tblX, tblY, tblZ);
          scopeRig.add(tblTop);
          const footMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });
          [[-0.24, -0.16], [0.24, -0.16], [-0.24, 0.16], [0.24, 0.16]].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, tblY, 8), metalSilver);
            leg.position.set(tblX + lx, tblY * 0.5, tblZ + lz);
            const tFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.024, 8), footMat);
            tFoot.position.set(tblX + lx, 0.012, tblZ + lz);
            scopeRig.add(leg, tFoot);
          });
          [-0.16, 0.16].forEach(cz => {
            const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.48, 8), metalDark);
            brace.rotation.z = Math.PI / 2;
            brace.position.set(tblX, tblY * 0.36, tblZ + cz);
            scopeRig.add(brace);
          });
          // Small hard eyepiece case & red astro flashlight on table corner
          const epCase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.14), metalDark);
          epCase.position.set(tblX + 0.21, tblY + 0.034, tblZ + 0.09);
          epCase.rotation.y = 0.22;
          const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.095, 10), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.7 }));
          torchBody.rotation.z = Math.PI / 2; torchBody.rotation.y = -0.4;
          torchBody.position.set(tblX - 0.21, tblY + 0.023, tblZ + 0.11);
          const torchGlow = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
          torchGlow.position.set(tblX - 0.17, tblY + 0.023, tblZ + 0.13);
          scopeRig.add(epCase, torchBody, torchGlow);

          // Detailed 3D Laptop: backlit red-astro keyboard deck, trackpad, hinges, slim bezel & glowing live screen
          if (!window._lapKbTex) {
            const kc = document.createElement('canvas'); kc.width = 256; kc.height = 176;
            const kg = kc.getContext('2d');
            kg.fillStyle = '#1e293b'; kg.fillRect(0, 0, 256, 176);
            kg.fillStyle = '#090d16'; kg.fillRect(14, 14, 228, 92);
            for (let r = 0; r < 5; r++) {
              for (let c = 0; c < 14; c++) {
                kg.fillStyle = '#0f172a';
                kg.fillRect(18 + c * 16, 18 + r * 17, 13, 13);
                kg.strokeStyle = 'rgba(239,68,68,0.55)'; kg.lineWidth = 1;
                kg.strokeRect(18 + c * 16, 18 + r * 17, 13, 13);
              }
            }
            kg.fillStyle = '#0f172a'; kg.fillRect(88, 114, 80, 48);
            kg.strokeStyle = 'rgba(148,163,184,0.3)'; kg.strokeRect(88, 114, 80, 48);
            window._lapKbTex = new THREE.CanvasTexture(kc);
          }
          const lapBase = new THREE.Mesh(
            new THREE.BoxGeometry(0.33, 0.015, 0.22),
            new THREE.MeshStandardMaterial({ map: window._lapKbTex, emissive: 0x3f0a0a, emissiveMap: window._lapKbTex, emissiveIntensity: 0.45, roughness: 0.38, metalness: 0.72 })
          );
          lapBase.position.set(tblX - 0.03, tblY + 0.02, tblZ - 0.02);
          const lapHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 10), metalDark);
          lapHinge.rotation.z = Math.PI / 2;
          lapHinge.position.set(tblX - 0.03, tblY + 0.028, tblZ - 0.125);
          const lapScreenBack = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.215, 0.011), metalSilver);
          lapScreenBack.position.set(tblX - 0.03, tblY + 0.13, tblZ - 0.138);
          lapScreenBack.rotation.x = -0.18;
          const lapBezel = new THREE.Mesh(new THREE.BoxGeometry(0.318, 0.204, 0.004), metalDark);
          lapBezel.position.set(tblX - 0.03, tblY + 0.13, tblZ - 0.133);
          lapBezel.rotation.x = -0.18;
          scopeRig.add(lapHinge, lapBezel);
          if (!window._laptopScreenTex || window._laptopScreenTexIsOrbit !== false) {
            window._laptopScreenTexIsOrbit = false;
            const lc = document.createElement('canvas'); lc.width = 256; lc.height = 160;
            const lg = lc.getContext('2d');
            lg.fillStyle = '#020617'; lg.fillRect(0, 0, 256, 160);
            lg.strokeStyle = '#0ea5e9'; lg.lineWidth = 2; lg.strokeRect(8, 8, 240, 144);
            lg.fillStyle = '#38bdf8'; lg.font = 'bold 14px monospace'; lg.fillText('AGENTSCOPE ASTRO-LINK', 18, 28);
            lg.strokeStyle = 'rgba(56,189,248,0.45)';
            lg.beginPath(); lg.arc(92, 92, 42, 0, Math.PI * 2); lg.stroke();
            lg.fillStyle = '#fde047'; lg.beginPath(); lg.arc(92, 92, 9, 0, Math.PI * 2); lg.fill();
            lg.fillStyle = '#4ade80'; lg.font = '11px monospace';
            lg.fillText('CMOS: LIVE', 150, 62);
            lg.fillText('GOTO: LOCKED', 150, 82);
            lg.fillText('TRACK: SIDEREAL', 150, 102);
            window._laptopScreenTex = new THREE.CanvasTexture(lc);
          }
          const lapScreen = new THREE.Mesh(
            new THREE.PlaneGeometry(0.29, 0.185),
            new THREE.MeshBasicMaterial({ map: window._laptopScreenTex, toneMapped: false })
          );
          lapScreen.position.set(tblX - 0.03, tblY + 0.13, tblZ - 0.130);
          lapScreen.rotation.x = -0.18;
          laptopScreenMesh = lapScreen;
          scopeRig.add(lapBase, lapScreenBack, lapScreen);

          // Power cable from 12V battery to Laptop
          const batLapCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.46, 0.14, 0.32),
            new THREE.Vector3(-0.56, 0.48, 0.18),
            new THREE.Vector3(tblX + 0.14, tblY + 0.02, tblZ + 0.04)
          ]);
          scopeRig.add(new THREE.Mesh(new THREE.TubeGeometry(batLapCurve, 16, 0.005, 6, false), cableMat));

          // Red USB-3.0 cable from Laptop to Video-Eyepiece / Focuser!
          if (hasVideoCam) {
            const usbCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(tblX + 0.14, tblY + 0.025, tblZ - 0.02),
              new THREE.Vector3(-0.42, 0.92, 0.12),
              new THREE.Vector3(-0.20, 1.05, 0.14),
              new THREE.Vector3(0.0, scopeTubePivot.position.y - tRadius - 0.02, 0.22)
            ]);
            scopeRig.add(new THREE.Mesh(new THREE.TubeGeometry(usbCurve, 22, 0.0045, 6, false), usbMat));
          }
        }
      }
    }

    // Realistic space lighting: near-zero ambient so planets show real terminator shadows & phase
    const ambientSpaceLight = new THREE.AmbientLight(0xcbd5e1, 0.0);
    scene.add(ambientSpaceLight);
    const sunLight = new THREE.DirectionalLight(0xfffef5, 2.75);
    sunLight.position.set(85, 35, 25);
    scene.add(sunLight);

    // Build 3D Celestial Meshes
    const celestialMeshes = {};
    let activeRareEvent = null;
    let rareEventMesh = null;

    function buildRareEventMesh(ev) {
      if (rareEventMesh) { scene.remove(rareEventMesh); rareEventMesh = null; }
      const grp = new THREE.Group();
      if (ev.id === 'comet') {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), new THREE.MeshBasicMaterial({ color: 0xa5f3fc, fog: false }));
        const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0x22d3ee), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, fog: false }));
        coma.scale.set(1.2, 1.2, 1);
        const tailGeo = new THREE.ConeGeometry(0.28, 3.6, 16, 1, true);
        const tailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        const tail = new THREE.Mesh(tailGeo, tailMat);
        tail.position.set(1.5, 1.1, 0);
        tail.rotation.z = 0.85;
        grp.add(core, coma, tail);
      } else if (ev.id === 'iss') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), new THREE.MeshBasicMaterial({ color: 0xf8fafc, fog: false }));
        body.rotation.z = Math.PI / 2;
        const wingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, fog: false });
        const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.24), wingMat); w1.position.x = -0.06;
        const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.24), wingMat); w2.position.x = 0.06;
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0xfef08a), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, fog: false }));
        glow.scale.set(0.85, 0.85, 1);
        grp.add(body, w1, w2, glow);
      } else if (ev.id === 'meteor_shower') {
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), new THREE.MeshBasicMaterial({ color: 0xecfeff, fog: false }));
        const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0x22d3ee), transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, fog: false }));
        aura.scale.set(1.15, 1.15, 1);
        const trail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 4.2, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        trail.position.set(-1.6, 1.25, 0);
        trail.rotation.z = -0.92;
        grp.add(head, aura, trail);
        for (let i = 1; i <= 3; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0xfef08a), transparent: true, opacity: 0.85 - i * 0.2, blending: THREE.AdditiveBlending, fog: false }));
          sp.scale.set(0.45 - i * 0.08, 0.45 - i * 0.08, 1);
          sp.position.set(-i * 0.65, i * 0.50, 0);
          grp.add(sp);
        }
      } else if (ev.id === 'starlink') {
        const satMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, fog: false });
        const panelMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, side: THREE.DoubleSide, fog: false });
        const glowTex = makeStarGlowTexture(0xe2e8f0);
        for (let i = -3; i <= 3; i++) {
          const sGrp = new THREE.Group();
          sGrp.position.set(i * 0.52, i * 0.14, 0);
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.025), satMat);
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.03), panelMat);
          panel.position.y = 0.025;
          const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, fog: false }));
          gl.scale.set(0.48, 0.48, 1);
          sGrp.add(body, panel, gl);
          grp.add(sGrp);
        }
      } else if (ev.id === 'hubble') {
        const foilMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false });
        const darkMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, fog: false });
        const solarMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide, fog: false });
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 14), foilMat);
        tube.rotation.z = Math.PI / 2;
        const aft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.055, 14), foilMat);
        aft.rotation.z = Math.PI / 2; aft.position.x = -0.06;
        const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.025, 14), darkMat);
        shroud.rotation.z = Math.PI / 2; shroud.position.x = 0.08;
        const wing1 = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.22), solarMat); wing1.position.set(-0.01, 0.12, 0);
        const wing2 = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.22), solarMat); wing2.position.set(-0.01, -0.12, 0);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0x93c5fd), transparent: true, opacity: 0.80, blending: THREE.AdditiveBlending, fog: false }));
        gl.scale.set(0.75, 0.75, 1);
        grp.add(tube, aft, shroud, wing1, wing2, gl);
      } else if (ev.id === 'aurora') {
        const aurMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
          uniforms: { uTime: { value: 0 } },
          vertexShader: `
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              vUv = uv;
              vec3 pos = position;
              pos.z += sin(uv.x * 11.0 + uTime * 0.9) * 0.65 + cos(uv.x * 23.0 - uTime * 1.4) * 0.25;
              pos.y += sin(uv.x * 7.0 + uTime * 0.6) * 0.22;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `,
          fragmentShader: `
            precision highp float;
            varying vec2 vUv;
            uniform float uTime;
            float hash21(vec2 p) {
              p = fract(p * vec2(123.34, 456.21));
              p += dot(p, p + 45.32);
              return fract(p.x * p.y);
            }
            void main() {
              float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
              float edgeY = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
              float ray1 = 0.5 + 0.5 * sin(vUv.x * 48.0 + uTime * 1.3 + sin(vUv.x * 14.0 - uTime));
              float ray2 = 0.5 + 0.5 * sin(vUv.x * 92.0 - uTime * 2.1);
              float curtains = (0.45 + 0.55 * ray1 * ray2) * edgeX * edgeY;
              vec3 greenCol = vec3(0.12, 0.95, 0.48);
              vec3 cyanCol = vec3(0.08, 0.85, 0.92);
              vec3 violetCol = vec3(0.66, 0.28, 0.96);
              vec3 col = mix(greenCol, cyanCol, smoothstep(0.35, 0.72, vUv.y));
              col = mix(col, violetCol, smoothstep(0.65, 0.96, vUv.y));
              gl_FragColor = vec4(col * (1.15 * curtains), clamp(curtains * 0.85, 0.0, 1.0));
            }
          `
        });
        const curtain1 = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 4.5, 48, 8), aurMat);
        curtain1.frustumCulled = false;
        const curtain2 = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 3.6, 36, 8), aurMat);
        curtain2.position.set(1.2, 0.6, -0.8);
        curtain2.rotation.y = 0.22;
        curtain2.frustumCulled = false;
        grp.add(curtain1, curtain2);
        grp.userData.auroraMat = aurMat;
      } else if (ev.id === 'apophis') {
        const rockGeo = new THREE.IcosahedronGeometry(0.032, 3);
        const posAttr = rockGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i), vy = posAttr.getY(i), vz = posAttr.getZ(i);
          const n = Math.sin(vx * 95.0 + 1.2) * Math.cos(vy * 82.0 - 0.7) * Math.sin(vz * 110.0 + 2.4);
          const crater = Math.max(0, 0.45 - Math.hypot(vx - 0.015, vy - 0.010, vz - 0.022) * 18.0);
          const sc = 1.0 + n * 0.24 - crater * 0.35;
          posAttr.setXYZ(i, vx * sc * 1.42, vy * sc * 0.84, vz * sc * 0.96);
        }
        rockGeo.computeVertexNormals();
        const rockMat = new THREE.MeshStandardMaterial({
          color: 0xb8b0a4,
          roughness: 0.94,
          metalness: 0.08,
          emissive: 0x3f3a34,
          emissiveIntensity: 0.35,
          fog: false
        });
        const rockMesh = new THREE.Mesh(rockGeo, rockMat);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0xfef3c7), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, fog: false }));
        gl.scale.set(0.32, 0.32, 1);
        grp.add(rockMesh, gl);
        grp.userData.apophisMesh = rockMesh;
      } else {
        const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeStarGlowTexture(0xe0f2fe), transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, fog: false }));
        star.scale.set(1.6, 1.6, 1);
        const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.025), new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, fog: false }));
        const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 1.9), new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, fog: false }));
        grp.add(star, s1, s2);
      }
      scene.add(grp);
      rareEventMesh = grp;
    }

    function spawnRareEvent(forceIdx) {
      const pool = (typeof getLocation === 'function' && getLocation().id === 'orbit')
        ? RARE_EVENTS_TEMPLATES.filter(t => !['iss', 'starlink', 'hubble', 'meteor_shower', 'aurora'].includes(t.id))
        : RARE_EVENTS_TEMPLATES;
      const tpl = (typeof forceIdx === 'number')
        ? RARE_EVENTS_TEMPLATES[forceIdx % RARE_EVENTS_TEMPLATES.length]
        : pool[Math.floor(Math.random() * pool.length)];
      activeRareEvent = {
        ...tpl,
        isRareEvent: true,
        reqTier: 1,
        az0: tpl.id === 'aurora' ? (-24 + Math.random() * 48) : (-38 + Math.random() * 76),
        alt0: tpl.id === 'aurora' ? (18 + Math.random() * 14) : (26 + Math.random() * 34),
        startMs: Date.now()
      };
      buildRareEventMesh(activeRareEvent);
      const c = getObjectCoords(activeRareEvent);
      showToast(`🌠 ${activeRareEvent.name[currentLang]}! Az ${c.az.toFixed(0)}° / Alt ${c.alt.toFixed(0)}°`);
      const vb = document.getElementById('appVersionBadge'); if (vb) vb.textContent = 'v' + APP_VERSION;
    updateAllUI();
    }
    setInterval(() => {
      if (!activeRareEvent) spawnRareEvent();
    }, 95000);
    function azAltToVec(azDeg, altDeg, dist = 110) {
      const az = THREE.MathUtils.degToRad(azDeg);
      const alt = THREE.MathUtils.degToRad(altDeg);
      return new THREE.Vector3(
        dist * Math.cos(alt) * Math.sin(az),
        dist * Math.sin(alt),
        -dist * Math.cos(alt) * Math.cos(az)
      );
    }

    // Procedural high-detail textures for Moon, Mars, Jupiter, Saturn & Rings



    const moonSunDirUniform = { value: new THREE.Vector3(0.7, 0.2, 0.7) };
    function computeSunDirForObj(obj) {
      const pData = obj.id === 'moon' ? getMoonPhaseData() : getRealPlanetPhaseData(obj.id);
      const phaseAngle = pData ? pData.angle : Math.PI * 0.78;
      const oc = getObjectCoords(obj);
      const toObj = azAltToVec(oc.az, oc.alt, 1).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(toObj, up);
      if (right.length() < 1e-4) right.set(1, 0, 0);
      else right.normalize();
      return new THREE.Vector3()
        .addScaledVector(toObj, Math.cos(phaseAngle))
        .addScaledVector(right, Math.sin(phaseAngle))
        .addScaledVector(up, obj.id === 'moon' ? 0.14 : 0.08)
        .normalize();
    }
    function applyCosmicLightingShader(mat, sunDirUniform, opts = {}) {
      const isRing = !!opts.isRing;
      const isSaturn = !!opts.isSaturn;
      const isJupiter = !!opts.isJupiter;
      const ringPlanetR = opts.ringPlanetR || 0.0;
      const ringInner = opts.ringInner || (ringPlanetR * 1.24);
      const ringOuter = opts.ringOuter || (ringPlanetR * 2.28);
      const ringBUniform = opts.ringBUniform || null;
      const ringNormalUniform = opts.ringNormalUniform || null;
      const isMoonRim = !!opts.isMoonRim;
      const isRocky = !!opts.isRocky;
      const isDwarfRim = !!opts.isDwarfRim;
      const isUltraRes = !!opts.isUltraRes;
      const moonShadowsUniform = opts.moonShadowsUniform || null;
      const planetWorldPosUniform = opts.planetWorldPosUniform || null;
      const hasMoonShadows = !!(moonShadowsUniform && planetWorldPosUniform);
      const hasSaturnRingShadows = !!(isSaturn && ringNormalUniform && planetWorldPosUniform && ringPlanetR > 0);
      const hasRingPlanetShadow = !!(isRing && ringNormalUniform && planetWorldPosUniform && ringPlanetR > 0);
      mat.customProgramCacheKey = () => `cosmic_${isRing?1:0}_${isSaturn?1:0}_${isJupiter?1:0}_${ringBUniform?1:0}_${isMoonRim?1:0}_${isRocky?1:0}_${isDwarfRim?1:0}_${isUltraRes?1:0}_${hasMoonShadows?1:0}`;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uCosmicSunDir = sunDirUniform;
        if (isRing) {
          shader.uniforms.uRingInner = { value: ringInner };
          shader.uniforms.uRingOuter = { value: ringOuter };
          if (ringBUniform) {
            shader.uniforms.uRingB = ringBUniform;
            shader.uniforms.uRingPlanetR = { value: ringPlanetR };
          }
        }
        if (hasRingPlanetShadow || hasSaturnRingShadows) {
          shader.uniforms.uRingNormalWorld = ringNormalUniform;
          shader.uniforms.uPlanetWorldPos = planetWorldPosUniform;
          shader.uniforms.uRingPlanetR = { value: ringPlanetR };
        }
        if (isRocky && window._rockyDetailTex) shader.uniforms.uDetMap = { value: window._rockyDetailTex };
        if (isMoonRim && typeof skyDomeMat !== 'undefined' && skyDomeMat && skyDomeMat.uniforms) {
          shader.uniforms.uSkyTop = skyDomeMat.uniforms.uTop;
          shader.uniforms.uSkyMid = skyDomeMat.uniforms.uMid;
          shader.uniforms.uSkyHor = skyDomeMat.uniforms.uHor;
          shader.uniforms.uSkyHorFade = skyDomeMat.uniforms.uHorizonFade;
        }
        if (hasMoonShadows) {
          shader.uniforms.uMoonShadows = moonShadowsUniform;
          shader.uniforms.uPlanetWorldPos = planetWorldPosUniform;
        }

        let vHeader = 'uniform vec3 uCosmicSunDir;\nvarying vec3 vCosmicSunView;\n';
        let vBegin = '#include <begin_vertex>\n  vCosmicSunView = normalize((viewMatrix * vec4(normalize(uCosmicSunDir), 0.0)).xyz);\n';
        if (isMoonRim) {
          vHeader += 'varying vec2 vMoonUv;\nvarying vec3 vMoonWorldDir;\n';
          vBegin += '  vMoonUv = uv;\n  vMoonWorldDir = normalize((modelMatrix * vec4(transformed, 1.0)).xyz);\n';
        }
        if (isRing) {
          vHeader += 'varying vec2 vRingLocal;\n';
          vBegin += '  vRingLocal = position.xy;\n';
        }
        if (hasRingPlanetShadow) {
          vHeader += 'varying vec3 vRingWorldPos;\n';
          vBegin += '  vRingWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n';
        }
        if (isRocky) {
          vHeader += 'varying vec2 vDetUv;\n';
          vBegin += '  vDetUv = uv * 20.0;\n';
        }
        if (isUltraRes) {
          vHeader += 'varying vec3 vUltraObjPos;\n';
          vBegin += '  vUltraObjPos = normalize(position);\n';
        }
        if (hasMoonShadows || hasSaturnRingShadows) {
          vHeader += 'uniform vec3 uPlanetWorldPos;\nvarying vec3 vPosRelPlanet;\n';
          vBegin += '  vPosRelPlanet = (modelMatrix * vec4(transformed, 1.0)).xyz - uPlanetWorldPos;\n';
        }
        shader.vertexShader = vHeader + shader.vertexShader.replace('#include <begin_vertex>', vBegin);

        let fHeader = 'varying vec3 vCosmicSunView;\n';
        if (isMoonRim) fHeader += 'varying vec2 vMoonUv;\nvarying vec3 vMoonWorldDir;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyMid;\nuniform vec3 uSkyHor;\nuniform float uSkyHorFade;\n';
        if (isRing) fHeader += 'uniform float uRingInner;\nuniform float uRingOuter;\nvarying vec2 vRingLocal;\n' + (ringBUniform ? 'uniform float uRingB;\nuniform float uRingPlanetR;\n' : '');
        if (hasRingPlanetShadow) fHeader += 'uniform vec3 uCosmicSunDir;\nuniform vec3 uRingNormalWorld;\nuniform vec3 uPlanetWorldPos;\nvarying vec3 vRingWorldPos;\n';
        if (isRocky) fHeader += 'uniform sampler2D uDetMap;\nvarying vec2 vDetUv;\n';
        if (isUltraRes) fHeader += `varying vec3 vUltraObjPos;
float uHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float uNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(uHash31(i), uHash31(i + vec3(1.0,0.0,0.0)), f.x),
        mix(uHash31(i + vec3(0.0,1.0,0.0)), uHash31(i + vec3(1.0,1.0,0.0)), f.x), f.y),
    mix(mix(uHash31(i + vec3(0.0,0.0,1.0)), uHash31(i + vec3(1.0,0.0,1.0)), f.x),
        mix(uHash31(i + vec3(0.0,1.0,1.0)), uHash31(i + vec3(1.0,1.0,1.0)), f.x), f.y),
    f.z
  );
}
float uCrater(vec3 p, float sc) {
  vec3 sp = p * sc;
  vec3 ip = floor(sp);
  vec3 fp = fract(sp) - 0.5;
  float r = uHash31(ip);
  float d = length(fp - (vec3(r, fract(r * 17.3), fract(r * 41.7)) - 0.5) * 0.36);
  float rad = 0.21 + 0.17 * fract(r * 7.1);
  float u = clamp(d / rad, 0.0, 1.35);
  float bowl = (u < 1.0) ? (u * u - 1.0) * 0.65 : 0.0;
  float rim = exp(-pow((u - 1.0) * 6.0, 2.0)) * 0.32;
  return (bowl + rim) * step(0.32, r);
}
float uMicroRelief(vec3 p) {
  return uCrater(p, 18.0) * 0.45 + uNoise3(p * 72.0) * 0.18 + uNoise3(p * 210.0) * 0.10;
}
`;
        if (hasMoonShadows) fHeader += 'uniform vec3 uCosmicSunDir;\nuniform vec4 uMoonShadows[4];\nvarying vec3 vPosRelPlanet;\n';
        if (hasSaturnRingShadows) fHeader += 'uniform vec3 uCosmicSunDir;\nuniform vec3 uRingNormalWorld;\nuniform float uRingPlanetR;\nvarying vec3 vPosRelPlanet;\n';
        let frag = fHeader + shader.fragmentShader;

        if (isRing) {
          frag = frag.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             float rNorm = (length(vRingLocal) - uRingInner) / max(0.0001, uRingOuter - uRingInner);
             float rFw = max(fwidth(rNorm), 0.00045);
             float rFadeIn = smoothstep(-rFw, rFw, rNorm);
             float rToB = smoothstep(0.148 - rFw, 0.160 + rFw, rNorm);
             float rCasIn = smoothstep(0.576 - rFw, 0.583 + rFw, rNorm);
             float rCasOut = smoothstep(0.647 - rFw, 0.654 + rFw, rNorm);
             float rEncke = smoothstep(0.873 - rFw, 0.877 + rFw, rNorm) * (1.0 - smoothstep(0.889 - rFw, 0.893 + rFw, rNorm));
             float rFadeOut = 1.0 - smoothstep(0.954 - rFw, 0.962 + rFw, rNorm);
             float rF = smoothstep(0.974 - rFw, 0.979 + rFw, rNorm) * (1.0 - smoothstep(0.986 - rFw, 0.991 + rFw, rNorm));
             float rDamp = 1.0 - smoothstep(0.004, 0.025, rFw);
             float rRipple = (sin(rNorm * 58.0) * 0.032 + cos(rNorm * 135.0) * 0.018) * rDamp;
             vec3 cC = vec3(104.0, 96.0, 86.0) / 255.0;
             float bShade = (sin(max(0.0, rNorm - 0.16) * 32.0) * 9.0 + rRipple * 115.0) * rDamp;
             vec3 cB = vec3(250.0 + bShade, 234.0 + bShade, 198.0 + bShade * 0.82) / 255.0;
             float aShade = (rRipple * 108.0) * rDamp;
             vec3 cA = vec3(232.0 + aShade, 216.0 + aShade, 182.0 + aShade * 0.82) / 255.0;
             vec3 cGap = vec3(34.0, 30.0, 26.0) / 255.0;
             vec3 cEncke = vec3(52.0, 46.0, 40.0) / 255.0;
             vec3 cF = vec3(232.0, 216.0, 186.0) / 255.0;
             float inCas = rCasIn * (1.0 - rCasOut);
             float inA = rCasOut;
             vec3 rCol = mix(cC, cB, rToB);
             rCol = mix(rCol, cGap, inCas);
             rCol = mix(rCol, mix(cA, cEncke, rEncke), inA);
             rCol = mix(rCol, cF, rF);
             float rAlphaC = rFadeIn * (0.42 + clamp(rNorm, 0.0, 0.16) * 1.1);
             float rAlphaB = 1.0;
             float rAlphaA = mix(0.98, 0.58, rEncke) * rFadeOut;
             float rAlpha = mix(rAlphaC, rAlphaB, rToB);
             rAlpha = mix(rAlpha, 0.72, inCas);
             rAlpha = mix(rAlpha, rAlphaA, inA);
             rAlpha = max(rAlpha, rF * 0.58);
             if (rNorm < -rFw || rNorm > 0.994 + rFw) rAlpha = 0.0;
             diffuseColor.rgb = rCol * vec3(0.918, 0.847, 0.710);
             diffuseColor.a = clamp(rAlpha, 0.0, 1.0);`
          );
        }
        if (isRocky || isUltraRes) {
          frag = frag.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             ${isRocky ? 'float det = texture2D(uDetMap, vDetUv).r; diffuseColor.rgb *= (0.76 + 0.48 * det);' : ''}
             ${isUltraRes ? 'float uRelVal = uMicroRelief(normalize(vUltraObjPos)); diffuseColor.rgb *= clamp(0.88 + uRelVal * 0.34, 0.68, 1.24);' : ''}`
          );
        }

        if (isMoonRim || isDwarfRim) {
          const uvExpr = isMoonRim ? 'vMoonUv' : '(vDetUv / 20.0)';
          const elevThresh = isMoonRim ? '0.68, 0.90' : '0.62, 0.88';
          frag = frag.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             #ifdef USE_MAP
               float cElev = texture2D(map, ${uvExpr}).r;
               float cRimNdotL = dot(normal, normalize(vCosmicSunView));
               float cRimCatch = smoothstep(-0.04 + (1.0 - cElev) * 0.05, 0.02, cRimNdotL)
                               * smoothstep(${elevThresh}, cElev)
                               * (1.0 - smoothstep(0.0, 0.06, cRimNdotL));
               totalEmissiveRadiance += diffuseColor.rgb * cRimCatch * 0.14;
             #endif`
          );
        }

        const lightReplace = isRing
          ? `${ringBUniform ? `
             float rPx = vRingLocal.x;
             float rPy = -vRingLocal.y * sin(uRingB);
             float rPz = vRingLocal.y * cos(uRingB);
             if (rPz < 0.0 && (rPx * rPx + (rPy / 0.902) * (rPy / 0.902)) < (uRingPlanetR * uRingPlanetR * 0.992)) discard;` : ''}
             #include <lights_fragment_end>
             float cRingNdotL = abs(dot(normal, normalize(vCosmicSunView)));
             float satRingShad = 1.0;
             ${hasRingPlanetShadow ? `
             vec3 pRingW = vRingWorldPos - uPlanetWorldPos;
             vec3 sDirR = normalize(uCosmicSunDir);
             float rProj = dot(pRingW, sDirR);
             if (rProj < 0.0) {
               vec3 perpR = pRingW - sDirR * rProj;
               float pAxis = dot(perpR, normalize(uRingNormalWorld));
               vec3 perpAdj = perpR + normalize(uRingNormalWorld) * (pAxis * (1.0 / 0.902 - 1.0));
               satRingShad = smoothstep(uRingPlanetR * 0.955, uRingPlanetR * 1.015, length(perpAdj));
             }` : ''}
             float ringLit = mix(0.04, 1.0, satRingShad);
             reflectedLight.directDiffuse = diffuseColor.rgb * (0.62 + 0.42 * cRingNdotL) * ringLit;
             reflectedLight.indirectDiffuse = vec3(0.0);
             reflectedLight.directSpecular = vec3(0.0);
             reflectedLight.indirectSpecular = vec3(0.0);
             totalEmissiveRadiance *= ringLit;`
          : `#include <lights_fragment_end>
             float cNdotL = dot(normal, normalize(vCosmicSunView));
             ${isUltraRes ? 'cNdotL += (uRelVal - 0.12) * 0.14;' : ''}
             float cDiff = max(0.0, cNdotL) * 0.82 + smoothstep(-0.04, 0.24, cNdotL) * 0.10;
             ${isJupiter ? 'float jLimb = pow(max(0.0, dot(normalize(normal), normalize(vViewPosition))), 0.36); cDiff *= mix(0.54, 1.06, jLimb);' : ''}
             ${hasMoonShadows ? `
             float mShadow = 1.0;
             vec3 sWorld = normalize(uCosmicSunDir);
             for (int i = 0; i < 4; i++) {
               vec4 ms = uMoonShadows[i];
               if (ms.w > 0.0) {
                 vec3 toFrag = vPosRelPlanet - ms.xyz;
                 float proj = dot(toFrag, sWorld);
                 if (proj < 0.0) {
                   float d = length(toFrag - sWorld * proj);
                   float u = smoothstep(ms.w * 0.72, ms.w * 1.15, d);
                   mShadow = min(mShadow, mix(0.08, 1.0, u));
                 }
               }
             }
             cDiff *= mShadow;` : ''}
             ${hasSaturnRingShadows ? `
             vec3 sWorldS = normalize(uCosmicSunDir);
             vec3 rNormS = normalize(uRingNormalWorld);
             float denomS = dot(sWorldS, rNormS);
             if (abs(denomS) > 0.001) {
               float tHitS = -dot(vPosRelPlanet, rNormS) / denomS;
               if (tHitS > 0.0) {
                 vec3 hitS = vPosRelPlanet + sWorldS * tHitS;
                 float rNormHit = length(hitS) / uRingPlanetR;
                 if (rNormHit >= 1.24 && rNormHit <= 2.28) {
                   float tRing = (rNormHit - 1.24) / (2.28 - 1.24);
                   float cassGap = smoothstep(0.576, 0.585, tRing) * (1.0 - smoothstep(0.645, 0.654, tRing));
                   float cRingFade = smoothstep(0.0, 0.16, tRing);
                   float rDens = mix(0.32, 0.88, cRingFade) * (1.0 - 0.82 * cassGap) * (1.0 - smoothstep(0.94, 1.0, tRing));
                   cDiff *= (1.0 - rDens * 0.76);
                 }
               }
             }` : ''}
             reflectedLight.directDiffuse = diffuseColor.rgb * cDiff;
             reflectedLight.indirectDiffuse = vec3(0.0);
             reflectedLight.directSpecular = vec3(0.0);
             reflectedLight.indirectSpecular = vec3(0.0);
             totalEmissiveRadiance *= smoothstep(-0.04, 0.15, cNdotL);
             ${isMoonRim ? `float moonLitMask = smoothstep(-0.04, 0.14, cNdotL);` : ''}`;

        frag = frag.replace('#include <lights_fragment_end>', lightReplace);
        if (isMoonRim) {
          frag = frag.replace('#include <dithering_fragment>', `
            float mSkyH = clamp(normalize(vMoonWorldDir).y, -0.2, 1.0);
            vec3 mSkyCol = mSkyH >= 0.0
              ? mix(uSkyHor, mix(uSkyMid, uSkyTop, smoothstep(0.08, 0.72, mSkyH)), smoothstep(0.0, 0.22, mSkyH))
              : mix(uSkyHor, uSkyTop, 1.0 - smoothstep(-0.2, 0.0, mSkyH));
            mSkyCol *= uSkyHorFade;
            gl_FragColor.rgb = max(gl_FragColor.rgb, mSkyCol);
            gl_FragColor.rgb = mix(mSkyCol, gl_FragColor.rgb, moonLitMask);
            #include <dithering_fragment>
          `);
        }
        shader.fragmentShader = frag;
      };
    }
    function updateSunLightForPhase(targetObj) {
      const obj = targetObj || CELESTIAL_OBJECTS.find(o => o.id === 'moon');
      if (!obj || obj.isNebula || obj.isGalaxy || obj.isBlackHole) return;
      const sunDir = computeSunDirForObj(obj);
      if (obj.id === 'moon' || ['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) moonSunDirUniform.value.copy(sunDir);
      if (typeof nakedEyeMode === 'undefined' || !nakedEyeMode) {
        sunLight.position.copy(sunDir.clone().multiplyScalar(120));
      }
    }

    // Fast seamless 2D Noise + FBM for photorealistic planetary surfaces & bump maps
    function hash2(ix, iy, seed) {
      const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    }
    function smoothNoiseSeamlessX(u, v, periodX, seed) {
      const x = u * periodX;
      const y = v * periodX * 0.5;
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const ix0 = ((ix % periodX) + periodX) % periodX;
      const ix1 = (ix0 + 1) % periodX;
      const a = hash2(ix0, iy, seed);
      const b = hash2(ix1, iy, seed);
      const c = hash2(ix0, iy + 1, seed);
      const d = hash2(ix1, iy + 1, seed);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }
    function fbmSeamless(u, v, basePeriod, octaves, seed) {
      let val = 0, amp = 0.5, freq = basePeriod, norm = 0;
      for (let o = 0; o < octaves; o++) {
        val += amp * smoothNoiseSeamlessX(u, v, freq, seed + o * 17);
        norm += amp;
        amp *= 0.5;
        freq *= 2;
      }
      return val / norm;
    }

    function makeHiResPlutoMap(maxTex) {
      const W = maxTex >= 4096 ? 1536 : 1024;
      const H = W / 2;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bg = bc.getContext('2d');

      const img = g.createImageData(W, H);
      const bImg = bg.createImageData(W, H);
      const d = img.data;
      const bd = bImg.data;
      const hBuf = new Float32Array(W * H);
      const cBuf = new Float32Array(W * H * 3);

      const hash3 = (ix, iy, iz) => {
        let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1274126177);
        n = (n ^ (n >>> 13)) >>> 0;
        n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      };
      const noise3 = (x, y, z) => {
        const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
        const fx = x - ix, fy = y - iy, fz = z - iz;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
        const n000 = hash3(ix, iy, iz),     n100 = hash3(ix + 1, iy, iz);
        const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
        const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
        const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
        const nx00 = n000 + (n100 - n000) * ux, nx10 = n010 + (n110 - n010) * ux;
        const nx01 = n001 + (n101 - n001) * ux, nx11 = n011 + (n111 - n011) * ux;
        const nxy0 = nx00 + (nx10 - nx00) * uy, nxy1 = nx01 + (nx11 - nx01) * uy;
        return nxy0 + (nxy1 - nxy0) * uz;
      };
      const fbm3 = (x, y, z, oct) => {
        let v = 0, amp = 0.5, freq = 1;
        for (let i = 0; i < oct; i++) {
          v += amp * noise3(x * freq, y * freq, z * freq);
          freq *= 2.11; amp *= 0.5;
        }
        return v;
      };
      const ridge3 = (x, y, z, oct) => {
        let v = 0, amp = 0.5, freq = 1;
        for (let i = 0; i < oct; i++) {
          const n = 1 - Math.abs(noise3(x * freq, y * freq, z * freq) * 2 - 1);
          v += amp * n * n;
          freq *= 2.18; amp *= 0.5;
        }
        return v;
      };
      const clamp01 = (v) => v < 0 ? 0 : (v > 1 ? 1 : v);
      const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

      const craters = [];
      for (let i = 0; i < 42; i++) {
        const s1 = Math.sin(i * 19.31 + 1.7) * 43758.5453;
        const s2 = Math.sin(i * 41.73 + 5.1) * 43758.5453;
        const s3 = Math.sin(i * 73.19 + 9.3) * 43758.5453;
        const lon = ((s1 - Math.floor(s1)) * 2 - 1) * Math.PI;
        const lat = ((s2 - Math.floor(s2)) * 0.85 - 0.48);
        const rad = 0.010 + Math.pow(s3 - Math.floor(s3), 2.5) * 0.036;
        craters.push([Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), rad]);
      }

      for (let py = 0; py < H; py++) {
        const v = (py + 0.5) / H;
        const phi = v * Math.PI;
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        for (let px = 0; px < W; px++) {
          const u = (px + 0.5) / W;
          const theta = u * Math.PI * 2;
          const sx = sinP * Math.cos(theta);
          const sy = cosP;
          const sz = sinP * Math.sin(theta);

          const nLow = fbm3(sx * 3.6 + 1.2, sy * 3.6 - 0.7, sz * 3.6 + 2.1, 4);
          const nFine = fbm3(sx * 22.0 + 4.3, sy * 22.0 + 1.9, sz * 22.0 - 2.4, 4);
          const rdg = ridge3(sx * 10.5 - 1.1, sy * 10.5 + 2.8, sz * 10.5 + 0.4, 5);
          const rdgFine = ridge3(sx * 28.0 + 2.1, sy * 28.0 - 1.5, sz * 28.0 + 3.3, 3);

          const warpU = (nLow - 0.5) * 0.068 + (nFine - 0.5) * 0.022;
          const warpV = (fbm3(sx * 4.1 + 9.2, sy * 4.1, sz * 4.1, 3) - 0.5) * 0.068;
          const uw = u + warpU, vw = v + warpV;

          // Tombaugh Regio ("The Heart"): unmistakable two-lobed heart with top V-notch and pointed bottom
          const edgeNoise = (nFine - 0.5) * 0.060 + (rdg - 0.5) * 0.050;
          const topNotch = 1 - smooth(0.18, 1.0, Math.hypot((uw - 0.588) / 0.036, (vw - 0.395) / 0.058));
          const dxL = uw - 0.538, dyL = vw - 0.555;
          const rotL_x = dxL * 0.966 + dyL * 0.259;
          const rotL_y = -dxL * 0.259 + dyL * 0.966;
          const taperL = 1.0 - 0.38 * smooth(-0.04, 0.17, rotL_y);
          const dSputnik = Math.hypot(rotL_x / (0.074 * taperL), rotL_y / 0.185);
          const sputnikMask = clamp01((1 - smooth(0.86, 1.01, dSputnik + edgeNoise)) * (1 - topNotch * 0.92));

          // Eastern lobe of Tombaugh Regio (distinct right wing of the heart)
          const dxR = uw - 0.632, dyR = vw - 0.505;
          const rotR_x = dxR * 0.920 - dyR * 0.391;
          const rotR_y = dxR * 0.391 + dyR * 0.920;
          const dEast = Math.hypot(rotR_x / 0.068, rotR_y / 0.115);
          const eastMask = clamp01((1 - smooth(0.80, 1.02, dEast + edgeNoise * 1.1)) * (1 - topNotch * 0.95) * (1 - sputnikMask * 0.94));

          // Huge dark-chocolate Cthulhu Macula sweeping across entire lower-left + Krun Macula carving lower-right
          const dCth1 = Math.hypot((uw - 0.395) / 0.155, (vw - 0.635) / 0.155);
          const dCth2 = Math.hypot((uw - 0.285) / 0.170, (vw - 0.585) / 0.175);
          const dCth3 = Math.hypot((uw - 0.465) / 0.105, (vw - 0.720) / 0.100);
          const dCth4 = Math.hypot((uw - 0.642) / 0.088, (vw - 0.650) / 0.078);
          const cthBase = Math.max(
            1 - smooth(0.48, 1.02, dCth1),
            1 - smooth(0.45, 1.02, dCth2),
            1 - smooth(0.40, 0.98, dCth3),
            (1 - smooth(0.38, 0.96, dCth4)) * 0.85
          );
          const cthMask = clamp01(cthBase * (0.86 + 0.42 * nFine) * (1 - sputnikMask) * (1 - eastMask * 0.75));

          // Bright creamy-golden northern hood (Lowell Regio) - smooth & luminous at top
          const northHood = 1 - smooth(0.14, 0.43, vw);
          const northStreaks = 0.5 + 0.5 * fbm3(sx * 6.5, sy * 2.2, sz * 6.5, 3);

          // Base cratered/fractured grey-tan uplands
          let r = 186 + (nLow - 0.5) * 24 + (nFine - 0.5) * 18;
          let gr = 176 + (nLow - 0.5) * 22 + (nFine - 0.5) * 16;
          let b = 164 + (nLow - 0.5) * 18 + (nFine - 0.5) * 14;

          // Blend smooth bright creamy-peach northern polar hood
          r = r * (1 - northHood * 0.78) + (236 + northStreaks * 14) * (northHood * 0.78);
          gr = gr * (1 - northHood * 0.78) + (222 + northStreaks * 10) * (northHood * 0.78);
          b = b * (1 - northHood * 0.78) + (196 - northStreaks * 10) * (northHood * 0.78);

          // Deep warm-chocolate Cthulhu Macula with fine bright tectonic fractures
          const frost = rdg > 0.72 ? (rdg - 0.72) * 85 : 0;
          const cR = 46 + nFine * 22 + frost;
          const cG = 34 + nFine * 16 + frost * 0.88;
          const cB = 22 + nFine * 12 + frost * 0.78;
          r = r * (1 - cthMask) + cR * cthMask;
          gr = gr * (1 - cthMask) + cG * cthMask;
          b = b * (1 - cthMask) + cB * cthMask;

          // Eastern lobe of Tombaugh Regio
          r = r * (1 - eastMask * 0.86) + (224 - nFine * 6) * (eastMask * 0.86);
          gr = gr * (1 - eastMask * 0.86) + (214 - nFine * 6) * (eastMask * 0.86);
          b = b * (1 - eastMask * 0.86) + (200 - nFine * 6) * (eastMask * 0.86);

          // Ultra-smooth creamy-beige Sputnik Planitia glacier (western lobe of the heart)
          const spR = 228 - nLow * 5;
          const spG = 216 - nLow * 5;
          const spB = 202 - nLow * 5;
          r = r * (1 - sputnikMask) + spR * sputnikMask;
          gr = gr * (1 - sputnikMask) + spG * sputnikMask;
          b = b * (1 - sputnikMask) + spB * sputnikMask;

          // Multi-scale rugged terrain height
          const roughMask = (1 - sputnikMask * 0.96) * (1 - northHood * 0.65);
          let height = 0.48
            + (nLow - 0.5) * 0.22
            + (rdg - 0.40) * 0.58 * roughMask
            + (rdgFine - 0.40) * 0.32 * roughMask
            + (nFine - 0.5) * 0.16 * roughMask;

          // Chaotic mountain border around Sputnik Planitia
          const rimRing = Math.exp(-Math.pow((dSputnik - 0.94) / 0.14, 2)) * (0.4 + 0.6 * rdg);
          height += rimRing * 0.36;

          if (sputnikMask < 0.45) {
            for (let ci = 0; ci < craters.length; ci++) {
              const cr = craters[ci];
              const dx = sx - cr[0], dy = sy - cr[1], dz = sz - cr[2];
              const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
              if (dist < cr[3] * 1.45) {
                const q = dist / cr[3];
                if (q < 0.80) {
                  height -= (1 - q / 0.80) * 0.34;
                } else {
                  const rim = Math.exp(-Math.pow((q - 1.0) / 0.16, 2));
                  height += rim * 0.28;
                  r += rim * 34 * (1 - sputnikMask);
                  gr += rim * 32 * (1 - sputnikMask);
                  b += rim * 28 * (1 - sputnikMask);
                }
              }
            }
          }

          const pIdx = py * W + px;
          hBuf[pIdx] = height;
          cBuf[pIdx * 3] = r;
          cBuf[pIdx * 3 + 1] = gr;
          cBuf[pIdx * 3 + 2] = b;
        }
      }

      // Pass 2: Bake crisp upper-left directional hillshade into map + populate bumpMap
      const lx = -0.74, ly = -0.44, lz = 0.51;
      for (let py = 0; py < H; py++) {
        const y0 = Math.max(0, py - 1), y1 = Math.min(H - 1, py + 1);
        for (let px = 0; px < W; px++) {
          const x0 = (px - 1 + W) % W, x1 = (px + 1) % W;
          const pIdx = py * W + px;
          const dhx = (hBuf[py * W + x1] - hBuf[py * W + x0]) * 3.8;
          const dhy = (hBuf[y1 * W + px] - hBuf[y0 * W + px]) * 3.8;
          const nx = -dhx, ny = -dhy, nz = 1.0;
          const invL = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
          const dotNL = (nx * lx + ny * ly + nz * lz) * invL;
          const uCol = (px + 0.5) / W;
          const limbDim = 1.0 - smooth(0.66, 0.79, uCol) * 0.28;
          const shade = Math.max(0.24, Math.min(1.42, (0.52 + 0.88 * dotNL) * limbDim));

          const idx = pIdx * 4;
          d[idx] = Math.min(255, Math.max(0, cBuf[pIdx * 3] * shade));
          d[idx + 1] = Math.min(255, Math.max(0, cBuf[pIdx * 3 + 1] * shade));
          d[idx + 2] = Math.min(255, Math.max(0, cBuf[pIdx * 3 + 2] * shade));
          d[idx + 3] = 255;

          const bv = Math.min(255, Math.max(0, hBuf[pIdx] * 255));
          bd[idx] = bv; bd[idx + 1] = bv; bd[idx + 2] = bv; bd[idx + 3] = 255;
        }
      }

      g.putImageData(img, 0, 0);
      bg.putImageData(bImg, 0, 0);

      const map = new THREE.CanvasTexture(c);
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.magFilter = THREE.LinearFilter;

      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = THREE.RepeatWrapping;
      bumpMap.anisotropy = 8;
      return { map, bumpMap };
    }

    function makeHiResUranusMap(maxTex) {
      const W = maxTex >= 4096 ? 2048 : 1024;
      const H = W / 2;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');

      // Deep cyan-teal base
      const base = g.createLinearGradient(0, 0, 0, H);
      base.addColorStop(0, '#0284c7');
      base.addColorStop(0.45, '#06b6d4');
      base.addColorStop(0.75, '#0ea5e9');
      base.addColorStop(1, '#0284c7');
      g.fillStyle = base;
      g.fillRect(0, 0, W, H);

      // Bright cyan polar/left-limb glow centered around u=0.40..0.46 (visible on left side of disk)
      const cyanGlow = g.createRadialGradient(0.42 * W, 0.48 * H, H * 0.04, 0.42 * W, 0.48 * H, H * 0.36);
      cyanGlow.addColorStop(0, 'rgba(103, 232, 249, 0.95)');
      cyanGlow.addColorStop(0.45, 'rgba(34, 211, 238, 0.65)');
      cyanGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
      g.fillStyle = cyanGlow;
      g.fillRect(0, 0, W, H);

      // Vivid magenta-violet aurora / infrared glow on lower-right side (centered around u=0.56, v=0.56)
      g.save();
      g.globalCompositeOperation = 'screen';
      const magGlow = g.createRadialGradient(0.56 * W, 0.56 * H, H * 0.03, 0.56 * W, 0.56 * H, H * 0.34);
      magGlow.addColorStop(0, 'rgba(244, 114, 182, 0.96)');
      magGlow.addColorStop(0.42, 'rgba(217, 70, 239, 0.72)');
      magGlow.addColorStop(0.78, 'rgba(147, 51, 234, 0.32)');
      magGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = magGlow;
      g.fillRect(0, 0, W, H);

      // Subtle bright methane cloud spots near limb
      [[0.49, 0.36, 0.015], [0.61, 0.62, 0.014], [0.54, 0.71, 0.018], [0.43, 0.43, 0.022]].forEach(([ux, vy, rad]) => {
        const sg = g.createRadialGradient(ux * W, vy * H, 0, ux * W, vy * H, rad * H);
        sg.addColorStop(0, 'rgba(224, 247, 250, 0.85)');
        sg.addColorStop(1, 'rgba(224, 247, 250, 0)');
        g.fillStyle = sg;
        g.beginPath(); g.arc(ux * W, vy * H, rad * H, 0, Math.PI * 2); g.fill();
      });
      g.restore();

      const map = new THREE.CanvasTexture(c);
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.magFilter = THREE.LinearFilter;
      return { map, bumpMap: null };
    }

    function makeUranusRingTexture() {
      const W = 512, H = 8;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      for (let x = 0; x < W; x++) {
        const t = x / W;
        let a = 0;
        if (t > 0.885 && t < 0.96) {
          // Bright sharp Epsilon ring
          a = 1.0 * Math.sin(((t - 0.885) / 0.075) * Math.PI);
        } else if (t > 0.68 && t < 0.72) {
          a = 0.28;
        } else if (t > 0.50 && t < 0.54) {
          a = 0.22;
        } else if (t > 0.32 && t < 0.36) {
          a = 0.16;
        } else if (t > 0.15 && t < 0.86) {
          a = 0.04 + 0.03 * Math.sin(t * 140);
        }
        g.fillStyle = `rgba(224, 244, 255, ${a.toFixed(3)})`;
        g.fillRect(x, 0, 1, H);
      }
      return new THREE.CanvasTexture(c);
    }

    function makeHiResDwarfMap(id, maxTex = 2048) {
      const W = 1024;
      const H = Math.floor(W / 2);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bg = bc.getContext('2d');
      const rng = (s) => {
        const x = Math.sin(s * 12.9898 + 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      const clamp255 = (v) => v < 0 ? 0 : (v > 255 ? 255 : (v | 0));
      const h2 = (ix, iy) => {
        const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
        return n - Math.floor(n);
      };
      const vNoise = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y);
        const fx = x - ix, fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        const a = h2(ix, iy), b = h2(ix + 1, iy), cc = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
        return a + (b - a) * ux + (cc - a) * uy + (a - b - cc + d) * ux * uy;
      };
      const fbm = (x, y, oct = 5) => {
        let v = 0, amp = 0.5, freq = 1;
        for (let i = 0; i < oct; i++) {
          v += amp * vNoise(x * freq, y * freq);
          freq *= 2.07;
          amp *= 0.5;
        }
        return v;
      };

      // Realistic 3D-shaded irregular craters (deep sun-shadowed inner wall, bright sunlit opposite wall, zero O-rings)
      const applyRealCraters = (craterCount, maxRFrac, ejectaStrength, seedOff, reliefScale = 1.0) => {
        const img = g.getImageData(0, 0, W, H);
        const data = img.data;
        const bImg = bg.createImageData(W, H);
        const bData = bImg.data;
        const hField = new Float32Array(W * H);

        // Natural rocky/icy multi-octave terrain heightfield
        for (let y = 0; y < H; y++) {
          const v = y / H;
          const lat = (v - 0.5) * Math.PI;
          const cosLat = Math.max(0.22, Math.cos(lat));
          for (let x = 0; x < W; x++) {
            const u = x / W;
            const nBase = fbm(u * 14.0, v * 7.0, 5);
            const nFine = vNoise(u * 85.0 * cosLat, v * 42.5);
            hField[y * W + x] = ((nBase - 0.5) * 0.42 + (nFine - 0.5) * 0.14) * reliefScale;
          }
        }

        const craters = [];
        for (let i = 0; i < craterCount; i++) {
          const cx = rng(seedOff + i * 13 + 1) * W;
          const cy = (0.06 + rng(seedOff + i * 13 + 2) * 0.88) * H;
          const r = (0.0045 + Math.pow(rng(seedOff + i * 13 + 3), 2.35) * maxRFrac) * H;
          const depth = (0.28 + rng(seedOff + i * 13 + 4) * 0.42) * reliefScale;
          const phase = rng(seedOff + i * 13 + 5) * Math.PI * 2;
          const brightRim = rng(seedOff + i * 13 + 6) > 0.78 ? ejectaStrength * (0.4 + rng(seedOff + i * 13 + 7) * 0.6) : 0.0;
          craters.push({ cx, cy, r, depth, phase, brightRim });
        }

        for (let ci = 0; ci < craters.length; ci++) {
          const cr = craters[ci];
          const maxD = cr.r * 1.38;
          const y0 = Math.max(0, Math.floor(cr.cy - maxD));
          const y1 = Math.min(H - 1, Math.ceil(cr.cy + maxD));
          const x0 = Math.floor(cr.cx - maxD);
          const x1 = Math.ceil(cr.cx + maxD);
          for (let y = y0; y <= y1; y++) {
            const dy = y - cr.cy;
            for (let xRaw = x0; xRaw <= x1; xRaw++) {
              const x = ((xRaw % W) + W) % W;
              let dx = x - cr.cx;
              if (dx > W * 0.5) dx -= W;
              if (dx < -W * 0.5) dx += W;
              const distSq = dx * dx + dy * dy;
              if (distSq > maxD * maxD) continue;
              const ang = Math.atan2(dy, dx);
              // Scalloped/polygonal natural rim perturbation (never a perfect geometric circle)
              const wobble = 1.0 + 0.055 * Math.sin(ang * 3.0 + cr.phase) + 0.035 * Math.cos(ang * 5.0 - cr.phase * 1.3);
              const d = (Math.sqrt(distSq) / cr.r) * wobble;
              const idx = y * W + x;
              const p = idx * 4;
              if (d < 1.02) {
                // Realistic flat-floored / steep-walled impact crater profile
                const wall = Math.pow(Math.max(0, Math.min(1, (d - 0.15) / 0.72)), 1.6);
                const bowl = (1.0 - wall) * cr.depth;
                const rim = Math.exp(-Math.pow((d - 0.92) / 0.10, 2)) * cr.depth * 0.42;
                const peak = (cr.r > H * 0.024 && d < 0.18) ? (1.0 - d / 0.18) * cr.depth * 0.28 : 0.0;
                hField[idx] = hField[idx] - bowl + rim + peak;
                // Subtle natural albedo darkening on deep floor only (no bright ring!)
                const floorDark = (1.0 - wall) * -10 * cr.depth;
                data[p] = clamp255(data[p] + floorDark);
                data[p + 1] = clamp255(data[p + 1] + floorDark);
                data[p + 2] = clamp255(data[p + 2] + floorDark);
              } else if (cr.brightRim > 0.01) {
                const rayMod = 0.45 + 0.55 * Math.sin(ang * 7.0 + cr.phase);
                const ej = Math.max(0, 1.0 - (d - 1.02) / 0.36) * cr.brightRim * rayMod * 18;
                data[p] = clamp255(data[p] + ej);
                data[p + 1] = clamp255(data[p + 1] + ej);
                data[p + 2] = clamp255(data[p + 2] + ej);
              }
            }
          }
        }

        // Strong directional 3D normal shading (crisp shadowed inner wall + sunlit opposite wall)
        for (let y = 0; y < H; y++) {
          const ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
          for (let x = 0; x < W; x++) {
            const xm = (x - 1 + W) % W, xp = (x + 1) % W;
            const idx = y * W + x;
            const gx = hField[y * W + xp] - hField[y * W + xm];
            const gy = hField[yp * W + x] - hField[ym * W + x];
            const rawSlope = -gx * 0.78 - gy * 0.62;
            const shade = Math.max(-82, Math.min(64, rawSlope * 760));
            const p = idx * 4;
            data[p] = clamp255(data[p] + shade);
            data[p + 1] = clamp255(data[p + 1] + shade);
            data[p + 2] = clamp255(data[p + 2] + shade);
            const bv = clamp255(128 + hField[idx] * 240);
            bData[p] = bv; bData[p + 1] = bv; bData[p + 2] = bv; bData[p + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        bg.putImageData(bImg, 0, 0);
      };

      if (id === 'ceres') {
        // Real NASA Dawn Ceres (1797450715959.jpeg): warm dusty stone-taupe gray + 1100 dense multi-scale 3D craters + Occator/Haulani faculae
        const img = g.createImageData(W, H);
        const d = img.data;
        for (let y = 0; y < H; y++) {
          const v = y / H;
          for (let x = 0; x < W; x++) {
            const u = x / W;
            const n = fbm(u * 10.0, v * 5.0, 5);
            const n2 = fbm(u * 32.0 + 3.1, v * 16.0 + 1.7, 4);
            const base = 128 + (n - 0.5) * 34 + (n2 - 0.5) * 18;
            const p = (y * W + x) * 4;
            d[p] = clamp255(base + 4);
            d[p + 1] = clamp255(base);
            d[p + 2] = clamp255(base - 6);
            d[p + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        // Dense multi-scale cratering: large/medium basins + hundreds of crisp small pockmark craters
        applyRealCraters(950, 0.048, 0.42, 1000, 1.38);
        // Occator Crater & Haulani bright salt spots (Cerealia & Vinalia Faculae)
        const ox = W * 0.54, oy = H * 0.48, or = H * 0.040;
        [[ox, oy, or * 0.24], [ox + or * 0.34, oy - or * 0.12, or * 0.13], [W * 0.42, H * 0.56, or * 0.18]].forEach(([sx, sy, sr]) => {
          const sg = g.createRadialGradient(sx, sy, 0.5, sx, sy, sr);
          sg.addColorStop(0, 'rgba(248, 252, 255, 0.94)');
          sg.addColorStop(0.50, 'rgba(218, 232, 246, 0.52)');
          sg.addColorStop(1, 'rgba(190, 205, 220, 0)');
          g.fillStyle = sg;
          g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
        });
      } else if (id === 'haumea') {
        g.fillStyle = '#c8ccd2';
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 650; i++) {
          const x = rng(i * 7 + 1) * W, y = rng(i * 7 + 2) * H;
          const rw = (0.03 + rng(i * 7 + 3) * 0.12) * W;
          const rh = (0.004 + rng(i * 7 + 4) * 0.012) * H;
          const v = Math.round(135 + rng(i * 7 + 5) * 95);
          g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.22)`;
          g.fillRect(x - rw * 0.5, y - rh * 0.5, rw, rh);
        }
        const dx = W * 0.44, dy = H * 0.50;
        const dg = g.createRadialGradient(dx, dy, H * 0.02, dx, dy, H * 0.18);
        dg.addColorStop(0, 'rgba(115, 86, 78, 0.72)');
        dg.addColorStop(0.55, 'rgba(135, 112, 108, 0.35)');
        dg.addColorStop(1, 'rgba(180, 182, 188, 0)');
        g.fillStyle = dg;
        g.beginPath(); g.arc(dx, dy, H * 0.18, 0, Math.PI * 2); g.fill();
        applyRealCraters(280, 0.030, 0.28, 2000, 1.05);
      } else if (id === 'makemake') {
        // Authentic Makemake (87864.jpg): rich marbled tholin-rust red, terracotta & pale cream-ochre icy highlands
        const img = g.createImageData(W, H);
        const d = img.data;
        for (let y = 0; y < H; y++) {
          const v = y / H;
          for (let x = 0; x < W; x++) {
            const u = x / W;
            const warpX = fbm(u * 6.0, v * 3.0, 3) * 0.24;
            const warpY = fbm(u * 6.0 + 5.2, v * 3.0 + 2.8, 3) * 0.18;
            const m1 = fbm((u + warpX) * 8.5, (v + warpY) * 4.2, 5);
            const m2 = fbm(u * 22.0 + 1.9, v * 11.0 + 4.3, 4);
            const t = Math.max(0, Math.min(1, (m1 * 0.72 + m2 * 0.28 - 0.22) / 0.56));
            // Blend deep tholin rust (#6d271c) -> terracotta (#b35842) -> pale cream-frost (#dfc2ae)
            let r, gr, b;
            if (t < 0.52) {
              const k = t / 0.52;
              r = 109 + (179 - 109) * k;
              gr = 39 + (88 - 39) * k;
              b = 28 + (66 - 28) * k;
            } else {
              const k = (t - 0.52) / 0.48;
              r = 179 + (223 - 179) * k;
              gr = 88 + (194 - 88) * k;
              b = 66 + (174 - 66) * k;
            }
            const grain = (vNoise(u * 96.0, v * 48.0) - 0.5) * 26;
            const p = (y * W + x) * 4;
            d[p] = clamp255(r + grain);
            d[p + 1] = clamp255(gr + grain * 0.8);
            d[p + 2] = clamp255(b + grain * 0.7);
            d[p + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        applyRealCraters(240, 0.034, 0.28, 3000, 1.55);
      } else {
        // Eris: icy blue-white surface with charcoal-slate regions & realistic 3D craters
        const img = g.createImageData(W, H);
        const d = img.data;
        for (let y = 0; y < H; y++) {
          const v = y / H;
          for (let x = 0; x < W; x++) {
            const u = x / W;
            const n = fbm(u * 9.0, v * 4.5, 5);
            const t = Math.max(0, Math.min(1, (n - 0.25) / 0.5));
            const r = 165 + t * 76, gr = 182 + t * 65, b = 204 + t * 50;
            const p = (y * W + x) * 4;
            d[p] = clamp255(r); d[p + 1] = clamp255(gr); d[p + 2] = clamp255(b); d[p + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        [[0.55, 0.34, 0.14], [0.59, 0.42, 0.11], [0.49, 0.30, 0.09], [0.56, 0.56, 0.06]].forEach(([ux, vy, ur]) => {
          for (let k = 0; k < 28; k++) {
            const px = (ux + (rng(k * 13 + ux * 100) - 0.5) * ur * 1.4) * W;
            const py = (vy + (rng(k * 23 + vy * 100) - 0.5) * ur * 1.4) * H;
            const pr = (0.015 + rng(k * 31) * 0.045) * H;
            const dg = g.createRadialGradient(px, py, 1, px, py, pr);
            dg.addColorStop(0, 'rgba(72, 84, 102, 0.58)');
            dg.addColorStop(1, 'rgba(72, 84, 102, 0)');
            g.fillStyle = dg;
            g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
          }
        });
        applyRealCraters(320, 0.036, 0.38, 4000, 1.28);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      const bTex = new THREE.CanvasTexture(bc);
      bTex.anisotropy = 8;
      bTex.needsUpdate = true;
      return { map: tex, bumpMap: bTex };
    }

    function makePlanetMaps(id) {
      const W = (id === 'mars' || id === 'saturn' || id === 'jupiter') ? 1024 : 512, H = (id === 'mars' || id === 'saturn' || id === 'jupiter') ? 512 : 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const img = g.createImageData(W, H);
      const data = img.data;

      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bg = bc.getContext('2d');
      const bImg = bg.createImageData(W, H);
      const bData = bImg.data;

      // Precompute craters for Moon & Mars
      const craters = [];
      if (id === 'moon' || id === 'mars') {
        const cnt = id === 'moon' ? 95 : 35;
        for (let i = 0; i < cnt; i++) {
          craters.push({
            u: hash2(i, 1, 91),
            v: 0.1 + 0.8 * hash2(i, 2, 91),
            r: (id === 'moon' ? 0.012 : 0.009) + Math.pow(hash2(i, 3, 91), 2.4) * (id === 'moon' ? 0.065 : 0.03),
            brightRays: id === 'moon' && i < 6
          });
        }
      }

      for (let py = 0; py < H; py++) {
        const v = py / H;
        const lat = (v - 0.5) * Math.PI; // -pi/2 .. pi/2
        const cosLat = Math.max(0.15, Math.cos(lat));

        for (let px = 0; px < W; px++) {
          const u = px / W;
          const idx = (py * W + px) * 4;
          let r = 128, gr = 128, b = 128, h = 0.5;

          if (id === 'moon') {
            const maria = fbmSeamless(u, v, 6, 5, 11);
            const micro = fbmSeamless(u, v, 24, 3, 29);
            const isMare = maria < 0.46;
            const mareBlend = Math.max(0, Math.min(1, (0.49 - maria) / 0.12));
            // Highlands ~ 195-225, Maria ~ 75-110
            let lum = 205 * (1 - mareBlend) + 88 * mareBlend + (micro - 0.5) * 42;
            let elev = (1 - mareBlend) * 0.58 + micro * 0.22;

            // Craters with raised rim & depressed bowl
            for (let k = 0; k < craters.length; k++) {
              const cr = craters[k];
              let du = Math.abs(u - cr.u);
              if (du > 0.5) du = 1 - du;
              du *= cosLat;
              const dv = v - cr.v;
              const dist = Math.sqrt(du * du + dv * dv);
              if (dist < cr.r * 1.45) {
                const t = dist / cr.r;
                if (t < 0.78) {
                  const bowl = Math.cos((t / 0.78) * Math.PI * 0.5);
                  elev -= bowl * 0.35;
                  lum -= bowl * 24;
                } else if (t < 1.15) {
                  const rim = Math.sin(((t - 0.78) / 0.37) * Math.PI);
                  elev += rim * 0.28;
                  lum += rim * 34;
                }
              } else if (cr.brightRays && dist < cr.r * 4.2) {
                const ang = Math.atan2(dv, du);
                const ray = Math.max(0, Math.sin(ang * 9 + k) * Math.cos(ang * 5));
                lum += ray * (1 - dist / (cr.r * 4.2)) * 28;
              }
            }
            lum = Math.max(25, Math.min(245, lum));
            r = lum * 0.99; gr = lum * 0.98; b = lum * 0.96;
            h = Math.max(0, Math.min(1, elev));
          } else if (id === 'mars') {
            const terrain = fbmSeamless(u, v, 10, 6, 43);
            const detail = fbmSeamless(u, v, 42, 4, 67);
            const micro = fbmSeamless(u, v, 96, 2, 83);
            const darkBasalt = Math.max(0, Math.min(1, (0.46 - terrain) / 0.10));
            // Rusty ochre highlands + dark Syrtis Major basaltic plains
            r = 216 * (1 - darkBasalt) + 94 * darkBasalt + (detail - 0.5) * 40 + (micro - 0.5) * 20;
            gr = 108 * (1 - darkBasalt) + 48 * darkBasalt + (detail - 0.5) * 26 + (micro - 0.5) * 14;
            b = 62 * (1 - darkBasalt) + 38 * darkBasalt + (detail - 0.5) * 18 + (micro - 0.5) * 10;
            h = 0.45 + terrain * 0.35 + (detail - 0.5) * 0.24 + (micro - 0.5) * 0.12;

            // Polar ice caps with irregular jagged edge
            const polarEdge = 0.08 + terrain * 0.045;
            if (v < polarEdge || v > 1 - polarEdge) {
              const capStrength = v < polarEdge ? Math.min(1, (polarEdge - v) * 45) : Math.min(1, (v - (1 - polarEdge)) * 45);
              r = r * (1 - capStrength) + 242 * capStrength;
              gr = gr * (1 - capStrength) + 245 * capStrength;
              b = b * (1 - capStrength) + 250 * capStrength;
              h = Math.max(h, 0.75);
            }
          } else if (id === 'jupiter') {
            const turb = fbmSeamless(u, v, 10, 4, 103);
            const fine = fbmSeamless(u, v, 32, 3, 131);
            // Warp latitude with turbulence for realistic cloud festoons
            const wv = v + (turb - 0.5) * 0.055 + Math.sin(u * Math.PI * 6 + turb * 4) * 0.012;
            const bandWave = Math.sin(wv * Math.PI * 13) * 0.5 + 0.5;
            const subBand = Math.cos(wv * Math.PI * 25 + turb * 2.5) * 0.5 + 0.5;

            // Cream/ochre zones vs rust-brown belts
            const zoneMix = bandWave * 0.72 + subBand * 0.28;
            r = 148 + zoneMix * 92 + (fine - 0.5) * 24;
            gr = 96 + zoneMix * 124 + (fine - 0.5) * 20;
            b = 62 + zoneMix * 126 + (fine - 0.5) * 18;

            // Polar darkening (cooler greyish-brown poles)
            const pole = Math.pow(Math.abs(v - 0.5) * 2, 2.2);
            r = r * (1 - pole * 0.45) + 95 * pole * 0.45;
            gr = gr * (1 - pole * 0.45) + 88 * pole * 0.45;
            b = b * (1 - pole * 0.45) + 84 * pole * 0.45;

            // High-contrast Great Red Spot at southern tropical belt with bright Red Spot Hollow collar
            let du = u - 0.34;
            if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
            const dv = (v - 0.62) * 1.9;
            const grsDist = Math.sqrt(du * du * 88 + dv * dv * 175);
            if (grsDist < 1.55) {
              // Pale cream collar ("Red Spot Hollow") framing the vortex for crisp contrast
              const collar = Math.exp(-Math.pow((grsDist - 1.08) / 0.24, 2)) * 0.62;
              r = r * (1 - collar) + 244 * collar;
              gr = gr * (1 - collar) + 234 * collar;
              b = b * (1 - collar) + 214 * collar;
              if (grsDist < 1.05) {
                const ang = Math.atan2(dv, du);
                const swirl = Math.sin(grsDist * 13 - ang * 2 + turb * 3.0) * 0.5 + 0.5;
                const t = Math.max(0, Math.min(1, (grsDist - 0.58) / 0.44));
                const spotMask = 1 - t * t * (3 - 2 * t);
                const coreDark = Math.exp(-Math.pow(grsDist / 0.34, 2));
                const sr = 216 - coreDark * 48 + swirl * 26;
                const sg = 62 - coreDark * 26 + swirl * 28;
                const sb = 32 - coreDark * 12 + swirl * 14;
                r = r * (1 - spotMask) + sr * spotMask;
                gr = gr * (1 - spotMask) + sg * spotMask;
                b = b * (1 - spotMask) + sb * spotMask;
              }
            }
            h = 0.5 + (zoneMix - 0.5) * 0.15;
          } else if (id === 'mercury') {
            const terrain = fbmSeamless(u, v, 10, 4, 301);
            const micro = fbmSeamless(u, v, 30, 3, 317);
            const lum = 108 + terrain * 68 + (micro - 0.5) * 32;
            r = lum * 0.98; gr = lum * 0.96; b = lum * 0.94;
            h = terrain * 0.65 + micro * 0.35;
          } else if (id === 'venus') {
            const turb = fbmSeamless(u, v, 6, 4, 401);
            const wv = v + (turb - 0.5) * 0.06;
            const swirl = Math.sin(wv * Math.PI * 6 + turb * 2.5) * 0.5 + 0.5;
            // Real visual appearance of Venus in a telescope: dazzling white / faintest ivory clouds
            r = 242 + swirl * 13; gr = 241 + swirl * 13; b = 234 + swirl * 16;
            h = 0.5;
          } else if (id === 'uranus') {
            const band = Math.sin(v * Math.PI * 6) * 0.5 + 0.5;
            r = 128 + band * 24; gr = 212 + band * 22; b = 224 + band * 20;
            h = 0.5;
          } else if (id === 'neptune') {
            const turb = fbmSeamless(u, v, 8, 3, 501);
            const band = Math.sin((v + (turb - 0.5) * 0.03) * Math.PI * 10) * 0.5 + 0.5;
            r = 42 + band * 28; gr = 92 + band * 48; b = 206 + band * 38;
            h = 0.5;
          } else if (id === 'pluto') {
            const terrain = fbmSeamless(u, v, 8, 5, 601);
            const detail = fbmSeamless(u, v, 32, 3, 619);
            // Warm tan-ochre New Horizons icy crust
            r = 188 + terrain * 42 + (detail - 0.5) * 26;
            gr = 158 + terrain * 36 + (detail - 0.5) * 22;
            b = 128 + terrain * 30 + (detail - 0.5) * 18;
            // Deep espresso-brown Cthulhu Macula across lower-left equatorial belt
            let duBelt = u - 0.42; if (duBelt > 0.5) duBelt -= 1; if (duBelt < -0.5) duBelt += 1;
            const beltNoise = (terrain - 0.5) * 0.06;
            const beltMask = Math.max(0, 1 - Math.hypot((duBelt + beltNoise) * 2.4, (v - 0.64 + beltNoise) * 5.2));
            const tholin = Math.pow(beltMask, 1.15) * (0.82 + terrain * 0.18);
            r = r * (1 - tholin) + 64 * tholin;
            gr = gr * (1 - tholin) + 34 * tholin;
            b = b * (1 - tholin) + 20 * tholin;
            // Iconic bright cream Tombaugh Regio Heart (Sputnik Planitia) on lower-right
            let du = u - 0.55; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
            const dv = v - 0.57;
            const lobeL = Math.hypot((du + 0.032) * 8.2, (dv + 0.01) * 5.6);
            const lobeR = Math.hypot((du - 0.038) * 7.6, (dv - 0.01) * 6.0);
            const tip = Math.hypot(du * 9.5, (dv - 0.075) * 7.2);
            const heartMask = Math.max(0, 1 - Math.min(lobeL, lobeR, tip));
            if (heartMask > 0) {
              const m = Math.pow(heartMask, 0.48);
              r = r * (1 - m) + 238 * m;
              gr = gr * (1 - m) + 216 * m;
              b = b * (1 - m) + 188 * m;
            }
            h = 0.4 + terrain * 0.4 + (detail - 0.5) * 0.25;
          } else if (id === 'ceres') {
            const terrain = fbmSeamless(u, v, 10, 4, 701);
            const c = 102 + terrain * 54;
            r = c; gr = c * 0.99; b = c * 0.97;
            // Bright Occator crater salt spots
            let du = u - 0.52; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
            const dOcc = Math.hypot(du * 12, (v - 0.48) * 12);
            if (dOcc < 0.7) { const m = 1 - dOcc / 0.7; r += 110 * m; gr += 112 * m; b += 115 * m; }
            h = 0.4 + terrain * 0.5;
          } else if (id === 'haumea') {
            const terrain = fbmSeamless(u, v, 6, 3, 719);
            r = 212 + terrain * 32; gr = 220 + terrain * 28; b = 232 + terrain * 22;
            let du = u - 0.45; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
            const spot = Math.max(0, 1 - Math.hypot(du * 5, (v - 0.5) * 5));
            r -= spot * 48; gr -= spot * 68; b -= spot * 72;
            h = 0.5;
          } else if (id === 'makemake') {
            const terrain = fbmSeamless(u, v, 8, 4, 733);
            r = 168 + terrain * 48; gr = 102 + terrain * 36; b = 68 + terrain * 26;
            h = 0.45 + terrain * 0.35;
          } else if (id === 'eris') {
            const terrain = fbmSeamless(u, v, 8, 3, 751);
            r = 216 + terrain * 34; gr = 222 + terrain * 30; b = 230 + terrain * 24;
            h = 0.5 + terrain * 0.25;
          } else if (id === 'saturn') {
            const turb = fbmSeamless(u, v, 14, 5, 211);
            const jet = fbmSeamless(u, v, 42, 3, 229);
            const wv = v + (turb - 0.5) * 0.018 + (jet - 0.5) * 0.005;
            const band = Math.sin(wv * Math.PI * 18) * 0.5 + 0.5;
            const fine = Math.cos(wv * Math.PI * 44) * 0.5 + 0.5;
            const microBand = Math.sin(wv * Math.PI * 86) * 0.5 + 0.5;
            const mix = band * 0.58 + fine * 0.27 + microBand * 0.15;
            // Crisp pale gold, butterscotch, ochre & cream atmospheric bands
            r = 176 + mix * 68 + (turb - 0.5) * 18 + (jet - 0.5) * 10;
            gr = 148 + mix * 70 + (turb - 0.5) * 16 + (jet - 0.5) * 10;
            b = 102 + mix * 64 + (turb - 0.5) * 12 + (jet - 0.5) * 8;

            // Subtle darker north/south polar hexagon tint
            const pole = Math.pow(Math.abs(v - 0.5) * 2, 2.5);
            r = r * (1 - pole * 0.4) + 115 * pole * 0.4;
            gr = gr * (1 - pole * 0.4) + 122 * pole * 0.4;
            b = b * (1 - pole * 0.4) + 110 * pole * 0.4;
            h = 0.5;
          }

          data[idx] = Math.max(0, Math.min(255, Math.round(r)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(gr)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
          data[idx + 3] = 255;

          const bv = Math.max(0, Math.min(255, Math.round(h * 255)));
          bData[idx] = bv; bData[idx + 1] = bv; bData[idx + 2] = bv; bData[idx + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      bg.putImageData(bImg, 0, 0);

      // High-frequency regolith & micro-crater detail pass for high-mag zoom (ceres, haumea, makemake, eris)
      if (id === 'ceres' || id === 'haumea' || id === 'makemake' || id === 'eris') {
        const rng = (s) => hash2(s, 17, 773);
        for (let m = 0; m < 1400; m++) {
          const mx = rng(m * 17 + 31) * W;
          const my = (0.04 + rng(m * 17 + 32) * 0.92) * H;
          const mr = (0.0012 + Math.pow(rng(m * 17 + 33), 2.4) * 0.009) * H;
          const bright = rng(m * 17 + 34) > 0.48;
          g.fillStyle = bright ? 'rgba(245,248,255,0.16)' : 'rgba(20,24,34,0.22)';
          g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
          bg.fillStyle = bright ? 'rgba(220,220,220,0.28)' : 'rgba(38,38,38,0.28)';
          bg.beginPath(); bg.arc(mx, my, mr * 1.15, 0, Math.PI * 2); bg.fill();
        }

      }
      const map = new THREE.CanvasTexture(c);
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 4;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = THREE.RepeatWrapping;
      return { map, bumpMap };
    }

    // 1D radial texture mapped onto RingGeometry (C ring -> B ring -> Cassini Division -> A ring -> Encke gap)
    function makeSaturnRingRadialTexture() {
      const W = 4096, H = 8;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
      for (let x = 0; x < W; x++) {
        const t = x / W;
        const ripple = Math.sin(t * 72) * 0.036 + Math.cos(t * 195) * 0.024 + Math.sin(t * 480) * 0.016;
        let r = 235, gr = 218, b = 185, alpha = 0;
        if (t < 0.16) {
          const fadeIn = ss(0.0, 0.020, t);
          const toB = ss(0.150, 0.16, t);
          alpha = fadeIn * (0.40 + t * 1.1) * (1 - toB) + toB * 0.99;
          r = 106 * (1 - toB) + 250 * toB;
          gr = 98 * (1 - toB) + 234 * toB;
          b = 88 * (1 - toB) + 198 * toB;
        } else if (t < 0.576) {
          alpha = 1.0;
          const shade = Math.sin((t - 0.16) * 42) * 11 + ripple * 135;
          r = 252 + shade; gr = 236 + shade; b = 200 + shade * 0.82;
        } else if (t < 0.654) {
          // Crisp, high-contrast Cassini Division
          const inEdge = ss(0.576, 0.580, t);
          const outEdge = ss(0.650, 0.654, t);
          const inGap = inEdge * (1 - outEdge);
          alpha = 0.99 * (1 - inGap) + 0.18 * inGap;
          r = 244 * (1 - inGap) + 18 * inGap;
          gr = 228 * (1 - inGap) + 16 * inGap;
          b = 194 * (1 - inGap) + 16 * inGap;
        } else if (t < 0.962) {
          const encke = ss(0.874, 0.876, t) * (1 - ss(0.888, 0.890, t));
          const keeler = ss(0.946, 0.948, t) * (1 - ss(0.951, 0.953, t));
          const gap = Math.max(encke, keeler);
          const fadeOut = 1 - ss(0.956, 0.962, t);
          const shade = ripple * 125;
          alpha = (0.99 * (1 - gap) + 0.22 * gap) * fadeOut;
          r = (234 + shade) * (1 - gap) + 24 * gap;
          gr = (218 + shade) * (1 - gap) + 22 * gap;
          b = (184 + shade * 0.82) * (1 - gap) + 20 * gap;
        } else {
          // Thin anti-aliased F Ring
          alpha = ss(0.974, 0.979, t) * (1 - ss(0.986, 0.991, t)) * 0.58;
          r = 232; gr = 216; b = 186;
        }
        g.fillStyle = `rgba(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(gr)))},${Math.max(0, Math.min(255, Math.round(b)))},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
        g.fillRect(x, 0, 1, H);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.generateMipmaps = true;
      tex.anisotropy = 16;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      return tex;
    }

    function makeAtmosphereMesh(radius, hexColor, intensity = 0.45) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color(hexColor) },
          intensity: { value: intensity }
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          uniform float intensity;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
            float glow = pow(rim, 3.2) * intensity;
            gl_FragColor = vec4(glowColor, glow);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide
      });
      return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.035, 32, 32), mat);
    }

