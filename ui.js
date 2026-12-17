    function updateScopeHUD() {
      const sc = getScope();
      const ep = getEp();
      const isFinder = !nakedEyeMode && finderMode;
      const mag = nakedEyeMode ? 1 : isFinder ? 8 : getMagnification();
      const rawFov = isFinder ? 6.5 : (52 / mag);
      const fov = nakedEyeMode ? '58.0' : (rawFov < 0.01 ? rawFov.toFixed(4) : rawFov < 0.1 ? rawFov.toFixed(3) : rawFov.toFixed(1));

      if (!nakedEyeMode) {
        camAz = scopeAz;
        camAlt = scopeAlt;
      }
      if (!window._fovAnimActive && !(nakedEyeMode && laptopViewMode)) {
        camera.position.set(0, 0, 0);
      }
      if (scopeRig) {
        scopeRig.visible = nakedEyeMode || !!window._3dSwapViewing;
      }
      const targetFov = (nakedEyeMode && laptopViewMode)
        ? 42
        : (nakedEyeMode ? 58 : isFinder ? 8.5 : Math.max(getMinScopeFov(), Math.min(48, 82 / Math.max(1, mag))));
      if (!window._fovAnimActive) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      // Pinpoint star glare only in 1x sky (or ultra-low <14x finder); zero halo on Saturn/planets in telescope!
      const glintAlpha = nakedEyeMode ? 0.92 : Math.max(0, Math.min(0.28, (1 - (mag - 4) / 10) * 0.28));
      const glintScale = nakedEyeMode ? 1.55 : 0.22;
      Object.values(celestialMeshes).forEach(grp => {
        const oRef = grp.userData && grp.userData.objRef;
        const isDso = oRef && (oRef.isGalaxy || oRef.isNebula || oRef.isBlackHole);
        const isClus = oRef && oRef.isCluster;
        const glintSp = grp.userData && grp.userData.glintSprite;
        if (oRef && oRef.id === 'moon') {
          grp.scale.setScalar((nakedEyeMode ? 2.5 : 1.0) * (typeof getMoonPhaseData === 'function' ? getMoonPhaseData().scaleFactor : 1.0));
        }
        if (isDso && !oRef.isBlackHole) {
          const curF = (typeof getFilter === 'function') ? getFilter() : { id: 'none' };
          const hasCmos = !!(typeof videoCamActive !== 'undefined' && (videoCamActive || laptopViewMode));
          const locId = (typeof getLocation === 'function') ? getLocation().id : 'balcony';
          let dsoVis = 1.0;
          let colorMix = 1.0;
          let starVis = 1.0;
          if (!nakedEyeMode) {
            const apGain = Math.min(1.90, Math.pow(Math.max(0.25, sc.aperture / 150.0), 0.72));
            const exitPupilMm = sc.aperture / Math.max(1, mag);
            const pupilGain = Math.min(1.18, Math.max(0.16, Math.pow(exitPupilMm / 2.6, 0.65)));
            const locGain = locId === 'orbit' ? 1.32 : (locId === 'mountain' || locId === 'atacama' || locId === 'arctic') ? 1.15 : locId === 'meadow' ? 1.0 : 0.70;
            starVis = Math.max(0.50, Math.min(1.15, Math.pow(Math.max(0.25, sc.aperture / 110.0), 0.45) * locGain * (hasCmos ? 1.15 : 0.96)));
            if (curF.id === 'halpha') {
              colorMix = 0.95;
            } else if (hasCmos) {
              colorMix = Math.max(0.18, Math.min(1.0, (sc.aperture / 230.0) * 0.85));
            } else {
              colorMix = Math.max(0.04, Math.min(0.65, (sc.aperture - 55) / 520.0));
            }
            if (oRef.isNebula) {
              const isBrightNeb = oRef.id === 'orion' || oRef.id === 'lagoon' || oRef.id === 'carina';
              const filterGain = curF.id === 'halpha' ? 1.48 : curF.id === 'uhc' ? 1.28 : curF.id === 'solar' ? 0.08 : (isBrightNeb ? 0.56 : 0.26);
              const cmosGain = hasCmos ? 1.30 : 0.70;
              dsoVis = Math.max(0.03, Math.min(1.22, filterGain * cmosGain * locGain * apGain * pupilGain));
            } else if (oRef.isGalaxy) {
              const filterGain = curF.id === 'uhc' ? 1.12 : curF.id === 'halpha' ? 0.62 : curF.id === 'solar' ? 0.08 : 0.78;
              const cmosGain = hasCmos ? 1.28 : 0.76;
              dsoVis = Math.max(0.04, Math.min(1.18, filterGain * cmosGain * locGain * apGain * pupilGain));
            }
          }
          grp.children.forEach(ch => {
            if (ch !== glintSp) {
              ch.visible = !nakedEyeMode;
              if (!nakedEyeMode && ch.material) {
                if (ch.material.uniforms && ch.material.uniforms.uVisScale) {
                  ch.material.uniforms.uVisScale.value = dsoVis;
                  if (ch.material.uniforms.uColorMix) ch.material.uniforms.uColorMix.value = colorMix;
                } else if (typeof ch.material.opacity === 'number') {
                  if (ch.userData._baseOp === undefined) ch.userData._baseOp = ch.material.opacity;
                  const mult = (ch.userData && ch.userData.isDsoStars) ? starVis : dsoVis;
                  ch.material.opacity = Math.min(1.0, ch.userData._baseOp * mult);
                }
              }
            }
          });
        } else if (isClus) {
          const locIdC = (typeof getLocation === 'function') ? getLocation().id : 'balcony';
          const locGainC = locIdC === 'orbit' ? 1.25 : (locIdC === 'mountain' || locIdC === 'atacama' || locIdC === 'arctic') ? 1.12 : locIdC === 'meadow' ? 1.0 : 0.78;
          const clusApGain = nakedEyeMode ? 1.0 : Math.min(1.35, Math.pow(Math.max(0.25, sc.aperture / 120.0), 0.48));
          const hasCmosC = !!(typeof videoCamActive !== 'undefined' && (videoCamActive || laptopViewMode));
          const clusVis = nakedEyeMode ? 1.0 : Math.max(0.28, Math.min(1.15, clusApGain * locGainC * (hasCmosC ? 1.22 : 0.92)));
          let sisterIdx = 0;
          grp.children.forEach(ch => {
            if (ch === glintSp) return;
            if (oRef.clusterType === 'pleiades' && ch.userData && ch.userData.isPleiadesSister) {
              const showAt1x = sisterIdx < 7;
              ch.visible = !nakedEyeMode || showAt1x;
              const bs = ch.userData.baseScale || 0.44;
              const scP = nakedEyeMode ? bs * 0.52 : bs;
              ch.scale.set(scP, scP, 1);
              if (!nakedEyeMode && ch.material && typeof ch.material.opacity === 'number') {
                if (ch.userData._baseOp === undefined) ch.userData._baseOp = ch.material.opacity;
                ch.material.opacity = Math.min(1.0, ch.userData._baseOp * clusVis);
              }
              sisterIdx++;
            } else {
              ch.visible = !nakedEyeMode;
              if (!nakedEyeMode && ch.material && typeof ch.material.opacity === 'number') {
                if (ch.userData._baseOp === undefined) ch.userData._baseOp = ch.material.opacity;
                ch.material.opacity = Math.min(1.0, ch.userData._baseOp * clusVis);
              }
            }
          });
        }
        if (glintSp) {
          if (nakedEyeMode && oRef && oRef.isBlackHole) {
            glintSp.userData.targetOpacity = 0;
            glintSp.visible = false;
          } else if (nakedEyeMode && oRef && oRef.isGalaxy) {
            glintSp.userData.targetOpacity = 0.14;
            glintSp.material.opacity = 0.14;
            glintSp.scale.set(0.85, 0.85, 1);
            glintSp.visible = true;
          } else if (nakedEyeMode && oRef && oRef.isNebula) {
            glintSp.userData.targetOpacity = 0.22;
            glintSp.material.opacity = 0.22;
            glintSp.scale.set(0.75, 0.75, 1);
            glintSp.visible = true;
          } else if (nakedEyeMode && isClus) {
            const op = oRef.clusterType === 'pleiades' ? 0.0 : 0.20;
            glintSp.userData.targetOpacity = op;
            glintSp.material.opacity = op;
            glintSp.scale.set(0.72, 0.72, 1);
            glintSp.visible = op > 0.01;
          } else {
            glintSp.userData.targetOpacity = glintAlpha;
            glintSp.material.opacity = glintAlpha;
            glintSp.scale.set(glintScale, glintScale, 1);
            glintSp.visible = glintAlpha > 0.02;
          }
        }
      });

      // Update optical blur on canvas based on nearest object's focus
      const fRow = document.getElementById('focuserRow');
      if (fRow) fRow.style.display = isEafActive() ? 'none' : 'flex';
      const banner = document.getElementById('targetBanner');
      const { obj } = getNearestObjectInView();
      if (banner) banner._targetObj = obj || null;
      if (nakedEyeMode) {
        window._eafLastKey = '';
        window._eafAnim = null;
      } else if (isEafActive() && obj && getScope().tier >= obj.reqTier) {
        const eafKey = `${obj.id}|${equippedEp}|${equippedBarlow}`;
        if (window._eafLastKey !== eafKey) {
          window._eafLastKey = eafKey;
          const autoF = getIdealFocusForObj(obj);
          if (Math.abs(focusVal - autoF) < 8) {
            focusVal = autoF > 50 ? Math.max(8, autoF - 24) : Math.min(92, autoF + 24);
          }
          window._eafAnim = { startFocus: focusVal, targetFocus: autoF, startMs: Date.now(), dur: 2000 };
          const fs = document.getElementById('focusSlider');
          if (fs) fs.value = focusVal;
        }
      }
      updateSunLightForPhase(obj);
      const showGroundLights = nakedEyeMode || !!window._3dSwapViewing;
      if (!showGroundLights) {
        hemiLight.intensity = 0.0;
        moonDirLight.intensity = 0.0;
      } else if (typeof updateTimeOfDayAtmosphere === 'function') {
        updateTimeOfDayAtmosphere(true);
      }
      scopeGroundLight.intensity = showGroundLights ? 1.35 : 0.0;
      warmRimLight.intensity = showGroundLights ? 0.45 : 0.0;
      ambientSpaceLight.intensity = showGroundLights ? 0.04 : 0.0;
      sunLight.intensity = nakedEyeMode ? 0.0 : 1.48;
      let blurPx = 0;
      if (obj && nakedEyeMode) {
        banner.style.display = 'block';
        banner.style.borderColor = 'rgba(56,189,248,0.5)';
        banner.style.color = '#7dd3fc';
        const isBlindHidden = blindSearchMode && window._blindSolvedId !== obj.id;
        banner.innerHTML = formatAsIcons(isBlindHidden
          ? (currentLang === 'en' ? '🕵️ Unknown target — tap "Look through telescope"' : currentLang === 'ua' ? '🕵️ Невідомий об’єкт — натисни «Дивитися в телескоп»' : '🕵️ Неизвестный объект — нажми «Смотреть в телескоп»')
          : `👁️ ${obj.name[currentLang]} — ${currentLang === 'en' ? 'tap "Look through telescope"' : currentLang === 'ua' ? 'натисни «Дивитися в телескоп»' : 'нажми «Смотреть в телескоп»'}`);
      } else if (obj) {
        const q = getFocusQuality(obj);
        blurPx = q >= 98 ? 0 : ((100 - q) / 100) * 6.5;
      } else {
        blurPx = Math.abs(focusVal - 50) * 0.05;
      }
      let caShift = 0;
      if (!nakedEyeMode && sc.tier <= 2) {
        const fRatio = sc.focal / sc.aperture;
        const baseCa = fRatio < 6.5 ? 2.6 : sc.tier === 1 ? 2.2 : 1.2;
        caShift = baseCa * (1 + (getBarlowFactor() - 1) * 0.25);
      }
      Object.values(celestialMeshes).forEach(g => {
        if (g.userData && g.userData.caMeshes) {
          const showCa = !nakedEyeMode && caShift > 0;
          g.userData.caMeshes.forEach((m, idx) => {
            m.visible = showCa;
            if (showCa) m.material.opacity = (idx === 0 ? 0.14 : 0.10) * Math.min(1.6, caShift / 1.8);
          });
        }
      });
      const maxUseful = getMaxUsefulMag(sc, equippedLocation);
      const overRatio = nakedEyeMode ? 1 : (mag / Math.max(1, maxUseful));
      let imgBrightness = 1;
      if (!nakedEyeMode) {
        const exitPupilNow = sc.aperture / Math.max(1, mag);
        if (exitPupilNow < 0.95) {
          imgBrightness *= Math.max(0.56, Math.min(1.0, Math.pow(exitPupilNow / 0.95, 0.36)));
        }
        if (overRatio > 1.0) {
          const isObs = sc.tier >= 5;
          const overBlur = Math.min(isObs ? 1.8 : 4.8, (overRatio - 1) * (isObs ? 0.22 : 1.35));
          blurPx += overBlur;
          imgBrightness = Math.max(isObs ? 0.62 : 0.38, imgBrightness * (1 - (overRatio - 1) * (isObs ? 0.06 : 0.22)));
        }
      }
      const curFilter = (typeof getFilter === 'function') ? getFilter() : { id: 'none', tint: 'transparent', contrast: 1.0 };
      let filterContrast = curFilter.contrast || 1.0;
      let filterSat = 1.0;
      if (!nakedEyeMode) {
        const isDsoTarget = !!(obj && (obj.isNebula || obj.isGalaxy || obj.isCluster));
        const sunObj = (typeof getSolarState === 'function') ? getSolarState() : null;
        const nearSun = !!(obj && obj.id === 'sun') || (sunObj && sunObj.alt > -6 && Math.hypot(((camAz - sunObj.az + 540) % 360) - 180, camAlt - sunObj.alt) < Math.max(4.5, ((typeof camera !== 'undefined' && camera && camera.fov) ? camera.fov : 1.0) * 0.75));
        if (nearSun) {
          imgBrightness = Math.max(0.95, imgBrightness);
          if (curFilter.id !== 'solar') {
            imgBrightness *= 2.35;
            filterContrast = 0.72;
          } else {
            imgBrightness *= 1.32;
            filterContrast = 1.12;
            filterSat = 1.08;
          }
        } else if (curFilter.id === 'solar') {
          imgBrightness *= 0.24;
        } else if (obj && obj.id === 'moon') {
          const mpF = (typeof getMoonPhaseData === 'function') ? getMoonPhaseData() : { illum: 50 };
          if (curFilter.id === 'moon_nd') {
            imgBrightness *= 0.92;
            filterContrast = 1.24;
          } else if (mpF.illum >= 65) {
            imgBrightness *= 1.20;
            filterContrast = 0.95;
          }
        } else if (curFilter.id === 'moon_nd') {
          imgBrightness *= 0.84;
        } else if (curFilter.id === 'uhc' && isDsoTarget) {
          imgBrightness *= 1.18;
          filterContrast = 1.20;
          filterSat = 1.20;
        } else if (curFilter.id === 'halpha') {
          filterSat = 1.42;
          if (isDsoTarget) {
            imgBrightness *= 1.24;
            filterContrast = 1.34;
          }
        } else if (curFilter.id === 'none' && obj && obj.isNebula && !(typeof videoCamActive !== 'undefined' && (videoCamActive || laptopViewMode))) {
          filterSat = 0.52;
          filterContrast = 0.88;
        }
        // Atmospheric extinction near very low horizon (keep 100%-focused planets razor sharp above 8°)
        if (typeof getLocation === 'function' && getLocation().id !== 'orbit' && camAlt < 12) {
          const lowT = Math.max(0, (12 - Math.max(2, camAlt)) / 10);
          imgBrightness *= Math.max(0.82, 1.0 - lowT * 0.18);
          if (camAlt < 7) blurPx += Math.min(0.55, (7 - Math.max(2, camAlt)) * 0.11);
        }
      }
      const fParts = [];
      if (!nakedEyeMode && blurPx > 0.05) fParts.push(`blur(${blurPx.toFixed(1)}px)`);
      if (!nakedEyeMode && Math.abs(imgBrightness - 1.0) > 0.02) fParts.push(`brightness(${imgBrightness.toFixed(2)})`);
      if (!nakedEyeMode && Math.abs(filterContrast - 1.0) > 0.01) fParts.push(`contrast(${filterContrast.toFixed(2)})`);
      if (!nakedEyeMode && Math.abs(filterSat - 1.0) > 0.01) fParts.push(`saturate(${filterSat.toFixed(2)})`);
      if (!nakedEyeMode && typeof dewLevel === 'number' && dewLevel > 0.05) fParts.push(`blur(${(dewLevel * 3.2).toFixed(1)}px)`);
      const dewEl = document.getElementById('dewOverlay');
      if (dewEl) {
        const showDew = !nakedEyeMode && typeof dewLevel === 'number' && dewLevel > 0.04;
        dewEl.style.display = showDew ? 'block' : 'none';
        if (showDew) dewEl.style.opacity = Math.min(0.95, dewLevel).toFixed(2);
      }
      const scCompEl = document.getElementById('scaleCompareOverlay');
      if (scCompEl) {
        const showComp = !nakedEyeMode && scaleCompareMode > 0 && obj && PLANET_DIAM_KM[obj.id];
        scCompEl.style.display = showComp ? 'block' : 'none';
        if (showComp) {
          const tKm = PLANET_DIAM_KM[obj.id];
          const refKm = scaleCompareMode === 1 ? 12742 : 3474;
          const refName = scaleCompareMode === 1 ? (currentLang === 'en' ? 'Earth' : 'Земля') : (currentLang === 'en' ? 'Moon' : 'Луна');
          const ratio = tKm / refKm;
          const basePx = 28;
          const refPx = Math.max(4, Math.min(44, Math.round(basePx / ratio)));
          const tPx = ratio < 0.35 ? Math.max(6, Math.round(basePx * ratio * 1.6)) : basePx;
          const tc = document.getElementById('scaleTargetCircle');
          const rc = document.getElementById('scaleRefCircle');
          if (tc) { tc.style.width = tPx + 'px'; tc.style.height = tPx + 'px'; }
          if (rc) { rc.style.width = refPx + 'px'; rc.style.height = refPx + 'px'; }
          const angArcSec = ((rawFov * 3600) * 0.28).toFixed(1);
          const scTitle = document.getElementById('scaleCompTitle');
          const scTxt = document.getElementById('scaleCompText');
          if (scTitle) scTitle.innerHTML = formatAsIcons(`📏 ${obj.name[currentLang]} vs ${refName}`);
          if (scTxt) scTxt.innerHTML = `${ratio >= 1 ? ratio.toFixed(1) + '×' : (1/ratio).toFixed(1) + '× меньш.'} ${refName}<br>${tKm.toLocaleString('ru-RU')} km • ~${angArcSec}"`;
        }
      }
      skyCanvas.style.filter = fParts.length ? fParts.join(' ') : 'none';
      const fTintEl = document.getElementById('filterTintOverlay');
      if (fTintEl) {
        const showTint = (!nakedEyeMode || laptopViewMode) && curFilter.id !== 'none' && !window._bypassFilterPreview;
        fTintEl.style.display = showTint ? 'block' : 'none';
        if (showTint) fTintEl.style.background = curFilter.tint;
      }

      const mask = document.getElementById('eyepieceMask');
      mask.classList.toggle('naked-eye', nakedEyeMode);
      mask.classList.toggle('wide', !nakedEyeMode && ep.focal >= 25 && getBarlowFactor() === 1);
      mask.classList.toggle('ca-strong', !nakedEyeMode && caShift >= 2.0);
      mask.classList.toggle('ca-mild', !nakedEyeMode && caShift > 0 && caShift < 2.0);
      mask.classList.toggle('dew-frost', !nakedEyeMode && typeof dewLevel === 'number' && dewLevel > 0.25);
      const ret = document.querySelector('.reticle');
      if (ret) {
        ret.classList.toggle('hidden-reticle', nakedEyeMode || isFinder || !showReticle);
        ret.style.display = (nakedEyeMode || isFinder) ? 'none' : 'block';
        const eqLockedNow = !!(eqTracking && !nakedEyeMode && obj);
        if (eqLockedNow && !window._wasEqLockedUi) { playMechClick(520, 0.03); }
        window._wasEqLockedUi = eqLockedNow;
        ret.classList.toggle('eq-locked', eqLockedNow);
      }
      const telEl = document.getElementById('telradOverlay');
      if (telEl) telEl.style.display = isFinder ? 'flex' : 'none';
      const fBtn = document.getElementById('toggleFinderBtn');
      if (fBtn) {
        fBtn.innerHTML = formatAsIcons(isFinder ? (currentLang === 'en' ? '🔭 Eyepiece' : '🔭 В окуляр') : '🎯 8×50');
        fBtn.style.borderColor = isFinder ? '#ef4444' : 'rgba(255,255,255,0.16)';
        fBtn.style.color = isFinder ? '#fca5a5' : '#e2e8f0';
      }
      const hasVcam = ownedOptics.includes('videocam') && videoCamActive;
      const cmosEl = document.getElementById('cmosHud');
      if (cmosEl) cmosEl.classList.toggle('active', !nakedEyeMode && hasVcam);

      const hasLaptopOwned = ownedOptics.includes('laptop');
      if (!nakedEyeMode || !hasLaptopOwned) laptopViewMode = false;
      const nakedCtrlEl = document.getElementById('nakedEyeControls');
      if (nakedCtrlEl) nakedCtrlEl.style.display = (nakedEyeMode && !laptopViewMode) ? 'flex' : 'none';
      const enterLapBtn = document.getElementById('enterLaptopViewBtn');
      if (enterLapBtn) enterLapBtn.style.display = (nakedEyeMode && !laptopViewMode && hasLaptopOwned) ? 'block' : 'none';
      const lapCtrlEl = document.getElementById('laptopViewControls');
      if (lapCtrlEl) lapCtrlEl.style.display = (nakedEyeMode && laptopViewMode) ? 'flex' : 'none';
      const lapZLbl = document.getElementById('lapZoomLabel');
      if (lapZLbl) lapZLbl.innerHTML = formatAsIcons(currentLang === 'en' ? `💻 Screen: ${laptopZoom.toFixed(1)}×` : `💻 Экран: ${laptopZoom.toFixed(1)}×`);
      const lapZSlider = document.getElementById('lapZoomSlider');
      if (lapZSlider) lapZSlider.value = Math.round(laptopZoom * 10);
      const lapVBtn = document.getElementById('lapVideoEpBtn');
      if (lapVBtn) {
        lapVBtn.style.display = ownedOptics.includes('videocam') ? 'block' : 'none';
        lapVBtn.style.borderColor = videoCamActive ? 'rgba(244,63,94,0.75)' : '';
        lapVBtn.style.color = videoCamActive ? '#fda4af' : '';
        lapVBtn.innerHTML = formatAsIcons(currentLang === 'en' ? (videoCamActive ? '📹 CMOS: ON' : '📹 CMOS: OFF') : (videoCamActive ? '📹 CMOS: ВКЛ' : '📹 CMOS: ВЫКЛ'));
      }
      const lapCapBtn = document.getElementById('lapCaptureBtn');
      if (lapCapBtn) {
        const scMagLap = Math.max(1, getMagnification());
        lapCapBtn.innerHTML = formatAsIcons((obj && sc.tier >= obj.reqTier && videoCamActive)
          ? (currentLang === 'en' ? `📸 Capture (+${Math.round(obj.reward * 1.45)} ✨)` : `📸 Снять кадр (+${Math.round(obj.reward * 1.45)} ✨)`)
          : (videoCamActive ? (currentLang === 'en' ? '📸 Point telescope' : '📸 Снять (наведи телескоп)') : (currentLang === 'en' ? '📸 Enable CMOS' : '📸 Включи CMOS-окуляр')));
      }
      const steerBtn = document.getElementById('toggleSteerScopeBtn');
      if (steerBtn) {
        steerBtn.style.borderColor = manualSteerMode ? 'rgba(74,222,128,0.75)' : '';
        steerBtn.style.color = manualSteerMode ? '#86efac' : '';
        steerBtn.innerHTML = formatAsIcons(manualSteerMode
          ? (currentLang === 'en' ? `🕹️ Steer: ON (${scopeAz.toFixed(0)}°/${scopeAlt.toFixed(0)}°)` : `🕹️ Наводка: ВКЛ (${scopeAz.toFixed(0)}°/${scopeAlt.toFixed(0)}°)`)
          : (currentLang === 'en' ? '🕹️ Steer telescope: OFF' : '🕹️ Наводить телескоп: ВЫКЛ'));
      }
      const goNakedBtn = document.getElementById('openGoToNakedBtn');
      if (goNakedBtn) goNakedBtn.style.display = (nakedEyeMode && !isGoToSlewing && !blindSearchMode) ? 'block' : 'none';
      const qvBtn = document.getElementById('quickViewSquareBtn');
      if (qvBtn) {
        qvBtn.style.display = (typeof controlsCollapsed !== 'undefined' && controlsCollapsed && !laptopViewMode) ? 'flex' : 'none';
        qvBtn.innerHTML = nakedEyeMode
          ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>'
          : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
        qvBtn.title = currentLang === 'en' ? (nakedEyeMode ? 'Look through telescope' : 'Step back') : (nakedEyeMode ? 'Смотреть в телескоп' : 'Выйти из телескопа');
      }
      const stopGoBtn = document.getElementById('stopGoToBtn');
      if (stopGoBtn) stopGoBtn.style.display = isGoToSlewing ? 'block' : 'none';
      const adSt = getAdLimitState();
      const skipAdBtn = document.getElementById('skipGoToAdBtn');
      if (skipAdBtn) {
        const showSkip = isGoToSlewing && isRewardAdReady() && adSt.remaining > 0;
        skipAdBtn.style.display = showSkip ? 'block' : 'none';
        if (showSkip) {
          skipAdBtn.innerHTML = formatAsIcons(adSt.cdLeft > 0 ? `⚡ ${fmtAdCd(adSt.cdLeft)}` : (currentLang === 'en' ? `⚡ Skip (${adSt.remaining}/5)` : `⚡ Пропуск (${adSt.remaining}/5)`));
          skipAdBtn.style.opacity = adSt.cdLeft > 0 ? '0.6' : '1';
        }
      }
      const dblAdBtn = document.getElementById('doubleShotAdBtn');
      if (dblAdBtn) {
        const showDbl = !nakedEyeMode && isRewardAdReady() && adSt.canWatch && window._lastShotEarned > 0 && !window._lastShotDoubled && (Date.now() - lastPhotoTs < 15000);
        dblAdBtn.style.display = showDbl ? 'block' : 'none';
        if (showDbl) dblAdBtn.innerHTML = formatAsIcons(currentLang === 'en' ? `🎬 Double reward (+${window._lastShotEarned} ✨) • ${adSt.remaining}/5` : `🎬 Удвоить награду за кадр (+${window._lastShotEarned} ✨) • ${adSt.remaining}/5`);
      }
      const moveBtn = document.getElementById('moveScopeBtn');
      if (moveBtn && typeof scopeCarryAz === 'number') {
        const nearRig = Math.abs(shortestAzDiff(camAz, scopeCarryAz)) < 25;
        moveBtn.innerHTML = formatAsIcons(scopeCarryAnim
          ? (currentLang === 'en' ? '🏃 Moving...' : '🏃 Перенос...')
          : (nearRig ? (currentLang === 'en' ? '🔄 Behind' : '🔄 За спину') : (currentLang === 'en' ? '🏃 Bring here' : '🏃 Сюда')));
      }

      const scopeControlsEl = document.getElementById('scopeOnlyControls');
      if (scopeControlsEl) scopeControlsEl.style.display = nakedEyeMode ? 'none' : 'flex';
      const vmBtn = document.getElementById('toggleViewModeBtn');
      if (vmBtn) {
        vmBtn.style.display = (nakedEyeMode && laptopViewMode) ? 'none' : 'block';
        vmBtn.disabled = isGoToSlewing;
        vmBtn.classList.toggle('in-scope', !nakedEyeMode);
        if (isGoToSlewing) {
          const rem = Math.max(1, Math.ceil((gotoEndMs - Date.now()) / 1000));
          vmBtn.innerHTML = formatAsIcons(currentLang === 'en' ? `🎯 Slewing GoTo (${gotoTargetName}) • ${rem}s` : `🎯 Идёт автонаводка (${gotoTargetName}) • ${rem}с`);
        } else {
          vmBtn.innerHTML = nakedEyeMode
            ? (currentLang === 'en' ? '🔭 Look through telescope' : currentLang === 'ua' ? '🔭 Дивитися в телескоп' : '🔭 Смотреть в телескоп')
            : (currentLang === 'en' ? '👁️ Step back (Naked eye 1x)' : currentLang === 'ua' ? '👁️ Відійти від телескопа (небо 1x)' : '👁️ Отойти от телескопа (небо 1x)');
        }
      }

      const compEl = document.getElementById('compassText');
      if (compEl) {
        const azW = wrapAz(camAz);
        const az360 = ((azW % 360) + 360) % 360;
        const dirs = currentLang === 'en'
          ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
          : ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
        const dirTxt = dirs[Math.round(az360 / 45) % 8];
        const bCls = equippedLocation === 'orbit' ? 'B0 (L2)' : (equippedLocation === 'mountain' || equippedLocation === 'atacama' || equippedLocation === 'arctic') ? 'B1' : equippedLocation === 'balcony' ? 'B7' : 'B4';
        const baseSee = equippedLocation === 'orbit' ? 10 : (equippedLocation === 'mountain' || equippedLocation === 'atacama' || equippedLocation === 'arctic') ? 9 : equippedLocation === 'balcony' ? 6 : 7;
        const altBonus = camAlt > 45 ? 0 : -1;
        const seeVal = Math.max(4, Math.min(10, baseSee + altBonus));
        compEl.innerHTML = `<span class="compass-dir">${dirTxt}</span> • ${az360.toFixed(0)}° / ${camAlt.toFixed(0)}° <span class="compass-bortle">${bCls}</span> <span class="compass-bortle" style="color:#7dd3fc;border-color:rgba(56,189,248,0.32);background:rgba(56,189,248,0.12);">S:${seeVal}/10</span>`;
      }
      const tmDot = document.getElementById('timeMiniDot');
      if (tmDot && typeof getCurrentSkyTimeHours === 'function') {
        const pctT = Math.max(2, Math.min(98, (getCurrentSkyTimeHours() / 24.0) * 100));
        tmDot.style.left = pctT.toFixed(1) + '%';
      }
      const batEl = document.getElementById('lapBatteryLine');
      if (batEl && laptopViewMode) {
        const batPct = Math.max(12, 98 - Math.floor((Date.now() % 3600000) / 180000));
        const cmosT = videoCamActive ? (-14.2 + Math.sin(Date.now() * 0.0005) * 0.4).toFixed(1) : '+18.5';
        batEl.innerHTML = `<span>🔋 12V: ${batPct}%</span><span>❄️ CMOS: ${cmosT}°C</span>`;
      }
      if (nakedEyeMode) {
        document.getElementById('hudCoords').innerHTML = formatAsIcons(`<strong style="color:#7dd3fc;">👁️ ${currentLang === 'en' ? 'Night Sky' : currentLang === 'ua' ? 'Нічне небо' : 'Ночное небо'}</strong><br>${currentLang === 'en' ? 'Naked eye • 1x' : currentLang === 'ua' ? 'Неозброєним оком • 1x' : 'Без телескопа • 1x'}`);
        document.getElementById('hudOptics').innerHTML = `Az:${(((wrapAz(camAz) % 360) + 360) % 360).toFixed(1)}° Alt:${camAlt.toFixed(1)}°<br>FOV: ${fov}°`;
      } else {
        const exitPupil = (sc.aperture / Math.max(1, mag)).toFixed(mag > sc.aperture * 2 ? 2 : 1);
        const maxLbl = currentLang === 'en' ? 'max' : 'макс';
        const overWarn = mag > maxUseful ? ` <span style="color:#fbbf24;">(${maxLbl} ${maxUseful}x)</span>` : '';
        const mmLbl = currentLang === 'en' ? 'mm' : 'мм';
        const epLbl = currentLang === 'en' ? 'EP' : 'Зр';
        document.getElementById('hudCoords').innerHTML = `<strong style="color:#7dd3fc;">${sc.name[currentLang]}</strong><br>D=${sc.aperture}${mmLbl} • ${mag}x${overWarn} • ${epLbl}:${exitPupil}${mmLbl}`;
        document.getElementById('hudOptics').innerHTML = `Az:${(((wrapAz(camAz) % 360) + 360) % 360).toFixed(1)}° Alt:${camAlt.toFixed(1)}°<br>FOV: ${fov}° • ${currentLang === 'en' ? 'Focus' : 'Фокус'}:${focusVal}%`;
      }

      const capBtn = document.getElementById('capturePhotoBtn');
      const psBtn = document.getElementById('plateSolveBtn');
      const openGoBtnScope = document.getElementById('openGoToBtn');
      if (openGoBtnScope) openGoBtnScope.style.display = blindSearchMode ? 'none' : 'block';
      if (obj && !nakedEyeMode) {
        const locked = sc.tier < obj.reqTier;
        const q = getFocusQuality(obj);
        const isBlindHidden = blindSearchMode && window._blindSolvedId !== obj.id;
        banner.style.display = 'block';
        if (psBtn) psBtn.style.display = (!locked && isBlindHidden) ? 'block' : 'none';
        if (locked) {
          banner.style.borderColor = 'rgba(248,113,113,0.6)';
          banner.style.color = '#fca5a5';
          banner.innerHTML = formatAsIcons(isBlindHidden
            ? (currentLang === 'en' ? `🔒 Unknown target (requires Tier ${obj.reqTier})` : `🔒 Неизвестный объект (нужен Tier ${obj.reqTier})`)
            : (currentLang === 'en' ? `🔒 ${obj.name[currentLang]} (requires Tier ${obj.reqTier} telescope)` : `🔒 ${obj.name[currentLang]} (нужен телескоп Tier ${obj.reqTier})`));
          capBtn.disabled = true;
          capBtn.innerHTML = formatAsIcons(currentLang === 'en' ? '🔒 Weak telescope' : currentLang === 'ua' ? '🔒 Слабкий телескоп' : '🔒 Нужен мощнее телескоп');
        } else if (obj.id === 'sun' && curFilter.id !== 'solar') {
          banner.style.borderColor = 'rgba(239,68,68,0.75)';
          banner.style.color = '#fca5a5';
          banner.innerHTML = formatAsIcons(currentLang === 'en'
            ? '☀️ DANGER: Attach Solar ND5 Filter!'
            : currentLang === 'ua'
            ? '☀️ НЕБЕЗПЕЧНО: Одягніть Сонячний фільтр ND5!'
            : '☀️ ОПАСНО: Наденьте Солнечный фильтр ND5!');
          capBtn.disabled = true;
          capBtn.innerHTML = formatAsIcons(currentLang === 'en'
            ? '☀️ Need ND5 Filter'
            : currentLang === 'ua'
            ? '☀️ Потрібен фільтр ND5'
            : '☀️ Нужен фильтр ND5');
        } else if (isBlindHidden) {
          banner.style.borderColor = 'rgba(56,189,248,0.65)';
          banner.style.color = '#7dd3fc';
          banner.innerHTML = formatAsIcons(currentLang === 'en'
            ? `🕵️ Target in view • Sharpness: ${q}% • Tap Plate Solve!`
            : currentLang === 'ua'
            ? `🕵️ Об’єкт у кадрі • Різкість: ${q}% • Натисни «Розпізнати»!`
            : `🕵️ Объект в кадре • Резкость: ${q}% • Нажми «Распознать»!`);
          capBtn.disabled = false;
          capBtn.innerHTML = formatAsIcons(currentLang === 'en' ? `📸 Capture (Solve first for ×2 ✨)` : `📸 Снять (или Распознать для ×2 ✨)`);
        } else {
          banner.style.borderColor = q >= 85 ? 'rgba(74,222,128,0.6)' : 'rgba(250,204,21,0.5)';
          banner.style.color = q >= 85 ? '#86efac' : '#fde047';
          const blindTag = (blindSearchMode && window._blindSolvedId === obj.id) ? ' [×2 ✨]' : '';
          const isSavedAtlas = !!atlas[obj.id];
          const atlasTag = isSavedAtlas
            ? (currentLang === 'en' ? '✓ Atlas' : '✓ В атласе')
            : (currentLang === 'en' ? '★ New' : currentLang === 'ua' ? '★ Новий' : '★ Новый');
          const magTag = (typeof obj.mag === 'number') ? ` • ${obj.mag.toFixed(1)}m` : '';
          if (obj.id === 'moon') {
            const mp = getMoonPhaseData();
            const mDistTag = mp.sizeTag ? ` • ${mp.sizeTag}` : ''; banner.innerHTML = formatAsIcons(`🌙 ${obj.name[currentLang]}${blindTag} • ${mp.phaseName} (${mp.illum}%)${mDistTag} • ${q}% • ${atlasTag}`);
          } else if (PLANET_ORBITS[obj.id]) {
            const pp = getRealPlanetPhaseData(obj.id);
            const phLbl = currentLang === 'en' ? 'Phase' : 'Фаза';
            banner.innerHTML = formatAsIcons(`🪐 ${obj.name[currentLang]}${blindTag} • ${phLbl}: ${pp.illum}% • ${q}% • ${atlasTag}`);
          } else {
            banner.innerHTML = formatAsIcons(`🎯 ${obj.name[currentLang]}${blindTag}${magTag} • ${currentLang === 'en' ? 'Sharp' : 'Резк'}: ${q}% • ${atlasTag}`);
          }
          capBtn.disabled = false;
          const bMult = (blindSearchMode && window._blindSolvedId === obj.id) ? 2 : 1;
          capBtn.innerHTML = formatAsIcons(currentLang === 'en' ? `📸 Capture (+${Math.round(obj.reward * (q / 100) * bMult)} ✨)` : `📸 Снять кадр (+${Math.round(obj.reward * Math.max(0.2, q / 100) * bMult)} ✨)`);
        }
      } else {
        if (psBtn) psBtn.style.display = 'none';
        if (blindSearchMode) {
          banner.style.display = 'block';
          banner.style.borderColor = 'rgba(168,85,247,0.45)';
          banner.style.color = '#d8b4fe';
          banner.innerHTML = formatAsIcons(currentLang === 'en' ? '🕵️ Blind Search (×2 ✨) • Find objects manually' : currentLang === 'ua' ? '🕵️ Сліпий пошук (×2 ✨) • Шукай вручну' : '🕵️ Слепой поиск (×2 ✨) • Ищи объекты вручную');
        } else if (guideEnabled) {
          const nextObj = (window._pinnedCompassId && CELESTIAL_OBJECTS.find(o => o.id === window._pinnedCompassId)) || CELESTIAL_OBJECTS.find(o => o.reqTier <= sc.tier && !atlas[o.id]) || CELESTIAL_OBJECTS[0];
          banner.style.display = 'block';
          banner.style.borderColor = 'rgba(56,189,248,0.4)';
          banner.style.color = '#7dd3fc';
          const noc = getObjectCoords(nextObj);
          banner.innerHTML = formatAsIcons(`🧭 ${nextObj.name[currentLang]}: Az ${noc.az.toFixed(1)}° / Alt ${noc.alt.toFixed(1)}°`);
        } else {
          banner.style.display = 'none';
        }
        capBtn.disabled = true;
        capBtn.innerHTML = formatAsIcons(currentLang === 'en' ? '📸 Point at an object' : currentLang === 'ua' ? '📸 Наведи на об’єкт' : '📸 Наведи на объект');
      }
      const mView = document.getElementById('miniViewModeBtn');
      if (mView) {
        mView.innerHTML = formatAsIcons(nakedEyeMode
          ? (currentLang === 'en' ? '🔭 Telescope' : '🔭 В телескоп')
          : (currentLang === 'en' ? '👁️ Sky' : '👁️ Небо'));
      }
      const mCap = document.getElementById('miniCaptureBtn');
      if (mCap) {
        mCap.disabled = nakedEyeMode || capBtn.disabled;
        mCap.innerHTML = formatAsIcons(currentLang === 'en' ? '📸 Capture' : '📸 Снять');
      }
      const rarePill = document.getElementById('rareEventPill');
      if (rarePill) {
        const isOrbitLoc = getLocation().id === 'orbit';
        const rEv = (typeof activeRareEvent !== 'undefined' && activeRareEvent && (!isOrbitLoc || activeRareEvent.id !== 'iss'))
          ? activeRareEvent
          : (typeof activeEclipse !== 'undefined' && activeEclipse ? CELESTIAL_OBJECTS.find(o => o.id === (activeEclipse === 'lunar' ? 'moon' : 'sun')) : null);
        if (rEv) {
          rarePill.style.display = 'inline-flex';
          rarePill.innerHTML = formatAsIcons(`✨ ${rEv.name[currentLang]}`);
          rarePill._evObj = rEv;
        } else {
          rarePill.style.display = 'none';
          rarePill._evObj = null;
        }
      }
      if (typeof updateBeginnerGuide === 'function') updateBeginnerGuide();
    }

    let _guideSlewRaf = null;
    function updateBeginnerGuide() {
      const pill = document.getElementById('beginnerGuidePill');
      if (!pill) return;
      const done = localStorage.getItem('ss_onboarding_done') === '1';
      const active = !done && (totalShotsEver === 0 || window._forceBeginnerGuide);
      const mView = document.getElementById('miniViewModeBtn');
      const vBtn = document.getElementById('toggleViewModeBtn');
      const mCap = document.getElementById('miniCaptureBtn');
      const capB = document.getElementById('capturePhotoBtn');
      const fSl = document.getElementById('focusSlider');
      [mView, vBtn, mCap, capB, fSl].forEach(el => { if (el) el.classList.remove('guide-pulse'); });

      if (!active) {
        pill.classList.remove('active');
        return;
      }
      pill.classList.add('active');
      const txtEl = document.getElementById('beginnerGuideText');
      const aimBtn = document.getElementById('guideAimMoonBtn');
      const helpBtn = document.getElementById('guideOpenHelpBtn');
      const actRow = document.getElementById('beginnerGuideActions');
      const { obj } = getNearestObjectInView();
      if (obj && typeof window.ensurePlanetTextures === 'function') window.ensurePlanetTextures(obj.id);

      if (helpBtn) helpBtn.textContent = currentLang === 'en' ? '📖 Guide' : currentLang === 'ua' ? '📖 Довідка' : '📖 Справка';

      if (nakedEyeMode) {
        if (actRow) actRow.style.display = 'flex';
        if (obj) {
          if (txtEl) txtEl.innerHTML = formatAsIcons(
            currentLang === 'en'
              ? `✅ <strong>Step 2/3:</strong> ${obj.name.en} is in sight! Tap <strong>🔭 Telescope</strong> below`
              : currentLang === 'ua'
              ? `✅ <strong>Крок 2/3:</strong> ${obj.name.ua} у прицілі! Натисни <strong>🔭 В телескоп</strong>`
              : `✅ <strong>Шаг 2/3:</strong> ${obj.name.ru} в прицеле! Нажми <strong>🔭 В телескоп</strong>`
          );
          if (aimBtn) aimBtn.style.display = 'none';
          if (mView) mView.classList.add('guide-pulse');
          if (vBtn) vBtn.classList.add('guide-pulse');
        } else {
          if (txtEl) txtEl.innerHTML = formatAsIcons(
            currentLang === 'en'
              ? '👋 <strong>Step 1/3:</strong> Pan the sky or tap below to aim at the Moon'
              : currentLang === 'ua'
              ? '👋 <strong>Крок 1/3:</strong> Покрути небо або натисни кнопку, щоб знайти Місяць'
              : '👋 <strong>Шаг 1/3:</strong> Покрути небо или нажми кнопку, чтобы найти Луну'
          );
          if (aimBtn) {
            aimBtn.style.display = 'inline-flex';
            aimBtn.textContent = currentLang === 'en' ? '🎯 Aim at Moon' : currentLang === 'ua' ? '🎯 Навести на Місяць' : '🎯 Навести на Луну';
          }
        }
      } else {
        if (actRow) actRow.style.display = obj ? 'none' : 'flex';
        if (!obj) {
          if (txtEl) txtEl.innerHTML = formatAsIcons(
            currentLang === 'en'
              ? '🎯 <strong>Step 1/3:</strong> Tap below to center the Moon in your telescope'
              : currentLang === 'ua'
              ? '🎯 <strong>Крок 1/3:</strong> Натисни кнопку нижче, щоб навести телескоп на Місяць'
              : '🎯 <strong>Шаг 1/3:</strong> Нажми кнопку ниже, чтобы навести телескоп на Луну'
          );
          if (aimBtn) {
            aimBtn.style.display = 'inline-flex';
            aimBtn.textContent = currentLang === 'en' ? '🎯 Aim at Moon' : currentLang === 'ua' ? '🎯 Навести на Місяць' : '🎯 Навести на Луну';
          }
        } else {
          const q = getFocusQuality(obj);
          if (q < 75) {
            if (txtEl) txtEl.innerHTML = formatAsIcons(
              currentLang === 'en'
                ? '🎯 <strong>Step 3/3:</strong> Adjust the <strong>Focus</strong> slider until sharp (80%+), then snap a photo!'
                : currentLang === 'ua'
                ? '🎯 <strong>Крок 3/3:</strong> Підкрути повзунок <strong>Фокус</strong> до чіткої картинки і тисни <strong>📸 Зняти</strong>!'
                : '🎯 <strong>Шаг 3/3:</strong> Подкрути ползунок <strong>Фокус</strong> до чёткой картинки и жми <strong>📸 Снять</strong>!'
            );
            if (fSl) fSl.classList.add('guide-pulse');
          } else {
            if (txtEl) txtEl.innerHTML = formatAsIcons(
              currentLang === 'en'
                ? '📸 <strong>Step 3/3:</strong> Sharp focus! Tap <strong>📸 Capture</strong> to take your first shot!'
                : currentLang === 'ua'
                ? '📸 <strong>Крок 3/3:</strong> Картинка чітка! Тисни <strong>📸 Зняти</strong> для першого кадру!'
                : '📸 <strong>Шаг 3/3:</strong> Картинка чёткая! Жми <strong>📸 Снять</strong> для первого кадра!'
            );
            if (mCap) mCap.classList.add('guide-pulse');
            if (capB) capB.classList.add('guide-pulse');
          }
        }
      }
    }

    function aimAtMoonForGuide() {
      const moonObj = CELESTIAL_OBJECTS.find(o => o.id === 'moon');
      if (!moonObj) return;
      if (_guideSlewRaf) cancelAnimationFrame(_guideSlewRaf);

      // If Moon is below horizon or it's bright daytime, jump to a good night hour with Moon >= 20°
      let mc = getObjectCoords(moonObj);
      if (getLocation().id !== 'orbit' && (mc.alt < 12 || getSolarState().alt > -2)) {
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
        mc = getObjectCoords(moonObj);
      }

      const startCamAz = camAz, startCamAlt = camAlt;
      const startScAz = scopeAz, startScAlt = scopeAlt;
      const dCamAz = shortestAzDiff(mc.az, startCamAz);
      const dCamAlt = mc.alt - startCamAlt;
      const dScAz = shortestAzDiff(mc.az, startScAz);
      const dScAlt = mc.alt - startScAlt;
      const t0 = Date.now();
      const dur = 850;
      playMechClick(260, 0.05);

      function animGuideAim() {
        const t = Math.min(1, (Date.now() - t0) / dur);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        camAz = startCamAz + dCamAz * ease;
        camAlt = startCamAlt + dCamAlt * ease;
        scopeAz = startScAz + dScAz * ease;
        scopeAlt = startScAlt + dScAlt * ease;
        if (t < 1) {
          _guideSlewRaf = requestAnimationFrame(animGuideAim);
        } else {
          _guideSlewRaf = null;
          camAz = mc.az; camAlt = mc.alt;
          scopeAz = mc.az; scopeAlt = mc.alt;
          updateScopeHUD();
          triggerHaptic('success');
        }
      }
      _guideSlewRaf = requestAnimationFrame(animGuideAim);
    }

    function openGuideModal() {
      const m = document.getElementById('guideModal');
      if (!m) return;
      const titleEl = document.getElementById('guideModalTitle');
      const bodyEl = document.getElementById('guideModalBody');
      const startBtn = document.getElementById('guideStartTutorialBtn');
      if (titleEl) titleEl.textContent = currentLang === 'en' ? '📖 How to Play AgentScope 3D' : currentLang === 'ua' ? '📖 Як грати в AgentScope 3D' : '📖 Как играть в AgentScope 3D';
      if (startBtn) startBtn.textContent = currentLang === 'en' ? '🎯 Aim at Moon & Start Tutorial' : currentLang === 'ua' ? '🎯 Навести на Місяць і показати' : '🎯 Навести на Луну и показать';
      if (bodyEl) {
        const cards = currentLang === 'en' ? [
          ['👁️ 1. Find a target in the sky (1×)', 'Drag the sky to look around. Follow the green Moon hint or tap <strong>GoTo</strong> to auto-slew. Tap <strong>🕒 Time ▾</strong> anytime to switch between night, sunset, and day.'],
          ['🔭 2. Look through the eyepiece', 'Tap <strong>🔭 Telescope</strong> to zoom in. Start with <strong>25mm</strong> (wide view), then switch to <strong>10mm / 4mm + 2× Barlow</strong> for craters and Saturn’s rings.'],
          ['🎯 3. Focus & optical filters', 'Slide <strong>Focus</strong> until sharp (85%+). Use <strong>Moon ND</strong> for bright Moon craters, <strong>UHC / H-Alpha</strong> for nebulae, and mandatory <strong>ND5</strong> for the Sun.'],
          ['📸 4. Capture & upgrade', 'Tap <strong>📸 Capture</strong> to earn ✨ stars! Discover objects in the Atlas, unlock bigger telescopes, CMOS cameras, and new locations from Balcony to Orbit.']
        ] : currentLang === 'ua' ? [
          ['👁️ 1. Знайди об’єкт на небі (1×)', 'Крути небо пальцем. Слідкуй за зеленою підказкою до Місяця або натисни <strong>GoTo</strong>. Кнопка <strong>🕒 Час ▾</strong> перемикає час доби (ніч, захід, день).'],
          ['🔭 2. Зазирни в окуляр', 'Натисни <strong>🔭 В телескоп</strong>. Спочатку вмикай <strong>25mm</strong> (широкий огляд), а для кратерів і кілець Сатурна — <strong>10mm / 4mm + 2× Барлоу</strong>.'],
          ['🎯 3. Фокус і фільтри', 'Підкрути повзунок <strong>Фокус</strong> до чіткості (85%+). Для Місяця бери <strong>Moon ND</strong>, для туманностей — <strong>UHC / H-Alpha</strong>, для Сонця обов’язковий <strong>ND5</strong>.'],
          ['📸 4. Знімай і прокачуйся', 'Тисни <strong>📸 Зняти</strong> й отримуй ✨! Відкривай об’єкти в Атласі, купуй потужні телескопи, CMOS-камеру й нові локації аж до Орбіти.']
        ] : [
          ['👁️ 1. Найди объект на небе (1×)', 'Крути небо пальцем. Следуй за зелёной стрелкой к Луне или нажми <strong>GoTo</strong> для автонаведения. Кнопка <strong>🕒 Время ▾</strong> меняет время суток (ночь, закат, день).'],
          ['🔭 2. Загляни в окуляр', 'Нажми <strong>🔭 В телескоп</strong>. На широком окуляре <strong>25mm</strong> удобно поймать объект, а <strong>10mm / 4mm + 2× Барлоу</strong> приблизят кратеры и кольца Сатурна.'],
          ['🎯 3. Фокус и фильтры', 'Подкрути ползунок <strong>Фокус</strong> до чёткости (85%+). Для яркой Луны включай <strong>Moon ND</strong>, для туманностей — <strong>UHC / H-Alpha</strong>, а для Солнца обязателен <strong>ND5</strong>.'],
          ['📸 4. Снимай и прокачивайся', 'Жми <strong>📸 Снять кадр</strong> и копи очки ✨! Открывай объекты в Атласе, покупай мощные телескопы, CMOS-камеру и новые локации вплоть до Орбиты.']
        ];
        bodyEl.innerHTML = formatAsIcons(cards.map(([h, p]) =>
          `<div class="card" style="margin:0;padding:10px 12px;"><div style="font-weight:800;color:#7dd3fc;margin-bottom:3px;">${h}</div><div>${p}</div></div>`
        ).join(''));
      }
      m.classList.add('open');
    }

    document.getElementById('focusSlider').addEventListener('input', e => {
      focusVal = parseInt(e.target.value, 10);
      document.getElementById('focuserLabel').innerHTML = formatAsIcons(`🎯 ${currentLang === 'en' ? 'Focus' : 'Фокус'}: ${focusVal}%`);
      updateScopeHUD();
    });

    let lastPhotoTs = 0;
    function performCaptureShot() {
      const now = Date.now();
      if (now - lastPhotoTs < 8000) {
        const left = Math.ceil((8000 - (now - lastPhotoTs)) / 1000);
        showToast(currentLang === 'en' ? `⏳ Cooling sensor: ${left}s` : `⏳ Выдержка матрицы: ${left}с`);
        return;
      }
      const { obj } = getNearestObjectInView();
      if (!obj) { showToast(currentLang === 'en' ? '🎯 Point telescope at an object!' : '🎯 Наведи телескоп на объект!'); return; }
      if (getScope().tier < obj.reqTier) { showToast(currentLang === 'en' ? `🔒 Requires Tier ${obj.reqTier} telescope` : `🔒 Нужен телескоп Tier ${obj.reqTier}`); return; }
      if (obj.id === 'sun' && ((typeof getFilter === 'function') ? getFilter().id : 'none') !== 'solar') {
        showToast(currentLang === 'en' ? '☀️ Attach Solar ND5 Filter first!' : '☀️ Сначала наденьте Солнечный фильтр ND5!');
        return;
      }
      lastPhotoTs = now;
      playShutterSound();
      const q = getFocusQuality(obj);
      const isFirst = !atlas[obj.id];
      const magBonus = getMagnification() >= 60 ? 1.25 : 1.0;
      const locBonus = getLocation().bonus;
      const vcamBonus = (ownedOptics.includes('videocam') && videoCamActive) ? 1.45 : 1.0;
      const isStackedShot = window._stackedTargetId === obj.id && (Date.now() - (window._stackedAtMs || 0) < 45000);
      const stackBonus = isStackedShot ? 1.50 : 1.0;
      const fObj = (typeof getFilter === 'function') ? getFilter() : { id: 'none' };
      let filterBonus = 1.0;
      if (fObj.id === 'moon_nd' && obj.id === 'moon') filterBonus = 1.25;
      else if (fObj.id === 'uhc' && (obj.isNebula || obj.isGalaxy)) filterBonus = 1.35;
      else if (fObj.id === 'halpha' && (obj.isNebula || obj.isGalaxy)) filterBonus = 1.50;
      else if (fObj.id === 'solar' && (obj.id === 'sun' || activeEclipse)) filterBonus = 1.45;
      const blindBonus = (blindSearchMode && window._blindSolvedId === obj.id) ? 2.0 : 1.0;
      const phdBonus = (laptopViewMode && phdGuidingOn) ? 1.20 : 1.0;
      const mult = Math.max(0.25, q / 100) * locBonus * vcamBonus * stackBonus * filterBonus * blindBonus * phdBonus * (isFirst ? 2.5 : 1) * magBonus;
      let exoBonus = 0;
      if (obj.id === 'trappist1' && typeof getTrappistTransitState === 'function') {
        const ts = getTrappistTransitState(Date.now());
        if (ts.inTransit) {
          exoBonus = 250;
          if (typeof unlockAchievement === 'function') unlockAchievement('ach_exoplanet');
          showToast(currentLang === 'en' ? `🪐 Exoplanet transit caught (${ts.planetName})! +250 ✨` : `🪐 Пойман транзит экзопланеты (${ts.planetName})! +250 ✨`);
        }
      }
      if (obj.id === 'aurora' && typeof unlockAchievement === 'function') unlockAchievement('ach_aurora');
      if (obj.id === 'apophis' && typeof unlockAchievement === 'function') unlockAchievement('ach_apophis');
      const earned = Math.round(obj.reward * mult) + exoBonus;
      points += earned;
      totalShotsEver += 1;
      if (localStorage.getItem('ss_onboarding_done') !== '1' || window._forceBeginnerGuide) {
        localStorage.setItem('ss_onboarding_done', '1');
        window._forceBeginnerGuide = false;
        setTimeout(() => {
          updateBeginnerGuide();
          showToast(currentLang === 'en' ? '🎉 First shot captured! Check Atlas & earn ✨ for new scopes!' : currentLang === 'ua' ? '🎉 Перший кадр готовий! Зазирни в Атлас!' : '🎉 Первый кадр готов! Загляни в Атлас и копи ✨ на новые телескопы!');
        }, 650);
      }
      const curM = (!nakedEyeMode && finderMode) ? 8 : getMagnification();
      if (curM > maxMagEver) maxMagEver = curM;
      const sfEl = document.getElementById('shutterFlash');
      if (sfEl) { sfEl.classList.remove('fire'); void sfEl.offsetWidth; sfEl.classList.add('fire'); }
      const frEl = document.getElementById('floatRewardBadge');
      if (frEl) { frEl.textContent = `+${earned.toLocaleString('ru-RU')} ✨`; frEl.classList.remove('show'); void frEl.offsetWidth; frEl.classList.add('show'); }
      window._lastShotEarned = earned;
      window._lastShotDoubled = false;
      const prevBest = (atlas[obj.id] && atlas[obj.id].bestQ) || 0;
      atlas[obj.id] = { bestQ: Math.max(prevBest, q), count: ((atlas[obj.id] && atlas[obj.id].count) || 0) + 1 };
      try {
        const prevPR = renderer.getPixelRatio();
        const cwCss = skyCanvas.clientWidth || 360;
        const chCss = skyCanvas.clientHeight || 640;
        let imgUrl = '';
        try {
          renderer.setPixelRatio(2.5);
          renderer.setSize(cwCss, chCss, false);
          if (window._lapCaptureActive && typeof laptopCam !== 'undefined') {
            const prevRig = scopeRig.visible, prevGnd = groundGroup.visible;
            scopeRig.visible = false; groundGroup.visible = false;
            const hiddenGlints = [];
            if (laptopCam.fov < 18) {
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
            if (typeof applyFovStarSizing === 'function') applyFovStarSizing(laptopCam.fov);
            const prevLapAspect = laptopCam.aspect;
            laptopCam.aspect = camera.aspect || (renderer.domElement.width / Math.max(1, renderer.domElement.height));
            laptopCam.updateProjectionMatrix();
            renderer.setRenderTarget(null);
            renderer.render(scene, laptopCam);
            laptopCam.aspect = prevLapAspect;
            laptopCam.updateProjectionMatrix();
            if (typeof applyFovStarSizing === 'function') applyFovStarSizing(camera.fov);
            if (celestialMeshes['moon']) celestialMeshes['moon'].scale.setScalar((nakedEyeMode ? 2.5 : 1.0) * (typeof getMoonPhaseData === 'function' ? getMoonPhaseData().scaleFactor : 1.0));
            hiddenDsoChildren.forEach(ch => { ch.visible = false; });
            hiddenGlints.forEach(sp => { sp.visible = true; });
            scopeRig.visible = prevRig; groundGroup.visible = prevGnd;
          } else {
            renderer.render(scene, camera);
          }
          const cv = renderer.domElement;
          const size = Math.min(cv.width, cv.height);
          const sx = Math.floor((cv.width - size) * 0.5);
          const sy = Math.floor((cv.height - size) * 0.5);
          const off = document.createElement('canvas');
          off.width = 720; off.height = 720;
          const og = off.getContext('2d');
          og.imageSmoothingEnabled = true;
          og.imageSmoothingQuality = 'high';
          og.drawImage(cv, sx, sy, size, size, 0, 0, 720, 720);
          imgUrl = off.toDataURL('image/jpeg', 0.92);
        } finally {
          renderer.setPixelRatio(prevPR);
          renderer.setSize(cwCss, chCss, false);
        }
        photoAlbum.unshift({
          id: obj.id,
          name: obj.name[currentLang] || obj.name.ru,
          q,
          mag: (!nakedEyeMode && finderMode) ? 8 : getMagnification(),
          ep: (!nakedEyeMode && finderMode) ? '8×50' : getEp().label,
          scope: getScope().name[currentLang] || getScope().name.ru,
          loc: getLocation().name[currentLang] || getLocation().name.ru,
          ts: Date.now(),
          img: imgUrl
        });
        if (photoAlbum.length > 18) photoAlbum.length = 18;
        savePhotoAlbum();
        if (typeof showShotPreview === 'function' && imgUrl) showShotPreview(imgUrl, obj.name[currentLang] || obj.name.ru);
        const todayKey = new Date().toISOString().slice(0, 10);
        let dSt = { date: todayKey, count: 0, claimed: false };
        try { const p = safeJsonParse(localStorage.getItem('ss_daily_streak'), null); if (p && p.date === todayKey) dSt = p; } catch {}
        dSt.count += 1;
        if (dSt.count >= 3 && !dSt.claimed) {
          dSt.claimed = true;
          points += 150;
          showToast(currentLang === 'en' ? '🔥 Daily Streak 3/3! +150 ✨' : '🔥 Серия дня 3/3! Бонус +150 ✨');
        }
        try { localStorage.setItem('ss_daily_streak', JSON.stringify(dSt)); } catch {}
      } catch {}
      saveState();
      syncLeaderboard();
      updateAllUI();
      showToast(`${isFirst ? (currentLang === 'en' ? '🌟 Discovery! ' : '🌟 Открытие! ') : '📸 '}${obj.name[currentLang]} (${q}%) +${earned} ✨`);
      if (obj.isCluster) markQuestDone('q_cluster');
      if (typeof unlockAchievement === 'function') {
        unlockAchievement('ach_first');
        if (obj.id === 'moon' && q >= 85) unlockAchievement('ach_moon');
        if (obj.id === 'saturn' && getMagnification() >= 60) unlockAchievement('ach_saturn');
        if (obj.id === 'jupiter' && q >= 80) unlockAchievement('ach_jupiter');
        if (obj.id === 'iss') unlockAchievement('ach_iss');
        if (obj.id === 'comet') unlockAchievement('ach_comet');
        if (activeEclipse) unlockAchievement('ach_eclipse');
        if (fObj.id !== 'none') unlockAchievement('ach_filter');
        if (Object.keys(atlas).length >= 15) unlockAchievement('ach_atlas15');
      }
      const curH = getCurrentSkyTimeHours();
      if ((curH >= 5.0 && curH <= 8.0) || (curH >= 17.5 && curH <= 20.5)) markQuestDone('q_twilight');
      if (!obj.isNebula && !obj.isGalaxy && !obj.isCluster && !obj.isBlackHole && obj.id !== 'moon' && getMagnification() >= 60) markQuestDone('q_planet60');
    }
    document.getElementById('capturePhotoBtn').addEventListener('click', performCaptureShot);

    let isSwappingOptic = false;
    let _sharedAudioCtx = null;
    function getAudioCtx() {
      if (!_sharedAudioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) _sharedAudioCtx = new AC();
      }
      if (_sharedAudioCtx && _sharedAudioCtx.state === 'suspended') {
        _sharedAudioCtx.resume().catch(() => {});
      }
      return _sharedAudioCtx;
    }
    function triggerHaptic(kind = 'light') {
      if (!hapticEnabled) return;
      try {
        const hf = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback;
        if (hf) {
          if (kind === 'success') hf.notificationOccurred('success');
          else hf.impactOccurred(kind === 'medium' ? 'medium' : 'light');
          return;
        }
        if (navigator.vibrate) navigator.vibrate(kind === 'success' ? [12, 22, 16] : 10);
      } catch {}
    }
    function playMechClick(freq = 280, dur = 0.045) {
      if (dur <= 0.06) triggerHaptic('light');
      if (!soundEnabled) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + dur);
      } catch {}
    }
    function playShutterSound() {
      triggerHaptic('success');
      if (!soundEnabled) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const len = Math.floor(ctx.sampleRate * 0.065);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = i < len * 0.3 ? Math.exp(-i / (len * 0.12)) : Math.exp(-(i - len * 0.3) / (len * 0.16)) * 0.65;
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 1850;
        const g = ctx.createGain();
        g.gain.value = 0.22;
        src.connect(filt); filt.connect(g); g.connect(ctx.destination);
        src.start();
      } catch {}
    }
    function playChimeSound() {
      if (!soundEnabled) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        [587.33, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          const t0 = ctx.currentTime + idx * 0.08;
          osc.frequency.setValueAtTime(freq, t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.08, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(t0); osc.stop(t0 + 0.25);
        });
      } catch {}
    }
    let _motorOsc = null, _motorGain = null, _ambGain = null, _ambNode = null, _ambLoc = '';
    function updateMotorAndAmbientAudio() {
      if (!soundEnabled || document.hidden) {
        if (_motorGain && _sharedAudioCtx) { try { _motorGain.gain.setTargetAtTime(0.0001, _sharedAudioCtx.currentTime, 0.05); } catch {} }
        if (_ambGain && _sharedAudioCtx) { try { _ambGain.gain.setTargetAtTime(0.0001, _sharedAudioCtx.currentTime, 0.15); } catch {} }
        return;
      }
      if (!_sharedAudioCtx || _sharedAudioCtx.state !== 'running') return;
      const ctx = _sharedAudioCtx;
      // GoTo stepper hum
      try {
        if (isGoToSlewing) {
          if (!_motorOsc) {
            _motorOsc = ctx.createOscillator();
            _motorGain = ctx.createGain();
            _motorOsc.type = 'sawtooth';
            _motorOsc.frequency.value = 112;
            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.value = 340;
            _motorGain.gain.value = 0.0001;
            _motorOsc.connect(lpf); lpf.connect(_motorGain); _motorGain.connect(ctx.destination);
            _motorOsc.start();
          }
          _motorGain.gain.setTargetAtTime(0.028, ctx.currentTime, 0.08);
        } else if (_motorGain) {
          _motorGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        }
      } catch {}
      // Subtle ambient night breeze (meadow / mountain / balcony; silent in orbit)
      try {
        const locId = (typeof equippedLocation === 'string') ? equippedLocation : 'balcony';
        const targetAmb = (locId === 'orbit') ? 0.0001 : (locId === 'balcony' ? 0.012 : 0.018);
        if (!_ambNode) {
          const bufLen = ctx.sampleRate * 2;
          const nBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const ch = nBuf.getChannelData(0);
          let last = 0;
          for (let i = 0; i < bufLen; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            ch[i] = last * 1.8;
          }
          _ambNode = ctx.createBufferSource();
          _ambNode.buffer = nBuf;
          _ambNode.loop = true;
          const bq = ctx.createBiquadFilter();
          bq.type = 'lowpass';
          bq.frequency.value = 380;
          _ambGain = ctx.createGain();
          _ambGain.gain.value = 0.0001;
          _ambNode.connect(bq); bq.connect(_ambGain); _ambGain.connect(ctx.destination);
          _ambNode.start();
        }
        if (_ambLoc !== locId) _ambLoc = locId;
        _ambGain.gain.setTargetAtTime(targetAmb, ctx.currentTime, 0.35);
      } catch {}
    }

    function playOpticSwapAnim(oldLabel, newLabel, showBarlow, captionText, onDone) {
      if (isSwappingOptic) return;
      isSwappingOptic = true;
      playMechClick(220, 0.045);

      const wasNaked = nakedEyeMode;
      window._3dSwapViewing = true;
      if (scopeRig) scopeRig.visible = true;
      const mask = document.getElementById('eyepieceMask');
      if (mask && !wasNaked) mask.classList.add('naked-eye');

      const startFov = camera.fov;
      if (!wasNaked) {
        animateEyeTransition(startFov, 44, new THREE.Vector3(0.18, -0.15, -0.55));
      }

      ep3DSwapAnim = { phase: 'out', start: Date.now(), dur: 320 };
      setTimeout(() => syncLeaderboard(true), 2000);
    setTimeout(() => {
        onDone();
        build3DTelescopeModel();
        playMechClick(440, 0.055);
        ep3DSwapAnim = { phase: 'in', start: Date.now(), dur: 340 };

        setTimeout(() => {
          ep3DSwapAnim = null;
          window._3dSwapViewing = false;
          if (!wasNaked && mask) mask.classList.remove('naked-eye');
          const mag = getMagnification();
          const backFov = wasNaked ? 58 : Math.max(getMinScopeFov(), Math.min(48, 82 / Math.max(1, mag)));
          if (!wasNaked) {
            animateEyeTransition(camera.fov, backFov, new THREE.Vector3(0, 0, 0));
          }
          focusVal = Math.max(5, Math.min(95, focusVal + (Math.random() > 0.5 ? 7 : -7)));
          const fSlider = document.getElementById('focusSlider');
          if (fSlider) fSlider.value = focusVal;
          document.getElementById('focuserLabel').innerHTML = formatAsIcons(`🎯 ${currentLang === 'en' ? 'Focus' : 'Фокус'}: ${focusVal}%`);
          isSwappingOptic = false;
          updateAllUI();
        }, 360);
      }, 340);
    }

    function renderQuickFilterBar() {
      const qf = document.getElementById('quickFilterBar');
      if (!qf || typeof ASTRO_FILTERS === 'undefined') return;
      const ownedF = ASTRO_FILTERS.filter(f => isFilterOwned(f.id));
      if (ownedF.length <= 1) { qf.style.display = 'none'; return; }
      qf.style.display = 'flex';
      const curF = getFilter().id;
      qf.innerHTML = ownedF.map(f => `<button class="qf-pill${curF === f.id ? ' active' : ''}" data-qfilter="${f.id}">${f.id === 'none' ? (currentLang === 'en' ? 'No filter' : 'Без фильтра') : (f.label[currentLang] || f.label.ru)}</button>`).join('');
      qf.querySelectorAll('[data-qfilter]').forEach(b => {
        b.addEventListener('click', () => {
          if (window._bypassJustEnded) { window._bypassJustEnded = false; return; }
          equippedFilter = b.dataset.qfilter;
          triggerHaptic('light');
          saveState();
          updateAllUI();
        });
        if (b.dataset.qfilter === curF && curF !== 'none') {
          let holdTimer = null;
          const startHold = () => {
            holdTimer = setTimeout(() => {
              window._bypassFilterPreview = true;
              window._bypassJustEnded = true;
              updateScopeHUD();
              showToast(currentLang === 'en' ? '👁️ Filter bypassed (release to restore)' : '👁️ Предпросмотр без фильтра', 1200);
            }, 260);
          };
          const endHold = () => {
            if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
            if (window._bypassFilterPreview) {
              window._bypassFilterPreview = false;
              updateScopeHUD();
            }
          };
          b.addEventListener('pointerdown', startHold);
          b.addEventListener('pointerup', endHold);
          b.addEventListener('pointerleave', endHold);
          b.addEventListener('pointercancel', endHold);
        }
      });
    }
    function renderEyepieceBar() {
      renderQuickFilterBar();
      const bar = document.getElementById('eyepieceBar');
      const curTier = getScope().tier || 1;
      bar.innerHTML = formatAsIcons(EYEPIECES.filter(e => !e.isBarlow && !e.isFilter && !e.isGear && (!e.adminOnly || isOwnerAdmin())).map(ep => {
        const owned = ownedOptics.includes(ep.id);
        const tierOk = curTier >= (ep.minTier || 1);
        const active = equippedEp === ep.id && tierOk;
        const locked = !owned || !tierOk;
        return `<button class="ep-btn ${active ? 'active' : ''} ${locked ? 'locked' : ''}" data-ep="${ep.id}">${ep.label}${locked ? ' 🔒' : ''}</button>`;
      }).join(''));
      bar.querySelectorAll('[data-ep]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.ep;
          const epObj = EYEPIECES.find(e => e.id === id);
          const reqTier = (epObj && epObj.minTier) || 1;
          if ((getScope().tier || 1) < reqTier) {
            return showToast(currentLang === 'en' ? `🔒 ${epObj.label} requires a larger telescope (Tier ${reqTier}+)` : `🔒 ${epObj.label} только для мощных телескопов (${reqTier >= 6 ? 'от Добсон 600 / RC 800' : 'от Астрограф 350+'})`);
          }
          if (!ownedOptics.includes(id)) return showToast(currentLang === 'en' ? '🔒 Buy this eyepiece in Optics' : '🔒 Купи этот окуляр в «Оптике»');
          if (isSwappingOptic || (equippedEp === id && !finderMode)) return;
          const oldLbl = getEp().label;
          const newLbl = (EYEPIECES.find(e => e.id === id) || {}).label || id;
          const cap = currentLang === 'en' ? `Swapping ${oldLbl} → ${newLbl}` : `Меняем ${oldLbl} → ${newLbl}`;
          playOpticSwapAnim(oldLbl, newLbl, getBarlowFactor() > 1, cap, () => {
            equippedEp = id; finderMode = false;
            saveState();
            updateAllUI();
          });
        });
      });

      const bBtn = document.getElementById('toggleBarlowBtn');
      const ownedBarlows = EYEPIECES.filter(e => e.isBarlow && ownedOptics.includes(e.id));
      const bf = getBarlowFactor();
      bBtn.classList.toggle('active', bf > 1);
      if (ownedBarlows.length === 0) {
        bBtn.innerHTML = formatAsIcons(currentLang === 'en' ? '🔒 Barlow' : '🔒 Барлоу');
      } else if (bf > 1) {
        bBtn.textContent = currentLang === 'en' ? `${bf}x Barlow: ON` : `${bf}x Барлоу: ВКЛ`;
      } else {
        bBtn.textContent = currentLang === 'en' ? 'Barlow: OFF' : 'Барлоу: ВЫКЛ';
      }
      const vBtn = document.getElementById('toggleVideoEpBtn');
      if (vBtn) {
        const ownV = ownedOptics.includes('videocam');
        vBtn.classList.toggle('active', ownV && videoCamActive);
        vBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? (ownV ? (videoCamActive ? '📹 CMOS Cam: ON' : '📹 CMOS Cam: OFF') : '🔒 CMOS Cam')
          : (ownV ? (videoCamActive ? '📹 Видео-окуляр: ВКЛ' : '📹 Видео-окуляр: ВЫКЛ') : '🔒 Видео-окуляр'));
      }
      const gBtn = document.getElementById('openGoToBtn');
      if (gBtn) {
        const ownG = ownedOptics.includes('goto_mount');
        const actG = typeof isGotoActive === 'function' ? isGotoActive() : ownG;
        gBtn.classList.toggle('active', actG);
        gBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? (actG ? '🎯 GoTo Slewing' : (ownG ? '🔒 GoTo (130mm+)' : '🔒 GoTo Slewing'))
          : (actG ? '🎯 Автонаводка GoTo' : (ownG ? '🔒 GoTo (от 130мм)' : '🔒 Автонаводка GoTo')));
      }
    }

    let shopFilterCat = 'all';
    function renderShop() {
      const el = document.getElementById('shopContent');
      const adSt = getAdLimitState();
      const adBtnLabel = adSt.remaining <= 0 ? (currentLang === 'en' ? 'Limit 5/5' : 'Лимит 5/5') : (adSt.cdLeft > 0 ? fmtAdCd(adSt.cdLeft) : '+1 500 ✨');
      const adShopHtml = isRewardAdReady() ? `
        <div class="card item-row" style="border-color:rgba(250,204,21,0.45);background:linear-gradient(135deg,rgba(234,179,8,0.12),rgba(15,23,42,0.88));margin-bottom:10px;">
          <div>
            <div style="font-weight:900;font-size:13px;color:#fde047;">${currentLang === 'en' ? '🎬 Watch Ad Bonus' : '🎬 Бонус за просмотр рекламы'}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">+1 500 ✨ • ${currentLang === 'en' ? `Remaining today: ${adSt.remaining}/5 (5m cd)` : `Осталось сегодня: ${adSt.remaining}/5 (кд 5 мин)`}</div>
          </div>
          <button class="buy-btn" id="watchShopAdBtn" ${!adSt.canWatch ? 'disabled' : ''}>${adBtnLabel}</button>
        </div>
      ` : '';
      const maxTripodTier = getMaxTripodTier();
      const trHtml = TRIPODS.map(tr => {
        const owned = ownedTripods.includes(tr.id);
        const eq = equippedTripod === tr.id;
        const btn = eq
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Equipped' : 'Выбран'}</button>`
          : owned
            ? `<button class="buy-btn" data-eqtripod="${tr.id}">${currentLang === 'en' ? 'Equip' : 'Выбрать'}</button>`
            : `<button class="buy-btn" data-buytripod="${tr.id}" ${points < tr.cost ? 'disabled' : ''}>${tr.cost.toLocaleString('ru-RU')} ✨</button>`;
        const border = tr.full360 ? 'border-color:rgba(56,189,248,0.5);background:linear-gradient(135deg,rgba(14,165,233,0.12),rgba(15,23,42,0.88));' : '';
        return `<div class="card item-row" style="${border}"><div><div style="font-weight:800;font-size:13px;">🦾 ${tr.name[currentLang]}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${tr.desc[currentLang]}</div></div>${btn}</div>`;
      }).join('');

      const scHtml = TELESCOPES.filter(s => !s.adminOnly || isOwnerAdmin()).map(s => {
        const owned = ownedScopes.includes(s.id);
        const eq = equippedScope === s.id;
        const reqTripod = TRIPODS.find(t => t.tier === s.tier) || TRIPODS[0];
        const tripodOk = s.adminOnly || maxTripodTier >= s.tier;
        const btn = eq
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Equipped' : 'Выбрано'}</button>`
          : owned
            ? `<button class="buy-btn" data-eqscope="${s.id}">${currentLang === 'en' ? 'Equip' : 'Выбрать'}</button>`
            : !tripodOk
              ? `<button class="buy-btn" disabled>🔒 ${currentLang === 'en' ? 'Mount' : 'Штатив'} T${s.tier}</button>`
              : `<button class="buy-btn" data-buyscope="${s.id}" ${points < s.cost ? 'disabled' : ''}>${s.cost.toLocaleString('ru-RU')} ✨</button>`;
        const reqNote = (!owned && !tripodOk) ? `<div style="font-size:10.5px;color:#fca5a5;margin-top:3px;">🔒 ${currentLang === 'en' ? 'Requires' : 'Требуется'}: ${reqTripod.name[currentLang]}</div>` : '';
        const admStyle = s.adminOnly ? 'border-color:rgba(168,85,247,0.55);background:linear-gradient(135deg,rgba(147,51,234,0.16),rgba(15,23,42,0.9));' : '';
        const apPct = Math.min(100, Math.round((s.aperture / 800) * 100));
        const flPct = Math.min(100, Math.round((s.focal / 3200) * 100));
        const barsHtml = `<div class="stat-bars"><div class="stat-bar-item">D ${s.aperture}mm<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${apPct}%"></div></div></div><div class="stat-bar-item">F ${s.focal}mm<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${flPct}%;background:linear-gradient(90deg,#818cf8,#f472b6)"></div></div></div></div>`;
        const cmpSel = (window._cmpScopeIds || []).includes(s.id);
        const cmpBtn = `<button class="q-btn" data-cmpscope="${s.id}" style="padding:3px 7px;font-size:10px;margin-top:4px;${cmpSel ? 'border-color:#38bdf8;color:#7dd3fc;' : ''}" title="Сравнить">⚖️</button>`;
        return `<div class="card item-row" style="${admStyle}"><div><div style="font-weight:800;font-size:13px;">🔭 ${s.name[currentLang]}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${s.desc[currentLang]}</div>${barsHtml}${reqNote}</div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;">${btn}${cmpBtn}</div></div>`;
      }).join('');

      const maxOwnedTier = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
      const fwHtml = (typeof ASTRO_FILTERS !== 'undefined' ? ASTRO_FILTERS : []).map(fl => {
        const owned = isFilterOwned(fl.id);
        const eq = getFilter().id === fl.id;
        const btn = eq
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Equipped' : 'Выбран'}</button>`
          : owned
            ? `<button class="buy-btn" data-eqfilter="${fl.id}">${currentLang === 'en' ? 'Equip' : 'Выбрать'}</button>`
            : `<button class="buy-btn" data-buyfilter="${fl.id}" ${points < fl.cost ? 'disabled' : ''}>${fl.cost.toLocaleString('ru-RU')} ✨</button>`;
        return `<div class="card item-row"><div><div style="font-weight:800;font-size:13px;">${asIco(fl.icon || 'filter', 15)} ${fl.label[currentLang] || fl.label.ru}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${fl.desc[currentLang] || fl.desc.ru}</div></div>${btn}</div>`;
      }).join('');
      const opHtml = EYEPIECES.filter(e => (e.cost > 0 || (e.adminOnly && isOwnerAdmin())) && !e.isGear && !e.isFilter).map(op => {
        const owned = ownedOptics.includes(op.id);
        const reqTier = op.minTier || 1;
        const tierOk = maxOwnedTier >= reqTier;
        const btn = owned
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Owned' : 'Куплено'}</button>`
          : !tierOk
            ? `<button class="buy-btn" disabled>🔒 Tier ${reqTier}+</button>`
            : `<button class="buy-btn" data-buyop="${op.id}" ${points < op.cost ? 'disabled' : ''}>${op.cost} ✨</button>`;
        const tierNote = currentLang === 'en' ? (reqTier >= 6 ? ' • Tier 6+ only (Dobson 600 / RC 800)' : reqTier >= 5 ? ' • Tier 5+ only (Astrograph 350+)' : '') : (reqTier >= 6 ? ' • Только для Tier 6 (Добсон 600 / RC 800)' : reqTier >= 5 ? ' • Только для Tier 5+ (от Астрограф 350)' : '');
        const desc = currentLang === 'en' ? (op.isBarlow ? `${op.factor}x magnification for any eyepiece` : op.isFilter ? '+35% reward for nebulae & galaxies' : (op.focal >= 40 ? `Wide-field ${op.label} — wider sky view${tierNote}` : `Focal ${op.label} — higher zoom${tierNote}`)) : (op.isBarlow ? `${op.factor}x увеличение к любому окуляру` : op.isFilter ? '+35% к награде за туманности и галактики' : (op.focal >= 40 ? `Широкоугольный ${op.label} — широкий обзор неба${tierNote}` : `Фокусное ${op.label} — больше зум`));
        const admOpStyle = op.adminOnly ? 'border-color:rgba(168,85,247,0.55);background:linear-gradient(135deg,rgba(147,51,234,0.16),rgba(15,23,42,0.9));' : '';
        return `<div class="card item-row" style="${admOpStyle}"><div><div style="font-weight:800;font-size:13px;">${asIco(op.icon || 'eyepiece', 15)} ${op.label}${op.adminOnly ? ' [Admin]' : ''}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${desc}</div></div>${btn}</div>`;
      }).join('');

      const locHtml = LOCATIONS.filter(loc => !loc.adminOnly || isOwnerAdmin()).map(loc => {
        const owned = ownedLocations.includes(loc.id);
        const eq = equippedLocation === loc.id;
        const btn = eq
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Active' : 'Выбрано'}</button>`
          : owned
            ? `<button class="buy-btn" data-eqloc="${loc.id}">${currentLang === 'en' ? 'Travel' : 'Перейти'}</button>`
            : `<button class="buy-btn" data-buyloc="${loc.id}" ${points < loc.cost ? 'disabled' : ''}>${loc.cost} ✨</button>`;
        const admLocStyle = loc.adminOnly ? 'border-color:rgba(168,85,247,0.55);background:linear-gradient(135deg,rgba(147,51,234,0.16),rgba(15,23,42,0.9));' : '';
        return `<div class="card item-row" style="${admLocStyle}"><div><div style="font-weight:800;font-size:13px;">📍 ${loc.name[currentLang]}${loc.adminOnly ? ' [Admin]' : ''}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${loc.desc[currentLang]}</div></div>${btn}</div>`;
      }).join('');

      const shTabs = currentLang === 'en'
        ? [['all','All'],['scopes','🔭 Scopes'],['tripods','🦾 Mounts'],['eyepieces','🔍 Optics'],['gear','💻 AstroGear'],['locations','🌍 Sites']]
        : currentLang === 'ua'
        ? [['all','Все'],['scopes','🔭 Телескопи'],['tripods','🦾 Штативи'],['eyepieces','🔍 Окуляри'],['gear','💻 Автоматика'],['locations','🌍 Локації']]
        : [['all','Все'],['scopes','🔭 Телескопы'],['tripods','🦾 Штативы'],['eyepieces','🔍 Окуляры'],['gear','💻 Автоматика'],['locations','🌍 Локации']];
      const tabsHtml = `<div class="shop-tabs">${shTabs.map(([id, lbl]) => `<button class="shop-tab-btn${shopFilterCat === id ? ' active' : ''}" data-shoptab="${id}">${lbl}</button>`).join('')}</div>`;
      const showSec = (c) => shopFilterCat === 'all' || shopFilterCat === c;
      const gearHtml = EYEPIECES.filter(e => e.isGear).map(op => {
        const owned = ownedOptics.includes(op.id);
        const btn = owned ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Owned' : 'Куплено'}</button>` : `<button class="buy-btn" data-buyop="${op.id}" ${points < op.cost ? 'disabled' : ''}>${op.cost} ✨</button>`;
        const opLbl = (op.labelI18n && op.labelI18n[currentLang]) || op.label;
        const opDesc = (op.desc && typeof op.desc === 'object') ? (op.desc[currentLang] || op.desc.en || op.desc.ru) : op.desc;
        return `<div class="card item-row"><div><div style="font-weight:800;font-size:13px;">${asIco(op.icon || 'eyepiece', 15)} ${opLbl}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${opDesc}</div></div>${btn}</div>`;
      }).join('');
      const shT = currentLang === 'en' ? ['🦾 Tripods & Mounts', '🔭 Telescopes', '🔍 Eyepieces & Filters', '💻 Astrophotography & Automation (CMOS, Laptop, GoTo)', '🌍 Observation Sites'] : ['🦾 Штативы и монтировки', '🔭 Телескопы', '🔍 Окуляры и фильтры', '💻 Астрофото и автоматика (CMOS, Ноутбук, GoTo)', '🌍 Локации наблюдения'];
      const secParts = [
        adShopHtml,
        tabsHtml,
        showSec('tripods') ? `<div style="font-weight:900;font-size:13px;margin-bottom:7px;color:#38bdf8;">${shT[0]}</div>${trHtml}` : '',
        showSec('scopes') ? `<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#7dd3fc;">${shT[1]}</div>${scHtml}` : '',
        showSec('eyepieces') ? `<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#fde047;">${shT[2]}</div>${opHtml}<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#34d399;">${currentLang === 'en' ? '🎨 Filter Wheel' : currentLang === 'ua' ? '🎨 Колесо фільтрів' : '🎨 Колесо астрофильтров'}</div>${fwHtml}` : '',
        showSec('gear') ? `<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#f472b6;">${shT[3]}</div>${gearHtml}` : '',
        showSec('locations') ? `<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#4ade80;">${shT[4]}</div>${locHtml}` : ''
      ].join('');
      el.innerHTML = formatAsIcons(secParts);
      el.querySelectorAll('[data-cmpscope]').forEach(cb => cb.addEventListener('click', () => {
        const sid = cb.dataset.cmpscope;
        window._cmpScopeIds = window._cmpScopeIds || [];
        if (window._cmpScopeIds.includes(sid)) {
          window._cmpScopeIds = window._cmpScopeIds.filter(x => x !== sid);
        } else {
          window._cmpScopeIds.push(sid);
        }
        if (window._cmpScopeIds.length >= 2) {
          const s1 = TELESCOPES.find(x => x.id === window._cmpScopeIds[0]);
          const s2 = TELESCOPES.find(x => x.id === window._cmpScopeIds[1]);
          window._cmpScopeIds = [];
          if (s1 && s2) {
            const m1 = getMaxUsefulMag(s1), m2 = getMaxUsefulMag(s2);
            document.getElementById('compareBody').innerHTML = `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div style="padding:8px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.28);">
                  <div style="font-weight:900;color:#7dd3fc;">${s1.name[currentLang]}</div>
                  <div style="margin-top:5px;">D: <b>${s1.aperture} мм</b></div>
                  <div>F: <b>${s1.focal} мм</b></div>
                  <div>Макс. зум: <b>${m1}×</b></div>
                  <div>Tier: <b>${s1.tier}</b></div>
                  <div>Цена: <b>${s1.cost.toLocaleString('ru-RU')} ✨</b></div>
                </div>
                <div style="padding:8px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(168,85,247,0.32);">
                  <div style="font-weight:900;color:#d8b4fe;">${s2.name[currentLang]}</div>
                  <div style="margin-top:5px;">D: <b>${s2.aperture} мм</b></div>
                  <div>F: <b>${s2.focal} мм</b></div>
                  <div>Макс. зум: <b>${m2}×</b></div>
                  <div>Tier: <b>${s2.tier}</b></div>
                  <div>Цена: <b>${s2.cost.toLocaleString('ru-RU')} ✨</b></div>
                </div>
              </div>`;
            document.getElementById('compareModal').classList.add('open');
          }
        } else {
          showToast(currentLang === 'en' ? '⚖️ Pick a 2nd telescope to compare' : '⚖️ Выбери 2-й телескоп для сравнения');
        }
        renderShop();
      }));
      el.querySelectorAll('[data-shoptab]').forEach(tb => tb.addEventListener('click', () => {
        shopFilterCat = tb.dataset.shoptab;
        triggerHaptic('light');
        renderShop();
      }));

      const shopAdBtn = document.getElementById('watchShopAdBtn');
      if (shopAdBtn) {
        shopAdBtn.addEventListener('click', () => {
          showRewardedAd(() => {
            points += 1500;
            saveState();
            syncLeaderboard();
            updateAllUI();
            triggerHaptic('success');
            showToast(currentLang === 'en' ? '🎬 Reward claimed: +1 500 ✨!' : '🎬 Награда получена: +1 500 ✨!');
          });
        });
      }
      el.querySelectorAll('[data-buytripod]').forEach(b => b.addEventListener('click', () => {
        const tr = TRIPODS.find(x => x.id === b.dataset.buytripod);
        if (!tr || points < tr.cost) return;
        points -= tr.cost;
        if (!ownedTripods.includes(tr.id)) ownedTripods.push(tr.id);
        equippedTripod = tr.id;
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `🦾 Bought mount: ${tr.name[currentLang]}` : `🦾 Куплен штатив: ${tr.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqtripod]').forEach(b => b.addEventListener('click', () => {
        equippedTripod = b.dataset.eqtripod;
        scopeAlt = clampScopeAlt(scopeAlt);
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `🦾 Equipped: ${getTripod().name[currentLang]}` : `🦾 Установлен: ${getTripod().name[currentLang]}`);
      }));
      el.querySelectorAll('[data-buyscope]').forEach(b => b.addEventListener('click', () => {
        const s = TELESCOPES.find(x => x.id === b.dataset.buyscope);
        if (!s || (s.adminOnly && !isOwnerAdmin())) return;
        if (!s.adminOnly && getMaxTripodTier() < s.tier) {
          const reqTr = TRIPODS.find(t => t.tier === s.tier);
          return showToast(currentLang === 'en' ? `🔒 Buy mount first: ${reqTr ? reqTr.name[currentLang] : 'Tier ' + s.tier}` : `🔒 Сначала купи штатив: ${reqTr ? reqTr.name[currentLang] : 'Tier ' + s.tier}`);
        }
        if (points < s.cost) return;
        points -= s.cost;
        ownedScopes.push(s.id);
        equippedScope = s.id;
        if (s.tier >= 5 && typeof unlockAchievement === 'function') unlockAchievement('ach_tier5');
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `🔭 Purchased: ${s.name[currentLang]}` : `🔭 Куплено: ${s.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqscope]').forEach(b => b.addEventListener('click', () => {
        equippedScope = b.dataset.eqscope;
        const curEpObj = getEp();
        if ((getScope().tier || 1) < (curEpObj.minTier || 1)) {
          equippedEp = 'ep25';
          showToast(currentLang === 'en' ? `ℹ️ ${curEpObj.label} incompatible with this scope — switched to 25mm` : `ℹ️ ${curEpObj.label} не подходит к этому телескопу — выбран 25mm`);
        }
        saveState(); updateAllUI();
      }));
      el.querySelectorAll('[data-buyloc]').forEach(b => b.addEventListener('click', () => {
        const loc = LOCATIONS.find(x => x.id === b.dataset.buyloc);
        if (!loc || points < loc.cost) return;
        points -= loc.cost;
        ownedLocations.push(loc.id);
        equippedLocation = loc.id;
        if (loc.id === 'orbit' && typeof unlockAchievement === 'function') unlockAchievement('ach_l2');
        buildEnvironment();
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `📍 Site unlocked: ${loc.name[currentLang]}` : `📍 Локация: ${loc.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqloc]').forEach(b => b.addEventListener('click', () => {
        equippedLocation = b.dataset.eqloc;
        if (equippedLocation === 'orbit' && typeof unlockAchievement === 'function') unlockAchievement('ach_l2');
        buildEnvironment();
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `📍 Travelled to: ${getLocation().name[currentLang]}` : `📍 Перемещено: ${getLocation().name[currentLang]}`);
      }));
      el.querySelectorAll('[data-buyfilter]').forEach(b => b.addEventListener('click', () => {
        const fl = ASTRO_FILTERS.find(x => x.id === b.dataset.buyfilter);
        if (!fl || points < fl.cost) return;
        points -= fl.cost;
        if (!ownedOptics.includes(fl.id)) ownedOptics.push(fl.id);
        equippedFilter = fl.id;
        playMechClick(320, 0.05);
        saveState(); updateAllUI();
        showToast((currentLang === 'en' ? '🎨 Equipped: ' : '🎨 Установлен фильтр: ') + (fl.label[currentLang] || fl.label.ru));
      }));
      el.querySelectorAll('[data-eqfilter]').forEach(b => b.addEventListener('click', () => {
        equippedFilter = b.dataset.eqfilter;
        playMechClick(300, 0.045);
        saveState(); updateAllUI();
        const fl = getFilter();
        showToast((currentLang === 'en' ? '🎨 Filter: ' : '🎨 Фильтр: ') + (fl.label[currentLang] || fl.label.ru));
      }));
      el.querySelectorAll('[data-buyop]').forEach(b => b.addEventListener('click', () => {
        const op = EYEPIECES.find(x => x.id === b.dataset.buyop);
        if (!op || points < op.cost) return;
        const reqT = op.minTier || 1;
        const maxT = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
        if (maxT < reqT) return showToast(currentLang === 'en' ? `🔒 Requires Tier ${reqT}+ telescope` : `🔒 Нужен телескоп Tier ${reqT}+`);
        points -= op.cost;
        ownedOptics.push(op.id);
        if (op.isFilter) uhcActive = true;
        if (op.id === 'videocam') videoCamActive = true;
        saveState(); updateAllUI();
        showToast(currentLang === 'en' ? `🔍 Purchased: ${(op.labelI18n && op.labelI18n.en) || op.label}` : `🔍 Куплено: ${op.label}`);
      }));
    }

    function renderAtlas() {
      const el = document.getElementById('atlasContent');
      const found = Object.keys(atlas).length;
      const questsHtml = `<div class="card" style="border-color:rgba(250,204,21,0.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><span style="font-weight:900;font-size:13px;color:#fde68a;">${currentLang === 'en' ? '📋 Daily Quests' : '📋 Ежедневные задания'}</span><button class="q-btn" id="openAchAtlasBtn" style="padding:4px 9px;font-size:11px;border-color:rgba(244,114,182,0.5);color:#f9a8d4;">🏅 ${Object.keys(unlockedAch || {}).length}/${typeof ACHIEVEMENTS !== "undefined" ? ACHIEVEMENTS.length : 15}</button></div>` +
        DAILY_QUEST_POOL.map(q => {
          const st = questProgress[q.id] || {};
          const btnHtml = st.claimed
            ? `<span style="font-size:11px;color:#4ade80;font-weight:800;">${currentLang === 'en' ? '✅ Claimed' : '✅ Получено'}</span>`
            : st.done
            ? `<button class="q-btn" data-claim-quest="${q.id}" style="padding:4px 9px;font-size:11px;border-color:#facc15;color:#fde047;">🎁 +${q.reward} ✨</button>`
            : `<span style="font-size:11px;color:#94a3b8;">+${q.reward} ✨</span>`;
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06);">
            <span style="font-size:11.5px;color:${st.done ? '#e2e8f0' : '#94a3b8'};">${st.done ? asIco('check', 13) + ' ' : '<svg class="as-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg> '}${q.title[currentLang]}</span>
            ${btnHtml}
          </div>`;
        }).join('') + `</div>`;
      const renderAlbumCards = (items) => items.map((p, idx) => `<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.1);border-radius:10px;overflow:hidden;">
              <img src="${p.img}" data-poster-idx="${idx}" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#020617;cursor:pointer;" title="Астропостер" />
              <div style="padding:6px 7px;">
                <div style="font-weight:800;font-size:11px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
                <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${p.mag}× • ${p.q}%</div>
                <div style="display:flex;gap:4px;margin-top:5px;">
                  <button class="q-btn" data-dl-photo="${idx}" style="flex:1;padding:3px 4px;font-size:10px;">${currentLang === 'en' ? '💾 Save' : '💾 Скачать'}</button>
                  <button class="q-btn" data-del-photo="${idx}" style="flex:0 0 auto;padding:3px 6px;font-size:10px;color:#fda4af;">🗑️</button>
                </div>
              </div>
            </div>`).join('');
      const recentPhotos = photoAlbum.slice(0, 2);
      const bestPick = CELESTIAL_OBJECTS
        .filter(o => o.reqTier <= getScope().tier && getObjectCoords(o).alt > 12)
        .sort((a, b) => ((atlas[a.id] ? 0 : 1000) + b.reward * 0.1 + getObjectCoords(b).alt) - ((atlas[b.id] ? 0 : 1000) + a.reward * 0.1 + getObjectCoords(a).alt))[0] || CELESTIAL_OBJECTS[0];
      const pickCoords = bestPick ? getObjectCoords(bestPick) : { az: 0, alt: 0 };
      const obsDayHtml = bestPick ? `<div class="card" style="border-color:rgba(250,204,21,0.35);background:linear-gradient(135deg,rgba(234,179,8,0.08),rgba(15,23,42,0.85));display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div>
          <div style="font-weight:900;font-size:12px;color:#fde047;">🌟 ${currentLang === 'en' ? 'Target of the Night' : 'Наблюдение дня'}</div>
          <div style="font-size:11.5px;color:#f8fafc;margin-top:2px;"><b>${bestPick.name[currentLang]}</b> • Alt ${pickCoords.alt.toFixed(0)}°</div>
        </div>
        <button class="q-btn" data-compass-id="${bestPick.id}" style="padding:5px 9px;font-size:11px;white-space:nowrap;">🧭 В компас</button>
      </div>` : '';
      const _tKey = new Date().toISOString().slice(0, 10);
      let _dSt = { date: _tKey, count: 0, claimed: false };
      try { const p = safeJsonParse(localStorage.getItem('ss_daily_streak'), null); if (p && p.date === _tKey) _dSt = p; } catch {}
      const _stPct = Math.min(100, Math.round((_dSt.count / 3) * 100));
      const streakHtml = `<div style="margin-bottom:8px;padding:7px 10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(250,204,21,0.28);"><div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:#fde68a;margin-bottom:4px;"><span>${currentLang === 'en' ? `🔥 Daily Shot Streak: ${Math.min(3, _dSt.count)}/3` : `🔥 Серия дня: ${Math.min(3, _dSt.count)}/3 снимка`}</span><span>${_dSt.claimed ? '✅ +150 ✨' : '+150 ✨'}</span></div><div style="height:4px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;"><div style="height:100%;width:${_stPct}%;background:linear-gradient(90deg,#f59e0b,#4ade80);"></div></div></div>`;
      const albumHtml = obsDayHtml + streakHtml + `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-weight:900;font-size:13px;color:#7dd3fc;">${currentLang === 'en' ? `📸 Photo Album (${photoAlbum.length})` : `📸 Фотоальбом (${photoAlbum.length})`}</span>
          ${photoAlbum.length ? `<span style="font-size:10.5px;color:#94a3b8;">${currentLang === 'en' ? 'Latest 2' : '2 последних'}</span>` : ''}
        </div>` +
        (photoAlbum.length === 0
          ? `<div style="font-size:11.5px;color:#94a3b8;">${currentLang === 'en' ? 'Empty yet — capture a photo through the telescope or laptop!' : 'Пока пусто — сделайте снимок в телескопе или на ноутбуке!'}</div>`
          : `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">` + renderAlbumCards(recentPhotos) + `</div>` +
            (photoAlbum.length > 2 ? `<button class="q-btn" id="openFullAlbumBtn" style="width:100%;margin-top:8px;padding:7px;font-size:11.5px;color:#7dd3fc;border-color:rgba(56,189,248,0.35);">${currentLang === 'en' ? `🖼️ View All (${photoAlbum.length})` : `🖼️ Посмотреть все (${photoAlbum.length})`}</button>` : '')) + `</div>`;
      const catTabs = [
        { id: 'all', lbl: currentLang === 'en' ? '🌌 All' : '🌌 Все' },
        { id: 'planets', lbl: currentLang === 'en' ? '🪐 Planets' : '🪐 Планеты' },
        { id: 'deepsky', lbl: currentLang === 'en' ? '✨ Deep Sky' : '✨ Дип-скай' },
        { id: 'stars', lbl: currentLang === 'en' ? '⭐ Stars' : '⭐ Звёзды' },
        { id: 'special', lbl: currentLang === 'en' ? '🛰️ Special' : '🛰️ Особые' }
      ];
      const matchesCat = (o) => {
        if (atlasFilterCat === 'planets') return !o.isNebula && !o.isGalaxy && !o.isBlackHole && !o.isStarTarget && !o.isMoonTarget && o.id !== 'sun' && o.id !== 'iss';
        if (atlasFilterCat === 'deepsky') return !!(o.isNebula || o.isGalaxy || o.isBlackHole);
        if (atlasFilterCat === 'stars') return !!(o.isStarTarget || o.id === 'sun');
        if (atlasFilterCat === 'special') return !!(o.isMoonTarget || o.isExoplanetHost || o.isBlackHole || o.id === 'iss');
        return true;
      };
      const qStr = (atlasSearchQuery || '').trim().toLowerCase();
      const filteredObjs = CELESTIAL_OBJECTS.filter(o => matchesCat(o) && (!qStr || (o.name[currentLang] || '').toLowerCase().includes(qStr)));
      const filterBarHtml = `<div class="card" style="display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:13px;color:#7dd3fc;">
          <span>${currentLang === 'en' ? `🌌 Objects Discovered: ${found} / ${CELESTIAL_OBJECTS.length}` : `🌌 Открыто объектов: ${found} / ${CELESTIAL_OBJECTS.length}`}</span>
        </div>
        <input id="atlasSearchInput" type="text" value="${escHtml(atlasSearchQuery)}" placeholder="${currentLang === 'en' ? '🔍 Search object...' : '🔍 Поиск объекта...'}" style="width:100%;box-sizing:border-box;padding:6px 10px;border-radius:8px;border:1px solid rgba(56,189,248,0.3);background:rgba(2,6,23,0.75);color:#f8fafc;font-size:12px;outline:none;" />
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${catTabs.map(t => `<button class="q-btn" data-atlas-cat="${t.id}" style="padding:4px 8px;font-size:11px;${atlasFilterCat === t.id ? 'border-color:#38bdf8;background:rgba(56,189,248,0.2);color:#e0f2fe;' : ''}">${t.lbl}</button>`).join('')}
        </div>
      </div>`;
      el.innerHTML = formatAsIcons(questsHtml + albumHtml + filterBarHtml +
        filteredObjs.map(obj => {
          const rec = atlas[obj.id];
          const oc = getObjectCoords(obj);
          const isPinned = window._pinnedCompassId === obj.id;
          return `<div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div style="font-weight:800;font-size:13px;">${rec ? '✅' : '🔒'} ${obj.name[currentLang]}</div>
              <span style="font-size:11px;color:${rec ? '#4ade80' : '#94a3b8'};font-weight:800;">${rec ? `${currentLang === 'en' ? 'Focus' : 'Фокус'} ${rec.bestQ}%` : `Tier ${obj.reqTier}`}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:5px;gap:8px;">
              <span style="font-size:11.5px;color:#7dd3fc;font-weight:700;">🧭 Az ${oc.az.toFixed(1)}° • Alt ${oc.alt.toFixed(1)}°</span>
              <button class="q-btn" data-pin-compass="${obj.id}" style="padding:3px 8px;font-size:10.5px;${isPinned ? 'border-color:#38bdf8;color:#7dd3fc;' : ''}">${currentLang === 'en' ? (isPinned ? '📍 Pinned' : '🧭 Pin') : (isPinned ? '📍 В компасе' : '🧭 В компас')}</button>
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-top:5px;">${obj.fact[currentLang]}</div>
          </div>`;
        }).join(''));
      el.querySelectorAll('[data-atlas-cat]').forEach(b => {
        b.addEventListener('click', () => {
          atlasFilterCat = b.dataset.atlasCat;
          playMechClick(320, 0.03);
          renderAtlas();
        });
      });
      const sInp = document.getElementById('atlasSearchInput');
      if (sInp) {
        sInp.addEventListener('input', (e) => {
          atlasSearchQuery = e.target.value || '';
          const pos = e.target.selectionStart || atlasSearchQuery.length;
          renderAtlas();
          const ni = document.getElementById('atlasSearchInput');
          if (ni) { ni.focus(); ni.setSelectionRange(pos, pos); }
        });
      }
    }
    function renderFullAlbumModal() {
      const cnt = document.getElementById('fullAlbumCount');
      const grid = document.getElementById('fullAlbumGrid');
      if (cnt) cnt.textContent = String(photoAlbum.length);
      if (!grid) return;
      grid.innerHTML = photoAlbum.length
        ? photoAlbum.map((p, idx) => `<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.1);border-radius:10px;overflow:hidden;">
            <img src="${p.img}" data-poster-idx="${idx}" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#020617;cursor:pointer;" title="Астропостер" />
            <div style="padding:6px 7px;">
              <div style="font-weight:800;font-size:11px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
              <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${p.mag}× • ${p.q}%</div>
              <div style="display:flex;gap:4px;margin-top:5px;">
                <button class="q-btn" data-dl-photo="${idx}" style="flex:1;padding:3px 4px;font-size:10px;">💾 Скачать</button>
                <button class="q-btn" data-del-photo="${idx}" style="flex:0 0 auto;padding:3px 6px;font-size:10px;color:#fda4af;">🗑️</button>
              </div>
            </div>
          </div>`).join('')
        : '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;font-size:12px;padding:16px;">Альбом пуст</div>';
    }
    const _faModal = document.getElementById('fullAlbumModal');
    const _closeFaBtn = document.getElementById('closeFullAlbumBtn');
    if (_closeFaBtn && _faModal) _closeFaBtn.addEventListener('click', () => _faModal.classList.remove('open'));
    if (_faModal) _faModal.addEventListener('click', (e) => {
      if (e.target.id === 'fullAlbumModal') _faModal.classList.remove('open');
      const postP = e.target.closest('[data-poster-idx]');
      if (postP) {
        const idx = parseInt(postP.dataset.posterIdx, 10);
        if (!isNaN(idx) && typeof openAstroPoster === 'function') openAstroPoster(idx);
        return;
      }
      const delP = e.target.closest('[data-del-photo]');
      if (delP) {
        const idx = parseInt(delP.dataset.delPhoto, 10);
        if (!isNaN(idx)) { photoAlbum.splice(idx, 1); savePhotoAlbum(); renderFullAlbumModal(); renderAtlas(); }
        return;
      }
      const dlP = e.target.closest('[data-dl-photo]');
      if (dlP) {
        const idx = parseInt(dlP.dataset.dlPhoto, 10);
        const item = photoAlbum[idx];
        if (item && item.img) {
          const a = document.createElement('a'); a.href = item.img; a.download = `agentscope_${item.id}_${item.mag}x.jpg`; a.click();
          showToast(currentLang === 'en' ? '💾 Photo saved!' : '💾 Кадр сохранён!');
        }
      }
    });
    document.getElementById('atlasContent').addEventListener('click', (e) => {
      if (e.target.closest('#openFullAlbumBtn')) {
        renderFullAlbumModal();
        if (_faModal) _faModal.classList.add('open');
        return;
      }
      const postP = e.target.closest('[data-poster-idx]');
      if (postP) {
        const idx = parseInt(postP.dataset.posterIdx, 10);
        if (!isNaN(idx) && typeof openAstroPoster === 'function') openAstroPoster(idx);
        return;
      }
      const delP = e.target.closest('[data-del-photo]');
      if (delP) {
        const idx = parseInt(delP.dataset.delPhoto, 10);
        if (!isNaN(idx)) {
          photoAlbum.splice(idx, 1);
          savePhotoAlbum();
          renderAtlas();
        }
        return;
      }
      const dlP = e.target.closest('[data-dl-photo]');
      if (dlP) {
        const idx = parseInt(dlP.dataset.dlPhoto, 10);
        const item = photoAlbum[idx];
        if (item && item.img) {
          const a = document.createElement('a');
          a.href = item.img;
          a.download = `agentscope_${item.id}_${item.mag}x.jpg`;
          a.click();
          showToast('💾 Кадр сохранён!');
        }
        return;
      }
            const qBtn = e.target.closest('[data-claim-quest]');
      if (qBtn) {
        const qid = qBtn.dataset.claimQuest;
        const q = DAILY_QUEST_POOL.find(x => x.id === qid);
        if (q && questProgress[qid] && questProgress[qid].done && !questProgress[qid].claimed) {
          questProgress[qid].claimed = true;
          points += q.reward;
          triggerHaptic('success');
          saveState();
          updateAllUI();
          renderAtlas();
          showToast(currentLang === 'en' ? `🎁 Reward claimed: +${q.reward} ✨` : `🎁 Награда получена: +${q.reward} ✨`);
        }
        return;
      }
      const btn = e.target.closest('[data-pin-compass]');
      if (!btn) return;
      const id = btn.dataset.pinCompass;
      window._pinnedCompassId = (window._pinnedCompassId === id) ? null : id;
      if (window._pinnedCompassId) {
        guideEnabled = true;
        saveState();
        const obj = CELESTIAL_OBJECTS.find(o => o.id === id);
        if (obj) showToast(currentLang === 'en' ? `🧭 ${obj.name[currentLang]} pinned to compass` : `🧭 ${obj.name[currentLang]} закреплён в компасе`);
        document.querySelector('.nav-btn[data-tab="scope"]').click();
      }
      updateScopeHUD();
      renderAtlas();
    });

    function renderAbout() {
      document.getElementById('aboutContent').innerHTML = formatAsIcons(`
        <div class="card">
          <div style="font-weight:900;font-size:14px;">ℹ️ AgentScope 3D (v${APP_VERSION})</div>
          <div style="font-size:11.5px;color:#7dd3fc;margin-top:3px;">🕒 ${currentLang === 'en' ? 'Updated' : 'Обновлено'}: ${LAST_UPDATED_AT}</div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="q-btn" id="openIdeaBtn" style="flex:1;padding:8px;font-size:12px;">${currentLang === 'en' ? '💡 Ideas' : '💡 Идеи'}</button>
            <button class="q-btn" id="openBugBtn" style="flex:1;padding:8px;font-size:12px;color:#fca5a5;border-color:rgba(239,68,68,0.35);">${currentLang === 'en' ? '🐞 Bugs / Issues' : '🐞 Баги / проблемы'}</button>
          </div>
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <div style="font-weight:800;color:#4ade80;">${currentLang === 'en' ? '📖 How to Play' : '📖 Как играть'}</div>
            <button class="q-btn" id="openGuideModalBtn" style="padding:4px 9px;font-size:11px;border-color:rgba(56,189,248,0.45);color:#7dd3fc;">${currentLang === 'en' ? '📖 Full Guide' : '📖 Инструкция'}</button>
          </div>
          <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
            • Сначала огляди ночное небо глазами (<strong>1x</strong>), затем нажми <strong>🔭 Смотреть в телескоп</strong>.<br>
            • На окуляре <strong>25mm</strong> планеты выглядят как яркие звёзды — наведи перекрестие и переключай на <strong>10mm / 4mm + 2x Барлоу</strong>.<br>
            • Настрой фокус до 90%+ и нажми <strong>📸 Снять кадр</strong>: первое открытие даёт <strong>x2.5 ✨</strong>, а повторные кадры (раз в 8 сек) приносят очки на новые телескопы.
          </div>
          <button class="q-btn" id="restartOnboardingBtn" style="width:100%;margin-top:8px;padding:7px;font-size:11.5px;border-color:rgba(74,222,128,0.4);color:#86efac;">${currentLang === 'en' ? '🎯 Start 3-Step Beginner Tutorial' : '🎯 Запустить обучение для новичков (3 шага)'}</button>
        </div>
        <div class="card">
          <div style="font-weight:800;color:#fde047;margin-bottom:6px;">📊 ${currentLang === 'en' ? 'Observatory Stats' : 'Статистика наблюдателя'}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11.5px;">
            <div style="padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.75);">🔭 ${currentLang === 'en' ? 'Scope' : 'Телескоп'}: <b style="color:#7dd3fc;">${getScope().name[currentLang]}</b></div>
            <div style="padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.75);">🔍 ${currentLang === 'en' ? 'Max Zoom' : 'Макс. зум'}: <b style="color:#4ade80;">${Math.max(maxMagEver, getMagnification())}×</b></div>
            <div style="padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.75);">🎯 ${currentLang === 'en' ? 'Best Focus' : 'Лучший фокус'}: <b style="color:#fde047;">${Math.max(0, ...Object.values(atlas).map(x => x.bestQ || 0))}%</b></div>
            <div style="padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.75);">📸 ${currentLang === 'en' ? 'Total Shots' : 'Всего кадров'}: <b style="color:#f472b6;">${Math.max(totalShotsEver, photoAlbum.length, Object.values(atlas).reduce((s, r) => s + (r.count || 1), 0))}</b></div>
          </div>
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;"><div style="font-weight:800;color:#7dd3fc;">📋 История обновлений</div><button class="q-btn" id="openTechLogBtn" style="padding:4px 9px;font-size:11px;white-space:nowrap;">🔧 Тех. обновления</button></div>
          <div style="font-size:11.5px;color:#cbd5e1;line-height:1.5;">
            <strong>v5.47</strong> — <strong>Облачная синхронизация аккаунта</strong>: один прогресс в Telegram, Chrome, Safari и на ПК! В разделе «Настройки» можно получить одноразовый 6-значный код и привязать любое устройство без пароля и потери покупок.<br>
            <strong>v5.46</strong> — Большой апгрейд реализма и локаций: <strong>Балкон</strong> стал стартовой локацией, переработаны <strong>Горы</strong> (50 гранёных 3D-пиков со снегом), <strong>Орбита L2</strong> (космическая тумба, герметичный пульт с монитором и живой трансляцией CMOS), добавлены <strong>Атакама (ALMA)</strong> и <strong>Арктическая станция</strong>; реальная светосила апертуры и оптические фильтры (включая ND5 с пятнами и протуберанцами на Солнце), цикл Суперлуния/Микролуния, 3D-кратеры карликовых планет (Церера, Макемаке и др.) и разнесённые орбиты спутников, кинематографичная Чёрная дыра, Конская Голова, обучение для новичков и живой счётчик онлайна.<br>
            <strong>v5.45</strong> — Быстрый выбор окуляра и линзы Барлоу по тапу на верхний HUD, фильтр «Над горизонтом» в GoTo и мини-превью после снимка.<br>
            <strong>v5.44</strong> — Улучшена детализация туманностей, галактик и карликовых планет (кроме Плутона), добавлены индикатор Seeing <code>S: X/10</code>, быстрый слайдер времени по компасу, шкала фокуса, подписи на радаре и серия дня в Атласе.<br>
            <strong>v5.43</strong> — Большой <strong>3D-апгрейд каждой модели телескопа</strong>: двухствольный бинокль, открытые фермы с 8 стойками на Добсоне 600 и RC, мениск Максутова, грелка росы, болты хомутов и индивидуальные анодированные акценты.<br>
            <strong>v5.42</strong> — Новый минималистичный <strong>верхний HUD</strong>: компас, координаты, оптика и полоса суток объединены в одну аккуратную стеклянную панель, а баннеры по центру выровнены без наложений.<br>
            <strong>v5.41</strong> — Новый кинематографичный <strong>загрузочный фон</strong> (Млечный Путь, далёкая спиральная галактика, звёзды с дифракционными лучами) и ещё более реалистичная <strong>3D-модель телескопа</strong> (гид-телескоп с красной гид-камерой, зажим седла монтировки).<br>
            <strong>v5.40</strong> — <strong>19 улучшений интерфейса без перегрузки экрана</strong>: мини-радар неба, сетка координат Alt-Az, паспорт объекта по тапу на баннер, свайп окуляров, быстрая полоса фильтров, 12V/CMOS-телеметрия, плавный счётчик ✨, счётчик Атласа и индикатор покупки в меню, сравнение телескопов ⚖️, цветные метки и избранное ★ в GoTo, «Наблюдение дня», полоска суток, двойной тап по небу для скрытия HUD, иней росы, захват EQ, статистика игрока и 3 темы оформления.<br>
            <strong>v5.39</strong> — <strong>Мини-режим нижней панели</strong> (кнопки «В телескоп» и «Снять» при сворачивании меню), просмотр фото из Атласа в виде <strong>Астропостера</strong> со штампом телеметрии и экспортом PNG, а также <strong>пилюля редких событий</strong> в HUD с наведением в один тап.<br>
            <strong>v5.38</strong> — <strong>Стеклянный HUD и лента-компас</strong> с классом неба Bortle, <strong>вспышка затвора + вылетающая награда ✨</strong>, статус <code>В атласе / Новый</code> и звёздная величина в прицеле; <strong>вкладки категорий и полоски характеристик</strong> в магазине «Оптика»; <strong>плавная загрузка 0%→100%</strong>; <strong>улучшенный 3D-реализм телескопов</strong> (карбон/эмаль, юстировка искателя, вентилятор ГЗ, Добсон) и <strong>исправленная горная карта</strong> (единый альпийский рельеф без конусов).<br>
            <strong>v5.37</strong> — <strong>Оптический спектрометр</strong> в ноутбуке (+90 ✨ за анализ химсостава), <strong>Полярное сияние Kp 7</strong>, близкий пролёт <strong>астероида (99942) Апофис</strong>, <strong>WebAudio-сонофикация</strong> объектов (пульсар M1, Юпитер, Чёрные дыры) и <strong>фильтры + поиск в Атласе</strong>.<br>
            <strong>v5.36</strong> — <strong>Гироскоп «Star Walk»</strong> (управление небом наклонами телефона), прогрессивный 12-кадровый <strong>Live Stacking</strong> в ноутбуке (+50% ✨), <strong>3 новых редких события</strong> (болид Персеид, поезд Starlink из 7 спутников, телескоп «Хаббл»), <strong>экзопланетная система TRAPPIST-1</strong> с живым графиком транзита, <strong>мигающий пульсар M1</strong> с джетами и пресет <strong>«Парад планет»</strong>.<br>
            <strong>v5.35</strong> — Детализированы <strong>все 4 локации</strong> (деревянный настил, 2-кольцевой лес и палатка на поляне; парапет и тех-будка на крыше; бетонная площадка, обсерватория с телескопом и метеомачта в горах; параболическая антенна, блоки MLI, 3-слойный экран и солнечные батареи на орбите L2) и <strong>3D-оборудование</strong> (опоры и лоток с 3 окулярами на штативах, искатель с линзой, полевой стол с кейсом и красным фонариком, ноутбук с красной подсветкой клавиш и станция 12V).<br>
            <strong>v5.34</strong> — Полностью переработана <strong>Земля с орбиты L2</strong>: реальная карта континентов 2048×1024 (Евразия, Африка, обе Америки, Австралия, Антарктида, внутренние моря и коралловые шельфы), фрактальные берега для зума, тени от облаков на поверхности, тёплый закат на терминаторе и ночные огни городов.<br>
            <strong>v5.33</strong> — <strong>15 Достижений</strong> (🏅 в Атласе и бейдж в топе), <strong>Грелка объектива (Dew Heater)</strong> против ночной росы, максимально разгруженный мобильный интерфейс и полная замена системных эмодзи на кастомные векторные SVG-иконки.<br>
            <strong>v5.32</strong> — <strong>Таймлапс неба</strong> (1×–1000× в панели времени 🕒), <strong>Колесо астрофильтров</strong> (Moon ND, UHC-E, H-Alpha 7nm, Solar ND5), мини-редактор обработки астрофото (Чёткость, Контраст, Насыщенность, Температура), <strong>Слепой поиск</strong> с Plate Solving (×2 ✨), 6 ежедневных миссий и звуки моторов GoTo/ночи.<br>
            <strong>v5.31</strong> — Реалистичные модели <strong>спутников</strong> (1024px текстуры, вулканический выброс Ио, 3-струйный гейзер Энцелада, Миранда у Урана, кратер Пеле, моря Титана), 2 новые <strong>галактики</strong> (Водоворот M51 + NGC 5195 и Сомбреро M104) и 3 новые <strong>туманности</strong> (Кольцо M57, Крабовидная M1 и Конская Голова IC 434).<br>
            <strong>v5.30</strong> — Пролёт <strong>МКС</strong> с детальной 3D-моделью и захватом EQ, <strong>Комета C/2026 A1</strong> с двойным хвостом, атмосферы Венеры/Юпитера/Нептуна, вращение облаков Юпитера, ледяные трещины Европы, 2 последних фото в Атласе с кнопкой «Посмотреть все» и фоновый EQ на небе 1×.<br>
            <strong>v5.29</strong> — Отдельные <strong>штативы и монтировки</strong> в «Оптике» (от лёгкого LT-1 до обсерваторной колонны EQ-6R и флагманского <strong>EQ-360° Pro</strong>): мощные телескопы заблокированы без подходящего штатива, на EQ-360° Pro труба свободно вращается на 360° по горизонтали и вертикали, плюс добавлены плавные анимации ко всем кнопкам и элементам интерфейса.<br>
            <strong>v5.28</strong> — Живое реальное небо: при запуске берётся текущее время и настоящий расчёт <code>GMST</code> + 3D-орбиты Кеплера для всех планет, Солнца и Луны (совпадает со Stellarium в реальном времени), убрана «резьба» на кольцах Сатурна и рывки на 3200×/6400×.<br>
            <strong>v5.27</strong> — Двусторонние тени на кольцах Сатурна (тень планеты на кольца и колец на облака с просветом щели Кассини), реальная сплюснутость Сатурна (<code>0.902</code>) и Юпитера (<code>0.935</code>), реальные наклоны осей (IAU J2000) и спутников в данную секунду.<br>
            <strong>v5.26</strong> — Улучшен реализм галактики Андромеды (M31) и туманности Ориона (M42), в автонаводку добавлено меню <strong>«▶ ⭐ Звёзды»</strong> с 13 знаменитыми звёздами (Бетельгейзе, Ригель, Сириус, UY Щита и др.) с конвективной грануляцией и дифракционными лучами.<br>
            <strong>v5.25</strong> — Крупное обновление: 24 созвездия с линиями, переработанные скопления (Плеяды M45, NGC 869, M37, M15), Солнце в GoTo, день/ночь и затмения, искатель Telrad 8×50 и Фотоальбом.<br>
            <strong>v5.24</strong> — Широкоугольный искатель <strong>Telrad 8×50</strong> (красные прицельные кольца для ручного поиска), <strong>Фотоальбом</strong> в Атласе с реальными кадрами из телескопа, приливной захват Луны и кнопка скрытия меню (<code>▼ Скрыть меню</code>).<br>
            <strong>v5.23</strong> — Плавная смена времени суток и две отдельные кнопки для Лунного (Кровавая Луна) и Солнечного затмений (сумерки и корона).<br>
            <strong>v5.22</strong> — 4 реальных звёздных скопления (Плеяды M45, Двойное скопление Персея, M37, M15), атмосферная турбулентность (Seeing), стекинг 20 кадров на ноутбуке (+35% ✨), переключатель EQ-трекинга, облачность и ежедневные задания.<br>
            <strong>v5.21</strong> — Смена времени суток (рассвет, день, закат, ночь), быстрые пресеты времени, реальное движение Солнца и дневная/сумеречная атмосфера.<br>
            <strong>v5.20</strong> — Реальное звёздное небо (24 созвездия, каталог ярких звёзд J2000, Млечный Путь по галактической плоскости) и единое суточное вращение неба.<br>
            <strong>v5.19</strong> — Режим <strong>«💻 Смотреть в ноутбук»</strong>: камера подъезжает прямо к экрану 3D-ноутбука, картинка стала ближе (<code>1.6×</code>, <code>768×480</code>), а под экраном появился независимый зум <code>0.5×–12.0×</code> и съёмка кадра без смены окуляра телескопа.<br>
            <strong>v5.18</strong> — Детализация всех 17 спутников (Ио, Европа, Ганимед, Каллисто, Энцелад, Титан, Япет, Тритон, Харон, Фобос, Деймос и др.) с картами поверхности, рельефом и реальными орбитами <code>J2000</code> + чистые тени на Юпитере без контуров.<br>
            <strong>v5.17</strong> — Плавный 2-секундный автофокус EAF со скрытием лишнего ползунка, удобное расположение 3D-столика с ноутбуком и чистое разделение колец Сатурна и Урана без просвечивания на 3200×.<br>
            <strong>v5.16</strong> — Добавлен <strong>🎯 Автофокус (EAF)</strong> в раздел «Оптика» (автоматически выставляет 100% резкость при наведении и смене окуляров без нажатия кнопок + моторчик на 3D-фокусере) и полностью переработаны ночные <strong>Горы</strong> (фактурная скальная порода, острые гранёные хребты на все 360°, сосны у подножия).<br>
            <strong>v5.15</strong> — Добавлена интеграция Rewarded-рекламы Adsgram: бонус +1 500 ✨ в магазине «Оптика», мгновенный пропуск ожидания GoTo и удвоение награды (2x ✨) за свежий снимок.<br>
            <strong>v5.14</strong> — Убран деревянный настил из-под ног на всех локациях + добавлен анимированный перенос телескопа: теперь в режиме «Небо 1x» можно нажать «🏃 Перенести телескоп сюда» (или «🔄 Перенести за спину»), и вся установка плавно поднимается, переносится вокруг наблюдателя и ставится в нужное направление, чтобы удобно смотреть объекты за спиной.<br>
            <strong>v5.13</strong> — Добавлена глобальная таблица лидеров (кнопка 🏆 в шапке): рейтинг по очкам, количеству открытых объектов Атласа и текущему телескопу в реальном времени.<br>
            <strong>v5.12</strong> — Полное 360° небо (можно смотреть за спину!), 4 новые карликовые планеты (Церера, Хаумеа, Макемаке, Эрида), дорогая эндгейм-оптика Tier 6 (Добсон 600/3000, RC 800/6400 Pro, 0.5mm, Барлоу 7x/10x) и перебалансировка цен, улучшенные M31/M42/Млечный Путь и окно «Что нового» для крупных обновлений.<br>
            <strong>v5.11</strong> — Во вкладку «Об игре» добавлены разделы «💡 Идеи игроков» и «🐞 Баги и проблемы» как в AgentTap: публикация, статусы («Голосование / Одобрено / В работе») и голосование лайками в реальном времени.<br>
            <strong>v5.10</strong> — Добавлены падающие звёзды (метеоры) на ночном небе, красный «Ночной режим» интерфейса (Night Vision), реалистичный звук затвора при съёмке кадра и виброотклик (Haptic Feedback) с переключателями в «Настройках».<br>
            <strong>v5.9</strong> — В «Настройки» добавлен переключатель прицела (перекрестия) в центре окуляра — удобно для чистых скриншотов и записи видео.<br>
            <strong>v5.8</strong> — При включённом видео-окуляре экран 3D-ноутбука на столике теперь показывает картинку с телескопа в реальном времени; убрана резкая белая кайма на кратерах Луны у терминатора.<br>
            <strong>v5.7</strong> — Разделена история обновлений: основные релизы отдельно, а все технические патчи вынесены в кнопку «Тех. обновления».<br>
            <strong>v5.6</strong> — Плавные анимации переключения вкладок (Настройки, Оптика, Атлас, Об игре), модальных окон и нажатия кнопок.<br>
            <strong>v5.5</strong> — Единый космический шрифт Exo 2 для всего интерфейса и карточек снимков.<br>
            <strong>v5.4</strong> — Новое окно превью карточки снимка с кнопками «Поделиться», «Скачать PNG» и сохранением в галерею по долгому нажатию.<br>
            <strong>v5.3</strong> — Реальная физика оптики: полезное максимальное увеличение (~2×D с учётом атмосферы локации), расчёт выходного зрачка и эффект «пустого увеличения».<br>
            <strong>v5.2</strong> — Снято ограничение зума на 1375x (теперь честные 20000x с FOV до 0.003°).<br>
            <strong>v5.1</strong> — Расширен диапазон окуляров до 1mm + 5x Барлоу.<br>
            <strong>v5.0</strong> — Плавное демпфирование камеры и оптики, независимое движение головы в 1x (телескоп стоит на месте) + ручное наведение телескопа пальцем, реалистичное по времени GoTo (до ~60с через всё небо с блокировкой окуляра во время наведения) и детализированный 3D-телескоп (бленда, двухскоростной фокусер, планка, латунные винты).<br>
            <strong>v4.9</strong> — Бейдж версии в шапке теперь автоматически синхронизируется с APP_VERSION.<br>
            <strong>v4.7</strong> — Полностью переписан купол неба на чистый GLSL-шейдер (убрана пиксельная сетка, квадраты и полосы градиента, идеальный плавный Млечный Путь).<br>
            <strong>v4.6</strong> — Убран тормозящий SVG-фильтр на канвасе (хроматизм перенесён в лёгкие 3D-ореолы и край окуляра на 60 FPS), кеш текстур неба без утечек памяти, плавное GoTo-наведение по кратчайшему углу.<br>
            <strong>v4.5</strong> — Игра переименована в AgentScope 3D (шапка, заголовок, экран ноутбука и карточка кадра).<br>
            <strong>v4.4</strong> — Фотореалистичный Млечный Путь по всему небу (без швов, серебристо-золотистое свечение, пылевые разломы и 4200+ микрозвёзд).<br>
            <strong>v4.3</strong> — Реалистичный Млечный Путь (золотистое ядро, пылевые разломы, россыпь звёзд) и хроматическая аберрация (фиолетово-синяя и красно-жёлтая кайма) на слабых рефракторах (tier 1–2).<br>
            <strong>v4.1</strong> — Убран пересвет планет (Сатурн, Юпитер и др.), тёмное ночное небо без белой засветки и полос, городские дома стоят на земле со светящимися окнами.<br>
            <strong>v4.0</strong> — Видео-окуляр (CMOS AstroCam +45% ✨), 3D-столик с полевым ноутбуком, 12V АКБ и проводами, автонаводка GoTo с моторами и плавным наведением, исправлен чёрный квадрат маски в режиме 1x.<br>
            <strong>v3.12</strong> — Добавлены широкоугольные окуляры 60mm, 50mm и 40mm.<br>
            <strong>v3.11</strong> — Высокие валы кратеров и горные вершины Луны теперь подсвечиваются скользящим солнцем прямо за линией терминатора на тёмной стороне.<br>
            <strong>v3.9</strong> — Тёмная сторона Луны и планет теперь всегда идеально сливается с цветом ночного неба (аддитивное наложение + окклюзия звёзд за диском).<br>
            <strong>v3.8</strong> — Удалены искусственные светящиеся обводки вокруг планет (чистый серп Венеры и чёткие диски планет без ореола).<br>
            <strong>v3.7</strong> — Убрана фоновая засветка ночной стороны Луны, Венеры и Меркурия в окуляре (теперь серп светится на абсолютно чёрном небе, как в жизни).<br>
            <strong>v3.6</strong> — Настоящие 8K-текстуры Луны (8192×4096), Марса, Юпитера и Меркурия (с быстрой 2K-предзагрузкой) + чёткий рельеф реальных кратеров.<br>
            <strong>v3.5</strong> — Убраны все лаги (60 FPS: убран тяжёлый 3D-шейдер и лишний буфер кадра) + быстрая тайловая 2D-карта микрократеров и реголита для чёткости на 4000x.<br>
            <strong>v3.4</strong> — Естественный разноразмерный рельеф Луны (убрана сетка одинаковых колец, добавлена зернистость реголита на 4000x).<br>
            <strong>v3.3</strong> — GPU-шейдер бесконечной детализации (onBeforeCompile) для Луны и планет: чёткие микрократеры, рельеф и полосы облаков без мыла и квадратов даже на 1333x+.<br>
            <strong>v3.2</strong> — Убрана квадратная сетка JPEG-артефактов на Луне и планетах при сверхбольшом зуме (1333x+), подключена 2K-карта Луны и гладкий процедурный рельеф.<br>
            <strong>v3.0</strong> — Большое графическое обновление: объёмный рельеф, звёздное небо с Млечным Путём и круглыми цветными звёздами, 4 локации (вплоть до орбиты «Джеймс Уэбб»), редкие события (Комета, МКС, Сверхновая) и карточка «Поделиться кадром».<br>
            <strong>v2.12</strong> — Луна повёрнута к Земле видимой стороной (с морями, Тихо и Коперником) вместо обратной стороны.<br>
            <strong>v2.11</strong> — Честная оптика: реальный угол зрения 52°/увеличение (Луна на 50x занимает пол-окуляра, на 160x — крупно кратеры) и реальные угловые размеры планет.<br>
            <strong>v2.10</strong> — Добавлены линзы Барлоу 3x и 5x, окуляры 6mm, 3mm, 2mm и 1mm, переключение Барлоу прямо в окуляре и увеличенный предел зума.<br>
            <strong>v2.9</strong> — 10 телескопов (добавлены F30070M, 90/900, 130/650, Максутов 127/1500, RC 500/4000), белые полюса Марса, Плутон и спутники всех планет Солнечной системы.<br>
            <strong>v2.8</strong> — Плавный ночной туман на горизонте, деревянный настил с досками, телескоп с 90° диагональю, EQ-монтировкой и распорками треноги.<br>
            <strong>v2.7</strong> — Натуральный газон без полос, точный противовес на штанге, ярко-белая Венера, мягкие пылевые облака Ориона (M42).<br>
            <strong>v2.6</strong> — Травяная площадка, плавный горизонт, детальный 3D-телескоп, чёрная тень серпа Венеры, реалистичный Плутон и крылья M42.<br>
            <strong>v2.5</strong> — 3D-телескоп на ночной поляне на Земле (следит за небом и меняет модели/окуляры в 3D!).<br>
            <strong>v2.4</strong> — Плавный зум-переход глаза без скачков на Android, добавлена история обновлений.<br>
            <strong>v2.3</strong> — Быстрый переход от первого лица «Небо (1x) ↔ Окуляр телескопа».<br>
            <strong>v2.1</strong> — Реалистичные размеры дисков в окуляре, влияние апертуры, визуальные цвета M42.<br>
            <strong>v2.0</strong> — Движение всех планет и Луны в реальном времени + тени от спутников на Юпитере.<br>
            <strong>v1.9</strong> — Убрано шатание на большом зуме, орбиты 4 спутников Юпитера в реальном времени.<br>
            <strong>v1.8</strong> — Ровный вид экваторов всех планет, наклон Урана 98°, аккуратные спутники.<br>
            <strong>v1.7</strong> — Реалистичный наклон колец Сатурна (~14°), аккреционный диск Чёрной дыры, ядро M31.<br>
            <strong>v1.6</strong> — Добавлены Меркурий, Венера, Уран, Нептун, Плутон и расчёт фаз планет на дату.<br>
            <strong>v1.5</strong> — Реальные 2K-карты NASA, Луна лицом к Земле и фазы Луны в Настройках.<br>
            <strong>v1.3</strong> — Анимация замены окуляров и линзы Барлоу с фокусом и щелчками.
          </div>
        </div>
      `);
    }

    function updateAllUI() {
      build3DTelescopeModel();
      if (typeof window._animPts === 'undefined') window._animPts = points;
      if (window._animPts !== points) {
        const startP = window._animPts, endP = points, t0P = performance.now();
        if (window._ptsRaf) cancelAnimationFrame(window._ptsRaf);
        const stepPts = (nowP) => {
          const k = Math.min(1, (nowP - t0P) / 420);
          const ease = 1 - Math.pow(1 - k, 3);
          const val = Math.round(startP + (endP - startP) * ease);
          window._animPts = val;
          const pp = document.getElementById('pointsPill');
          if (pp) pp.innerHTML = formatAsIcons(`✨ ${val.toLocaleString('ru-RU')}`);
          if (k < 1) window._ptsRaf = requestAnimationFrame(stepPts);
        };
        window._ptsRaf = requestAnimationFrame(stepPts);
      } else {
        document.getElementById('pointsPill').innerHTML = formatAsIcons(`✨ ${points.toLocaleString('ru-RU')}`);
      }
      const navAtEl = document.getElementById('navAtlas');
      if (navAtEl) {
        const atCount = Object.keys(atlas).length;
        navAtEl.textContent = (currentLang === 'en' ? 'Atlas' : 'Атлас') + ` · ${atCount}/${CELESTIAL_OBJECTS.length}`;
      }
      const shopDot = document.getElementById('shopAvailDot');
      if (shopDot) {
        const maxTr = getMaxTripodTier();
        const canBuy = TELESCOPES.some(t => !t.adminOnly && !ownedScopes.includes(t.id) && maxTr >= t.tier && points >= t.cost)
          || TRIPODS.some(tr => !ownedTripods.includes(tr.id) && points >= tr.cost);
        shopDot.style.display = canBuy ? 'block' : 'none';
      }
      renderEyepieceBar();
      updateScopeHUD();
      renderShop();
      renderAtlas();
      renderAbout();
      updateSunLightForPhase();
      const mp = getMoonPhaseData();
      const phaseTxt = document.getElementById('moonPhaseInfoText');
      if (phaseTxt) {
        const dKm = Math.round(mp.distKm / 1000);
        const sTag = mp.sizeTag ? ` • ${mp.sizeTag}` : '';
        phaseTxt.textContent = currentLang === 'en'
          ? `${mp.phaseName} • ${mp.illum}% (${dKm}k km${sTag}) • ${moonPhaseMode === 'real' ? 'Real' : 'Manual'}`
          : `${mp.phaseName} • ${mp.illum}% (${dKm} тыс. км${sTag}) • ${moonPhaseMode === 'real' ? 'Реальная' : 'Ручной'}`;
      }
      const pSlider = document.getElementById('moonPhaseSlider');
      if (pSlider) pSlider.value = Math.round(mp.ageDays * 10);
      const pRealBtn = document.getElementById('moonPhaseRealBtn');
      if (pRealBtn) pRealBtn.style.borderColor = (moonPhaseMode === 'real' && moonDistanceMode === 'real') ? '#38bdf8' : 'rgba(255,255,255,0.14)';
      const pSupBtn = document.getElementById('moonSuperBtn');
      if (pSupBtn) pSupBtn.style.borderColor = moonDistanceMode === 'super' ? '#fbbf24' : 'rgba(255,255,255,0.14)';
      const pMicBtn = document.getElementById('moonMicroBtn');
      if (pMicBtn) pMicBtn.style.borderColor = moonDistanceMode === 'micro' ? '#38bdf8' : 'rgba(255,255,255,0.14)';
      document.getElementById('toggleGuideBtn').innerHTML = formatAsIcons(currentLang === 'en' ? `🧭 Guide: ${guideEnabled ? 'ON' : 'OFF'}` : `🧭 Подсказка: ${guideEnabled ? 'ВКЛ' : 'ВЫКЛ'}`);
      const bsBtn = document.getElementById('toggleBlindSearchBtn');
      if (bsBtn) {
        bsBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? `🕵️ Blind Search (×2 ✨): ${blindSearchMode ? 'ON' : 'OFF'}`
          : currentLang === 'ua'
          ? `🕵️ Сліпий пошук (×2 ✨): ${blindSearchMode ? 'УВІМК' : 'ВИМК'}`
          : `🕵️ Слепой поиск (×2 ✨): ${blindSearchMode ? 'ВКЛ' : 'ВЫКЛ'}`);
        bsBtn.style.borderColor = blindSearchMode ? '#a855f7' : 'rgba(255,255,255,0.14)';
        bsBtn.style.color = blindSearchMode ? '#e9d5ff' : '#e2e8f0';
      }
      ['toggleTimeWarpBtn', 'scopeWarpBtn', 'lapWarpBtn'].forEach(id => {
        const wb = document.getElementById(id);
        if (wb) {
          wb.innerHTML = formatAsIcons(`⏩ ${timeWarpSpeed}×`);
          wb.style.borderColor = timeWarpSpeed > 1 ? '#facc15' : 'rgba(56,189,248,0.4)';
          wb.style.color = timeWarpSpeed > 1 ? '#fde047' : '#7dd3fc';
        }
      });
      const cfBtn = document.getElementById('cycleFilterBtn');
      if (cfBtn && typeof getFilter === 'function') {
        const fCur = getFilter();
        const fShort = fCur.id === 'none' ? (currentLang === 'en' ? '🎨 Filter' : '🎨 Фильтр') : fCur.id === 'moon_nd' ? '🌙 ND' : fCur.id === 'uhc' ? '🌫️ UHC' : fCur.id === 'halpha' ? '🔴 Hα' : '☀️ ND5';
        cfBtn.innerHTML = formatAsIcons(fShort);
        cfBtn.style.borderColor = fCur.id !== 'none' ? '#34d399' : 'rgba(255,255,255,0.16)';
        cfBtn.style.color = fCur.id !== 'none' ? '#6ee7b7' : '#e2e8f0';
      }
      const qPill = document.getElementById('openQuestsQuickBtn');
      if (qPill) {
        const qDone = DAILY_QUEST_POOL.filter(q => questProgress[q.id] && questProgress[q.id].done).length;
        const qClaimable = DAILY_QUEST_POOL.some(q => questProgress[q.id] && questProgress[q.id].done && !questProgress[q.id].claimed);
        qPill.innerHTML = formatAsIcons(`📋 ${qDone}/${DAILY_QUEST_POOL.length}`);
        qPill.style.borderColor = qClaimable ? '#facc15' : 'rgba(74,222,128,0.5)';
        qPill.style.color = qClaimable ? '#fde047' : '#86efac';
      }
      const dhBtn = document.getElementById('toggleDewHeaterBtn');
      if (dhBtn) {
        const hasDew = ownedOptics.includes('dew_heater');
        dhBtn.innerHTML = formatAsIcons(!hasDew
          ? (currentLang === 'en' ? '🔥 Dew Heater (Buy in Optics)' : '🔥 Грелка объектива (Купить в Оптике)')
          : (currentLang === 'en' ? `🔥 Dew Heater: ${dewHeaterOn ? 'ON' : 'OFF'}` : `🔥 Грелка объектива: ${dewHeaterOn ? 'ВКЛ' : 'ВЫКЛ'}`));
        dhBtn.style.borderColor = (hasDew && dewHeaterOn) ? '#fb923c' : 'rgba(255,255,255,0.14)';
      }
      const eafBtn = document.getElementById('toggleEafBtn');
      if (eafBtn) {
        const hasEaf = ownedOptics.includes('autofocus');
        const rigPro = typeof isScopeRigPro === 'function' ? isScopeRigPro() : true;
        eafBtn.innerHTML = formatAsIcons(!hasEaf
          ? (currentLang === 'en' ? '⚡ EAF Autofocus (Buy in Optics)' : '⚡ Автофокус EAF (Купить в Оптике)')
          : (!rigPro
            ? (currentLang === 'en' ? '⚡ EAF: Manual on 50-90mm' : '⚡ Автофокус: Нет на 50–90мм')
            : (currentLang === 'en' ? `⚡ EAF Autofocus: ${eafEnabled ? 'ON' : 'OFF'}` : `⚡ Автофокус (EAF): ${eafEnabled ? 'ВКЛ' : 'ВЫКЛ'}`)));
        eafBtn.style.borderColor = (hasEaf && eafEnabled && rigPro) ? '#38bdf8' : 'rgba(255,255,255,0.14)';
      }
      const gyroBtn = document.getElementById('toggleGyroBtn');
      if (gyroBtn) {
        gyroBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? `📱 Gyroscope (Star Walk): ${gyroEnabled ? 'ON' : 'OFF'}`
          : `📱 Гироскоп (Star Walk): ${gyroEnabled ? 'ВКЛ' : 'ВЫКЛ'}`);
        gyroBtn.style.borderColor = gyroEnabled ? '#38bdf8' : 'rgba(255,255,255,0.14)';
      }
      ['tpParadeBtn', 'skyParadeBtn'].forEach(pid => {
        const pb = document.getElementById(pid);
        if (pb) {
          pb.style.borderColor = planetParadeMode ? '#facc15' : 'rgba(250,204,21,0.4)';
          pb.style.background = planetParadeMode ? 'rgba(250,204,21,0.18)' : '';
        }
      });
      const scBtn = document.getElementById('toggleScaleCompareBtn');
      if (scBtn) {
        scBtn.innerHTML = formatAsIcons(scaleCompareMode === 0 ? (currentLang === 'en' ? '📏 Scale' : '📏 Масштаб') : scaleCompareMode === 1 ? '📏 🌍' : '📏 🌕');
        scBtn.style.borderColor = scaleCompareMode > 0 ? '#38bdf8' : 'rgba(255,255,255,0.16)';
      }
      const lgBtn = document.getElementById('lapGuideBtn');
      if (lgBtn) {
        lgBtn.innerHTML = formatAsIcons(currentLang === 'en' ? `📉 Guide: ${phdGuidingOn ? 'ON' : 'OFF'}` : `📉 Гид: ${phdGuidingOn ? 'ВКЛ' : 'ВЫКЛ'}`);
        lgBtn.style.borderColor = phdGuidingOn ? '#4ade80' : 'rgba(255,255,255,0.16)';
        lgBtn.style.color = phdGuidingOn ? '#86efac' : '#94a3b8';
      }
      const achPill = document.getElementById('openAchModalBtn');
      if (achPill && typeof ACHIEVEMENTS !== 'undefined') {
        const cnt = Object.keys(unlockedAch || {}).length;
        achPill.innerHTML = formatAsIcons(`🏅 ${cnt}/${ACHIEVEMENTS.length}`);
      }
      updateMotorAndAmbientAudio();
      document.body.classList.toggle('night-vision', nightVision);
      document.body.classList.toggle('theme-violet', uiTheme === 'violet');
      document.body.classList.toggle('theme-amber', uiTheme === 'amber');
      const aagBtn = document.getElementById('toggleAltAzGridBtn');
      if (aagBtn) aagBtn.textContent = currentLang === 'en'
        ? `🌐 Alt-Az Grid: ${showAltAzGrid ? 'ON' : 'OFF'}`
        : `🌐 Сетка координат (Alt-Az): ${showAltAzGrid ? 'ВКЛ' : 'ВЫКЛ'}`;
      ['cyan', 'violet', 'amber'].forEach(th => {
        const tb = document.getElementById('theme' + th[0].toUpperCase() + th.slice(1) + 'Btn');
        if (tb) tb.style.borderColor = (uiTheme === th) ? '#38bdf8' : '';
      });
      const nvBtn = document.getElementById('toggleNightVisionBtn');
      if (nvBtn) nvBtn.innerHTML = formatAsIcons(currentLang === 'en'
        ? `🔴 Night Vision (UI): ${nightVision ? 'ON' : 'OFF'}`
        : `🔴 Ночной режим (UI): ${nightVision ? 'ВКЛ' : 'ВЫКЛ'}`);
      const cuBtn = document.getElementById('toggleCleanUiBtn');
      if (cuBtn) cuBtn.innerHTML = formatAsIcons(currentLang === 'en'
        ? `🎬 Hide All UI (Cinema): ${window._cleanUiMode ? 'ON' : 'OFF'}`
        : `🎬 Скрыть весь интерфейс: ${window._cleanUiMode ? 'ВКЛ' : 'ВЫКЛ'}`);
      const sndBtn = document.getElementById('toggleSoundBtn');
      if (sndBtn) sndBtn.innerHTML = formatAsIcons(currentLang === 'en'
        ? `🔊 Motors & Shutter Sound: ${soundEnabled ? 'ON' : 'OFF'}`
        : `🔊 Звук моторов и затвора: ${soundEnabled ? 'ВКЛ' : 'ВЫКЛ'}`);
      const hapBtn = document.getElementById('toggleHapticBtn');
      if (hapBtn) hapBtn.innerHTML = formatAsIcons(currentLang === 'en'
        ? `📳 Haptic Feedback: ${hapticEnabled ? 'ON' : 'OFF'}`
        : `📳 Виброотклик: ${hapticEnabled ? 'ВКЛ' : 'ВЫКЛ'}`);
      const rBtn = document.getElementById('toggleReticleBtn');
      if (rBtn) {
        rBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? `🎯 Center Reticle: ${showReticle ? 'ON' : 'OFF'}`
          : currentLang === 'ua'
          ? `🎯 Приціл у центрі: ${showReticle ? 'УВІМК' : 'ВИМК'}`
          : `🎯 Прицел в центре: ${showReticle ? 'ВКЛ' : 'ВЫКЛ'}`);
      }
      const cBtn = document.getElementById('toggleConstellationsBtn');
      if (cBtn) {
        cBtn.innerHTML = formatAsIcons(currentLang === 'en'
          ? `✨ Constellations: ${showConstellations ? 'ON' : 'OFF'}`
          : currentLang === 'ua'
          ? `✨ Сузір'я: ${showConstellations ? 'УВІМК' : 'ВИМК'}`
          : `✨ Созвездия: ${showConstellations ? 'ВКЛ' : 'ВЫКЛ'}`);
      }
      updateTimeUI();
      const wNames = currentLang === 'en' ? ['Clear', 'Light Haze', 'Cloudy'] : ['Ясно', 'Лёгкая дымка', 'Облачно'];
      const wIcons = ['☀️', '⛅', '☁️'];
      const wTxt = currentLang === 'en' ? `${wIcons[weatherMode]} Weather: ${wNames[weatherMode]}` : `${wIcons[weatherMode]} Погода: ${wNames[weatherMode]}`;
      ['toggleWeatherBtn', 'skyWeatherBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.innerHTML = formatAsIcons(wTxt); });
      const lBtn = document.getElementById('toggleLunarEclipseBtn');
      const sBtn = document.getElementById('toggleSolarEclipseBtn');
      if (lBtn) {
        const lAct = activeEclipse === 'lunar';
        lBtn.innerHTML = formatAsIcons(currentLang === 'en' ? (lAct ? '🩸 Lunar: Active' : '🩸 Lunar Eclipse') : (lAct ? '🩸 Лунное: Идёт' : '🩸 Лунное затмение'));
        lBtn.style.borderColor = lAct ? '#ef4444' : 'rgba(255,255,255,0.14)';
        lBtn.style.color = lAct ? '#fca5a5' : '#e2e8f0';
      }
      if (sBtn) {
        const sAct = activeEclipse === 'solar';
        sBtn.innerHTML = formatAsIcons(currentLang === 'en' ? (sAct ? '🌑 Solar: Active' : '🌑 Solar Eclipse') : (sAct ? '🌑 Солнечное: Идёт' : '🌑 Солнечное затмение'));
        sBtn.style.borderColor = sAct ? '#facc15' : 'rgba(255,255,255,0.14)';
        sBtn.style.color = sAct ? '#fde047' : '#e2e8f0';
      }
      const eqBtn = document.getElementById('toggleEqTrackBtn');
      if (eqBtn) {
        eqBtn.innerHTML = formatAsIcons(currentLang === 'en' ? (eqTracking ? '🛰️ EQ: ON' : '🛰️ EQ: OFF') : (eqTracking ? '🛰️ EQ: ВКЛ' : '🛰️ EQ: ВЫКЛ'));
        eqBtn.style.borderColor = eqTracking ? '#38bdf8' : 'rgba(255,255,255,0.16)';
        eqBtn.style.color = eqTracking ? '#7dd3fc' : '#e2e8f0';
      }
      const lblTT = document.getElementById('lblTimeTitle');
      if (lblTT) lblTT.innerHTML = formatAsIcons(currentLang === 'en' ? '🕒 Time of Day' : currentLang === 'ua' ? '🕒 Час доби' : '🕒 Время суток');
      const navMap = currentLang === 'en'
        ? { navScope: 'Sky', navShop: 'Optics', navAtlas: 'Atlas', navSet: 'Settings', navAbout: 'About' }
        : currentLang === 'ua'
        ? { navScope: 'Небо', navShop: 'Оптика', navAtlas: 'Атлас', navSet: 'Налашт.', navAbout: 'Про гру' }
        : { navScope: 'Небо', navShop: 'Оптика', navAtlas: 'Атлас', navSet: 'Настройки', navAbout: 'Об игре' };
      Object.keys(navMap).forEach(nid => { const ne = document.getElementById(nid); if (ne) ne.textContent = navMap[nid]; });
      const cTgl = document.getElementById('toggleControlsPanelBtn');
      if (cTgl) {
        const isCol = typeof controlsCollapsed !== 'undefined' && controlsCollapsed;
        cTgl.textContent = isCol ? (currentLang === 'en' ? '▲ Menu' : '▲ Меню') : (currentLang === 'en' ? '▼ Hide menu' : '▼ Скрыть меню');
      }
      const eLap = document.getElementById('enterLaptopViewBtn');
      if (eLap) eLap.innerHTML = formatAsIcons(currentLang === 'en' ? '💻 View laptop' : '💻 Смотреть в ноутбук');
      const xLap = document.getElementById('exitLaptopViewBtn');
      if (xLap) xLap.innerHTML = formatAsIcons(currentLang === 'en' ? '🚪 Exit' : '🚪 Выйти');
      const sLap = document.getElementById('lapStackBtn');
      if (sLap) sLap.innerHTML = formatAsIcons(currentLang === 'en' ? '🧬 Stacking' : '🧬 Стекинг');
      const setMap = currentLang === 'en' ? {
        lblHintsTitle: '🧭 Guiding & Display',
        lblPhaseTitle: '🌓 Moon Phase',
        moonPhaseRealBtn: '📅 Real (today)',
        resetGameBtn: '🗑️ Reset Progress',
        tpDawn: '🌅 Dawn', tpDay: '☀️ Day', tpSunset: '🌇 Sunset', tpNight: '🌌 Night',
        stopGoToBtn: '⏹️ Stop',
        gotoModalTitle: '🎯 GoTo Slewing',
        gotoModalSub: 'Pick a target — mount will slew automatically:',
        shotModalTitle: '🖼️ Photo Preview',
        shotModalHint: 'In Telegram, long-press the image → Save to add to gallery.',
        shotShareNativeBtn: '📤 Share',
        shotDownloadBtn: '💾 Save PNG',
        ideaModalTitle: '💡 Player Ideas',
        bugModalTitle: '🐞 Bugs & Issues',
        lbModalTitle: '🏆 Top Astronomers'
      } : {
        lblHintsTitle: '🧭 Подсказки наведения',
        lblPhaseTitle: '🌓 Фаза Луны',
        moonPhaseRealBtn: '📅 Реальная (сегодня)',
        resetGameBtn: '🗑️ Сбросить прогресс',
        tpDawn: '🌅 Рассвет', tpDay: '☀️ День', tpSunset: '🌇 Закат', tpNight: '🌌 Ночь',
        stopGoToBtn: '⏹️ Стоп',
        gotoModalTitle: '🎯 Автонаводка GoTo',
        gotoModalSub: 'Выбери цель — монтировка сама наведёт телескоп:',
        shotModalTitle: '🖼️ Карточка снимка',
        shotModalHint: 'В Telegram зажми картинку пальцем → «Сохранить», чтобы сохранить в галерею.',
        shotShareNativeBtn: '📤 Поделиться',
        shotDownloadBtn: '💾 Скачать PNG',
        ideaModalTitle: '💡 Идеи игроков',
        bugModalTitle: '🐞 Баги и проблемы',
        lbModalTitle: '🏆 Топ астрономов'
      };
      Object.keys(setMap).forEach(k => { const el = document.getElementById(k); if (el) el.innerHTML = formatAsIcons(setMap[k]); });
      document.querySelectorAll('.lang-btn').forEach(b => {
        const act = b.dataset.lang === currentLang;
        b.style.borderColor = act ? '#38bdf8' : 'rgba(255,255,255,0.14)';
        b.style.background = act ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.05)';
      });
    }

    function animateEyeTransition(fromFov, toFov, targetPosOverride) {
      window._fovAnimActive = true;
      const start = Date.now();
      const dur = 380;
      const fromPos = camera.position.clone();
      const toPos = targetPosOverride || new THREE.Vector3(0, 0, 0);
      function step() {
        const t = Math.min(1, (Date.now() - start) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.fov = fromFov + (toFov - fromFov) * ease;
        camera.position.lerpVectors(fromPos, toPos, ease);
        camera.updateProjectionMatrix();
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          window._fovAnimActive = false;
          camera.fov = toFov;
          camera.position.copy(toPos);
          camera.updateProjectionMatrix();
          updateScopeHUD();
        }
      }
      requestAnimationFrame(step);
    }

    document.getElementById('toggleViewModeBtn').addEventListener('click', () => {
      if (isGoToSlewing) {
        return showToast(currentLang === 'en' ? '⏳ Wait for GoTo slewing to finish!' : '⏳ Дождись окончания автонаводки GoTo!');
      }
      const fromFov = camera.fov;
      const enteringScope = nakedEyeMode;
      if (enteringScope) {
        laptopViewMode = false;
        manualSteerMode = false;
        camAz = scopeAz;
        camAlt = scopeAlt;
        visualCamAz = scopeAz;
        visualCamAlt = scopeAlt;
      }
      nakedEyeMode = !nakedEyeMode;
      playMechClick(enteringScope ? 320 : 185, 0.04);

      const mask = document.getElementById('eyepieceMask');
      if (enteringScope && mask) {
        mask.classList.remove('naked-eye');
        mask.classList.add('tunnel-in');
        void mask.offsetWidth;
        requestAnimationFrame(() => mask.classList.remove('tunnel-in'));
      }

      const mag = getMagnification();
      const toFov = nakedEyeMode ? 58 : Math.max(getMinScopeFov(), Math.min(48, 82 / Math.max(1, mag)));
      if (enteringScope) {
        window._fovAnimActive = true;
        updateScopeHUD();
        animateEyeTransition(fromFov, toFov, new THREE.Vector3(0, 0, 0));
      } else {
        camera.position.set(0.35, -0.35, -1.15);
        window._fovAnimActive = true;
        updateScopeHUD();
        animateEyeTransition(fromFov, toFov, new THREE.Vector3(0, 0, 0));
      }
    });

    document.getElementById('enterLaptopViewBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('laptop') || !laptopScreenMesh) return;
      if (!nakedEyeMode) return;
      laptopViewMode = true;
      manualSteerMode = false;
      playMechClick(290, 0.04);
      const lapDist = Math.max(0.56, 0.175 / (Math.max(0.35, camera.aspect || 0.5) * 0.3838));
      const lapCamPos = laptopScreenMesh.localToWorld(new THREE.Vector3(0, -0.025, lapDist));
      updateScopeHUD();
      animateEyeTransition(camera.fov, 42, lapCamPos);
    });
    document.getElementById('exitLaptopViewBtn').addEventListener('click', () => {
      if (!laptopViewMode) return;
      laptopViewMode = false;
      playMechClick(190, 0.04);
      updateScopeHUD();
      animateEyeTransition(camera.fov, 58, new THREE.Vector3(0, 0, 0));
    });
    function setLaptopZoom(val) {
      laptopZoom = Math.max(0.5, Math.min(40.0, Math.round(val * 10) / 10));
      updateScopeHUD();
    }
    document.getElementById('lapZoomSlider').addEventListener('input', e => {
      setLaptopZoom(Number(e.target.value) / 10);
    });
    document.getElementById('lapZoomInBtn').addEventListener('click', () => {
      setLaptopZoom(laptopZoom + (laptopZoom >= 10 ? 4.0 : (laptopZoom >= 4 ? 1.5 : 0.4)));
    });
    document.getElementById('lapZoomOutBtn').addEventListener('click', () => {
      setLaptopZoom(laptopZoom - (laptopZoom > 10 ? 4.0 : (laptopZoom > 4 ? 1.5 : 0.4)));
    });
    document.getElementById('lapVideoEpBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('videocam')) return;
      videoCamActive = !videoCamActive;
      saveState();
      playMechClick(videoCamActive ? 310 : 200, 0.04);
      updateAllUI();
    });
    document.getElementById('lapCaptureBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('videocam') || !videoCamActive) {
        showToast(currentLang === 'en' ? '📹 Enable CMOS AstroCam first!' : '📹 Сначала включи CMOS видео-окуляр!');
        return;
      }
      window._lapCaptureActive = true;
      try { performCaptureShot(); } finally { window._lapCaptureActive = false; }
      updateScopeHUD();
    });

    // Nav tabs
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        window._activeMainTab = btn.dataset.tab;
        if (btn.dataset.tab === 'atlas') renderAtlas();
        document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
        if (btn.dataset.tab === 'scope') resize3D();
      });
    });

    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        currentLang = btn.dataset.lang;
        saveState();
        updateAllUI();
      });
    });

    document.getElementById('toggleBarlowBtn').addEventListener('click', () => {
      const ownedBarlows = EYEPIECES.filter(e => e.isBarlow && ownedOptics.includes(e.id));
      if (ownedBarlows.length === 0) {
        return showToast(currentLang === 'en' ? '🔒 Buy a Barlow lens in Optics' : '🔒 Купи линзу Барлоу в «Оптике»');
      }
      if (isSwappingOptic) return;
      const cycle = ['none', ...ownedBarlows.map(b => b.id)];
      const curIdx = cycle.indexOf(equippedBarlow);
      const nextId = cycle[(curIdx + 1) % cycle.length];
      const nextObj = EYEPIECES.find(b => b.id === nextId);
      const lbl = getEp().label;
      const cap = nextObj
        ? (currentLang === 'en' ? `Installing ${nextObj.factor}x Barlow` : `Ставим ${nextObj.factor}x Барлоу`)
        : (currentLang === 'en' ? 'Removing Barlow' : 'Снимаем Барлоу');
      playOpticSwapAnim(lbl, lbl, !!nextObj, cap, () => {
        equippedBarlow = nextId;
        saveState();
        updateAllUI();
      });
    });

    document.getElementById('toggleVideoEpBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('videocam')) return showToast(currentLang === 'en' ? '🔒 Buy CMOS AstroCam in Optics' : '🔒 Купи Видео-окуляр в «Оптике»');
      if (isSwappingOptic) return;
      const cap = currentLang === 'en' ? (videoCamActive ? 'Switching to eyepiece' : 'Connecting CMOS AstroCam') : (videoCamActive ? 'Ставим обычный окуляр' : 'Подключаем CMOS Видео-окуляр');
      playOpticSwapAnim(getEp().label, videoCamActive ? getEp().label : 'CMOS', getBarlowFactor() > 1, cap, () => {
        videoCamActive = !videoCamActive;
        saveState();
        updateAllUI();
      });
    });

    let _slewRafId = null;
    function stopGoToSlew(silent = false) {
      if (_slewRafId) {
        cancelAnimationFrame(_slewRafId);
        _slewRafId = null;
      }
      if (isGoToSlewing) {
        isGoToSlewing = false;
        updateScopeHUD();
        if (!silent) showToast(currentLang === 'en' ? '⏹️ GoTo stopped' : '⏹️ Автонаводка остановлена');
      }
    }

    function slewGoToTarget(targetObj) {
      if (!targetObj) return;
      if (typeof window.ensurePlanetTextures === 'function') window.ensurePlanetTextures(targetObj.id);
      if (_slewRafId) cancelAnimationFrame(_slewRafId);

      // Step back to 1x so player watches the 3D telescope move and cannot peek while slewing
      if (!nakedEyeMode) {
        nakedEyeMode = true;
        camera.position.set(0.35, -0.35, -1.15);
        animateEyeTransition(camera.fov, 58, new THREE.Vector3(0, 0, 0));
      }
      manualSteerMode = false;

      if (targetObj.id === 'sun' && getSolarState().alt < 4) {
        setSkyTimeMinutes(780, true);
      }
      const oc = getObjectCoords(targetObj);
      if (getLocation().id !== 'orbit' && targetObj.id !== 'sun' && oc.alt < 3) {
        triggerHaptic('warning');
        showToast(currentLang === 'en' ? `🌅 ${targetObj.name[currentLang]} is below the horizon (Alt ${oc.alt.toFixed(0)}°). Adjust time or travel to Orbit!` : `🌅 ${targetObj.name[currentLang]} сейчас за горизонтом (Alt ${oc.alt.toFixed(0)}°). Прокрути время или выбери «Орбита»!`);
        return;
      }
      window._gotoTargetCoords = oc;
      window._gotoTargetObj = targetObj;
      const startAz = scopeAz, startAlt = scopeAlt;
      const dAz = shortestAzDiff(oc.az, startAz);
      const dAlt = oc.alt - startAlt;
      const angDist = Math.hypot(dAz, dAlt);
      // ~60s across whole sky (~180°), ~10-12s Moon->Venus (~34°), ~3s nearby
      const dur = Math.max(2500, Math.min(62000, Math.round(angDist * 340)));
      const startT = Date.now();
      isGoToSlewing = true;
      gotoTargetName = targetObj.name[currentLang];
      gotoEndMs = startT + dur;
      let lastTickSec = -1;
      playMechClick(150, 0.12);
      showToast(currentLang === 'en' ? `🎯 GoTo: slewing to ${gotoTargetName} (~${Math.ceil(dur / 1000)}s)` : `🎯 GoTo: наведение на ${gotoTargetName} (~${Math.ceil(dur / 1000)}с)`);

      function stepSlew() {
        if (!isGoToSlewing) return;
        const now = Date.now();
        const t = Math.min(1, (now - startT) / dur);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const liveOc = getObjectCoords(targetObj);
        const liveDAz = shortestAzDiff(liveOc.az, startAz);
        const liveDAlt = liveOc.alt - startAlt;
        scopeAz = startAz + liveDAz * ease;
        scopeAlt = startAlt + liveDAlt * ease;
        const sec = Math.floor((now - startT) / 1000);
        if (sec !== lastTickSec) {
          lastTickSec = sec;
          if (sec % 2 === 1) playMechClick(190, 0.018);
          updateScopeHUD();
        }
        if (t < 1) {
          _slewRafId = requestAnimationFrame(stepSlew);
        } else {
          _slewRafId = null;
          isGoToSlewing = false;
          scopeAz = liveOc.az;
          scopeAlt = liveOc.alt;
          window._eqLockedRaDec = null;
          window._eqLockedObjId = (targetObj.id === 'iss' || (getLocation().id === 'orbit' && (targetObj.id === 'moon' || targetObj.id === 'earth_l2'))) ? targetObj.id : null;
          if (isEafActive()) {
            window._eafLastKey = '';
            const autoF = getIdealFocusForObj(targetObj);
            focusVal = autoF > 50 ? Math.max(8, autoF - 24) : Math.min(92, autoF + 24);
            window._eafAnim = { startFocus: focusVal, targetFocus: autoF, startMs: Date.now(), dur: 2000 };
            const fs = document.getElementById('focusSlider');
            if (fs) fs.value = focusVal;
          }
          playMechClick(440, 0.08);
          triggerHaptic('success');
          updateScopeHUD();
          showToast(currentLang === 'en' ? `✅ GoTo: ${gotoTargetName} centered!` : `✅ GoTo: ${gotoTargetName} в центре окуляра!`);
        }
      }
      updateScopeHUD();
      _slewRafId = requestAnimationFrame(stepSlew);
    }

    const gotoModal = document.getElementById('gotoModal');
    document.getElementById('toggleSteerScopeBtn').addEventListener('click', () => {
      if (isGoToSlewing) return showToast(currentLang === 'en' ? '⏳ GoTo slewing in progress' : '⏳ Идёт автонаводка GoTo');
      manualSteerMode = !manualSteerMode;
      playMechClick(manualSteerMode ? 320 : 210, 0.04);
      updateScopeHUD();
      if (manualSteerMode) showToast(currentLang === 'en' ? '🕹️ Drag screen to steer telescope' : '🕹️ Двигай пальцем по экрану, чтобы крутить телескоп');
    });
    document.getElementById('moveScopeBtn').addEventListener('click', () => {
      if (scopeCarryAnim) return;
      const nearRig = Math.abs(shortestAzDiff(camAz, scopeCarryAz)) < 25;
      const targetAz = nearRig ? wrapAz(scopeCarryAz + 180) : wrapAz(camAz);
      scopeCarryAnim = {
        start: Date.now(),
        dur: 950,
        fromAz: scopeCarryAz,
        deltaAz: shortestAzDiff(targetAz, scopeCarryAz)
      };
      triggerHaptic('medium');
      updateScopeHUD();
    });
    document.getElementById('openGoToNakedBtn').addEventListener('click', () => {
      document.getElementById('openGoToBtn').click();
    });
    document.getElementById('stopGoToBtn').addEventListener('click', () => stopGoToSlew(false));
    function completeGoToInstant() {
      if (!isGoToSlewing || !window._gotoTargetCoords) return false;
      const oc = window._gotoTargetCoords;
      stopGoToSlew(true);
      scopeAz = oc.az;
      scopeAlt = oc.alt;
      if (isEafActive() && window._gotoTargetObj) {
        window._eafLastKey = '';
        const autoF = getIdealFocusForObj(window._gotoTargetObj);
        focusVal = autoF > 50 ? Math.max(8, autoF - 24) : Math.min(92, autoF + 24);
        window._eafAnim = { startFocus: focusVal, targetFocus: autoF, startMs: Date.now(), dur: 2000 };
        const fs = document.getElementById('focusSlider');
        if (fs) fs.value = focusVal;
      }
      playMechClick(440, 0.08);
      triggerHaptic('success');
      updateScopeHUD();
      showToast(currentLang === 'en' ? `⚡ GoTo complete: ${gotoTargetName} centered!` : `⚡ GoTo завершён: ${gotoTargetName} в центре!`);
      return true;
    }
    document.getElementById('skipGoToAdBtn').addEventListener('click', () => {
      if (!isGoToSlewing || !window._gotoTargetCoords) return;
      showRewardedAd(() => { completeGoToInstant(); });
    });
    document.getElementById('doubleShotAdBtn').addEventListener('click', () => {
      if (!window._lastShotEarned || window._lastShotDoubled) return;
      const bonus = window._lastShotEarned;
      showRewardedAd(() => {
        if (window._lastShotDoubled) return;
        window._lastShotDoubled = true;
        points += bonus;
        saveState();
        syncLeaderboard();
        updateAllUI();
        triggerHaptic('success');
        showToast(`🎬 Бонус 2x: +${bonus} ✨!`);
      });
    });
    let gotoOnlyVisible = false;
    function renderGotoTargetList() {
      const list = document.getElementById('gotoTargetList');
      const isOrbitLoc = getLocation().id === 'orbit';
      const sunGoToObj = { id: 'sun', isSunTarget: true, name: { ru: '☀️ Солнце', en: '☀️ Sun', ua: '☀️ Сонце' } };
      const allObjs = CELESTIAL_OBJECTS.filter(o => (!isOrbitLoc || o.id !== 'iss') && (isOrbitLoc || !o.isL2Only));
      const rareTarget = (activeRareEvent && (!isOrbitLoc || activeRareEvent.id !== 'iss')) ? activeRareEvent : null;
      const targets = [sunGoToObj, ...(rareTarget ? [...allObjs, rareTarget] : allObjs)];
      const isVis = (o) => isOrbitLoc || getObjectCoords(o).alt >= 3;
      const sortVisFirst = (arr) => [...arr].sort((a, b) => {
        const va = isVis(a) ? 1 : 0, vb = isVis(b) ? 1 : 0;
        if (va !== vb) return vb - va;
        return getObjectCoords(b).alt - getObjectCoords(a).alt;
      });
      const fmtGoToBtn = (o, extraStyle = '') => {
        const alt = getObjectCoords(o).alt;
        const low = !isOrbitLoc && alt < 3;
        const tag = low
          ? ` <span style="opacity:0.75;font-size:10px;">(🌅 ${alt.toFixed(0)}°)</span>`
          : ` <span style="color:#4ade80;font-size:10px;font-weight:800;">${alt.toFixed(0)}°</span>`;
        const dim = low ? 'opacity:0.55;' : '';
        const dotCol = o.isSunTarget || o.isStarTarget ? '#fde047' : (o.isNebula || o.isGalaxy || o.isBlackHole) ? '#c084fc' : o.isRare ? '#4ade80' : '#38bdf8';
        const isFav = favTargets.includes(o.id);
        return `<div style="display:flex;gap:3px;align-items:stretch;${dim}"><button class="q-btn" data-gotoid="${o.id}" style="flex:1;text-align:left;padding:7px 8px;font-size:11.5px;${extraStyle}"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${dotCol};margin-right:5px;"></span>${o.name[currentLang]}${tag}</button><button class="q-btn" data-favid="${o.id}" style="padding:0 7px;font-size:11px;color:${isFav ? '#fde047' : '#64748b'};">${isFav ? '★' : '☆'}</button></div>`;
      };
      const filterArr = (arr) => sortVisFirst(gotoOnlyVisible ? arr.filter(isVis) : arr);
      const solarObjs = filterArr(allObjs.filter(o => !o.isStarTarget && !o.isNebula && !o.isGalaxy && !o.isCluster && !o.isBlackHole));
      const nebulaObjs = filterArr(allObjs.filter(o => o.isNebula));
      const galaxyObjs = filterArr(allObjs.filter(o => o.isGalaxy || o.isBlackHole));
      const clusterObjs = filterArr(allObjs.filter(o => o.isCluster));
      const starRaw = [sunGoToObj, ...allObjs.filter(o => o.isStarTarget)];
      const starObjs = gotoOnlyVisible ? starRaw.filter(isVis) : starRaw;
      const favObjs = filterArr(targets.filter(o => favTargets.includes(o.id)));

      const visMainRaw = [...allObjs, sunGoToObj, ...(rareTarget ? [rareTarget] : [])];
      const visCount = visMainRaw.filter(isVis).length;
      const filterBar = `<div style="grid-column:1/-1;display:flex;gap:6px;margin-bottom:4px;">
        <button class="q-btn" id="gotoVisOnlyBtn" style="flex:1;padding:6px 8px;font-size:11px;font-weight:800;${gotoOnlyVisible ? 'border-color:#4ade80;color:#4ade80;background:rgba(74,222,128,0.12);' : ''}">🟢 ${currentLang === 'en' ? `Above Horizon (${visCount})` : currentLang === 'ua' ? `Над горизонтом (${visCount})` : `Над горизонтом (${visCount})`}</button>
        <button class="q-btn" id="gotoAllBtn" style="flex:0 0 auto;padding:6px 10px;font-size:11px;font-weight:800;${!gotoOnlyVisible ? 'border-color:#38bdf8;color:#7dd3fc;background:rgba(56,189,248,0.12);' : ''}">🌐 ${currentLang === 'en' ? 'All' : 'Все'}</button>
      </div>`;

      const secHtml = (title, color, arr, extraStyle = '') => arr.length
        ? `<div style="grid-column:1/-1;font-size:11px;font-weight:800;color:${color};margin:6px 0 2px;">${title} (${arr.length})</div>` + arr.map(o => fmtGoToBtn(o, extraStyle)).join('')
        : '';

      const favHtml = favObjs.length ? secHtml(`★ ${currentLang === 'en' ? 'Favorites' : currentLang === 'ua' ? 'Обране' : 'Избранное'}`, '#fde047', favObjs, 'border-color:rgba(250,204,21,0.45);') : '';
      const rareArr = rareTarget && (!gotoOnlyVisible || isVis(rareTarget)) ? [rareTarget] : [];
      const rareHtml = rareArr.length ? secHtml(`⚡ ${currentLang === 'en' ? 'Rare Event' : currentLang === 'ua' ? 'Рідкісна подія' : 'Редкое событие'}`, '#4ade80', rareArr, 'border-color:rgba(74,222,128,0.5);') : '';
      const solarHtml = secHtml(currentLang === 'en' ? '🪐 Planets & Solar System' : currentLang === 'ua' ? '🪐 Планети та Сонячна система' : '🪐 Планеты и Солнечная система', '#38bdf8', solarObjs);
      const nebHtml = secHtml(currentLang === 'en' ? '🌫️ Nebulae' : currentLang === 'ua' ? '🌫️ Туманності' : '🌫️ Туманности', '#f472b6', nebulaObjs, 'border-color:rgba(244,114,182,0.32);');
      const galHtml = secHtml(currentLang === 'en' ? '🌌 Galaxies & Black Hole' : currentLang === 'ua' ? '🌌 Галактики та Чорна діра' : '🌌 Галактики и Чёрная дыра', '#c084fc', galaxyObjs, 'border-color:rgba(192,132,252,0.32);');
      const clusHtml = secHtml(currentLang === 'en' ? '✨ Star Clusters' : currentLang === 'ua' ? '✨ Зоряні скупчення' : '✨ Звёздные скопления', '#a78bfa', clusterObjs, 'border-color:rgba(167,139,250,0.32);');
      const emptyMsg = (!solarObjs.length && !nebulaObjs.length && !galaxyObjs.length && !clusterObjs.length && !starObjs.length)
        ? `<div style="grid-column:1/-1;text-align:center;color:#94a3b8;font-size:12px;padding:12px;">${currentLang === 'en' ? 'Nothing above horizon right now' : 'Сейчас все цели под горизонтом'}</div>`
        : '';
      const starsHtml = starObjs.map(o => fmtGoToBtn(o, 'border-color:rgba(250,204,21,0.28);')).join('');
      const starsTitle = currentLang === 'en' ? 'Stars & Sun' : currentLang === 'ua' ? 'Зорі та Сонце' : 'Звёзды и Солнце';
      list.innerHTML = `
        ${filterBar}${favHtml}${rareHtml}${solarHtml}${nebHtml}${galHtml}${clusHtml}${emptyMsg}
        <button class="q-btn" id="toggleGotoStarsBtn" style="grid-column:1/-1;text-align:left;padding:8px 10px;font-size:12px;font-weight:800;color:#fde047;border-color:rgba(250,204,21,0.45);background:rgba(234,179,8,0.10);margin-top:4px;">▶ ⭐ ${starsTitle} (${starObjs.length})</button>
        <div id="gotoStarsSublist" style="display:none;grid-column:1/-1;grid-template-columns:1fr 1fr;gap:6px;">${starsHtml}</div>
      `;
      const vBtn = document.getElementById('gotoVisOnlyBtn');
      const aBtn = document.getElementById('gotoAllBtn');
      if (vBtn) vBtn.addEventListener('click', () => { gotoOnlyVisible = true; renderGotoTargetList(); });
      if (aBtn) aBtn.addEventListener('click', () => { gotoOnlyVisible = false; renderGotoTargetList(); });
      const starsToggle = document.getElementById('toggleGotoStarsBtn');
      const starsSub = document.getElementById('gotoStarsSublist');
      if (starsToggle && starsSub) {
        starsToggle.addEventListener('click', () => {
          const open = starsSub.style.display === 'grid';
          starsSub.style.display = open ? 'none' : 'grid';
          starsToggle.innerHTML = formatAsIcons(`${open ? '▶' : '▼'} ⭐ ${starsTitle} (${starObjs.length})`);
        });
      }
      list.querySelectorAll('[data-favid]').forEach(fb => fb.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const fid = fb.dataset.favid;
        if (favTargets.includes(fid)) favTargets = favTargets.filter(x => x !== fid);
        else favTargets.push(fid);
        saveState();
        triggerHaptic('light');
        renderGotoTargetList();
      }));
      list.querySelectorAll('[data-gotoid]').forEach(b => b.addEventListener('click', () => {
        const t = targets.find(x => x.id === b.dataset.gotoid);
        gotoModal.classList.remove('open');
        slewGoToTarget(t);
      }));
    }
    document.getElementById('openGoToBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('goto_mount')) return showToast(currentLang === 'en' ? '🔒 Buy GoTo Mount in Optics' : '🔒 Купи Автонаводку GoTo в «Оптике»');
      if (typeof isGotoActive === 'function' && !isGotoActive()) return showToast(currentLang === 'en' ? '🔒 No GoTo on 50–90mm scopes (requires Newton 130+)' : '🔒 На трубах 50–90мм нет моторов GoTo (нужен Ньютон 130/650+)');
      renderGotoTargetList();
      gotoModal.classList.add('open');
    });
    document.getElementById('closeGotoBtn').addEventListener('click', () => gotoModal.classList.remove('open'));

    document.getElementById('toggleReticleBtn').addEventListener('click', () => {
      showReticle = !showReticle;
      saveState();
      updateAllUI();
    });
    document.getElementById('toggleConstellationsBtn').addEventListener('click', () => {
      showConstellations = !showConstellations;
      triggerHaptic('light');
      saveState();
      updateAllUI();
    });
    function toggleSkyTimeBar() {
      const bar = document.getElementById('skyTimeBar');
      if (!bar) return;
      bar.classList.toggle('open');
      if (typeof updateTimeUI === 'function') updateTimeUI();
      triggerHaptic('light');
    }
    document.getElementById('toggleTimeBarBtn').addEventListener('click', toggleSkyTimeBar);
    const _tms = document.getElementById('timeMiniStrip');
    if (_tms) _tms.addEventListener('click', toggleSkyTimeBar);
    ['skyTimeSlider', 'settingsTimeSlider'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', e => setSkyTimeMinutes(parseFloat(e.target.value) || 0));
    });
    function cycleWeatherMode() {
      weatherMode = (weatherMode + 1) % 3;
      triggerHaptic('light');
      saveState();
      updateAllUI();
    }
    function startOrStopEclipse(kind) {
      const nowMs = Date.now();
      if (eclipseState.type === kind && !eclipseState.exiting) {
        const cur = getEclipseProgress(nowMs);
        eclipseState.exiting = true;
        eclipseState.exitStartMs = nowMs;
        eclipseState.exitFrom = cur.progress;
        triggerHaptic('light');
        showToast(currentLang === 'en' ? (kind === 'lunar' ? '🌕 Lunar eclipse ending...' : '☀️ Solar eclipse ending...') : (kind === 'lunar' ? '🌕 Лунное затмение завершается...' : '☀️ Солнечное затмение завершается...'));
        return;
      }
      activeEclipse = kind;
      eclipseState = { type: kind, startMs: nowMs, durMs: 28000, exiting: false, exitStartMs: 0, maxNotified: false };
      if (kind === 'solar' && getSolarState().alt < 4) setSkyTimeMinutes(780, true);
      if (kind === 'lunar' && getSolarState().alt > -4) setSkyTimeMinutes(1320, true);
      triggerHaptic('medium');
      updateAllUI();
      showToast(currentLang === 'en' ? (kind === 'lunar' ? '🌒 Lunar eclipse starting...' : '🌑 Solar eclipse starting...') : (kind === 'lunar' ? '🌒 Начинается лунное затмение...' : '🌑 Начинается солнечное затмение...'));
    }
    ['toggleWeatherBtn', 'skyWeatherBtn'].forEach(id => {
      const b = document.getElementById(id); if (b) b.addEventListener('click', cycleWeatherMode);
    });
    const lEcEl = document.getElementById('toggleLunarEclipseBtn');
    if (lEcEl) lEcEl.addEventListener('click', () => startOrStopEclipse('lunar'));
    const sEcEl = document.getElementById('toggleSolarEclipseBtn');
    if (sEcEl) sEcEl.addEventListener('click', () => startOrStopEclipse('solar'));
    var controlsCollapsed = false;
    const ctrlDockEl = document.getElementById('scopeControlsDock');
    const ctrlToggleBtn = document.getElementById('toggleControlsPanelBtn');
    const quickViewBtn = document.getElementById('quickViewSquareBtn');
    if (quickViewBtn) {
      quickViewBtn.addEventListener('click', () => {
        const tvBtn = document.getElementById('toggleViewModeBtn');
        if (tvBtn) tvBtn.click();
      });
    }
    const miniViewBtn = document.getElementById('miniViewModeBtn');
    if (miniViewBtn) miniViewBtn.addEventListener('click', () => {
      const tvBtn = document.getElementById('toggleViewModeBtn');
      if (tvBtn) tvBtn.click();
    });
    const miniCapBtn = document.getElementById('miniCaptureBtn');
    if (miniCapBtn) miniCapBtn.addEventListener('click', () => {
      if (typeof performCaptureShot === 'function') performCaptureShot();
    });
    const rarePillEl = document.getElementById('rareEventPill');
    if (rarePillEl) rarePillEl.addEventListener('click', () => {
      const ev = rarePillEl._evObj;
      if (!ev) return;
      triggerHaptic('light');
      window._pinnedCompassId = ev.id;
      if ((typeof isGotoActive === 'function' ? isGotoActive() : ownedOptics.includes('goto_mount')) && !blindSearchMode && typeof startGoToSlew === 'function') {
        startGoToSlew(ev);
      } else {
        const oc = getObjectCoords(ev);
        updateScopeHUD();
        showToast(`🧭 ${ev.name[currentLang]}: Az ${oc.az.toFixed(1)}° / Alt ${oc.alt.toFixed(1)}°`);
      }
    });
    window._lastPosterDataUrl = '';
    window._lastPosterName = 'agentscope_poster.png';
    function openAstroPoster(idx) {
      const item = photoAlbum[idx];
      if (!item || !item.img) return;
      triggerHaptic('light');
      const im = new Image();
      im.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = 960; cv.height = 1185;
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        const bg = g.createLinearGradient(0, 0, 0, 1185);
        bg.addColorStop(0, '#040814');
        bg.addColorStop(1, '#0b142a');
        g.fillStyle = bg;
        g.fillRect(0, 0, 960, 1185);
        g.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        g.lineWidth = 3;
        g.strokeRect(24, 24, 912, 1137);
        g.drawImage(im, 48, 48, 864, 864);
        g.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        g.lineWidth = 2;
        g.strokeRect(48, 48, 864, 864);
        g.fillStyle = '#f8fafc';
        g.font = 'bold 42px system-ui, -apple-system, sans-serif';
        g.fillText(item.name || 'Target', 51, 975);
        g.fillStyle = '#7dd3fc';
        g.font = '600 27px system-ui, -apple-system, sans-serif';
        const scopeTxt = item.scope || (getScope().name[currentLang] || 'Telescope');
        const epTxt = item.ep || 'Eyepiece';
        g.fillText(`${scopeTxt} • ${epTxt} • ${item.mag}×`, 51, 1026);
        g.fillStyle = '#86efac';
        g.font = 'bold 25px system-ui, -apple-system, sans-serif';
        const dtStr = item.ts ? new Date(item.ts).toLocaleDateString(currentLang === 'en' ? 'en-US' : 'ru-RU') : '';
        const locTxt = item.loc ? ` • ${item.loc}` : '';
        g.fillText(`Sharpness: ${item.q}%${locTxt}${dtStr ? ' • ' + dtStr : ''}`, 51, 1074);
        g.fillStyle = '#64748b';
        g.font = 'bold 21px system-ui, -apple-system, sans-serif';
        g.fillText('AGENTSCOPE 3D • OBSERVATORY POSTER', 51, 1128);
        const url = cv.toDataURL('image/png');
        window._lastPosterDataUrl = url;
        window._lastPosterName = `agentscope_${item.id || 'shot'}_poster.png`;
        const pImg = document.getElementById('posterPreviewImg');
        if (pImg) pImg.src = url;
        const pTit = document.getElementById('posterModalTitle');
        if (pTit) pTit.textContent = `🖼️ ${item.name || 'Астропостер'}`;
        const pMod = document.getElementById('posterModal');
        if (pMod) pMod.classList.add('open');
      };
      im.src = item.img;
    }
    const _pMod = document.getElementById('posterModal');
    const _closePBtn = document.getElementById('closePosterBtn');
    if (_closePBtn && _pMod) _closePBtn.addEventListener('click', () => _pMod.classList.remove('open'));
    if (_pMod) _pMod.addEventListener('click', (e) => { if (e.target.id === 'posterModal') _pMod.classList.remove('open'); });
    const _dlPBtn = document.getElementById('posterDownloadBtn');
    if (_dlPBtn) _dlPBtn.addEventListener('click', () => {
      if (!window._lastPosterDataUrl) return;
      const a = document.createElement('a');
      a.href = window._lastPosterDataUrl;
      a.download = window._lastPosterName;
      a.click();
      showToast(currentLang === 'en' ? '💾 Poster saved!' : '💾 Астропостер сохранён!');
    });
    const _shPBtn = document.getElementById('posterShareBtn');
    if (_shPBtn) _shPBtn.addEventListener('click', async () => {
      if (!window._lastPosterDataUrl) return;
      try {
        const res = await fetch(window._lastPosterDataUrl);
        const blob = await res.blob();
        const file = new File([blob], window._lastPosterName, { type: 'image/png' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'AgentScope 3D', files: [file] });
          return;
        }
      } catch {}
      if (_dlPBtn) _dlPBtn.click();
    });
    if (ctrlToggleBtn && ctrlDockEl) {
      ctrlToggleBtn.addEventListener('click', () => {
        controlsCollapsed = !controlsCollapsed;
        ctrlDockEl.classList.toggle('collapsed', controlsCollapsed);
        ctrlToggleBtn.textContent = controlsCollapsed
          ? (currentLang === 'en' ? '▲ Menu' : '▲ Меню')
          : (currentLang === 'en' ? '▼ Hide menu' : '▼ Скрыть меню');

        if (quickViewBtn) {
          quickViewBtn.style.display = 'none';
        }
        triggerHaptic('light');
      });
    }
    const finderBtnEl = document.getElementById('toggleFinderBtn');
    if (finderBtnEl) finderBtnEl.addEventListener('click', () => {
      finderMode = !finderMode;
      triggerHaptic('light');
      updateScopeHUD();
      showToast(currentLang === 'en' ? (finderMode ? '🎯 Telrad 8×50 Finder' : '🔭 Back to main eyepiece') : (finderMode ? '🎯 Искатель Telrad 8×50 (красные кольца)' : '🔭 Возврат в основной окуляр'));
    });
        const eqBtnEl = document.getElementById('toggleEqTrackBtn');
    if (eqBtnEl) eqBtnEl.addEventListener('click', () => {
      eqTracking = !eqTracking;
      window._eqLockedRaDec = null;
      triggerHaptic('light');
      saveState();
      updateAllUI();
      showToast(currentLang === 'en' ? (eqTracking ? '🛰️ EQ Tracking ON — target locked' : '🔭 Manual tracking (Dobson)') : (eqTracking ? '🛰️ EQ-трекинг включён — объект удерживается в центре' : '🔭 Ручное ведение (Добсон)'));
    });
    const lapStackEl = document.getElementById('lapStackBtn');
    if (lapStackEl) lapStackEl.addEventListener('click', () => {
      if (window._stackingBusy) return;
      const { obj } = getNearestObjectInView();
      if (!obj) { showToast(currentLang === 'en' ? '🔭 Point telescope at a target first!' : '🔭 Сначала наведите телескоп на объект!'); return; }
      window._stackingBusy = true;
      window._liveStackProgress = 0;
      const sBar = document.getElementById('liveStackStatusBar');
      const sTxt = document.getElementById('liveStackText');
      const sSnr = document.getElementById('liveStackSnr');
      if (sBar) sBar.style.display = 'flex';
      let step = 0;
      const timer = setInterval(() => {
        step++;
        window._liveStackProgress = step / 12;
        const snr = (1.0 + step * 0.25).toFixed(1);
        const noiseDrop = Math.round((1 - 1 / Math.sqrt(step)) * 100);
        lapStackEl.innerHTML = formatAsIcons(`🧬 ${step}/12`);
        if (sTxt) sTxt.innerHTML = formatAsIcons(`🧬 Live Stack: ${step}/12 • шумы -${noiseDrop}%`);
        if (sSnr) sSnr.textContent = `SNR ${snr}×`;
        if (step >= 12) {
          clearInterval(timer);
          window._stackingBusy = false;
          window._stackedTargetId = obj.id;
          window._stackedAtMs = Date.now();
          lapStackEl.innerHTML = formatAsIcons('🧬 +50% ✨');
          if (sTxt) sTxt.innerHTML = formatAsIcons(`🧬 Готово: 12/12 • +50% ✨`);
          markQuestDone('q_stack'); if (typeof unlockAchievement === 'function') unlockAchievement('ach_stack');
          triggerHaptic('success');
          showToast(currentLang === 'en' ? `🧬 12-frame Live Stack complete! +50% ✨ on ${obj.name[currentLang]}` : `🧬 Live Stacking 12 кадров завершён! +50% ✨ на ${obj.name[currentLang]}`);
          setTimeout(() => {
            if (!window._stackingBusy) {
              lapStackEl.innerHTML = formatAsIcons(currentLang === 'en' ? '🧬 Stacking' : '🧬 Стекинг');
              if (sBar) sBar.style.display = 'none';
            }
          }, 4500);
        }
      }, 340);
    });
    function togglePlanetParade() {
      planetParadeMode = !planetParadeMode;
      if (planetParadeMode) {
        setSkyTimeMinutes(1290, true); // 21:30
        showToast(currentLang === 'en'
          ? '🪐 Planet Parade! Venus, Mars, Jupiter & Saturn aligned in the evening sky!'
          : '🪐 Парад планет! Венера, Марс, Юпитер и Сатурн выстроились на вечернем небе!');
      } else {
        showToast(currentLang === 'en' ? '🪐 Real planetary positions restored' : '🪐 Возвращены реальные позиции планет');
      }
      triggerHaptic('light');
      updateAllUI();
    }
    ['tpParadeBtn', 'skyParadeBtn'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', togglePlanetParade);
    });
        document.querySelectorAll('.time-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        setSkyTimeMinutes(parseFloat(btn.dataset.mins) || 1320, true);
        triggerHaptic('light');
      });
    });
    window._cleanUiMode = false;
    function setCleanUiMode(on) {
      window._cleanUiMode = !!on;
      document.body.classList.toggle('clean-ui', window._cleanUiMode);
      updateAllUI();
      requestAnimationFrame(() => { if (typeof resize3D === 'function') resize3D(); });
      if (window._cleanUiMode) {
        showToast(currentLang === 'en' ? '🎬 UI hidden — tap the eye button in the bottom-right to restore' : '🎬 Интерфейс скрыт — нажми 👁️ внизу справа, чтобы вернуть', 2600);
      }
    }
    const cleanUiBtn = document.getElementById('toggleCleanUiBtn');
    if (cleanUiBtn) cleanUiBtn.addEventListener('click', () => {
      const next = !window._cleanUiMode;
      if (next) {
        const scopeNav = document.querySelector('.nav-btn[data-tab="scope"]');
        if (scopeNav) scopeNav.click();
      }
      setCleanUiMode(next);
      triggerHaptic('light');
    });
    const quickCleanBtn = document.getElementById('quickCleanUiBtn');
    if (quickCleanBtn) quickCleanBtn.addEventListener('click', () => {
      setCleanUiMode(true);
      triggerHaptic('light');
    });
    const restoreUiBtn = document.getElementById('restoreUiBtn');
    if (restoreUiBtn) restoreUiBtn.addEventListener('click', () => {
      setCleanUiMode(false);
      triggerHaptic('light');
    });
    const skyCanvasEl = document.getElementById('skyCanvas');
    if (skyCanvasEl) {
      let wheelCooldown = 0;
      skyCanvasEl.addEventListener('wheel', e => {
        if (window._activeMainTab !== 'scope') return;
        e.preventDefault();
        if (nakedEyeMode && laptopViewMode) {
          setLaptopZoom(laptopZoom + (e.deltaY < 0 ? 0.6 : -0.6));
          return;
        }
        if (nakedEyeMode) return;
        const now = Date.now();
        if (now - wheelCooldown < 180) return;
        wheelCooldown = now;
        const eps = EYEPIECES.filter(ep => !ep.isBarlow && !ep.isFilter && !ep.isGear && ownedOptics.includes(ep.id));
        if (eps.length < 2) return;
        const curIdx = eps.findIndex(ep => ep.id === equippedEp);
        if (curIdx < 0) return;
        const nextIdx = Math.max(0, Math.min(eps.length - 1, curIdx + (e.deltaY < 0 ? 1 : -1)));
        if (nextIdx !== curIdx) {
          equippedEp = eps[nextIdx].id;
          saveState();
          updateAllUI();
        }
      }, { passive: false });
    }
    if (skyCanvasEl) {
      const _blockPullDismiss = (ev) => { if (ev.cancelable) ev.preventDefault(); };
      skyCanvasEl.addEventListener('touchstart', _blockPullDismiss, { passive: false });
      skyCanvasEl.addEventListener('touchmove', _blockPullDismiss, { passive: false });
      const _tabScopeEl = document.getElementById('tab-scope');
      if (_tabScopeEl) {
        _tabScopeEl.addEventListener('touchmove', (ev) => {
          if (ev.target && ev.target.closest && ev.target.closest('.hud-box, .scope-controls, .modal-card, button, input, select')) return;
          if (ev.cancelable) ev.preventDefault();
        }, { passive: false });
      }
      let lastTapTs = 0, tapDownX = 0, tapDownY = 0;
      skyCanvasEl.addEventListener('pointerdown', e => {
        tapDownX = e.clientX; tapDownY = e.clientY;
      });
      skyCanvasEl.addEventListener('pointerup', e => {
        if (Math.hypot(e.clientX - tapDownX, e.clientY - tapDownY) > 14) return;
        const now = Date.now();
        if (now - lastTapTs < 340) {
          lastTapTs = 0;
          if (window._cleanUiMode) {
            setCleanUiMode(false);
            triggerHaptic('light');
          }
        } else {
          lastTapTs = now;
        }
      });
    }
    document.getElementById('toggleNightVisionBtn').addEventListener('click', () => {
      nightVision = !nightVision;
      triggerHaptic('light');
      saveState();
      updateAllUI();
    });
    document.getElementById('toggleSoundBtn').addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      saveState();
      updateAllUI();
      if (soundEnabled) playMechClick(340, 0.05);
    });
    document.getElementById('toggleHapticBtn').addEventListener('click', () => {
      hapticEnabled = !hapticEnabled;
      saveState();
      updateAllUI();
      if (hapticEnabled) triggerHaptic('medium');
    });
    document.getElementById('toggleGuideBtn').addEventListener('click', () => {
      guideEnabled = !guideEnabled;
      saveState();
      updateAllUI();
    });
    document.getElementById('moonPhaseRealBtn').addEventListener('click', () => {
      moonPhaseMode = 'real';
      moonDistanceMode = 'real';
      localStorage.setItem('ss_phase_mode', 'real');
      localStorage.setItem('ss_moon_dist', 'real');
      updateAllUI();
      showToast(currentLang === 'en' ? '📅 Set to today’s real Moon phase & distance' : '📅 Установлена реальная фаза и орбита Луны на сегодня');
    });
    const mSupEl = document.getElementById('moonSuperBtn');
    if (mSupEl) mSupEl.addEventListener('click', () => {
      moonPhaseMode = 'manual';
      manualMoonDay = 14.76;
      moonDistanceMode = 'super';
      localStorage.setItem('ss_phase_mode', 'manual');
      localStorage.setItem('ss_phase_day', String(manualMoonDay));
      localStorage.setItem('ss_moon_dist', 'super');
      updateAllUI();
      showToast(currentLang === 'en' ? '🌕 Supermoon (Perigee ~356k km)' : '🌕 Суперлуние (Перигей ~356 тыс. км)');
    });
    const mMicEl = document.getElementById('moonMicroBtn');
    if (mMicEl) mMicEl.addEventListener('click', () => {
      moonPhaseMode = 'manual';
      manualMoonDay = 14.76;
      moonDistanceMode = 'micro';
      localStorage.setItem('ss_phase_mode', 'manual');
      localStorage.setItem('ss_phase_day', String(manualMoonDay));
      localStorage.setItem('ss_moon_dist', 'micro');
      updateAllUI();
      showToast(currentLang === 'en' ? '🌑 Micromoon (Apogee ~407k km)' : '🌑 Микролуние (Апогей ~407 тыс. км)');
    });
    document.getElementById('moonPhaseSlider').addEventListener('input', e => {
      moonPhaseMode = 'manual';
      manualMoonDay = parseInt(e.target.value, 10) / 10;
      localStorage.setItem('ss_phase_mode', 'manual');
      localStorage.setItem('ss_phase_day', String(manualMoonDay));
      updateAllUI();
    });

    document.getElementById('resetGameBtn').addEventListener('click', () => {
      if (!confirm(currentLang === 'en' ? 'Reset all progress?' : 'Сбросить весь прогресс?')) return;
      points = 150; ownedScopes = ['binoc']; equippedScope = 'binoc';
      ownedOptics = ['ep25']; equippedEp = 'ep25'; equippedBarlow = 'none'; uhcActive = false; atlas = {};
      saveState(); updateAllUI();
    });

    // Admin
    const adminBtn = document.getElementById('openAdminBtn');
    const adminModal = document.getElementById('adminModal');
    if (isOwnerAdmin()) {
      if (adminBtn) adminBtn.style.display = 'inline-block';
    } else {
      if (adminBtn) adminBtn.remove();
      if (adminModal) adminModal.remove();
    }
    function renderAdminTargets() {
      const list = document.getElementById('admTargetList');
      if (!list) return;
      list.innerHTML = CELESTIAL_OBJECTS.map(o =>
        `<button class="q-btn" data-admtarget="${o.id}" style="text-align:left;padding:6px 8px;font-size:11px;">${o.name[currentLang]}</button>`
      ).join('');
      list.querySelectorAll('[data-admtarget]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!isOwnerAdmin()) return;
          const o = CELESTIAL_OBJECTS.find(x => x.id === btn.dataset.admtarget);
          if (!o) return;
          const oc = getObjectCoords(o);
          camAz = oc.az;
          camAlt = oc.alt;
          updateAllUI();
          adminModal.classList.remove('open');
          showToast(`🎯 Наведено: ${o.name[currentLang]}`);
        });
      });
    }
    function showBanState(reason) {
      const ov = document.getElementById('banOverlay');
      const rt = document.getElementById('banReasonText');
      if (rt) rt.textContent = reason || 'Доступ к игре ограничен администратором.';
      if (ov) ov.style.display = 'flex';
    }
    if (localStorage.getItem('ss_banned') === '1') showBanState(localStorage.getItem('ss_ban_reason'));

    let _pollingAdm = false;
    async function pollAdminCommands() {
      if (_pollingAdm) return;
      _pollingAdm = true;
      try {
        const uid = getPlayerUid();
        const [cmdRes, banRes, hidRes, globRes] = await Promise.all([
          fetch(`${FB_AS_URL}/agentscope_admin_cmds/${encodeURIComponent(uid)}.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/banned_uids/${encodeURIComponent(uid)}.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/global_broadcast.json`).catch(() => null)
        ]);
        if (hidRes && hidRes.ok) {
          cachedHiddenUids = (await hidRes.json()) || {};
          localStorage.setItem('ss_hidden_uids_cache', JSON.stringify(cachedHiddenUids));
        }
        if (banRes && banRes.ok) {
          const bData = await banRes.json();
          if (bData && bData.banned) {
            localStorage.setItem('ss_banned', '1');
            localStorage.setItem('ss_ban_reason', bData.reason || '');
            showBanState(bData.reason);
          } else if (localStorage.getItem('ss_banned') === '1') {
            localStorage.removeItem('ss_banned');
            localStorage.removeItem('ss_ban_reason');
            const ov = document.getElementById('banOverlay');
            if (ov) ov.style.display = 'none';
          }
        }
        if (globRes && globRes.ok) {
          const gMsg = await globRes.json();
          if (gMsg && gMsg.id && gMsg.text && localStorage.getItem('ss_seen_glob_id') !== String(gMsg.id)) {
            localStorage.setItem('ss_seen_glob_id', String(gMsg.id));
            showToast('📢 ' + gMsg.text, 5500);
          }
        }
        if (cmdRes && cmdRes.ok) {
          const cmds = await cmdRes.json();
          if (cmds && typeof cmds === 'object') {
            let changed = false;
            for (const [cmdId, c] of Object.entries(cmds)) {
              if (!c || typeof c !== 'object') continue;
              if (c.type === 'addPoints') { points = Math.max(0, Math.round((points || 0) + Number(c.val || 0))); changed = true; }
              else if (c.type === 'setPoints') { points = Math.max(0, Math.round(Number(c.val || 0))); changed = true; }
              else if (c.type === 'giveItem') {
                const k = c.kind, id = c.itemId;
                if (k === 'tripod' && !ownedTripods.includes(id)) { ownedTripods.push(id); equippedTripod = id; }
                else if (k === 'scope' && !ownedScopes.includes(id)) { ownedScopes.push(id); equippedScope = id; }
                else if (k === 'optic' && !ownedOptics.includes(id)) { ownedOptics.push(id); }
                else if (k === 'loc' && !ownedLocations.includes(id)) { ownedLocations.push(id); }
                changed = true;
              } else if (c.type === 'takeItem') {
                const k = c.kind, id = c.itemId;
                if (k === 'tripod' && id !== 'tripod_light') { ownedTripods = ownedTripods.filter(x => x !== id); if (equippedTripod === id) equippedTripod = 'tripod_light'; }
                else if (k === 'scope' && id !== 'binoc') { ownedScopes = ownedScopes.filter(x => x !== id); if (equippedScope === id) equippedScope = 'binoc'; }
                else if (k === 'optic' && id !== 'ep25') { ownedOptics = ownedOptics.filter(x => x !== id); if (equippedEp === id) equippedEp = 'ep25'; }
                else if (k === 'loc' && id !== 'balcony') { ownedLocations = ownedLocations.filter(x => x !== id); if (equippedLocation === id) equippedLocation = 'balcony'; }
                changed = true;
              } else if (c.type === 'grantAll') {
                ownedTripods = TRIPODS.map(t => t.id); equippedTripod = 'tripod_omni360';
                ownedScopes = TELESCOPES.filter(s => !s.adminOnly).map(s => s.id); ownedOptics = EYEPIECES.filter(e => !e.adminOnly).map(e => e.id);
                ownedLocations = LOCATIONS.filter(l => !l.adminOnly || isOwnerAdmin()).map(l => l.id); changed = true;
              } else if (c.type === 'resetInv') {
                ownedTripods = ['tripod_light']; equippedTripod = 'tripod_light';
                ownedScopes = ['binoc']; equippedScope = 'binoc';
                ownedOptics = ['ep25']; equippedEp = 'ep25'; equippedBarlow = 'none'; uhcActive = false;
                ownedLocations = ['balcony']; equippedLocation = 'balcony'; changed = true;
              } else if (c.type === 'unlockAtlas') {
                CELESTIAL_OBJECTS.forEach(o => { atlas[o.id] = Math.max(atlas[o.id] || 0, 1); }); changed = true;
              } else if (c.type === 'clearAtlas') {
                atlas = {}; changed = true;
              } else if (c.type === 'hideFromTop') {
                localStorage.setItem('ss_hide_from_top', '1'); changed = true;
              } else if (c.type === 'unhideFromTop') {
                localStorage.removeItem('ss_hide_from_top'); changed = true;
              } else if (c.type === 'wipeAll') {
                points = 150; ownedTripods = ['tripod_light']; equippedTripod = 'tripod_light';
                ownedScopes = ['binoc']; equippedScope = 'binoc'; ownedOptics = ['ep25']; equippedEp = 'ep25';
                equippedBarlow = 'none'; uhcActive = false; ownedLocations = ['balcony']; equippedLocation = 'balcony';
                atlas = {}; changed = true;
              } else if (c.type === 'notify' && c.text) {
                showToast('🛡️ Админ: ' + c.text, 5500);
              }
              await fetch(`${FB_AS_URL}/agentscope_admin_cmds/${encodeURIComponent(uid)}/${encodeURIComponent(cmdId)}.json`, { method: 'DELETE' }).catch(() => {});
            }
            if (changed) {
              saveState();
              updateAllUI();
              syncLeaderboard(true);
            }
          }
        }
      } catch {} finally {
        _pollingAdm = false;
      }
    }
    setTimeout(pollAdminCommands, 1600);
    setInterval(pollAdminCommands, 12000);

    let admPlayersCache = [];
    let admSelectedUid = null;
    let admPlayerFilter = 'all';
    function fmtAdmTs(ts) {
      if (!ts) return '—';
      try {
        const d = new Date(ts);
        return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch { return '—'; }
    }
    function fmtAdmAgo(ts) {
      if (!ts) return 'нет данных';
      const diff = Math.max(0, Date.now() - ts);
      const sec = Math.floor(diff / 1000);
      if (sec < 60) return 'только что';
      const min = Math.floor(sec / 60);
      if (min < 60) return `${min} мин назад`;
      const hr = Math.floor(min / 60);
      if (hr < 24) return `${hr} ч назад`;
      const day = Math.floor(hr / 24);
      if (day === 1) return 'вчера';
      if (day < 7) return `${day} дн назад`;
      return fmtAdmTs(ts);
    }
    function populateAdmItemSelect() {
      const sel = document.getElementById('admItemSelect');
      if (!sel) return;
      const opts = [
        ...TRIPODS.map(t => `<option value="tripod:${t.id}">🦾 ${t.name.ru}</option>`),
        ...TELESCOPES.filter(t => !t.adminOnly).map(t => `<option value="scope:${t.id}">🔭 ${t.name.ru}</option>`),
        ...EYEPIECES.filter(e => !e.adminOnly).map(e => `<option value="optic:${e.id}">${e.name ? e.name.ru : e.label}</option>`),
        ...LOCATIONS.map(l => `<option value="loc:${l.id}">📍 ${l.name.ru}</option>`)
      ];
      sel.innerHTML = opts.join('');
    }
    async function sendCmdToPlayer(targetUid, cmdObj) {
      if (!isOwnerAdmin() || !targetUid) return false;
      const res = await fetch(`${FB_AS_URL}/agentscope_admin_cmds/${encodeURIComponent(targetUid)}.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cmdObj, ts: Date.now() })
      }).catch(() => null);
      return Boolean(res && res.ok);
    }
    async function loadAdmPlayers() {
      if (!isOwnerAdmin()) return;
      const listEl = document.getElementById('admPlayersList');
      if (!listEl) return;
      listEl.innerHTML = formatAsIcons('<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:10px;">⏳ Загрузка базы игроков...</div>');
      try {
        const [dbRes, lbRes, onlRes, hidRes, banRes] = await Promise.all([
          fetch(`${FB_AS_URL}/agentscope_players.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_leaders.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_online.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/banned_uids.json`).catch(() => null)
        ]);
        const dbData = (dbRes && dbRes.ok) ? ((await dbRes.json()) || {}) : {};
        const lbData = (lbRes && lbRes.ok) ? ((await lbRes.json()) || {}) : {};
        const onlData = (onlRes && onlRes.ok) ? ((await onlRes.json()) || {}) : {};
        if (hidRes && hidRes.ok) cachedHiddenUids = (await hidRes.json()) || {};
        if (banRes && banRes.ok) cachedBannedUids = (await banRes.json()) || {};
        const now = Date.now();
        const merged = {};
        Object.values(lbData).forEach(r => {
          if (r && r.uid) merged[r.uid] = { ...r, inTop: true };
        });
        Object.values(dbData).forEach(r => {
          if (r && r.uid) {
            const prev = merged[r.uid] || {};
            merged[r.uid] = { ...prev, ...r, inTop: Boolean(prev.inTop || r.inTop) };
          }
        });
        Object.entries(onlData).forEach(([uid, o]) => {
          if (o && typeof o.ts === 'number') {
            const isNow = (now - o.ts) < 55000;
            if (merged[uid]) {
              merged[uid].onlineNow = isNow;
              merged[uid].lastSeenTs = Math.max(merged[uid].ts || 0, o.ts);
            } else if (isNow) {
              merged[uid] = { uid, name: o.name || 'Астроном', points: 0, atlasCount: 0, ts: o.ts, lastSeenTs: o.ts, onlineNow: true, inTop: false };
            }
          }
        });
        admPlayersCache = Object.values(merged).filter(x => x && x.uid).map(x => ({ ...x, lastSeenTs: Math.max(x.lastSeenTs || 0, x.ts || 0) }));
        admPlayersCache.sort((a, b) => ((b.onlineNow ? 1 : 0) - (a.onlineNow ? 1 : 0)) || ((b.lastSeenTs || 0) - (a.lastSeenTs || 0)) || ((b.points || 0) - (a.points || 0)));
        const statsEl = document.getElementById('admPlayersStats');
        if (statsEl) {
          const total = admPlayersCache.length;
          const notTop = admPlayersCache.filter(x => !x.inTop).length;
          const tgCnt = admPlayersCache.filter(x => String(x.uid).startsWith('tg_')).length;
          const onlCnt = admPlayersCache.filter(x => x.onlineNow).length;
          const dayCnt = admPlayersCache.filter(x => x.lastSeenTs && (now - x.lastSeenTs) < 86400000).length;
          statsEl.innerHTML = formatAsIcons(`БД: <b>${total}</b> • Не в топе: <b>${notTop}</b> • TG: <b>${tgCnt}</b> • За 24ч: <b>${dayCnt}</b> • 🟢 Онлайн: <b>${onlCnt}</b>`);
        }
        renderAdmPlayersList();
        renderAdmHiddenList();
      } catch {
        listEl.innerHTML = '<div style="text-align:center;color:#fca5a5;font-size:11.5px;padding:10px;">Ошибка загрузки</div>';
      }
    }
    function renderAdmPlayerInfo(rec) {
      const box = document.getElementById('admPlayerInfoBox');
      if (!box || !rec) return;
      const yn = (v) => v ? '<span style="color:#86efac;">Да</span>' : '<span style="color:#94a3b8;">Нет</span>';
      const row = (k, v) => `<div style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(148,163,184,0.1);padding:2px 0;"><span style="color:#94a3b8;">${k}</span><span style="color:#f8fafc;text-align:right;word-break:break-word;">${v}</span></div>`;
      const isTg = String(rec.uid || '').startsWith('tg_');
      const fullName = escHtml(rec.fullName || [rec.firstName, rec.lastName].filter(Boolean).join(' ') || rec.name || '—');
      const ownedSummary = [
        rec.ownedScopes ? `Трубы:${rec.ownedScopes.length}` : '',
        rec.ownedEyepieces ? `Окуляры:${rec.ownedEyepieces.length}` : '',
        rec.ownedBarlows ? `Барлоу:${rec.ownedBarlows.length}` : '',
        rec.ownedFilters ? `Фильтры:${rec.ownedFilters.length}` : '',
        rec.ownedTripods ? `Штативы:${rec.ownedTripods.length}` : '',
        rec.ownedLocations ? `Локации:${rec.ownedLocations.length}` : ''
      ].filter(Boolean).join(' • ') || '—';
      box.innerHTML = formatAsIcons(
        `<div style="font-weight:800;color:#38bdf8;margin-bottom:3px;">👤 Профиль и Telegram</div>` +
        row('UID', `<code>${escHtml(rec.uid)}</code>`) +
        row('Статус в топе', rec.inTop ? '<span style="color:#fde047;">В топе</span>' : '<span style="color:#38bdf8;">Только в БД (не в топе)</span>') +
        row('Онлайн сейчас', rec.onlineNow ? '<span style="color:#4ade80;font-weight:800;">🟢 В игре</span>' : 'Офлайн') +
        row('Имя / Ник', fullName + (rec.username ? ` (${escHtml(rec.username)})` : '')) +
        (isTg ? (
          row('TG ID', `<code>${escHtml(rec.tgId || String(rec.uid).replace('tg_', ''))}</code>`) +
          row('TG Premium', yn(rec.isPremium)) +
          row('ЛС бота разрешены', yn(rec.allowsWriteToPm)) +
          row('TG Язык / Платформа', `${escHtml(rec.tgLang || '—')} / ${escHtml(rec.tgPlatform || '—')} ${rec.tgVersion ? 'v' + escHtml(rec.tgVersion) : ''}`) +
          (rec.startParam ? row('Start param', escHtml(rec.startParam)) : '') +
          (rec.chatType ? row('Chat type', escHtml(rec.chatType)) : '')
        ) : '') +
        `<div style="font-weight:800;color:#fde047;margin:6px 0 3px;">🔭 Прогресс и снаряжение</div>` +
        row('Очки / Атлас / Кадры', `✨ ${Number(rec.points || 0).toLocaleString('ru-RU')} • 🌌 ${rec.atlasCount || 0} • 📸 ${rec.shots || 0}`) +
        row('Достижения / Альбом', `🏆 ${rec.achCount != null ? rec.achCount : '—'} • 🖼️ ${rec.albumCount != null ? rec.albumCount : '—'}`) +
        row('Версия / Язык игры', `v${escHtml(rec.appVersion || '—')} • ${escHtml(rec.lang || '—')}`) +
        row('Телескоп / Окуляр', `${escHtml(rec.scope || rec.scopeId || '—')} • ${escHtml(rec.eyepiece || rec.eyepieceId || '—')}`) +
        row('Барлоу / Фильтр / Штатив', `${escHtml(rec.barlowId || '—')} • ${escHtml(rec.filterId || '—')} • ${escHtml(rec.tripodId || '—')}`) +
        row('Локация', escHtml(rec.location || rec.locationId || '—')) +
        row('Инвентарь', escHtml(ownedSummary)) +
        `<div style="font-weight:800;color:#c4b5fd;margin:6px 0 3px;">📱 Устройство и сессия</div>` +
        row('Устройство / ОС', escHtml(rec.device || rec.platform || '—')) +
        row('Экран / Окно', `${escHtml(rec.screen || '—')} / ${escHtml(rec.viewport || '—')}`) +
        row('Часовой пояс', escHtml(rec.tz || '—')) +
        row('Источник / Входов', `${escHtml(rec.referrer || '—')} • ${rec.sessions || 1} сесс.`) +
        row('Первый вход', fmtAdmTs(rec.firstSeenTs)) +
        row('Последний раз онлайн', rec.onlineNow ? '<span style="color:#4ade80;font-weight:800;">🟢 Сейчас в игре</span>' : `${fmtAdmAgo(rec.lastSeenTs || rec.ts)} <span style="color:#94a3b8;">(${fmtAdmTs(rec.lastSeenTs || rec.ts)})</span>`) +
        (rec.userAgent ? `<div style="margin-top:4px;font-size:9px;color:#64748b;word-break:break-all;">UA: ${escHtml(rec.userAgent)}</div>` : '')
      );
    }
    function renderAdmPlayersList() {
      const listEl = document.getElementById('admPlayersList');
      if (!listEl) return;
      const q = ((document.getElementById('admPlayerSearch') || {}).value || '').trim().toLowerCase();
      const filtered = admPlayersCache.filter(r => {
        if (admPlayerFilter === 'notop' && r.inTop) return false;
        if (admPlayerFilter === 'tg' && !String(r.uid || '').startsWith('tg_')) return false;
        if (admPlayerFilter === 'online' && !r.onlineNow) return false;
        if (!q) return true;
        return [r.name, r.fullName, r.username, r.uid, r.device, r.scope, r.tz].some(v => String(v || '').toLowerCase().includes(q));
      });
      if (!filtered.length) {
        listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:10px;">Игроков не найдено</div>';
        return;
      }
      listEl.innerHTML = formatAsIcons(filtered.map(r => {
        const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[r.uid]);
        const isBan = Boolean(cachedBannedUids && cachedBannedUids[r.uid]);
        const selCls = admSelectedUid === r.uid ? 'border-color:#38bdf8;background:rgba(56,189,248,0.14);' : '';
        const topBadge = r.inTop ? '' : ' <span style="font-size:9px;color:#38bdf8;border:1px solid rgba(56,189,248,0.35);border-radius:4px;padding:0 3px;">БД</span>';
        const onlDot = r.onlineNow ? '🟢 ' : '';
        const devShort = r.device ? ` • ${escHtml(r.device)}` : '';
        const seenTs = r.lastSeenTs || r.ts || 0;
        const seenTxt = r.onlineNow ? '<span style="color:#4ade80;">в сети</span>' : `🕐 ${escHtml(fmtAdmAgo(seenTs))}`;
        return `<button class="q-btn" data-admuid="${escHtml(r.uid)}" style="display:flex;justify-content:space-between;align-items:center;text-align:left;padding:6px 8px;font-size:11px;${selCls}">
          <span>${onlDot}<strong>${escHtml(r.name || 'Астроном')}</strong>${topBadge} ${isHid ? '👻' : ''} ${isBan ? '🚫' : ''}<br><span style="font-size:9.5px;color:#94a3b8;">${seenTxt} • ${escHtml(r.uid)} • 🔭 ${r.atlasCount || 0}${devShort}</span></span>
          <span style="color:#fde047;font-weight:800;white-space:nowrap;">✨ ${Number(r.points || 0).toLocaleString('ru-RU')}</span>
        </button>`;
      }).join(''));
      listEl.querySelectorAll('[data-admuid]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!isOwnerAdmin()) return;
          admSelectedUid = btn.dataset.admuid;
          const rec = admPlayersCache.find(x => x.uid === admSelectedUid);
          if (!rec) return;
          document.getElementById('admPlayerPanel').style.display = 'block';
          document.getElementById('admSelName').textContent = rec.name || 'Астроном';
          document.getElementById('admSelMeta').innerHTML = formatAsIcons(`${rec.uid} • ✨ ${Number(rec.points || 0).toLocaleString('ru-RU')} • 🔭 ${rec.atlasCount || 0}`);
          renderAdmPlayerInfo(rec);
          const isBan = Boolean(cachedBannedUids && cachedBannedUids[rec.uid]);
          const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[rec.uid]);
          document.getElementById('admPlBanToggleBtn').innerHTML = formatAsIcons(isBan ? '✅ Разбанить' : '🚫 Забанить');
          document.getElementById('admPlToggleHideBtn').innerHTML = formatAsIcons(isHid ? '👁️ Вернуть в топ' : '👻 Скрыть из топа');
          renderAdmPlayersList();
        });
      });
    }
    document.querySelectorAll('#admPlayerFilters [data-admfilter]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isOwnerAdmin()) return;
        admPlayerFilter = btn.dataset.admfilter || 'all';
        document.querySelectorAll('#admPlayerFilters [data-admfilter]').forEach(b => b.classList.toggle('active', b === btn));
        renderAdmPlayersList();
      });
    });
    function renderAdmHiddenList() {
      const box = document.getElementById('admHiddenUidsList');
      if (!box) return;
      const entries = Object.keys(cachedHiddenUids || {});
      if (!entries.length) {
        box.innerHTML = '<div style="font-size:11px;color:#94a3b8;">Пока список пуст (твой @agentikss скрыт автоматически)</div>';
        return;
      }
      box.innerHTML = entries.map(k => `<div style="display:flex;justify-content:space-between;align-items:center;background:rgba(15,23,42,0.85);border:1px solid rgba(168,85,247,0.25);border-radius:8px;padding:4px 8px;font-size:11px;">
        <span>${escHtml(k)}</span>
        <button class="q-btn" data-unhideuid="${escHtml(k)}" style="padding:2px 7px;font-size:10px;color:#86efac;">Вернуть</button>
      </div>`).join('');
      box.querySelectorAll('[data-unhideuid]').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!isOwnerAdmin()) return;
          const k = btn.dataset.unhideuid;
          await fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids/${encodeURIComponent(k)}.json`, { method: 'DELETE' }).catch(() => {});
          delete cachedHiddenUids[k];
          renderAdmHiddenList();
          renderAdmPlayersList();
        });
      });
    }
    document.querySelectorAll('#adminSectionTabs .fb-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isOwnerAdmin()) return;
        document.querySelectorAll('#adminSectionTabs .fb-tab').forEach(b => b.classList.toggle('active', b === btn));
        const t = btn.dataset.admtab;
        document.getElementById('admTabTools').style.display = t === 'tools' ? 'block' : 'none';
        document.getElementById('admTabPlayers').style.display = t === 'players' ? 'block' : 'none';
        document.getElementById('admTabGlobal').style.display = t === 'global' ? 'block' : 'none';
        if (t === 'players') { populateAdmItemSelect(); loadAdmPlayers(); }
        if (t === 'global') loadAdmPlayers();
      });
    });
    const _admBotTok = document.getElementById('admBotTokenInput');
    if (_admBotTok) {
      _admBotTok.value = localStorage.getItem('ss_adm_bot_token') || '';
      _admBotTok.addEventListener('input', () => {
        try { localStorage.setItem('ss_adm_bot_token', _admBotTok.value.trim()); } catch {}
      });
    }
    const DEFAULT_ADM_BOT_BANNER = 'data:image/jpeg;base64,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';
    let _admSavedPhotoB64 = localStorage.getItem('ss_adm_bot_photo_b64');
    if (_admSavedPhotoB64 === null) _admSavedPhotoB64 = DEFAULT_ADM_BOT_BANNER;
    let _admSavedPhotoName = localStorage.getItem('ss_adm_bot_photo_name') || 'agentscope_banner.jpg';
    const _admBotFile = document.getElementById('admBotPhotoFile');
    const _admBotFileName = document.getElementById('admBotPhotoName');
    const _admBotClearPhoto = document.getElementById('admBotClearPhotoBtn');
    const _admBotPhotoUrlEl = document.getElementById('admBotPhotoUrl');
    if (_admBotPhotoUrlEl) {
      _admBotPhotoUrlEl.value = localStorage.getItem('ss_adm_bot_photo_url') || '';
      _admBotPhotoUrlEl.addEventListener('input', () => {
        try { localStorage.setItem('ss_adm_bot_photo_url', _admBotPhotoUrlEl.value.trim()); } catch {}
      });
    }
    const updateAdmPhotoLabel = () => {
      if (!_admBotFileName) return;
      if (_admSavedPhotoB64 && _admSavedPhotoB64 !== 'none') {
        _admBotFileName.style.display = 'block';
        _admBotFileName.textContent = '🖼️ Прикреплено: ' + _admSavedPhotoName;
      } else {
        _admBotFileName.style.display = 'none';
        _admBotFileName.textContent = '';
      }
    };
    updateAdmPhotoLabel();
    if (_admBotFile) {
      _admBotFile.addEventListener('change', () => {
        const f = _admBotFile.files && _admBotFile.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          _admSavedPhotoB64 = String(rd.result || '');
          _admSavedPhotoName = f.name || 'banner.jpg';
          try {
            localStorage.setItem('ss_adm_bot_photo_b64', _admSavedPhotoB64);
            localStorage.setItem('ss_adm_bot_photo_name', _admSavedPhotoName);
          } catch {}
          updateAdmPhotoLabel();
        };
        rd.readAsDataURL(f);
      });
    }
    if (_admBotClearPhoto) {
      _admBotClearPhoto.addEventListener('click', () => {
        if (_admBotFile) _admBotFile.value = '';
        if (_admBotPhotoUrlEl) _admBotPhotoUrlEl.value = '';
        _admSavedPhotoB64 = 'none';
        _admSavedPhotoName = '';
        try {
          localStorage.setItem('ss_adm_bot_photo_b64', 'none');
          localStorage.removeItem('ss_adm_bot_photo_url');
        } catch {}
        updateAdmPhotoLabel();
      });
    }
    const _admBotBtn = document.getElementById('admSendBotDmBtn');
    if (_admBotBtn) {
      _admBotBtn.addEventListener('click', async () => {
        if (!isOwnerAdmin()) return;
        const token = ((document.getElementById('admBotTokenInput') || {}).value || '').trim();
        const msg = ((document.getElementById('admBotMsgInput') || {}).value || '').trim();
        const mode = ((document.getElementById('admBotFilterSelect') || {}).value || 'inactive3d');
        const stEl = document.getElementById('admBotStatus');
        if (!token || !token.includes(':')) return showToast('⚠️ Вставь токен бота от @BotFather');
        if (!msg) return showToast('⚠️ Введи текст сообщения');
        try { localStorage.setItem('ss_adm_bot_token', token); } catch {}
        _admBotBtn.disabled = true;
        if (stEl) stEl.textContent = '⏳ Загрузка списка игроков...';
        try {
          let targets = [];
          if (mode === 'self') {
            const myUid = getPlayerUid();
            if (myUid.startsWith('tg_')) {
              targets.push(myUid.slice(3));
            } else if (isOwnerAdmin()) {
              const hidTg = Object.keys(cachedHiddenUids || {}).find(k => String(k).startsWith('tg_'));
              targets.push(hidTg ? String(hidTg).slice(3) : '1122698145');
            }
          } else {
            const res = await fetch(`${FB_AS_URL}/agentscope_leaders.json`);
            const data = res.ok ? (await res.json()) : {};
            const nowMs = Date.now();
            const threeDays = 3 * 86400000;
            Object.entries(data || {}).forEach(([k, rec]) => {
              const uid = (rec && rec.uid) ? String(rec.uid) : String(k);
              if (!uid.startsWith('tg_')) return;
              if (mode === 'inactive3d' && rec && typeof rec.ts === 'number' && (nowMs - rec.ts) < threeDays) return;
              targets.push(uid.slice(3));
            });
          }
          if (!targets.length) {
            if (stEl) stEl.textContent = 'Нет подходящих игроков для рассылки.';
            _admBotBtn.disabled = false;
            return;
          }
          let okCnt = 0, failCnt = 0;
          for (let i = 0; i < targets.length; i++) {
            const chatId = targets[i];
            if (stEl) stEl.textContent = `⏳ Отправка ${i + 1} / ${targets.length}...`;
            try {
              const photoUrl = ((document.getElementById('admBotPhotoUrl') || {}).value || '').trim();
              const photoFileEl = document.getElementById('admBotPhotoFile');
              const photoFile = (photoFileEl && photoFileEl.files && photoFileEl.files[0]) ? photoFileEl.files[0] : null;
              const savedDataUrl = (_admSavedPhotoB64 && _admSavedPhotoB64 !== 'none' && _admSavedPhotoB64.startsWith('data:image')) ? _admSavedPhotoB64 : null;
              const markupObj = {
                inline_keyboard: [[{ text: '🔭 Открыть телескоп', web_app: { url: 'https://agent-scope-3d.maryan000274.workers.dev' } }]]
              };
              let r;
              if (photoFile || savedDataUrl) {
                const fd = new FormData();
                fd.append('chat_id', chatId);
                if (photoFile) {
                  fd.append('photo', photoFile);
                } else {
                  const pBlob = await (await fetch(savedDataUrl)).blob();
                  fd.append('photo', pBlob, _admSavedPhotoName || 'agentscope_banner.jpg');
                }
                fd.append('caption', msg);
                fd.append('parse_mode', 'HTML');
                fd.append('reply_markup', JSON.stringify(markupObj));
                r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: 'POST', body: fd });
              } else if (photoUrl) {
                r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    chat_id: chatId,
                    photo: photoUrl,
                    caption: msg,
                    parse_mode: 'HTML',
                    reply_markup: markupObj
                  })
                });
              } else {
                r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    chat_id: chatId,
                    text: msg,
                    parse_mode: 'HTML',
                    reply_markup: markupObj
                  })
                });
              }
              const j = await r.json().catch(() => ({}));
              if (j && j.ok) okCnt++; else failCnt++;
            } catch {
              failCnt++;
            }
            await new Promise(res => setTimeout(res, 65));
          }
          if (stEl) stEl.textContent = `✅ Готово! Доставлено: ${okCnt}, не доставлено: ${failCnt}`;
          showToast(`📢 Рассылка завершена: ${okCnt} доставлено`);
        } catch {
          if (stEl) stEl.textContent = '❌ Ошибка сети при рассылке';
        }
        _admBotBtn.disabled = false;
      });
    }

    const _srch = document.getElementById('admPlayerSearch');
    if (_srch) _srch.addEventListener('input', renderAdmPlayersList);
    const _refPl = document.getElementById('admRefreshPlayersBtn');
    if (_refPl) _refPl.addEventListener('click', loadAdmPlayers);
    const _clsPl = document.getElementById('admClosePlayerBtn');
    if (_clsPl) _clsPl.addEventListener('click', () => { admSelectedUid = null; document.getElementById('admPlayerPanel').style.display = 'none'; renderAdmPlayersList(); });

    const bindPlAction = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', async () => { if (!isOwnerAdmin() || !admSelectedUid) return; await fn(admSelectedUid); });
    };
    bindPlAction('admPlAddPtsBtn', async (uid) => {
      const v = Math.max(1, Number(document.getElementById('admPtsAmount').value || 0));
      await sendCmdToPlayer(uid, { type: 'addPoints', val: v });
      const rec = admPlayersCache.find(x => x.uid === uid);
      if (rec) {
        rec.points = Math.max(0, (rec.points || 0) + v);
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}/points.json`, { method: 'PUT', body: JSON.stringify(rec.points) }).catch(() => {});
        renderAdmPlayersList();
      }
      showToast(`✅ Выдано +${v} ✨`);
    });
    bindPlAction('admPlSubPtsBtn', async (uid) => {
      const v = Math.max(1, Number(document.getElementById('admPtsAmount').value || 0));
      await sendCmdToPlayer(uid, { type: 'addPoints', val: -v });
      const rec = admPlayersCache.find(x => x.uid === uid);
      if (rec) {
        rec.points = Math.max(0, (rec.points || 0) - v);
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}/points.json`, { method: 'PUT', body: JSON.stringify(rec.points) }).catch(() => {});
        renderAdmPlayersList();
      }
      showToast(`✅ Снято −${v} ✨`);
    });
    bindPlAction('admPlSetPtsBtn', async (uid) => {
      const v = Math.max(0, Number(document.getElementById('admPtsAmount').value || 0));
      await sendCmdToPlayer(uid, { type: 'setPoints', val: v });
      const rec = admPlayersCache.find(x => x.uid === uid);
      if (rec) {
        rec.points = v;
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}/points.json`, { method: 'PUT', body: JSON.stringify(v) }).catch(() => {});
        renderAdmPlayersList();
      }
      showToast(`✅ Установлено ${v} ✨`);
    });
    bindPlAction('admPlZeroPtsBtn', async (uid) => {
      await sendCmdToPlayer(uid, { type: 'setPoints', val: 0 });
      const rec = admPlayersCache.find(x => x.uid === uid);
      if (rec) {
        rec.points = 0;
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}/points.json`, { method: 'PUT', body: '0' }).catch(() => {});
        renderAdmPlayersList();
      }
      showToast('✅ Очки обнулены');
    });
    bindPlAction('admPlGiveItemBtn', async (uid) => {
      const [kind, itemId] = String(document.getElementById('admItemSelect').value || '').split(':');
      if (!kind || !itemId) return;
      await sendCmdToPlayer(uid, { type: 'giveItem', kind, itemId });
      showToast('✅ Предмет выдан игроку');
    });
    bindPlAction('admPlTakeItemBtn', async (uid) => {
      const [kind, itemId] = String(document.getElementById('admItemSelect').value || '').split(':');
      if (!kind || !itemId) return;
      await sendCmdToPlayer(uid, { type: 'takeItem', kind, itemId });
      showToast('✅ Предмет изъят у игрока');
    });
    bindPlAction('admPlGrantAllBtn', async (uid) => { await sendCmdToPlayer(uid, { type: 'grantAll' }); showToast('🔓 Выдано всё оборудование'); });
    bindPlAction('admPlResetInvBtn', async (uid) => { await sendCmdToPlayer(uid, { type: 'resetInv' }); showToast('🔒 Инвентарь сброшен'); });
    bindPlAction('admPlFullAtlasBtn', async (uid) => { await sendCmdToPlayer(uid, { type: 'unlockAtlas' }); showToast('🌌 Атлас открыт игроку'); });
    bindPlAction('admPlClearAtlasBtn', async (uid) => { await sendCmdToPlayer(uid, { type: 'clearAtlas' }); showToast('🧹 Атлас игрока очищен'); });
    bindPlAction('admPlToggleHideBtn', async (uid) => {
      const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[uid]);
      if (isHid) {
        await fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
        delete cachedHiddenUids[uid];
        await sendCmdToPlayer(uid, { type: 'unhideFromTop' });
        showToast('👁️ Игрок возвращён в топ');
      } else {
        await fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids/${encodeURIComponent(uid)}.json`, { method: 'PUT', body: 'true' }).catch(() => {});
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
        cachedHiddenUids[uid] = true;
        await sendCmdToPlayer(uid, { type: 'hideFromTop' });
        showToast('👻 Игрок скрыт из топа');
      }
      renderAdmHiddenList();
      renderAdmPlayersList();
    });
    bindPlAction('admPlDelTopBtn', async (uid) => {
      await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
      admPlayersCache = admPlayersCache.filter(x => x.uid !== uid);
      admSelectedUid = null;
      document.getElementById('admPlayerPanel').style.display = 'none';
      renderAdmPlayersList();
      showToast('🗑️ Удалён из топа');
    });
    bindPlAction('admPlSendMsgBtn', async (uid) => {
      const txt = (document.getElementById('admPmText').value || '').trim();
      if (!txt) return;
      await sendCmdToPlayer(uid, { type: 'notify', text: txt });
      document.getElementById('admPmText').value = '';
      showToast('📩 Сообщение отправлено');
    });
    bindPlAction('admPlBanToggleBtn', async (uid) => {
      const isBan = Boolean(cachedBannedUids && cachedBannedUids[uid]);
      if (isBan) {
        await fetch(`${FB_AS_URL}/agentscope_admin/banned_uids/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
        delete cachedBannedUids[uid];
        showToast('✅ Игрок разбанен');
      } else {
        const reason = prompt('Причина бана (необязательно):', 'Нарушение правил игры') || 'Нарушение правил игры';
        await fetch(`${FB_AS_URL}/agentscope_admin/banned_uids/${encodeURIComponent(uid)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ banned: true, reason, ts: Date.now() })
        }).catch(() => {});
        await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
        cachedBannedUids[uid] = { banned: true, reason };
        showToast('🚫 Игрок забанен');
      }
      document.getElementById('admPlBanToggleBtn').innerHTML = formatAsIcons(cachedBannedUids[uid] ? '✅ Разбанить' : '🚫 Забанить');
      renderAdmPlayersList();
    });
    bindPlAction('admPlWipeBtn', async (uid) => {
      if (!confirm('Точно полностью вайпнуть этот аккаунт?')) return;
      await sendCmdToPlayer(uid, { type: 'wipeAll' });
      await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
      showToast('💥 Полный вайп отправлен');
    });

    const _hideSelfBtn = document.getElementById('admHideSelfTopBtn');
    if (_hideSelfBtn) _hideSelfBtn.addEventListener('click', async () => {
      if (!isOwnerAdmin()) return;
      const uid = getPlayerUid();
      localStorage.setItem('ss_hide_from_top', '1');
      await fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids/${encodeURIComponent(uid)}.json`, { method: 'PUT', body: 'true' }).catch(() => {});
      await fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
      cachedHiddenUids[uid] = true;
      showToast('👻 Этот аккаунт скрыт из топа');
    });
    const _sendGlob = document.getElementById('admSendGlobalBtn');
    if (_sendGlob) _sendGlob.addEventListener('click', async () => {
      if (!isOwnerAdmin()) return;
      const txt = (document.getElementById('admGlobalMsgInput').value || '').trim();
      if (!txt) return;
      await fetch(`${FB_AS_URL}/agentscope_admin/global_broadcast.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: Date.now(), text: txt })
      }).catch(() => {});
      document.getElementById('admGlobalMsgInput').value = '';
      showToast('📢 Объявление разослано всем!');
    });
    const _clrGlob = document.getElementById('admClearGlobalBtn');
    if (_clrGlob) _clrGlob.addEventListener('click', async () => {
      if (!isOwnerAdmin()) return;
      await fetch(`${FB_AS_URL}/agentscope_admin/global_broadcast.json`, { method: 'DELETE' }).catch(() => {});
      showToast('🧹 Глобальное объявление убрано');
    });
    const _addHideBtn = document.getElementById('admAddHideUidBtn');
    if (_addHideBtn) _addHideBtn.addEventListener('click', async () => {
      if (!isOwnerAdmin()) return;
      const val = (document.getElementById('admManualHideUid').value || '').trim().toLowerCase();
      if (!val) return;
      await fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids/${encodeURIComponent(val)}.json`, { method: 'PUT', body: 'true' }).catch(() => {});
      cachedHiddenUids[val] = true;
      document.getElementById('admManualHideUid').value = '';
      renderAdmHiddenList();
      renderAdmPlayersList();
      showToast(`👻 ${val} скрыт из топа`);
    });

    if (adminBtn && adminModal) adminBtn.addEventListener('click', () => { if (!isOwnerAdmin()) return; renderAdminTargets(); adminModal.classList.add('open'); });
    const _closeAdmBtn = document.getElementById('closeAdminBtn');
    if (_closeAdmBtn && adminModal) _closeAdmBtn.addEventListener('click', () => adminModal.classList.remove('open'));
    const _admAddPtsBtn = document.getElementById('admAddPtsBtn');
    if (_admAddPtsBtn) _admAddPtsBtn.addEventListener('click', () => { if (!isOwnerAdmin()) return; points += 10000; saveState(); updateAllUI(); showToast('+10 000 ✨'); });
    const _admUnlockAllBtn = document.getElementById('admUnlockAllBtn');
    if (_admUnlockAllBtn) _admUnlockAllBtn.addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      ownedTripods = TRIPODS.map(t => t.id);
      equippedTripod = 'tripod_omni360';
      ownedScopes = TELESCOPES.map(s => s.id);
      ownedOptics = EYEPIECES.map(e => e.id);
      ownedLocations = LOCATIONS.map(l => l.id);
      saveState(); updateAllUI(); showToast('🔓 Всё открыто!');
    });
    const _admSnapFocusBtn = document.getElementById('admSnapFocusBtn');
    if (_admSnapFocusBtn) _admSnapFocusBtn.addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      const { obj } = getNearestObjectInView();
      if (!obj) return showToast('Наведи на объект');
      focusVal = getIdealFocusForObj(obj);
      document.getElementById('focusSlider').value = focusVal;
      updateAllUI();
    });
    const _admSpawnEventBtn = document.getElementById('admSpawnEventBtn');
    if (_admSpawnEventBtn && adminModal) _admSpawnEventBtn.addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      spawnRareEvent();
      const oc = getObjectCoords(activeRareEvent);
      camAz = oc.az; camAlt = oc.alt;
      updateAllUI();
      adminModal.classList.remove('open');
    });
    const admSkipBtn = document.getElementById('admSkipGoToBtn');
    if (admSkipBtn) admSkipBtn.addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      if (!completeGoToInstant()) return showToast('Автонаводка сейчас не идёт');
      adminModal.classList.remove('open');
    });
    function renderProcessedShot() {
      const raw = window._rawShotCanvas;
      const meta = window._rawShotMeta;
      if (!raw || !meta) return;
      const sharpVal = parseInt((document.getElementById('shotSharpSlider') || {}).value || '15', 10);
      const contrastVal = parseInt((document.getElementById('shotContrastSlider') || {}).value || '105', 10);
      const satVal = parseInt((document.getElementById('shotSatSlider') || {}).value || '108', 10);
      const tempVal = parseInt((document.getElementById('shotTempSlider') || {}).value || '0', 10);
      const showFrame = (document.getElementById('shotFrameToggle') || {}).checked !== false;

      const proc = document.createElement('canvas');
      proc.width = 780; proc.height = 780;
      const pg = proc.getContext('2d');
      const sep = tempVal > 0 ? Math.round(tempVal * 1.4) : 0;
      const hue = tempVal < 0 ? Math.round(tempVal * 0.9) : 0;
      pg.filter = `contrast(${contrastVal}%) saturate(${satVal}%) sepia(${sep}%) hue-rotate(${hue}deg)`;
      pg.drawImage(raw, 0, 0, 780, 780);
      pg.filter = 'none';

      // Fast 3x3 unsharp mask when sharpVal > 0
      if (sharpVal > 2) {
        const amt = sharpVal / 130;
        const imgD = pg.getImageData(0, 0, 780, 780);
        const src = new Uint8ClampedArray(imgD.data);
        const dst = imgD.data;
        const w = 780, h = 780;
        for (let y = 1; y < h - 1; y++) {
          const row = y * w;
          for (let x = 1; x < w - 1; x++) {
            const idx = (row + x) * 4;
            for (let c = 0; c < 3; c++) {
              const center = src[idx + c];
              const neighbors = (src[idx - 4 + c] + src[idx + 4 + c] + src[idx - w * 4 + c] + src[idx + w * 4 + c]) * 0.25;
              dst[idx + c] = Math.max(0, Math.min(255, center + (center - neighbors) * amt));
            }
          }
        }
        pg.putImageData(imgD, 0, 0);
      }

      const card = document.createElement('canvas');
      card.width = 1080; card.height = 1080;
      const g = card.getContext('2d');
      g.fillStyle = '#020510';
      g.fillRect(0, 0, 1080, 1080);
      if (showFrame) {
        g.save();
        g.beginPath(); g.arc(540, 460, 390, 0, Math.PI * 2); g.clip();
        g.drawImage(proc, 150, 70, 780, 780);
        g.restore();
        g.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        g.lineWidth = 6;
        g.beginPath(); g.arc(540, 460, 392, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#f8fafc';
        g.font = '800 44px "Exo 2", system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(meta.title, 540, 925);
        g.fillStyle = '#7dd3fc';
        g.font = '600 28px "Exo 2", system-ui, sans-serif';
        g.fillText(`${meta.scopeName} • ${meta.mag}x${meta.filterTag} • ${meta.locName}`, 540, 975);
        g.fillStyle = '#94a3b8';
        g.font = '600 24px "Exo 2", system-ui, sans-serif';
        g.fillText('AgentScope 3D • @AgentScopeGameBot', 540, 1025);
      } else {
        g.drawImage(proc, 0, 0, 1080, 1080);
      }
      const dataUrl = card.toDataURL('image/png');
      window._lastShotDataUrl = dataUrl;
      document.getElementById('shotPreviewImg').src = dataUrl;
    }
    ['shotSharpSlider', 'shotContrastSlider', 'shotSatSlider', 'shotTempSlider', 'shotFrameToggle'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', renderProcessedShot);
    });
    const rstEdBtn = document.getElementById('shotResetEditBtn');
    if (rstEdBtn) rstEdBtn.addEventListener('click', () => {
      document.getElementById('shotSharpSlider').value = 15;
      document.getElementById('shotContrastSlider').value = 105;
      document.getElementById('shotSatSlider').value = 108;
      document.getElementById('shotTempSlider').value = 0;
      document.getElementById('shotFrameToggle').checked = true;
      renderProcessedShot();
    });
    document.getElementById('shareShotBtn').addEventListener('click', async () => {
      const raw = document.createElement('canvas');
      raw.width = 780; raw.height = 780;
      const rg = raw.getContext('2d');
      applyFovStarSizing(camera.fov);
      renderer.render(scene, camera);
      const cw = skyCanvas.width || 1, ch = skyCanvas.height || 1;
      const side = Math.min(cw, ch);
      rg.drawImage(skyCanvas, (cw - side) / 2, (ch - side) * 0.42, side, side, 0, 0, 780, 780);
      const { obj } = getNearestObjectInView();
      const sc = getScope();
      const mag = nakedEyeMode ? 1 : getMagnification();
      const title = obj ? obj.name[currentLang] : (currentLang === 'en' ? 'Deep Night Sky' : 'Ночное небо');
      const fObj = (typeof getFilter === 'function') ? getFilter() : { id: 'none' };
      const fTag = fObj.id !== 'none' ? ` • ${fObj.label[currentLang] || fObj.label.ru}` : '';
      window._rawShotCanvas = raw;
      window._rawShotMeta = { title, scopeName: sc.name[currentLang], mag, filterTag: fTag, locName: getLocation().name[currentLang] };
      window._lastShotTitle = title;
      window._lastShotMag = mag;
      renderProcessedShot();
      document.getElementById('shotModal').classList.add('open');
    });
    document.getElementById('closeShotBtn').addEventListener('click', () => {
      document.getElementById('shotModal').classList.remove('open');
    });
    document.getElementById('shotModal').addEventListener('click', (e) => {
      if (e.target.id === 'shotModal') e.currentTarget.classList.remove('open');
    });
    const FB_AS_URL = 'https://agenttap-9600c-default-rtdb.europe-west1.firebasedatabase.app';
    let currentIdeaTab = 'voting';
    let currentBugTab = 'new';
    let cachedIdeas = safeJsonParse(localStorage.getItem('ss_ideas_cache'), []);
    let cachedBugs = safeJsonParse(localStorage.getItem('ss_bugs_cache'), []);
    let votedIdeas = safeJsonParse(localStorage.getItem('ss_voted_ideas'), []);
    let votedBugs = safeJsonParse(localStorage.getItem('ss_voted_bugs'), []);

    function getTgAuthor() {
      try {
        const u = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user;
        if (u) return u.username ? '@' + u.username : (u.first_name || 'Астроном');
      } catch {}
      const custom = (localStorage.getItem('ss_guest_name') || '').trim();
      if (custom) return custom;
      return currentLang === 'en' ? 'Astronomer' : 'Астроном';
    }
    function getPlayerUid() {
      try {
        const u = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user;
        if (u && u.id) return 'tg_' + String(u.id);
      } catch {}
      let uid = localStorage.getItem('ss_uid');
      if (!uid) {
        uid = 'loc_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('ss_uid', uid);
      }
      return uid;
    }
    let cachedHiddenUids = safeJsonParse(localStorage.getItem('ss_hidden_uids_cache'), {});
    let cachedBannedUids = {};
    function isHiddenLeaderRecord(rec) {
      if (!rec) return true;
      if (rec.hidden) return true;
      const u = String(rec.uid || '');
      const n = String(rec.name || '').toLowerCase().replace(/^@/, '');
      if (n === 'agentikss') return true;
      if (u.startsWith('loc_') && (rec.points || 0) < 100 && (rec.atlasCount || 0) < 1) return true;
      if (cachedHiddenUids && (cachedHiddenUids[u] || cachedHiddenUids[n] || cachedHiddenUids['@' + n])) return true;
      if (cachedBannedUids && cachedBannedUids[u]) return true;
      return false;
    }
    function isSelfHiddenFromTop() {
      if (isOwnerAdmin()) return true;
      if (localStorage.getItem('ss_hide_from_top') === '1') return true;
      const uid = getPlayerUid();
      const nm = getTgAuthor().toLowerCase().replace(/^@/, '');
      return Boolean(cachedHiddenUids && (cachedHiddenUids[uid] || cachedHiddenUids[nm] || cachedHiddenUids['@' + nm]));
    }
    let _lastLbSync = 0;
    let _activeLbTab = 'points';
    let _cachedLbRows = [];
    function getAstroLeague(pts) {
      const p = Number(pts || 0);
      if (p >= 500000) return { icon: '👑', name: currentLang === 'en' ? 'Cosmos Master' : 'Мастер Космоса' };
      if (p >= 100000) return { icon: '🌌', name: currentLang === 'en' ? 'Sky Keeper' : 'Хранитель неба' };
      if (p >= 25000) return { icon: '🪐', name: currentLang === 'en' ? 'Astrophotographer' : 'Астрофотограф' };
      if (p >= 5000) return { icon: '🌙', name: currentLang === 'en' ? 'Stargazer' : 'Любитель' };
      return { icon: '🔭', name: currentLang === 'en' ? 'Observer' : 'Наблюдатель' };
    }
    let _liveOnlineCount = 1;
    async function syncOnlinePresence() {
      try {
        const uid = getPlayerUid();
        const now = Date.now();
        await fetch(`${FB_AS_URL}/agentscope_online/${encodeURIComponent(uid)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ts: now, name: getTgAuthor() })
        }).catch(() => {});
        const res = await fetch(`${FB_AS_URL}/agentscope_online.json`).catch(() => null);
        let cnt = 1;
        if (res && res.ok) {
          const data = (await res.json()) || {};
          const active = Object.values(data).filter(x => x && typeof x.ts === 'number' && (now - x.ts) < 55000);
          cnt = Math.max(1, active.length);
        }
        _liveOnlineCount = cnt;
        const vEl = document.getElementById('onlineCountVal');
        if (vEl) vEl.textContent = String(cnt);
        const bEl = document.getElementById('lbOnlineBadge');
        if (bEl) bEl.textContent = currentLang === 'en' ? `🟢 ${cnt} online` : `🟢 ${cnt} онлайн`;
      } catch {}
    }
    const _onlinePillEl = document.getElementById('onlineCountPill');
    if (_onlinePillEl) {
      _onlinePillEl.addEventListener('click', () => {
        syncOnlinePresence();
        showToast(currentLang === 'en' ? `🟢 Players online right now: ${_liveOnlineCount}` : `🟢 Сейчас в игре: ${_liveOnlineCount} чел.`);
      });
    }
    window.addEventListener('pagehide', () => {
      try {
        const uid = getPlayerUid();
        const exitTs = Date.now();
        fetch(`${FB_AS_URL}/agentscope_players/${encodeURIComponent(uid)}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ts: exitTs }),
          keepalive: true
        }).catch(() => {});
        fetch(`${FB_AS_URL}/agentscope_online/${encodeURIComponent(uid)}.json`, { method: 'DELETE', keepalive: true }).catch(() => {});
      } catch {}
    });
    setTimeout(syncOnlinePresence, 1500);
    setInterval(syncOnlinePresence, 20000);

    let _lastPlayerDbSync = 0;
    function getDeviceSummary() {
      const ua = navigator.userAgent || '';
      let os = 'Desktop';
      if (/Android\s*([\d.]+)?/i.test(ua)) os = 'Android ' + (RegExp.$1 || '').trim();
      else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
      else if (/Windows/i.test(ua)) os = 'Windows';
      else if (/Mac OS X/i.test(ua)) os = 'macOS';
      else if (/Linux/i.test(ua)) os = 'Linux';
      let br = '';
      if (/Telegram/i.test(ua)) br = 'TG WebView';
      else if (/EdgA?\/([\d]+)/i.test(ua)) br = 'Edge';
      else if (/Chrome\/([\d]+)/i.test(ua)) br = 'Chrome ' + RegExp.$1;
      else if (/Firefox\/([\d]+)/i.test(ua)) br = 'Firefox ' + RegExp.$1;
      else if (/Safari/i.test(ua)) br = 'Safari';
      return (os + (br ? ' • ' + br : '')).trim();
    }
    function syncPlayerDb(force = false) {
      const now = Date.now();
      if (!force && now - _lastPlayerDbSync < 12000) return;
      _lastPlayerDbSync = now;
      try {
        const uid = getPlayerUid();
        let firstSeenTs = Number(localStorage.getItem('ss_first_seen_ts') || 0);
        if (!firstSeenTs) {
          firstSeenTs = now;
          localStorage.setItem('ss_first_seen_ts', String(firstSeenTs));
        }
        if (!window._ssSessionCounted) {
          window._ssSessionCounted = true;
          const prevS = Number(localStorage.getItem('ss_sessions_count') || 0) + 1;
          localStorage.setItem('ss_sessions_count', String(prevS));
        }
        const sessions = Number(localStorage.getItem('ss_sessions_count') || 1);
        const tgWa = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
        const tgUnsafe = (tgWa && tgWa.initDataUnsafe) ? tgWa.initDataUnsafe : {};
        const tgUser = tgUnsafe.user || null;
        const sc = getScope();
        const ep = (typeof getEyepiece === 'function') ? getEyepiece() : null;
        const loc = (typeof getLocation === 'function') ? getLocation() : null;
        const shotsTotal = Math.max((photoAlbum || []).length, Object.values(atlas || {}).reduce((s, r) => s + (r.count || 1), 0));
        let tz = '';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
        const rec = {
          uid,
          name: getTgAuthor(),
          tgId: tgUser && tgUser.id ? String(tgUser.id) : '',
          username: tgUser && tgUser.username ? '@' + tgUser.username : '',
          firstName: tgUser && tgUser.first_name ? tgUser.first_name : '',
          lastName: tgUser && tgUser.last_name ? tgUser.last_name : '',
          fullName: tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') : getTgAuthor(),
          tgLang: tgUser && tgUser.language_code ? tgUser.language_code : '',
          isPremium: Boolean(tgUser && tgUser.is_premium),
          allowsWriteToPm: Boolean(tgUser && tgUser.allows_write_to_pm),
          startParam: tgUnsafe.start_param || '',
          chatType: tgUnsafe.chat_type || '',
          tgPlatform: (tgWa && tgWa.platform) ? tgWa.platform : '',
          tgVersion: (tgWa && tgWa.version) ? tgWa.version : '',
          points: Math.round(points || 0),
          atlasCount: Object.keys(atlas || {}).length,
          atlasList: Object.keys(atlas || {}),
          shots: shotsTotal,
          albumCount: (photoAlbum || []).length,
          achCount: Object.keys(unlockedAch || {}).length,
          achList: Object.keys(unlockedAch || {}),
          appVersion: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '5.46.72',
          lang: currentLang,
          inTop: !isSelfHiddenFromTop(),
          scopeId: sc ? sc.id : '',
          scope: (sc && sc.name && (sc.name[currentLang] || sc.name.ru || sc.name.en)) || '',
          eyepieceId: ep ? ep.id : '',
          eyepiece: ep ? (ep.label || (ep.name && (ep.name.ru || ep.name.en)) || ep.id) : '',
          barlowId: typeof equippedBarlow !== 'undefined' ? equippedBarlow : '',
          filterId: typeof equippedFilter !== 'undefined' ? equippedFilter : '',
          tripodId: typeof equippedTripod !== 'undefined' ? equippedTripod : '',
          locationId: loc ? loc.id : '',
          location: (loc && loc.name && (loc.name[currentLang] || loc.name.ru || loc.name.en)) || '',
          ownedScopes: Array.isArray(ownedScopes) ? ownedScopes : [],
          ownedEyepieces: Array.isArray(ownedOptics) ? ownedOptics.filter(id => EYEPIECES.some(e => e.id === id && !e.isBarlow && !e.isFilter && !e.isGear)) : [],
          ownedBarlows: Array.isArray(ownedOptics) ? ownedOptics.filter(id => EYEPIECES.some(e => e.id === id && e.isBarlow)) : [],
          ownedFilters: Array.isArray(ownedOptics) ? ownedOptics.filter(id => EYEPIECES.some(e => e.id === id && e.isFilter)) : [],
          ownedGear: Array.isArray(ownedOptics) ? ownedOptics.filter(id => EYEPIECES.some(e => e.id === id && e.isGear)) : [],
          ownedTripods: Array.isArray(ownedTripods) ? ownedTripods : [],
          ownedLocations: Array.isArray(ownedLocations) ? ownedLocations : [],
          device: getDeviceSummary(),
          platform: navigator.platform || '',
          userAgent: navigator.userAgent || '',
          screen: `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          tz,
          referrer: document.referrer || (tgWa && tgWa.initData ? 'Telegram Mini App' : location.hostname || ''),
          sessions,
          firstSeenTs,
          ts: now
        };
        fetch(`${FB_AS_URL}/agentscope_players/${encodeURIComponent(uid)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rec)
        }).catch(() => {});
      } catch {}
    }
    setTimeout(() => syncPlayerDb(true), 2200);
    setInterval(() => syncPlayerDb(false), 25000);

    function syncLeaderboard(force = false) {
      const now = Date.now();
      if (!force && now - _lastLbSync < 8000) return;
      _lastLbSync = now;
      syncPlayerDb(force);
      const uid = getPlayerUid();
      if (isSelfHiddenFromTop()) {
        fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, { method: 'DELETE' }).catch(() => {});
        return;
      }
      const sc = getScope();
      const shotsTotal = Math.max((photoAlbum || []).length, Object.values(atlas || {}).reduce((s, r) => s + (r.count || 1), 0));
      const rec = {
        uid,
        name: getTgAuthor(),
        points: Math.round(points || 0),
        atlasCount: Object.keys(atlas || {}).length,
        shots: shotsTotal,
        badge: (typeof ACHIEVEMENTS !== 'undefined' && Object.keys(unlockedAch || {}).length ? (ACHIEVEMENTS.slice().reverse().find(a => unlockedAch[a.id]) || {}).icon || '' : ''),
        scope: (sc && sc.name && (sc.name[currentLang] || sc.name.en || sc.name.ru)) || '50/300',
        ts: now
      };
      fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rec)
      }).catch(() => {});
    }
    function renderLeaderboardView() {
      const podEl = document.getElementById('leaderboardPodium');
      const listEl = document.getElementById('leaderboardList');
      const myRankEl = document.getElementById('leaderboardMyRank');
      const tabBtn = {
        points: document.getElementById('lbTabPoints'),
        atlas: document.getElementById('lbTabAtlas'),
        shots: document.getElementById('lbTabShots')
      };
      if (tabBtn.points) tabBtn.points.innerHTML = formatAsIcons(currentLang === 'en' ? '✨ Points' : '✨ Очки');
      if (tabBtn.atlas) tabBtn.atlas.innerHTML = formatAsIcons(currentLang === 'en' ? '🌌 Atlas' : '🌌 Атлас');
      if (tabBtn.shots) tabBtn.shots.innerHTML = formatAsIcons(currentLang === 'en' ? '📸 Shots' : '📸 Кадры');
      const editBtn = document.getElementById('lbEditNameBtn');
      if (editBtn) editBtn.innerHTML = formatAsIcons(currentLang === 'en' ? '✏️ Name' : '✏️ Ник');
      document.querySelectorAll('.lb-tab').forEach(b => b.classList.toggle('active', b.dataset.lbtab === _activeLbTab));

      const myUid = getPlayerUid();
      const totalObj = CELESTIAL_OBJECTS.length;
      const rows = [..._cachedLbRows];
      if (_activeLbTab === 'atlas') {
        rows.sort((a, b) => (b.atlasCount || 0) - (a.atlasCount || 0) || (b.points || 0) - (a.points || 0));
      } else if (_activeLbTab === 'shots') {
        rows.sort((a, b) => (b.shots || b.atlasCount || 0) - (a.shots || a.atlasCount || 0) || (b.points || 0) - (a.points || 0));
      } else {
        rows.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.atlasCount || 0) - (a.atlasCount || 0));
      }

      if (!rows.length) {
        if (podEl) podEl.innerHTML = '';
        listEl.innerHTML = `<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px;">${currentLang === 'en' ? 'No astronomers yet — take the first shot!' : 'Пока никого нет — сделай первый снимок!'}</div>`;
        myRankEl.textContent = '';
        return;
      }

      const fmtVal = (r) => {
        if (_activeLbTab === 'atlas') return `🌌 ${r.atlasCount || 0}/${totalObj}`;
        if (_activeLbTab === 'shots') return `📸 ${r.shots || r.atlasCount || 0}`;
        return `✨ ${Number(r.points || 0).toLocaleString(currentLang === 'en' ? 'en-US' : 'ru-RU')}`;
      };

      const podOrder = [1, 0, 2]; // 2nd left, 1st center, 3rd right
      if (podEl) {
        podEl.innerHTML = formatAsIcons(`<div class="lb-podium">` + podOrder.map(i => {
          const r = rows[i];
          if (!r) return `<div></div>`;
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉';
          const cls = i === 0 ? 'p1' : i === 1 ? 'p2' : 'p3';
          const isMe = r.uid === myUid;
          const nm = String(r.name || (currentLang === 'en' ? 'Astronomer' : 'Астроном'));
          const ini = nm.replace(/^@/, '').slice(0, 2).toUpperCase();
          const lg = getAstroLeague(r.points);
          return `<div class="lb-pod-card ${cls} ${isMe ? 'me' : ''}">
            <div style="font-size:16px;line-height:1;">${medal}</div>
            <div class="lb-avatar">${escHtml(ini)}</div>
            <div class="lb-pod-name">${r.badge ? r.badge + " " : ""}${escHtml(nm)}</div>
            <div style="font-size:9.5px;color:#94a3b8;margin-top:2px;">${lg.icon} ${lg.name}</div>
            <div class="lb-pod-val">${fmtVal(r)}</div>
          </div>`;
        }).join('') + `</div>`);
      }

      const rest = rows.slice(3, 30);
      listEl.innerHTML = formatAsIcons(rest.map((r, idx) => {
        const rank = idx + 4;
        const isMe = r.uid === myUid;
        const lg = getAstroLeague(r.points);
        return `<div class="lb-row ${isMe ? 'me' : ''}">
          <div class="lb-rank">#${rank}</div>
          <div class="lb-info">
            <div class="lb-name">${escHtml(r.name || (currentLang === 'en' ? 'Astronomer' : 'Астроном'))}<span class="lb-league">${lg.icon} ${lg.name}</span></div>
            <div class="lb-sub">🔭 ${r.atlasCount || 0}/${totalObj} • ${escHtml(r.scope || '')}</div>
          </div>
          <div class="lb-pts">${fmtVal(r)}</div>
        </div>`;
      }).join(''));

      const myIdx = rows.findIndex(x => x.uid === myUid);
      const myLg = getAstroLeague(points);
      if (myIdx >= 0) {
        let gapTxt = '';
        if (myIdx > 0) {
          const prev = rows[myIdx - 1];
          const diff = _activeLbTab === 'atlas'
            ? Math.max(1, (prev.atlasCount || 0) - (rows[myIdx].atlasCount || 0))
            : _activeLbTab === 'shots'
            ? Math.max(1, (prev.shots || prev.atlasCount || 0) - (rows[myIdx].shots || rows[myIdx].atlasCount || 0))
            : Math.max(1, (prev.points || 0) - (rows[myIdx].points || 0));
          const unit = _activeLbTab === 'atlas' ? (currentLang === 'en' ? 'obj' : 'объ.') : _activeLbTab === 'shots' ? (currentLang === 'en' ? 'shots' : 'кадр.') : '✨';
          gapTxt = currentLang === 'en' ? ` • ${diff.toLocaleString('en-US')} ${unit} to #${myIdx}` : ` • до #${myIdx} осталось ${diff.toLocaleString('ru-RU')} ${unit}`;
        }
        myRankEl.innerHTML = formatAsIcons(currentLang === 'en'
          ? `Your rank: <strong>#${myIdx + 1}</strong> of ${rows.length} • ${myLg.icon} ${myLg.name}${gapTxt}`
          : `Твоё место: <strong>#${myIdx + 1}</strong> из ${rows.length} • ${myLg.icon} ${myLg.name}${gapTxt}`);
      } else {
        myRankEl.innerHTML = formatAsIcons(`${myLg.icon} ${myLg.name} • ${currentLang === 'en' ? 'Earn 100 ✨ or discover 1 object to enter the Top!' : 'Набери 100 ✨ или открой 1 объект, чтобы попасть в Топ!'}`);
      }
    }
    async function openLeaderboardModal() {
      triggerHaptic('light');
      const modal = document.getElementById('leaderboardModal');
      const podEl = document.getElementById('leaderboardPodium');
      const listEl = document.getElementById('leaderboardList');
      const myRankEl = document.getElementById('leaderboardMyRank');
      if (podEl) podEl.innerHTML = '';
      listEl.innerHTML = formatAsIcons(`<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px;">${currentLang === 'en' ? '⏳ Loading leaderboard...' : '⏳ Загрузка рейтинга...'}</div>`);
      myRankEl.textContent = '';
      modal.classList.add('open');
      syncLeaderboard(true);
      try {
        const [res, hidRes, banRes] = await Promise.all([
          fetch(`${FB_AS_URL}/agentscope_leaders.json`),
          fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/banned_uids.json`).catch(() => null)
        ]);
        if (hidRes && hidRes.ok) {
          cachedHiddenUids = (await hidRes.json()) || {};
          localStorage.setItem('ss_hidden_uids_cache', JSON.stringify(cachedHiddenUids));
        }
        if (banRes && banRes.ok) cachedBannedUids = (await banRes.json()) || {};
        const data = res.ok ? await res.json() : null;
        _cachedLbRows = data ? Object.values(data).filter(x => x && typeof x.points === 'number' && !isHiddenLeaderRecord(x)) : [];
        renderLeaderboardView();
      } catch {
        listEl.innerHTML = `<div style="text-align:center;color:#fca5a5;font-size:12px;padding:18px;">${currentLang === 'en' ? 'Failed to load leaderboard' : 'Не удалось загрузить таблицу лидеров'}</div>`;
      }
    }
    document.querySelectorAll('.lb-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        _activeLbTab = btn.dataset.lbtab || 'points';
        triggerHaptic('light');
        renderLeaderboardView();
      });
    });
    const lbEditBtn = document.getElementById('lbEditNameBtn');
    if (lbEditBtn) lbEditBtn.addEventListener('click', () => {
      const cur = (localStorage.getItem('ss_guest_name') || getTgAuthor() || '').trim();
      const next = prompt(currentLang === 'en' ? 'Enter your astronomer nickname (2-18 chars):' : 'Введи свой ник астронома (2–18 символов):', cur);
      if (next === null) return;
      const clean = next.trim().slice(0, 18);
      if (clean.length < 2) return showToast(currentLang === 'en' ? 'Nickname too short' : 'Ник слишком короткий');
      localStorage.setItem('ss_guest_name', clean);
      syncLeaderboard(true);
      showToast(currentLang === 'en' ? `✅ Nickname set: ${clean}` : `✅ Ник обновлён: ${clean}`);
      setTimeout(() => openLeaderboardModal(), 350);
    });
    document.getElementById('openLeaderboardBtn').addEventListener('click', openLeaderboardModal);
    document.getElementById('closeLeaderboardBtn').addEventListener('click', () => document.getElementById('leaderboardModal').classList.remove('open'));
    document.getElementById('leaderboardModal').addEventListener('click', (e) => { if (e.target.id === 'leaderboardModal') e.currentTarget.classList.remove('open'); });
    function escHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    async function loadBoardData(kind) {
      const node = kind === 'idea' ? 'agentscope_ideas' : 'agentscope_bugs';
      try {
        const res = await fetch(`${FB_AS_URL}/${node}.json`);
        if (res.ok) {
          const data = await res.json();
          const arr = data ? Object.entries(data).map(([id, v]) => ({ id, ...v })) : [];
          if (kind === 'idea') {
            cachedIdeas = arr;
            localStorage.setItem('ss_ideas_cache', JSON.stringify(arr));
          } else {
            cachedBugs = arr;
            localStorage.setItem('ss_bugs_cache', JSON.stringify(arr));
          }
        }
      } catch {}
      if (kind === 'idea') renderIdeasList();
      else renderBugsList();
    }
    function renderIdeasList() {
      const box = document.getElementById('ideasList');
      const items = cachedIdeas
        .filter(x => (x.status || 'voting') === currentIdeaTab)
        .sort((a, b) => (b.votes || 0) - (a.votes || 0) || (b.ts || 0) - (a.ts || 0));
      if (!items.length) {
        box.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px 8px;">В этом разделе пока нет идей.</div>';
        return;
      }
      box.innerHTML = items.map(it => {
        const voted = votedIdeas.includes(it.id);
        return `<div class="fb-item">
          <div class="fb-item-txt">${escHtml(it.text)}</div>
          <div class="fb-item-foot">
            <span>${escHtml(it.author || 'Астроном')}</span>
            <button class="fb-vote-btn ${voted ? 'voted' : ''}" data-vote-idea="${escHtml(it.id)}">${asIco('thumb', 13)} ${it.votes || 0}</button>
          </div>
        </div>`;
      }).join('');
    }
    function renderBugsList() {
      const box = document.getElementById('bugsList');
      const items = cachedBugs
        .filter(x => (x.status || 'new') === currentBugTab)
        .sort((a, b) => (b.votes || 0) - (a.votes || 0) || (b.ts || 0) - (a.ts || 0));
      if (!items.length) {
        box.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px 8px;">В этом разделе пока нет сообщений.</div>';
        return;
      }
      box.innerHTML = items.map(it => {
        const voted = votedBugs.includes(it.id);
        return `<div class="fb-item">
          <div class="fb-item-txt">${escHtml(it.text)}</div>
          <div class="fb-item-foot">
            <span>${escHtml(it.meta || '')}</span>
            <button class="fb-vote-btn ${voted ? 'voted' : ''}" data-vote-bug="${escHtml(it.id)}">+1 (${it.votes || 0})</button>
          </div>
        </div>`;
      }).join('');
    }
    async function publishBoardItem(kind) {
      const inp = document.getElementById(kind === 'idea' ? 'ideaInput' : 'bugInput');
      const text = (inp.value || '').trim();
      if (text.length < 3) return showToast('✏️ Напиши хотя бы пару слов');
      const sc = getScope();
      const ep = getEyepiece();
      const item = {
        text,
        author: getTgAuthor(),
        status: kind === 'idea' ? 'voting' : 'new',
        votes: 1,
        ts: Date.now(),
        meta: kind === 'bug' ? `v${APP_VERSION} • ${sc.name} • ${ep.label}` : `v${APP_VERSION}`
      };
      inp.value = '';
      triggerHaptic('success');
      const node = kind === 'idea' ? 'agentscope_ideas' : 'agentscope_bugs';
      let savedId = 'local_' + Date.now();
      try {
        const res = await fetch(`${FB_AS_URL}/${node}.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item)
        });
        if (res.ok) {
          const j = await res.json();
          if (j && j.name) savedId = j.name;
        }
      } catch {}
      if (kind === 'idea') {
        cachedIdeas.unshift({ id: savedId, ...item });
        votedIdeas.push(savedId);
        localStorage.setItem('ss_ideas_cache', JSON.stringify(cachedIdeas));
        localStorage.setItem('ss_voted_ideas', JSON.stringify(votedIdeas));
        currentIdeaTab = 'voting';
        document.querySelectorAll('#ideaTabs .fb-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'voting'));
        renderIdeasList();
        showToast('💡 Идея опубликована!');
      } else {
        cachedBugs.unshift({ id: savedId, ...item });
        votedBugs.push(savedId);
        localStorage.setItem('ss_bugs_cache', JSON.stringify(cachedBugs));
        localStorage.setItem('ss_voted_bugs', JSON.stringify(votedBugs));
        currentBugTab = 'new';
        document.querySelectorAll('#bugTabs .fb-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'new'));
        renderBugsList();
        showToast('🐞 Отправлено! Спасибо за репорт');
      }
    }
    async function toggleBoardVote(kind, id) {
      const votedArr = kind === 'idea' ? votedIdeas : votedBugs;
      if (votedArr.includes(id)) return showToast('Ты уже проголосовал');
      const list = kind === 'idea' ? cachedIdeas : cachedBugs;
      const item = list.find(x => x.id === id);
      if (!item) return;
      item.votes = (item.votes || 0) + 1;
      votedArr.push(id);
      triggerHaptic('light');
      if (kind === 'idea') {
        localStorage.setItem('ss_ideas_cache', JSON.stringify(cachedIdeas));
        localStorage.setItem('ss_voted_ideas', JSON.stringify(votedIdeas));
        renderIdeasList();
      } else {
        localStorage.setItem('ss_bugs_cache', JSON.stringify(cachedBugs));
        localStorage.setItem('ss_voted_bugs', JSON.stringify(votedBugs));
        renderBugsList();
      }
      if (!id.startsWith('local_')) {
        const node = kind === 'idea' ? 'agentscope_ideas' : 'agentscope_bugs';
        fetch(`${FB_AS_URL}/${node}/${id}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ votes: item.votes })
        }).catch(() => {});
      }
    }

    document.getElementById('aboutContent').addEventListener('click', (e) => {
      if (!e.target || !e.target.closest) return;
      if (e.target.closest('#openTechLogBtn')) {
        document.getElementById('techLogModal').classList.add('open');
      } else if (e.target.closest('#openGuideModalBtn')) {
        triggerHaptic('light');
        openGuideModal();
      } else if (e.target.closest('#restartOnboardingBtn')) {
        triggerHaptic('light');
        window._forceBeginnerGuide = true;
        localStorage.removeItem('ss_onboarding_done');
        document.querySelector('[data-tab="scope"]').click();
        if (!nakedEyeMode) {
          nakedEyeMode = true;
          camera.position.set(0.35, -0.35, -1.15);
          animateEyeTransition(camera.fov, 58, new THREE.Vector3(0, 0, 0));
        }
        updateScopeHUD();
        aimAtMoonForGuide();
      } else if (e.target.closest('#openIdeaBtn')) {
        triggerHaptic('light');
        document.getElementById('ideasModal').classList.add('open');
        renderIdeasList();
        loadBoardData('idea');
      } else if (e.target.closest('#openBugBtn')) {
        triggerHaptic('light');
        document.getElementById('bugsModal').classList.add('open');
        renderBugsList();
        loadBoardData('bug');
      }
    });

    document.getElementById('guideAimMoonBtn').addEventListener('click', () => {
      triggerHaptic('light');
      aimAtMoonForGuide();
    });
    const _topGuideBtn = document.getElementById('topGuideBtn');
    if (_topGuideBtn) _topGuideBtn.addEventListener('click', () => {
      triggerHaptic('light');
      openGuideModal();
    });
    document.getElementById('guideOpenHelpBtn').addEventListener('click', () => {
      triggerHaptic('light');
      openGuideModal();
    });
    document.getElementById('guideDismissBtn').addEventListener('click', () => {
      triggerHaptic('light');
      window._forceBeginnerGuide = false;
      localStorage.setItem('ss_onboarding_done', '1');
      updateBeginnerGuide();
    });
    document.getElementById('closeGuideModalBtn').addEventListener('click', () => document.getElementById('guideModal').classList.remove('open'));
    document.getElementById('guideModal').addEventListener('click', (e) => { if (e.target.id === 'guideModal') e.currentTarget.classList.remove('open'); });
    document.getElementById('guideStartTutorialBtn').addEventListener('click', () => {
      document.getElementById('guideModal').classList.remove('open');
      window._forceBeginnerGuide = true;
      localStorage.removeItem('ss_onboarding_done');
      const scopeTab = document.querySelector('[data-tab="scope"]');
      if (scopeTab) scopeTab.click();
      if (!nakedEyeMode) {
        nakedEyeMode = true;
        camera.position.set(0.35, -0.35, -1.15);
        animateEyeTransition(camera.fov, 58, new THREE.Vector3(0, 0, 0));
      }
      updateScopeHUD();
      aimAtMoonForGuide();
    });

    document.getElementById('closeIdeasBtn').addEventListener('click', () => document.getElementById('ideasModal').classList.remove('open'));
    document.getElementById('ideasModal').addEventListener('click', (e) => { if (e.target.id === 'ideasModal') e.currentTarget.classList.remove('open'); });
    document.getElementById('closeBugsBtn').addEventListener('click', () => document.getElementById('bugsModal').classList.remove('open'));
    document.getElementById('bugsModal').addEventListener('click', (e) => { if (e.target.id === 'bugsModal') e.currentTarget.classList.remove('open'); });
    document.getElementById('publishIdeaBtn').addEventListener('click', () => publishBoardItem('idea'));
    document.getElementById('publishBugBtn').addEventListener('click', () => publishBoardItem('bug'));
    document.getElementById('ideaTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.fb-tab');
      if (!btn) return;
      currentIdeaTab = btn.dataset.tab;
      document.querySelectorAll('#ideaTabs .fb-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderIdeasList();
    });
    document.getElementById('bugTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.fb-tab');
      if (!btn) return;
      currentBugTab = btn.dataset.tab;
      document.querySelectorAll('#bugTabs .fb-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderBugsList();
    });
    document.getElementById('ideasList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vote-idea]');
      if (btn) toggleBoardVote('idea', btn.dataset.voteIdea);
    });
    document.getElementById('bugsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vote-bug]');
      if (btn) toggleBoardVote('bug', btn.dataset.voteBug);
    });
    // 1. Object Passport Modal on #targetBanner tap
    const tBannerEl = document.getElementById('targetBanner');
    if (tBannerEl) tBannerEl.addEventListener('click', () => {
      const o = tBannerEl._targetObj;
      if (!o) return;
      triggerHaptic('light');
      const oc = getObjectCoords(o);
      const isSav = !!atlas[o.id];
      document.getElementById('passportTitle').textContent = `🔭 ${o.name[currentLang]}`;
      document.getElementById('passportBody').innerHTML = `
        <div style="margin-bottom:6px;">${o.desc ? (o.desc[currentLang] || o.desc.ru) : ''}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;">
          <div style="padding:5px 8px;border-radius:8px;background:rgba(15,23,42,0.8);">Az / Alt: <b>${oc.az.toFixed(1)}° / ${oc.alt.toFixed(1)}°</b></div>
          <div style="padding:5px 8px;border-radius:8px;background:rgba(15,23,42,0.8);">Награда: <b style="color:#fde047;">+${o.reward} ✨</b></div>
          <div style="padding:5px 8px;border-radius:8px;background:rgba(15,23,42,0.8);">Статус: <b style="color:${isSav ? '#4ade80' : '#38bdf8'};">${isSav ? '✓ В атласе' : '★ Не снят'}</b></div>
          <div style="padding:5px 8px;border-radius:8px;background:rgba(15,23,42,0.8);">Класс: <b>Tier ${o.reqTier}+</b></div>
        </div>`;
      const pMod = document.getElementById('passportModal');
      pMod._obj = o;
      pMod.classList.add('open');
    });
    const _cpBtn = document.getElementById('closePassportBtn');
    const _pModEl = document.getElementById('passportModal');
    if (_cpBtn && _pModEl) _cpBtn.addEventListener('click', () => _pModEl.classList.remove('open'));
    if (_pModEl) _pModEl.addEventListener('click', (e) => { if (e.target.id === 'passportModal') _pModEl.classList.remove('open'); });
    const _pAtBtn = document.getElementById('passportAtlasBtn');
    if (_pAtBtn && _pModEl) _pAtBtn.addEventListener('click', () => {
      const o = _pModEl._obj;
      _pModEl.classList.remove('open');
      if (o) {
        atlasSearchQuery = o.name[currentLang] || '';
        const atTab = document.querySelector('.nav-btn[data-tab="atlas"]');
        if (atTab) atTab.click();
      }
    });
    const _pCmpBtn = document.getElementById('passportCompassBtn');
    if (_pCmpBtn && _pModEl) _pCmpBtn.addEventListener('click', () => {
      const o = _pModEl._obj;
      _pModEl.classList.remove('open');
      if (o) { window._pinnedCompassId = o.id; updateScopeHUD(); showToast(`🧭 ${o.name[currentLang]}`); }
    });
    const _cmpMod = document.getElementById('compareModal');
    const _cCmpBtn = document.getElementById('closeCompareBtn');
    if (_cCmpBtn && _cmpMod) _cCmpBtn.addEventListener('click', () => _cmpMod.classList.remove('open'));
    if (_cmpMod) _cmpMod.addEventListener('click', (e) => { if (e.target.id === 'compareModal') _cmpMod.classList.remove('open'); });

    // 2. Eyepiece swipe left/right
    const epBarSwipe = document.getElementById('eyepieceBar');
    if (epBarSwipe) {
      let _epSwipeX = 0;
      epBarSwipe.addEventListener('touchstart', (e) => { if (e.touches[0]) _epSwipeX = e.touches[0].clientX; }, { passive: true });
      epBarSwipe.addEventListener('touchend', (e) => {
        if (!e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - _epSwipeX;
        if (Math.abs(dx) < 38) return;
        const ownedEps = EYEPIECES.filter(op => !op.isBarlow && !op.isGear && !op.isFilter && ownedOptics.includes(op.id));
        if (ownedEps.length < 2) return;
        const curIdx = Math.max(0, ownedEps.findIndex(x => x.id === equippedEp));
        const nextIdx = (curIdx + (dx < 0 ? 1 : -1) + ownedEps.length) % ownedEps.length;
        equippedEp = ownedEps[nextIdx].id;
        triggerHaptic('light');
        saveState(); updateAllUI();
        showToast(`🔍 ${ownedEps[nextIdx].label}`);
      }, { passive: true });
    }

    // 4. Settings: Alt-Az Grid & UI Themes
    const _aagBtn = document.getElementById('toggleAltAzGridBtn');
    if (_aagBtn) _aagBtn.addEventListener('click', () => {
      showAltAzGrid = !showAltAzGrid;
      triggerHaptic('light');
      saveState(); updateAllUI();
    });
    [['cyan', 'themeCyanBtn'], ['violet', 'themeVioletBtn'], ['amber', 'themeAmberBtn']].forEach(([th, bid]) => {
      const b = document.getElementById(bid);
      if (b) b.addEventListener('click', () => {
        uiTheme = th;
        triggerHaptic('light');
        saveState(); updateAllUI();
      });
    });

    // 5. Mini Radar toggle & Alt-Az Grid + Radar Renderer
    const _radarEl = document.getElementById('miniRadarCanvas');
    if (_radarEl) _radarEl.addEventListener('click', () => {
      _radarEl.classList.toggle('big');
      triggerHaptic('light');
    });
    let _lastHudDrawMs = 0;
    function updateAltAzGridAndRadar() {
      const now = performance.now();
      if (now - _lastHudDrawMs < 85) return;
      _lastHudDrawMs = now;
      // Alt-Az Grid
      const gCv = document.getElementById('altAzGridCanvas');
      if (gCv) {
        const showG = showAltAzGrid && !window._cleanUiMode && !laptopViewMode;
        if (!showG) {
          if (gCv.style.display !== 'none') gCv.style.display = 'none';
        } else {
          if (gCv.style.display !== 'block') gCv.style.display = 'block';
          const w = gCv.clientWidth || window.innerWidth;
          const h = gCv.clientHeight || window.innerHeight;
          if (gCv.width !== w || gCv.height !== h) { gCv.width = w; gCv.height = h; }
          const ctx = gCv.getContext('2d');
          ctx.clearRect(0, 0, w, h);
          const fovY = camera.fov || 58;
          const fovX = fovY * (w / Math.max(1, h));
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
          ctx.font = '600 10px sans-serif';
          ctx.lineWidth = 1;
          for (let alt = -15; alt <= 90; alt += 15) {
            const dy = ((camAlt - alt) / fovY) * h;
            const py = h * 0.5 + dy;
            if (py >= 0 && py <= h) {
              ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
              ctx.fillText(alt + '°', 6, py - 3);
            }
          }
          for (let az = 0; az < 360; az += 30) {
            const dAz = shortestAzDiff(az, camAz);
            const px = w * 0.5 + (dAz / fovX) * w;
            if (px >= 0 && px <= w) {
              ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
              const lbl = az === 0 ? 'N' : az === 90 ? 'E' : az === 180 ? 'S' : az === 270 ? 'W' : az + '°';
              ctx.fillText(lbl, px + 3, h - 8);
            }
          }
        }
      }
      // Mini 2D Planisphere Radar
      const rCv = document.getElementById('miniRadarCanvas');
      if (rCv) {
        const showR = !window._cleanUiMode && !laptopViewMode;
        rCv.style.display = showR ? 'block' : 'none';
        if (showR) {
          const ctx = rCv.getContext('2d');
          const W = rCv.width, H = rCv.height, cx = W * 0.5, cy = H * 0.5, R = W * 0.44;
          ctx.clearRect(0, 0, W, H);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2); ctx.stroke();
          const radAz = (camAz * Math.PI) / 180;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, R, radAz - Math.PI * 0.5 - 0.35, radAz - Math.PI * 0.5 + 0.35);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText('N', cx - 4, 13);
          const isBigR = rCv.classList.contains('big');
          let labeledCnt = 0;
          CELESTIAL_OBJECTS.slice(0, 12).forEach(o => {
            const c = getObjectCoords(o);
            if (c.alt < 0) return;
            const r = R * (1 - Math.min(90, c.alt) / 90);
            const a = (c.az * Math.PI) / 180 - Math.PI * 0.5;
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            ctx.fillStyle = o.id === 'moon' ? '#f8fafc' : (o.isNebula || o.isGalaxy) ? '#c084fc' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(px, py, o.id === 'moon' ? 3 : 2, 0, Math.PI * 2);
            ctx.fill();
            if (isBigR && labeledCnt < 4) {
              labeledCnt++;
              const shortLbl = (o.name[currentLang] || o.name.ru || o.id).split(' ')[0].slice(0, 6);
              ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
              ctx.font = 'bold 8px sans-serif';
              ctx.fillText(shortLbl, px + 3, py - 2);
            }
          });
        }
      }
    }

    const _compRib = document.getElementById('compassRibbon');
    if (_compRib) _compRib.addEventListener('click', () => {
      const tb = document.getElementById('skyTimeBar');
      const ne = document.getElementById('nakedEyeControls');
      if (tb) {
        const show = tb.style.display === 'none' || !tb.style.display;
        if (ne && !nakedEyeMode && show) ne.style.display = 'flex';
        tb.style.display = show ? 'flex' : 'none';
        triggerHaptic('light');
      }
    });
    let _focusGaugeTimer = null;
    const _fSlider = document.getElementById('focuserSlider');
    if (_fSlider) _fSlider.addEventListener('input', () => {
      const fg = document.getElementById('focusMiniGauge');
      const ff = document.getElementById('focusMiniFill');
      if (fg && ff) {
        const qPct = typeof getFocusSharpnessPct === 'function' ? getFocusSharpnessPct() : parseInt(_fSlider.value, 10);
        ff.style.width = `${Math.max(4, Math.min(100, qPct))}%`;
        fg.classList.add('show');
        if (_focusGaugeTimer) clearTimeout(_focusGaugeTimer);
        _focusGaugeTimer = setTimeout(() => fg.classList.remove('show'), 1400);
      }
    });
    const WHATS_NEW_VERSION = '5.47';
    function dismissWhatsNew() {
      localStorage.setItem('ss_seen_major_ver', WHATS_NEW_VERSION);
      document.getElementById('whatsNewModal').classList.remove('open');
    }
    document.getElementById('closeWhatsNewBtn').addEventListener('click', dismissWhatsNew);
    document.getElementById('ackWhatsNewBtn').addEventListener('click', dismissWhatsNew);
    document.getElementById('whatsNewModal').addEventListener('click', (e) => {
      if (e.target.id === 'whatsNewModal') dismissWhatsNew();
    });
    function showWhatsNewIfNeeded() {
      if (localStorage.getItem('ss_seen_major_ver') === WHATS_NEW_VERSION) return;
      document.getElementById('whatsNewTitle').innerHTML = formatAsIcons(`🚀 Что нового в v${WHATS_NEW_VERSION}`);
      document.getElementById('whatsNewBody').innerHTML = formatAsIcons(`
        • <strong>☁️ Один аккаунт везде:</strong> облачная синхронизация в Firebase между Telegram, Chrome, Safari, Threads и ПК.<br>
        • <strong>🔑 Вход без пароля:</strong> в «Настройках» нажми «Получить код» и введи 6 цифр на втором устройстве — прогресс объединится без потерь.<br>
        • <strong>🛰️ Орбита L2 и кратеры (v5.46):</strong> титановая тумба, герметичный пульт с экраном, 3D-кратеры карликовых планет и разнесённые орбиты спутников.
      `);
      document.getElementById('whatsNewModal').classList.add('open');
    }
    if (window._bootSplashDone) {
      setTimeout(showWhatsNewIfNeeded, 350);
    } else {
      window._onBootSplashClosed = () => setTimeout(showWhatsNewIfNeeded, 350);
      const _wnGuard = setInterval(() => {
        if (window._bootSplashDone) {
          clearInterval(_wnGuard);
          setTimeout(showWhatsNewIfNeeded, 400);
        }
      }, 500);
      setTimeout(() => clearInterval(_wnGuard), 20000);
    }
    document.getElementById('closeTechLogBtn').addEventListener('click', () => {
      document.getElementById('techLogModal').classList.remove('open');
    });
    document.getElementById('techLogModal').addEventListener('click', (e) => {
      if (e.target.id === 'techLogModal') e.currentTarget.classList.remove('open');
    });
    document.getElementById('shotShareNativeBtn').addEventListener('click', async () => {
      if (!window._lastShotDataUrl) return;
      try {
        const res = await fetch(window._lastShotDataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'agentscope_shot.png', { type: 'image/png' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'AgentScope 3D',
            text: `🔭 ${window._lastShotTitle || 'Космос'} (${window._lastShotMag || 1}x) в AgentScope 3D!`
          });
          return;
        }
      } catch {}
      showToast('Зажми картинку пальцем → «Сохранить» или «Отправить»');
    });
    document.getElementById('shotDownloadBtn').addEventListener('click', () => {
      if (!window._lastShotDataUrl) return;
      const a = document.createElement('a');
      a.href = window._lastShotDataUrl;
      a.download = 'agentscope_shot.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('💾 Отправлено в Загрузки (если в TG — зажми фото пальцем)');
    });
    const _admNextTargetBtn = document.getElementById('admNextTargetBtn');
    if (_admNextTargetBtn && adminModal) _admNextTargetBtn.addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      const idx = Math.floor(Math.random() * CELESTIAL_OBJECTS.length);
      const o = CELESTIAL_OBJECTS[idx];
      const oc = getObjectCoords(o);
      camAz = oc.az; camAlt = oc.alt;
      updateAllUI();
      adminModal.classList.remove('open');
    });

    // Render loop: rock-steady view at any zoom + real-time orbital motion of planets & Galilean moons
    const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
    // Shooting stars (meteors) in 1x sky
    let activeMeteor = null;
    let nextMeteorAt = Date.now() + 9000 + Math.random() * 14000;
    function updateShootingStar(nowMs) {
      if (getLocation().id === 'orbit') {
        if (activeMeteor) {
          scene.remove(activeMeteor.line);
          activeMeteor.geo.dispose();
          activeMeteor.mat.dispose();
          activeMeteor = null;
        }
        return;
      }
      if (!activeMeteor && nowMs >= nextMeteorAt) {
        const az0 = (Math.random() - 0.5) * 140;
        const alt0 = 24 + Math.random() * 44;
        const dAz = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 14);
        const dAlt = -(6 + Math.random() * 10);
        const mat = new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        scene.add(line);
        activeMeteor = { line, geo, mat, az0, alt0, dAz, dAlt, start: nowMs, dur: 580 + Math.random() * 260 };
      }
      if (activeMeteor) {
        const t = (nowMs - activeMeteor.start) / activeMeteor.dur;
        if (t >= 1) {
          scene.remove(activeMeteor.line);
          activeMeteor.geo.dispose();
          activeMeteor.mat.dispose();
          activeMeteor = null;
          nextMeteorAt = nowMs + 18000 + Math.random() * 18000;
        } else {
          const headT = t;
          const tailT = Math.max(0, t - 0.28);
          const pHead = azAltToVec(activeMeteor.az0 + activeMeteor.dAz * headT, activeMeteor.alt0 + activeMeteor.dAlt * headT, 162);
          const pTail = azAltToVec(activeMeteor.az0 + activeMeteor.dAz * tailT, activeMeteor.alt0 + activeMeteor.dAlt * tailT, 162);
          const pos = activeMeteor.geo.attributes.position.array;
          pos[0] = pTail.x; pos[1] = pTail.y; pos[2] = pTail.z;
          pos[3] = pHead.x; pos[4] = pHead.y; pos[5] = pHead.z;
          activeMeteor.geo.attributes.position.needsUpdate = true;
          activeMeteor.mat.opacity = Math.sin(t * Math.PI) * (nakedEyeMode ? 0.95 : 0.25);
        }
      }
    }


    function cycleTimeWarp() {
      const speeds = [1, 10, 100, 1000];
      const next = speeds[(speeds.indexOf(timeWarpSpeed) + 1) % speeds.length];
      timeWarpSpeed = next;
      _lastWarpTickMs = Date.now();
      playMechClick(next > 1 ? 360 : 240, 0.045);
      if (next >= 100) { markQuestDone('q_timelapse'); if (typeof unlockAchievement === 'function') unlockAchievement('ach_timelapse'); }
      updateAllUI();
      showToast(next === 1
        ? (currentLang === 'en' ? '⏩ Time Warp: 1× (Real time)' : '⏩ Скорость неба: 1× (Реальное время)')
        : (currentLang === 'en' ? `⏩ Sky Timelapse: ${next}×` : `⏩ Таймлапс неба: ${next}×`));
    }
    ['toggleTimeWarpBtn', 'scopeWarpBtn', 'lapWarpBtn'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', cycleTimeWarp);
    });

    const cycleFilterBtn = document.getElementById('cycleFilterBtn');
    if (cycleFilterBtn) {
      cycleFilterBtn.addEventListener('click', () => {
        const owned = ASTRO_FILTERS.filter(f => isFilterOwned(f.id));
        if (owned.length <= 1) {
          return showToast(currentLang === 'en' ? '🎨 Buy filters in Optics → Filter Wheel' : '🎨 Купи фильтры в «Оптике» → Колесо фильтров');
        }
        const curIdx = owned.findIndex(f => f.id === getFilter().id);
        const nextF = owned[(curIdx + 1) % owned.length];
        equippedFilter = nextF.id;
        playMechClick(320, 0.05);
        saveState(); updateAllUI();
        showToast((currentLang === 'en' ? '🎨 Filter: ' : '🎨 Фильтр: ') + (nextF.label[currentLang] || nextF.label.ru));
      });
    }

    const toggleBlindBtn = document.getElementById('toggleBlindSearchBtn');
    if (toggleBlindBtn) {
      toggleBlindBtn.addEventListener('click', () => {
        blindSearchMode = !blindSearchMode;
        window._blindSolvedId = null;
        playMechClick(290, 0.045);
        saveState(); updateAllUI();
        showToast(blindSearchMode
          ? (currentLang === 'en' ? '🕵️ Blind Search ON (×2 ✨ reward after Plate Solve!)' : '🕵️ Слепой поиск ВКЛ (×2 ✨ после распознавания!)')
          : (currentLang === 'en' ? '🕵️ Blind Search OFF' : '🕵️ Слепой поиск ВЫКЛ'));
      });
    }

    const plateSolveBtn = document.getElementById('plateSolveBtn');
    if (plateSolveBtn) {
      plateSolveBtn.addEventListener('click', () => {
        if (window._plateSolving) return;
        const { obj } = getNearestObjectInView();
        if (!obj || getScope().tier < obj.reqTier) return;
        window._plateSolving = true;
        const ov = document.getElementById('plateSolveOverlay');
        if (ov) ov.style.display = 'flex';
        playMechClick(440, 0.06);
        setTimeout(() => {
          window._plateSolving = false;
          if (ov) ov.style.display = 'none';
          window._blindSolvedId = obj.id;
          playChimeSound();
          markQuestDone('q_blind'); if (typeof unlockAchievement === 'function') unlockAchievement('ach_blind');
          updateScopeHUD();
          const oc = getObjectCoords(obj);
          showToast(currentLang === 'en'
            ? `🛰️ Solved: ${obj.name[currentLang]} (Az ${oc.az.toFixed(1)}° / Alt ${oc.alt.toFixed(1)}°) • ×2 ✨ Ready!`
            : `🛰️ Распознано: ${obj.name[currentLang]} (Az ${oc.az.toFixed(1)}° / Alt ${oc.alt.toFixed(1)}°) • ×2 ✨!`);
        }, 850);
      });
    }

    const openQuestsQuickBtn = document.getElementById('openQuestsQuickBtn');
    if (openQuestsQuickBtn) {
      openQuestsQuickBtn.addEventListener('click', () => {
        const atlasTabBtn = document.querySelector('.nav-btn[data-tab="atlas"]');
        if (atlasTabBtn) atlasTabBtn.click();
      });
    }
    document.addEventListener('visibilitychange', updateMotorAndAmbientAudio);


    const _phdRaHist = [], _phdDecHist = [];
    let _lastDewTickMs = Date.now(), _lastPhdDrawMs = 0;
    function stepDewAndPhd() {
      const now = Date.now();
      const dt = Math.min(0.2, Math.max(0, (now - _lastDewTickMs) / 1000));
      _lastDewTickMs = now;
      const locId = getLocation().id;
      const heaterActive = ownedOptics.includes('dew_heater') && dewHeaterOn;
      if (nakedEyeMode || locId === 'orbit' || heaterActive) {
        if (dewLevel > 0) {
          dewLevel = Math.max(0, dewLevel - dt * 0.25);
          if (dewLevel === 0) updateScopeHUD();
        }
      } else if (locId === 'meadow' || locId === 'mountain' || locId === 'arctic') {
        const prev = dewLevel;
        dewLevel = Math.min(0.85, dewLevel + dt * 0.0055);
        if (Math.floor(dewLevel * 20) !== Math.floor(prev * 20)) updateScopeHUD();
      }
      if (laptopViewMode && now - _lastPhdDrawMs > 180) {
        _lastPhdDrawMs = now;
        const cv = document.getElementById('phdGraphCanvas');
        if (cv && cv.getContext) {
          const g = cv.getContext('2d');
          const amp = phdGuidingOn ? 0.35 : 1.75;
          _phdRaHist.push((Math.random() - 0.5) * 2 * amp);
          _phdDecHist.push((Math.random() - 0.5) * 1.7 * amp);
          if (_phdRaHist.length > 36) _phdRaHist.shift();
          if (_phdDecHist.length > 36) _phdDecHist.shift();
          g.clearRect(0, 0, cv.width, cv.height);
          g.strokeStyle = 'rgba(148,163,184,0.22)';
          g.beginPath(); g.moveTo(0, 18); g.lineTo(cv.width, 18); g.stroke();
          const drawLine = (arr, col) => {
            g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath();
            arr.forEach((v, idx) => {
              const x = (idx / 35) * cv.width;
              const y = Math.max(2, Math.min(34, 18 - v * 8));
              if (idx === 0) g.moveTo(x, y); else g.lineTo(x, y);
            });
            g.stroke();
          };
          drawLine(_phdRaHist, '#38bdf8');
          drawLine(_phdDecHist, '#f43f5e');
          const rms = (phdGuidingOn ? (0.28 + Math.random() * 0.16) : (1.45 + Math.random() * 0.65)).toFixed(2);
          const lbl = document.getElementById('phdRmsLabel');
          if (lbl) {
            lbl.textContent = `RMS: ${rms}"`;
            lbl.style.color = phdGuidingOn ? '#4ade80' : '#fbbf24';
          }
        }
        const tBox = document.getElementById('transitCurveBox');
        const tCv = document.getElementById('transitCurveCanvas');
        const tLbl = document.getElementById('transitCurveLabel');
        const nearNow = getNearestObjectInView();
        if (tBox && nearNow && nearNow.obj && nearNow.obj.id === 'trappist1' && typeof getTrappistTransitState === 'function') {
          tBox.style.display = 'flex';
          const ts = getTrappistTransitState(now);
          if (tLbl) {
            tLbl.textContent = ts.inTransit ? `${ts.flux.toFixed(2)}% (${ts.planetName}!)` : `${ts.flux.toFixed(2)}%`;
            tLbl.style.color = ts.inTransit ? '#f87171' : '#4ade80';
          }
          if (tCv && tCv.getContext) {
            window._transitHist = window._transitHist || [];
            window._transitHist.push(ts.flux + (Math.random() - 0.5) * 0.08);
            if (window._transitHist.length > 48) window._transitHist.shift();
            const tg = tCv.getContext('2d');
            tg.clearRect(0, 0, tCv.width, tCv.height);
            tg.strokeStyle = 'rgba(148,163,184,0.22)';
            tg.beginPath(); tg.moveTo(0, 8); tg.lineTo(tCv.width, 8); tg.stroke();
            tg.strokeStyle = ts.inTransit ? '#f87171' : '#38bdf8';
            tg.lineWidth = 1.8; tg.beginPath();
            window._transitHist.forEach((fv, idx) => {
              const x = (idx / 47) * tCv.width;
              const y = Math.max(4, Math.min(36, 8 + (100.0 - fv) * 18));
              if (idx === 0) tg.moveTo(x, y); else tg.lineTo(x, y);
            });
            tg.stroke();
          }
        } else if (tBox) {
          tBox.style.display = 'none';
        }
        const sBox = document.getElementById('spectrumBox');
        const sCv = document.getElementById('spectrumCanvas');
        const sLbl = document.getElementById('spectrumChemLabel');
        const sBtn = document.getElementById('analyzeSpectrumBtn');
        if (sBox && nearNow && nearNow.obj && typeof getObjectSpectrum === 'function') {
          const sp = getObjectSpectrum(nearNow.obj);
          if (sp) {
            sBox.style.display = 'flex';
            if (sLbl) sLbl.textContent = sp.chem[currentLang] || sp.chem.ru;
            if (sBtn) {
              const done = !!analyzedSpectra[nearNow.obj.id];
              sBtn.textContent = done ? (currentLang === 'en' ? '✅ Analyzed' : '✅ Изучен') : '📊 +90✨';
              sBtn.style.opacity = done ? '0.65' : '1.0';
            }
            if (sCv && sCv.getContext) {
              const sg = sCv.getContext('2d');
              const sw = sCv.width, sh = sCv.height;
              const grad = sg.createLinearGradient(0, 0, sw, 0);
              grad.addColorStop(0.0, '#4c1d95');
              grad.addColorStop(0.18, '#2563eb');
              grad.addColorStop(0.36, '#06b6d4');
              grad.addColorStop(0.54, '#22c55e');
              grad.addColorStop(0.72, '#eab308');
              grad.addColorStop(0.86, '#f97316');
              grad.addColorStop(1.0, '#dc2626');
              sg.fillStyle = (nearNow.obj.isNebula || nearNow.obj.id === 'aurora') ? '#060a14' : grad;
              sg.fillRect(0, 0, sw, sh);
              sp.lines.forEach(ln => {
                const lx = ((ln.nm - 400) / 300) * sw;
                const jitter = (Math.random() - 0.5) * 1.4;
                if (ln.type === 'em') {
                  sg.fillStyle = ln.nm < 495 ? '#60a5fa' : (ln.nm < 540 ? '#34d399' : (ln.nm < 600 ? '#fde047' : '#f87171'));
                  sg.fillRect(lx - 1.5 + jitter, 0, 3, sh);
                } else {
                  sg.fillStyle = 'rgba(2, 6, 23, 0.85)';
                  sg.fillRect(lx - 1.2 + jitter, 0, 2.4, sh);
                }
                sg.fillStyle = '#f8fafc';
                sg.font = 'bold 8px sans-serif';
                sg.fillText(ln.lbl, Math.max(2, Math.min(sw - 20, lx + 2)), 9);
              });
            }
          }
        } else if (sBox) {
          sBox.style.display = 'none';
        }
      }
    }

    function playCosmicSonification(obj) {
      if (!obj) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = window._cosmicAudioCtx || (window._cosmicAudioCtx = new AC());
        if (ctx.state === 'suspended') ctx.resume();
        const nowT = ctx.currentTime;
        if (obj.id === 'crab') {
          for (let i = 0; i < 16; i++) {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(190 + (i % 2) * 35, nowT + i * 0.075);
            g.gain.setValueAtTime(0.001, nowT + i * 0.075);
            g.gain.exponentialRampToValueAtTime(0.14, nowT + i * 0.075 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, nowT + i * 0.075 + 0.055);
            o.connect(g); g.connect(ctx.destination);
            o.start(nowT + i * 0.075); o.stop(nowT + i * 0.075 + 0.06);
          }
        } else if (obj.id === 'sag_a' || obj.id === 'm87') {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(52, nowT);
          o.frequency.exponentialRampToValueAtTime(38, nowT + 1.4);
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass'; flt.frequency.value = 180;
          g.gain.setValueAtTime(0.001, nowT);
          g.gain.exponentialRampToValueAtTime(0.18, nowT + 0.25);
          g.gain.exponentialRampToValueAtTime(0.001, nowT + 1.5);
          o.connect(flt); flt.connect(g); g.connect(ctx.destination);
          o.start(nowT); o.stop(nowT + 1.55);
        } else if (obj.id === 'jupiter') {
          [220, 227].forEach(freq => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(freq, nowT);
            o.frequency.exponentialRampToValueAtTime(freq * 1.45, nowT + 0.7);
            o.frequency.exponentialRampToValueAtTime(freq * 0.85, nowT + 1.3);
            g.gain.setValueAtTime(0.001, nowT);
            g.gain.exponentialRampToValueAtTime(0.09, nowT + 0.2);
            g.gain.exponentialRampToValueAtTime(0.001, nowT + 1.35);
            o.connect(g); g.connect(ctx.destination);
            o.start(nowT); o.stop(nowT + 1.4);
          });
        } else {
          const freqs = obj.isNebula ? [261.6, 329.6, 392.0, 493.8] : [220, 277.2, 329.6];
          freqs.forEach((f, idx) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(f, nowT + idx * 0.08);
            g.gain.setValueAtTime(0.001, nowT + idx * 0.08);
            g.gain.exponentialRampToValueAtTime(0.06, nowT + idx * 0.08 + 0.15);
            g.gain.exponentialRampToValueAtTime(0.001, nowT + 1.3);
            o.connect(g); g.connect(ctx.destination);
            o.start(nowT + idx * 0.08); o.stop(nowT + 1.35);
          });
        }
      } catch (_) {}
    }

    const analyzeSpecBtn = document.getElementById('analyzeSpectrumBtn');
    if (analyzeSpecBtn) {
      analyzeSpecBtn.addEventListener('click', () => {
        const nearNow = getNearestObjectInView();
        if (!nearNow || !nearNow.obj) return;
        const oid = nearNow.obj.id;
        if (analyzedSpectra[oid]) {
          showToast(currentLang === 'en' ? '🔬 Spectrum already logged!' : '🔬 Спектр этого объекта уже изучен!');
          return;
        }
        analyzedSpectra[oid] = Date.now();
        localStorage.setItem('ss_spectra_v1', JSON.stringify(analyzedSpectra));
        points += 90;
        saveState();
        playChimeSound();
        updateAllUI();
        updateScopeHUD();
        if (Object.keys(analyzedSpectra).length >= 3 && typeof unlockAchievement === 'function') {
          unlockAchievement('ach_spectrum');
        }
        showToast(currentLang === 'en' ? `🔬 Spectrum analyzed: ${nearNow.obj.name.en} (+90 ✨)` : `🔬 Спектр изучен: ${nearNow.obj.name[currentLang]} (+90 ✨)`);
      });
    }

    const lapSonifyBtn = document.getElementById('lapSonifyBtn');
    if (lapSonifyBtn) {
      lapSonifyBtn.addEventListener('click', () => {
        const nearNow = getNearestObjectInView();
        if (!nearNow || !nearNow.obj) {
          showToast(currentLang === 'en' ? '🎯 Aim at an object first!' : '🎯 Сначала наведите телескоп на объект!');
          return;
        }
        playCosmicSonification(nearNow.obj);
        showToast(currentLang === 'en' ? `🔊 Radio sonification: ${nearNow.obj.name.en}` : `🔊 Радиоэфир: ${nearNow.obj.name[currentLang]}`);
      });
    }

    const toggleScaleBtn = document.getElementById('toggleScaleCompareBtn');
    if (toggleScaleBtn) {
      toggleScaleBtn.addEventListener('click', () => {
        scaleCompareMode = (scaleCompareMode + 1) % 3;
        playMechClick(310, 0.04);
        updateScopeHUD(); updateAllUI();
        showToast(scaleCompareMode === 0
          ? (currentLang === 'en' ? '📏 Scale ruler OFF' : '📏 Линейка масштаба ВЫКЛ')
          : scaleCompareMode === 1
          ? (currentLang === 'en' ? '📏 Scale: vs Earth 🌍' : '📏 Масштаб: сравнение с Землёй 🌍')
          : (currentLang === 'en' ? '📏 Scale: vs Moon 🌕' : '📏 Масштаб: сравнение с Луной 🌕'));
      });
    }

    const lapGuideBtn = document.getElementById('lapGuideBtn');
    if (lapGuideBtn) {
      lapGuideBtn.addEventListener('click', () => {
        phdGuidingOn = !phdGuidingOn;
        playMechClick(330, 0.045);
        saveState(); updateAllUI();
      });
    }

    const toggleDewBtn = document.getElementById('toggleDewHeaterBtn');
    if (toggleDewBtn) {
      toggleDewBtn.addEventListener('click', () => {
        if (!ownedOptics.includes('dew_heater')) {
          return showToast(currentLang === 'en' ? '🔥 Buy Dew Heater in Optics!' : '🔥 Купи грелку объектива в «Оптике»!');
        }
        dewHeaterOn = !dewHeaterOn;
        if (dewHeaterOn) dewLevel = 0;
        playMechClick(270, 0.045);
        saveState(); updateAllUI(); updateScopeHUD();
      });
    }

    const toggleEafBtn = document.getElementById('toggleEafBtn');
    if (toggleEafBtn) {
      toggleEafBtn.addEventListener('click', () => {
        if (!ownedOptics.includes('autofocus')) {
          return showToast(currentLang === 'en' ? '⚡ Buy EAF Autofocus in Optics!' : '⚡ Купи автофокус EAF в «Оптике»!');
        }
        eafEnabled = !eafEnabled;
        if (!eafEnabled) window._eafAnim = null;
        playMechClick(290, 0.045);
        saveState(); updateAllUI(); updateScopeHUD();
      });
    }

    let _gyroListenerBound = false;
    function onDeviceOrientation(ev) {
      if (!gyroEnabled) return;
      if (typeof ev.beta !== 'number' || typeof ev.alpha !== 'number') return;
      const heading = (typeof ev.webkitCompassHeading === 'number')
        ? ev.webkitCompassHeading
        : (360 - ev.alpha);
      window._gyroTargetAz = wrapAz(heading);
      window._gyroTargetAlt = Math.max(-12, Math.min(89, ev.beta - 90));
    }
    const toggleGyroBtn = document.getElementById('toggleGyroBtn');
    if (toggleGyroBtn) {
      toggleGyroBtn.addEventListener('click', async () => {
        if (!gyroEnabled) {
          if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
              const perm = await DeviceOrientationEvent.requestPermission();
              if (perm !== 'granted') {
                return showToast(currentLang === 'en' ? '📱 Gyroscope permission denied' : '📱 Доступ к гироскопу отклонён');
              }
            } catch (e) {
              return showToast(currentLang === 'en' ? '📱 Gyroscope unavailable' : '📱 Гироскоп недоступен');
            }
          }
          if (!_gyroListenerBound) {
            window.addEventListener('deviceorientation', onDeviceOrientation, true);
            _gyroListenerBound = true;
          }
          gyroEnabled = true;
          if (!nakedEyeMode) {
            nakedEyeMode = true;
            if (typeof toggleViewMode === 'function') {} // keep state synced below
          }
          showToast(currentLang === 'en' ? '📱 Star Walk Gyro ON — tilt phone at the sky!' : '📱 Гироскоп «Star Walk» ВКЛ — наводите телефон на небо!');
        } else {
          gyroEnabled = false;
          showToast(currentLang === 'en' ? '📱 Gyroscope OFF' : '📱 Гироскоп ВЫКЛ');
        }
        playMechClick(300, 0.045);
        updateAllUI(); updateScopeHUD();
      });
    }

    // Bulb 10s Long Exposure
    let _bulbTimer = null;
    const bulbBtn = document.getElementById('bulbCaptureBtn');
    if (bulbBtn) {
      bulbBtn.addEventListener('click', () => {
        if (_bulbTimer) return;
        const hud = document.getElementById('bulbExposureHud');
        const bar = document.getElementById('bulbProgressBar');
        const txt = document.getElementById('bulbHudText');
        const start = Date.now();
        const dur = 10000;
        let caughtMeteor = false;
        let caughtIss = false;
        if (getLocation().id !== 'orbit' && typeof nextMeteorAt === 'number') {
          nextMeteorAt = Math.min(nextMeteorAt, Date.now() + 2200 + Math.random() * 5200);
        }
        if (hud) hud.style.display = 'block';
        playMechClick(420, 0.05);
        _bulbTimer = setInterval(() => {
          const el = Date.now() - start;
          const pct = Math.min(100, (el / dur) * 100);
          if (typeof activeMeteor !== 'undefined' && activeMeteor) caughtMeteor = true;
          const near = getNearestObjectInView();
          if (near && near.obj && near.obj.id === 'iss') caughtIss = true;
          if (bar) bar.style.width = pct.toFixed(1) + '%';
          if (txt) {
            const rem = Math.max(0, (dur - el) / 1000).toFixed(1);
            txt.innerHTML = formatAsIcons(caughtMeteor
              ? (currentLang === 'en' ? `🌠 Meteor caught! (${rem}s)` : `🌠 Пойман метеор! (${rem}с)`)
              : (currentLang === 'en' ? `⏱️ BULB ${rem}s • Waiting for meteor...` : `⏱️ BULB ${rem}с • Ловим метеор/трек...`));
          }
          if (el >= dur) {
            clearInterval(_bulbTimer);
            _bulbTimer = null;
            if (hud) hud.style.display = 'none';
            playShutterSound();
            const bonus = (caughtMeteor ? 350 : 0) + (caughtIss ? 250 : 0) + 120;
            points += bonus;
            if (caughtMeteor && typeof unlockAchievement === 'function') unlockAchievement('ach_meteor');
            if (caughtIss && typeof unlockAchievement === 'function') unlockAchievement('ach_iss');
            saveState(); syncLeaderboard(); updateAllUI();
            showToast(caughtMeteor
              ? (currentLang === 'en' ? `🌠 Bulb 10s + Meteor Streak! +${bonus} ✨` : `🌠 Выдержка 10с + Метеор! +${bonus} ✨`)
              : (currentLang === 'en' ? `⏱️ Bulb 10s complete! +${bonus} ✨` : `⏱️ Выдержка 10с завершена! +${bonus} ✨`));
          }
        }, 100);
      });
    }

    function renderAchModal() {
      const list = document.getElementById('achList');
      const cntEl = document.getElementById('achCountText');
      if (!list || typeof ACHIEVEMENTS === 'undefined') return;
      const cnt = Object.keys(unlockedAch || {}).length;
      if (cntEl) cntEl.textContent = `${cnt}/${ACHIEVEMENTS.length}`;
      list.innerHTML = ACHIEVEMENTS.map(a => {
        const unl = !!unlockedAch[a.id];
        return `<div class="card item-row" style="margin:0;border-color:${unl ? 'rgba(74,222,128,0.45)' : 'rgba(255,255,255,0.08)'};opacity:${unl ? '1' : '0.72'};">
          <div>
            <div style="font-weight:800;font-size:13px;color:${unl ? '#f8fafc' : '#94a3b8'};">${asIco(a.icon, 18)} ${a.title[currentLang] || a.title.ru}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${a.desc[currentLang] || a.desc.ru}</div>
          </div>
          <span style="font-size:11.5px;font-weight:900;color:${unl ? '#4ade80' : '#fde047'};white-space:nowrap;">${unl ? asIco('check', 16) : `+${a.reward} ${asIco('spark', 13)}`}</span>
        </div>`;
      }).join('');
    }
    const atlasContentEl = document.getElementById('atlasContent');
    if (atlasContentEl) atlasContentEl.addEventListener('click', (e) => { if (e.target && e.target.closest('#openAchAtlasBtn')) { renderAchModal(); document.getElementById('achModal').classList.add('open'); } });
    const openAchBtn = document.getElementById('openAchModalBtn');
    if (openAchBtn) openAchBtn.addEventListener('click', () => { renderAchModal(); document.getElementById('achModal').classList.add('open'); });
    const closeAchBtn = document.getElementById('closeAchModalBtn');
    if (closeAchBtn) closeAchBtn.addEventListener('click', () => document.getElementById('achModal').classList.remove('open'));
    const achModalEl = document.getElementById('achModal');
    if (achModalEl) achModalEl.addEventListener('click', (e) => { if (e.target.id === 'achModal') achModalEl.classList.remove('open'); });

    const tNakedTools = document.getElementById('toggleNakedToolsBtn');
    if (tNakedTools) tNakedTools.addEventListener('click', () => {
      const d = document.getElementById('nakedToolsDrawer');
      if (d) d.style.display = d.style.display === 'grid' ? 'none' : 'grid';
    });
    const tScopeTools = document.getElementById('toggleScopeToolsBtn');
    if (tScopeTools) tScopeTools.addEventListener('click', () => {
      const d = document.getElementById('scopeToolsDrawer');
      if (d) d.style.display = d.style.display === 'grid' ? 'none' : 'grid';
    });

    let _shotPreviewTimer = null;
    function showShotPreview(imgUrl, label) {
      const box = document.getElementById('shotPreviewToast');
      const im = document.getElementById('shotToastImg');
      const lbl = document.getElementById('shotPreviewLbl');
      if (!box || !im) return;
      im.src = imgUrl;
      if (lbl) lbl.textContent = label || (currentLang === 'en' ? 'Poster' : 'Постер');
      box.classList.add('show');
      if (_shotPreviewTimer) clearTimeout(_shotPreviewTimer);
      _shotPreviewTimer = setTimeout(() => box.classList.remove('show'), 4000);
    }
    const _shotPrevEl = document.getElementById('shotPreviewToast');
    if (_shotPrevEl) {
      _shotPrevEl.addEventListener('click', () => {
        _shotPrevEl.classList.remove('show');
        if (_shotPreviewTimer) clearTimeout(_shotPreviewTimer);
        if (photoAlbum.length && typeof openAstroPoster === 'function') openAstroPoster(0);
      });
    }

    function renderQuickOpticsPopover() {
      const pop = document.getElementById('quickOpticsPopover');
      if (!pop) return;
      const curTier = getScope().tier || 1;
      const eps = EYEPIECES.filter(e => !e.isBarlow && !e.isFilter && !e.isGear && ownedOptics.includes(e.id) && curTier >= (e.minTier || 1) && (!e.adminOnly || isOwnerAdmin()));
      const ownedBarlows = EYEPIECES.filter(e => e.isBarlow && ownedOptics.includes(e.id));
      const bf = getBarlowFactor();
      const title = currentLang === 'en' ? '🔍 Quick Eyepiece' : currentLang === 'ua' ? '🔍 Швидкий окуляр' : '🔍 Быстрый окуляр';
      const epBtns = eps.map(ep => `<button class="quick-optics-btn ${equippedEp === ep.id && !finderMode ? 'active' : ''}" data-qep="${ep.id}">${ep.label}</button>`).join('');
      const bText = ownedBarlows.length === 0
        ? (currentLang === 'en' ? '🔒 Barlow' : '🔒 Барлоу')
        : (bf > 1 ? `${bf}x Barlow: ON` : (currentLang === 'en' ? 'Barlow: OFF' : 'Барлоу: ВЫКЛ'));
      pop.innerHTML = `<div style="font-size:10.5px;font-weight:800;color:#7dd3fc;">${title}</div><div class="quick-optics-grid">${epBtns}</div>${ownedBarlows.length ? `<button class="quick-optics-btn ${bf > 1 ? 'active' : ''}" id="quickPopoverBarlowBtn" style="width:100%;text-align:center;">${bText}</button>` : ''}`;
      pop.querySelectorAll('[data-qep]').forEach(btn => btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = btn.dataset.qep;
        pop.classList.remove('open');
        if (isSwappingOptic || (equippedEp === id && !finderMode)) return;
        const oldLbl = getEp().label;
        const newLbl = (EYEPIECES.find(e => e.id === id) || {}).label || id;
        const cap = currentLang === 'en' ? `Swapping ${oldLbl} → ${newLbl}` : `Меняем ${oldLbl} → ${newLbl}`;
        playOpticSwapAnim(oldLbl, newLbl, getBarlowFactor() > 1, cap, () => {
          equippedEp = id; finderMode = false;
          saveState(); updateAllUI();
        });
      }));
      const qb = document.getElementById('quickPopoverBarlowBtn');
      if (qb) qb.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const bBtn = document.getElementById('toggleBarlowBtn');
        if (bBtn) bBtn.click();
        pop.classList.remove('open');
      });
    }
    const _hudOpticsEl = document.getElementById('hudOptics');
    const _quickOptPop = document.getElementById('quickOpticsPopover');
    if (_hudOpticsEl && _quickOptPop) {
      _hudOpticsEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const willOpen = !_quickOptPop.classList.contains('open');
        if (willOpen) renderQuickOpticsPopover();
        _quickOptPop.classList.toggle('open', willOpen);
      });
      document.addEventListener('click', (ev) => {
        if (_quickOptPop.classList.contains('open') && !_quickOptPop.contains(ev.target) && ev.target !== _hudOpticsEl) {
          _quickOptPop.classList.remove('open');
        }
      });
    }

    // Hint for Meta in-app browsers (Threads/Instagram/Facebook) where downward swipe closes the sheet
    try {
      const uaNow = navigator.userAgent || '';
      const isTgNow = !!(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData);
      const isMetaInApp = !isTgNow && /(Barcelona|Threads|Instagram|FBAN|FBAV)/i.test(uaNow);
      const hintEl = document.getElementById('inAppBrowserHint');
      const hintTxt = document.getElementById('inAppBrowserHintText');
      const hintClose = document.getElementById('closeInAppHintBtn');
      if (isMetaInApp && hintEl && hintTxt && !sessionStorage.getItem('as_inapp_hint_closed')) {
        hintTxt.textContent = currentLang === 'en'
          ? 'To keep swiping up smoothly, tap ⋯ at the top and choose "Open in browser".'
          : currentLang === 'ua'
            ? 'Щоб гра не закривалась при свайпі вгору, натисни ⋯ зверху → «Відкрити в браузері».'
            : 'Чтобы игра не закрывалась при свайпе вверх, нажми ⋯ сверху → «Открыть в браузере».';
        hintEl.style.display = 'flex';
        if (hintClose) hintClose.addEventListener('click', () => {
          hintEl.style.display = 'none';
          try { sessionStorage.setItem('as_inapp_hint_closed', '1'); } catch {}
        });
      }
    } catch {}

    // === Cloud Account Sync & 6-Digit Pairing Code (v5.47.0) ===
    (function initCloudSync() {
      let _cloudSaveTimer = null;
      let _codeTimerInt = null;
      let _activeCloudId = localStorage.getItem('ss_cloud_id') || '';

      function getCloudId() {
        if (!_activeCloudId) {
          _activeCloudId = getPlayerUid();
          localStorage.setItem('ss_cloud_id', _activeCloudId);
        }
        return _activeCloudId;
      }
      function setCloudStatus(txt, col) {
        const el = document.getElementById('cloudSyncStatus');
        if (el) { el.textContent = txt; if (col) el.style.color = col; }
        const idEl = document.getElementById('cloudIdMeta');
        if (idEl) idEl.textContent = 'ID: ' + getCloudId();
      }
      function packSaveState() {
        return {
          updatedAt: Date.now(),
          points: Math.floor(points || 0),
          ownedScopes: Array.isArray(ownedScopes) ? ownedScopes : ['binoc'],
          equippedScope: equippedScope || 'binoc',
          ownedTripods: Array.isArray(ownedTripods) ? ownedTripods : ['tripod_light'],
          equippedTripod: equippedTripod || 'tripod_light',
          ownedLocations: Array.isArray(ownedLocations) ? ownedLocations : ['balcony'],
          equippedLocation: equippedLocation || 'balcony',
          ownedOptics: Array.isArray(ownedOptics) ? ownedOptics : ['ep25'],
          equippedEp: equippedEp || 'ep25',
          equippedBarlow: equippedBarlow || 'none',
          equippedFilter: equippedFilter || 'none',
          atlas: (atlas && typeof atlas === 'object') ? atlas : {},
          unlockedAch: (unlockedAch && typeof unlockedAch === 'object') ? unlockedAch : {},
          favTargets: Array.isArray(favTargets) ? favTargets : [],
          maxMagEver: Number(maxMagEver || 0),
          totalShotsEver: Number(totalShotsEver || 0),
          questDayKey: questDayKey || '',
          questProgress: (questProgress && typeof questProgress === 'object') ? questProgress : {},
          uiTheme: uiTheme || 'cyan',
          currentLang: currentLang || 'ru'
        };
      }
      function mergeStates(local, remote) {
        if (!remote || typeof remote !== 'object') return local;
        const uniq = (a, b) => Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));
        const mAtlas = { ...(local.atlas || {}) };
        Object.entries(remote.atlas || {}).forEach(([k, v]) => {
          if (!mAtlas[k]) mAtlas[k] = v;
          else if (v && typeof v === 'object') {
            mAtlas[k] = { ...mAtlas[k], ...v, count: Math.max(mAtlas[k].count || 1, v.count || 1) };
          }
        });
        const mAch = { ...(local.unlockedAch || {}), ...(remote.unlockedAch || {}) };
        const useRemoteEq = (remote.updatedAt || 0) >= (local.updatedAt || 0);
        const eqSrc = useRemoteEq ? remote : local;
        return {
          updatedAt: Date.now(),
          points: Math.max(Number(local.points || 0), Number(remote.points || 0)),
          ownedScopes: uniq(local.ownedScopes, remote.ownedScopes),
          equippedScope: eqSrc.equippedScope || 'binoc',
          ownedTripods: uniq(local.ownedTripods, remote.ownedTripods),
          equippedTripod: eqSrc.equippedTripod || 'tripod_light',
          ownedLocations: uniq(local.ownedLocations, remote.ownedLocations),
          equippedLocation: eqSrc.equippedLocation || 'balcony',
          ownedOptics: uniq(local.ownedOptics, remote.ownedOptics),
          equippedEp: eqSrc.equippedEp || 'ep25',
          equippedBarlow: eqSrc.equippedBarlow || 'none',
          equippedFilter: eqSrc.equippedFilter || 'none',
          atlas: mAtlas,
          unlockedAch: mAch,
          favTargets: uniq(local.favTargets, remote.favTargets),
          maxMagEver: Math.max(Number(local.maxMagEver || 0), Number(remote.maxMagEver || 0)),
          totalShotsEver: Math.max(Number(local.totalShotsEver || 0), Number(remote.totalShotsEver || 0)),
          questDayKey: eqSrc.questDayKey || local.questDayKey || '',
          questProgress: useRemoteEq ? (remote.questProgress || local.questProgress || {}) : (local.questProgress || {}),
          uiTheme: eqSrc.uiTheme || local.uiTheme || 'cyan',
          currentLang: local.currentLang || remote.currentLang || 'ru'
        };
      }
      function applyStateObj(st) {
        if (!st || typeof st !== 'object') return;
        const prevLoc = equippedLocation;
        points = Number(st.points || 0);
        ownedScopes = Array.isArray(st.ownedScopes) && st.ownedScopes.length ? st.ownedScopes : ['binoc'];
        equippedScope = ownedScopes.includes(st.equippedScope) ? st.equippedScope : ownedScopes[0];
        ownedTripods = Array.isArray(st.ownedTripods) && st.ownedTripods.length ? st.ownedTripods : ['tripod_light'];
        equippedTripod = ownedTripods.includes(st.equippedTripod) ? st.equippedTripod : ownedTripods[0];
        ownedLocations = Array.isArray(st.ownedLocations) && st.ownedLocations.length ? st.ownedLocations : ['balcony'];
        equippedLocation = ownedLocations.includes(st.equippedLocation) ? st.equippedLocation : ownedLocations[0];
        ownedOptics = Array.isArray(st.ownedOptics) && st.ownedOptics.length ? st.ownedOptics : ['ep25'];
        equippedEp = st.equippedEp || 'ep25';
        equippedBarlow = st.equippedBarlow || 'none';
        equippedFilter = st.equippedFilter || 'none';
        atlas = (st.atlas && typeof st.atlas === 'object') ? st.atlas : {};
        unlockedAch = (st.unlockedAch && typeof st.unlockedAch === 'object') ? st.unlockedAch : {};
        favTargets = Array.isArray(st.favTargets) ? st.favTargets : [];
        maxMagEver = Number(st.maxMagEver || 0);
        totalShotsEver = Number(st.totalShotsEver || 0);
        if (st.questDayKey) questDayKey = st.questDayKey;
        if (st.questProgress && typeof st.questProgress === 'object') questProgress = st.questProgress;
        if (st.uiTheme) uiTheme = st.uiTheme;
        window._suppressCloudSave = true;
        try { saveState(); } finally { window._suppressCloudSave = false; }
        localStorage.setItem('ss_cloud_updated_at', String(st.updatedAt || Date.now()));
        if (prevLoc !== equippedLocation && typeof buildEnvironment === 'function') buildEnvironment();
        else if (typeof build3DTelescopeModel === 'function') build3DTelescopeModel();
        if (typeof updateAllUI === 'function') updateAllUI();
      }
      async function pushCloudNow() {
        try {
          const cid = getCloudId();
          const payload = packSaveState();
          setCloudStatus('⏳ Сохранение...', '#fde047');
          const res = await fetch(`${FB_AS_URL}/agentscope_cloud/${encodeURIComponent(cid)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            localStorage.setItem('ss_cloud_updated_at', String(payload.updatedAt));
            setCloudStatus('☁️ Синхронизировано', '#4ade80');
          } else {
            setCloudStatus('Ошибка сети', '#fca5a5');
          }
          return payload;
        } catch {
          setCloudStatus('Офлайн', '#94a3b8');
          return null;
        }
      }
      async function pullCloud(silent = true) {
        try {
          const baseUid = getPlayerUid();
          // 1) Check if this Telegram/browser UID is already linked to a canonical cloudId
          const linkRes = await fetch(`${FB_AS_URL}/agentscope_links/${encodeURIComponent(baseUid)}.json`).catch(() => null);
          if (linkRes && linkRes.ok) {
            const linkObj = await linkRes.json();
            if (linkObj && linkObj.cloudId) {
              _activeCloudId = String(linkObj.cloudId);
              localStorage.setItem('ss_cloud_id', _activeCloudId);
            }
          }
          const cid = getCloudId();
          const res = await fetch(`${FB_AS_URL}/agentscope_cloud/${encodeURIComponent(cid)}.json`).catch(() => null);
          if (!res || !res.ok) {
            if (!silent) showToast('⚠️ Не удалось связаться с облаком');
            return;
          }
          const remote = await res.json();
          const localTs = Number(localStorage.getItem('ss_cloud_updated_at') || '0');
          if (!remote) {
            await pushCloudNow();
            if (!silent) showToast('☁️ Облачная копия создана');
            return;
          }
          if ((remote.updatedAt || 0) > localTs + 1500) {
            const merged = mergeStates(packSaveState(), remote);
            applyStateObj(merged);
            setCloudStatus('☁️ Синхронизировано', '#4ade80');
            if (!silent) showToast('✅ Прогресс подтянут из облака!');
          } else {
            setCloudStatus('☁️ Синхронизировано', '#4ade80');
            if (!silent) showToast('☁️ У тебя уже актуальный прогресс');
          }
        } catch {
          if (!silent) showToast('⚠️ Ошибка синхронизации');
        }
      }

      window._scheduleCloudSave = function() {
        clearTimeout(_cloudSaveTimer);
        _cloudSaveTimer = setTimeout(() => { pushCloudNow(); }, 2500);
      };

      const genBtn = document.getElementById('cloudGenCodeBtn');
      const pullBtn = document.getElementById('cloudPullNowBtn');
      const linkBtn = document.getElementById('cloudLinkBtn');
      const codeInput = document.getElementById('cloudCodeInput');
      const codeDisp = document.getElementById('cloudCodeDisplay');
      const codeVal = document.getElementById('cloudCodeValue');
      const codeTimer = document.getElementById('cloudCodeTimer');

      if (genBtn) genBtn.addEventListener('click', async () => {
        genBtn.disabled = true;
        try {
          const cid = getCloudId();
          await pushCloudNow();
          const code = String(Math.floor(100000 + Math.random() * 900000));
          const exp = Date.now() + 10 * 60 * 1000;
          const res = await fetch(`${FB_AS_URL}/agentscope_pair_codes/${code}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cloudId: cid, createdAt: Date.now(), expiresAt: exp })
          });
          if (!res.ok) throw new Error('pair fail');
          const fmt = code.slice(0, 3) + '-' + code.slice(3);
          if (codeVal) codeVal.textContent = fmt;
          if (codeDisp) codeDisp.style.display = 'block';
          try { await navigator.clipboard.writeText(code); showToast(`🔑 Код ${fmt} скопирован!`); } catch { showToast(`🔑 Код привязки: ${fmt}`); }
          clearInterval(_codeTimerInt);
          const tick = () => {
            const left = Math.max(0, Math.floor((exp - Date.now()) / 1000));
            const mm = String(Math.floor(left / 60)).padStart(2, '0');
            const ss = String(left % 60).padStart(2, '0');
            if (codeTimer) codeTimer.textContent = left > 0 ? `Действует ${mm}:${ss} • одноразовый` : 'Код истёк — нажми «Получить код»';
            if (left <= 0) clearInterval(_codeTimerInt);
          };
          tick();
          _codeTimerInt = setInterval(tick, 1000);
        } catch {
          showToast('⚠️ Не удалось создать код');
        } finally {
          genBtn.disabled = false;
        }
      });

      if (pullBtn) pullBtn.addEventListener('click', () => pullCloud(false));

      if (linkBtn && codeInput) linkBtn.addEventListener('click', async () => {
        const raw = (codeInput.value || '').replace(/\D+/g, '');
        if (raw.length !== 6) {
          showToast('⚠️ Введи 6 цифр кода');
          return;
        }
        linkBtn.disabled = true;
        try {
          const pRes = await fetch(`${FB_AS_URL}/agentscope_pair_codes/${raw}.json`);
          const pair = (pRes && pRes.ok) ? await pRes.json() : null;
          if (!pair || !pair.cloudId) {
            showToast('⚠️ Код не найден или уже использован');
            return;
          }
          if (pair.expiresAt && Date.now() > pair.expiresAt) {
            showToast('⚠️ Срок кода истёк — сгенерируй новый');
            return;
          }
          const targetCid = String(pair.cloudId);
          const rRes = await fetch(`${FB_AS_URL}/agentscope_cloud/${encodeURIComponent(targetCid)}.json`);
          const remote = (rRes && rRes.ok) ? await rRes.json() : null;
          const merged = mergeStates(packSaveState(), remote || {});
          _activeCloudId = targetCid;
          localStorage.setItem('ss_cloud_id', targetCid);
          const baseUid = getPlayerUid();
          await fetch(`${FB_AS_URL}/agentscope_links/${encodeURIComponent(baseUid)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cloudId: targetCid, linkedAt: Date.now() })
          });
          applyStateObj(merged);
          await pushCloudNow();
          fetch(`${FB_AS_URL}/agentscope_pair_codes/${raw}.json`, { method: 'DELETE' }).catch(() => {});
          codeInput.value = '';
          setCloudStatus('☁️ Связано!', '#4ade80');
          showToast('✅ Аккаунт успешно синхронизирован!');
        } catch {
          showToast('⚠️ Ошибка привязки аккаунта');
        } finally {
          linkBtn.disabled = false;
        }
      });

      setCloudStatus('Облако: авто', '#94a3b8');
      setTimeout(() => pullCloud(true), 2800);
    })();
