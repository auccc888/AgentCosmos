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
          grp.scale.setScalar(nakedEyeMode ? 2.5 : 1.0);
        }
        if (isDso) {
          grp.children.forEach(ch => {
            if (ch !== glintSp) ch.visible = !nakedEyeMode;
          });
        } else if (isClus) {
          let sisterIdx = 0;
          grp.children.forEach(ch => {
            if (ch === glintSp) return;
            if (oRef.clusterType === 'pleiades' && ch.userData && ch.userData.isPleiadesSister) {
              const showAt1x = sisterIdx < 7;
              ch.visible = !nakedEyeMode || showAt1x;
              const bs = ch.userData.baseScale || 0.44;
              const sc = nakedEyeMode ? bs * 0.52 : bs;
              ch.scale.set(sc, sc, 1);
              sisterIdx++;
            } else {
              ch.visible = !nakedEyeMode;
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
      if (fRow) fRow.style.display = ownedOptics.includes('autofocus') ? 'none' : 'flex';
      const banner = document.getElementById('targetBanner');
      const { obj } = getNearestObjectInView();
      if (nakedEyeMode) {
        window._eafLastKey = '';
        window._eafAnim = null;
      } else if (ownedOptics.includes('autofocus') && obj && getScope().tier >= obj.reqTier) {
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
      hemiLight.intensity = showGroundLights ? 0.30 : 0.0;
      moonDirLight.intensity = showGroundLights ? 0.52 : 0.0;
      scopeGroundLight.intensity = showGroundLights ? 1.35 : 0.0;
      warmRimLight.intensity = showGroundLights ? 0.45 : 0.0;
      ambientSpaceLight.intensity = showGroundLights ? 0.04 : 0.0;
      sunLight.intensity = showGroundLights ? 1.35 : 1.48;
      let blurPx = 0;
      if (obj && nakedEyeMode) {
        banner.style.display = 'block';
        banner.style.borderColor = 'rgba(56,189,248,0.5)';
        banner.style.color = '#7dd3fc';
        banner.textContent = `👁️ ${obj.name[currentLang]} — ${currentLang === 'en' ? 'tap "Look through telescope"' : 'нажми «Смотреть в телескоп»'}`;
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
      if (!nakedEyeMode && overRatio > 1.0) {
        const isObs = sc.tier >= 5;
        const overBlur = Math.min(isObs ? 1.8 : 4.8, (overRatio - 1) * (isObs ? 0.22 : 1.35));
        blurPx += overBlur;
        imgBrightness = Math.max(isObs ? 0.68 : 0.42, 1 - (overRatio - 1) * (isObs ? 0.06 : 0.22));
      }
      const fParts = [];
      if (!nakedEyeMode && blurPx > 0.05) fParts.push(`blur(${blurPx.toFixed(1)}px)`);
      if (!nakedEyeMode && imgBrightness < 0.98) fParts.push(`brightness(${imgBrightness.toFixed(2)})`);
      skyCanvas.style.filter = fParts.length ? fParts.join(' ') : 'none';

      const mask = document.getElementById('eyepieceMask');
      mask.classList.toggle('naked-eye', nakedEyeMode);
      mask.classList.toggle('wide', !nakedEyeMode && ep.focal >= 25 && getBarlowFactor() === 1);
      mask.classList.toggle('ca-strong', !nakedEyeMode && caShift >= 2.0);
      mask.classList.toggle('ca-mild', !nakedEyeMode && caShift > 0 && caShift < 2.0);
      const ret = document.querySelector('.reticle');
      if (ret) {
        ret.classList.toggle('hidden-reticle', nakedEyeMode || isFinder || !showReticle);
        ret.style.display = (nakedEyeMode || isFinder) ? 'none' : 'block';
      }
      const telEl = document.getElementById('telradOverlay');
      if (telEl) telEl.style.display = isFinder ? 'flex' : 'none';
      const fBtn = document.getElementById('toggleFinderBtn');
      if (fBtn) {
        fBtn.textContent = isFinder ? '🔭 В окуляр' : '🎯 8×50';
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
      if (lapZLbl) lapZLbl.textContent = `💻 Экран: ${laptopZoom.toFixed(1)}×`;
      const lapZSlider = document.getElementById('lapZoomSlider');
      if (lapZSlider) lapZSlider.value = Math.round(laptopZoom * 10);
      const lapVBtn = document.getElementById('lapVideoEpBtn');
      if (lapVBtn) {
        lapVBtn.style.display = ownedOptics.includes('videocam') ? 'block' : 'none';
        lapVBtn.style.borderColor = videoCamActive ? 'rgba(244,63,94,0.75)' : '';
        lapVBtn.style.color = videoCamActive ? '#fda4af' : '';
        lapVBtn.textContent = videoCamActive ? '📹 CMOS: ВКЛ' : '📹 CMOS: ВЫКЛ';
      }
      const lapCapBtn = document.getElementById('lapCaptureBtn');
      if (lapCapBtn) {
        const scMagLap = Math.max(1, getMagnification());
        lapCapBtn.textContent = (obj && sc.tier >= obj.reqTier && videoCamActive)
          ? `📸 Снять кадр (+${Math.round(obj.reward * 1.45)} ✨)`
          : (videoCamActive ? '📸 Снять (наведи телескоп)' : '📸 Включи CMOS-окуляр');
      }
      const steerBtn = document.getElementById('toggleSteerScopeBtn');
      if (steerBtn) {
        steerBtn.style.borderColor = manualSteerMode ? 'rgba(74,222,128,0.75)' : '';
        steerBtn.style.color = manualSteerMode ? '#86efac' : '';
        steerBtn.textContent = manualSteerMode
          ? `🕹️ Наводка: ВКЛ (${scopeAz.toFixed(0)}°/${scopeAlt.toFixed(0)}°)`
          : '🕹️ Наводить телескоп: ВЫКЛ';
      }
      const goNakedBtn = document.getElementById('openGoToNakedBtn');
      if (goNakedBtn) goNakedBtn.style.display = (nakedEyeMode && !isGoToSlewing) ? 'block' : 'none';
      const qvBtn = document.getElementById('quickViewSquareBtn');
      if (qvBtn) {
        qvBtn.style.display = (typeof controlsCollapsed !== 'undefined' && controlsCollapsed && !laptopViewMode) ? 'flex' : 'none';
        qvBtn.textContent = nakedEyeMode ? '🔭' : '👁️';
        qvBtn.title = nakedEyeMode ? 'Смотреть в телескоп' : 'Выйти из телескопа';
      }
      const stopGoBtn = document.getElementById('stopGoToBtn');
      if (stopGoBtn) stopGoBtn.style.display = isGoToSlewing ? 'block' : 'none';
      const adSt = getAdLimitState();
      const skipAdBtn = document.getElementById('skipGoToAdBtn');
      if (skipAdBtn) {
        const showSkip = isGoToSlewing && isRewardAdReady() && adSt.remaining > 0;
        skipAdBtn.style.display = showSkip ? 'block' : 'none';
        if (showSkip) {
          skipAdBtn.textContent = adSt.cdLeft > 0 ? `⚡ ${fmtAdCd(adSt.cdLeft)}` : `⚡ Пропуск (${adSt.remaining}/5)`;
          skipAdBtn.style.opacity = adSt.cdLeft > 0 ? '0.6' : '1';
        }
      }
      const dblAdBtn = document.getElementById('doubleShotAdBtn');
      if (dblAdBtn) {
        const showDbl = !nakedEyeMode && isRewardAdReady() && adSt.canWatch && window._lastShotEarned > 0 && !window._lastShotDoubled && (Date.now() - lastPhotoTs < 15000);
        dblAdBtn.style.display = showDbl ? 'block' : 'none';
        if (showDbl) dblAdBtn.textContent = `🎬 Удвоить награду за кадр (+${window._lastShotEarned} ✨) • ${adSt.remaining}/5`;
      }
      const moveBtn = document.getElementById('moveScopeBtn');
      if (moveBtn && typeof scopeCarryAz === 'number') {
        const nearRig = Math.abs(shortestAzDiff(camAz, scopeCarryAz)) < 25;
        moveBtn.textContent = scopeCarryAnim
          ? '🏃 Переносим телескоп...'
          : (nearRig ? '🔄 Перенести телескоп за спину' : '🏃 Перенести телескоп сюда');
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
          vmBtn.innerHTML = `🎯 Идёт автонаводка (${gotoTargetName}) • ${rem}с`;
        } else {
          vmBtn.innerHTML = nakedEyeMode
            ? (currentLang === 'en' ? '🔭 Look through telescope' : currentLang === 'ua' ? '🔭 Дивитися в телескоп' : '🔭 Смотреть в телескоп')
            : (currentLang === 'en' ? '👁️ Step back (Naked eye 1x)' : currentLang === 'ua' ? '👁️ Відійти від телескопа (небо 1x)' : '👁️ Отойти от телескопа (небо 1x)');
        }
      }

      if (nakedEyeMode) {
        document.getElementById('hudCoords').innerHTML = `<strong style="color:#7dd3fc;">👁️ ${currentLang === 'en' ? 'Night Sky' : currentLang === 'ua' ? 'Нічне небо' : 'Ночное небо'}</strong><br>${currentLang === 'en' ? 'Naked eye • 1x' : currentLang === 'ua' ? 'Неозброєним оком • 1x' : 'Без телескопа • 1x'}`;
        document.getElementById('hudOptics').innerHTML = `Az:${wrapAz(camAz).toFixed(1)}° Alt:${camAlt.toFixed(1)}°<br>FOV: ${fov}°`;
      } else {
        const exitPupil = (sc.aperture / Math.max(1, mag)).toFixed(mag > sc.aperture * 2 ? 2 : 1);
        const overWarn = mag > maxUseful ? ` <span style="color:#fbbf24;">(макс ${maxUseful}x)</span>` : '';
        document.getElementById('hudCoords').innerHTML = `<strong style="color:#7dd3fc;">${sc.name[currentLang]}</strong><br>D=${sc.aperture}мм • ${mag}x${overWarn} • Зр:${exitPupil}мм`;
        document.getElementById('hudOptics').innerHTML = `Az:${wrapAz(camAz).toFixed(1)}° Alt:${camAlt.toFixed(1)}°<br>FOV: ${fov}° • ${currentLang === 'en' ? 'Focus' : 'Фокус'}:${focusVal}%`;
      }

      const capBtn = document.getElementById('capturePhotoBtn');
      if (obj && !nakedEyeMode) {
        const locked = sc.tier < obj.reqTier;
        const q = getFocusQuality(obj);
        banner.style.display = 'block';
        if (locked) {
          banner.style.borderColor = 'rgba(248,113,113,0.6)';
          banner.style.color = '#fca5a5';
          banner.textContent = `🔒 ${obj.name[currentLang]} (нужен телескоп Tier ${obj.reqTier})`;
          capBtn.disabled = true;
          capBtn.textContent = currentLang === 'en' ? '🔒 Weak telescope' : currentLang === 'ua' ? '🔒 Слабкий телескоп' : '🔒 Нужен мощнее телескоп';
        } else {
          banner.style.borderColor = q >= 85 ? 'rgba(74,222,128,0.6)' : 'rgba(250,204,21,0.5)';
          banner.style.color = q >= 85 ? '#86efac' : '#fde047';
          if (obj.id === 'moon') {
            const mp = getMoonPhaseData();
            banner.textContent = `🌙 ${obj.name[currentLang]} • ${mp.phaseName} (${mp.illum}%) • ${currentLang === 'en' ? 'Sharpness' : 'Резкость'}: ${q}%`;
          } else if (PLANET_ORBITS[obj.id]) {
            const pp = getRealPlanetPhaseData(obj.id);
            const phLbl = currentLang === 'en' ? 'Phase' : 'Фаза';
            banner.textContent = `🪐 ${obj.name[currentLang]} • ${phLbl}: ${pp.illum}% • ${currentLang === 'en' ? 'Sharpness' : 'Резкость'}: ${q}%`;
          } else {
            banner.textContent = `🎯 ${obj.name[currentLang]} • ${currentLang === 'en' ? 'Sharpness' : 'Резкость'}: ${q}%`;
          }
          capBtn.disabled = false;
          capBtn.textContent = currentLang === 'en' ? `📸 Capture (+${Math.round(obj.reward * (q / 100))} ✨)` : `📸 Снять кадр (+${Math.round(obj.reward * Math.max(0.2, q / 100))} ✨)`;
        }
      } else {
        if (guideEnabled) {
          const nextObj = (window._pinnedCompassId && CELESTIAL_OBJECTS.find(o => o.id === window._pinnedCompassId)) || CELESTIAL_OBJECTS.find(o => o.reqTier <= sc.tier && !atlas[o.id]) || CELESTIAL_OBJECTS[0];
          banner.style.display = 'block';
          banner.style.borderColor = 'rgba(56,189,248,0.4)';
          banner.style.color = '#7dd3fc';
          const noc = getObjectCoords(nextObj);
          banner.textContent = `🧭 ${nextObj.name[currentLang]}: Az ${noc.az.toFixed(1)}° / Alt ${noc.alt.toFixed(1)}°`;
        } else {
          banner.style.display = 'none';
        }
        capBtn.disabled = true;
        capBtn.textContent = currentLang === 'en' ? '📸 Point at an object' : currentLang === 'ua' ? '📸 Наведи на об’єкт' : '📸 Наведи на объект';
      }
    }

    document.getElementById('focusSlider').addEventListener('input', e => {
      focusVal = parseInt(e.target.value, 10);
      document.getElementById('focuserLabel').textContent = `🎯 ${currentLang === 'en' ? 'Focus' : 'Фокус'}: ${focusVal}%`;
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
      if (!obj) { showToast('🎯 Наведи телескоп на объект!'); return; }
      if (getScope().tier < obj.reqTier) { showToast(`🔒 Нужен телескоп Tier ${obj.reqTier}`); return; }
      lastPhotoTs = now;
      playShutterSound();
      const q = getFocusQuality(obj);
      const isFirst = !atlas[obj.id];
      const magBonus = getMagnification() >= 60 ? 1.25 : 1.0;
      const locBonus = getLocation().bonus;
      const vcamBonus = (ownedOptics.includes('videocam') && videoCamActive) ? 1.45 : 1.0;
      const isStackedShot = window._stackedTargetId === obj.id && (Date.now() - (window._stackedAtMs || 0) < 45000);
      const stackBonus = isStackedShot ? 1.35 : 1.0;
      const mult = Math.max(0.25, q / 100) * locBonus * vcamBonus * stackBonus * (uhcActive && (obj.isNebula || obj.isGalaxy) ? 1.35 : 1) * (isFirst ? 2.5 : 1) * magBonus;
      const earned = Math.round(obj.reward * mult);
      points += earned;
      window._lastShotEarned = earned;
      window._lastShotDoubled = false;
      const prevBest = (atlas[obj.id] && atlas[obj.id].bestQ) || 0;
      atlas[obj.id] = { bestQ: Math.max(prevBest, q), count: ((atlas[obj.id] && atlas[obj.id].count) || 0) + 1 };
      try {
        if (window._lapCaptureActive && typeof laptopCam !== 'undefined') {
          const prevRig = scopeRig.visible, prevGnd = groundGroup.visible;
          scopeRig.visible = false; groundGroup.visible = false;
          if (celestialMeshes['moon']) celestialMeshes['moon'].scale.setScalar(1.0);
          renderer.setRenderTarget(null);
          renderer.render(scene, laptopCam);
          if (celestialMeshes['moon']) celestialMeshes['moon'].scale.setScalar(nakedEyeMode ? 2.5 : 1.0);
          scopeRig.visible = prevRig; groundGroup.visible = prevGnd;
        } else {
          renderer.render(scene, camera);
        }
        const cv = renderer.domElement;
        const size = Math.min(cv.width, cv.height);
        const sx = Math.floor((cv.width - size) * 0.5);
        const sy = Math.floor((cv.height - size) * 0.5);
        const off = document.createElement('canvas');
        off.width = 200; off.height = 200;
        const og = off.getContext('2d');
        og.drawImage(cv, sx, sy, size, size, 0, 0, 200, 200);
        const imgUrl = off.toDataURL('image/jpeg', 0.74);
        photoAlbum.unshift({
          id: obj.id,
          name: obj.name[currentLang] || obj.name.ru,
          q,
          mag: (!nakedEyeMode && finderMode) ? 8 : getMagnification(),
          ep: (!nakedEyeMode && finderMode) ? '8×50' : getEp().label,
          ts: Date.now(),
          img: imgUrl
        });
        if (photoAlbum.length > 18) photoAlbum.length = 18;
        savePhotoAlbum();
      } catch {}
      saveState();
      syncLeaderboard();
      updateAllUI();
      showToast(`${isFirst ? '🌟 Открытие! ' : '📸 '}${obj.name[currentLang]} (${q}%) +${earned} ✨`);
      if (obj.isCluster) markQuestDone('q_cluster');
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
          document.getElementById('focuserLabel').textContent = `🎯 ${currentLang === 'en' ? 'Focus' : 'Фокус'}: ${focusVal}%`;
          isSwappingOptic = false;
          updateAllUI();
        }, 360);
      }, 340);
    }

    function renderEyepieceBar() {
      const bar = document.getElementById('eyepieceBar');
      const curTier = getScope().tier || 1;
      bar.innerHTML = EYEPIECES.filter(e => !e.isBarlow && !e.isFilter && !e.isGear && (!e.adminOnly || isOwnerAdmin())).map(ep => {
        const owned = ownedOptics.includes(ep.id);
        const tierOk = curTier >= (ep.minTier || 1);
        const active = equippedEp === ep.id && tierOk;
        const locked = !owned || !tierOk;
        return `<button class="ep-btn ${active ? 'active' : ''} ${locked ? 'locked' : ''}" data-ep="${ep.id}">${ep.label}${locked ? ' 🔒' : ''}</button>`;
      }).join('');
      bar.querySelectorAll('[data-ep]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.ep;
          const epObj = EYEPIECES.find(e => e.id === id);
          const reqTier = (epObj && epObj.minTier) || 1;
          if ((getScope().tier || 1) < reqTier) {
            return showToast(`🔒 ${epObj.label} только для мощных телескопов (${reqTier >= 6 ? 'от Добсон 600 / RC 800' : 'от Астрограф 350+'})`);
          }
          if (!ownedOptics.includes(id)) return showToast('🔒 Купи этот окуляр в «Оптике»');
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
        bBtn.textContent = '🔒 Барлоу';
      } else if (bf > 1) {
        bBtn.textContent = `${bf}x Барлоу: ВКЛ`;
      } else {
        bBtn.textContent = 'Барлоу: ВЫКЛ';
      }
      const vBtn = document.getElementById('toggleVideoEpBtn');
      if (vBtn) {
        const ownV = ownedOptics.includes('videocam');
        vBtn.classList.toggle('active', ownV && videoCamActive);
        vBtn.textContent = ownV ? (videoCamActive ? '📹 Видео-окуляр: ВКЛ' : '📹 Видео-окуляр: ВЫКЛ') : '🔒 Видео-окуляр';
      }
      const gBtn = document.getElementById('openGoToBtn');
      if (gBtn) {
        const ownG = ownedOptics.includes('goto_mount');
        gBtn.classList.toggle('active', ownG);
        gBtn.textContent = ownG ? '🎯 Автонаводка GoTo' : '🔒 Автонаводка GoTo';
      }
    }

    function renderShop() {
      const el = document.getElementById('shopContent');
      const adSt = getAdLimitState();
      const adBtnLabel = adSt.remaining <= 0 ? 'Лимит 5/5' : (adSt.cdLeft > 0 ? fmtAdCd(adSt.cdLeft) : '+1 500 ✨');
      const adShopHtml = isRewardAdReady() ? `
        <div class="card item-row" style="border-color:rgba(250,204,21,0.45);background:linear-gradient(135deg,rgba(234,179,8,0.12),rgba(15,23,42,0.88));margin-bottom:10px;">
          <div>
            <div style="font-weight:900;font-size:13px;color:#fde047;">🎬 Бонус за просмотр рекламы</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">+1 500 ✨ • Осталось сегодня: ${adSt.remaining}/5 (кд 5 мин)</div>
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
              ? `<button class="buy-btn" disabled>🔒 Штатив T${s.tier}</button>`
              : `<button class="buy-btn" data-buyscope="${s.id}" ${points < s.cost ? 'disabled' : ''}>${s.cost.toLocaleString('ru-RU')} ✨</button>`;
        const reqNote = (!owned && !tripodOk) ? `<div style="font-size:10.5px;color:#fca5a5;margin-top:3px;">🔒 Требуется: ${reqTripod.name[currentLang]}</div>` : '';
        const admStyle = s.adminOnly ? 'border-color:rgba(168,85,247,0.55);background:linear-gradient(135deg,rgba(147,51,234,0.16),rgba(15,23,42,0.9));' : '';
        return `<div class="card item-row" style="${admStyle}"><div><div style="font-weight:800;font-size:13px;">🔭 ${s.name[currentLang]}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${s.desc[currentLang]}</div>${reqNote}</div>${btn}</div>`;
      }).join('');

      const maxOwnedTier = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
      const opHtml = EYEPIECES.filter(e => (e.cost > 0 || (e.adminOnly && isOwnerAdmin())) && !e.isGear).map(op => {
        const owned = ownedOptics.includes(op.id);
        const reqTier = op.minTier || 1;
        const tierOk = maxOwnedTier >= reqTier;
        const btn = owned
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Owned' : 'Куплено'}</button>`
          : !tierOk
            ? `<button class="buy-btn" disabled>🔒 Tier ${reqTier}+</button>`
            : `<button class="buy-btn" data-buyop="${op.id}" ${points < op.cost ? 'disabled' : ''}>${op.cost} ✨</button>`;
        const tierNote = reqTier >= 6 ? ' • Только для Tier 6 (Добсон 600 / RC 800)' : reqTier >= 5 ? ' • Только для Tier 5+ (от Астрограф 350)' : '';
        const desc = op.isBarlow ? `${op.factor}x увеличение к любому окуляру` : op.isFilter ? '+35% к награде за туманности и галактики' : (op.focal >= 40 ? `Широкоугольный ${op.label} — широкий обзор неба${tierNote}` : `Фокусное ${op.label} — больше зум`);
        const admOpStyle = op.adminOnly ? 'border-color:rgba(168,85,247,0.55);background:linear-gradient(135deg,rgba(147,51,234,0.16),rgba(15,23,42,0.9));' : '';
        return `<div class="card item-row" style="${admOpStyle}"><div><div style="font-weight:800;font-size:13px;">🔍 ${op.label}${op.adminOnly ? ' [Admin]' : ''}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${desc}</div></div>${btn}</div>`;
      }).join('');

      const locHtml = LOCATIONS.map(loc => {
        const owned = ownedLocations.includes(loc.id);
        const eq = equippedLocation === loc.id;
        const btn = eq
          ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Active' : 'Выбрано'}</button>`
          : owned
            ? `<button class="buy-btn" data-eqloc="${loc.id}">${currentLang === 'en' ? 'Travel' : 'Перейти'}</button>`
            : `<button class="buy-btn" data-buyloc="${loc.id}" ${points < loc.cost ? 'disabled' : ''}>${loc.cost} ✨</button>`;
        return `<div class="card item-row"><div><div style="font-weight:800;font-size:13px;">📍 ${loc.name[currentLang]}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${loc.desc[currentLang]}</div></div>${btn}</div>`;
      }).join('');

      el.innerHTML = adShopHtml + `<div style="font-weight:900;font-size:13px;margin-bottom:7px;color:#38bdf8;">🦾 Штативы и монтировки</div>${trHtml}<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#7dd3fc;">🔭 Телескопы</div>${scHtml}<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#fde047;">🔍 Окуляры и фильтры</div>${opHtml}<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#f472b6;">💻 Астрофото и автоматика (CMOS, Ноутбук, GoTo)</div>${EYEPIECES.filter(e => e.isGear).map(op => {
        const owned = ownedOptics.includes(op.id);
        const btn = owned ? `<button class="buy-btn equipped" disabled>${currentLang === 'en' ? 'Owned' : 'Куплено'}</button>` : `<button class="buy-btn" data-buyop="${op.id}" ${points < op.cost ? 'disabled' : ''}>${op.cost} ✨</button>`;
        return `<div class="card item-row"><div><div style="font-weight:800;font-size:13px;">${op.label}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${op.desc}</div></div>${btn}</div>`;
      }).join('')}<div style="font-weight:900;font-size:13px;margin:10px 0 7px;color:#4ade80;">🌍 Локации наблюдения</div>${locHtml}`;

      const shopAdBtn = document.getElementById('watchShopAdBtn');
      if (shopAdBtn) {
        shopAdBtn.addEventListener('click', () => {
          showRewardedAd(() => {
            points += 1500;
            saveState();
            syncLeaderboard();
            updateAllUI();
            triggerHaptic('success');
            showToast('🎬 Награда получена: +1 500 ✨!');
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
        showToast(`🦾 Куплен штатив: ${tr.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqtripod]').forEach(b => b.addEventListener('click', () => {
        equippedTripod = b.dataset.eqtripod;
        scopeAlt = clampScopeAlt(scopeAlt);
        saveState(); updateAllUI();
        showToast(`🦾 Установлен: ${getTripod().name[currentLang]}`);
      }));
      el.querySelectorAll('[data-buyscope]').forEach(b => b.addEventListener('click', () => {
        const s = TELESCOPES.find(x => x.id === b.dataset.buyscope);
        if (!s || (s.adminOnly && !isOwnerAdmin())) return;
        if (!s.adminOnly && getMaxTripodTier() < s.tier) {
          const reqTr = TRIPODS.find(t => t.tier === s.tier);
          return showToast(`🔒 Сначала купи штатив: ${reqTr ? reqTr.name[currentLang] : 'Tier ' + s.tier}`);
        }
        if (points < s.cost) return;
        points -= s.cost;
        ownedScopes.push(s.id);
        equippedScope = s.id;
        saveState(); updateAllUI();
        showToast(`🔭 Куплено: ${s.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqscope]').forEach(b => b.addEventListener('click', () => {
        equippedScope = b.dataset.eqscope;
        const curEpObj = getEp();
        if ((getScope().tier || 1) < (curEpObj.minTier || 1)) {
          equippedEp = 'ep25';
          showToast(`ℹ️ ${curEpObj.label} не подходит к этому телескопу — выбран 25mm`);
        }
        saveState(); updateAllUI();
      }));
      el.querySelectorAll('[data-buyloc]').forEach(b => b.addEventListener('click', () => {
        const loc = LOCATIONS.find(x => x.id === b.dataset.buyloc);
        if (!loc || points < loc.cost) return;
        points -= loc.cost;
        ownedLocations.push(loc.id);
        equippedLocation = loc.id;
        buildEnvironment();
        saveState(); updateAllUI();
        showToast(`📍 Локация: ${loc.name[currentLang]}`);
      }));
      el.querySelectorAll('[data-eqloc]').forEach(b => b.addEventListener('click', () => {
        equippedLocation = b.dataset.eqloc;
        buildEnvironment();
        saveState(); updateAllUI();
        showToast(`📍 Перемещено: ${getLocation().name[currentLang]}`);
      }));
      el.querySelectorAll('[data-buyop]').forEach(b => b.addEventListener('click', () => {
        const op = EYEPIECES.find(x => x.id === b.dataset.buyop);
        if (!op || points < op.cost) return;
        const reqT = op.minTier || 1;
        const maxT = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
        if (maxT < reqT) return showToast(`🔒 Нужен телескоп Tier ${reqT}+`);
        points -= op.cost;
        ownedOptics.push(op.id);
        if (op.isFilter) uhcActive = true;
        if (op.id === 'videocam') videoCamActive = true;
        saveState(); updateAllUI();
        showToast(`🔍 Куплено: ${op.label}`);
      }));
    }

    function renderAtlas() {
      const el = document.getElementById('atlasContent');
      const found = Object.keys(atlas).length;
      const questsHtml = `<div class="card" style="border-color:rgba(250,204,21,0.35);">
        <div style="font-weight:900;font-size:13px;color:#fde68a;margin-bottom:6px;">📋 Ежедневные задания</div>` +
        DAILY_QUEST_POOL.map(q => {
          const st = questProgress[q.id] || {};
          const btnHtml = st.claimed
            ? `<span style="font-size:11px;color:#4ade80;font-weight:800;">✅ Получено</span>`
            : st.done
            ? `<button class="q-btn" data-claim-quest="${q.id}" style="padding:4px 9px;font-size:11px;border-color:#facc15;color:#fde047;">🎁 +${q.reward} ✨</button>`
            : `<span style="font-size:11px;color:#94a3b8;">+${q.reward} ✨</span>`;
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06);">
            <span style="font-size:11.5px;color:${st.done ? '#e2e8f0' : '#94a3b8'};">${st.done ? '✅ ' : '▫️ '}${q.title[currentLang]}</span>
            ${btnHtml}
          </div>`;
        }).join('') + `</div>`;
      const renderAlbumCards = (items) => items.map((p, idx) => `<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.1);border-radius:10px;overflow:hidden;">
              <img src="${p.img}" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#020617;" />
              <div style="padding:6px 7px;">
                <div style="font-weight:800;font-size:11px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
                <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${p.mag}× • ${p.q}%</div>
                <div style="display:flex;gap:4px;margin-top:5px;">
                  <button class="q-btn" data-dl-photo="${idx}" style="flex:1;padding:3px 4px;font-size:10px;">💾 Скачать</button>
                  <button class="q-btn" data-del-photo="${idx}" style="flex:0 0 auto;padding:3px 6px;font-size:10px;color:#fda4af;">🗑️</button>
                </div>
              </div>
            </div>`).join('');
      const recentPhotos = photoAlbum.slice(0, 2);
      const albumHtml = `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-weight:900;font-size:13px;color:#7dd3fc;">📸 Фотоальбом (${photoAlbum.length})</span>
          ${photoAlbum.length ? '<span style="font-size:10.5px;color:#94a3b8;">2 последних</span>' : ''}
        </div>` +
        (photoAlbum.length === 0
          ? `<div style="font-size:11.5px;color:#94a3b8;">Пока пусто — сделайте снимок в телескопе или на ноутбуке!</div>`
          : `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">` + renderAlbumCards(recentPhotos) + `</div>` +
            (photoAlbum.length > 2 ? `<button class="q-btn" id="openFullAlbumBtn" style="width:100%;margin-top:8px;padding:7px;font-size:11.5px;color:#7dd3fc;border-color:rgba(56,189,248,0.35);">🖼️ Посмотреть все (${photoAlbum.length})</button>` : '')) + `</div>`;
      el.innerHTML = questsHtml + albumHtml + `<div class="card" style="font-weight:800;font-size:13px;color:#7dd3fc;">🌌 Открыто объектов: ${found} / ${CELESTIAL_OBJECTS.length}</div>` +
        CELESTIAL_OBJECTS.map(obj => {
          const rec = atlas[obj.id];
          const oc = getObjectCoords(obj);
          const isPinned = window._pinnedCompassId === obj.id;
          return `<div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div style="font-weight:800;font-size:13px;">${rec ? '✅' : '🔒'} ${obj.name[currentLang]}</div>
              <span style="font-size:11px;color:${rec ? '#4ade80' : '#94a3b8'};font-weight:800;">${rec ? `Фокус ${rec.bestQ}%` : `Tier ${obj.reqTier}`}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:5px;gap:8px;">
              <span style="font-size:11.5px;color:#7dd3fc;font-weight:700;">🧭 Az ${oc.az.toFixed(1)}° • Alt ${oc.alt.toFixed(1)}°</span>
              <button class="q-btn" data-pin-compass="${obj.id}" style="padding:3px 8px;font-size:10.5px;${isPinned ? 'border-color:#38bdf8;color:#7dd3fc;' : ''}">${isPinned ? '📍 В компасе' : '🧭 В компас'}</button>
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-top:5px;">${obj.fact[currentLang]}</div>
          </div>`;
        }).join('');
    }
    function renderFullAlbumModal() {
      const cnt = document.getElementById('fullAlbumCount');
      const grid = document.getElementById('fullAlbumGrid');
      if (cnt) cnt.textContent = String(photoAlbum.length);
      if (!grid) return;
      grid.innerHTML = photoAlbum.length
        ? photoAlbum.map((p, idx) => `<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.1);border-radius:10px;overflow:hidden;">
            <img src="${p.img}" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#020617;" />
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
          showToast('💾 Кадр сохранён!');
        }
      }
    });
    document.getElementById('atlasContent').addEventListener('click', (e) => {
      if (e.target.closest('#openFullAlbumBtn')) {
        renderFullAlbumModal();
        if (_faModal) _faModal.classList.add('open');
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
          showToast(`🎁 Награда получена: +${q.reward} ✨`);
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
        if (obj) showToast(`🧭 ${obj.name[currentLang]} закреплён в компасе`);
        document.querySelector('.nav-btn[data-tab="scope"]').click();
      }
      updateScopeHUD();
      renderAtlas();
    });

    function renderAbout() {
      document.getElementById('aboutContent').innerHTML = `
        <div class="card">
          <div style="font-weight:900;font-size:14px;">ℹ️ AgentScope 3D (v${APP_VERSION})</div>
          <div style="font-size:11.5px;color:#7dd3fc;margin-top:3px;">🕒 Обновлено: ${LAST_UPDATED_AT}</div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="q-btn" id="openIdeaBtn" style="flex:1;padding:8px;font-size:12px;">💡 Идеи</button>
            <button class="q-btn" id="openBugBtn" style="flex:1;padding:8px;font-size:12px;color:#fca5a5;border-color:rgba(239,68,68,0.35);">🐞 Баги / проблемы</button>
          </div>
        </div>
        <div class="card">
          <div style="font-weight:800;color:#4ade80;margin-bottom:5px;">📖 Как играть</div>
          <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
            • Сначала огляди ночное небо глазами (<strong>1x</strong>), затем нажми <strong>🔭 Смотреть в телескоп</strong>.<br>
            • На окуляре <strong>25mm</strong> планеты выглядят как яркие звёзды — наведи перекрестие и переключай на <strong>10mm / 4mm + 2x Барлоу</strong>.<br>
            • Настрой фокус до 90%+ и нажми <strong>📸 Снять кадр</strong>: первое открытие даёт <strong>x2.5 ✨</strong>, а повторные кадры (раз в 8 сек) приносят очки на новые телескопы.
          </div>
        </div>
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;"><div style="font-weight:800;color:#7dd3fc;">📋 История обновлений</div><button class="q-btn" id="openTechLogBtn" style="padding:4px 9px;font-size:11px;white-space:nowrap;">🔧 Тех. обновления</button></div>
          <div style="font-size:11.5px;color:#cbd5e1;line-height:1.5;">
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
      `;
    }

    function updateAllUI() {
      build3DTelescopeModel();
      document.getElementById('pointsPill').textContent = `✨ ${points.toLocaleString('ru-RU')}`;
      renderEyepieceBar();
      updateScopeHUD();
      renderShop();
      renderAtlas();
      renderAbout();
      updateSunLightForPhase();
      const mp = getMoonPhaseData();
      const phaseTxt = document.getElementById('moonPhaseInfoText');
      if (phaseTxt) {
        phaseTxt.textContent = `${mp.phaseName} • ${mp.illum}% (${mp.ageDays.toFixed(1)} дн.) • ${moonPhaseMode === 'real' ? 'Реальная дата' : 'Ручной выбор'}`;
      }
      const pSlider = document.getElementById('moonPhaseSlider');
      if (pSlider) pSlider.value = Math.round(mp.ageDays * 10);
      const pRealBtn = document.getElementById('moonPhaseRealBtn');
      if (pRealBtn) pRealBtn.style.borderColor = moonPhaseMode === 'real' ? '#38bdf8' : 'rgba(255,255,255,0.14)';
      document.getElementById('toggleGuideBtn').textContent = `🧭 Подсказка: ${guideEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
      document.body.classList.toggle('night-vision', nightVision);
      const nvBtn = document.getElementById('toggleNightVisionBtn');
      if (nvBtn) nvBtn.textContent = currentLang === 'en'
        ? `🔴 Night Vision (UI): ${nightVision ? 'ON' : 'OFF'}`
        : `🔴 Ночной режим (UI): ${nightVision ? 'ВКЛ' : 'ВЫКЛ'}`;
      const sndBtn = document.getElementById('toggleSoundBtn');
      if (sndBtn) sndBtn.textContent = currentLang === 'en'
        ? `🔊 Motors & Shutter Sound: ${soundEnabled ? 'ON' : 'OFF'}`
        : `🔊 Звук моторов и затвора: ${soundEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
      const hapBtn = document.getElementById('toggleHapticBtn');
      if (hapBtn) hapBtn.textContent = currentLang === 'en'
        ? `📳 Haptic Feedback: ${hapticEnabled ? 'ON' : 'OFF'}`
        : `📳 Виброотклик: ${hapticEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
      const rBtn = document.getElementById('toggleReticleBtn');
      if (rBtn) {
        rBtn.textContent = currentLang === 'en'
          ? `🎯 Center Reticle: ${showReticle ? 'ON' : 'OFF'}`
          : currentLang === 'ua'
          ? `🎯 Приціл у центрі: ${showReticle ? 'УВІМК' : 'ВИМК'}`
          : `🎯 Прицел в центре: ${showReticle ? 'ВКЛ' : 'ВЫКЛ'}`;
      }
      const cBtn = document.getElementById('toggleConstellationsBtn');
      if (cBtn) {
        cBtn.textContent = currentLang === 'en'
          ? `✨ Constellations: ${showConstellations ? 'ON' : 'OFF'}`
          : currentLang === 'ua'
          ? `✨ Сузір'я: ${showConstellations ? 'УВІМК' : 'ВИМК'}`
          : `✨ Созвездия: ${showConstellations ? 'ВКЛ' : 'ВЫКЛ'}`;
      }
      updateTimeUI();
      const wNames = currentLang === 'en' ? ['Clear', 'Light Haze', 'Cloudy'] : ['Ясно', 'Лёгкая дымка', 'Облачно'];
      const wIcons = ['☀️', '⛅', '☁️'];
      const wTxt = `${wIcons[weatherMode]} Погода: ${wNames[weatherMode]}`;
      ['toggleWeatherBtn', 'skyWeatherBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.textContent = wTxt; });
      const lBtn = document.getElementById('toggleLunarEclipseBtn');
      const sBtn = document.getElementById('toggleSolarEclipseBtn');
      if (lBtn) {
        const lAct = activeEclipse === 'lunar';
        lBtn.textContent = lAct ? '🩸 Лунное: Идёт' : '🩸 Лунное затмение';
        lBtn.style.borderColor = lAct ? '#ef4444' : 'rgba(255,255,255,0.14)';
        lBtn.style.color = lAct ? '#fca5a5' : '#e2e8f0';
      }
      if (sBtn) {
        const sAct = activeEclipse === 'solar';
        sBtn.textContent = sAct ? '🌑 Солнечное: Идёт' : '🌑 Солнечное затмение';
        sBtn.style.borderColor = sAct ? '#facc15' : 'rgba(255,255,255,0.14)';
        sBtn.style.color = sAct ? '#fde047' : '#e2e8f0';
      }
      const eqBtn = document.getElementById('toggleEqTrackBtn');
      if (eqBtn) {
        eqBtn.textContent = eqTracking ? '🛰️ EQ: ВКЛ' : '🛰️ EQ: ВЫКЛ';
        eqBtn.style.borderColor = eqTracking ? '#38bdf8' : 'rgba(255,255,255,0.16)';
        eqBtn.style.color = eqTracking ? '#7dd3fc' : '#e2e8f0';
      }
      const lblTT = document.getElementById('lblTimeTitle');
      if (lblTT) lblTT.textContent = currentLang === 'en' ? '🕒 Time of Day' : currentLang === 'ua' ? '🕒 Час доби' : '🕒 Время суток';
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
        return showToast('⏳ Дождись окончания автонаводки GoTo!');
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
        showToast('📹 Сначала включи CMOS видео-окуляр!');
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
        return showToast('🔒 Купи линзу Барлоу в «Оптике»');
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
      if (!ownedOptics.includes('videocam')) return showToast('🔒 Купи Видео-окуляр в «Оптике»');
      if (isSwappingOptic) return;
      const cap = videoCamActive ? 'Ставим обычный окуляр' : 'Подключаем CMOS Видео-окуляр';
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
        if (!silent) showToast('⏹️ Автонаводка остановлена');
      }
    }

    function slewGoToTarget(targetObj) {
      if (!targetObj) return;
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
        showToast(`🌅 ${targetObj.name[currentLang]} сейчас за горизонтом (Alt ${oc.alt.toFixed(0)}°). Прокрути время или выбери «Орбита»!`);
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
      showToast(`🎯 GoTo: наведение на ${gotoTargetName} (~${Math.ceil(dur / 1000)}с)`);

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
          if (ownedOptics.includes('autofocus')) {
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
          showToast(`✅ GoTo: ${gotoTargetName} в центре окуляра!`);
        }
      }
      updateScopeHUD();
      _slewRafId = requestAnimationFrame(stepSlew);
    }

    const gotoModal = document.getElementById('gotoModal');
    document.getElementById('toggleSteerScopeBtn').addEventListener('click', () => {
      if (isGoToSlewing) return showToast('⏳ Идёт автонаводка GoTo');
      manualSteerMode = !manualSteerMode;
      playMechClick(manualSteerMode ? 320 : 210, 0.04);
      updateScopeHUD();
      if (manualSteerMode) showToast('🕹️ Двигай пальцем по экрану, чтобы крутить телескоп');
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
      if (ownedOptics.includes('autofocus') && window._gotoTargetObj) {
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
      showToast(`⚡ GoTo завершён: ${gotoTargetName} в центре!`);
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
    document.getElementById('openGoToBtn').addEventListener('click', () => {
      if (!ownedOptics.includes('goto_mount')) return showToast('🔒 Купи Автонаводку GoTo в «Оптике»');
      const list = document.getElementById('gotoTargetList');
      const isOrbitLoc = getLocation().id === 'orbit';
      const sunGoToObj = { id: 'sun', isSunTarget: true, name: { ru: '☀️ Солнце', en: '☀️ Sun', ua: '☀️ Сонце' } };
      const mainObjects = CELESTIAL_OBJECTS.filter(o => !o.isStarTarget && (!isOrbitLoc || o.id !== 'iss') && (isOrbitLoc || !o.isL2Only));
      const starObjects = CELESTIAL_OBJECTS.filter(o => o.isStarTarget);
      const rareTarget = (activeRareEvent && (!isOrbitLoc || activeRareEvent.id !== 'iss')) ? activeRareEvent : null;
      const targets = [sunGoToObj, ...(rareTarget ? [...mainObjects, rareTarget] : mainObjects), ...starObjects];
      const fmtGoToBtn = (o, extraStyle = '') => {
        const alt = getObjectCoords(o).alt;
        const low = !isOrbitLoc && o.id !== 'sun' && alt < 3;
        const tag = low ? ` <span style="opacity:0.75;font-size:10px;">(🌅 ${alt.toFixed(0)}°)</span>` : '';
        const dim = low ? 'opacity:0.55;' : '';
        return `<button class="q-btn" data-gotoid="${o.id}" style="text-align:left;padding:7px 9px;font-size:11.5px;${extraStyle}${dim}">${o.name[currentLang]}${tag}</button>`;
      };
      const mainHtml = [sunGoToObj, ...(rareTarget ? [...mainObjects, rareTarget] : mainObjects)]
        .map(o => fmtGoToBtn(o)).join('');
      const starsHtml = starObjects
        .map(o => fmtGoToBtn(o, 'border-color:rgba(250,204,21,0.28);')).join('');
      list.innerHTML = `
        ${mainHtml}
        <button class="q-btn" id="toggleGotoStarsBtn" style="grid-column:1/-1;text-align:left;padding:8px 10px;font-size:12px;font-weight:800;color:#fde047;border-color:rgba(250,204,21,0.45);background:rgba(234,179,8,0.10);">▶ ⭐ Звёзды (${starObjects.length})</button>
        <div id="gotoStarsSublist" style="display:none;grid-column:1/-1;grid-template-columns:1fr 1fr;gap:6px;">${starsHtml}</div>
      `;
      const starsToggle = document.getElementById('toggleGotoStarsBtn');
      const starsSub = document.getElementById('gotoStarsSublist');
      if (starsToggle && starsSub) {
        starsToggle.addEventListener('click', () => {
          const open = starsSub.style.display === 'grid';
          starsSub.style.display = open ? 'none' : 'grid';
          starsToggle.textContent = `${open ? '▶' : '▼'} ⭐ Звёзды (${starObjects.length})`;
        });
      }
      list.querySelectorAll('[data-gotoid]').forEach(b => b.addEventListener('click', () => {
        const t = targets.find(x => x.id === b.dataset.gotoid);
        gotoModal.classList.remove('open');
        slewGoToTarget(t);
      }));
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
    document.getElementById('toggleTimeBarBtn').addEventListener('click', () => {
      const bar = document.getElementById('skyTimeBar');
      if (!bar) return;
      const isOpen = bar.style.display === 'flex';
      bar.style.display = isOpen ? 'none' : 'flex';
      triggerHaptic('light');
    });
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
        showToast(kind === 'lunar' ? '🌕 Лунное затмение завершается...' : '☀️ Солнечное затмение завершается...');
        return;
      }
      activeEclipse = kind;
      eclipseState = { type: kind, startMs: nowMs, durMs: 28000, exiting: false, exitStartMs: 0, maxNotified: false };
      if (kind === 'solar' && getSolarState().alt < 4) setSkyTimeMinutes(780, true);
      if (kind === 'lunar' && getSolarState().alt > -4) setSkyTimeMinutes(1320, true);
      triggerHaptic('medium');
      updateAllUI();
      showToast(kind === 'lunar' ? '🌒 Начинается лунное затмение...' : '🌑 Начинается солнечное затмение...');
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
    if (ctrlToggleBtn && ctrlDockEl) {
      ctrlToggleBtn.addEventListener('click', () => {
        controlsCollapsed = !controlsCollapsed;
        ctrlDockEl.classList.toggle('collapsed', controlsCollapsed);
        ctrlToggleBtn.textContent = controlsCollapsed
          ? (currentLang === 'en' ? '▲ Menu' : '▲ Меню')
          : (currentLang === 'en' ? '▼ Hide menu' : '▼ Скрыть меню');
        if (quickViewBtn) {
          quickViewBtn.style.display = (controlsCollapsed && !laptopViewMode) ? 'flex' : 'none';
          quickViewBtn.textContent = nakedEyeMode ? '🔭' : '👁️';
        }
        triggerHaptic('light');
      });
    }
    const finderBtnEl = document.getElementById('toggleFinderBtn');
    if (finderBtnEl) finderBtnEl.addEventListener('click', () => {
      finderMode = !finderMode;
      triggerHaptic('light');
      updateScopeHUD();
      showToast(finderMode ? '🎯 Искатель Telrad 8×50 (красные кольца)' : '🔭 Возврат в основной окуляр');
    });
        const eqBtnEl = document.getElementById('toggleEqTrackBtn');
    if (eqBtnEl) eqBtnEl.addEventListener('click', () => {
      eqTracking = !eqTracking;
      window._eqLockedRaDec = null;
      triggerHaptic('light');
      saveState();
      updateAllUI();
      showToast(eqTracking ? '🛰️ EQ-трекинг включён — объект удерживается в центре' : '🔭 Ручное ведение (Добсон)');
    });
    const lapStackEl = document.getElementById('lapStackBtn');
    if (lapStackEl) lapStackEl.addEventListener('click', () => {
      if (window._stackingBusy) return;
      const { obj } = getNearestObjectInView();
      if (!obj) { showToast('🔭 Сначала наведите телескоп на объект!'); return; }
      window._stackingBusy = true;
      let step = 0;
      const timer = setInterval(() => {
        step++;
        lapStackEl.textContent = `🧬 ${step}/20`;
        if (step >= 20) {
          clearInterval(timer);
          window._stackingBusy = false;
          window._stackedTargetId = obj.id;
          window._stackedAtMs = Date.now();
          lapStackEl.textContent = '🧬 +35% ✨';
          markQuestDone('q_stack');
          triggerHaptic('success');
          showToast(`🧬 Стекинг 20 кадров завершён! Резкость и +35% ✨ на ${obj.name[currentLang]}`);
          setTimeout(() => { if (!window._stackingBusy) lapStackEl.textContent = '🧬 Стекинг'; }, 4000);
        }
      }, 110);
    });
        document.querySelectorAll('.time-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        setSkyTimeMinutes(parseFloat(btn.dataset.mins) || 1320, true);
        triggerHaptic('light');
      });
    });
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
      localStorage.setItem('ss_phase_mode', 'real');
      updateAllUI();
      showToast('📅 Установлена реальная фаза Луны на сегодня');
    });
    document.getElementById('moonPhaseSlider').addEventListener('input', e => {
      moonPhaseMode = 'manual';
      manualMoonDay = parseInt(e.target.value, 10) / 10;
      localStorage.setItem('ss_phase_mode', 'manual');
      localStorage.setItem('ss_phase_day', String(manualMoonDay));
      updateAllUI();
    });

    document.getElementById('resetGameBtn').addEventListener('click', () => {
      if (!confirm('Сбросить весь прогресс?')) return;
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
                else if (k === 'loc' && id !== 'meadow') { ownedLocations = ownedLocations.filter(x => x !== id); if (equippedLocation === id) equippedLocation = 'meadow'; }
                changed = true;
              } else if (c.type === 'grantAll') {
                ownedTripods = TRIPODS.map(t => t.id); equippedTripod = 'tripod_omni360';
                ownedScopes = TELESCOPES.filter(s => !s.adminOnly).map(s => s.id); ownedOptics = EYEPIECES.filter(e => !e.adminOnly).map(e => e.id);
                ownedLocations = LOCATIONS.map(l => l.id); changed = true;
              } else if (c.type === 'resetInv') {
                ownedTripods = ['tripod_light']; equippedTripod = 'tripod_light';
                ownedScopes = ['binoc']; equippedScope = 'binoc';
                ownedOptics = ['ep25']; equippedEp = 'ep25'; equippedBarlow = 'none'; uhcActive = false;
                ownedLocations = ['meadow']; equippedLocation = 'meadow'; changed = true;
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
                equippedBarlow = 'none'; uhcActive = false; ownedLocations = ['meadow']; equippedLocation = 'meadow';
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
        ...EYEPIECES.filter(e => !e.adminOnly).map(e => `<option value="optic:${e.id}">🔍 ${e.name ? e.name.ru : e.label}</option>`),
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
      listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:10px;">⏳ Загрузка игроков...</div>';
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
      listEl.innerHTML = filtered.map(r => {
        const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[r.uid]);
        const isBan = Boolean(cachedBannedUids && cachedBannedUids[r.uid]);
        const selCls = admSelectedUid === r.uid ? 'border-color:#38bdf8;background:rgba(56,189,248,0.14);' : '';
        return `<button class="q-btn" data-admuid="${escHtml(r.uid)}" style="display:flex;justify-content:space-between;align-items:center;text-align:left;padding:6px 8px;font-size:11px;${selCls}">
          <span><strong>${escHtml(r.name || 'Астроном')}</strong> ${isHid ? '👻' : ''} ${isBan ? '🚫' : ''}<br><span style="font-size:9.5px;color:#94a3b8;">${escHtml(r.uid)} • 🔭 ${r.atlasCount || 0}</span></span>
          <span style="color:#fde047;font-weight:800;">✨ ${Number(r.points || 0).toLocaleString('ru-RU')}</span>
        </button>`;
      }).join('');
      listEl.querySelectorAll('[data-admuid]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!isOwnerAdmin()) return;
          admSelectedUid = btn.dataset.admuid;
          const rec = admPlayersCache.find(x => x.uid === admSelectedUid);
          if (!rec) return;
          document.getElementById('admPlayerPanel').style.display = 'block';
          document.getElementById('admSelName').textContent = rec.name || 'Астроном';
          document.getElementById('admSelMeta').textContent = `${rec.uid} • ✨ ${Number(rec.points || 0).toLocaleString('ru-RU')} • 🔭 ${rec.atlasCount || 0}`;
          const isBan = Boolean(cachedBannedUids && cachedBannedUids[rec.uid]);
          const isHid = Boolean(cachedHiddenUids && cachedHiddenUids[rec.uid]);
          document.getElementById('admPlBanToggleBtn').textContent = isBan ? '✅ Разбанить' : '🚫 Забанить';
          document.getElementById('admPlToggleHideBtn').textContent = isHid ? '👁️ Вернуть в топ' : '👻 Скрыть из топа';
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
      document.getElementById('admPlBanToggleBtn').textContent = cachedBannedUids[uid] ? '✅ Разбанить' : '🚫 Забанить';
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
    document.getElementById('shareShotBtn').addEventListener('click', async () => {
      const card = document.createElement('canvas');
      card.width = 1080; card.height = 1080;
      const g = card.getContext('2d');
      g.fillStyle = '#020510';
      g.fillRect(0, 0, 1080, 1080);
      g.save();
      g.beginPath(); g.arc(540, 460, 390, 0, Math.PI * 2); g.clip();
      applyFovStarSizing(camera.fov);
      renderer.render(scene, camera);
      const cw = skyCanvas.width || 1, ch = skyCanvas.height || 1;
      const side = Math.min(cw, ch);
      g.drawImage(skyCanvas, (cw - side) / 2, (ch - side) * 0.42, side, side, 150, 70, 780, 780);
      g.restore();
      g.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      g.lineWidth = 6;
      g.beginPath(); g.arc(540, 460, 392, 0, Math.PI * 2); g.stroke();
      const { obj } = getNearestObjectInView();
      const sc = getScope();
      const mag = nakedEyeMode ? 1 : getMagnification();
      const title = obj ? obj.name[currentLang] : (currentLang === 'en' ? 'Deep Night Sky' : 'Ночное небо');
      g.fillStyle = '#f8fafc';
      g.font = '800 44px "Exo 2", system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(title, 540, 925);
      g.fillStyle = '#7dd3fc';
      g.font = '600 28px "Exo 2", system-ui, sans-serif';
      g.fillText(`${sc.name[currentLang]} • ${mag}x • ${getLocation().name[currentLang]}`, 540, 975);
      g.fillStyle = '#94a3b8';
      g.font = '600 24px "Exo 2", system-ui, sans-serif';
      g.fillText('AgentScope 3D • @AgentGame', 540, 1025);
      const dataUrl = card.toDataURL('image/png');
      window._lastShotDataUrl = dataUrl;
      window._lastShotTitle = title;
      window._lastShotMag = mag;
      document.getElementById('shotPreviewImg').src = dataUrl;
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
    let cachedIdeas = JSON.parse(localStorage.getItem('ss_ideas_cache') || '[]');
    let cachedBugs = JSON.parse(localStorage.getItem('ss_bugs_cache') || '[]');
    let votedIdeas = JSON.parse(localStorage.getItem('ss_voted_ideas') || '[]');
    let votedBugs = JSON.parse(localStorage.getItem('ss_voted_bugs') || '[]');

    function getTgAuthor() {
      try {
        const u = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user;
        if (u) return u.username ? '@' + u.username : (u.first_name || 'Астроном');
      } catch {}
      return 'Астроном';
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
    let cachedHiddenUids = JSON.parse(localStorage.getItem('ss_hidden_uids_cache') || '{}');
    let cachedBannedUids = {};
    function isHiddenLeaderRecord(rec) {
      if (!rec) return true;
      if (rec.hidden) return true;
      const u = String(rec.uid || '');
      const n = String(rec.name || '').toLowerCase().replace(/^@/, '');
      if (n === 'agentikss') return true;
      if (u.startsWith('loc_')) return true;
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
      const rec = {
        uid,
        name: getTgAuthor(),
        points: Math.round(points || 0),
        atlasCount: Object.keys(atlas || {}).length,
        scope: (sc && sc.name && (sc.name.ru || sc.name)) || 'Труба 50/300',
        ts: now
      };
      fetch(`${FB_AS_URL}/agentscope_leaders/${encodeURIComponent(uid)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rec)
      }).catch(() => {});
    }
    async function openLeaderboardModal() {
      triggerHaptic('light');
      const modal = document.getElementById('leaderboardModal');
      const listEl = document.getElementById('leaderboardList');
      const myRankEl = document.getElementById('leaderboardMyRank');
      listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px;">⏳ Загрузка рейтинга...</div>';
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
        const myUid = getPlayerUid();
        let rows = data ? Object.values(data).filter(x => x && typeof x.points === 'number' && !isHiddenLeaderRecord(x)) : [];
        rows.sort((a, b) => (b.points || 0) - (a.points || 0) || (b.atlasCount || 0) - (a.atlasCount || 0));
        const myIdx = rows.findIndex(x => x.uid === myUid);
        const top30 = rows.slice(0, 30);
        if (!top30.length) {
          listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px;">Пока никого нет — сделай первый снимок!</div>';
          return;
        }
        const totalObj = CELESTIAL_OBJECTS.length;
        listEl.innerHTML = top30.map((r, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
          const isMe = r.uid === myUid;
          return `<div class="lb-row ${isMe ? 'me' : ''}">
            <div class="lb-rank">${medal}</div>
            <div class="lb-info">
              <div class="lb-name">${escHtml(r.name || 'Астроном')}</div>
              <div class="lb-sub">🔭 ${r.atlasCount || 0}/${totalObj} • ${escHtml(r.scope || '')}</div>
            </div>
            <div class="lb-pts">✨ ${Number(r.points || 0).toLocaleString('ru-RU')}</div>
          </div>`;
        }).join('');
        if (myIdx >= 0) {
          myRankEl.textContent = `Твоё место: #${myIdx + 1} из ${rows.length} • ✨ ${Math.round(points).toLocaleString('ru-RU')}`;
        }
      } catch {
        listEl.innerHTML = '<div style="text-align:center;color:#fca5a5;font-size:12px;padding:18px;">Не удалось загрузить таблицу лидеров</div>';
      }
    }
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
            <button class="fb-vote-btn ${voted ? 'voted' : ''}" data-vote-idea="${escHtml(it.id)}">👍 ${it.votes || 0}</button>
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
    const WHATS_NEW_VERSION = '5.31';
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
      document.getElementById('whatsNewTitle').textContent = `🚀 Что нового в v${WHATS_NEW_VERSION}`;
      document.getElementById('whatsNewBody').innerHTML = `
        • <strong>🌑 Реалистичные спутники:</strong> текстуры 1024px, вулканический выброс на <strong>Ио</strong> + кольцо Пеле, 3-струйный гейзер на <strong>Энцеладе</strong>, бассейн Валгалла на Каллисто, область Галилео на Ганимеде, моря Титана и новый спутник Урана — <strong>Миранда</strong>.<br>
        • <strong>🌀 Новые галактики:</strong> спиральная <strong>Водоворот (M51)</strong> со спутником NGC 5195 и приливным мостом, а также <strong>Сомбреро (M104)</strong> с чётким пылевым кольцом.<br>
        • <strong>🌌 Новые туманности:</strong> планетарная <strong>Кольцо (M57)</strong> с белым карликом, остаток сверхновой <strong>Крабовидная (M1)</strong> с пульсаром и знаменитая <strong>Конская Голова (IC 434)</strong>.
      `;
      document.getElementById('whatsNewModal').classList.add('open');
    }
    if (window._bootSplashDone) {
      setTimeout(showWhatsNewIfNeeded, 350);
    } else {
      window._onBootSplashClosed = () => setTimeout(showWhatsNewIfNeeded, 350);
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
