    const skyCanvas = document.getElementById('skyCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas: skyCanvas, antialias: true, logarithmicDepthBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030816);
    scene.fog = new THREE.FogExp2(0x030816, 0.032);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    let camAz = 14;   // degrees (-110 .. 110)
    let scopeAz = 14, scopeAlt = 26;
    let visualCamAz = 14, visualCamAlt = 14;
    let visualScopeAz = 14, visualScopeAlt = 26;
    let manualSteerMode = false;
    let isGoToSlewing = false;
    let gotoTargetName = '';
    let gotoEndMs = 0;
    let camAlt = 14;  // degrees (8 .. 78)
    let focusVal = 50;
    let nakedEyeMode = true; // Start looking at the night sky with naked eye!
    let laptopViewMode = false;
    let laptopZoom = 1.6;

    // Realistic Atmospheric Sky Dome + Milky Way Band
    function getSkyShaderColors(locId) {
      if (locId === 'orbit') {
        return { top: 0x000103, mid: 0x000206, hor: 0x000208, mw: 1.05 };
      } else if (locId === 'balcony') {
        return { top: 0x03050d, mid: 0x090c18, hor: 0x26150e, mw: 0.14 };
      } else if (locId === 'mountain') {
        return { top: 0x000104, mid: 0x020612, hor: 0x060e20, mw: 0.95 };
      }
      return { top: 0x010308, mid: 0x030816, hor: 0x081326, mw: 0.62 };
    }
    const initSkyCols = getSkyShaderColors(equippedLocation);
    const skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(initSkyCols.top) },
        uMid: { value: new THREE.Color(initSkyCols.mid) },
        uHor: { value: new THREE.Color(initSkyCols.hor) },
        uMwStrength: { value: initSkyCols.mw },
        uFov: { value: 58.0 },
        uHorizonFade: { value: 1.0 },
        uHorToEq: { value: computeEqToHorMatrices(getCurrentLSTDeg(), OBSERVER_LAT_DEG).horToEq3 }
      },
      vertexShader: `
        precision highp float;
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHor;
        uniform float uMwStrength;
        uniform float uFov;
        uniform float uHorizonFade;
        uniform mat3 uHorToEq;
        varying vec3 vWorldDir;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
                mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 3; i++) {
            v += a * noise3(p);
            p = p * 2.12 + vec3(13.1, 7.7, 5.3);
            a *= 0.48;
          }
          return v;
        }
        vec3 fieldStars(vec2 cuv, float cface, float scale, float density, float rad) {
          vec2 p = cuv * scale;
          vec2 id = floor(p);
          vec2 f = fract(p);
          vec3 cellKey = vec3(id, cface * 137.0 + scale * 0.07);
          float h0 = hash31(cellKey);
          if (h0 < density) return vec3(0.0);
          vec2 off = 0.18 + 0.64 * vec2(hash31(cellKey + 11.7), hash31(cellKey + 29.3));
          float d = length(f - off);
          float invR = 1.0 / max(0.01, rad);
          float core = exp(-d * d * invR * invR * 2.2);
          float mag = pow((h0 - density) / max(0.001, 1.0 - density), 1.35);
          float tint = hash31(cellKey + 71.9);
          vec3 sCol = tint < 0.25 ? vec3(1.0, 0.80, 0.56) : (tint < 0.65 ? vec3(0.96, 0.98, 1.0) : vec3(0.70, 0.86, 1.0));
          return sCol * core * (0.45 + 1.15 * mag);
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, -0.2, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHor, mix(uMid, uTop, smoothstep(0.08, 0.72, h)), smoothstep(0.0, 0.22, h))
            : mix(uHor, uTop, 1.0 - smoothstep(-0.2, 0.0, h));

          // Real J2000 Equatorial direction so Milky Way & fieldStars rotate with planets and constellations
          vec3 dEq = normalize(uHorToEq * d);
          vec3 galNormal = normalize(vec3(-0.867666, -0.198076, 0.455984));
          float signedPlane = dot(dEq, galNormal);
          float planeDist = abs(signedPlane);
          float bandWide = exp(-planeDist * planeDist * 18.0);
          float bandTight = exp(-planeDist * planeDist * 62.0);
          float rift = 1.0;
          float mwGlowZoomFade = smoothstep(1.8, 18.0, uFov);

          float skyHorFade = mix(1.0, smoothstep(-0.02, 0.12, h), uHorizonFade);
          if (bandWide > 0.018 && skyHorFade > 0.005) {
            vec3 galCoreDir = normalize(vec3(-0.054876, -0.872764, -0.484919));
            float core = exp(-dot(dEq - galCoreDir, dEq - galCoreDir) * 3.6);
            float innerCore = exp(-dot(dEq - galCoreDir, dEq - galCoreDir) * 16.0);

            vec3 warp = vec3(
              noise3(dEq * 6.8 + vec3(1.2, 4.5, 2.8)),
              noise3(dEq * 6.8 + vec3(8.4, 2.1, 6.7)),
              noise3(dEq * 6.8 + vec3(3.9, 9.2, 1.4))
            ) - 0.5;
            vec3 dw = normalize(dEq + warp * 0.15);

            float hfMix = smoothstep(1.2, 14.0, uFov);
            float clouds = fbm3(dw * 10.5);
            float fineClouds = mix(0.5, noise3(dw * 46.0), hfMix);
            float starCloud = smoothstep(0.22, 0.84, clouds * 0.72 + fineClouds * 0.28);

            float dustBase = fbm3(dw * 14.5 + vec3(5.2, 1.8, 9.1));
            float dustFil = mix(0.5, 1.0 - abs(noise3(dw * 32.0 + warp * 3.0) * 2.0 - 1.0), hfMix);
            float riftCenter = abs(signedPlane + (dustBase - 0.5) * 0.12);
            float primaryRift = smoothstep(0.006, 0.064, riftCenter);
            float secondaryRift = 1.0 - 0.72 * smoothstep(0.42, 0.86, dustFil) * smoothstep(0.36, 0.74, dustBase) * exp(-planeDist * planeDist * 88.0);
            rift = clamp(primaryRift * secondaryRift, 0.05, 1.0);

            if (mwGlowZoomFade > 0.01) {
              vec3 outerMw = vec3(0.38, 0.54, 0.90);
              vec3 midMw = vec3(0.84, 0.82, 0.80);
              vec3 coreMw = vec3(1.00, 0.76, 0.34);
              vec3 innerGold = vec3(1.00, 0.88, 0.48);
              vec3 dustWarm = vec3(0.24, 0.13, 0.06);
              vec3 h2Tint = vec3(0.94, 0.40, 0.58);
              float h2Mask = smoothstep(0.66, 0.90, clouds) * smoothstep(0.55, 0.85, fineClouds) * bandTight;
              float cygnusWarm = exp(-dot(dEq - normalize(vec3(0.45, -0.62, 0.64)), dEq - normalize(vec3(0.45, -0.62, 0.64))) * 4.2);

              vec3 mwColor = mix(outerMw, midMw, starCloud * 0.70);
              mwColor = mix(mwColor, coreMw, clamp(core * 0.96 + cygnusWarm * 0.62, 0.0, 1.0));
              mwColor = mix(mwColor, innerGold, clamp(innerCore * 0.88 + cygnusWarm * 0.25, 0.0, 1.0));
              mwColor = mix(mwColor, dustWarm, (1.0 - rift) * 0.44 * (core + 0.25));
              mwColor = mix(mwColor, h2Tint, h2Mask * 0.20);

              float coreGlow = core * 1.95 + innerCore * 1.15 + cygnusWarm * 0.75;
              float mwTotal = (bandWide * 0.46 + bandTight * 0.54) * (0.16 + 0.84 * starCloud) * mix(rift, 1.0, innerCore * 0.45) * (0.48 + coreGlow) * mwGlowZoomFade;
              col += mwColor * mwTotal * 0.38 * uMwStrength * skyHorFade;
            }
          }

          // Cube-face 2D coordinates in Equatorial space so 1x..6400x stars rotate with planets
          vec3 ad = abs(dEq);
          vec2 cuv;
          float cface;
          if (ad.x >= ad.y && ad.x >= ad.z) {
            cuv = dEq.yz / ad.x;
            cface = dEq.x > 0.0 ? 0.0 : 1.0;
          } else if (ad.y >= ad.x && ad.y >= ad.z) {
            cuv = dEq.xz / ad.y;
            cface = dEq.y > 0.0 ? 2.0 : 3.0;
          } else {
            cuv = dEq.xy / ad.z;
            cface = dEq.z > 0.0 ? 4.0 : 5.0;
          }
          float horizonVis = mix(1.0, smoothstep(-0.02, 0.10, h), uHorizonFade);
          float mwDensBoost = clamp((bandWide * 0.65 + bandTight * 0.90) * rift * uMwStrength, 0.0, 1.0);

          // 1x..10x Milky Way pinpoint starfield so the band visibly sparkles with real stars
          float mwStarVis = smoothstep(4.0, 24.0, uFov) * horizonVis * mwDensBoost;
          if (mwStarVis > 0.01) {
            col += fieldStars(cuv, cface, 175.0, mix(0.92, 0.30, mwDensBoost), 0.068) * mwStarVis * 1.15;
          }

          // Resolved pinpoint telescopic stars at narrow FOV (0.005 deg .. 26 deg)
          float teleStarsFade = (1.0 - smoothstep(4.0, 26.0, uFov)) * horizonVis;
          if (teleStarsFade > 0.01) {
            float thresh1 = mix(0.76, 0.32, mwDensBoost);
            float thresh2 = mix(0.80, 0.38, mwDensBoost);
            float w1 = (1.0 - smoothstep(2.0, 22.0, uFov)) * smoothstep(0.18, 0.70, uFov);
            float w2 = (1.0 - smoothstep(0.35, 3.2, uFov)) * smoothstep(0.03, 0.14, uFov);
            float w3 = (1.0 - smoothstep(0.04, 0.32, uFov)) * smoothstep(0.008, 0.03, uFov);
            float w4 = (1.0 - smoothstep(0.012, 0.06, uFov));
            vec3 fStars = vec3(0.0);
            if (w1 > 0.01) fStars += fieldStars(cuv, cface, 260.0, thresh1, 0.042) * w1;
            if (w2 > 0.01) fStars += fieldStars(cuv, cface, 680.0, thresh2, 0.040) * w2;
            if (w3 > 0.01) fStars += fieldStars(cuv, cface, 2200.0, thresh2, 0.038) * w3;
            if (w4 > 0.01) fStars += fieldStars(cuv, cface, 7200.0, thresh2, 0.036) * w4;
            col += fStars * teleStarsFade;
          }

          // Fine highp dithering to eliminate 8-bit banding completely
          float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(max(col + dither, 0.0), 1.0);
        }
      `,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 24), skyDomeMat);
    skyDome.renderOrder = -10;
    scene.add(skyDome);

    function makeStarGlowTexture(hexColor) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const g = c.getContext('2d');
      const col = new THREE.Color(hexColor);
      const rgb = `${Math.round(col.r*255)},${Math.round(col.g*255)},${Math.round(col.b*255)}`;
      const grad = g.createRadialGradient(32, 32, 1, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.22, `rgba(${rgb},0.85)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    }

    // Daytime / Sunset 3D Sun + Corona
    const sunGroup = new THREE.Group();
    const sunDisk = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
    );
    const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeStarGlowTexture(0xffffff),
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    }));
    sunHalo.scale.set(22, 22, 1);
    sunGroup.add(sunDisk, sunHalo);
    sunGroup.renderOrder = -7;
    scene.add(sunGroup);
    const solarEclipseDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.38, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x020617, fog: false })
    );
    solarEclipseDisc.position.set(0, 0, 0.35);
    solarEclipseDisc.visible = false;
    sunGroup.add(solarEclipseDisc);

    // Drifting Weather / Cloud Layer
    const cloudDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCloudCover: { value: 0.0 },
        uTint: { value: new THREE.Color(0x1e293b) }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        uniform float uCloudCover;
        uniform vec3 uTint;
        varying vec3 vDir;
        float h21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
                     mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          if (uCloudCover < 0.01 || vDir.y < 0.01) discard;
          vec2 uv = vDir.xz / (vDir.y + 0.18) * 1.6 + vec2(uTime * 0.012, uTime * 0.005);
          float c = n2(uv) * 0.62 + n2(uv * 2.3 - vec2(uTime * 0.008, 0.0)) * 0.38;
          float thresh = mix(0.88, 0.42, uCloudCover);
          float alpha = smoothstep(thresh, thresh + 0.28, c) * smoothstep(0.01, 0.22, vDir.y) * (0.48 + 0.35 * uCloudCover);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uTint * (0.85 + 0.35 * c), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false
    });
    const cloudDome = new THREE.Mesh(new THREE.SphereGeometry(235, 24, 16), cloudDomeMat);
    cloudDome.renderOrder = -3;
    scene.add(cloudDome);

    // Circular Soft-Glow Colored Starfield (no square pixels!)
    function makeRoundStarTexture() {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.24, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.48, 'rgba(255,255,255,0.22)');
      grad.addColorStop(0.66, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      const rt = new THREE.CanvasTexture(c);
      rt.anisotropy = 8;
      rt.minFilter = THREE.LinearMipmapLinearFilter;
      rt.magFilter = THREE.LinearFilter;
      return rt;
    }
    const celestialSphereGroup = new THREE.Group();
    celestialSphereGroup.quaternion.setFromRotationMatrix(
      computeEqToHorMatrices(getCurrentLSTDeg(), OBSERVER_LAT_DEG).eqToHor4
    );
    scene.add(celestialSphereGroup);

    // Real J2000 Star Catalog (130+ named & constellation stars with RA, Dec, Vmag, B-V)
    function bvToColor(bv) {
      if (bv < -0.1) return new THREE.Color(0x9bb8ff);
      if (bv < 0.15) return new THREE.Color(0xcad8ff);
      if (bv < 0.45) return new THREE.Color(0xf4f6ff);
      if (bv < 0.75) return new THREE.Color(0xfff4d8);
      if (bv < 1.15) return new THREE.Color(0xffd2a1);
      return new THREE.Color(0xffad70);
    }
    const REAL_STARS = {
      // Ursa Major
      Dubhe: [165.93, 61.75, 1.79, 1.07], Merak: [165.46, 56.38, 2.37, -0.02],
      Phecda: [178.46, 53.69, 2.44, 0.00], Megrez: [183.86, 57.03, 3.31, 0.08],
      Alioth: [193.51, 55.96, 1.77, -0.02], Mizar: [200.98, 54.93, 2.27, 0.02],
      Alkaid: [206.89, 49.31, 1.86, -0.19], Muscida: [127.57, 60.72, 3.35, 0.85],
      // Ursa Minor
      Polaris: [37.95, 89.26, 1.98, 0.60], Yildun: [263.05, 86.59, 4.35, 0.02],
      EpsilonUMi: [251.49, 82.04, 4.23, 0.90], ZetaUMi: [236.01, 77.79, 4.32, 0.04],
      Kochab: [222.68, 74.16, 2.08, 1.47], Pherkad: [230.18, 71.83, 3.05, 0.05],
      EtaUMi: [244.38, 75.76, 4.95, 0.37],
      // Cassiopeia
      Caph: [2.29, 59.15, 2.27, 0.34], Schedar: [10.13, 56.54, 2.23, 1.17],
      GammaCas: [14.18, 60.72, 2.47, -0.15], Ruchbah: [21.45, 60.24, 2.68, 0.13],
      Segin: [28.60, 63.67, 3.38, -0.15],
      // Orion
      Betelgeuse: [88.79, 7.41, 0.50, 1.85], Bellatrix: [81.28, 6.35, 1.64, -0.22],
      Mintaka: [83.00, -0.30, 2.23, -0.22], Alnilam: [84.05, -1.20, 1.70, -0.19],
      Alnitak: [85.19, -1.94, 1.77, -0.21], Saiph: [86.94, -9.67, 2.06, -0.17],
      Rigel: [78.63, -8.20, 0.12, -0.03], Meissa: [83.78, 9.93, 3.39, -0.18],
      // Taurus + Pleiades
      Aldebaran: [68.98, 16.51, 0.85, 1.54], Elnath: [81.57, 28.61, 1.65, -0.13],
      ZetaTau: [84.41, 21.14, 3.00, -0.19], Ain: [67.15, 19.18, 3.53, 1.01],
      GammaTau: [64.95, 15.63, 3.65, 0.99], LambdaTau: [60.17, 12.49, 3.47, -0.12],
      Alcyone: [56.87, 24.11, 2.87, -0.09], Atlas: [57.29, 24.05, 3.63, -0.09],
      Electra: [56.22, 24.11, 3.70, -0.11], Maia: [56.46, 24.37, 3.87, -0.07],
      Merope: [56.58, 23.95, 4.18, -0.06], Taygeta: [56.30, 24.47, 4.30, -0.11],
      // Gemini
      Castor: [113.65, 31.89, 1.58, 0.03], Pollux: [116.33, 28.03, 1.14, 1.00],
      Alhena: [99.43, 16.40, 1.93, 0.00], Wasat: [110.03, 21.98, 3.53, 0.34],
      Mebsuta: [100.98, 25.13, 2.98, 1.40], Tejat: [95.74, 22.51, 2.88, 1.64],
      XiGem: [101.32, 12.90, 3.36, 0.43],
      // Auriga
      Capella: [79.17, 46.00, 0.08, 0.80], Menkalinan: [89.88, 44.95, 1.90, 0.03],
      ThetaAur: [89.93, 37.21, 2.62, -0.08], Hassaleh: [74.25, 33.17, 2.69, 1.53],
      // Canis Major & Minor
      Sirius: [101.29, -16.72, -1.46, 0.00], Mirzam: [95.67, -17.96, 1.98, -0.24],
      Wezen: [107.10, -26.39, 1.84, 0.67], Adhara: [104.66, -28.97, 1.50, -0.21],
      Aludra: [111.02, -29.30, 2.45, -0.08],
      Procyon: [114.83, 5.22, 0.34, 0.42], Gomeisa: [111.79, 8.29, 2.90, -0.09],
      // Leo
      Regulus: [152.09, 11.97, 1.35, -0.11], Algieba: [154.99, 19.84, 2.08, 1.15],
      Adhafera: [154.17, 23.42, 3.44, 0.31], Rasalas: [148.19, 26.01, 3.88, 1.22],
      Denebola: [177.26, 14.57, 2.14, 0.09], Zosma: [168.53, 20.52, 2.56, 0.12],
      Chertan: [168.56, 15.43, 3.33, 0.06],
      // Bootes & Corona Borealis
      Arcturus: [213.92, 19.18, -0.05, 1.23], Izar: [221.25, 27.07, 2.37, 0.97],
      Muphrid: [208.67, 18.40, 2.68, 0.58], Nekkar: [225.49, 40.39, 3.50, 0.97],
      Seginus: [218.02, 38.31, 3.03, 0.19],
      Alphecca: [233.67, 26.71, 2.23, -0.02], Nusakan: [231.96, 29.11, 3.68, 0.28],
      GammaCrB: [235.69, 26.30, 3.84, -0.01], ThetaCrB: [233.23, 31.36, 4.14, -0.13],
      // Lyra, Cygnus, Aquila
      Vega: [279.23, 38.78, 0.03, 0.00], Sheliak: [282.52, 33.36, 3.45, 0.00],
      Sulafat: [284.74, 32.69, 3.24, -0.05], DeltaLyr: [283.63, 36.90, 4.22, 1.65],
      Deneb: [310.36, 45.28, 1.25, 0.09], Sadr: [305.56, 40.26, 2.20, 0.68],
      GienahCyg: [311.55, 33.97, 2.46, 1.03], DeltaCyg: [296.24, 45.13, 2.87, -0.03],
      Albireo: [292.68, 27.96, 3.08, 1.13],
      Altair: [297.70, 8.87, 0.77, 0.22], Tarazed: [296.56, 10.61, 2.72, 1.52],
      Alshain: [298.83, 6.41, 3.71, 0.86], ZetaAql: [286.35, 13.86, 2.99, 0.01],
      ThetaAql: [302.83, -0.82, 3.23, -0.07],
      // Pegasus & Andromeda & Triangulum
      Markab: [346.19, 15.21, 2.49, -0.04], Scheat: [345.94, 28.08, 2.42, 1.67],
      Algenib: [3.31, 15.18, 2.83, -0.23], Alpheratz: [2.10, 29.09, 2.06, -0.11],
      Enif: [326.05, 9.88, 2.39, 1.52], Homam: [340.37, 10.83, 3.40, -0.09],
      Mirach: [17.43, 35.62, 2.06, 1.58], Almach: [30.97, 42.33, 2.18, 1.20],
      DeltaAnd: [9.83, 30.86, 3.27, 1.28],
      Mothallah: [28.27, 29.58, 3.41, 0.49], BetaTri: [32.39, 34.99, 3.00, 0.14],
      GammaTri: [34.33, 33.85, 4.01, 0.02],
      // Perseus & Aries
      Mirfak: [51.08, 49.86, 1.79, 0.48], Algol: [47.04, 40.96, 2.12, -0.05],
      ZetaPer: [58.53, 31.88, 2.85, 0.12], EpsilonPer: [59.46, 40.01, 2.89, -0.18],
      DeltaPer: [55.73, 47.79, 3.01, -0.13], GammaPer: [46.20, 53.51, 2.93, 0.70],
      Hamal: [31.79, 23.46, 2.00, 1.15], Sheratan: [28.66, 20.81, 2.64, 0.13],
      Mesarthim: [28.38, 19.29, 3.88, -0.02],
      // Cepheus & Draco
      Alderamin: [319.64, 62.59, 2.44, 0.22], Alfirk: [322.16, 70.56, 3.23, -0.22],
      Errai: [354.84, 77.63, 3.21, 1.03], ZetaCep: [332.71, 58.20, 3.35, 1.57],
      IotaCep: [342.42, 66.20, 3.52, 1.05],
      Eltanin: [269.15, 51.49, 2.23, 1.52], Rastaban: [262.61, 52.30, 2.79, 0.98],
      Kuma: [263.07, 55.18, 4.88, 0.26], Grumium: [268.38, 56.87, 3.75, 1.18],
      Athebyne: [245.99, 61.51, 2.74, 0.91], Thuban: [211.10, 64.38, 3.65, -0.05],
      Giausar: [172.85, 69.33, 3.84, 1.62],
      // Pisces & Aquarius (ecliptic zodiac)
      Alrescha: [30.51, 2.76, 3.82, 0.02], EtaPsc: [22.87, 15.35, 3.62, 0.97],
      GammaPsc: [349.29, 3.28, 3.70, 0.92], OmegaPsc: [359.83, 6.86, 4.01, 0.42],
      Sadalmelik: [331.45, -0.32, 2.95, 0.98], Sadalsuud: [322.89, -5.57, 2.90, 0.83],
      Skat: [343.66, -15.82, 3.27, 0.08]
    };

    const CONSTELLATIONS = [
      { id: 'UMa', name: { ru: 'Большая Медведица', ua: 'Велика Ведмедиця', en: 'Ursa Major' }, center: 'Megrez',
        lines: [['Dubhe','Merak'],['Merak','Phecda'],['Phecda','Megrez'],['Megrez','Dubhe'],['Megrez','Alioth'],['Alioth','Mizar'],['Mizar','Alkaid'],['Dubhe','Muscida']] },
      { id: 'UMi', name: { ru: 'Малая Медведица', ua: 'Мала Ведмедиця', en: 'Ursa Minor' }, center: 'ZetaUMi',
        lines: [['Polaris','Yildun'],['Yildun','EpsilonUMi'],['EpsilonUMi','ZetaUMi'],['ZetaUMi','Kochab'],['Kochab','Pherkad'],['Pherkad','EtaUMi'],['EtaUMi','ZetaUMi']] },
      { id: 'Cas', name: { ru: 'Кассиопея', ua: 'Кассіопея', en: 'Cassiopeia' }, center: 'GammaCas',
        lines: [['Caph','Schedar'],['Schedar','GammaCas'],['GammaCas','Ruchbah'],['Ruchbah','Segin']] },
      { id: 'Ori', name: { ru: 'Орион', ua: 'Оріон', en: 'Orion' }, center: 'Alnilam',
        lines: [['Betelgeuse','Meissa'],['Meissa','Bellatrix'],['Betelgeuse','Alnitak'],['Bellatrix','Mintaka'],['Mintaka','Alnilam'],['Alnilam','Alnitak'],['Alnitak','Saiph'],['Mintaka','Rigel'],['Saiph','Rigel']] },
      { id: 'Tau', name: { ru: 'Телец', ua: 'Телець', en: 'Taurus' }, center: 'Aldebaran',
        lines: [['Elnath','Ain'],['Ain','GammaTau'],['GammaTau','Aldebaran'],['Aldebaran','ZetaTau'],['GammaTau','LambdaTau']] },
      { id: 'Gem', name: { ru: 'Близнецы', ua: 'Близнюки', en: 'Gemini' }, center: 'Wasat',
        lines: [['Castor','Pollux'],['Castor','Mebsuta'],['Mebsuta','Tejat'],['Pollux','Wasat'],['Wasat','Alhena'],['Alhena','XiGem']] },
      { id: 'Aur', name: { ru: 'Возничий', ua: 'Візничий', en: 'Auriga' }, center: 'Capella',
        lines: [['Capella','Menkalinan'],['Menkalinan','ThetaAur'],['ThetaAur','Elnath'],['Elnath','Hassaleh'],['Hassaleh','Capella']] },
      { id: 'CMa', name: { ru: 'Большой Пёс', ua: 'Великий Пес', en: 'Canis Major' }, center: 'Sirius',
        lines: [['Sirius','Mirzam'],['Sirius','Wezen'],['Wezen','Adhara'],['Wezen','Aludra']] },
      { id: 'CMi', name: { ru: 'Малый Пёс', ua: 'Малий Пес', en: 'Canis Minor' }, center: 'Procyon',
        lines: [['Procyon','Gomeisa']] },
      { id: 'Leo', name: { ru: 'Лев', ua: 'Лев', en: 'Leo' }, center: 'Algieba',
        lines: [['Regulus','Algieba'],['Algieba','Adhafera'],['Adhafera','Rasalas'],['Algieba','Zosma'],['Zosma','Denebola'],['Denebola','Chertan'],['Chertan','Regulus']] },
      { id: 'Boo', name: { ru: 'Волопас', ua: 'Волопас', en: 'Boötes' }, center: 'Arcturus',
        lines: [['Arcturus','Muphrid'],['Arcturus','Izar'],['Izar','Nekkar'],['Nekkar','Seginus'],['Seginus','Arcturus']] },
      { id: 'CrB', name: { ru: 'Сев. Корона', ua: 'Півн. Корона', en: 'Corona Borealis' }, center: 'Alphecca',
        lines: [['ThetaCrB','Nusakan'],['Nusakan','Alphecca'],['Alphecca','GammaCrB']] },
      { id: 'Lyr', name: { ru: 'Лира', ua: 'Ліра', en: 'Lyra' }, center: 'Vega',
        lines: [['Vega','Sheliak'],['Sheliak','Sulafat'],['Sulafat','DeltaLyr'],['DeltaLyr','Vega']] },
      { id: 'Cyg', name: { ru: 'Лебедь', ua: 'Лебідь', en: 'Cygnus' }, center: 'Sadr',
        lines: [['Deneb','Sadr'],['Sadr','Albireo'],['DeltaCyg','Sadr'],['Sadr','GienahCyg']] },
      { id: 'Aql', name: { ru: 'Орёл', ua: 'Орел', en: 'Aquila' }, center: 'Altair',
        lines: [['Tarazed','Altair'],['Altair','Alshain'],['Altair','ZetaAql'],['Altair','ThetaAql']] },
      { id: 'Peg', name: { ru: 'Пегас', ua: 'Пегас', en: 'Pegasus' }, center: 'Markab',
        lines: [['Markab','Scheat'],['Scheat','Alpheratz'],['Alpheratz','Algenib'],['Algenib','Markab'],['Markab','Homam'],['Homam','Enif']] },
      { id: 'And', name: { ru: 'Андромеда', ua: 'Андромеда', en: 'Andromeda' }, center: 'Mirach',
        lines: [['Alpheratz','DeltaAnd'],['DeltaAnd','Mirach'],['Mirach','Almach']] },
      { id: 'Per', name: { ru: 'Персей', ua: 'Персей', en: 'Perseus' }, center: 'Mirfak',
        lines: [['GammaPer','Mirfak'],['Mirfak','DeltaPer'],['Mirfak','EpsilonPer'],['EpsilonPer','ZetaPer'],['Mirfak','Algol']] },
      { id: 'Cep', name: { ru: 'Цефей', ua: 'Цефей', en: 'Cepheus' }, center: 'Alderamin',
        lines: [['Alderamin','Alfirk'],['Alfirk','Errai'],['Errai','IotaCep'],['IotaCep','ZetaCep'],['ZetaCep','Alderamin']] },
      { id: 'Dra', name: { ru: 'Дракон', ua: 'Дракон', en: 'Draco' }, center: 'Athebyne',
        lines: [['Eltanin','Rastaban'],['Rastaban','Kuma'],['Kuma','Grumium'],['Grumium','Eltanin'],['Grumium','Athebyne'],['Athebyne','Thuban'],['Thuban','Giausar']] },
      { id: 'Ari', name: { ru: 'Овен', ua: 'Овен', en: 'Aries' }, center: 'Hamal',
        lines: [['Hamal','Sheratan'],['Sheratan','Mesarthim']] },
      { id: 'Tri', name: { ru: 'Треугольник', ua: 'Трикутник', en: 'Triangulum' }, center: 'Mothallah',
        lines: [['Mothallah','BetaTri'],['BetaTri','GammaTri'],['GammaTri','Mothallah']] },
      { id: 'Psc', name: { ru: 'Рыбы', ua: 'Риби', en: 'Pisces' }, center: 'Alrescha',
        lines: [['GammaPsc','OmegaPsc'],['OmegaPsc','Alrescha'],['Alrescha','EtaPsc']] },
      { id: 'Aqr', name: { ru: 'Водолей', ua: 'Водолій', en: 'Aquarius' }, center: 'Sadalmelik',
        lines: [['Sadalsuud','Sadalmelik'],['Sadalmelik','Skat']] }
    ];

    const FEATURED_STAR_LABELS = [
      ['Polaris', { ru: 'Полярная', ua: 'Полярна', en: 'Polaris' }],
      ['Sirius', { ru: 'Сириус', ua: 'Сіріус', en: 'Sirius' }],
      ['Vega', { ru: 'Вега', ua: 'Вега', en: 'Vega' }],
      ['Betelgeuse', { ru: 'Бетельгейзе', ua: 'Бетельгейзе', en: 'Betelgeuse' }],
      ['Aldebaran', { ru: 'Альдебаран', ua: 'Альдебаран', en: 'Aldebaran' }],
      ['Capella', { ru: 'Капелла', ua: 'Капелла', en: 'Capella' }]
    ];

    // Build Real Catalog + Background Equatorial Starfield
    const starGeo = new THREE.BufferGeometry();
    const starPos = [], starCols = [], starSizes = [];
    Object.values(REAL_STARS).forEach(([ra, dec, vmag, bv]) => {
      const v = raDecToEqVec(ra, dec, 190.0);
      starPos.push(v.x, v.y, v.z);
      const col = bvToColor(bv);
      const bright = Math.min(1.45, Math.max(0.45, 1.32 - vmag * 0.16));
      starCols.push(col.r * bright, col.g * bright, col.b * bright);
      const sz = Math.max(2.6, 8.8 - vmag * 1.25);
      starSizes.push(sz);
    });
    // Deterministic pseudo-random faint background stars across the full equatorial sphere
    const starPalette = [
      new THREE.Color(0x9bb8ff),
      new THREE.Color(0xeef2ff),
      new THREE.Color(0xfef9c3),
      new THREE.Color(0xfed7aa)
    ];
    let seedS = 42197;
    function randS() { seedS = (seedS * 1664525 + 1013904223) >>> 0; return seedS / 4294967296; }
    for (let i = 0; i < 1200; i++) {
      const u = randS() * 2 - 1;
      const ra = randS() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const r = 188 + randS() * 14;
      starPos.push(r * s * Math.cos(ra), r * s * Math.sin(ra), r * u);
      const col = starPalette[i % starPalette.length];
      const bright = 0.25 + Math.pow(randS(), 1.8) * 0.70;
      starCols.push(col.r * bright, col.g * bright, col.b * bright);
      starSizes.push(1.4 + Math.pow(randS(), 2.2) * 2.8);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(starCols, 3));
    starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(starSizes, 1));
    const catalogStarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTanScale: { value: 1.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uOpacity: { value: 0.95 },
        uHorizonFade: { value: 1.0 }
      },
      vertexShader: `
        attribute float aSize;
        attribute vec3 aColor;
        uniform float uTanScale;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlt;
        void main() {
          vColor = aColor;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vAlt = normalize(worldPos.xyz).y;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
          gl_PointSize = clamp(aSize * uTanScale * uPixelRatio, 1.1, 11.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec3 vColor;
        varying float vAlt;
        uniform float uOpacity;
        uniform float uHorizonFade;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;
          float core = exp(-d * d * 4.4);
          float halo = exp(-d * d * 1.45) * 0.26;
          float ext = uHorizonFade > 0.5 ? smoothstep(-0.02, 0.14, vAlt) : 1.0;
          float alpha = (core + halo) * uOpacity * ext;
          gl_FragColor = vec4(vColor * (core * 1.15 + halo * 0.65), alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const starPoints = new THREE.Points(starGeo, catalogStarMat);
    starPoints.renderOrder = -5;
    celestialSphereGroup.add(starPoints);

    // Constellation Stick-Figure Lines in Equatorial Space
    const cLinePos = [];
    CONSTELLATIONS.forEach(c => {
      c.lines.forEach(([aKey, bKey]) => {
        const a = REAL_STARS[aKey], b = REAL_STARS[bKey];
        if (!a || !b) return;
        const va = raDecToEqVec(a[0], a[1], 191.0);
        const vb = raDecToEqVec(b[0], b[1], 191.0);
        cLinePos.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
      });
    });
    const constellationLineGeo = new THREE.BufferGeometry();
    constellationLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(cLinePos, 3));
    const constellationLineMat = new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: showConstellations ? 0.18 : 0.0,
      depthWrite: false,
      fog: false
    });
    const constellationLines = new THREE.LineSegments(constellationLineGeo, constellationLineMat);
    constellationLines.renderOrder = -4;
    celestialSphereGroup.add(constellationLines);

    // Dedicated Milky Way Star Band (12,000 real pinpoint stars aligned to J2000 Galactic Plane)
    const mwStarGeo = new THREE.BufferGeometry();
    const mwStarPos = [], mwStarCols = [];
    const mwGalNormal = new THREE.Vector3(-0.867666, -0.198076, 0.455984).normalize();
    const mwGalCore = new THREE.Vector3(-0.054876, -0.872764, -0.484919).normalize();
    const mwU = new THREE.Vector3().crossVectors(mwGalNormal, new THREE.Vector3(0, 0, 1)).normalize();
    const mwV = new THREE.Vector3().crossVectors(mwGalNormal, mwU).normalize();
    const mwPalette = [
      new THREE.Color(0x9ec5ff),
      new THREE.Color(0xf1f5ff),
      new THREE.Color(0xfff4d2),
      new THREE.Color(0xffcfa0)
    ];
    for (let i = 0; i < 4500; i++) {
      const lon = randS() * Math.PI * 2;
      const u1 = Math.max(1e-5, randS());
      const u2 = randS();
      const gauss = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      const lat = gauss * (randS() < 0.55 ? 0.075 : 0.14);
      const dir = new THREE.Vector3()
        .addScaledVector(mwU, Math.cos(lon) * Math.cos(lat))
        .addScaledVector(mwV, Math.sin(lon) * Math.cos(lat))
        .addScaledVector(mwGalNormal, Math.sin(lat))
        .normalize();
      const riftWave = Math.sin(lon * 3.0 + 0.7) * 0.018 + Math.cos(lon * 7.0 - 1.2) * 0.010;
      const riftDist = Math.abs(dir.dot(mwGalNormal) + riftWave);
      const riftMask = Math.min(1, Math.max(0.12, (riftDist - 0.005) / 0.055));
      if (randS() > riftMask && randS() > 0.25) continue;
      const r = 192 + randS() * 10;
      mwStarPos.push(dir.x * r, dir.y * r, dir.z * r);
      const nearCore = Math.max(0, dir.dot(mwGalCore));
      const c = mwPalette[(nearCore > 0.45 && randS() > 0.35) ? 2 : (i % mwPalette.length)];
      const bright = (0.28 + Math.pow(randS(), 1.5) * 0.78) * (0.65 + 0.55 * nearCore) * (0.35 + 0.65 * riftMask);
      mwStarCols.push(c.r * bright, c.g * bright, c.b * bright);
    }
    mwStarGeo.setAttribute('position', new THREE.Float32BufferAttribute(mwStarPos, 3));
    mwStarGeo.setAttribute('color', new THREE.Float32BufferAttribute(mwStarCols, 3));
    const mwStarMat = new THREE.PointsMaterial({
      map: makeRoundStarTexture(),
      size: 0.38,
      vertexColors: true,
      transparent: true,
      opacity: Math.min(0.96, Math.max(0.42, initSkyCols.mw * 0.80)),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false
    });
    const mwStarPoints = new THREE.Points(mwStarGeo, mwStarMat);
    mwStarPoints.renderOrder = -6;
    celestialSphereGroup.add(mwStarPoints);

    function makeGrassTexture() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#07130d';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 8000; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        g.fillStyle = i % 3 === 0 ? 'rgba(18, 48, 32, 0.55)' : i % 2 === 0 ? 'rgba(9, 26, 17, 0.6)' : 'rgba(28, 64, 42, 0.35)';
        g.fillRect(x, y, 1.3, 2.5);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(55, 55);
      return tex;
    }

    function makeWoodDeckTexture() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#24170f';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 28) {
        g.fillStyle = (y / 28) % 2 === 0 ? '#2e1e13' : '#261810';
        g.fillRect(0, y + 2, 256, 25);
        g.fillStyle = 'rgba(255,220,180,0.04)';
        for (let k = 0; k < 12; k++) g.fillRect(Math.random() * 256, y + 4 + Math.random() * 20, 28, 1);
        g.fillStyle = '#0f0a06';
        g.fillRect(0, y, 256, 2);
      }
      return new THREE.CanvasTexture(c);
    }

    function _hash3(x, y, z) {
      let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    }
    function _vnoise3(x, y, z) {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx = x - ix, fy = y - iy, fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
      const c000 = _hash3(ix, iy, iz),     c100 = _hash3(ix + 1, iy, iz);
      const c010 = _hash3(ix, iy + 1, iz), c110 = _hash3(ix + 1, iy + 1, iz);
      const c001 = _hash3(ix, iy, iz + 1), c101 = _hash3(ix + 1, iy, iz + 1);
      const c011 = _hash3(ix, iy + 1, iz + 1), c111 = _hash3(ix + 1, iy + 1, iz + 1);
      const x00 = c000 + (c100 - c000) * ux, x10 = c010 + (c110 - c010) * ux;
      const x01 = c001 + (c101 - c001) * ux, x11 = c011 + (c111 - c011) * ux;
      const y0 = x00 + (x10 - x00) * uy, y1 = x01 + (x11 - x01) * uy;
      return y0 + (y1 - y0) * uz;
    }
    function _fbm3(x, y, z, oct = 4) {
      let v = 0, a = 0.5, f = 1.0;
      for (let i = 0; i < oct; i++) {
        v += a * _vnoise3(x * f, y * f, z * f);
        f *= 2.05; a *= 0.5;
      }
      return v;
    }

    function makeEarthOrbitTexture() {
      const W = 768, H = 384;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let py = 0; py < H; py++) {
        const v = py / H;
        const lat = (0.5 - v) * Math.PI;
        const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
        const absLat = Math.abs(sinLat);
        for (let px = 0; px < W; px++) {
          const lon = (px / W) * Math.PI * 2;
          const nx = cosLat * Math.cos(lon), ny = sinLat, nz = cosLat * Math.sin(lon);
          const cont = _fbm3(nx * 2.1 + 3.1, ny * 2.1 - 1.4, nz * 2.1 + 5.7, 5);
          const detail = _fbm3(nx * 7.5 + 9.2, ny * 7.5 + 2.1, nz * 7.5 - 4.3, 3);
          const elev = cont * 0.82 + detail * 0.18;
          let r, gr, b;
          const iceThresh = 0.88 - detail * 0.08;
          if (absLat > iceThresh) {
            r = 236; gr = 244; b = 252;
          } else if (elev < 0.505) {
            const shelf = Math.max(0, (elev - 0.44) / 0.065);
            r = Math.round(7 + shelf * 14);
            gr = Math.round(30 + shelf * 68);
            b = Math.round(82 + shelf * 82);
          } else {
            const h = (elev - 0.505) / 0.495;
            const arid = _fbm3(nx * 3.4 - 5.1, ny * 3.4 + 3.7, nz * 3.4 + 1.2, 3);
            const belt = Math.max(0, 1 - Math.abs(absLat - 0.36) * 3.2) * arid;
            if (h > 0.34) {
              // Mountain rock & snow peaks
              const sn = Math.min(1, (h - 0.34) * 4.5);
              r = Math.round(115 + sn * 125); gr = Math.round(108 + sn * 135); b = Math.round(98 + sn * 148);
            } else if (belt > 0.32) {
              // Desert / savanna
              r = Math.round(168 + detail * 30); gr = Math.round(142 + detail * 24); b = Math.round(94 + detail * 15);
            } else {
              // Forests & green plains
              r = Math.round(32 + detail * 38); gr = Math.round(88 + detail * 44); b = Math.round(42 + detail * 20);
            }
          }
          const idx = (py * W + px) * 4;
          d[idx] = r; d[idx + 1] = gr; d[idx + 2] = b; d[idx + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function makeEarthCloudsTexture() {
      const W = 768, H = 384;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let py = 0; py < H; py++) {
        const lat = (0.5 - py / H) * Math.PI;
        const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
        for (let px = 0; px < W; px++) {
          const lon = (px / W) * Math.PI * 2;
          const nx = cosLat * Math.cos(lon), ny = sinLat, nz = cosLat * Math.sin(lon);
          const wx = _fbm3(nx * 2.6 + 1.5, ny * 2.6, nz * 2.6 - 2.2, 3);
          const wz = _fbm3(nx * 2.6 - 4.1, ny * 2.6 + 2.8, nz * 2.6, 3);
          const cl = _fbm3(nx * 3.8 + wx * 1.4, ny * 5.2, nz * 3.8 + wz * 1.4, 4);
          const alpha = Math.max(0, Math.min(255, Math.round((cl - 0.49) * 520)));
          const idx = (py * W + px) * 4;
          d[idx] = 248; d[idx + 1] = 252; d[idx + 2] = 255; d[idx + 3] = alpha;
        }
      }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function makeL2MoonTexture() {
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const img = g.createImageData(W, H);
      const d = img.data;
      for (let py = 0; py < H; py++) {
        const lat = (0.5 - py / H) * Math.PI;
        const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
        for (let px = 0; px < W; px++) {
          const lon = (px / W) * Math.PI * 2;
          const nx = cosLat * Math.cos(lon), ny = sinLat, nz = cosLat * Math.sin(lon);
          const maria = _fbm3(nx * 1.8 + 2.3, ny * 1.8 - 0.7, nz * 1.8 + 4.1, 4);
          const reg = _fbm3(nx * 9.0 - 1.2, ny * 9.0 + 3.4, nz * 9.0, 3);
          const farMask = nx < 0 ? 0.85 : 0.25; // Far side has far fewer maria!
          const mareDark = Math.max(0, (0.48 - maria) * 2.2) * (1 - farMask * 0.75);
          const base = Math.max(75, Math.min(220, Math.round(176 - mareDark * 78 + (reg - 0.5) * 42)));
          const idx = (py * W + px) * 4;
          d[idx] = base; d[idx + 1] = Math.round(base * 0.99); d[idx + 2] = Math.round(base * 0.96); d[idx + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      // Soft realistic craters (no harsh black outlines)
      for (let i = 0; i < 140; i++) {
        const cx = Math.random() * W, cy = 18 + Math.random() * (H - 36);
        const r = 1.5 + Math.random() * 6.5;
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, 'rgba(62,62,60,0.28)');
        gr.addColorStop(0.75, 'rgba(80,80,78,0.16)');
        gr.addColorStop(0.92, 'rgba(225,225,220,0.22)');
        gr.addColorStop(1, 'rgba(225,225,220,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const groundGroup = new THREE.Group();
    scene.add(groundGroup);

    const hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.75);
    scene.add(hemiLight);
    const moonDirLight = new THREE.DirectionalLight(0xe2e8f0, 1.35);
    moonDirLight.position.set(8, 14, 6);
    scene.add(moonDirLight);
    const scopeGroundLight = new THREE.PointLight(0x93c5fd, 2.4, 14);
    scopeGroundLight.position.set(0.98, 2.15, 1.15);
    const warmRimLight = new THREE.PointLight(0xfde68a, 0.75, 10);
    warmRimLight.position.set(-1.82, 1.10, 0.45);

    function buildEnvironment() {
      while (groundGroup.children.length > 0) groundGroup.remove(groundGroup.children[0]);
      window._l2EarthGroup = null;
      const loc = getLocation();
      scene.background = new THREE.Color(loc.skyTint);
      scene.fog = loc.fogDensity > 0 ? new THREE.FogExp2(loc.skyTint, loc.fogDensity) : null;
      const sc = getSkyShaderColors(loc.id);
      skyDomeMat.uniforms.uTop.value.setHex(sc.top);
      skyDomeMat.uniforms.uMid.value.setHex(sc.mid);
      skyDomeMat.uniforms.uHor.value.setHex(sc.hor);
      skyDomeMat.uniforms.uMwStrength.value = sc.mw;
      if (typeof mwStarMat !== 'undefined') mwStarMat.opacity = Math.min(0.96, Math.max(0.42, sc.mw * 0.80));
      catalogStarMat.uniforms.uOpacity.value = loc.id === 'balcony' ? 0.55 : loc.id === 'meadow' ? 0.88 : 1.0;
      catalogStarMat.uniforms.uHorizonFade.value = loc.id === 'orbit' ? 0.0 : 1.0;
      skyDomeMat.uniforms.uHorizonFade.value = loc.id === 'orbit' ? 0.0 : 1.0;
      mwStarMat.opacity = Math.min(0.92, sc.mw * 0.65);

      if (loc.id === 'orbit') {
        // JWST at Sun-Earth L2: infinite-resolution GLSL Earth & Far-Side Moon
        const l2Group = new THREE.Group();

        const earthShaderMat = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0.0 },
            uSunDir: { value: new THREE.Vector3(-0.38, 0.24, 0.89).normalize() }
          },
          vertexShader: `
            varying vec3 vObjPos;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            void main() {
              vObjPos = normalize(position);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal);
              vViewDir = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            varying vec3 vObjPos;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            uniform float uTime;
            uniform vec3 uSunDir;

            float hash31(vec3 p) {
              p = fract(p * 0.1031);
              p += dot(p, p.yzx + 33.33);
              return fract((p.x + p.y) * p.z);
            }
            float noise3(vec3 p) {
              vec3 i = floor(p);
              vec3 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(hash31(i), hash31(i + vec3(1.0,0.0,0.0)), f.x),
                    mix(hash31(i + vec3(0.0,1.0,0.0)), hash31(i + vec3(1.0,1.0,0.0)), f.x), f.y),
                mix(mix(hash31(i + vec3(0.0,0.0,1.0)), hash31(i + vec3(1.0,0.0,1.0)), f.x),
                    mix(hash31(i + vec3(0.0,1.0,1.0)), hash31(i + vec3(1.0,1.0,1.0)), f.x), f.y),
                f.z
              );
            }
            float fbm(vec3 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * noise3(p);
                p = p * 2.07 + vec3(13.1, 7.7, 5.3);
                a *= 0.5;
              }
              return v;
            }
            vec3 rotY(vec3 p, float a) {
              float c = cos(a), s = sin(a);
              return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
            }

            void main() {
              vec3 p = rotY(normalize(vObjPos), uTime * 0.015);
              float absLat = abs(p.y);

              // ~71% deep ocean, ~29% realistic continents
              float warp = fbm(p * 2.0 + vec3(1.4, -2.1, 3.3));
              float cont = fbm(p * 2.2 + vec3(warp * 0.9, -warp * 0.45, warp * 0.7));
              float detail = noise3(p * 14.0 + vec3(4.2, 1.9, -3.1)) * 0.65 + noise3(p * 32.0) * 0.35;
              float micro = noise3(p * 48.0);
              float elev = cont * 0.80 + detail * 0.16 + micro * 0.04;

              float seaLevel = 0.548;
              float landMask = smoothstep(seaLevel - 0.006, seaLevel + 0.006, elev);

              // Rich NASA Blue Marble ocean palette
              vec3 deepSea = vec3(0.020, 0.065, 0.24);
              vec3 midSea  = vec3(0.038, 0.135, 0.40);
              vec3 shelf   = vec3(0.065, 0.300, 0.52);
              vec3 seaCol  = mix(deepSea, midSea, smoothstep(0.36, 0.52, elev));
              seaCol = mix(seaCol, shelf, smoothstep(0.532, 0.548, elev) * 0.85);

              // Natural olive/emerald forests, Sahara/Gobi ochre deserts & snow peaks
              float arid = noise3(p * 4.2 + vec3(-5.1, 2.7, 1.9));
              float desertBelt = exp(-pow((absLat - 0.34) * 3.4, 2.0)) * smoothstep(0.40, 0.64, arid);
              vec3 forest = mix(vec3(0.09, 0.24, 0.10), vec3(0.20, 0.34, 0.14), detail);
              vec3 desert = mix(vec3(0.56, 0.46, 0.30), vec3(0.68, 0.56, 0.38), micro);
              vec3 landCol = mix(forest, desert, desertBelt * 0.88);
              float mtn = smoothstep(0.62, 0.74, elev);
              landCol = mix(landCol, vec3(0.38, 0.34, 0.30), mtn * 0.75);
              float snow = smoothstep(0.70, 0.80, elev) + smoothstep(0.86 - detail * 0.08, 0.92 - detail * 0.05, absLat);
              landCol = mix(landCol, vec3(0.92, 0.95, 0.99), clamp(snow, 0.0, 1.0));

              vec3 surfCol = mix(seaCol, landCol, landMask);

              // Crisp swirling cyclones & wispy jet-stream clouds
              vec3 cp = rotY(normalize(vObjPos), uTime * 0.022);
              float cw1 = fbm(cp * 3.0 + vec3(2.1, -1.3, 4.4));
              float cw2 = noise3(cp * 3.5 + vec3(-3.7, 2.9, -1.8));
              float band = fbm(cp * vec3(3.4, 6.2, 3.4) + vec3(cw1 * 2.2, cw2 * 0.8, cw2 * 2.2));
              float wisp = noise3(cp * 22.0 + vec3(cw1 * 3.0));
              float cloudAlpha = smoothstep(0.49, 0.65, band * 0.72 + wisp * 0.28);

              surfCol *= (1.0 - cloudAlpha * 0.32);

              vec3 N = normalize(vNormal);
              vec3 V = normalize(vViewDir);
              vec3 L = normalize(uSunDir);
              float NdotL = dot(N, L);
              float diff = smoothstep(-0.12, 0.62, NdotL);
              float lit = 0.14 + 0.94 * diff;

              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0), 42.0) * (1.0 - landMask) * (1.0 - cloudAlpha) * diff * 0.55;

              float cityCluster = smoothstep(0.62, 0.82, noise3(p * 16.0 + vec3(2.3, -1.1, 4.7))) * smoothstep(0.58, 0.84, noise3(p * 65.0));
              float nightMask = smoothstep(0.15, -0.25, NdotL) * landMask * (1.0 - snow) * (1.0 - cloudAlpha * 0.7);
              vec3 cityLights = vec3(1.0, 0.76, 0.38) * cityCluster * nightMask * 0.55;
              vec3 col = surfCol * lit + cityLights + vec3(0.95, 0.98, 1.0) * spec;
              col = mix(col, vec3(0.96, 0.98, 1.0) * (0.20 + 0.84 * diff), cloudAlpha * 0.94);

              // Thin crisp Rayleigh atmospheric rim
              float fresnel = pow(max(0.0001, 1.0 - max(dot(N, V), 0.0)), 3.8);
              col += vec3(0.28, 0.62, 1.0) * fresnel * (0.35 + 0.75 * diff);

              gl_FragColor = vec4(col, 1.0);
            }
          `
        });

        const earthMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.35, 64, 48),
          earthShaderMat
        );
        earthMesh.rotation.z = 0.25;
        l2Group.add(earthMesh);

        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(1.42, 48, 36),
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            uniforms: { uColor: { value: new THREE.Color(0x38bdf8) } },
            vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
            fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uColor; void main(){ float rim = clamp(0.58 - dot(-vN, vV), 0.0, 1.0); float a = pow(max(0.0001, rim), 3.2) * 0.68; gl_FragColor = vec4(uColor, a); }'
          })
        );
        l2Group.add(atmo);

        // Rock-solid 1024x512 Far-Side Moon with relief bumpMap (guaranteed 100% mobile GPU compatibility)
        const mW = 2048, mH = 1024;
        const mCan = document.createElement('canvas'); mCan.width = mW; mCan.height = mH;
        const mg = mCan.getContext('2d');
        const bCan = document.createElement('canvas'); bCan.width = mW; bCan.height = mH;
        const bg = bCan.getContext('2d');
        const mImg = mg.createImageData(mW, mH);
        const bImg = bg.createImageData(mW, mH);
        for (let py = 0; py < mH; py++) {
          const lat = (0.5 - py / mH) * Math.PI;
          const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
          for (let px = 0; px < mW; px++) {
            const lon = (px / mW) * Math.PI * 2;
            const nx = cosLat * Math.cos(lon), ny = sinLat, nz = cosLat * Math.sin(lon);
            const reg = _fbm3(nx * 6.5 + 1.3, ny * 6.5 - 2.1, nz * 6.5 + 0.7, 4);
            const fine = _vnoise3(nx * 36.0, ny * 36.0, nz * 36.0) * 0.65 + _hash3(px, py, 7) * 0.35;
            // Mare Moscoviense & South Pole-Aitken basin darkening
            const dMosc = Math.hypot(nx - 0.35, ny - 0.42, nz - 0.84);
            const dSpa = Math.hypot(nx + 0.15, ny + 0.65, nz - 0.74);
            const mare = Math.max(0, 1 - dMosc / 0.28) * 0.32 + Math.max(0, 1 - dSpa / 0.45) * 0.18;
            const alb = Math.max(68, Math.min(228, Math.round(166 + (reg - 0.5) * 56 + (fine - 0.5) * 24 - mare * 120)));
            const bmp = Math.max(0, Math.min(255, Math.round(128 + (reg - 0.5) * 90 + (fine - 0.5) * 60)));
            const idx = (py * mW + px) * 4;
            mImg.data[idx] = alb; mImg.data[idx + 1] = Math.round(alb * 0.99); mImg.data[idx + 2] = Math.round(alb * 0.96); mImg.data[idx + 3] = 255;
            bImg.data[idx] = bmp; bImg.data[idx + 1] = bmp; bImg.data[idx + 2] = bmp; bImg.data[idx + 3] = 255;
          }
        }
        mg.putImageData(mImg, 0, 0);
        bg.putImageData(bImg, 0, 0);
        // Realistic 1,100+ multi-scale lunar craters (cosine-corrected ovals, directional shadow/highlight, zero cartoon rings)
        for (let i = 0; i < 1150; i++) {
          const cx = Math.random() * mW;
          const cy = 18 + Math.random() * (mH - 36);
          const lat = (0.5 - cy / mH) * Math.PI;
          const cosC = Math.max(0.28, Math.cos(lat));
          const r = 1.5 + Math.pow(Math.random(), 2.8) * 28.0;
          const rx = r / cosC;
          // Subtle albedo brightening on fresh small impact ejecta, no dark outline ring
          if (r < 4.5 && Math.random() > 0.65) {
            const ej = mg.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
            ej.addColorStop(0, 'rgba(235,235,232,0.22)');
            ej.addColorStop(1, 'rgba(235,235,232,0)');
            mg.save(); mg.translate(cx, cy); mg.scale(1 / cosC, 1);
            mg.fillStyle = ej; mg.beginPath(); mg.arc(0, 0, r * 2.2, 0, Math.PI * 2); mg.fill();
            mg.restore();
          }
          // Strong 3D bowl depression + raised sharp rim in bumpMap so directional light shades it naturally
          bg.save(); bg.translate(cx, cy); bg.scale(1 / cosC, 1);
          const br = bg.createRadialGradient(0, 0, 0, 0, 0, r);
          br.addColorStop(0, 'rgba(25,25,25,0.62)');
          br.addColorStop(0.74, 'rgba(72,72,72,0.42)');
          br.addColorStop(0.92, 'rgba(242,242,242,0.72)');
          br.addColorStop(1, 'rgba(128,128,128,0)');
          bg.fillStyle = br; bg.beginPath(); bg.arc(0, 0, r, 0, Math.PI * 2); bg.fill();
          bg.restore();
          // Subtle directional shading baked lightly into albedo so craters read clearly at all angles
          mg.save(); mg.translate(cx, cy); mg.scale(1 / cosC, 1);
          const sh = mg.createLinearGradient(-r * 0.7, -r * 0.7, r * 0.7, r * 0.7);
          sh.addColorStop(0, 'rgba(245,245,242,0.18)');
          sh.addColorStop(0.5, 'rgba(140,140,136,0.06)');
          sh.addColorStop(1, 'rgba(42,42,40,0.22)');
          mg.fillStyle = sh; mg.beginPath(); mg.arc(0, 0, r * 0.92, 0, Math.PI * 2); mg.fill();
          mg.restore();
        }
        // Bright rayed young craters (Giordano Bruno / Tycho style)
        for (let k = 0; k < 4; k++) {
          const rx0 = (0.15 + Math.random() * 0.7) * mW, ry0 = (0.2 + Math.random() * 0.6) * mH;
          for (let ray = 0; ray < 9; ray++) {
            const ang = Math.random() * Math.PI * 2;
            const len = 18 + Math.random() * 44;
            mg.strokeStyle = 'rgba(245,245,242,0.14)';
            mg.lineWidth = 0.8 + Math.random() * 1.4;
            mg.beginPath(); mg.moveTo(rx0, ry0); mg.lineTo(rx0 + Math.cos(ang) * len, ry0 + Math.sin(ang) * len); mg.stroke();
          }
        }
        const l2MoonTex = new THREE.CanvasTexture(mCan);
        l2MoonTex.colorSpace = THREE.SRGBColorSpace;
        const l2MoonBump = new THREE.CanvasTexture(bCan);
        if (renderer && renderer.capabilities) {
          const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          l2MoonTex.anisotropy = aniso;
          l2MoonBump.anisotropy = aniso;
        }
        const l2MoonMat = new THREE.MeshStandardMaterial({
          map: l2MoonTex,
          bumpMap: l2MoonBump,
          bumpScale: 0.16,
          emissiveMap: l2MoonTex,
          emissive: 0xd6d3d1,
          emissiveIntensity: 0.18,
          roughness: 0.94,
          metalness: 0.02,
          fog: false
        });
        if (typeof applyCosmicLightingShader === 'function') {
          applyCosmicLightingShader(l2MoonMat, { value: new THREE.Vector3(-0.38, 0.24, 0.89).normalize() }, {
            isRocky: true,
            isMoonRim: true,
            isUltraRes: true
          });
        }
        const l2Moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.52, 64, 48),
          l2MoonMat
        );
        l2Moon.frustumCulled = false;
        l2Moon.position.set(11.5, 0.0, 0);
        l2Group.add(l2Moon);
        l2Group.position.set(0, 12, -145);
        l2Group.userData = { earthMesh, earthShaderMat, l2Moon };
        groundGroup.add(l2Group);
        window._l2EarthGroup = l2Group;

        // Orbital JWST observatory deck under the telescope & laptop table (y = -1.60)
        const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
        const goldFoil = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.85, emissive: 0x78350f, emissiveIntensity: 0.22 });
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 2.85, 0.14, 6), deckMat);
        deck.position.set(0, -1.67, -1.1);
        groundGroup.add(deck);
        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.045, 8, 6), goldFoil);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.rotation.z = Math.PI / 6;
        rimRing.position.set(0, -1.60, -1.1);
        groundGroup.add(rimRing);
        // Subtle hexagonal sunshield layer underneath the deck
        const shieldMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.82, emissive: 0x1e293b, emissiveIntensity: 0.15 });
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.6, 0.05, 6), shieldMat);
        shield.position.set(0, -1.92, -1.1);
        groundGroup.add(shield);

        // Clean 360-degree deep-space L2 view
        return;
      }

      if (loc.id === 'balcony') {
        // Full 360-degree rooftop observation terrace centered around observer + telescope swing area
        const floorTexC = document.createElement('canvas'); floorTexC.width = 256; floorTexC.height = 256;
        const fg = floorTexC.getContext('2d');
        fg.fillStyle = '#151c28'; fg.fillRect(0, 0, 256, 256);
        fg.strokeStyle = 'rgba(148,163,184,0.12)'; fg.lineWidth = 2;
        for (let t = 0; t <= 256; t += 32) {
          fg.beginPath(); fg.moveTo(t, 0); fg.lineTo(t, 256); fg.stroke();
          fg.beginPath(); fg.moveTo(0, t); fg.lineTo(256, t); fg.stroke();
        }
        const floorTex = new THREE.CanvasTexture(floorTexC);
        floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
        floorTex.repeat.set(5, 5);
        const floor = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 0.14, 7.2),
          new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.90, metalness: 0.08 })
        );
        floor.position.set(0, -1.68, 0);
        groundGroup.add(floor);

        // Full 4-sided perimeter railings
        const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
        const halfR = 3.52;
        [
          { x: 0, z: -halfR, ry: 0 },
          { x: 0, z: halfR, ry: 0 },
          { x: -halfR, z: 0, ry: Math.PI / 2 },
          { x: halfR, z: 0, ry: Math.PI / 2 }
        ].forEach(({ x, z, ry }) => {
          const rGrp = new THREE.Group();
          rGrp.position.set(x, 0, z);
          rGrp.rotation.y = ry;
          const topR = new THREE.Mesh(new THREE.BoxGeometry(7.04, 0.045, 0.045), railMat);
          topR.position.y = -0.80;
          const midR = new THREE.Mesh(new THREE.BoxGeometry(7.04, 0.024, 0.024), railMat);
          midR.position.y = -1.22;
          rGrp.add(topR, midR);
          for (let rx = -3.4; rx <= 3.41; rx += 0.48) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.84, 8), railMat);
            post.position.set(rx, -1.22, 0);
            rGrp.add(post);
          }
          groundGroup.add(rGrp);
        });

        // Glowing night street grid far below
        const stC = document.createElement('canvas'); stC.width = 512; stC.height = 512;
        const sg = stC.getContext('2d');
        sg.fillStyle = '#04060c'; sg.fillRect(0, 0, 512, 512);
        for (let g = 0; g < 512; g += 32) {
          sg.fillStyle = g % 64 === 0 ? 'rgba(251, 191, 36, 0.28)' : 'rgba(148, 163, 184, 0.12)';
          sg.fillRect(g, 0, 2, 512);
          sg.fillRect(0, g, 512, 2);
        }
        for (let i = 0; i < 140; i++) {
          sg.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(248, 113, 113, 0.45)';
          sg.fillRect((i * 73) % 508, (i * 137) % 508, 3, 3);
        }
        const stTex = new THREE.CanvasTexture(stC);
        stTex.wrapS = stTex.wrapT = THREE.RepeatWrapping;
        stTex.repeat.set(8, 8);
        const cityGround = new THREE.Mesh(
          new THREE.PlaneGeometry(240, 240),
          new THREE.MeshBasicMaterial({ map: stTex })
        );
        cityGround.rotation.x = -Math.PI / 2;
        cityGround.position.y = -6.5;
        groundGroup.add(cityGround);

        // 3 distinct glowing skyscraper window textures
        const bldgMats = [0, 1, 2].map(variant => {
          const bc = document.createElement('canvas'); bc.width = 128; bc.height = 256;
          const bg = bc.getContext('2d');
          bg.fillStyle = variant === 1 ? '#09101d' : '#060a12';
          bg.fillRect(0, 0, 128, 256);
          const stepY = variant === 1 ? 10 : 14;
          const stepX = variant === 1 ? 10 : 14;
          for (let row = 10; row < 246; row += stepY) {
            const floorLit = ((row * 17 + variant * 31) % 10) > 2;
            for (let col = 8; col < 120; col += stepX) {
              const rVal = Math.abs(Math.sin(row * 12.98 + col * 78.23 + variant * 5.1));
              if (floorLit && rVal < (variant === 1 ? 0.52 : 0.34)) {
                bg.fillStyle = rVal < 0.14 ? 'rgba(186, 230, 253, 0.85)' : (rVal < 0.24 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(251, 191, 36, 0.78)');
                bg.fillRect(col, row, stepX - 4, stepY - 5);
              } else {
                bg.fillStyle = 'rgba(15, 23, 42, 0.65)';
                bg.fillRect(col, row, stepX - 4, stepY - 5);
              }
            }
          }
          const tex = new THREE.CanvasTexture(bc);
          return new THREE.MeshStandardMaterial({
            map: tex,
            emissive: 0xffffff,
            emissiveMap: tex,
            emissiveIntensity: 0.75,
            roughness: 0.75,
            metalness: 0.2
          });
        });

        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
        // Full 360-degree multi-ring city skyline (56 buildings)
        for (let i = 0; i < 56; i++) {
          const ang = (i / 56) * Math.PI * 2 + (i % 3) * 0.04;
          const ring = i % 3;
          const dist = 26 + ring * 12 + (i % 5) * 2.5;
          const h = 11 + ((i * 7 + ring * 5) % 20);
          const w = 3.0 + (i % 4) * 1.1;
          const d = 3.0 + ((i + 2) % 3) * 1.0;
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMats[i % 3]);
          b.position.set(Math.sin(ang) * dist, -6.5 + h * 0.5, -Math.cos(ang) * dist);
          b.lookAt(0, b.position.y, 0);
          groundGroup.add(b);

          // Setback penthouse / rooftop unit + red aviation warning beacon on taller towers
          if (h > 18) {
            const ph = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 2.2, d * 0.55), roofMat);
            ph.position.set(b.position.x, -6.5 + h + 1.1, b.position.z);
            ph.lookAt(0, ph.position.y, 0);
            groundGroup.add(ph);

            const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.6, 6), roofMat);
            ant.position.set(b.position.x, -6.5 + h + 3.4, b.position.z);
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), beaconMat);
            beacon.position.set(b.position.x, -6.5 + h + 4.7, b.position.z);
            groundGroup.add(ant, beacon);
          }
        }
        return;
      }

      // Continuous 360-degree terrain
      const segs = loc.id === 'mountain' ? 96 : 56;
      const tSize = loc.id === 'mountain' ? 180 : 140;
      const terrainGeo = new THREE.PlaneGeometry(tSize, tSize, segs, segs);
      terrainGeo.rotateX(-Math.PI / 2);
      const pos = terrainGeo.attributes.position;
      const vCols = new Float32Array(pos.count * 3);
      const mNoise = (x, z) => Math.sin(x * 0.095) * Math.cos(z * 0.095) * 0.50 + Math.sin(x * 0.23 + z * 0.19) * 0.30 + Math.cos(x * 0.51 - z * 0.43) * 0.20;

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        const d = Math.hypot(vx, vz);
        let y = 0;
        if (d > 4.2) {
          const blend = Math.min(1, (d - 4.2) / 14);
          if (loc.id === 'mountain') {
            const n1 = mNoise(vx, vz);
            const ridge = 1.0 - Math.abs(Math.sin(vx * 0.052 + n1 * 1.5) * Math.cos(vz * 0.052 - n1 * 1.2));
            const crag = Math.abs(Math.sin(vx * 0.31 - vz * 0.27)) * 0.95;
            const rimLift = Math.max(0, (d - 18) / 72) * 8.5;
            y = Math.max(-0.35, (ridge * ridge * 5.4 + n1 * 1.8 + crag + rimLift) * blend);
          } else {
            const hill = (Math.sin(vx * 0.14) * Math.cos(vz * 0.14) + Math.sin(vx * 0.07 + vz * 0.09)) * 0.75;
            y = Math.max(-0.4, hill * blend);
          }
          pos.setY(i, y);
        }
        if (loc.id === 'mountain') {
          // Night-realistic dark slate granite (#090d14) with subtle moonlit snow on upper ridges
          const snowMix = Math.max(0, Math.min(1, (y - 6.8 + mNoise(vx * 1.4, vz * 1.4) * 1.6) / 4.8));
          vCols[i * 3] = 0.045 + snowMix * 0.19;
          vCols[i * 3 + 1] = 0.055 + snowMix * 0.22;
          vCols[i * 3 + 2] = 0.080 + snowMix * 0.26;
        }
      }
      terrainGeo.computeVertexNormals();
      let terrainMat;
      if (loc.id === 'mountain') {
        terrainGeo.setAttribute('color', new THREE.BufferAttribute(vCols, 3));
        if (!window._mtnRockTex) {
          const rc = document.createElement('canvas'); rc.width = 512; rc.height = 512;
          const rg = rc.getContext('2d');
          rg.fillStyle = '#8b95a5'; rg.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 16000; i++) {
            const rx = Math.random() * 512, ry = Math.random() * 512;
            const sz = 1 + Math.random() * 3.5;
            rg.fillStyle = i % 3 === 0 ? 'rgba(20, 26, 38, 0.45)' : (i % 2 === 0 ? 'rgba(200, 215, 235, 0.28)' : 'rgba(60, 72, 92, 0.35)');
            rg.fillRect(rx, ry, sz, sz * (0.6 + Math.random() * 0.8));
          }
          rg.strokeStyle = 'rgba(15, 20, 30, 0.35)'; rg.lineWidth = 1.2;
          for (let c = 0; c < 65; c++) {
            let cx = Math.random() * 512, cy = Math.random() * 512;
            rg.beginPath(); rg.moveTo(cx, cy);
            for (let s = 0; s < 5; s++) { cx += (Math.random() - 0.5) * 36; cy += (Math.random() - 0.5) * 24; rg.lineTo(cx, cy); }
            rg.stroke();
          }
          const rTex = new THREE.CanvasTexture(rc);
          rTex.wrapS = rTex.wrapT = THREE.RepeatWrapping;
          rTex.repeat.set(16, 16);
          window._mtnRockTex = rTex;
        }
        terrainMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: window._mtnRockTex,
          bumpMap: window._mtnRockTex,
          bumpScale: 0.28,
          roughness: 0.96,
          metalness: 0.03,
          flatShading: true
        });
      } else {
        terrainMat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(), roughness: 0.96, metalness: 0.0 });
      }
      const terrain = new THREE.Mesh(terrainGeo, terrainMat);
      terrain.position.y = -1.65;
      groundGroup.add(terrain);

      if (loc.id === 'meadow') {
        const pineMat = new THREE.MeshStandardMaterial({ color: 0x04120c, roughness: 0.98 });
        for (let i = 0; i < 28; i++) {
          const ang = (i / 28) * Math.PI * 2;
          const dist = 16 + (i % 3) * 4.5;
          const tx = Math.sin(ang) * dist, tz = -Math.cos(ang) * dist;
          if (Math.abs(tx) < 4.5 && tz < -10) continue;
          const tree = new THREE.Group();
          for (let tier = 0; tier < 3; tier++) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15 - tier * 0.25, 2.2 - tier * 0.3, 8), pineMat);
            cone.position.y = 1.0 + tier * 1.15;
            tree.add(cone);
          }
          tree.position.set(tx, -1.65, tz);
          groundGroup.add(tree);
        }
      } else if (loc.id === 'mountain') {
        // 360-degree sharp faceted alpine peaks + night moonlit snow ridges + foothill pines
        const peakMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: window._mtnRockTex,
          bumpMap: window._mtnRockTex,
          bumpScale: 0.35,
          roughness: 0.96,
          metalness: 0.04,
          flatShading: true
        });
        for (let i = 0; i < 34; i++) {
          const ang = (i / 34) * Math.PI * 2 + (i % 3) * 0.05;
          const ring = i % 2;
          const dist = ring === 0 ? (44 + (i % 4) * 5) : (64 + (i % 5) * 6);
          const h = (ring === 0 ? 12 : 19) + ((i * 7) % 14);
          const rad = (ring === 0 ? 10 : 14) + (i % 3) * 3.5;
          const pGeo = new THREE.ConeGeometry(rad, h, 11, 6);
          const pPos = pGeo.attributes.position;
          const pCols = new Float32Array(pPos.count * 3);
          for (let v = 0; v < pPos.count; v++) {
            const px = pPos.getX(v), py = pPos.getY(v), pz = pPos.getZ(v);
            const hNorm = (py + h * 0.5) / h;
            const crag = (Math.sin(px * 0.55 + i * 2.1) * Math.cos(pz * 0.55 - i)) * (1.0 - hNorm * 0.5) * 2.2;
            pPos.setX(v, px + crag);
            pPos.setZ(v, pz - crag * 0.8);
            const snow = Math.max(0, Math.min(1, (hNorm - 0.62 + Math.sin(px * 0.7 + pz * 0.6) * 0.14) / 0.24));
            pCols[v * 3] = 0.045 + snow * 0.22;
            pCols[v * 3 + 1] = 0.058 + snow * 0.25;
            pCols[v * 3 + 2] = 0.088 + snow * 0.30;
          }
          pGeo.computeVertexNormals();
          pGeo.setAttribute('color', new THREE.BufferAttribute(pCols, 3));
          const peak = new THREE.Mesh(pGeo, peakMat);
          peak.position.set(Math.sin(ang) * dist, -2.0 + h * 0.44, -Math.cos(ang) * dist);
          groundGroup.add(peak);
        }
        // Dark alpine pines around lower valley foothills
        const alpinePineMat = new THREE.MeshStandardMaterial({ color: 0x040b09, roughness: 0.98 });
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + 0.2;
          const dist = 14 + (i % 3) * 4.5;
          const tx = Math.sin(ang) * dist, tz = -Math.cos(ang) * dist;
          if (Math.abs(tx + 7.5) < 4 && Math.abs(tz + 11) < 4) continue;
          const tree = new THREE.Group();
          for (let tier = 0; tier < 3; tier++) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95 - tier * 0.22, 1.9 - tier * 0.25, 7), alpinePineMat);
            cone.position.y = 0.9 + tier * 0.95;
            tree.add(cone);
          }
          tree.position.set(tx, -1.65, tz);
          groundGroup.add(tree);
        }

        // Realistic Mountain Observatory building (cylindrical base + rotating dome + slit + red door light)
        const obsBase = new THREE.Mesh(
          new THREE.CylinderGeometry(2.55, 2.70, 2.2, 24),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
        );
        obsBase.position.set(-7.5, -0.6, -11.0);
        const obsDome = new THREE.Mesh(
          new THREE.SphereGeometry(2.55, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.35 })
        );
        obsDome.position.set(-7.5, 0.5, -11.0);
        const obsSlit = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 1.8, 1.2),
          new THREE.MeshBasicMaterial({ color: 0x020617 })
        );
        obsSlit.position.set(-6.9, 1.65, -9.4);
        obsSlit.rotation.x = -0.35;
        obsSlit.rotation.y = 0.35;
        const obsDoorLed = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        obsDoorLed.position.set(-5.6, -0.4, -9.2);
        groundGroup.add(obsBase, obsDome, obsSlit, obsDoorLed);
      }
    }
    buildEnvironment();

    const scopeRig = new THREE.Group();
    let laptopScreenMesh = null;
    const useHalfFloatRT = !!(renderer && renderer.capabilities && renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')));
    const laptopRT = new THREE.WebGLRenderTarget(768, 480, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: useHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType });
    const laptopCam = new THREE.PerspectiveCamera(45, 768 / 480, 0.1, 1000);
    scopeRig.position.set(0.62, -1.60, -2.05);
    scopeRig.add(scopeGroundLight, warmRimLight);
    scene.add(scopeRig);
    let scopeCarryAz = 0;
    let scopeCarryAnim = null;

    let scopeTubePivot = null;
    let scopeFocuserEpMesh = null;
    let scopeFocuserBarlowMesh = null;
    let ep3DSwapAnim = null;

