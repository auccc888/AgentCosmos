    const _tmpToEarth = new THREE.Vector3();
    const _tmpNorthSky = new THREE.Vector3();
    const _tmpRightSky = new THREE.Vector3();
    const _tmpBasisM = new THREE.Matrix4();
    const _tmpYAxis = new THREE.Vector3(0, 1, 0);
    function animate3D() {
      requestAnimationFrame(animate3D);
      if (window._activeMainTab && window._activeMainTab !== 'scope') return;
      window._frameNowMs = Date.now();
      updateShootingStar(Date.now());
      stepSmoothSkyTime();
      if (typeof stepDewAndPhd === 'function') stepDewAndPhd();
      if (typeof updateMotorAndAmbientAudio === 'function' && window._wasGoToSlewing !== isGoToSlewing) {
        window._wasGoToSlewing = isGoToSlewing;
        updateMotorAndAmbientAudio();
      }
      const nowDays = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000;
      const skyMats = computeEqToHorMatrices(getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      celestialSphereGroup.quaternion.setFromRotationMatrix(skyMats.eqToHor4);
      skyDomeMat.uniforms.uHorToEq.value.copy(skyMats.horToEq3);
      const draggingScope = window._userDragging && (!nakedEyeMode || laptopViewMode || manualSteerMode);
      if (!window._userDragging && !isGoToSlewing && !(typeof gyroEnabled !== 'undefined' && gyroEnabled && nakedEyeMode)) {
        const vAz = window._camVelAz || 0, vAlt = window._camVelAlt || 0;
        if (Math.abs(vAz) > 0.0005 || Math.abs(vAlt) > 0.0005) {
          const damp = nakedEyeMode ? 0.87 : 0.90;
          if (nakedEyeMode && !laptopViewMode && !manualSteerMode) {
            camAz += vAz;
            camAlt = Math.max((typeof getLocation === 'function' && getLocation().id === 'orbit') ? -48 : -18, Math.min(88, camAlt + vAlt));
          } else {
            scopeAz += vAz;
            scopeAlt = clampScopeAlt(scopeAlt + vAlt);
            if (!nakedEyeMode) { camAz = scopeAz; camAlt = scopeAlt; }
          }
          window._camVelAz = vAz * damp;
          window._camVelAlt = vAlt * damp;
        } else {
          window._camVelAz = 0; window._camVelAlt = 0;
        }
      }
      if (eqTracking && !isGoToSlewing && !draggingScope) {
        if (window._eqLockedObjId === 'iss' || (getLocation().id === 'orbit' && (window._eqLockedObjId === 'moon' || window._eqLockedObjId === 'earth_l2'))) {
          const lockObj = CELESTIAL_OBJECTS.find(x => x.id === window._eqLockedObjId);
          if (lockObj) {
            const lockPos = getObjectCoords(lockObj);
            scopeAz = lockPos.az; scopeAlt = lockPos.alt;
            visualScopeAz = scopeAz; visualScopeAlt = scopeAlt;
            if (!nakedEyeMode) {
              camAz = scopeAz; camAlt = scopeAlt;
              visualCamAz = camAz; visualCamAlt = camAlt;
            }
          }
        } else {
          if (!window._eqLockedRaDec) {
            const nearNow = getNearestObjectInView();
            if (nearNow && nearNow.obj && (nearNow.obj.id === 'iss' || (getLocation().id === 'orbit' && (nearNow.obj.id === 'moon' || nearNow.obj.id === 'earth_l2')))) {
              window._eqLockedObjId = nearNow.obj.id;
            } else {
              window._eqLockedRaDec = azAltToRaDec(scopeAz, scopeAlt);
            }
          }
          if (window._eqLockedRaDec) {
            const eqPos = raDecToAzAlt(window._eqLockedRaDec.ra, window._eqLockedRaDec.dec);
            const trEq = (typeof getTripod === 'function') ? getTripod() : { minAlt: 2, maxAlt: 88, full360: false }; const minEqAlt = (getLocation().id === 'orbit' || trEq.full360) ? -360 : trEq.minAlt; const maxEqAlt = trEq.full360 ? 360 : trEq.maxAlt; if (eqPos.alt >= minEqAlt && eqPos.alt <= maxEqAlt) {
              scopeAz = eqPos.az; scopeAlt = eqPos.alt;
              if (!nakedEyeMode) { camAz = scopeAz; camAlt = scopeAlt; }
            }
          }
        }
      } else if (!eqTracking || isGoToSlewing || draggingScope) {
        window._eqLockedRaDec = null;
        window._eqLockedObjId = null;
      }
      if (typeof gyroEnabled !== 'undefined' && gyroEnabled && nakedEyeMode && !laptopViewMode && !window._userDragging && typeof window._gyroTargetAz === 'number' && typeof window._gyroTargetAlt === 'number') {
        camAz = wrapAz(camAz + shortestAzDiff(window._gyroTargetAz, camAz) * 0.22);
        camAlt = Math.max(-12, Math.min(89, camAlt + (window._gyroTargetAlt - camAlt) * 0.22));
      }
      if (window._m1NebulaMat && window._m1NebulaMat.uniforms && window._m1NebulaMat.uniforms.uTime) {
        window._m1NebulaMat.uniforms.uTime.value = performance.now() * 0.001;
      }
      if (window._arcticAuroraMat && window._arcticAuroraMat.uniforms && window._arcticAuroraMat.uniforms.uTime) {
        window._arcticAuroraMat.uniforms.uTime.value = performance.now() * 0.001;
      }
      if (window._blinkBeacons && window._blinkBeacons.length) {
        const bVis = ((window._frameNowMs % 1800) < 1200);
        for (let bi = 0; bi < window._blinkBeacons.length; bi++) window._blinkBeacons[bi].visible = bVis;
      }
      const trapGrp = celestialMeshes && celestialMeshes['trappist1'];
      if (trapGrp && trapGrp.userData && trapGrp.userData.starShaderMat && typeof getTrappistTransitState === 'function') {
        const sm = trapGrp.userData.starShaderMat;
        const ts = getTrappistTransitState(window._frameNowMs);
        sm.uniforms.uTime.value = performance.now() * 0.001;
        if (ts.phaseT >= 2.6 && ts.phaseT <= 7.4) {
          const u = (ts.phaseT - 2.6) / 4.8;
          sm.uniforms.uTransitB.value.set(-1.25 + u * 2.5, 0.14, 0.092);
        } else {
          sm.uniforms.uTransitB.value.set(-9.0, 0.14, 0.092);
        }
        if (ts.phaseT >= 10.6 && ts.phaseT <= 15.2) {
          const u = (ts.phaseT - 10.6) / 4.6;
          sm.uniforms.uTransitE.value.set(1.25 - u * 2.5, -0.20, 0.068);
        } else {
          sm.uniforms.uTransitE.value.set(9.0, -0.20, 0.068);
        }
      }
      if (eqTracking && (!nakedEyeMode || laptopViewMode) && !isGoToSlewing && !window._userDragging && Math.abs(shortestAzDiff(camAz, visualCamAz)) < 0.25 && Math.abs(camAlt - visualCamAlt) < 0.25) {
        visualCamAz = camAz;
        visualCamAlt = camAlt;
        visualScopeAz = scopeAz;
        visualScopeAlt = scopeAlt;
      } else {
        const dragLerp = window._userDragging ? 0.42 : 0.18;
        const scopeLerp = window._userDragging ? 0.40 : 0.16;
        visualCamAz += shortestAzDiff(camAz, visualCamAz) * dragLerp;
        visualCamAlt += (camAlt - visualCamAlt) * dragLerp;
        visualScopeAz += shortestAzDiff(scopeAz, visualScopeAz) * scopeLerp;
        visualScopeAlt += (scopeAlt - visualScopeAlt) * scopeLerp;
      }
      if (laptopViewMode && laptopScreenMesh) {
        const lapTarget = new THREE.Vector3();
        laptopScreenMesh.getWorldPosition(lapTarget);
        const lapDist = Math.max(0.56, 0.175 / (Math.max(0.35, camera.aspect || 0.5) * 0.3838));
        const lapCamPos = laptopScreenMesh.localToWorld(new THREE.Vector3(0, -0.025, lapDist));
        if (!window._fovAnimActive) camera.position.lerp(lapCamPos, 0.28);
        camera.up.set(0, 1, 0);
        camera.lookAt(lapTarget);
      } else {
        let lookAz = visualCamAz, lookAlt = visualCamAlt;
        if (!nakedEyeMode && !window._userDragging && getLocation().id !== 'orbit' && camera.fov < 1.2) {
          const { obj: nearObj } = getNearestObjectInView();
          const isStacked = nearObj && window._stackedTargetId === nearObj.id && (Date.now() - (window._stackedAtMs || 0) < 45000);
          if (!isStacked && !(nearObj && nearObj.id === 'iss' && eqTracking)) {
            const tSec = Date.now() * 0.001;
            const zenithDamp = Math.max(0.15, Math.cos(THREE.MathUtils.degToRad(Math.min(84, Math.max(0, lookAlt)))));
            const eqDamp = eqTracking ? (camera.fov < 0.15 ? 0.0 : 0.45) : 1.0;
            const amp = camera.fov * 0.0030 * (1.0 + weatherMode * 0.40) * zenithDamp * eqDamp;
            lookAz += (Math.sin(tSec * 2.1) + 0.45 * Math.cos(tSec * 3.7)) * amp;
            lookAlt += (Math.cos(tSec * 1.9) + 0.45 * Math.sin(tSec * 3.3)) * amp;
          }
        }
        if (!nakedEyeMode && typeof getTripod === 'function' && getTripod().full360) {
          camera.up.copy(azAltToVec(lookAz, lookAlt + 90, 1));
        } else {
          camera.up.set(0, 1, 0);
        }
        camera.lookAt(azAltToVec(lookAz, lookAlt, 160));
      }
      if (scopeTubePivot) {
        scopeTubePivot.rotation.order = 'YXZ';
        if (scopeCarryAnim) {
          const ct = Math.min(1, (Date.now() - scopeCarryAnim.start) / scopeCarryAnim.dur);
          const ease = ct < 0.5 ? 4 * ct * ct * ct : 1 - Math.pow(-2 * ct + 2, 3) / 2;
          scopeCarryAz = wrapAz(scopeCarryAnim.fromAz + scopeCarryAnim.deltaAz * ease);
          const ry = -THREE.MathUtils.degToRad(scopeCarryAz);
          scopeRig.position.x = 0.62 * Math.cos(ry) - 2.05 * Math.sin(ry);
          scopeRig.position.z = -0.62 * Math.sin(ry) - 2.05 * Math.cos(ry);
          scopeRig.position.y = -1.60 + Math.sin(ct * Math.PI) * 0.28;
          scopeRig.rotation.y = ry;
          scopeRig.rotation.z = Math.sin(ct * Math.PI * 2) * 0.035;
          if (ct >= 1) {
            scopeRig.position.y = -1.60;
            scopeRig.rotation.z = 0;
            scopeCarryAnim = null;
            triggerHaptic('light');
            showToast(currentLang === 'en' ? '🔭 Telescope moved!' : '🔭 Телескоп перенесён!');
            updateScopeHUD();
          }
        }
        scopeTubePivot.rotation.y = THREE.MathUtils.degToRad(-visualScopeAz) - scopeRig.rotation.y;
        if (window.scopeMountHeadPivot) window.scopeMountHeadPivot.rotation.y = scopeTubePivot.rotation.y;
        const _trRig = (typeof getTripod === 'function') ? getTripod() : { minAlt: 6, full360: false }; scopeTubePivot.rotation.x = _trRig.full360 ? THREE.MathUtils.degToRad(visualScopeAlt) : THREE.MathUtils.degToRad(Math.max(_trRig.minAlt, visualScopeAlt) * 0.75);
      }

      updateTimeOfDayAtmosphere();
      if (getLocation().id === 'orbit' && window._l2EarthGroup) {
        const st = getL2EarthMoonState(window._frameNowMs);
        window._l2EarthGroup.position.set(st.earthVec.x, st.earthVec.y, st.earthVec.z);
        const ud = window._l2EarthGroup.userData;
        if (ud && ud.earthShaderMat) ud.earthShaderMat.uniforms.uTime.value = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001;
        if (ud && ud.l2Moon) {
          ud.l2Moon.position.set(st.moonLocal.x, st.moonLocal.y, st.moonLocal.z);
          ud.l2Moon.rotation.y = -st.mAng + Math.PI;
          if (ud.l2MoonGlow) ud.l2MoonGlow.visible = !!nakedEyeMode;
        }
      }
      Object.values(celestialMeshes).forEach(g => {
        if (g.userData && g.userData.spinTarget) {
          g.userData.spinTarget.rotation.y += (g.userData.spinSpeed || 0.0008);
        }
        let realB = 0;
        if (g.userData && g.userData.objRef) {
          const isOrbLoc = (getLocation().id === 'orbit');
          if (g.userData.objRef.isL2Only) {
            g.visible = false;
            return;
          }
          if (g.userData.objRef.id === 'iss' || g.userData.objRef.id === 'moon') {
            g.visible = !isOrbLoc;
            if (!g.visible) return;
          }
          const oc = getObjectCoords(g.userData.objRef);
          g.position.copy(azAltToVec(oc.az, oc.alt, 170));
          const pIdPos = g.userData.objRef.id;
          const poleSpec = (typeof PLANET_POLES !== 'undefined' && pIdPos !== 'pluto') ? PLANET_POLES[pIdPos] : null;
          if (poleSpec) {
            const poleHorAA = raDecToAzAlt(poleSpec.ra, poleSpec.dec);
            const poleHor = azAltToVec(poleHorAA.az, poleHorAA.alt, 1).normalize();
            const toEarth = _tmpToEarth.copy(g.position).negate().normalize();
            const dotPE = Math.max(-0.9999, Math.min(0.9999, poleHor.dot(toEarth)));
            realB = Math.asin(dotPE);
            const northSky = _tmpNorthSky.copy(poleHor).addScaledVector(toEarth, -dotPE);
            if (northSky.lengthSq() < 1e-6) northSky.set(0, 1, 0);
            else northSky.normalize();
            const rightSky = _tmpRightSky.crossVectors(northSky, toEarth).normalize();
            _tmpBasisM.makeBasis(rightSky, northSky, toEarth);
            g.quaternion.setFromRotationMatrix(_tmpBasisM);
            if (g.userData.planetSphere && pIdPos !== 'moon') {
              g.userData.planetSphere.rotation.x = realB;
            }
            if (g.userData.uranusRingPivot) {
              g.userData.uranusRingPivot.rotation.x = realB;
            }
          } else {
            g.lookAt(0, 0, 0);
          }
          if (g.userData.sunDirUniform) {
            if (pIdPos === 'pluto') {
              g.userData.sunDirUniform.value.set(-0.36, 0.20, 0.91).normalize().applyQuaternion(g.quaternion);
            } else {
              g.userData.sunDirUniform.value.copy(computeSunDirForObj(g.userData.objRef));
            }
          }
          if (g.userData.issPivot) {
            g.userData.issPivot.rotation.x = 0.32;
          }
          if (g.userData.cometTailsPivot && g.userData.objRef) {
            const sDir = computeSunDirForObj(g.userData.objRef).negate();
            g.userData.cometTailsPivot.quaternion.setFromUnitVectors(_tmpYAxis, sDir);
          }
        }
        if (g.userData && g.userData.planetWorldPosUniform) {
          g.userData.planetWorldPosUniform.value.copy(g.position);
        }
        if (g.userData && g.userData.saturnRingNormalUniform) {
          const bUse = realB;
          g.userData.saturnRingNormalUniform.value.set(0, Math.cos(bUse), Math.sin(bUse)).applyQuaternion(g.quaternion).normalize();
        }
        if (g.userData && g.userData.moons) {
          const R = g.userData.planetRadius || 0.25;
          const pId = g.userData.objRef ? g.userData.objRef.id : '';
          const earthLon = getPlanetToEarthLonRad(pId, nowDays);
          const galState = pId === 'jupiter' ? getGalileanMoonsState(nowDays) : null;
          const satState = pId === 'saturn' ? getSaturnMoonsState(nowDays) : null;
          if (satState) {
            const bSat = realB || satState.B_rad;
            if (g.userData.saturnRingBUniform) {
              g.userData.saturnRingBUniform.value = bSat;
            }
            if (g.userData.saturnRingMeshes) {
              g.userData.saturnRingMeshes.forEach(rm => { rm.rotation.x = Math.PI * 0.5 + bSat; });
            }
            if (g.userData.saturnSphere) {
              g.userData.saturnSphere.rotation.x = bSat;
            }
            if (g.userData.saturnRingNormalUniform) {
              g.userData.saturnRingNormalUniform.value.set(0, Math.cos(bSat), Math.sin(bSat)).applyQuaternion(g.quaternion).normalize();
            }
          }
          if (g.userData.uranusRingMeshes) {
            const uOp = (typeof cmosActive !== 'undefined' && cmosActive) ? 0.10 : 0.0;
            g.userData.uranusRingMeshes.forEach(um => { um.visible = uOp > 0.001; um.material.opacity = uOp; });
          }
          g.userData.moons.forEach((m, mIdx) => {
            const gm = m.userData;
            let xOff, yOff, zOff;
            if (galState && galState[mIdx]) {
              const gs = galState[mIdx];
              const radScale = R * 0.28;
              xOff = gs.rJ * radScale * Math.sin(gs.u);
              yOff = -gs.rJ * radScale * Math.cos(gs.u) * Math.sin(gs.De);
              zOff = gs.rJ * radScale * Math.cos(gs.u);
            } else if (satState && satState.moons[mIdx]) {
              const sm = satState.moons[mIdx];
              xOff = sm.X * R;
              yOff = sm.Y * R;
              zOff = -sm.Z * R;
              m.renderOrder = zOff > 0 ? 3 : -3;
            } else {
              const lMoon = (gm.L0Deg * Math.PI / 180) + (nowDays / gm.periodDays) * Math.PI * 2;
              const ang = lMoon - earthLon;
              const effTilt = realB + (gm.tilt || 0);
              xOff = Math.sin(ang) * gm.orbitR;
              yOff = -Math.cos(ang) * gm.orbitR * Math.sin(effTilt);
              zOff = Math.cos(ang) * gm.orbitR * Math.cos(effTilt);
            }
            m.position.set(xOff, yOff, zOff);
            m.lookAt(0, 0, 0);
            m.visible = !(zOff < 0 && (xOff * xOff + yOff * yOff) < (R * R * 0.97));
            if (g.userData.moonShadowsUniform && mIdx < 4) {
              const sv = m.position.clone().applyQuaternion(g.quaternion);
              g.userData.moonShadowsUniform.value[mIdx].set(sv.x, sv.y, sv.z, gm.size);
            }
          });
        }
      });
      if (activeRareEvent && rareEventMesh) {
        if (Date.now() - activeRareEvent.startMs > activeRareEvent.durMs) {
          scene.remove(rareEventMesh);
          rareEventMesh = null;
          activeRareEvent = null;
        } else {
          if (['iss', 'starlink', 'hubble', 'meteor_shower', 'aurora'].includes(activeRareEvent.id) && getLocation().id === 'orbit') {
            rareEventMesh.visible = false;
          } else {
            rareEventMesh.visible = true;
            const rc = getObjectCoords(activeRareEvent);
            rareEventMesh.position.copy(azAltToVec(rc.az, rc.alt, 165));
            rareEventMesh.lookAt(0, 0, 0);
            if (rareEventMesh.userData.auroraMat) {
              rareEventMesh.userData.auroraMat.uniforms.uTime.value = (Date.now() % 600000) * 0.001;
            }
            if (rareEventMesh.userData.apophisMesh) {
              const dtSec = (Date.now() % 600000) * 0.001;
              rareEventMesh.userData.apophisMesh.rotation.set(dtSec * 0.45, dtSec * 0.62, dtSec * 0.28);
            }
          }
        }
      }
      if (window._eafAnim && !nakedEyeMode && isEafActive()) {
        const a = window._eafAnim;
        const p = Math.min(1, (Date.now() - a.startMs) / a.dur);
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        focusVal = Math.round(a.startFocus + (a.targetFocus - a.startFocus) * ease);
        const fs = document.getElementById('focusSlider');
        if (fs) fs.value = focusVal;
        if (p >= 1) window._eafAnim = null;
        updateScopeHUD();
      }
      if (ep3DSwapAnim && scopeFocuserEpMesh && scopeFocuserEpMesh.userData.basePos) {
        const t = Math.min(1, (Date.now() - ep3DSwapAnim.start) / ep3DSwapAnim.dur);
        const shift = ep3DSwapAnim.phase === 'out' ? t * 0.18 : (1 - t) * 0.18;
        const bp = scopeFocuserEpMesh.userData.basePos;
        if (scopeFocuserEpMesh.userData.isNewt) {
          scopeFocuserEpMesh.position.set(bp.x - shift, bp.y, bp.z);
        } else {
          scopeFocuserEpMesh.position.set(bp.x, bp.y + shift, bp.z);
        }
      }
      window._animFrame = (window._animFrame || 0) + 1;
      const isOrbitLocNow = (typeof getLocation === 'function' && getLocation().id === 'orbit');
      const laptopLive = nakedEyeMode && laptopScreenMesh && ownedOptics.includes('videocam') && videoCamActive;
      if (laptopLive) {
        const lapStep = laptopViewMode ? 2 : 15;
        if (window._animFrame % lapStep === 0 || laptopScreenMesh.material.map !== laptopRT.texture) {
        const scMag = Math.max(1, getMagnification());
        const baseLapFov = Math.max(0.85, Math.min(28, (82 / scMag) * 0.72));
        const liveFov = Math.max(getMinScopeFov(), Math.min(45, baseLapFov / laptopZoom));
        laptopCam.fov = liveFov;
        laptopCam.updateProjectionMatrix();
        laptopCam.position.set(0, 0, 0);
        laptopCam.lookAt(azAltToVec(visualScopeAz, visualScopeAlt, 160));
        const prevRigVis = scopeRig.visible;
        const prevGroundVis = groundGroup.visible;
        scopeRig.visible = false;
        groundGroup.visible = false;
        const hiddenGlints = [];
        if (liveFov < 18) {
          Object.values(celestialMeshes).forEach(cm => {
            if (cm.userData && cm.userData.glintSprite && cm.userData.glintSprite.visible) {
              cm.userData.glintSprite.visible = false;
              hiddenGlints.push(cm.userData.glintSprite);
            }
          });
        }
        const hiddenDsoChildren = [];
        Object.values(celestialMeshes).forEach(grp => {
          const oRef = grp.userData && grp.userData.objRef;
          if (oRef && (oRef.isGalaxy || oRef.isNebula || oRef.isBlackHole || oRef.isCluster)) {
            const glintSp = grp.userData.glintSprite;
            grp.children.forEach(ch => {
              if (ch !== glintSp && !ch.visible) {
                ch.visible = true;
                hiddenDsoChildren.push(ch);
              }
            });
          }
        });
        if (celestialMeshes['moon']) celestialMeshes['moon'].scale.setScalar(typeof getMoonPhaseData === 'function' ? getMoonPhaseData().scaleFactor : 1.0);
        applyFovStarSizing(liveFov);
        renderer.setRenderTarget(laptopRT);
        renderer.render(scene, laptopCam);
        renderer.setRenderTarget(null);
        if (celestialMeshes['moon']) celestialMeshes['moon'].scale.setScalar((nakedEyeMode ? 2.5 : 1.0) * (typeof getMoonPhaseData === 'function' ? getMoonPhaseData().scaleFactor : 1.0));
        hiddenDsoChildren.forEach(ch => { ch.visible = false; });
        hiddenGlints.forEach(sp => { sp.visible = true; });
        scopeRig.visible = prevRigVis;
        groundGroup.visible = prevGroundVis;
        if (laptopScreenMesh.material.map !== laptopRT.texture) {
          laptopScreenMesh.material.map = laptopRT.texture;
          laptopScreenMesh.material.needsUpdate = true;
        }
        }
      } else if (!laptopLive && laptopScreenMesh && window._laptopScreenTex && laptopScreenMesh.material.map !== window._laptopScreenTex) {
        laptopScreenMesh.material.map = window._laptopScreenTex;
        laptopScreenMesh.material.needsUpdate = true;
      }
      applyFovStarSizing(camera.fov);
      renderer.render(scene, camera);
      if (!window._firstFrameRendered) {
        window._firstFrameRendered = true;
        if (typeof window._markBootReady === 'function') {
          requestAnimationFrame(() => window._markBootReady());
        }
        if (typeof window.startBackgroundTexPipeline === 'function') {
          setTimeout(() => window.startBackgroundTexPipeline(), 250);
        }
      }
      updateConstellationLabels(skyMats.eqToHor4);
      if (typeof updateAltAzGridAndRadar === 'function') updateAltAzGridAndRadar();
    }
    const _lblLayer = document.getElementById('constellationLabelsLayer');
    const _lblCache = [];
    let _lastLblAz = 999, _lastLblAlt = 999, _lastLblMs = 0;
    function ensureConstellationLabels() {
      if (!_lblLayer || _lblCache.length > 0) return;
      CONSTELLATIONS.forEach(c => {
        const s = REAL_STARS[c.center];
        if (!s) return;
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;font-size:10px;font-weight:700;letter-spacing:0.3px;color:rgba(147,197,253,0.72);text-shadow:0 1px 4px rgba(0,0,0,0.95);white-space:nowrap;';
        _lblLayer.appendChild(el);
        _lblCache.push({ el, nameObj: c.name, eqVec: raDecToEqVec(s[0], s[1], 190), isStar: false, vis: false });
      });
      FEATURED_STAR_LABELS.forEach(([key, nameObj]) => {
        const s = REAL_STARS[key];
        if (!s) return;
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;font-size:9px;font-weight:600;color:rgba(254,243,199,0.64);text-shadow:0 1px 3px rgba(0,0,0,0.95);white-space:nowrap;';
        _lblLayer.appendChild(el);
        _lblCache.push({ el, nameObj, eqVec: raDecToEqVec(s[0], s[1], 190), isStar: true, vis: false });
      });
    }
    const _projVec = new THREE.Vector3();
    function updateConstellationLabels(eqToHor4) {
      if (!_lblLayer) return;
      const active = nakedEyeMode && showConstellations && !laptopViewMode && camera.fov > 24 && _lastStarVis > 0.22;
      if (!active) {
        if (_lblLayer.style.display !== 'none') _lblLayer.style.display = 'none';
        return;
      }
      if (_lblLayer.style.display !== 'block') _lblLayer.style.display = 'block';
      const nowMs = Date.now();
      if (Math.abs(visualCamAz - _lastLblAz) < 0.04 && Math.abs(visualCamAlt - _lastLblAlt) < 0.04 && nowMs - _lastLblMs < 400) return;
      _lastLblAz = visualCamAz; _lastLblAlt = visualCamAlt; _lastLblMs = nowMs;
      ensureConstellationLabels();
      const w = _lblLayer.clientWidth || window.innerWidth;
      const h = _lblLayer.clientHeight || window.innerHeight;
      for (let i = 0; i < _lblCache.length; i++) {
        const item = _lblCache[i];
        _projVec.copy(item.eqVec).applyMatrix4(eqToHor4);
        if (_projVec.y < 16) {
          if (item.vis) { item.el.style.display = 'none'; item.vis = false; }
          continue;
        }
        _projVec.project(camera);
        if (_projVec.z > 1 || _projVec.z < -1 || Math.abs(_projVec.x) > 1.02 || Math.abs(_projVec.y) > 1.02) {
          if (item.vis) { item.el.style.display = 'none'; item.vis = false; }
          continue;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h + (item.isStar ? 10 : 0);
        const lblText = item.nameObj[currentLang] || item.nameObj.ru;
        if (item.el.textContent !== lblText) item.el.textContent = lblText;
        item.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-50%)`;
        if (!item.vis) { item.el.style.display = 'block'; item.vis = true; }
      }
    }
    const _cNightTop = new THREE.Color(), _cNightMid = new THREE.Color(), _cNightHor = new THREE.Color();
    const _cDayTop = new THREE.Color(0x1d4ed8), _cDayMid = new THREE.Color(0x38bdf8), _cDayHor = new THREE.Color(0xbfe7ff);
    const _cTwiTop = new THREE.Color(0x0b1538), _cTwiMid = new THREE.Color(0x3b3568), _cTwiHor = new THREE.Color(0xea580c);
    const _cBg = new THREE.Color(), _cDayBg = new THREE.Color(0x7dd3fc), _cTwiBg = new THREE.Color(0x2a2448);
    const _cSunWarm = new THREE.Color(0xfb923c), _cCloudTwi = new THREE.Color(0xf97316), _cCloudDay = new THREE.Color(0xf1f5f9);
    let _lastAtmoMs = 0;
    let _lastStarVis = 1.0;

    const _cBloodMoon = new THREE.Color(0xb92b1e), _cWhiteMoon = new THREE.Color(0xffffff);
    function getEclipseProgress(nowMs) {
      if (!eclipseState.type) return { type: null, progress: 0, slide: 0 };
      if (eclipseState.exiting) {
        const ep = Math.min(1, (nowMs - eclipseState.exitStartMs) / 4000.0);
        const prog = Math.max(0, eclipseState.exitFrom * (1 - ep));
        if (ep >= 1) {
          const endedType = eclipseState.type;
          eclipseState.type = null; activeEclipse = null;
          updateAllUI();
          showToast(currentLang === 'en' ? (endedType === 'lunar' ? '🌕 Lunar eclipse ended' : '☀️ Solar eclipse ended') : (endedType === 'lunar' ? '🌕 Лунное затмение завершилось' : '☀️ Солнечное затмение завершилось'));
          return { type: null, progress: 0, slide: 0 };
        }
        return { type: eclipseState.type, progress: prog, slide: -(1 - prog) * 5.2 };
      }
      const el = nowMs - eclipseState.startMs;
      const entryMs = 6000.0, totalMs = 16000.0, exitMs = 6000.0;
      if (el < entryMs) {
        const t = el / entryMs;
        const ease = t * t * (3 - 2 * t);
        return { type: eclipseState.type, progress: ease, slide: (1 - ease) * 5.2 };
      } else if (el < entryMs + totalMs) {
        if (!eclipseState.maxNotified) {
          eclipseState.maxNotified = true;
          showToast(currentLang === 'en' ? (eclipseState.type === 'lunar' ? '🩸 Totality: Blood Moon!' : '🌑 Solar Eclipse Totality!') : (eclipseState.type === 'lunar' ? '🩸 Полная фаза: Кровавая Луна!' : '🌑 Полная фаза солнечного затмения!'));
        }
        return { type: eclipseState.type, progress: 1.0, slide: 0.0 };
      } else if (el < entryMs + totalMs + exitMs) {
        const t = (el - entryMs - totalMs) / exitMs;
        const ease = t * t * (3 - 2 * t);
        return { type: eclipseState.type, progress: 1.0 - ease, slide: -ease * 5.2 };
      } else {
        const endedType = eclipseState.type;
        eclipseState.type = null; activeEclipse = null;
        updateAllUI();
        showToast(currentLang === 'en' ? (endedType === 'lunar' ? '🌕 Lunar eclipse ended' : '☀️ Solar eclipse ended') : (endedType === 'lunar' ? '🌕 Лунное затмение завершилось' : '☀️ Солнечное затмение завершилось'));
        return { type: null, progress: 0, slide: 0 };
      }
    }
    function updateTimeOfDayAtmosphere(force = false) {
      const nowMs = Date.now();
      const timeMoved = Math.abs(visualSkyTimeHours - _lastAtmoHours) > 0.0015;
      if (!force && !timeMoved && !eclipseState.type && nowMs - _lastAtmoMs < 240) {
        if (cloudDome.visible) cloudDomeMat.uniforms.uTime.value = (nowMs - SKY_EPOCH_MS) * 0.001;
        return;
      }
      _lastAtmoMs = nowMs;
      _lastAtmoHours = visualSkyTimeHours;
      const ec = getEclipseProgress(nowMs);
      const loc = getLocation();
      const sc = getSkyShaderColors(loc.id);
      const sol = getSolarState();
      if (loc.id === 'orbit') {
        skyDomeMat.uniforms.uTop.value.setHex(sc.top);
        skyDomeMat.uniforms.uMid.value.setHex(sc.mid);
        skyDomeMat.uniforms.uHor.value.setHex(sc.hor);
        skyDomeMat.uniforms.uMwStrength.value = sc.mw;
        _lastStarVis = 1.0;
        const orbAp = (!nakedEyeMode && typeof getScope === 'function') ? getScope().aperture : 7.0;
        const orbStarGain = nakedEyeMode ? 1.0 : Math.min(2.2, Math.max(0.45, Math.pow(orbAp / 110.0, 0.55)));
        if (skyDomeMat.uniforms.uStarApGain) skyDomeMat.uniforms.uStarApGain.value = orbStarGain;
        catalogStarMat.uniforms.uOpacity.value = 1.0;
        mwStarMat.opacity = Math.min(0.96, Math.max(0.42, sc.mw * 0.80));
        if (scene.background && scene.background.isColor) scene.background.setHex(loc.skyTint);
        scene.fog = null;
        const showGroundLights = nakedEyeMode || !!window._3dSwapViewing;
        hemiLight.intensity = showGroundLights ? 0.65 : 0.0;
        moonDirLight.intensity = showGroundLights ? 1.25 : 0.0;
        cloudDome.visible = false;
        sunGroup.visible = true;
        sunGroup.position.copy(azAltToVec(sol.az, sol.alt, 180));
        sunGroup.lookAt(0, 0, 0);
        sunDiskMat.uniforms.uColor.value.setHex(0xffffff);
        sunDiskMat.uniforms.uTime.value = (Date.now() - SKY_EPOCH_MS) * 0.001;
        sunDiskMat.uniforms.uSolarFilter.value = (!nakedEyeMode && typeof getFilter === 'function' && getFilter().id === 'solar') ? 1.0 : 0.0;
        sunProminenceMat.uniforms.uTime.value = sunDiskMat.uniforms.uTime.value;
        sunProminenceMat.uniforms.uOpacity.value = sunDiskMat.uniforms.uSolarFilter.value * 0.9;
        sunHalo.material.color.setHex(0xffffff);
        sunHalo.material.opacity = sunDiskMat.uniforms.uSolarFilter.value > 0.5 ? 0.12 : 0.85;
        sunHalo.scale.setScalar(22);
        if (typeof solarEclipseDisc !== 'undefined') solarEclipseDisc.visible = false;

        return;
      }
      // Twilight peaks around sunAlt = -4 deg; full day >= +8 deg; full night <= -14 deg
      const solEcDark = ec.type === 'solar' ? ec.progress : 0.0;
      const twi = Math.max(0, Math.sin(THREE.MathUtils.clamp((sol.alt + 14.0) / 20.0, 0, 1) * Math.PI));
      const rawDay = THREE.MathUtils.clamp((sol.alt + 2.0) / 11.0, 0, 1);
      const day = rawDay * (1.0 - solEcDark * 0.88);
      const starVis = Math.max(THREE.MathUtils.clamp((-sol.alt - 1.0) / 11.0, 0, 1), rawDay * solEcDark * 0.78);
      _lastStarVis = starVis;

      _cNightTop.setHex(sc.top);
      _cNightMid.setHex(sc.mid);
      _cNightHor.setHex(sc.hor);

      skyDomeMat.uniforms.uTop.value.copy(_cNightTop).lerp(_cTwiTop, twi * 0.85).lerp(_cDayTop, day);
      skyDomeMat.uniforms.uMid.value.copy(_cNightMid).lerp(_cTwiMid, twi * 0.90).lerp(_cDayMid, day);
      skyDomeMat.uniforms.uHor.value.copy(_cNightHor).lerp(_cTwiHor, twi * 0.92).lerp(_cDayHor, day);
      skyDomeMat.uniforms.uMwStrength.value = sc.mw * Math.pow(starVis, 1.4);

      const activeFId = (!nakedEyeMode && typeof getFilter === 'function') ? getFilter().id : 'none';
      let starFilterMult = 1.0;
      if (activeFId === 'uhc') {
        skyDomeMat.uniforms.uTop.value.multiplyScalar(0.50);
        skyDomeMat.uniforms.uMid.value.multiplyScalar(0.46);
        skyDomeMat.uniforms.uHor.value.multiplyScalar(0.42);
      } else if (activeFId === 'halpha') {
        skyDomeMat.uniforms.uTop.value.multiplyScalar(0.20);
        skyDomeMat.uniforms.uMid.value.multiplyScalar(0.18);
        skyDomeMat.uniforms.uHor.value.multiplyScalar(0.16);
        starFilterMult = 0.58;
      } else if (activeFId === 'solar') {
        skyDomeMat.uniforms.uTop.value.multiplyScalar(0.02);
        skyDomeMat.uniforms.uMid.value.multiplyScalar(0.02);
        skyDomeMat.uniforms.uHor.value.multiplyScalar(0.02);
        starFilterMult = 0.06;
      }

      const scAp = (!nakedEyeMode && typeof getScope === 'function') ? getScope().aperture : 7.0;
      const starApGain = nakedEyeMode ? 1.0 : Math.min(2.2, Math.max(0.45, Math.pow(scAp / 110.0, 0.55)));
      const catApMult = nakedEyeMode ? 1.0 : Math.min(1.42, 0.74 + starApGain * 0.34);
      if (skyDomeMat.uniforms.uStarApGain) skyDomeMat.uniforms.uStarApGain.value = starApGain;
      const baseStarOp = loc.id === 'balcony' ? 0.55 : loc.id === 'meadow' ? 0.88 : 1.0;
      catalogStarMat.uniforms.uOpacity.value = Math.min(1.0, baseStarOp * starVis * starFilterMult * catApMult);
      mwStarMat.opacity = Math.min(0.95, sc.mw * 0.65 * catApMult) * Math.pow(starVis, 1.4) * starFilterMult;

      // Update scene background/fog & ground lighting
      _cBg.setHex(loc.skyTint).lerp(_cTwiBg, twi * 0.75).lerp(_cDayBg, day);
      if (scene.background && scene.background.isColor) scene.background.copy(_cBg);
      if (scene.fog && scene.fog.color) scene.fog.color.copy(skyDomeMat.uniforms.uHor.value);
      const showGroundLights = nakedEyeMode || !!window._3dSwapViewing;
      hemiLight.intensity = showGroundLights ? (0.30 + day * 0.85 + twi * 0.25) : 0.0;
      moonDirLight.intensity = showGroundLights ? (0.52 + day * 1.15 + twi * 0.30) : 0.0;

      // 3D Sun disk & warm sunset tint
      sunGroup.visible = sol.alt > -6.0;
      if (sunGroup.visible) {
        sunGroup.position.copy(azAltToVec(sol.az, sol.alt, 180));
        sunGroup.lookAt(0, 0, 0);
        const isSolEc = ec.type === 'solar' && ec.progress > 0.005;
        solarEclipseDisc.visible = isSolEc;
        if (isSolEc) solarEclipseDisc.position.set(ec.slide, ec.slide * 0.22, 0.35);
        const lowSun = THREE.MathUtils.clamp(1.0 - sol.alt / 16.0, 0, 1);
        const sunTime = (Date.now() - SKY_EPOCH_MS) * 0.001;
        const hasSolarF = (!nakedEyeMode && activeFId === 'solar') ? 1.0 : 0.0;
        sunDiskMat.uniforms.uColor.value.setHex(isSolEc && ec.progress > 0.85 ? 0xffffff : 0xfffbeb).lerp(_cSunWarm, (1 - solEcDark) * lowSun * 0.85);
        sunDiskMat.uniforms.uTime.value = sunTime;
        sunDiskMat.uniforms.uSolarFilter.value = hasSolarF;
        sunProminenceMat.uniforms.uTime.value = sunTime;
        sunProminenceMat.uniforms.uOpacity.value = Math.max(hasSolarF * 0.95, isSolEc ? ec.progress * 0.85 : 0.0);
        sunHalo.material.color.setHex(0xfef08a);
        const baseHaloOp = 0.55 + 0.35 * (1.0 - lowSun * 0.4) + solEcDark * 0.45;
        sunHalo.material.opacity = hasSolarF > 0.5 ? baseHaloOp * 0.12 : baseHaloOp;
        sunHalo.scale.setScalar(22 + solEcDark * 11);
      }
      const bhGrp = celestialMeshes['sgr_a'];
      if (bhGrp && bhGrp.userData && bhGrp.userData.bhShaderMat) {
        bhGrp.userData.bhShaderMat.uniforms.uTime.value = (Date.now() - SKY_EPOCH_MS) * 0.001;
      }
      // Smooth Blood Moon tint during Lunar Eclipse
      const mGrp = celestialMeshes['moon'];
      const mSphere = mGrp && mGrp.userData && (mGrp.userData.moonSphere || mGrp.userData.spinTarget);
      if (mSphere && mSphere.material) {
        const lunP = ec.type === 'lunar' ? ec.progress : 0.0;
        mSphere.material.color.copy(_cWhiteMoon).lerp(_cBloodMoon, lunP);
      }
      // Weather clouds
      cloudDomeMat.uniforms.uTime.value = (Date.now() - SKY_EPOCH_MS) * 0.001;
      cloudDomeMat.uniforms.uCloudCover.value = loc.id === 'orbit' ? 0.0 : (weatherMode === 1 ? 0.34 : weatherMode === 2 ? 0.65 : 0.0);
      cloudDomeMat.uniforms.uTint.value.setHex(0x1e293b).lerp(_cCloudTwi, twi * 0.55).lerp(_cCloudDay, day * 0.88);
      cloudDome.visible = cloudDomeMat.uniforms.uCloudCover.value > 0.01;
      // Dim faint DSO / star glints during daytime (Moon stays visible!)
      Object.values(celestialMeshes).forEach(grp => {
        const sp = grp.userData && grp.userData.glintSprite;
        const oRef = grp.userData && grp.userData.objRef;
        if (sp && oRef && oRef.id !== 'moon') {
          const minOp = (oRef.id === 'venus' || oRef.id === 'jupiter') ? 0.14 : 0.0;
          const baseOp = (sp.userData && typeof sp.userData.targetOpacity === 'number') ? sp.userData.targetOpacity : 0.92;
          sp.material.opacity = baseOp * Math.max(minOp, starVis);
        }
      });
    }

    function formatTimeLabel(h) {
      const totalM = Math.round(h * 60) % 1440;
      const hh = String(Math.floor(totalM / 60)).padStart(2, '0');
      const mm = String(totalM % 60).padStart(2, '0');
      let icon = 'night', period = currentLang === 'en' ? 'Night' : currentLang === 'ua' ? 'Ніч' : 'Ночь';
      if (h >= 5.0 && h < 8.0) { icon = 'dawn'; period = currentLang === 'en' ? 'Dawn' : currentLang === 'ua' ? 'Світанок' : 'Рассвет'; }
      else if (h >= 8.0 && h < 17.5) { icon = 'sun'; period = currentLang === 'en' ? 'Day' : currentLang === 'ua' ? 'День' : 'День'; }
      else if (h >= 17.5 && h < 20.5) { icon = 'sunset'; period = currentLang === 'en' ? 'Sunset' : currentLang === 'ua' ? 'Захід' : 'Закат'; }
      return { hhmm: `${hh}:${mm}`, full: `${asIco(icon, 13)} ${hh}:${mm} • ${period}` };
    }
    function updateTimeUI() {
      const h = getCurrentSkyTimeHours();
      const mins = Math.round(h * 60) % 1440;
      const fmt = formatTimeLabel(h);
      const tbBtn = document.getElementById('toggleTimeBarBtn');
      if (tbBtn) {
        const barEl = document.getElementById('skyTimeBar');
        const isOpen = barEl && barEl.classList.contains('open');
        const timeWord = currentLang === 'en' ? 'Time' : currentLang === 'ua' ? 'Час' : 'Время';
        tbBtn.innerHTML = `${asIco('clock', 13)} ${fmt.hhmm} • ${timeWord} ${isOpen ? '▲' : '▾'}`;
      }
      const stl = document.getElementById('skyTimeLabel');
      if (stl) stl.innerHTML = fmt.full;
      const setLbl = document.getElementById('settingsTimeLabel');
      if (setLbl) setLbl.innerHTML = fmt.full;
      const s1 = document.getElementById('skyTimeSlider');
      if (s1 && document.activeElement !== s1) s1.value = mins;
      const s2 = document.getElementById('settingsTimeSlider');
      if (s2 && document.activeElement !== s2) s2.value = mins;
    }
    function setSkyTimeMinutes(mins, smoothAnim = false) {
      const targetH = THREE.MathUtils.clamp(mins / 60.0, 0, 23.95);
      if (smoothAnim) {
        let delta = targetH - visualSkyTimeHours;
        if (delta > 12) delta -= 24;
        if (delta < -12) delta += 24;
        _timeAnim = { from: visualSkyTimeHours, to: targetH, delta, startMs: Date.now(), dur: 1100 };
      } else {
        _timeAnim = null;
        skyTimeHours = targetH;
        SKY_EPOCH_MS = Date.now();
      }
      saveState();
      updateTimeUI();
      updateTimeOfDayAtmosphere(true);
    }

    function applyFovStarSizing(fovDeg) {
      skyDomeMat.uniforms.uFov.value = fovDeg;
      const tanScale = Math.tan(THREE.MathUtils.degToRad(Math.min(60, Math.max(0.004, fovDeg)) * 0.5)) / Math.tan(THREE.MathUtils.degToRad(29));
      const zoomComp = fovDeg < 18 ? 0.55 : 1.0;
      catalogStarMat.uniforms.uTanScale.value = Math.max(0.18, Math.min(1.4, Math.pow(tanScale, 0.22) * zoomComp));
      mwStarMat.size = Math.max(0.00015, 0.48 * tanScale * zoomComp);
      const pxToWorld = 340 * Math.tan(THREE.MathUtils.degToRad(Math.max(0.004, fovDeg) * 0.5)) / 750;
      const clusterZoomBoost = Math.max(1.0, Math.min(3.1, Math.pow(58 / Math.max(0.02, fovDeg), 0.22)));
      Object.values(celestialMeshes).forEach(grp => {
        if (grp.userData && grp.userData.clusterMat) {
          const px = (grp.userData.clusterBasePx || 3.0) * clusterZoomBoost;
          grp.userData.clusterMat.size = Math.max(0.00005, px * pxToWorld);
        }
        if (grp.userData && grp.userData.clusterBrightMat) {
          const px = (grp.userData.clusterBrightBasePx || 6.2) * clusterZoomBoost;
          grp.userData.clusterBrightMat.size = Math.max(0.00012, px * pxToWorld);
        }
      });
            if (typeof constellationLineMat !== 'undefined') {
        const lineFade = showConstellations ? Math.max(0, Math.min(1, (fovDeg - 20.0) / 28.0)) : 0;
        constellationLineMat.opacity = 0.18 * lineFade * _lastStarVis;
        constellationLines.visible = constellationLineMat.opacity > 0.005;
      }
    }

    if (totalShotsEver === 0 && photoAlbum.length === 0 && localStorage.getItem('ss_onboarding_done') !== '1') {
      const moonObj = CELESTIAL_OBJECTS.find(o => o.id === 'moon');
      if (moonObj) {
        const curMoon = getObjectCoords(moonObj);
        const curSun = getSolarState();
        if (curSun.alt > -4 || curMoon.alt < 15) {
          let bestH = 22.0, bestScore = -999;
          for (let h = 0; h < 24; h += 0.5) {
            skyTimeHours = h;
            visualSkyTimeHours = h;
            const sAlt = getSolarState().alt;
            const mAlt = getObjectCoords(moonObj).alt;
            const score = (sAlt < -6 ? 100 : sAlt < 0 ? 40 : -100) + (mAlt >= 18 && mAlt <= 65 ? mAlt : mAlt > 65 ? 65 - (mAlt - 65) * 0.5 : mAlt - 40);
            if (score > bestScore) { bestScore = score; bestH = h; }
          }
          skyTimeHours = bestH;
          visualSkyTimeHours = bestH;
          SKY_EPOCH_MS = Date.now();
          updateTimeUI();
          updateTimeOfDayAtmosphere(true);
        }
      }
    }
    window.addEventListener('resize', resize3D);
    resize3D();
    updateAllUI();
    animate3D();

