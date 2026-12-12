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
      const tubeMat = new THREE.MeshStandardMaterial({
        color: tubeColors[sc.id] || 0x94a3b8,
        roughness: 0.34,
        metalness: 0.48
      });

      const isDob = (sc.id === 'dob250' || sc.id === 'dob600') && tripod.tier < 5;
      const isOmni = !!tripod.full360;
      const isPier = tripod.tier === 5 && !isOmni;
      const mountWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.18 });
      const mountGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.32, metalness: 0.45 });
      if (isDob) {
        const dobBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.31, 0.78, 24),
          new THREE.MeshStandardMaterial({ color: 0x3b1c0a, roughness: 0.82 })
        );
        dobBase.position.y = 0.39;
        scopeRig.add(dobBase);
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
        window.scopeMountHeadPivot.add(cwGroup);
      }

      const tRadius = Math.min(0.155, 0.040 + (sc.aperture / 380) * 0.085);
      const tLen = Math.min(1.22, 0.36 + (sc.focal / 1800) * 0.64);

      scopeTubePivot = new THREE.Group();
      scopeTubePivot.position.y = (isDob ? 0.90 : (tripod.tier >= 3 ? 1.21 : 1.07)) + tRadius + 0.024;
      scopeRig.add(scopeTubePivot);
      // Hollow open-ended optical tube + matte black velvet interior + internal light-baffle rings
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(tRadius, tRadius, tLen, 28, 1, true), tubeMat);
      tube.rotation.x = Math.PI / 2;
      const innerTube = new THREE.Mesh(
        new THREE.CylinderGeometry(tRadius * 0.96, tRadius * 0.96, tLen * 0.99, 28, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x030508, roughness: 0.98, metalness: 0.02, side: THREE.BackSide })
      );
      innerTube.rotation.x = Math.PI / 2;
      const baffleMat = new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.96, metalness: 0.05 });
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
      scopeTubePivot.add(tube, innerTube, rearSeal);

      // Anodized accent rings + tube clamps + dovetail rail
      [-tLen * 0.20, tLen * 0.20].forEach(zPos => {
        const ringClamp = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 1.06, tRadius * 1.06, 0.026, 24, 1, true), metalSilver);
        ringClamp.rotation.x = Math.PI / 2;
        ringClamp.position.z = zPos;
        scopeTubePivot.add(ringClamp);
      });
      const dovetail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, tLen * 0.46), metalOrange);
      dovetail.position.set(0, -tRadius - 0.01, 0);
      scopeTubePivot.add(dovetail);

      // Top carry handle / accessory rail + brass dovetail locking knobs
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, tLen * 0.42), metalDark);
      topRail.position.set(0, tRadius + 0.032, 0);
      scopeTubePivot.add(topRail);
      [-tLen * 0.16, tLen * 0.16].forEach(rz => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.028, 8), metalSilver);
        post.position.set(0, tRadius + 0.016, rz);
        scopeTubePivot.add(post);
      });
      const brassKnobMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
      [-0.08, 0.08].forEach(kz => {
        const lockKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.032, 10), brassKnobMat);
        lockKnob.rotation.z = Math.PI / 2;
        lockKnob.position.set(0.036, -tRadius - 0.01, kz);
        scopeTubePivot.add(lockKnob);
      });

      // Realistic Dew Shield (Бленда) + recessed orange accent ring
      const dewLen = tLen * 0.22;
      const dewShield = new THREE.Mesh(
        new THREE.CylinderGeometry(tRadius * 1.05, tRadius * 1.02, dewLen, 28, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide })
      );
      dewShield.rotation.x = Math.PI / 2;
      dewShield.position.z = -tLen * 0.5 - dewLen * 0.45;
      scopeTubePivot.add(dewShield);

      const frontRing = new THREE.Mesh(new THREE.TorusGeometry(tRadius * 1.02, 0.016, 10, 28), metalOrange);
      frontRing.position.z = -tLen * 0.5;
      scopeTubePivot.add(frontRing);

      const isReflector = (sc.id === 'newt130' || sc.id === 'newt150' || isDob || sc.id === 'rc500' || sc.id === 'rc800' || sc.id === 'admin_hyper');
      const isNewt = (sc.id === 'newt130' || sc.id === 'newt150' || isDob);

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
          // Subtle reflected sky glint + central collimation donut ring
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

        // 3 mirror-cell retaining clips around primary mirror edge
        for (let c = 0; c < 3; c++) {
          const ca = (c / 3) * Math.PI * 2 + 0.4;
          const clip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.012), metalDark);
          clip.position.set(Math.cos(ca) * tRadius * 0.88, Math.sin(ca) * tRadius * 0.88, tLen * 0.432);
          scopeTubePivot.add(clip);
        }

        // Secondary spider vanes + secondary mirror recessed inside front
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
          // Ritchey-Chretien Cassegrain central primary baffle cone + front hyperbolic secondary
          const casBaffle = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.12, tRadius * 0.18, tLen * 0.28, 16), baffleMat);
          casBaffle.rotation.x = Math.PI / 2;
          casBaffle.position.z = tLen * 0.30;
          const sec = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 0.25, tRadius * 0.27, 0.032, 18), metalDark);
          sec.rotation.x = Math.PI / 2;
          sec.position.z = secZ;
          scopeTubePivot.add(casBaffle, sec);
        }
      } else {
        // Multi-coated Refractor Doublet Objective Lenses with curved AR reflection texture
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
          color: 0x065f46,
          emissive: 0x10b981,
          emissiveIntensity: 0.55,
          roughness: 0.05,
          metalness: 0.82,
          transparent: true,
          opacity: 0.62,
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
      }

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
      scopeTubePivot.add(finder, finderRing1, finderRing2, finderLens);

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

      // 90-degree Star Diagonal prism for refractors / astrograph (just like real scopes!)
      if (!isNewt) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, 0.052), metalDark);
        diag.position.set(0, 0, tLen * 0.5 + 0.095);
        scopeTubePivot.add(diag);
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
      if (ownedOptics.includes('autofocus')) {
        const eafBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.044, 0.044),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.72 })
        );
        eafBox.position.set(isNewt ? (-tRadius - 0.042) : 0.048, isNewt ? 0.02 : -0.025, isNewt ? (knob.position.z - 0.042) : knob.position.z);
        const eafLed = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        eafLed.position.set(eafBox.position.x, eafBox.position.y + 0.023, eafBox.position.z + 0.016);
        scopeTubePivot.add(eafBox, eafLed);
      }

      // Rear mirror cell / cooling fan housing
      const rearCell = new THREE.Mesh(new THREE.CylinderGeometry(tRadius * 1.02, tRadius * 0.96, 0.045, 24), metalDark);
      rearCell.rotation.x = Math.PI / 2;
      rearCell.position.z = tLen * 0.5 + 0.012;
      scopeTubePivot.add(rearCell);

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
      if (isNewt) {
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
      const hasGoTo = ownedOptics.includes('goto_mount');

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

        if (hasGoTo) {
          const pwrCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.54, 0.14, 0.32),
            new THREE.Vector3(-0.24, 0.35, 0.15),
            new THREE.Vector3(-0.06, 0.65, 0.06),
            new THREE.Vector3(0.09, 1.03, 0.02)
          ]);
          scopeRig.add(new THREE.Mesh(new THREE.TubeGeometry(pwrCurve, 20, 0.005, 6, false), cableMat));
        }

        if (hasLaptop) {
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
          if (!window._laptopScreenTex) {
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
        ? RARE_EVENTS_TEMPLATES.filter(t => t.id !== 'iss')
        : RARE_EVENTS_TEMPLATES;
      const tpl = (typeof forceIdx === 'number')
        ? RARE_EVENTS_TEMPLATES[forceIdx % RARE_EVENTS_TEMPLATES.length]
        : pool[Math.floor(Math.random() * pool.length)];
      activeRareEvent = {
        ...tpl,
        isRareEvent: true,
        reqTier: 1,
        az0: -38 + Math.random() * 76,
        alt0: 26 + Math.random() * 34,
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
      mat.customProgramCacheKey = () => `cosmic_${isRing?1:0}_${isSaturn?1:0}_${ringBUniform?1:0}_${isMoonRim?1:0}_${isRocky?1:0}_${isDwarfRim?1:0}_${isUltraRes?1:0}_${hasMoonShadows?1:0}`;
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
        if (hasMoonShadows) {
          shader.uniforms.uMoonShadows = moonShadowsUniform;
          shader.uniforms.uPlanetWorldPos = planetWorldPosUniform;
        }

        let vHeader = 'uniform vec3 uCosmicSunDir;\nvarying vec3 vCosmicSunView;\n';
        let vBegin = '#include <begin_vertex>\n  vCosmicSunView = normalize((viewMatrix * vec4(normalize(uCosmicSunDir), 0.0)).xyz);\n';
        if (isMoonRim) {
          vHeader += 'varying vec2 vMoonUv;\n';
          vBegin += '  vMoonUv = uv;\n';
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
        if (isMoonRim) fHeader += 'varying vec2 vMoonUv;\n';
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
             totalEmissiveRadiance *= smoothstep(-0.04, 0.15, cNdotL);`;

        frag = frag.replace('#include <lights_fragment_end>', lightReplace);
        shader.fragmentShader = frag;
      };
    }
    function updateSunLightForPhase(targetObj) {
      const obj = targetObj || CELESTIAL_OBJECTS.find(o => o.id === 'moon');
      if (!obj || obj.isNebula || obj.isGalaxy || obj.isBlackHole) return;
      const sunDir = computeSunDirForObj(obj);
      if (obj.id === 'moon' || ['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) moonSunDirUniform.value.copy(sunDir);
      sunLight.position.copy(sunDir.clone().multiplyScalar(120));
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
      const W = maxTex >= 4096 ? 4096 : 2048;
      const H = W / 2;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');

      // Warm tan-ochre upper crust matching New Horizons
      const baseGrad = g.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0, '#c6a584');
      baseGrad.addColorStop(0.32, '#d5b38f');
      baseGrad.addColorStop(0.66, '#b08660');
      baseGrad.addColorStop(1, '#8c6747');
      g.fillStyle = baseGrad;
      g.fillRect(0, 0, W, H);

      const seedRng = (s) => {
        let x = Math.sin(s * 12.9898 + 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      for (let i = 0; i < 360; i++) {
        const px = seedRng(i * 3 + 1) * W;
        const py = (0.12 + seedRng(i * 3 + 2) * 0.76) * H;
        const pr = (0.028 + seedRng(i * 3 + 3) * 0.085) * H;
        const dark = seedRng(i * 5 + 7) > 0.45;
        const rg = g.createRadialGradient(px, py, 0, px, py, pr);
        rg.addColorStop(0, dark ? 'rgba(84, 52, 30, 0.11)' : 'rgba(238, 216, 190, 0.10)');
        rg.addColorStop(0.55, dark ? 'rgba(84, 52, 30, 0.05)' : 'rgba(238, 216, 190, 0.04)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
      }

      // Deep dark espresso-brown Cthulhu Macula across lower-left quadrant (u=0.30..0.52, v=0.52..0.88)
      g.save();
      const cthuluBlobs = [
        [0.43, 0.68, 0.12, 0.11, -0.2],
        [0.37, 0.70, 0.13, 0.11, 0.15],
        [0.31, 0.64, 0.11, 0.09, -0.1],
        [0.47, 0.76, 0.10, 0.08, 0.2],
        [0.50, 0.82, 0.10, 0.06, 0.05],
        [0.41, 0.80, 0.12, 0.08, -0.15]
      ];
      cthuluBlobs.forEach(([ux, vy, rx, ry, rot]) => {
        g.save();
        g.translate(ux * W, vy * H);
        g.rotate(rot);
        g.scale(1, ry / rx);
        const cg = g.createRadialGradient(0, 0, rx * W * 0.18, 0, 0, rx * W);
        cg.addColorStop(0, 'rgba(34, 14, 6, 0.97)');
        cg.addColorStop(0.62, 'rgba(54, 25, 12, 0.90)');
        cg.addColorStop(1, 'rgba(54, 25, 12, 0)');
        g.fillStyle = cg;
        g.beginPath(); g.arc(0, 0, rx * W, 0, Math.PI * 2); g.fill();
        g.restore();
      });
      for (let i = 0; i < 950; i++) {
        const u = 0.26 + seedRng(i * 7 + 11) * 0.27;
        const v = 0.52 + seedRng(i * 7 + 12) * 0.34;
        const r = (0.002 + seedRng(i * 7 + 13) * 0.014) * H;
        g.fillStyle = seedRng(i * 11) > 0.28 ? 'rgba(32, 13, 5, 0.68)' : 'rgba(130, 86, 54, 0.32)';
        g.beginPath(); g.arc(u * W, v * H, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // Huge, crisp Tombaugh Regio Heart on lower-right (u=0.49..0.67, v=0.42..0.79)
      g.save();
      const hx = 0.555 * W, hy = 0.59 * H;
      const hHalo = g.createRadialGradient(hx, hy, H * 0.06, hx, hy, H * 0.28);
      hHalo.addColorStop(0, 'rgba(246, 232, 214, 0.55)');
      hHalo.addColorStop(1, 'rgba(246, 232, 214, 0)');
      g.fillStyle = hHalo;
      g.beginPath(); g.arc(hx, hy, H * 0.28, 0, Math.PI * 2); g.fill();

      // Left smooth cream lobe (Sputnik Planitia)
      g.save();
      g.beginPath();
      g.moveTo(0.498 * W, 0.48 * H);
      g.bezierCurveTo(0.468 * W, 0.52 * H, 0.468 * W, 0.65 * H, 0.502 * W, 0.72 * H);
      g.bezierCurveTo(0.522 * W, 0.765 * H, 0.548 * W, 0.785 * H, 0.562 * W, 0.75 * H);
      g.bezierCurveTo(0.568 * W, 0.67 * H, 0.558 * W, 0.55 * H, 0.544 * W, 0.50 * H);
      g.bezierCurveTo(0.525 * W, 0.465 * H, 0.508 * W, 0.465 * H, 0.498 * W, 0.48 * H);
      g.closePath();
      const leftGrad = g.createRadialGradient(0.518 * W, 0.60 * H, H * 0.02, 0.518 * W, 0.60 * H, H * 0.18);
      leftGrad.addColorStop(0, '#f8ecdc');
      leftGrad.addColorStop(0.76, '#ebd7be');
      leftGrad.addColorStop(1, '#d3b695');
      g.fillStyle = leftGrad;
      g.fill();
      g.restore();

      // Right highland lobe of the heart
      g.save();
      g.beginPath();
      g.moveTo(0.542 * W, 0.515 * H);
      g.bezierCurveTo(0.576 * W, 0.47 * H, 0.625 * W, 0.50 * H, 0.630 * W, 0.58 * H);
      g.bezierCurveTo(0.632 * W, 0.665 * H, 0.596 * W, 0.74 * H, 0.555 * W, 0.77 * H);
      g.bezierCurveTo(0.542 * W, 0.715 * H, 0.534 * W, 0.585 * H, 0.542 * W, 0.515 * H);
      g.closePath();
      const rightGrad = g.createRadialGradient(0.585 * W, 0.60 * H, H * 0.02, 0.585 * W, 0.60 * H, H * 0.17);
      rightGrad.addColorStop(0, '#f0dcc5');
      rightGrad.addColorStop(0.75, '#dcc1a2');
      rightGrad.addColorStop(1, 'rgba(196, 162, 130, 0.42)');
      g.fillStyle = rightGrad;
      g.fill();
      g.restore();

      for (let i = 0; i < 240; i++) {
        const u = 0.545 + seedRng(i * 13 + 3) * 0.075;
        const v = 0.50 + seedRng(i * 13 + 4) * 0.24;
        const r = (0.002 + seedRng(i * 13 + 5) * 0.006) * H;
        g.fillStyle = 'rgba(148, 110, 78, 0.22)';
        g.beginPath(); g.arc(u * W, v * H, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();

      // Crisp 4K craters across upper & side highlands
      for (let i = 0; i < 1400; i++) {
        const u = seedRng(i * 17 + 1);
        const v = 0.06 + seedRng(i * 17 + 2) * 0.88;
        if (u > 0.475 && u < 0.56 && v > 0.48 && v < 0.74) continue;
        const cr = (0.0016 + Math.pow(seedRng(i * 17 + 3), 2.5) * 0.017) * H;
        const cx = u * W, cy = v * H;
        g.fillStyle = 'rgba(48, 28, 16, 0.46)';
        g.beginPath(); g.arc(cx, cy, cr, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(244, 224, 198, 0.36)';
        g.lineWidth = Math.max(1, cr * 0.22);
        g.beginPath(); g.arc(cx - cr * 0.12, cy - cr * 0.12, cr * 0.96, -Math.PI * 0.8, Math.PI * 0.25); g.stroke();
      }

      const map = new THREE.CanvasTexture(c);
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = 8;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.magFilter = THREE.LinearFilter;
      return { map, bumpMap: null };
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
      const W = maxTex >= 2048 ? 2048 : 1024;
      const H = Math.floor(W / 2);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bg = bc.getContext('2d');
      const rng = (s) => {
        const x = Math.sin(s * 12.9898 + 78.233) * 43758.5453;
        return x - Math.floor(x);
      };

      if (id === 'ceres') {
        // Heavily cratered rocky gray dwarf planet + bright Occator salt spots
        g.fillStyle = '#787b80';
        g.fillRect(0, 0, W, H);
        bg.fillStyle = '#808080';
        bg.fillRect(0, 0, W, H);
        for (let i = 0; i < 420; i++) {
          const x = rng(i * 5 + 1) * W, y = rng(i * 5 + 2) * H;
          const rad = (0.02 + rng(i * 5 + 3) * 0.11) * H;
          const v = Math.round(92 + rng(i * 5 + 4) * 58);
          const gr = g.createRadialGradient(x, y, 1, x, y, rad);
          gr.addColorStop(0, `rgba(${v},${v},${v + 2},0.35)`);
          gr.addColorStop(1, `rgba(${v},${v},${v + 2},0)`);
          g.fillStyle = gr;
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        }
        // 320 multi-scale impact craters (color + bump relief)
        for (let i = 0; i < 320; i++) {
          const x = rng(i * 11 + 7) * W, y = (0.06 + rng(i * 11 + 8) * 0.88) * H;
          const r = (0.004 + Math.pow(rng(i * 11 + 9), 2.1) * 0.055) * H;
          // Bright rim
          g.strokeStyle = 'rgba(205, 208, 214, 0.48)';
          g.lineWidth = Math.max(1.2, r * 0.16);
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
          // Dark bowl
          const cg = g.createRadialGradient(x - r * 0.12, y - r * 0.12, r * 0.1, x, y, r * 0.92);
          cg.addColorStop(0, 'rgba(62, 64, 70, 0.65)');
          cg.addColorStop(0.75, 'rgba(92, 95, 100, 0.40)');
          cg.addColorStop(1, 'rgba(120, 123, 128, 0)');
          g.fillStyle = cg;
          g.beginPath(); g.arc(x, y, r * 0.92, 0, Math.PI * 2); g.fill();
          // Bump rim & bowl
          bg.strokeStyle = 'rgba(235, 235, 235, 0.65)';
          bg.lineWidth = Math.max(1.2, r * 0.18);
          bg.beginPath(); bg.arc(x, y, r, 0, Math.PI * 2); bg.stroke();
          bg.fillStyle = 'rgba(40, 40, 40, 0.45)';
          bg.beginPath(); bg.arc(x, y, r * 0.82, 0, Math.PI * 2); bg.fill();
        }
        // Occator Crater with bright white salt spots (Cerealia & Vinalia Faculae)
        const ox = W * 0.54, oy = H * 0.48, or = H * 0.042;
        g.strokeStyle = 'rgba(225, 228, 235, 0.72)'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(ox, oy, or, 0, Math.PI * 2); g.stroke();
        [[ox, oy, or * 0.28], [ox + or * 0.36, oy - or * 0.12, or * 0.16], [ox + or * 0.22, oy + or * 0.24, or * 0.12]].forEach(([sx, sy, sr]) => {
          const sg = g.createRadialGradient(sx, sy, 0.5, sx, sy, sr);
          sg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          sg.addColorStop(0.55, 'rgba(235, 244, 255, 0.72)');
          sg.addColorStop(1, 'rgba(220, 230, 240, 0)');
          g.fillStyle = sg;
          g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
        });
      } else if (id === 'haumea') {
        // Rough crystalline banded icy gray-white surface + dark spot
        g.fillStyle = '#c8ccd2';
        g.fillRect(0, 0, W, H);
        bg.fillStyle = '#808080';
        bg.fillRect(0, 0, W, H);
        // Horizontal crystalline striations / rough ice grain
        for (let i = 0; i < 650; i++) {
          const x = rng(i * 7 + 1) * W, y = rng(i * 7 + 2) * H;
          const rw = (0.03 + rng(i * 7 + 3) * 0.12) * W;
          const rh = (0.004 + rng(i * 7 + 4) * 0.012) * H;
          const v = Math.round(135 + rng(i * 7 + 5) * 95);
          g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.22)`;
          g.fillRect(x - rw * 0.5, y - rh * 0.5, rw, rh);
          const bv = Math.round(80 + rng(i * 7 + 6) * 100);
          bg.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
          bg.fillRect(x - rw * 0.5, y - rh * 0.5, rw, rh);
        }
        // Fine icy pitting & micro-craters
        for (let i = 0; i < 400; i++) {
          const x = rng(i * 13 + 3) * W, y = rng(i * 13 + 4) * H;
          const r = (0.002 + rng(i * 13 + 5) * 0.012) * H;
          g.fillStyle = rng(i * 19) > 0.5 ? 'rgba(95,98,105,0.32)' : 'rgba(248,250,255,0.32)';
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
        // Famous dark reddish-gray spot on Haumea
        const dx = W * 0.44, dy = H * 0.50;
        const dg = g.createRadialGradient(dx, dy, H * 0.02, dx, dy, H * 0.18);
        dg.addColorStop(0, 'rgba(115, 86, 78, 0.72)');
        dg.addColorStop(0.55, 'rgba(135, 112, 108, 0.35)');
        dg.addColorStop(1, 'rgba(180, 182, 188, 0)');
        g.fillStyle = dg;
        g.beginPath(); g.arc(dx, dy, H * 0.18, 0, Math.PI * 2); g.fill();
      } else if (id === 'makemake') {
        // Warm terracotta / rusty-pink mottled crust with bright frost streaks & craters
        g.fillStyle = '#b46252';
        g.fillRect(0, 0, W, H);
        bg.fillStyle = '#808080';
        bg.fillRect(0, 0, W, H);
        for (let i = 0; i < 360; i++) {
          const x = rng(i * 9 + 1) * W, y = rng(i * 9 + 2) * H;
          const rad = (0.025 + rng(i * 9 + 3) * 0.12) * H;
          const pick = rng(i * 9 + 4);
          const col = pick > 0.65 ? 'rgba(240, 198, 180, 0.28)' : (pick > 0.3 ? 'rgba(148, 72, 60, 0.32)' : 'rgba(208, 128, 108, 0.28)');
          const gr = g.createRadialGradient(x, y, 2, x, y, rad);
          gr.addColorStop(0, col);
          gr.addColorStop(1, 'rgba(180,98,82,0)');
          g.fillStyle = gr;
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        }
        // Bright pale methane-frost tectonic streaks & craters
        for (let f = 0; f < 45; f++) {
          const x1 = rng(f * 17 + 1) * W, y1 = (0.1 + rng(f * 17 + 2) * 0.8) * H;
          const ang = (rng(f * 17 + 3) - 0.5) * 1.6;
          const len = (0.06 + rng(f * 17 + 4) * 0.14) * H;
          g.strokeStyle = 'rgba(250, 224, 212, 0.32)';
          g.lineWidth = 1.5 + rng(f * 17 + 5) * 2.5;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len); g.stroke();
        }
        for (let i = 0; i < 160; i++) {
          const x = rng(i * 11 + 5) * W, y = (0.08 + rng(i * 11 + 6) * 0.84) * H;
          const r = (0.004 + Math.pow(rng(i * 11 + 7), 2) * 0.032) * H;
          g.strokeStyle = 'rgba(252, 222, 210, 0.52)'; g.lineWidth = Math.max(1.1, r * 0.18);
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
          g.fillStyle = 'rgba(110, 48, 38, 0.45)';
          g.beginPath(); g.arc(x, y, r * 0.85, 0, Math.PI * 2); g.fill();
          bg.strokeStyle = 'rgba(225,225,225,0.55)'; bg.lineWidth = Math.max(1, r * 0.18);
          bg.beginPath(); bg.arc(x, y, r, 0, Math.PI * 2); bg.stroke();
          bg.fillStyle = 'rgba(50,50,50,0.4)';
          bg.beginPath(); bg.arc(x, y, r * 0.8, 0, Math.PI * 2); bg.fill();
        }
      } else {
        // Eris: bright icy blue-white surface with dark charcoal-slate patches & fine tectonic cracks
        g.fillStyle = '#d8e3f0';
        g.fillRect(0, 0, W, H);
        bg.fillStyle = '#808080';
        bg.fillRect(0, 0, W, H);
        for (let i = 0; i < 320; i++) {
          const x = rng(i * 7 + 1) * W, y = rng(i * 7 + 2) * H;
          const rad = (0.03 + rng(i * 7 + 3) * 0.12) * H;
          const col = rng(i * 7 + 4) > 0.5 ? 'rgba(244, 249, 255, 0.35)' : 'rgba(176, 194, 216, 0.30)';
          const gr = g.createRadialGradient(x, y, 2, x, y, rad);
          gr.addColorStop(0, col);
          gr.addColorStop(1, 'rgba(216,227,240,0)');
          g.fillStyle = gr;
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        }
        // Dark charcoal-slate cryovolcanic/fracture regions (upper-right & scattered)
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
        // Fine icy tectonic cracks / lineae
        for (let cIdx = 0; cIdx < 85; cIdx++) {
          let x = rng(cIdx * 19 + 1) * W, y = (0.1 + rng(cIdx * 19 + 2) * 0.8) * H;
          g.strokeStyle = cIdx % 2 === 0 ? 'rgba(92, 108, 130, 0.42)' : 'rgba(255, 255, 255, 0.45)';
          g.lineWidth = 1.2 + rng(cIdx * 19 + 3) * 1.6;
          g.beginPath(); g.moveTo(x, y);
          for (let seg = 0; seg < 4; seg++) {
            x += (rng(cIdx * 31 + seg) - 0.5) * W * 0.06;
            y += (rng(cIdx * 43 + seg) - 0.5) * H * 0.08;
            g.lineTo(x, y);
          }
          g.stroke();
        }
        // Crisp craters
        for (let i = 0; i < 150; i++) {
          const x = rng(i * 11 + 2) * W, y = (0.08 + rng(i * 11 + 3) * 0.84) * H;
          const r = (0.004 + Math.pow(rng(i * 11 + 4), 2.1) * 0.032) * H;
          g.strokeStyle = 'rgba(255, 255, 255, 0.65)'; g.lineWidth = Math.max(1.1, r * 0.16);
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
          g.fillStyle = 'rgba(110, 128, 150, 0.48)';
          g.beginPath(); g.arc(x, y, r * 0.85, 0, Math.PI * 2); g.fill();
          bg.strokeStyle = 'rgba(235,235,235,0.6)'; bg.lineWidth = Math.max(1, r * 0.18);
          bg.beginPath(); bg.arc(x, y, r, 0, Math.PI * 2); bg.stroke();
          bg.fillStyle = 'rgba(45,45,45,0.45)';
          bg.beginPath(); bg.arc(x, y, r * 0.8, 0, Math.PI * 2); bg.fill();
        }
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
      const W = 512, H = 256;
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
            const terrain = fbmSeamless(u, v, 8, 5, 43);
            const detail = fbmSeamless(u, v, 28, 3, 67);
            const darkBasalt = Math.max(0, Math.min(1, (0.45 - terrain) / 0.14));
            // Rusty ochre highlands + dark Syrtis Major basaltic plains
            r = 212 * (1 - darkBasalt) + 108 * darkBasalt + (detail - 0.5) * 32;
            gr = 108 * (1 - darkBasalt) + 56 * darkBasalt + (detail - 0.5) * 22;
            b = 64 * (1 - darkBasalt) + 42 * darkBasalt + (detail - 0.5) * 14;
            h = 0.45 + terrain * 0.35 + (detail - 0.5) * 0.2;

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

            // Great Red Spot at southern tropical belt
            let du = u - 0.34;
            if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
            const dv = (v - 0.62) * 1.9;
            const grsDist = Math.sqrt(du * du * 95 + dv * dv * 190);
            if (grsDist < 1.25) {
              const swirl = Math.sin(grsDist * 8 + Math.atan2(dv, du) * 2) * 0.5 + 0.5;
              const spotMask = Math.max(0, 1 - grsDist / 1.25);
              const sr = 208 + swirl * 22;
              const sg = 82 + swirl * 35;
              const sb = 54 + swirl * 20;
              r = r * (1 - spotMask) + sr * spotMask;
              gr = gr * (1 - spotMask) + sg * spotMask;
              b = b * (1 - spotMask) + sb * spotMask;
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
            const turb = fbmSeamless(u, v, 8, 3, 211);
            const wv = v + (turb - 0.5) * 0.025;
            const band = Math.sin(wv * Math.PI * 16) * 0.5 + 0.5;
            const fine = Math.cos(wv * Math.PI * 30) * 0.5 + 0.5;
            const mix = band * 0.75 + fine * 0.25;
            // Pale gold, butterscotch & cream atmospheric bands
            r = 186 + mix * 54 + (turb - 0.5) * 14;
            gr = 160 + mix * 58 + (turb - 0.5) * 14;
            b = 112 + mix * 56 + (turb - 0.5) * 12;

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
        const ripple = Math.sin(t * 58) * 0.032 + Math.cos(t * 135) * 0.018;
        let r = 235, gr = 218, b = 185, alpha = 0;
        if (t < 0.16) {
          const fadeIn = ss(0.0, 0.025, t);
          const toB = ss(0.148, 0.16, t);
          alpha = fadeIn * (0.42 + t * 1.1) * (1 - toB) + toB * 0.98;
          r = 104 * (1 - toB) + 248 * toB;
          gr = 96 * (1 - toB) + 232 * toB;
          b = 86 * (1 - toB) + 196 * toB;
        } else if (t < 0.576) {
          alpha = 1.0;
          const shade = Math.sin((t - 0.16) * 32) * 9 + ripple * 115;
          r = 250 + shade; gr = 234 + shade; b = 198 + shade * 0.82;
        } else if (t < 0.654) {
          // Smooth anti-aliased Cassini Division
          const inEdge = ss(0.576, 0.583, t);
          const outEdge = ss(0.647, 0.654, t);
          const inGap = inEdge * (1 - outEdge);
          alpha = 0.98 * (1 - inGap) + 0.72 * inGap;
          r = 242 * (1 - inGap) + 34 * inGap;
          gr = 226 * (1 - inGap) + 30 * inGap;
          b = 192 * (1 - inGap) + 26 * inGap;
        } else if (t < 0.962) {
          const eIn = ss(0.873, 0.877, t) * (1 - ss(0.889, 0.893, t));
          const fadeOut = 1 - ss(0.954, 0.962, t);
          const shade = ripple * 108;
          alpha = (0.98 * (1 - eIn) + 0.58 * eIn) * fadeOut;
          r = (232 + shade) * (1 - eIn) + 52 * eIn;
          gr = (216 + shade) * (1 - eIn) + 46 * eIn;
          b = (182 + shade * 0.82) * (1 - eIn) + 40 * eIn;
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

