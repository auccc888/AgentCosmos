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
        scopeRig.visible = (getLocation().id !== 'orbit') && (nakedEyeMode || !!window._3dSwapViewing);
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
        if (obj && obj.id === 'sun') {
          if (curFilter.id !== 'solar') {
            imgBrightness *= 2.35;
            filterContrast = 0.72;
          } else {
            imgBrightness *= 1.12;
            filterContrast = 1.18;
            filterSat = 1.12;
          }
        } else if (curFilter.id === 'solar') {
          imgBrightness *= 0.14;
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
      if (scopeRig) scopeRig.visible = (getLocation().id !== 'orbit');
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
            <strong>v5.46.64</strong> — Переработана локация «Горы» (резкие скальные грани, чистая линия снега на верхних пиках, отодвинутый горизонт).<br>
            <strong>v5.46.63</strong> — Возвращён прежний стиль экрана загрузки (стеклянная карточка + Млечный Путь и галактика).<br>
            <strong>v5.46.61</strong> — Исправлен скачок камеры 1x вверх (звёздные треки, силуэт обсерватории, круговая шкала прогресса).<br>
            <strong>v5.46.61</strong> — Исправлен скачок камеры 1x вверх при ручной наводке телескопа и исправлено вылезание длинных toast-уведомлений за края экрана.<br>
            <strong>v5.46.59</strong> — Реалистичное ограничение автофокуса (EAF) и автонаводки (GoTo): на бинокле и трубах 50–90мм фокус и наводка только ручные, EAF и GoTo работают начиная с Ньютон 130/650.<br>
            <strong>v5.46.58</strong> — Подключён uVisScale и скотопический uColorMix ко всем 7 DSO-шейдерам, скорректирован угловой размер M42 и яркость звёзд Трапеции Ориона.<br>
            <strong>v5.46.57</strong> — Светосила всех 13 телескопов применена к звёздному небу, Млечному Пути, звёздным скоплениям (M45, M15, M37) и планетам при высоком увеличении (потемнение малого выходного зрачка).<br>
            <strong>v5.46.56</strong> — Реальная физика светосилы апертуры и выходного зрачка для туманностей/галактик (на 70мм F30070M при 50x Орион виден слабо, а на 250–600мм — ярко), уменьшен размер М42 в 32x и улучшены горные хребты (дальше и резче грани).<br>
            <strong>v5.46.55</strong> — Добавлен попиксельный рельеф нормалей скал и уступов в Горах (сетка 176×176) вместо гладкого затенения.<br>
            <strong>v5.46.54</strong> — Балкон в городе стал стартовой локацией (0 ✨), а Ночная поляна перенесена на 2-е место (500 ✨, +12% ✨ и тёмное небо за городом).<br>
            <strong>v5.46.53</strong> — Полностью обновлён экран загрузки (стеклянная карточка запуска), убраны чёрные пятна на склонах Гор и убрана сетка пола/оранжевый фон в Городе.<br>
            <strong>v5.46.52</strong> — Повышена резкость скал и снега в Горах (микротрещины и высокий тайлинг) и переделана ночная земля в Городе (реалистичный асфальт и мягкие фонари вместо неоновой сетки).<br>
            <strong>v5.46.51</strong> — Исправлена синтаксическая ошибка в шейдере гор (<code>sky_env.js</code>).<br>
            <strong>v5.46.50</strong> — Углублён реализм Гор (попиксельный шейдер гранита и снега по углу склона, дальний альпийский хребет) и Орбиты (5-слойный ромбовидный щит JWST, 7-сегментное золотое зеркало, мятая фольга MLI и звёздные датчики).<br>
            <strong>v5.46.49</strong> — Убрано мигание неба и локаций при вращении камеры, а все 6 карт (Поляна, Балкон, Гора, Атакама, Арктика, Орбита) получили реалистичные скалы, органичные ели, <code>bumpMap</code>-породы, дымку и живое сияние.<br>
            <strong>v5.46.48</strong> — Убраны фризы после входа: обработка 4K/2K-карт Юпитера и Марса перенесена в фоновый <code>Web Worker</code>, убрана лишняя генерация для планет и спутников с CDN.<br>
            <strong>v5.46.47</strong> — Быстрый старт (1–3с): добавлен фоновый <code>Web Worker</code> и кэш текстур в <code>IndexedDB</code> для мгновенной загрузки без лагов.<br>
            <strong>v5.46.46</strong> — Реальные снимки NASA/Cassini/Galileo/Voyager для 17 спутников планет (Ио, Европа, Ганимед, Каллисто, Титан, Энцелад, Фобос, Тритон и др.).<br>
            <strong>v5.46.45</strong> — Исправлен цветовой тинт планет при ранней загрузке 2K/8K-текстур с CDN.<br>
            <strong>v5.46.44</strong> — Все текстуры планет, спутников и орбиты прогреваются ещё на экране загрузки (плавно, без зависания) — после входа 0 фоновых подгрузок.<br>
            <strong>v5.46.43</strong> — Убраны подлагивания при вращении: фоновые текстуры ждут 2.5с бездействия и остановки инерции, оптимизирован цикл рендера.<br>
            <strong>v5.46.42</strong> — Убран хвост анимации загрузки после готовности и лаги после входа (фоновые текстуры теперь строятся только в простое, с паузой на свайпах).<br>
            <strong>v5.46.41</strong> — Плавный прогресс-бар загрузки без скачков и честный таймер оставшегося времени.<br>
            <strong>v5.46.40</strong> — Убрано зависание экрана загрузки на 7%: отложенная генерация 21 спутника планет, прогрессивная Земля/Луна на орбите и параллельная загрузка модулей.<br>
            <strong>v5.46.39</strong> — Исправлена ошибка запуска <code>getCenteredObject is not defined</code> в подсказке новичка, добавлен плавный yield между модулями (чтобы прогресс-бар не зависал на 7%) и честный таймер ожидания на медленном 4G.<br>
            <strong>v5.46.38</strong> — На Орбите возвращена прежняя круглая наблюдательная платформа (с золотой фольгой, антенной, радиатором и маячками по периметру).<br>
            <strong>v5.46.37</strong> — На Орбите приподнят тепловой щит JWST и солнечные крылья, а камеру можно опустить вниз до -48°, чтобы видеть аппарат под ногами целиком.<br>
            <strong>v5.46.36</strong> — Аудит текстур и багов: Плутон исключён из отложенной очереди (чтобы его гибридная карта всегда была готова для 2K-бленда), а Чёрная дыра исключена из фильтра яркости туманностей.<br>
            <strong>v5.46.35</strong> — Исправлена гонка фоновой догрузки текстур: процедурный фоллбек больше не перезаписывает загруженные 2K/8K-текстуры Сатурна, Юпитера, Марса, Меркурия и Нептуна.<br>
            <strong>v5.46.34</strong> — Убрано мыло от атмосферного блюра на высоте 10°–24° (при 100% фокусе планеты снова идеально чёткие; лёгкое размытие оставлено только у самого горизонта ниже 7°).<br>
            <strong>v5.46.33</strong> — Реалистичная физика (инерция монтировки при свайпе, атмосферное ослабление и турбулентность у горизонта, реальная яркость туманностей в зависимости от зума/фильтров UHC и H-Alpha/CMOS), улучшена туманность Конская Голова и Пламя (убран тёмный провал и резкая граница), а на Орбите теперь аккуратный тепловой щит телескопа под ногами.<br>
            <strong>v5.46.32</strong> — Кнопка <strong>?</strong> перенесена из верхней шапки к кнопке <code>HUD</code>, чтобы баланс ✨ никогда не уезжал за край экрана.<br>
            <strong>v5.46.31</strong> — Плавные анимации открытия и закрытия всех модальных окон, поповера оптики, панели времени и подсказок.<br>
            <strong>v5.46.30</strong> — Кнопка <strong>?</strong> в верхней панели для быстрого открытия инструкции и запуска обучения в любой момент.<br>
            <strong>v5.46.29</strong> — Ускорена загрузка в 3–4 раза (сразу грузятся небо и Луна, а 2K-текстуры остальных планет дорисовываются в фоне), добавлено примерное время ожидания на экран загрузки и понятная кнопка смены времени (🕒 Время ▾).<br>
            <strong>v5.46.28</strong> — Добавлена интерактивная инструкция для новичков (3 шага с кнопкой «Навести на Луну», авто-подбор ночи при первом запуске и справочник «📖 Как играть»).<br>
            <strong>v5.46.27</strong> — Новые локации (Пустыня Атакама ALMA и Арктическая станция) временно скрыты в общий доступ и доступны только владельцу [Admin].<br>
            <strong>v5.46.26</strong> — Переработаны и детализированы локации (Поляна, Городской балкон со стеклянным ограждением и телебашней, Горная обсерватория со скалами и пихтами), на Орбите добавлен космический аппарат-носитель, а также 2 новые локации: Пустыня Атакама (ALMA) и Арктическая станция.<br>
            <strong>v5.46.25</strong> — Полный редизайн экрана загрузки, синхронизация тумана с горизонтом против мигания гор, на орбите скрыты земная тренога и столик, контрастный Млечный Путь с россыпью мелких звёзд, яркое Солнце через ND5 и фикс Фокус:NaN%.<br>
            <strong>v5.46.24</strong> — Детализированы модельки телескопов (двухскоростной фокусер, коллимационные винты, вентилятор охлаждения, шкала широты и пузырьковый уровень), убрано мигание гор на локации, Луна полностью сливается с небом днём и ночью, переработан купол обсерватории и убрана платформа на орбите.<br>
            <strong>v5.46.23</strong> — Полностью переделано Солнце: добавлен шейдер фотосферы с кипящей грануляцией, потемнением к краю (limb darkening), 6 группами солнечных пятен (тень + полутень + факельные поля) и протуберанцами на краю диска через фильтр ND5.<br>
            <strong>v5.46.22</strong> — Фильтры получили реальную оптику в окуляре: Солнечный ND5 теперь обязателен для Солнца (без него пересвет и блок съёмки, ночью темнит небо), Лунный ND гасит блик яркой Луны и подчёркивает кратеры, UHC-E срезает засветку неба, а H-Alpha 7nm глубоко темнит фон, приглушает звёзды и усиливает водородные туманности.<br>
            <strong>v5.46.21</strong> — Переделана Конская Голова под референс 86682.jpg: убран квадратный/круглый обрез краёв, заменена прямая «вилка» в туманности Пламя на живую пылевую паутину, убрана точка из шеи коня и расширен диагональный шлейф IC 434.<br>
            <strong>v5.46.20</strong> — Обновлён экран загрузки: убрана кнопка «Пропустить», добавлено воздушное полупрозрачное стекло поверх живого космического фона с градиентным логотипом, а прогресс-бар плавно и непрерывно идёт от 0% до 100% без застреваний.<br>
            <strong>v5.46.19</strong> — Кинематографичный GLSL-апгрейд Чёрной дыры (анимированный аккреционный диск, гравитационные дуги и доплеровское свечение), улучшена Конская Голова (волокнистые шторы IC 434, звёзды за пылью и развилка туманности Пламя), исправлен дубликат превью постера.<br>
            <strong>v5.46.18</strong> — Добавлены реальный цикл Суперлуния и Микролуния (аномалистический месяц 27.55 дн., расстояние в тыс. км, масштабирование диска Луны и быстрые пресеты в настройках).<br>
            <strong>v5.46.17</strong> — Исправлен баг компаса 'undefined' при отрицательном азимуте (теперь 0°–359°), исправлена щель купола обсерватории на горе (убрана торчащая коробка), а тёмная сторона Луны теперь физически сливается с цветом неба.<br>
            <strong>v5.46.16</strong> — Возвращена исходная цветовая калибровка Сатурна (в тон к кольцам) и Нептуна; sRGB-коррекция оставлена только для обновлённого Юпитера.<br>
            <strong>v5.46.15</strong> — Исправлена цветопередача Марса (убран переконтраст и чёрные провалы от sRGB, возвращён мягкий пыльно-терракотовый тон), доработаны полярные шапки и приглушена яркость Фобоса и Деймоса.<br>
            <strong>v5.46.14</strong> — Выровнен цвет обоих полюсов Юпитера до единого спокойного серо-таупового оттенка; Луне и Меркурию возвращена естественная мягкая полутоновая контрастность; у Марса убраны пластиковые белые накладки на полюсах и заменены на естественные рваные ледяные шапки в текстуре.<br>
            <strong>v5.46.13</strong> — Включено корректное sRGB-пространство для остальных 2K/8K-текстур планет и Луны (Марс, Сатурн, Нептун, Меркурий, Луна), Плутон оставлен без изменений.<br>
            <strong>v5.46.12</strong> — Улучшен рендер Юпитера: корректное sRGB-пространство, глубокие карамельно-ржавые пояса, серо-голубые полярные шапки, резкие фестоны и лимбовое потемнение.<br>
            <strong>v5.46.11</strong> — Полностью перерисован силуэт туманности Конская Голова (Barnard 33) с узнаваемой головой, ушами, мордой и мягким фоном IC 434.<br>
            <strong>v5.46.1</strong> — Объекты в автонаводке GoTo разделены по категориям: Планеты и карлики, Туманности, Галактики и Чёрная дыра, Скопления, а Солнце перенесено в раздел «Звёзды и Солнце».<br>
            <strong>v5.46.0</strong> — Повышена чёткость Сатурна (кольца + полосы), Марса (рельеф и 1024×512 база), Туманности Ориона и Конской Головы (7-октавный ridged-шейдер).<br>
            <strong>v5.45.1</strong> — Отключено случайное скрытие интерфейса по двойному тапу/клику по небу (режим чистого экрана теперь только через кнопку <code>👁️ HUD</code>).<br>
            <strong>v5.45.0</strong> — Быстрый выбор окуляра/Барлоу по тапу на верхний HUD, фильтр «Над горизонтом» в GoTo и мини-превью после снимка.<br>
            <strong>v5.44.4</strong> — Добавлен <code>safeJsonParse</code> для защиты от повреждённых сохранений в <code>localStorage</code> при запуске.<br>
            <strong>v5.44.3</strong> — Исправлен баг <code>ReferenceError: rng is not defined</code> в <code>makePlanetMaps</code> и ограничена прорисовка микрократеров только карликовыми планетами.<br>
            <strong>v5.44.2</strong> — Возвращено полное 2K-качество карт карликовых планет (<code>2048×1024</code> + 1400 микрократеров) без потери скорости запуска.<br>
            <strong>v5.44.1</strong> — Ускорена загрузка игры и исправлена кнопка «Пропустить» (больше не открывает пустой экран с нулями до инициализации движка).<br>
            <strong>v5.44</strong> — Фиксы <code>performCaptureShot</code> и <code>BULB</code>, улучшенная детализация туманностей/галактик и карликовых планет (кроме Плутона), а также 6 компактных UI-фич: удержание фильтра, быстрый слайдер времени по компасу, индикатор Seeing <code>S: X/10</code>, шкала фокуса, подписи на радаре и серия дня в Атласе.<br>
            <strong>v5.43</strong> — Большой <strong>3D-апгрейд каждой модели телескопа</strong>: двухствольный бинокль, открытые фермы с 8 стойками на Добсоне 600 и RC, мениск Максутова, грелка росы, болты хомутов и индивидуальные анодированные акценты.<br>
            <strong>v5.42.2</strong> — Исправлена кнопка «Пропустить →» при загрузке и обновлён безрамочный космический экран загрузки с созвездием и планетой.<br>
            <strong>v5.42.1</strong> — Удобное скрытие/возврат HUD: кнопка <code>👁️ HUD</code> в шапке панели управления + полупрозрачная кнопка возврата в углу при чистом экране (и двойной тап/клик).<br>
            <strong>v5.42</strong> — Новый минималистичный <strong>верхний HUD</strong>: компас, координаты, оптика и полоса суток объединены в одну аккуратную стеклянную панель, а баннеры по центру выровнены без наложений.<br>
            <strong>v5.41.2</strong> — Убран сдвиг баннера цели на мини-радар, добавлен 2.5× суперсэмплинг кадра (720×720) и HD-постер 960×1185.<br>
            <strong>v5.41.1</strong> — Исправлено наложение верхнего HUD, компаса и мини-радара; повышено разрешение фото в альбоме и астропостере до 576×576 HD.<br>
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
      const lapDist = Math.max(0.56, 0.23 / Math.max(0.40, (camera.aspect || 0.55) * 0.384));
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
    if (isOwnerAdmin()) adminBtn.style.display = 'inline-block';
    function renderAdminTargets() {
      const list = document.getElementById('admTargetList');
      if (!list) return;
      list.innerHTML = CELESTIAL_OBJECTS.map(o =>
        `<button class="q-btn" data-admtarget="${o.id}" style="text-align:left;padding:6px 8px;font-size:11px;">${o.name[currentLang]}</button>`
      ).join('');
      list.querySelectorAll('[data-admtarget]').forEach(btn => {
        btn.addEventListener('click', () => {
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
      listEl.innerHTML = formatAsIcons('<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:10px;">⏳ Загрузка игроков...</div>');
      try {
        const [res, hidRes, banRes] = await Promise.all([
          fetch(`${FB_AS_URL}/agentscope_leaders.json`),
          fetch(`${FB_AS_URL}/agentscope_admin/hidden_uids.json`).catch(() => null),
          fetch(`${FB_AS_URL}/agentscope_admin/banned_uids.json`).catch(() => null)
        ]);
        const data = res.ok ? await res.json() : {};
        if (hidRes && hidRes.ok) cachedHiddenUids = (await hidRes.json()) || {};
        if (banRes && banRes.ok) cachedBannedUids = (await banRes.json()) || {};
        admPlayersCache = Object.values(data || {}).filter(x => x && x.uid);
        admPlayersCache.sort((a, b) => (b.points || 0) - (a.points || 0));
        renderAdmPlayersList();
        renderAdmHiddenList();
      } catch {
        listEl.innerHTML = '<div style="text-align:center;color:#fca5a5;font-size:11.5px;padding:10px;">Ошибка загрузки</div>';
      }
    }
    function renderAdmPlayersList() {
      const listEl = document.getElementById('admPlayersList');
      if (!listEl) return;
      const q = ((document.getElementById('admPlayerSearch') || {}).value || '').trim().toLowerCase();
      const filtered = admPlayersCache.filter(r => !q || String(r.name || '').toLowerCase().includes(q) || String(r.uid || '').toLowerCase().includes(q));
      if (!filtered.length) {
        listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:10px;">Игроков не найдено</div>';
        return;
      }
      listEl.innerHTML = formatAsIcons(filtered.map(r => {
        const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[r.uid]);
        const isBan = Boolean(cachedBannedUids && cachedBannedUids[r.uid]);
        const selCls = admSelectedUid === r.uid ? 'border-color:#38bdf8;background:rgba(56,189,248,0.14);' : '';
        return `<button class="q-btn" data-admuid="${escHtml(r.uid)}" style="display:flex;justify-content:space-between;align-items:center;text-align:left;padding:6px 8px;font-size:11px;${selCls}">
          <span><strong>${escHtml(r.name || 'Астроном')}</strong> ${isHid ? '👻' : ''} ${isBan ? '🚫' : ''}<br><span style="font-size:9.5px;color:#94a3b8;">${escHtml(r.uid)} • 🔭 ${r.atlasCount || 0}</span></span>
          <span style="color:#fde047;font-weight:800;">✨ ${Number(r.points || 0).toLocaleString('ru-RU')}</span>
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
          const isBan = Boolean(cachedBannedUids && cachedBannedUids[rec.uid]);
          const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[rec.uid]);
          document.getElementById('admPlBanToggleBtn').innerHTML = formatAsIcons(isBan ? '✅ Разбанить' : '🚫 Забанить');
          document.getElementById('admPlToggleHideBtn').innerHTML = formatAsIcons(isHid ? '👁️ Вернуть в топ' : '👻 Скрыть из топа');
          renderAdmPlayersList();
        });
      });
    }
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

    adminBtn.addEventListener('click', () => { if (!isOwnerAdmin()) return; renderAdminTargets(); adminModal.classList.add('open'); });
    document.getElementById('closeAdminBtn').addEventListener('click', () => adminModal.classList.remove('open'));
    document.getElementById('admAddPtsBtn').addEventListener('click', () => { if (!isOwnerAdmin()) return; points += 10000; saveState(); updateAllUI(); showToast('+10 000 ✨'); });
    document.getElementById('admUnlockAllBtn').addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      ownedTripods = TRIPODS.map(t => t.id);
      equippedTripod = 'tripod_omni360';
      ownedScopes = TELESCOPES.map(s => s.id);
      ownedOptics = EYEPIECES.map(e => e.id);
      ownedLocations = LOCATIONS.map(l => l.id);
      saveState(); updateAllUI(); showToast('🔓 Всё открыто!');
    });
    document.getElementById('admSnapFocusBtn').addEventListener('click', () => {
      if (!isOwnerAdmin()) return;
      const { obj } = getNearestObjectInView();
      if (!obj) return showToast('Наведи на объект');
      focusVal = getIdealFocusForObj(obj);
      document.getElementById('focusSlider').value = focusVal;
      updateAllUI();
    });
    document.getElementById('admSpawnEventBtn').addEventListener('click', () => {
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
    function syncLeaderboard(force = false) {
      const now = Date.now();
      if (!force && now - _lastLbSync < 8000) return;
      _lastLbSync = now;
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
    const WHATS_NEW_VERSION = '5.46';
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
        • <strong>🪐 Чёткие Сатурн и Марс:</strong> 2K/8K-рельеф Марса, 1024×512 базовые карты и контрастные кольца Сатурна с резким делением Кассини и щелями Энке/Килера.<br>
        • <strong>🌌 Бритвенная резкость Ориона и Конской Головы:</strong> 7-октавный GPU-шейдер с ridged-волокнами и рваным силуэтом пыли.<br>
        • <strong>🎛️ Удобство (v5.45):</strong> быстрый выбор окуляра по тапу на верхний HUD, фильтр GoTo «Над горизонтом» и превью постера после фото.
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
    document.getElementById('admNextTargetBtn').addEventListener('click', () => {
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
