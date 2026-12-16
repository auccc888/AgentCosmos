    const skyCanvas = document.getElementById('skyCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas: skyCanvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030816);
    scene.fog = new THREE.FogExp2(0x030816, 0.032);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.22, 550);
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
      } else if (locId === 'atacama') {
        return { top: 0x000104, mid: 0x02030a, hor: 0x0c0712, mw: 1.02 };
      } else if (locId === 'arctic') {
        return { top: 0x000208, mid: 0x020a18, hor: 0x081c2e, mw: 0.92 };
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
        uStarApGain: { value: 1.0 },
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
        uniform float uStarApGain;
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
          float bandWide = exp(-planeDist * planeDist * 28.0);
          float bandTight = exp(-planeDist * planeDist * 88.0);
          float rift = 1.0;
          float mwGlowZoomFade = smoothstep(1.8, 18.0, uFov);

          float skyHorFade = mix(1.0, smoothstep(-0.02, 0.12, h), uHorizonFade);
          if (bandWide > 0.012 && skyHorFade > 0.005) {
            vec3 galCoreDir = normalize(vec3(-0.054876, -0.872764, -0.484919));
            float core = exp(-dot(dEq - galCoreDir, dEq - galCoreDir) * 4.8);
            float innerCore = exp(-dot(dEq - galCoreDir, dEq - galCoreDir) * 22.0);

            vec3 warp = vec3(
              noise3(dEq * 8.2 + vec3(1.2, 4.5, 2.8)),
              noise3(dEq * 8.2 + vec3(8.4, 2.1, 6.7)),
              noise3(dEq * 8.2 + vec3(3.9, 9.2, 1.4))
            ) - 0.5;
            vec3 dw = normalize(dEq + warp * 0.14);

            float hfMix = smoothstep(1.2, 14.0, uFov);
            float clouds = fbm3(dw * 13.5);
            float fineClouds = mix(0.5, noise3(dw * 56.0), hfMix);
            float starCloud = smoothstep(0.28, 0.86, clouds * 0.65 + fineClouds * 0.35);

            float dustBase = fbm3(dw * 16.5 + vec3(5.2, 1.8, 9.1));
            float dustFil = mix(0.5, 1.0 - abs(noise3(dw * 38.0 + warp * 3.4) * 2.0 - 1.0), hfMix);
            float riftCenter = abs(signedPlane + (dustBase - 0.5) * 0.10);
            float primaryRift = smoothstep(0.004, 0.048, riftCenter);
            float secondaryRift = 1.0 - 0.82 * smoothstep(0.38, 0.84, dustFil) * smoothstep(0.34, 0.72, dustBase) * exp(-planeDist * planeDist * 110.0);
            rift = clamp(primaryRift * secondaryRift, 0.02, 1.0);

            if (mwGlowZoomFade > 0.01) {
              vec3 outerMw = vec3(0.42, 0.56, 0.88);
              vec3 midMw = vec3(0.88, 0.90, 0.95);
              vec3 coreMw = vec3(1.00, 0.80, 0.46);
              vec3 innerGold = vec3(1.00, 0.93, 0.72);
              vec3 dustWarm = vec3(0.14, 0.08, 0.04);
              vec3 h2Tint = vec3(0.92, 0.42, 0.60);
              float h2Mask = smoothstep(0.68, 0.92, clouds) * smoothstep(0.56, 0.86, fineClouds) * bandTight;
              float cygnusWarm = exp(-dot(dEq - normalize(vec3(0.45, -0.62, 0.64)), dEq - normalize(vec3(0.45, -0.62, 0.64))) * 6.0);

              vec3 mwColor = mix(outerMw, midMw, starCloud * 0.82);
              mwColor = mix(mwColor, coreMw, clamp(core * 0.88 + cygnusWarm * 0.42, 0.0, 1.0));
              mwColor = mix(mwColor, innerGold, clamp(innerCore * 0.95 + cygnusWarm * 0.22, 0.0, 1.0));
              mwColor = mix(mwColor, dustWarm, (1.0 - rift) * 0.36 * (core + 0.15));
              mwColor = mix(mwColor, h2Tint, h2Mask * 0.16);

              float coreGlow = core * 1.45 + innerCore * 1.65 + cygnusWarm * 0.55;
              float mwTotal = (bandWide * 0.34 + bandTight * 0.66) * (0.14 + 0.86 * starCloud) * mix(rift, 1.0, innerCore * 0.38) * (0.36 + coreGlow) * mwGlowZoomFade;
              col += mwColor * mwTotal * 0.28 * uMwStrength * skyHorFade;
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

          // 1x..10x Milky Way dense pinpoint starfield (like deep DSLR Milky Way photo)
          float mwStarVis = smoothstep(3.5, 24.0, uFov) * horizonVis * mwDensBoost;
          if (mwStarVis > 0.01) {
            col += fieldStars(cuv, cface, 165.0, mix(0.90, 0.26, mwDensBoost), 0.056) * mwStarVis * 1.25;
            col += fieldStars(cuv, cface, 290.0, mix(0.88, 0.22, mwDensBoost), 0.048) * mwStarVis * 0.95;
            col += fieldStars(cuv, cface, 460.0, mix(0.85, 0.20, mwDensBoost), 0.042) * mwStarVis * 0.70;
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
            col += fStars * teleStarsFade * uStarApGain;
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

    // Daytime / Sunset 3D Sun + Photosphere Shader (granulation, sunspots, limb darkening) + Prominences
    const sunGroup = new THREE.Group();
    const sunDiskMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xfffbeb) },
        uSolarFilter: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;
        void main() {
          vPos = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uSolarFilter;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;

        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
                mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise3(p);
            p = p * 2.07 + vec3(13.1, 7.7, 5.3);
            a *= 0.5;
          }
          return v;
        }
        float spotMask(vec3 p, vec3 center, float rUmbra, float rPen, float nDist, out float penMask, out float facMask) {
          float d = length(p - center) + nDist * 0.022;
          float ang = atan(p.y - center.y, p.x - center.x);
          float fib = 0.85 + 0.15 * sin(ang * 18.0 + nDist * 14.0);
          float umb = 1.0 - smoothstep(rUmbra * 0.55, rUmbra, d);
          float pen = (1.0 - smoothstep(rUmbra * 0.9, rPen, d)) * fib;
          penMask = max(0.0, pen - umb);
          facMask = smoothstep(rPen * 0.95, rPen * 1.45, d) * (1.0 - smoothstep(rPen * 1.45, rPen * 2.4, d));
          return umb;
        }

        void main() {
          float mu = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float rot = uTime * 0.004;
          float cs = cos(rot), sn = sin(rot);
          vec3 pRot = vec3(vPos.x * cs - vPos.z * sn, vPos.y, vPos.x * sn + vPos.z * cs);

          // Solar granulation (rice-grain convection cells + fine intergranular lanes)
          float nWarp = fbm(pRot * 8.0 + vec3(uTime * 0.012));
          float granCoarse = fbm(pRot * 14.0 + vec3(nWarp * 0.55));
          float granCell = 1.0 - abs(noise3(pRot * 46.0 + vec3(uTime * 0.04, -uTime * 0.03, 0.0)) * 2.0 - 1.0);
          float granMicro = noise3(pRot * 96.0 + vec3(uTime * 0.06, 0.0, -uTime * 0.05));
          float gran = mix(granCoarse, granCell * 0.72 + granMicro * 0.28, 0.58);

          // Active sunspot groups (umbra + filamentary penumbra + bright limb faculae)
          float p1, f1, p2, f2, p3, f3, p4, f4, p5, f5, p6, f6;
          float u1 = spotMask(pRot, normalize(vec3( 0.22,  0.18,  0.96)), 0.034, 0.084, nWarp - 0.5, p1, f1);
          float u2 = spotMask(pRot, normalize(vec3( 0.30,  0.14,  0.94)), 0.020, 0.052, granCoarse - 0.5, p2, f2);
          float u3 = spotMask(pRot, normalize(vec3(-0.34, -0.22,  0.91)), 0.040, 0.098, granCoarse - 0.5, p3, f3);
          float u4 = spotMask(pRot, normalize(vec3(-0.24, -0.26,  0.93)), 0.019, 0.048, nWarp - 0.5, p4, f4);
          float u5 = spotMask(pRot, normalize(vec3( 0.52, -0.15,  0.84)), 0.026, 0.068, nWarp - 0.5, p5, f5);
          float u6 = spotMask(pRot, normalize(vec3(-0.12,  0.34,  0.93)), 0.022, 0.056, granCoarse - 0.5, p6, f6);

          float umbra = clamp(u1 + u2 + u3 + u4 + u5 + u6, 0.0, 1.0);
          float penumbra = clamp(p1 + p2 + p3 + p4 + p5 + p6, 0.0, 1.0) * (1.0 - umbra);
          float faculae = clamp(f1 + f2 + f3 + f4 + f5 + f6, 0.0, 1.0) * (0.35 + 0.65 * (1.0 - mu));

          // Realistic Eddington limb darkening (bright luminous golden-cream photosphere, warm amber limb)
          float limb = mix(pow(mu, 0.28), 0.34 + 0.66 * pow(mu, 0.48), uSolarFilter);
          vec3 coreCol = mix(uColor, vec3(1.78, 1.50, 0.82), uSolarFilter);
          vec3 midCol  = mix(uColor * vec3(1.0, 0.90, 0.72), vec3(1.42, 0.80, 0.18), uSolarFilter);
          vec3 edgeCol = mix(uColor * vec3(0.95, 0.68, 0.40), vec3(0.98, 0.34, 0.05), uSolarFilter);

          vec3 col = mix(edgeCol, midCol, smoothstep(0.18, 0.58, limb));
          col = mix(col, coreCol, smoothstep(0.54, 0.98, limb));

          // Apply cellular granulation & bright faculae
          float granAmp = mix(0.05, 0.18, uSolarFilter);
          col *= (1.0 - granAmp * 0.42 + gran * granAmp);
          col += vec3(0.42, 0.32, 0.12) * faculae * mix(0.15, 0.62, uSolarFilter);

          // Apply sunspot penumbra & deep umbra
          float spotVis = mix(0.22, 1.0, uSolarFilter);
          vec3 penCol = mix(col * 0.55, col * vec3(0.46, 0.30, 0.16), uSolarFilter);
          vec3 umbCol = mix(col * 0.25, vec3(0.05, 0.015, 0.005), uSolarFilter);
          col = mix(col, penCol, penumbra * spotVis);
          col = mix(col, umbCol, umbra * spotVis);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      fog: false
    });
    const sunDisk = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 48, 48),
      sunDiskMat
    );
    const sunProminenceMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float r = length(vUv);
          // Disk radius 2.4 inside 6.4 plane => disk edge at r = 2.4 / 3.2 = 0.75
          float edge = 0.748;
          if (r < edge || r > 0.99) discard;
          float ang = atan(vUv.y, vUv.x);
          float d = r - edge;
          float chromo = exp(-d * 48.0) * 0.85;
          float loop1 = exp(-pow((ang - 0.85) * 4.5, 2.0)) * exp(-d * 18.0) * (0.65 + 0.35 * sin(ang * 26.0 + uTime * 1.4));
          float loop2 = exp(-pow((ang + 2.15) * 5.2, 2.0)) * exp(-d * 20.0) * (0.60 + 0.40 * sin(ang * 32.0 - uTime * 1.1));
          float loop3 = exp(-pow((ang + 0.42) * 6.5, 2.0)) * exp(-d * 24.0) * (0.65 + 0.35 * cos(ang * 22.0 + uTime * 0.9));
          float intensity = clamp(chromo + (loop1 + loop2 + loop3) * 1.35, 0.0, 1.0);
          vec3 col = mix(vec3(0.95, 0.18, 0.05), vec3(1.0, 0.58, 0.12), clamp(intensity, 0.0, 1.0));
          gl_FragColor = vec4(col, intensity * uOpacity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const sunProminence = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      sunProminenceMat
    );
    sunProminence.position.set(0, 0, -0.05);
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
    sunGroup.add(sunProminence, sunDisk, sunHalo);
    sunGroup.renderOrder = -7;
    scene.add(sunGroup);
    const solarEclipseDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.38, 48, 48),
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
      ['Rigel', { ru: 'Ригель', ua: 'Рігель', en: 'Rigel' }],
      ['Aldebaran', { ru: 'Альдебаран', ua: 'Альдебаран', en: 'Aldebaran' }],
      ['Capella', { ru: 'Капелла', ua: 'Капелла', en: 'Capella' }],
      ['Altair', { ru: 'Альтаир', ua: 'Альтаїр', en: 'Altair' }],
      ['Deneb', { ru: 'Денеб', ua: 'Денеб', en: 'Deneb' }],
      ['Arcturus', { ru: 'Арктур', ua: 'Арктур', en: 'Arcturus' }],
      ['Spica', { ru: 'Спика', ua: 'Спіка', en: 'Spica' }],
      ['Antares', { ru: 'Антарес', ua: 'Антарес', en: 'Antares' }]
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
      if (window._grassTex) return window._grassTex;
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const g = c.getContext('2d');
      g.fillStyle = '#08140d';
      g.fillRect(0, 0, 512, 512);
      for (let p = 0; p < 180; p++) {
        const px = Math.random() * 512, py = Math.random() * 512, pr = 18 + Math.random() * 44;
        const gr = g.createRadialGradient(px, py, 2, px, py, pr);
        gr.addColorStop(0, p % 3 === 0 ? 'rgba(22, 42, 24, 0.22)' : 'rgba(12, 26, 16, 0.22)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 24000; i++) {
        const x = Math.random() * 512, y = Math.random() * 512;
        const h = 2.0 + Math.random() * 3.5;
        g.fillStyle = i % 4 === 0 ? 'rgba(26, 62, 38, 0.55)' : i % 3 === 0 ? 'rgba(14, 42, 26, 0.6)' : i % 2 === 0 ? 'rgba(34, 58, 30, 0.38)' : 'rgba(8, 22, 14, 0.65)';
        g.fillRect(x, y, 1.2, h);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(42, 42);
      window._grassTex = tex;
      return tex;
    }
    function getRealisticRockTex() {
      if (window._mtnRockTex) return window._mtnRockTex;
      const sz = 512;
      const rc = document.createElement('canvas'); rc.width = sz; rc.height = sz;
      const rg = rc.getContext('2d');
      const img = rg.createImageData(sz, sz);
      const d = img.data;
      for (let y = 0; y < sz; y++) {
        const ny = y / sz;
        for (let x = 0; x < sz; x++) {
          const nx = x / sz;
          const strata = Math.sin((ny * 12.0 + Math.sin(nx * 6.28318) * 0.45) * Math.PI * 2) * 0.5 + 0.5;
          const n1 = Math.sin(nx * 25.13 + ny * 18.85) * Math.cos(nx * 18.85 - ny * 31.42);
          const n2 = Math.sin(nx * 62.83 - ny * 50.26) * Math.cos(nx * 50.26 + ny * 62.83);
          const grain = (((Math.imul(x * 73856093 ^ y * 19349663, 1274126177) >>> 0) % 256) / 255.0) - 0.5;
          const val = Math.max(48, Math.min(235, Math.round(142 + strata * 26 + n1 * 22 + n2 * 14 + grain * 34)));
          const idx = (y * sz + x) * 4;
          d[idx] = val; d[idx + 1] = val; d[idx + 2] = Math.min(245, Math.round(val * 1.03)); d[idx + 3] = 255;
        }
      }
      rg.putImageData(img, 0, 0);
      rg.strokeStyle = 'rgba(10,15,26,0.20)';
      rg.lineWidth = 1.2;
      for (let k = 0; k < 48; k++) {
        let cx = (k * 97) % sz, cy = (k * 53) % sz;
        rg.beginPath(); rg.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += ((k + s * 7) % 19) - 9;
          cy += 6 + ((k * 3 + s) % 12);
          rg.lineTo(cx, cy);
        }
        rg.stroke();
      }
      const rTex = new THREE.CanvasTexture(rc);
      rTex.wrapS = rTex.wrapT = THREE.RepeatWrapping;
      rTex.repeat.set(96, 96);
      window._mtnRockTex = rTex;
      return rTex;
    }
    function getKaptonBumpTex() {
      if (window._kaptonBumpTex) return window._kaptonBumpTex;
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 160; i++) {
        const x = (i * 73) % 256, y = (i * 137) % 256;
        const w = 10 + (i % 18), h = 8 + ((i * 3) % 16);
        g.fillStyle = i % 2 === 0 ? 'rgba(235,235,235,0.22)' : 'rgba(30,30,30,0.22)';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w, y + ((i % 7) - 3) * 3);
        g.lineTo(x + w * 0.5, y + h);
        g.closePath(); g.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 4);
      window._kaptonBumpTex = tex;
      return tex;
    }
    function getKaptonColorTex() {
      if (window._kaptonColorTex) return window._kaptonColorTex;
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 0, 512, 512);
      grd.addColorStop(0, '#d97706');
      grd.addColorStop(0.5, '#f59e0b');
      grd.addColorStop(1, '#b45309');
      g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 420; i++) {
        const x = (i * 97) % 512, y = (i * 173) % 512;
        const w = 14 + (i % 26), h = 10 + ((i * 5) % 22);
        g.fillStyle = i % 3 === 0 ? 'rgba(254,240,138,0.22)' : i % 2 === 0 ? 'rgba(120,53,15,0.24)' : 'rgba(251,191,36,0.16)';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w, y + ((i % 9) - 4) * 3);
        g.lineTo(x + w * 0.45, y + h);
        g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(92,40,10,0.35)'; g.lineWidth = 2;
      for (let t = 0; t <= 512; t += 128) {
        g.beginPath(); g.moveTo(t, 0); g.lineTo(t, 512); g.stroke();
        g.beginPath(); g.moveTo(0, t); g.lineTo(512, t); g.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      window._kaptonColorTex = tex;
      return tex;
    }
    function makeDisplacedRockGeo(radius, seed) {
      const geo = new THREE.IcosahedronGeometry(radius, 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const len = Math.hypot(vx, vy, vz) || 1;
        const nx = vx / len, ny = vy / len, nz = vz / len;
        const n1 = Math.sin(nx * 4.3 + seed) * Math.cos(ny * 3.7 - seed * 0.7) * Math.sin(nz * 5.1 + seed * 1.3);
        const n2 = Math.cos(nx * 9.2 - nz * 8.4 + seed * 2.1);
        const disp = 1.0 + n1 * 0.24 + n2 * 0.08;
        p.setXYZ(i, vx * disp, vy * disp * (ny < -0.2 ? 0.72 : 1.0), vz * disp);
      }
      geo.computeVertexNormals();
      return geo;
    }
    function buildRealisticPineTree(hScale, isAlpine, treeMat, trunkMat) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * hScale, 0.16 * hScale, 1.35 * hScale, 7), trunkMat);
      trunk.position.y = 0.65 * hScale;
      tree.add(trunk);
      const tiers = 7;
      for (let tier = 0; tier < tiers; tier++) {
        const tFrac = tier / (tiers - 1);
        const r = (1.38 - tFrac * 1.06) * hScale;
        const h = (1.15 - tFrac * 0.42) * hScale;
        const geo = new THREE.ConeGeometry(r, h, 14, 2);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
          const rad = Math.hypot(px, pz);
          if (rad > 0.05) {
            const ang = Math.atan2(pz, px);
            const bough = Math.sin(ang * 7.0 + tier * 2.1) * 0.18 + Math.cos(ang * 11.0 - tier) * 0.10;
            const droop = py < 0 ? -Math.abs(bough) * 0.22 * hScale : 0;
            p.setXYZ(i, px * (1.0 + bough), py + droop, pz * (1.0 + bough));
          }
        }
        geo.computeVertexNormals();
        const cone = new THREE.Mesh(geo, treeMat);
        cone.position.y = (0.95 + tier * 0.56) * hScale;
        cone.rotation.y = tier * 0.73;
        tree.add(cone);
      }
      return tree;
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


    window._asTexWorker = (function() {
      let worker = null;
      let seq = 0;
      const pending = new Map();
      const canWorker = (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined');
      function ensureWorker() {
        if (worker) return worker;
        if (!canWorker) return null;
        const src = `
          ${_hash3.toString()}
          ${_vnoise3.toString()}
          ${_fbm3.toString()}
          function buildL2MoonOffscreen(mW, mH, craterCount) {
            const mCan = new OffscreenCanvas(mW, mH);
            const mg = mCan.getContext('2d');
            const bCan = new OffscreenCanvas(mW, mH);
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
            for (let i = 0; i < craterCount; i++) {
              const cx = Math.random() * mW;
              const cy = 18 + Math.random() * (mH - 36);
              const lat = (0.5 - cy / mH) * Math.PI;
              const cosC = Math.max(0.28, Math.cos(lat));
              const r = 1.5 + Math.pow(Math.random(), 2.8) * 28.0;
              if (r < 4.5 && Math.random() > 0.65) {
                const ej = mg.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
                ej.addColorStop(0, 'rgba(235,235,232,0.22)');
                ej.addColorStop(1, 'rgba(235,235,232,0)');
                mg.save(); mg.translate(cx, cy); mg.scale(1 / cosC, 1);
                mg.fillStyle = ej; mg.beginPath(); mg.arc(0, 0, r * 2.2, 0, Math.PI * 2); mg.fill();
                mg.restore();
              }
              bg.save(); bg.translate(cx, cy); bg.scale(1 / cosC, 1);
              const br = bg.createRadialGradient(0, 0, 0, 0, 0, r);
              br.addColorStop(0, 'rgba(25,25,25,0.62)');
              br.addColorStop(0.74, 'rgba(72,72,72,0.42)');
              br.addColorStop(0.92, 'rgba(242,242,242,0.72)');
              br.addColorStop(1, 'rgba(128,128,128,0)');
              bg.fillStyle = br; bg.beginPath(); bg.arc(0, 0, r, 0, Math.PI * 2); bg.fill();
              bg.restore();
              mg.save(); mg.translate(cx, cy); mg.scale(1 / cosC, 1);
              const sh = mg.createLinearGradient(-r * 0.7, -r * 0.7, r * 0.7, r * 0.7);
              sh.addColorStop(0, 'rgba(245,245,242,0.18)');
              sh.addColorStop(0.5, 'rgba(140,140,136,0.06)');
              sh.addColorStop(1, 'rgba(42,42,40,0.22)');
              mg.fillStyle = sh; mg.beginPath(); mg.arc(0, 0, r * 0.92, 0, Math.PI * 2); mg.fill();
              mg.restore();
            }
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
            return { mCan, bCan };
          }
          self.onmessage = async function(ev) {
            const { id, type, args } = ev.data || {};
            try {
              if (type === 'l2_moon') {
                const { mCan, bCan } = buildL2MoonOffscreen(args.w || 2048, args.h || 1024, args.craters || 1150);
                const [mapBlob, bumpBlob] = await Promise.all([
                  mCan.convertToBlob({ type: 'image/webp', quality: 0.90 }),
                  bCan.convertToBlob({ type: 'image/webp', quality: 0.88 })
                ]);
                const mapBmp = mCan.transferToImageBitmap();
                const bumpBmp = bCan.transferToImageBitmap();
                self.postMessage({ id, ok: true, mapBmp, bumpBmp, mapBlob, bumpBlob }, [mapBmp, bumpBmp]);
              } else if (type === 'process_jupiter') {
                const srcBmp = args.bmp;
                const jw = args.w, jh = args.h;
                const jc = new OffscreenCanvas(jw, jh);
                const jg = jc.getContext('2d');
                jg.drawImage(srcBmp, 0, 0, jw, jh);
                if (srcBmp && srcBmp.close) srcBmp.close();
                const jImg = jg.getImageData(0, 0, jw, jh);
                const jd = jImg.data;
                const srcArr = new Uint8ClampedArray(jd);
                const rowStride = jw * 4;
                for (let y = 0; y < jh; y++) {
                  const latNorm = Math.abs(y / jh - 0.5) * 2.0;
                  const polarT = Math.max(0, Math.min(1, (latNorm - 0.44) / 0.46));
                  const polarW = polarT * polarT * (3 - 2 * polarT);
                  const ym = y > 0 ? y - 1 : 0;
                  const yp = y < jh - 1 ? y + 1 : jh - 1;
                  for (let x = 0; x < jw; x++) {
                    const idx2 = y * rowStride + x * 4;
                    const xm = x > 0 ? x - 1 : jw - 1;
                    const xp = x < jw - 1 ? x + 1 : 0;
                    const iL = y * rowStride + xm * 4, iR = y * rowStride + xp * 4;
                    const iU = ym * rowStride + x * 4, iD = yp * rowStride + x * 4;
                    let r = srcArr[idx2], g = srcArr[idx2 + 1], b = srcArr[idx2 + 2];
                    const blurR = (srcArr[iL] + srcArr[iR] + srcArr[iU] + srcArr[iD]) * 0.25;
                    const blurG = (srcArr[iL + 1] + srcArr[iR + 1] + srcArr[iU + 1] + srcArr[iD + 1]) * 0.25;
                    const blurB = (srcArr[iL + 2] + srcArr[iR + 2] + srcArr[iU + 2] + srcArr[iD + 2]) * 0.25;
                    r += (r - blurR) * 0.55; g += (g - blurG) * 0.55; b += (b - blurB) * 0.55;
                    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0;
                    const sLum = lum + (lum - 0.52) * 0.28 * (1.0 - Math.abs(lum - 0.5) * 1.4);
                    const scale = lum > 0.01 ? (sLum / lum) : 1.0;
                    r *= scale; g *= scale; b *= scale;
                    const warmth = Math.max(0, (r - b) / 255.0);
                    if (warmth > 0.06) {
                      const satBoost = Math.min(0.42, (warmth - 0.06) * 1.35) * (1.0 - polarW * 0.88);
                      r *= (1.0 + satBoost * 0.34); g *= (1.0 + satBoost * 0.06); b *= (1.0 - satBoost * 0.36);
                    }
                    if (polarW > 0.001) {
                      const pLum = 0.299 * r + 0.587 * g + 0.114 * b;
                      const pMix = polarW * 0.62;
                      r = r * (1.0 - pMix) + (pLum * 0.94) * pMix;
                      g = g * (1.0 - pMix) + (pLum * 0.94) * pMix;
                      b = b * (1.0 - pMix) + (pLum * 1.00) * pMix;
                    }
                    jd[idx2] = Math.max(0, Math.min(255, r)) | 0;
                    jd[idx2 + 1] = Math.max(0, Math.min(255, g)) | 0;
                    jd[idx2 + 2] = Math.max(0, Math.min(255, b)) | 0;
                    jd[idx2 + 3] = 255;
                  }
                }
                jg.putImageData(jImg, 0, 0);
                const mapBlob = await jc.convertToBlob({ type: 'image/webp', quality: 0.92 });
                const mapBmp = jc.transferToImageBitmap();
                self.postMessage({ id, ok: true, mapBmp, mapBlob }, [mapBmp]);
              } else if (type === 'process_mars') {
                const srcBmp = args.bmp;
                const mw = args.w, mh = args.h;
                const mc = new OffscreenCanvas(mw, mh);
                const mg = mc.getContext('2d');
                mg.drawImage(srcBmp, 0, 0, mw, mh);
                if (srcBmp && srcBmp.close) srcBmp.close();
                const mImg = mg.getImageData(0, 0, mw, mh);
                const md = mImg.data;
                for (let i = 0; i < md.length; i += 4) {
                  md[i] = Math.min(255, md[i] * 0.88 + 20) | 0;
                  md[i + 1] = Math.min(255, md[i + 1] * 0.88 + 14) | 0;
                  md[i + 2] = Math.min(255, md[i + 2] * 0.88 + 10) | 0;
                }
                for (let x = 0; x < mw; x++) {
                  const lon = (x / mw) * Math.PI * 2.0;
                  const nEdge = 0.095 + 0.016 * Math.sin(lon * 3.0 + 0.4) + 0.010 * Math.cos(lon * 7.0 - 1.1) + 0.006 * Math.sin(lon * 13.0);
                  const sEdge = 0.072 + 0.012 * Math.cos(lon * 2.0 + 1.2) + 0.008 * Math.sin(lon * 5.0 + 0.6) + 0.004 * Math.cos(lon * 11.0);
                  const nRows = Math.floor(mh * (nEdge + 0.045));
                  const sStart = Math.floor(mh * (1.0 - sEdge - 0.038));
                  for (let y = 0; y < nRows; y++) {
                    const ny = y / mh;
                    const t = 1.0 - Math.max(0, Math.min(1, (ny - (nEdge - 0.022)) / 0.052));
                    if (t <= 0.001) continue;
                    const idx2 = (y * mw + x) * 4;
                    const lum = (0.299 * md[idx2] + 0.587 * md[idx2 + 1] + 0.114 * md[idx2 + 2]) / 255.0;
                    const spiral = Math.sin(lon * 4.0 + ny * 90.0) * 0.5 + 0.5;
                    const trough = Math.max(0.32, Math.min(1.0, lum * 1.12 + 0.30 - (1.0 - spiral) * 0.16 * (1.0 - t * 0.45)));
                    const ice = t * t * (3 - 2 * t) * trough * 0.88;
                    md[idx2] = (md[idx2] * (1 - ice) + 236 * ice) | 0;
                    md[idx2 + 1] = (md[idx2 + 1] * (1 - ice) + 232 * ice) | 0;
                    md[idx2 + 2] = (md[idx2 + 2] * (1 - ice) + 228 * ice) | 0;
                  }
                  for (let y = sStart; y < mh; y++) {
                    const sy = (mh - 1 - y) / mh;
                    const t = 1.0 - Math.max(0, Math.min(1, (sy - (sEdge - 0.018)) / 0.045));
                    if (t <= 0.001) continue;
                    const idx2 = (y * mw + x) * 4;
                    const lum = (0.299 * md[idx2] + 0.587 * md[idx2 + 1] + 0.114 * md[idx2 + 2]) / 255.0;
                    const trough = Math.max(0.35, Math.min(1.0, lum * 1.10 + 0.30));
                    const ice = t * t * (3 - 2 * t) * trough * 0.86;
                    md[idx2] = (md[idx2] * (1 - ice) + 234 * ice) | 0;
                    md[idx2 + 1] = (md[idx2 + 1] * (1 - ice) + 230 * ice) | 0;
                    md[idx2 + 2] = (md[idx2 + 2] * (1 - ice) + 226 * ice) | 0;
                  }
                }
                mg.putImageData(mImg, 0, 0);
                const mapBlob = await mc.convertToBlob({ type: 'image/webp', quality: 0.92 });
                const mapBmp = mc.transferToImageBitmap();
                self.postMessage({ id, ok: true, mapBmp, mapBlob }, [mapBmp]);
              }
            } catch (err) {
              self.postMessage({ id, ok: false, error: String(err) });
            }
          };
        `;
        try {
          worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
          worker.onmessage = (ev) => {
            const d = ev.data || {};
            const cb = pending.get(d.id);
            if (cb) { pending.delete(d.id); cb(d); }
          };
          worker.onerror = () => {
            pending.forEach(cb => cb({ ok: false }));
            pending.clear();
          };
        } catch (_) { worker = null; }
        return worker;
      }
      function run(type, args, transfer) {
        const w = ensureWorker();
        if (!w) return Promise.resolve({ ok: false });
        return new Promise(res => {
          const id = ++seq;
          pending.set(id, res);
          w.postMessage({ id, type, args }, transfer || []);
        });
      }
      return { canWorker, run };
    })();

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
      window._blinkBeacons = [];
      window._arcticAuroraMat = null;
      while (groundGroup.children.length > 0) groundGroup.remove(groundGroup.children[0]);
      if (window._l2EarthGroup) { scene.remove(window._l2EarthGroup); window._l2EarthGroup = null; }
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
        // JWST at Sun-Earth L2: NASA DSCOVR/EPIC Photorealistic Blue Marble
        const l2Group = new THREE.Group();

        function buildL2EarthGeoTex(eW, eH) {
        const eCan = document.createElement('canvas'); eCan.width = eW; eCan.height = eH;
        const eg = eCan.getContext('2d');
        const sdfCan = document.createElement('canvas'); sdfCan.width = eW; sdfCan.height = eH;
        const sg = sdfCan.getContext('2d');
        const lonX = lon => ((lon + 180) / 360) * eW;
        const latY = lat => ((90 - lat) / 180) * eH;

        const tracePoly = (ctx, pts) => {
          ctx.beginPath();
          pts.forEach(([lo, la], idx) => idx === 0 ? ctx.moveTo(lonX(lo), latY(la)) : ctx.lineTo(lonX(lo), latY(la)));
          ctx.closePath();
        };

        sg.fillStyle = '#000';
        sg.fillRect(0, 0, eW, eH);
        const landPolys = [
          // North & Central America (detailed Alaska, Hudson Bay, Labrador, Florida, Gulf of Mexico, Yucatan, Baja, West Coast)
          [[-168,65],[-166,68],[-162,70],[-156,71],[-148,70],[-141,70],[-135,69],[-129,70],[-122,69],[-115,69],[-108,68],[-100,69],[-95,71],[-90,69],[-85,68],[-81,66],[-78,63],[-83,63],[-87,64],[-91,62],[-94,59],[-92,57],[-86,55],[-82,53],[-79,51],[-78,55],[-77,58],[-74,61],[-69,62],[-66,60],[-63,58],[-59,54],[-56,52],[-59,49],[-62,47],[-60,46],[-64,45],[-67,45],[-69,44],[-70,42],[-73,41],[-75,38],[-76,35],[-78,34],[-81,31],[-80,26],[-81,25],[-83,27],[-83,29],[-86,30],[-89,30],[-91,29],[-95,29],[-97,26],[-97,22],[-96,19],[-93,18],[-91,19],[-90,21],[-87,21],[-88,18],[-88,16],[-85,15],[-83,14],[-83,10],[-80,9],[-78,8],[-81,8],[-83,9],[-86,11],[-88,13],[-92,14],[-95,16],[-100,17],[-105,19],[-106,22],[-108,25],[-111,28],[-113,31],[-114,31],[-113,28],[-111,25],[-110,23],[-112,25],[-115,28],[-117,32],[-120,34],[-122,37],[-124,40],[-124,44],[-124,48],[-126,50],[-130,54],[-134,57],[-138,59],[-144,60],[-149,60],[-152,58],[-157,56],[-162,55],[-165,55],[-162,58],[-166,60],[-164,62],[-166,64]],
          [[-125,72],[-118,74],[-110,73],[-104,72],[-106,69],[-116,69],[-123,71]],
          [[-95,74],[-84,74],[-76,72],[-71,68],[-78,66],[-86,67],[-92,70]],
          [[-54,60],[-45,60],[-40,63],[-34,67],[-24,70],[-18,75],[-20,80],[-28,83],[-44,83],[-58,82],[-68,78],[-62,74],[-55,69],[-52,64]],
          [[-85,22],[-81,23],[-76,21],[-74,20],[-77,20],[-82,21]],
          [[-74,19],[-69,18],[-68,19],[-72,20]],
          // South America (detailed Orinoco, Amazon delta, Brazil bulge, Uruguay, Patagonia, Chilean fjords, Peru, Ecuador, Colombia)
          [[-78,9],[-75,11],[-71,12],[-67,10],[-62,10],[-58,7],[-53,5],[-50,2],[-48,-1],[-44,-2],[-39,-4],[-35,-6],[-35,-10],[-38,-14],[-40,-19],[-42,-23],[-46,-24],[-49,-28],[-52,-32],[-54,-35],[-57,-38],[-61,-39],[-64,-41],[-65,-44],[-67,-47],[-68,-51],[-69,-55],[-72,-54],[-74,-50],[-75,-46],[-73,-41],[-72,-35],[-71,-29],[-70,-22],[-71,-17],[-75,-15],[-78,-11],[-81,-6],[-80,-2],[-79,3],[-78,7]],
          // Africa (detailed Maghreb, Gulf of Sidra, Nile Delta, Red Sea, Horn of Africa, Swahili coast, Cape, Namib, Angola, Gulf of Guinea, Senegal)
          [[-17,15],[-17,21],[-14,26],[-10,31],[-6,36],[-1,36],[5,37],[10,37],[11,34],[14,32],[19,31],[22,33],[27,31],[32,31],[34,28],[36,24],[38,19],[41,15],[43,12],[48,11],[51,12],[49,6],[45,2],[41,-2],[40,-7],[40,-12],[37,-17],[35,-21],[35,-25],[32,-28],[28,-33],[23,-34],[18,-34],[17,-31],[15,-26],[14,-21],[12,-15],[12,-8],[10,-2],[9,4],[6,4],[2,6],[-3,5],[-8,5],[-13,9],[-16,12]],
          [[44,-25],[47,-25],[49,-19],[50,-14],[49,-12],[46,-15],[44,-20]],
          // Europe (Iberia, France, Low Countries, Jutland, Scandinavia, Kola, Baltic, Italy, Balkans, Greece, Crimea, UK, Ireland, Iceland)
          [[-9,37],[-9,41],[-9,43],[-3,43],[-1,45],[-4,48],[-1,50],[3,51],[6,53],[8,55],[9,57],[11,57],[10,54],[14,54],[19,54],[21,57],[24,57],[25,59],[29,60],[23,60],[21,63],[25,65],[21,64],[17,60],[18,59],[15,56],[13,56],[11,58],[8,58],[5,60],[5,63],[9,65],[14,68],[21,70],[28,71],[32,70],[39,68],[43,66],[48,68],[59,69],[60,56],[48,46],[43,43],[39,45],[36,46],[33,45],[30,46],[29,41],[26,40],[24,38],[22,37],[21,39],[19,41],[18,40],[16,38],[14,41],[12,44],[9,44],[5,43],[2,41],[-1,38],[-5,36]],
          [[12,38],[15,38],[15,37],[12,37]], // Sicily
          [[8,39],[10,39],[10,41],[8,41]],  // Sardinia
          [[-5,50],[1,51],[1,53],[-1,56],[-3,58],[-6,58],[-5,54],[-4,52]], // Great Britain
          [[-10,52],[-6,52],[-6,55],[-9,55]], // Ireland
          [[-24,64],[-15,64],[-14,66],[-23,66]], // Iceland
          // Asia (Anatolia, Levant, Arabia, Persian Gulf, India, Bengal, Indochina, Malay, China, Korea, Kamchatka, Siberia, Japan, Indonesia, Philippines, Sri Lanka)
          [[27,40],[31,37],[36,36],[35,32],[34,30],[36,27],[39,21],[43,13],[49,15],[56,20],[59,22],[56,26],[52,24],[49,29],[53,27],[58,25],[63,25],[68,24],[71,21],[73,17],[76,10],[78,8],[80,13],[85,19],[90,22],[94,19],[97,16],[98,11],[102,4],[104,2],[103,7],[101,13],[105,10],[109,13],[108,19],[114,22],[119,25],[122,30],[120,34],[122,37],[119,39],[123,40],[126,38],[127,35],[129,35],[129,40],[135,44],[141,52],[138,57],[146,60],[156,61],[162,56],[158,52],[161,55],[164,60],[172,62],[179,66],[168,69],[150,71],[135,72],[118,74],[105,77],[92,75],[78,73],[70,71],[60,69],[58,55],[52,46],[45,42],[38,40]],
          [[80,9],[82,7],[80,6],[79,8]], // Sri Lanka
          [[130,31],[134,33],[139,35],[141,39],[141,42],[139,40],[137,37],[132,34]], // Honshu/Kyushu/Shikoku
          [[140,42],[144,44],[142,45],[140,44]], // Hokkaido
          [[120,22],[122,25],[121,25],[120,23]], // Taiwan
          [[120,18],[122,15],[122,13],[120,14]], // Luzon
          [[123,9],[126,9],[126,6],[122,7]], // Mindanao
          [[95,5],[99,2],[104,-3],[105,-6],[102,-5],[98,0]], // Sumatra
          [[106,-6],[114,-8],[114,-7],[106,-5]], // Java
          [[109,1],[113,3],[118,6],[118,1],[116,-3],[111,-3]], // Borneo
          [[119,1],[125,1],[123,-4],[120,-5],[119,-2]], // Sulawesi
          [[132,-2],[138,-2],[144,-5],[150,-10],[146,-9],[139,-7],[135,-4]], // New Guinea
          // Australia (detailed Kimberley, Top End, Gulf of Carpentaria, Cape York, East Coast, Great Australian Bight, WA) & Tasmania & NZ
          [[114,-22],[119,-20],[123,-17],[126,-14],[130,-12],[134,-12],[136,-14],[136,-16],[140,-17],[142,-14],[142,-11],[145,-15],[149,-21],[153,-25],[153,-29],[151,-34],[149,-37],[145,-38],[141,-38],[138,-35],[135,-34],[131,-32],[126,-32],[122,-34],[118,-35],[115,-34],[115,-30],[113,-26]],
          [[145,-41],[148,-41],[147,-43],[145,-43]], // Tasmania
          [[173,-35],[178,-38],[175,-41],[174,-40],[174,-37]], // NZ North Island
          [[172,-41],[174,-42],[171,-45],[167,-46],[168,-44]], // NZ South Island
          // Antarctica (seamless wrap across +-180, Peninsula, Weddell Sea, Ross Ice Shelf)
          [[-184,-73],[-170,-78],[-155,-77],[-135,-74],[-110,-73],[-90,-73],[-72,-72],[-62,-64],[-56,-65],[-58,-71],[-46,-76],[-30,-75],[-15,-71],[5,-70],[25,-69],[48,-67],[72,-68],[95,-66],[120,-67],[145,-67],[166,-71],[175,-74],[184,-73],[184,-90],[-184,-90]]
        ];
        sg.fillStyle = '#fff';
        landPolys.forEach(p => { tracePoly(sg, p); sg.fill(); });
        // Cut out Black Sea, Caspian Sea, Red Sea detail, Persian Gulf, Great Lakes, Mediterranean refinements
        sg.fillStyle = '#000';
        tracePoly(sg, [[28,42],[34,42],[41,41],[41,44],[36,45],[32,46],[29,44]]); sg.fill(); // Black Sea
        tracePoly(sg, [[47,46],[52,45],[54,41],[53,37],[49,37],[48,42]]); sg.fill(); // Caspian Sea
        tracePoly(sg, [[-92,47],[-84,46],[-82,43],[-86,42],[-88,45]]); sg.fill(); // Great Lakes

        eg.fillStyle = 'rgb(0,0,0)';
        eg.fillRect(0, 0, eW, eH);
        eg.save();
        eg.filter = 'blur(' + Math.max(2, Math.round(9 * eW / 2048)) + 'px)';
        eg.drawImage(sdfCan, 0, 0);
        eg.restore();
        const imgD = eg.getImageData(0, 0, eW, eH);
        const dArr = imgD.data;
        for (let i = 0; i < dArr.length; i += 4) { dArr[i+1] = 0; dArr[i+2] = 0; dArr[i+3] = 255; }
        eg.putImageData(imgD, 0, 0);

        eg.globalCompositeOperation = 'lighter';
        const paintSoftSpot = (lon, lat, rLon, rLat, rgb) => {
          const cx = lonX(lon), cy = latY(lat);
          const rx = (rLon / 360) * eW, ry = (rLat / 180) * eH;
          eg.save();
          eg.translate(cx, cy);
          eg.scale(1, ry / rx);
          const g = eg.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
          g.addColorStop(0, `rgba(${rgb},1)`);
          g.addColorStop(0.55, `rgba(${rgb},0.55)`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          eg.fillStyle = g;
          eg.beginPath();
          eg.arc(0, 0, rx, 0, Math.PI * 2);
          eg.fill();
          eg.restore();
        };
        paintSoftSpot(10, 23, 30, 14, '0,240,0');
        paintSoftSpot(45, 23, 14, 11, '0,240,0');
        paintSoftSpot(22, -23, 11, 10, '0,185,0');
        paintSoftSpot(64, 41, 15, 7, '0,180,0');
        paintSoftSpot(98, 41, 16, 6, '0,185,0');
        paintSoftSpot(132, -24, 15, 8, '0,205,0');
        paintSoftSpot(-111, 33, 10, 7, '0,175,0');
        paintSoftSpot(18, -24, 7, 7, '0,175,0');
        paintSoftSpot(38, -2, 8, 11, '0,145,0');   // East African savanna
        paintSoftSpot(86, 33, 16, 6, '0,120,0');
        paintSoftSpot(-69, -20, 5, 24, '0,125,0');
        paintSoftSpot(-112, 46, 6, 15, '0,115,0');
        paintSoftSpot(10, 49, 16, 8, '0,0,220');
        paintSoftSpot(33, 52, 14, 7, '0,0,175');
        paintSoftSpot(-81, 39, 13, 7, '0,0,235');
        paintSoftSpot(-119, 36, 5, 6, '0,0,195');
        paintSoftSpot(79, 25, 13, 8, '0,0,220');
        paintSoftSpot(115, 34, 12, 9, '0,0,240');
        paintSoftSpot(137, 36, 6, 4, '0,0,235');
        paintSoftSpot(31, 29, 3, 5, '0,0,215');
        paintSoftSpot(-44, -21, 6, 5, '0,0,185');

        eg.globalCompositeOperation = 'source-over';
        const tex = new THREE.CanvasTexture(eCan);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        return tex;
        }
        const earthGeoTex = buildL2EarthGeoTex(512, 256);

        const earthShaderMat = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0.0 },
            uSunDir: { value: new THREE.Vector3(-0.14, 0.12, 0.98).normalize() },
            uGeoMap: { value: earthGeoTex }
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
            uniform sampler2D uGeoMap;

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
            float fbm5(vec3 p) {
              float v = 0.0, a = 0.5;
              for (int i = 0; i < 5; i++) {
                v += a * noise3(p);
                p = p * 2.09 + vec3(13.1, 7.7, 5.3);
                a *= 0.5;
              }
              return v;
            }
            vec3 rotY(vec3 p, float a) {
              float c = cos(a), s = sin(a);
              return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
            }
            vec2 sphereUV(vec3 p) {
              float lon = atan(p.z, p.x);
              float lat = asin(clamp(p.y, -1.0, 1.0));
              return vec2(fract(0.5 - lon / 6.2831853), clamp(0.5 + lat / 3.14159265, 0.001, 0.999));
            }
            float ridged5(vec3 p) {
              float v = 0.0, a = 0.5, w = 1.0;
              for (int i = 0; i < 5; i++) {
                float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
                n = n * n * w;
                w = clamp(n * 1.8, 0.0, 1.0);
                v += n * a;
                p = p * 2.15 + vec3(7.3, 11.1, 4.7);
                a *= 0.5;
              }
              return v;
            }
            // NASA DSCOVR multi-scale wispy + cyclonic + fine trade-wind cumulus clouds
            float cloudField(vec3 cp) {
              float w1 = fbm5(cp * 2.8 + vec3(2.1, -1.3, 4.4));
              float w2 = fbm5(cp * 5.4 + vec3(-3.7, 2.9, -1.8));
              vec3 swirled = cp + vec3(w1 - 0.5, (w2 - 0.5) * 0.45, w2 - 0.5) * 0.42;
              float macro = fbm5(swirled * vec3(3.4, 5.2, 3.4));
              float mid   = fbm5(swirled * 15.0);
              float fine  = noise3(swirled * 48.0) * 0.55 + noise3(swirled * 125.0) * 0.45;
              float cells = smoothstep(0.56, 0.80, noise3(swirled * 74.0) * 0.6 + noise3(swirled * 165.0) * 0.4);
              float wispy = smoothstep(0.41, 0.72, macro * 0.58 + mid * 0.28 + fine * 0.14);
              float dense = smoothstep(0.52, 0.69, macro * 0.50 + mid * 0.30 + fine * 0.20);
              float cumu  = cells * smoothstep(0.36, 0.62, macro) * 0.48;
              return clamp(wispy * 0.38 + dense * 0.62 + cumu, 0.0, 1.0);
            }

            void main() {
              // Orient Africa / Sahara / Europe / Red Sea / Atlantic facing L2 viewer
              vec3 p = rotY(normalize(vObjPos), 1.83 + uTime * 0.004);
              float absLat = abs(p.y);

              vec4 geo = texture2D(uGeoMap, sphereUV(p));

              float n10  = fbm5(p * 10.0);
              float n36  = noise3(p * 36.0);
              float n96  = noise3(p * 96.0);
              float n220 = noise3(p * 220.0);
              float n420 = noise3(p * 420.0);
              float ridge = ridged5(p * 18.0);
              float duneStreak = fbm5(vec3(p.x * 24.0, p.y * 58.0, p.z * 24.0));
              float fineTex = n10 * 0.24 + n36 * 0.26 + n96 * 0.22 + n220 * 0.16 + n420 * 0.12;

              // Multi-scale fractal coastline
              float coastNoise = (n10 - 0.5) * 0.16 + (n36 - 0.5) * 0.10 + (n96 - 0.5) * 0.055 + (n220 - 0.5) * 0.025;
              float sdf = geo.r + coastNoise;
              float landMask = smoothstep(0.492, 0.508, sdf);
              float shelfMask = smoothstep(0.28, 0.494, sdf) * (1.0 - landMask);
              float coastRim = smoothstep(0.492, 0.522, sdf) * (1.0 - smoothstep(0.522, 0.565, sdf));

              // Authentic NASA DSCOVR/EPIC muted steel-navy ocean + turquoise shelves
              vec3 deepSea = vec3(0.028, 0.082, 0.195);
              vec3 midSea  = vec3(0.052, 0.140, 0.285);
              vec3 shelf   = vec3(0.085, 0.300, 0.425);
              vec3 seaCol  = mix(deepSea, midSea, smoothstep(0.25, 0.78, n10 * 0.7 + n36 * 0.3));
              seaCol = mix(seaCol, shelf, pow(shelfMask, 1.25) * (0.45 + 0.50 * n36));

              // Rich geological land biomes: mottled rainforest, savanna, wind-streaked Sahara, ridged mountains
              float arid = geo.g + (n10 - 0.5) * 0.26 + (n36 - 0.5) * 0.14 + (duneStreak - 0.5) * 0.10;
              float desertMask = smoothstep(0.38, 0.70, arid);
              float mtnMask = smoothstep(0.52, 0.86, ridge * 0.75 + geo.g * 0.35);

              vec3 deepJungle = vec3(0.085, 0.145, 0.080);
              vec3 oliveVeg   = vec3(0.165, 0.220, 0.135);
              vec3 vegCol     = mix(deepJungle, oliveVeg, smoothstep(0.22, 0.78, fineTex));
              vec3 drySavanna = mix(vec3(0.24, 0.23, 0.17), vec3(0.35, 0.30, 0.21), fineTex);
              vegCol = mix(vegCol, drySavanna, smoothstep(0.18, 0.44, arid) * 0.72);

              vec3 saharaLight = vec3(0.72, 0.55, 0.41);
              vec3 saharaDark  = vec3(0.44, 0.31, 0.23);
              vec3 saharaBasalt = vec3(0.28, 0.22, 0.19);
              vec3 desertCol = mix(saharaDark, saharaLight, clamp(fineTex * 0.7 + duneStreak * 0.4, 0.0, 1.0));
              desertCol = mix(desertCol, saharaBasalt, smoothstep(0.66, 0.88, ridge) * 0.55);
              vec3 landCol = mix(vegCol, desertCol, desertMask * 0.94);

              // Sandy coastal fringe
              landCol = mix(landCol, vec3(0.56, 0.49, 0.38), coastRim * 0.42 * (0.5 + 0.5 * n96));

              // Ridged mountain chains & exposed rock
              vec3 rockCol = mix(vec3(0.28, 0.25, 0.23), vec3(0.49, 0.45, 0.40), ridge * 0.6 + n96 * 0.4);
              landCol = mix(landCol, rockCol, mtnMask * 0.78);

              // Textured polar ice & glacial Antarctica (with wind ridges & rock edges, no flat white sticker)
              float southIce = smoothstep(0.88 - n10 * 0.04, 0.93 - n10 * 0.02, -p.y);
              float northIce = smoothstep(0.93 - n10 * 0.04, 0.96 - n10 * 0.02, p.y);
              float polarIce = clamp(southIce + northIce, 0.0, 1.0);
              float peakSnow = smoothstep(0.68, 0.88, ridge) * smoothstep(0.45, 0.75, arid) * smoothstep(0.45, 0.80, n96);
              float snowMask = clamp(polarIce + peakSnow * 0.65, 0.0, 1.0);
              vec3 iceTex = mix(vec3(0.72, 0.79, 0.88), vec3(0.90, 0.93, 0.96), clamp(fineTex * 0.6 + duneStreak * 0.4, 0.0, 1.0));
              landCol = mix(landCol, iceTex, snowMask);

              vec3 surfCol = mix(seaCol, landCol, landMask);

              // Semi-transparent wispy + cumulus clouds + soft surface shadows
              vec3 cp = rotY(normalize(vObjPos), 1.83 + uTime * 0.0065);
              float cloudAlpha = cloudField(cp);
              vec3 cpShadow = normalize(cp - vec3(0.011, 0.005, 0.009));
              float cloudShad = cloudField(cpShadow);
              surfCol *= (1.0 - cloudShad * 0.38);

              vec3 N = normalize(vNormal);
              vec3 V = normalize(vViewDir);
              vec3 L = normalize(uSunDir);

              // Crisp 3D mountain & plateau relief normal perturbation
              float relief = (mtnMask * 0.85 + landMask * 0.30) * ((ridge - 0.5) * 0.16 + (n96 - 0.5) * 0.08 + (n220 - 0.5) * 0.04);
              N = normalize(N + vec3(relief, relief * 0.65, -relief * 0.45));

              float NdotL = dot(N, L);
              float diff = smoothstep(-0.22, 0.42, NdotL);
              float lit = 0.012 + 1.02 * diff;

              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0), 32.0) * (1.0 - landMask) * (1.0 - cloudAlpha * 0.7) * diff * 0.28;

              float twilight = exp(-pow((NdotL + 0.02) * 14.0, 2.0)) * 0.035;
              vec3 twCol = vec3(0.85, 0.36, 0.18) * twilight;

              float cityCluster = smoothstep(0.25, 0.70, geo.b) * smoothstep(0.50, 0.82, noise3(p * 50.0)) * smoothstep(0.48, 0.84, noise3(p * 145.0));
              float nightMask = smoothstep(0.03, -0.18, NdotL) * landMask * (1.0 - snowMask) * (1.0 - cloudAlpha * 0.8);
              vec3 cityLights = vec3(1.0, 0.75, 0.34) * cityCluster * nightMask * 0.90;

              vec3 col = surfCol * lit + twCol + cityLights + vec3(0.90, 0.94, 1.0) * spec;
              // Cloud top self-shading
              float cLit = 0.02 + 0.95 * diff * (0.86 + 0.14 * cloudAlpha);
              col = mix(col, vec3(0.94, 0.96, 0.99) * cLit + twCol * 0.4, cloudAlpha * 0.87);

              // Authentic DSCOVR soft pale-blue Rayleigh atmospheric scattering across limb
              float NdotV = max(dot(N, V), 0.0);
              float fresnel = pow(max(0.0001, 1.0 - NdotV), 2.8);
              float limbSharp = pow(max(0.0001, 1.0 - NdotV), 6.0);
              col = mix(col, vec3(0.54, 0.72, 0.93) * (0.04 + 0.96 * diff), fresnel * 0.42 * (0.08 + 0.92 * diff));
              col += vec3(0.35, 0.64, 0.98) * limbSharp * (0.04 + 0.75 * diff);

              gl_FragColor = vec4(col, 1.0);
            }
          `
        });

        const earthMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.35, 80, 60),
          earthShaderMat
        );
        earthMesh.rotation.z = 0.14;
        l2Group.add(earthMesh);

        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(1.372, 48, 36),
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            uniforms: {
              uColor: { value: new THREE.Color(0x60a5fa) },
              uSunDir: { value: new THREE.Vector3(-0.14, 0.12, 0.98).normalize() }
            },
            vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
            fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform vec3 uSunDir; void main(){ float rim = clamp(0.45 - dot(-vN, vV), 0.0, 1.0); float sunW = smoothstep(-0.20, 0.45, dot(-vN, normalize(uSunDir))); float a = pow(max(0.0001, rim), 4.8) * (0.04 + 0.42 * sunW); gl_FragColor = vec4(uColor, a); }'
          })
        );
        l2Group.add(atmo);

        // Progressive 512x256 -> 2048x1024 Far-Side Moon with relief bumpMap
        function buildL2MoonMaps(mW, mH, craterCount) {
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
        for (let i = 0; i < craterCount; i++) {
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
        const texM = new THREE.CanvasTexture(mCan);
        texM.colorSpace = THREE.SRGBColorSpace;
        const texB = new THREE.CanvasTexture(bCan);
        if (renderer && renderer.capabilities) {
          const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          texM.anisotropy = aniso;
          texB.anisotropy = aniso;
        }
        return { map: texM, bumpMap: texB };
        }
        const _l2MoonInit = buildL2MoonMaps(512, 256, 260);
        let l2MoonTex = _l2MoonInit.map;
        let l2MoonBump = _l2MoonInit.bumpMap;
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
        scene.add(l2Group);
        window._l2EarthGroup = l2Group;
        const applyEarthBmp = (bmp) => {
          if (window._l2EarthGroup !== l2Group || !bmp) return;
          const tex = new THREE.Texture(bmp);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          tex.needsUpdate = true;
          const oldEarth = earthShaderMat.uniforms.uGeoMap.value;
          earthShaderMat.uniforms.uGeoMap.value = tex;
          if (oldEarth && oldEarth.dispose) oldEarth.dispose();
        };
        const applyMoonBmps = (mBmp, bBmp) => {
          if (window._l2EarthGroup !== l2Group || !mBmp || !bBmp) return;
          const texM = new THREE.Texture(mBmp);
          texM.colorSpace = THREE.SRGBColorSpace;
          texM.needsUpdate = true;
          const texB = new THREE.Texture(bBmp);
          texB.needsUpdate = true;
          if (renderer && renderer.capabilities) {
            const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            texM.anisotropy = aniso;
            texB.anisotropy = aniso;
          }
          const oldM = l2MoonMat.map, oldB = l2MoonMat.bumpMap;
          l2MoonMat.map = texM;
          l2MoonMat.bumpMap = texB;
          l2MoonMat.needsUpdate = true;
          if (oldM && oldM.dispose) oldM.dispose();
          if (oldB && oldB.dispose) oldB.dispose();
        };
        window.runL2UpgradePipeline = async function() {
          if (window._l2EarthGroup !== l2Group) return;
          const cache = window._asTexCache;
          // 1. L2 Moon 2048x1024 via IndexedDB -> Web Worker -> Fallback
          let mBmp = cache ? await cache.getBitmap('l2_moon_2048_v1') : null;
          let bBmp = cache ? await cache.getBitmap('l2_moon_bump_2048_v1') : null;
          if (mBmp && bBmp) {
            applyMoonBmps(mBmp, bBmp);
          } else if (window._asTexWorker && window._asTexWorker.canWorker) {
            const res = await window._asTexWorker.run('l2_moon', { w: 2048, h: 1024, craters: 1150 });
            if (res && res.ok) {
              if (cache) {
                cache.saveBlob('l2_moon_2048_v1', res.mapBlob);
                cache.saveBlob('l2_moon_bump_2048_v1', res.bumpBlob);
              }
              applyMoonBmps(res.mapBmp, res.bumpBmp);
            }
          } else {
            const hiMoon = buildL2MoonMaps(2048, 1024, 1150);
            const oldM = l2MoonMat.map, oldB = l2MoonMat.bumpMap;
            l2MoonMat.map = hiMoon.map; l2MoonMat.bumpMap = hiMoon.bumpMap; l2MoonMat.needsUpdate = true;
            if (oldM && oldM.dispose) oldM.dispose();
            if (oldB && oldB.dispose) oldB.dispose();
          }
          // 2. L2 Earth 2048x1024 via IndexedDB -> Idle main-thread build + save
          const eBmp = cache ? await cache.getBitmap('l2_earth_2048_v1') : null;
          if (eBmp) {
            applyEarthBmp(eBmp);
          } else {
            const buildEarthWhenIdle = () => {
              if (window._l2EarthGroup !== l2Group) return;
              const idleMs = performance.now() - (window._lastUserInputMs || 0);
              const moving = Math.abs(window._camVelAz || 0) > 0.001 || Math.abs(window._camVelAlt || 0) > 0.001;
              if (window._userDragging || moving || idleMs < 3200) { setTimeout(buildEarthWhenIdle, 800); return; }
              try {
                const hiEarth = buildL2EarthGeoTex(2048, 1024);
                const oldEarth = earthShaderMat.uniforms.uGeoMap.value;
                earthShaderMat.uniforms.uGeoMap.value = hiEarth;
                if (oldEarth && oldEarth.dispose) oldEarth.dispose();
                if (cache && hiEarth.image) cache.saveCanvas('l2_earth_2048_v1', hiEarth.image, 'image/png');
              } catch (_) {}
            };
            if (typeof requestIdleCallback === 'function') requestIdleCallback(buildEarthWhenIdle, { timeout: 2500 });
            else setTimeout(buildEarthWhenIdle, 500);
          }
        };
        if (window._bootSplashDone) {
          setTimeout(() => { if (typeof window.runL2UpgradePipeline === 'function') window.runL2UpgradePipeline(); }, 150);
        }

        // Detailed JWST-inspired Orbital Observatory Deck centered under observer & telescope (y = -1.60)
        const deckTexC = document.createElement('canvas'); deckTexC.width = 512; deckTexC.height = 512;
        const dg = deckTexC.getContext('2d');
        dg.fillStyle = '#141c2b'; dg.fillRect(0, 0, 512, 512);
        // Aerospace thermal-panel grid + subtle rivets
        dg.strokeStyle = 'rgba(148,163,184,0.16)'; dg.lineWidth = 2;
        for (let t = 0; t <= 512; t += 64) {
          dg.beginPath(); dg.moveTo(t, 0); dg.lineTo(t, 512); dg.stroke();
          dg.beginPath(); dg.moveTo(0, t); dg.lineTo(512, t); dg.stroke();
        }
        dg.strokeStyle = 'rgba(56,189,248,0.08)'; dg.lineWidth = 1;
        for (let t = 32; t < 512; t += 64) {
          dg.beginPath(); dg.moveTo(t, 0); dg.lineTo(t, 512); dg.stroke();
          dg.beginPath(); dg.moveTo(0, t); dg.lineTo(512, t); dg.stroke();
        }
        dg.fillStyle = 'rgba(226,232,240,0.22)';
        for (let x = 8; x < 512; x += 64) {
          for (let y = 8; y < 512; y += 64) {
            dg.fillRect(x, y, 3, 3);
            dg.fillRect(x + 48, y, 3, 3);
            dg.fillRect(x, y + 48, 3, 3);
            dg.fillRect(x + 48, y + 48, 3, 3);
          }
        }
        // Subtle circular docking / tripod pad ring in center
        dg.strokeStyle = 'rgba(245,158,11,0.38)'; dg.lineWidth = 5;
        dg.setLineDash([18, 12]);
        dg.beginPath(); dg.arc(256, 256, 170, 0, Math.PI * 2); dg.stroke();
        dg.setLineDash([]);
        const deckTex = new THREE.CanvasTexture(deckTexC);
        deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping;
        deckTex.repeat.set(2, 2);

        const kaptonBump = getKaptonBumpTex();
        const kaptonCol = getKaptonColorTex();
        const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, bumpMap: deckTex, bumpScale: 0.018, roughness: 0.52, metalness: 0.68 });
        const goldFoil = new THREE.MeshStandardMaterial({ map: kaptonCol, bumpMap: kaptonBump, bumpScale: 0.055, roughness: 0.24, metalness: 0.90, emissive: 0x78350f, emissiveIntensity: 0.14 });
        const trussMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.82 });
        const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 });

        const deckR = 3.65;
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(deckR, deckR * 0.92, 0.14, 6), deckMat);
        deck.position.set(0, -1.67, 0);
        groundGroup.add(deck);

        // Aligned crinkled gold Kapton perimeter trim + aerospace safety rail posts
        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(deckR + 0.02, 0.048, 8, 6), goldFoil);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.rotation.z = Math.PI / 6;
        rimRing.position.set(0, -1.60, 0);
        groundGroup.add(rimRing);

        const railTop = new THREE.Mesh(new THREE.TorusGeometry(deckR - 0.06, 0.024, 6, 6), trussMat);
        railTop.rotation.x = Math.PI / 2;
        railTop.rotation.z = Math.PI / 6;
        railTop.position.set(0, -0.92, 0);
        groundGroup.add(railTop);

        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          const px = Math.sin(ang) * (deckR - 0.06);
          const pz = Math.cos(ang) * (deckR - 0.06);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.68, 8), trussMat);
          post.position.set(px, -1.26, pz);
          groundGroup.add(post);
        }

        // Authentic 5-layer kite-shaped JWST Kapton sunshield with spreader booms
        const shieldTints = [0xdbeafe, 0xcbd5e1, 0xa8a29e, 0xc4b5fd, 0xd97706];
        for (let s = 0; s < 5; s++) {
          const sc = 1.0 + s * 0.11;
          const ks = new THREE.Shape();
          ks.moveTo(0, -5.8 * sc);
          ks.lineTo(4.2 * sc, -1.2 * sc);
          ks.lineTo(3.5 * sc, 4.9 * sc);
          ks.lineTo(0, 6.2 * sc);
          ks.lineTo(-3.5 * sc, 4.9 * sc);
          ks.lineTo(-4.2 * sc, -1.2 * sc);
          ks.closePath();
          const sGeo = new THREE.ShapeGeometry(ks);
          sGeo.rotateX(-Math.PI / 2);
          const sMat = new THREE.MeshStandardMaterial({
            color: shieldTints[s],
            bumpMap: kaptonBump,
            bumpScale: 0.045,
            roughness: 0.24 + s * 0.04,
            metalness: 0.88,
            side: THREE.DoubleSide,
            emissive: s === 4 ? 0x451a03 : 0x0f172a,
            emissiveIntensity: 0.14
          });
          const shieldLayer = new THREE.Mesh(sGeo, sMat);
          shieldLayer.position.set(0, -1.86 - s * 0.13, 0);
          groundGroup.add(shieldLayer);
        }
        // Spreader booms & tensioning masts at sunshield corners
        [[0, -6.4], [0, 6.8], [4.6, -1.3], [-4.6, -1.3]].forEach(([bx, bz]) => {
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 8), trussMat);
          mast.position.set(bx, -2.14, bz);
          groundGroup.add(mast);
        });

        // JWST-style 7-segment Gold Beryllium Calibration Mirror Array + Tripod on back-left deck
        const mirrorGrp = new THREE.Group();
        mirrorGrp.position.set(-1.95, -0.82, -2.35);
        mirrorGrp.rotation.y = 0.58;
        mirrorGrp.rotation.x = -0.22;
        const hexMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.10, metalness: 0.96, emissive: 0x78350f, emissiveIntensity: 0.12 });
        const hexOffsets = [[0, 0]];
        for (let k = 0; k < 6; k++) {
          const ka = (k * Math.PI) / 3;
          hexOffsets.push([Math.cos(ka) * 0.38, Math.sin(ka) * 0.38]);
        }
        hexOffsets.forEach(([hx, hy]) => {
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.035, 6), hexMat);
          seg.rotation.x = Math.PI / 2;
          seg.position.set(hx, hy, 0);
          const back = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.04, 6), carbonMat);
          back.rotation.x = Math.PI / 2;
          back.position.set(hx, hy, -0.03);
          mirrorGrp.add(seg, back);
        });
        const mPed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.85, 8), trussMat);
        mPed.position.set(0, -0.45, -0.15);
        mirrorGrp.add(mPed);
        for (let st = 0; st < 3; st++) {
          const sa = (st * Math.PI * 2) / 3 + Math.PI / 6;
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.92, 6), carbonMat);
          strut.position.set(Math.cos(sa) * 0.24, Math.sin(sa) * 0.24, 0.42);
          strut.lookAt(0, 0, 0.86);
          strut.rotateX(Math.PI / 2);
          mirrorGrp.add(strut);
        }
        const secMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.05, 12), hexMat);
        secMirror.rotation.x = Math.PI / 2;
        secMirror.position.set(0, 0, 0.86);
        mirrorGrp.add(secMirror);
        groundGroup.add(mirrorGrp);

        // Dual Optical Star-Tracker Baffles on front deck edge
        [-0.75, 0.75].forEach((sx, si) => {
          const baffle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.34, 12, 1, true), carbonMat);
          baffle.position.set(sx, -1.42, 2.55);
          baffle.rotation.x = 0.55;
          baffle.rotation.z = si === 0 ? 0.25 : -0.25;
          const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 12), goldFoil);
          bRim.position.set(sx, -1.28, 2.64);
          bRim.rotation.x = Math.PI / 2 + 0.55;
          groundGroup.add(baffle, bRim);
        });

        // High-detail Monocrystalline Photovoltaic Solar Array Wings (left & right)
        const pvC = document.createElement('canvas'); pvC.width = 512; pvC.height = 256;
        const pg = pvC.getContext('2d');
        pg.fillStyle = '#081838'; pg.fillRect(0, 0, 512, 256);
        pg.strokeStyle = 'rgba(125,211,252,0.42)'; pg.lineWidth = 2;
        for (let x = 0; x <= 512; x += 32) { pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, 256); pg.stroke(); }
        for (let y = 0; y <= 256; y += 32) { pg.beginPath(); pg.moveTo(0, y); pg.lineTo(512, y); pg.stroke(); }
        pg.strokeStyle = 'rgba(251,191,36,0.22)'; pg.lineWidth = 1;
        for (let x = 16; x < 512; x += 32) { pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, 256); pg.stroke(); }
        const pvTex = new THREE.CanvasTexture(pvC);
        const pvMat = new THREE.MeshStandardMaterial({ map: pvTex, bumpMap: pvTex, bumpScale: 0.015, roughness: 0.18, metalness: 0.78, emissive: 0x0c1e3e, emissiveIntensity: 0.22 });
        [-1, 1].forEach(side => {
          const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), goldFoil);
          boom.rotation.z = Math.PI / 2;
          boom.position.set(side * 4.5, -1.72, 0.2);
          groundGroup.add(boom);
          const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.045, 1.45), pvMat);
          wing.position.set(side * 5.8, -1.72, 0.2);
          wing.rotation.x = 0.28;
          groundGroup.add(wing);
        });

        // Structural trusses connecting deck to 3-layer JWST sunshield
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.56, 8), trussMat);
          strut.position.set(Math.sin(ang) * 2.95, -1.94, Math.cos(ang) * 2.95);
          groundGroup.add(strut);
        }

        // Gold MLI Avionics boxes & High-Gain Deep Space Dish on back-right deck edge
        const avBox1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.52), goldFoil);
        avBox1.position.set(2.35, -1.39, -1.65);
        avBox1.rotation.y = -0.45;
        const avBox2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.30, 0.40), trussMat);
        avBox2.position.set(1.75, -1.45, -2.15);
        groundGroup.add(avBox1, avBox2);

        const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.05, 10), trussMat);
        dishMast.position.set(-2.45, -1.08, -1.65);
        const dishBowl = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.38),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide })
        );
        dishBowl.position.set(-2.45, -0.58, -1.65);
        dishBowl.rotation.x = Math.PI * 0.72;
        dishBowl.rotation.z = -0.35;
        const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.36, 8), goldFoil);
        dishFeed.position.set(-2.36, -0.45, -1.48);
        dishFeed.rotation.x = -0.6;
        const dishLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        dishLed.position.set(-2.45, -0.52, -1.65);
        groundGroup.add(dishMast, dishBowl, dishFeed, dishLed);

        // Thermal radiator fins & subtle cyan deck post beacons
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          const postLed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xf59e0b }));
          postLed.position.set(Math.sin(ang) * (deckR - 0.06), -0.90, Math.cos(ang) * (deckR - 0.06));
          groundGroup.add(postLed);
        }
        const radPanel = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.55, 0.04),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 })
        );
        radPanel.position.set(0.0, -1.32, -3.25);
        groundGroup.add(radPanel);

        // Clean 360-degree deep-space L2 view
        return;
      }

      if (loc.id === 'balcony') {
        // Full 360-degree rooftop observation terrace centered around observer + telescope swing area
        const floorTexC = document.createElement('canvas'); floorTexC.width = 256; floorTexC.height = 256;
        const fg = floorTexC.getContext('2d');
        fg.fillStyle = '#151b24'; fg.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2000; i++) {
          fg.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.04)';
          fg.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
        }
        fg.strokeStyle = 'rgba(10,14,22,0.35)'; fg.lineWidth = 1.5;
        for (let t = 0; t <= 256; t += 128) {
          fg.beginPath(); fg.moveTo(t, 0); fg.lineTo(t, 256); fg.stroke();
          fg.beginPath(); fg.moveTo(0, t); fg.lineTo(256, t); fg.stroke();
        }
        const floorTex = new THREE.CanvasTexture(floorTexC);
        floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
        floorTex.repeat.set(4, 4);
        const floor = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 0.14, 7.2),
          new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.94, metalness: 0.04 })
        );
        floor.position.set(0, -1.68, 0);
        groundGroup.add(floor);

        // Concrete rooftop parapet curb + rooftop access bulkhead with dim amber nightlight
        const parapetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.12 });
        [
          { x: 0, z: -3.54, w: 7.2, d: 0.16 },
          { x: 0, z: 3.54, w: 7.2, d: 0.16 },
          { x: -3.54, z: 0, w: 0.16, d: 7.2 },
          { x: 3.54, z: 0, w: 0.16, d: 7.2 }
        ].forEach(p => {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.32, p.d), parapetMat);
          wall.position.set(p.x, -1.46, p.z);
          groundGroup.add(wall);
        });
        const roofShed = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 1.15), parapetMat);
        roofShed.position.set(2.65, -1.04, 2.55);
        const shedLamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        shedLamp.position.set(1.96, -0.78, 2.55);
        const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 0.65), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.3 }));
        acUnit.position.set(1.35, -1.30, 2.75);
        const acFan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }));
        acFan.rotation.x = Math.PI / 2;
        acFan.position.set(1.35, -1.28, 2.41);
        groundGroup.add(roofShed, shedLamp, acUnit, acFan);

        // Full 4-sided modern glass-and-steel terrace railings + rooftop TV dish
        const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.38, side: THREE.DoubleSide });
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
          const topR = new THREE.Mesh(new THREE.BoxGeometry(7.06, 0.05, 0.055), railMat);
          topR.position.y = -0.78;
          const glassPane = new THREE.Mesh(new THREE.BoxGeometry(6.95, 0.56, 0.016), glassMat);
          glassPane.position.y = -1.08;
          rGrp.add(topR, glassPane);
          for (let rx = -3.45; rx <= 3.46; rx += 1.15) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), railMat);
            post.position.set(rx, -1.08, 0);
            rGrp.add(post);
          }
          groundGroup.add(rGrp);
        });
        const tvDish = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, side: THREE.DoubleSide }));
        tvDish.position.set(2.65, -0.32, 2.55);
        tvDish.rotation.x = Math.PI * 0.72;
        groundGroup.add(tvDish);

        // Dark realistic night-city ground far below (no repeating grid)
        const stC = document.createElement('canvas'); stC.width = 512; stC.height = 512;
        const sg = stC.getContext('2d');
        sg.fillStyle = '#030509'; sg.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 60; i++) {
          const bx = (i * 97) % 480, by = (i * 151) % 480;
          sg.fillStyle = i % 2 === 0 ? 'rgba(10, 15, 26, 0.55)' : 'rgba(6, 10, 18, 0.65)';
          sg.fillRect(bx, by, 28 + (i % 34), 24 + ((i * 3) % 30));
        }
        for (let i = 0; i < 220; i++) {
          const lx = (i * 73 + (i % 7) * 19) % 508, ly = (i * 137 + (i % 5) * 23) % 508;
          sg.fillStyle = i % 5 === 0 ? 'rgba(253, 224, 71, 0.38)' : i % 3 === 0 ? 'rgba(248, 113, 113, 0.28)' : 'rgba(186, 230, 253, 0.22)';
          sg.fillRect(lx, ly, 1.5, 1.5);
        }
        const stTex = new THREE.CanvasTexture(stC);
        stTex.wrapS = stTex.wrapT = THREE.RepeatWrapping;
        stTex.repeat.set(6, 6);
        const cityGround = new THREE.Mesh(
          new THREE.PlaneGeometry(240, 240),
          new THREE.MeshBasicMaterial({ map: stTex, fog: true })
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
        // Distant Iconic TV Tower with illuminated observation deck & tall red spire
        const tvGroup = new THREE.Group();
        const tvShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.45, 36, 12), roofMat);
        tvShaft.position.y = 11.5;
        const tvPod = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.0, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.45 }));
        tvPod.position.y = 26.5;
        const tvSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 14, 8), roofMat);
        tvSpire.position.y = 35.5;
        const tvBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconMat);
        tvBeacon.position.y = 42.6;
        tvGroup.add(tvShaft, tvPod, tvSpire, tvBeacon);
        tvGroup.position.set(34, 0, -48);
        groundGroup.add(tvGroup);
        window._blinkBeacons.push(tvBeacon);

        return;
      }

      // Continuous 360-degree terrain with seamless horizon fade
      const isHighland = (loc.id === 'atacama' || loc.id === 'arctic');
      const segs = isHighland ? 176 : 64;
      const tSize = isHighland ? 280 : 180;
      const terrainGeo = new THREE.PlaneGeometry(tSize, tSize, segs, segs);
      terrainGeo.rotateX(-Math.PI / 2);
      const pos = terrainGeo.attributes.position;
      const vCols = new Float32Array(pos.count * 3);
      const mNoise = (x, z) => Math.sin(x * 0.065) * Math.cos(z * 0.065) * 0.50 + Math.sin(x * 0.14 + z * 0.11) * 0.30 + Math.cos(x * 0.33 - z * 0.29) * 0.20;
      const mRidge = (x, z) => {
        const wx = x + mNoise(x * 0.8, z * 0.8) * 6.5;
        const wz = z + mNoise(z * 0.8, x * 0.8) * 6.5;
        const n = mNoise(wx, wz);
        const r1 = 1.0 - Math.abs(Math.sin(wx * 0.036 + n * 1.45) * Math.cos(wz * 0.036 - n * 1.15));
        const r2 = 1.0 - Math.abs(Math.sin(wx * 0.088 - wz * 0.075 + n));
        const r3 = 1.0 - Math.abs(Math.cos(wx * 0.19 + wz * 0.17));
        return r1 * r1 * 0.62 + r2 * r2 * 0.28 + r3 * r3 * 0.10;
      };

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        const d = Math.hypot(vx, vz);
        let y = 0;
        if (loc.id === 'atacama' || loc.id === 'arctic') {
          const startD = (loc.id === 'mountain') ? 48.0 : 34.0;
          if (d > startD) {
            const innerBlend = Math.min(1, (d - startD) / 26.0);
            const smoothInner = innerBlend * innerBlend * (3 - 2 * innerBlend);
            const outerFade = d > 112 ? Math.max(0.0, 1.0 - (d - 112) / 26.0) : 1.0;
            const smoothOuter = outerFade * outerFade * (3 - 2 * outerFade);
            const ringProfile = Math.sin(Math.min(1, (d - startD) / 88.0) * Math.PI * 0.88);
            const ridgeH = Math.pow(mRidge(vx, vz), 1.45);
            const detail = Math.abs(mNoise(vx * 2.1, vz * 2.1)) * 1.6;
            const ang = Math.atan2(vz, vx);
            const peakMod = 0.78 + 0.36 * Math.sin(ang * 5.0 + 0.8) + 0.24 * Math.cos(ang * 9.0 - 0.4);
            y = (ridgeH * 25.0 * peakMod + ringProfile * 4.2 + detail) * smoothInner * smoothOuter;
          }
          pos.setY(i, y);
          const rockVar = 0.82 + 0.34 * Math.max(0, mNoise(vx * 0.45, vz * 0.45));
          if (loc.id === 'atacama') {
            y *= 0.62;
            pos.setY(i, y);
            const sandMix = Math.max(0, Math.min(1, 0.5 + mNoise(vx * 0.6, vz * 0.6) * 0.5));
            const strata = Math.sin(y * 1.4 + mNoise(vx * 0.3, vz * 0.3) * 2.0) * 0.03;
            vCols[i * 3] = (0.15 + sandMix * 0.11 + strata) * rockVar;
            vCols[i * 3 + 1] = (0.078 + sandMix * 0.052 + strata * 0.5) * rockVar;
            vCols[i * 3 + 2] = (0.048 + sandMix * 0.030) * rockVar;
          } else if (loc.id === 'arctic') {
            y *= 0.50;
            pos.setY(i, y);
            const iceMix = Math.max(0, Math.min(1, 0.55 + mNoise(vx * 0.7, vz * 0.7) * 0.45));
            vCols[i * 3] = (0.17 + iceMix * 0.18) * rockVar;
            vCols[i * 3 + 1] = (0.22 + iceMix * 0.20) * rockVar;
            vCols[i * 3 + 2] = (0.30 + iceMix * 0.24) * rockVar;
          } else {
            const snowMix = Math.max(0, Math.min(1, (y - 11.5 + mNoise(vx * 0.8, vz * 0.8) * 1.8) / 4.8));
            vCols[i * 3] = (0.045 + snowMix * 0.24) * rockVar;
            vCols[i * 3 + 1] = (0.058 + snowMix * 0.27) * rockVar;
            vCols[i * 3 + 2] = (0.086 + snowMix * 0.32) * rockVar;
          }
        } else if (d > 4.2) {
          const blend = Math.min(1, (d - 4.2) / 16);
          const outerF = d > 62 ? Math.max(0, 1.0 - (d - 62) / 24.0) : 1.0;
          const hill = (Math.sin(vx * 0.12) * Math.cos(vz * 0.12) + Math.sin(vx * 0.06 + vz * 0.08) * 1.2) * 0.85;
          y = Math.max(-0.4, hill * blend * outerF);
          pos.setY(i, y);
        }
      }
      terrainGeo.computeVertexNormals();
      const rockTex = getRealisticRockTex();
      let terrainMat;
      if (isHighland) {
        terrainGeo.setAttribute('color', new THREE.BufferAttribute(vCols, 3));
        terrainMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: rockTex,
          bumpMap: rockTex,
          bumpScale: 0.16,
          roughness: 0.94,
          metalness: 0.03
        });
        if (loc.id === 'mountain') {
          terrainMat.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vMtnWorldPos;\nvarying vec3 vMtnWorldNorm;')
              .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMtnWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMtnWorldNorm = normalize(mat3(modelMatrix) * objectNormal);');
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <common>', `#include <common>
varying vec3 vMtnWorldPos;
varying vec3 vMtnWorldNorm;
float mtnHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mtnNoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mtnHash(i), mtnHash(i + vec2(1.0, 0.0)), f.x),
             mix(mtnHash(i + vec2(0.0, 1.0)), mtnHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float mtnRockH(vec2 p){
  float r1 = 1.0 - abs(mtnNoise(p * 0.42) * 2.0 - 1.0);
  float r2 = 1.0 - abs(mtnNoise(p * 1.35 + vec2(3.1, 7.4)) * 2.0 - 1.0);
  float r3 = mtnNoise(p * 4.80);
  return r1 * r1 * 0.55 + r2 * r2 * 0.30 + r3 * 0.15;
}`)
              .replace('#include <color_fragment>', `#include <color_fragment>
  float mSlope = clamp(vMtnWorldNorm.y, 0.0, 1.0);
  float n1 = mtnNoise(vMtnWorldPos.xz * 0.32);
  float n2 = mtnNoise(vMtnWorldPos.xz * 1.25);
  float n3 = mtnNoise(vMtnWorldPos.xz * 4.60);
  float nF = n1 * 0.48 + n2 * 0.32 + n3 * 0.20;
  float strata = sin(vMtnWorldPos.y * 2.2 + n1 * 3.5) * 0.5 + 0.5;
  vec3 valleyBase = vec3(0.038, 0.050, 0.075) * (0.88 + 0.24 * nF);
  vec3 graniteCliff = vec3(0.088, 0.106, 0.142) * (0.84 + 0.28 * strata);
  float heightT = smoothstep(1.5, 8.5, vMtnWorldPos.y);
  vec3 rockCol = mix(valleyBase, graniteCliff, max(heightT * 0.78, (1.0 - mSlope) * 0.85));
  float snowAlt = smoothstep(10.5, 14.5, vMtnWorldPos.y + (n1 - 0.5) * 2.2 + (n2 - 0.5) * 0.9);
  float snowSlope = smoothstep(0.60, 0.78, mSlope + (n2 - 0.5) * 0.10);
  float snowPatch = snowAlt * snowSlope;
  vec3 alpineSnow = mix(vec3(0.36, 0.43, 0.56), vec3(0.62, 0.70, 0.84), n2 * 0.6 + n3 * 0.4);
  diffuseColor.rgb = mix(rockCol, alpineSnow, snowPatch) * (0.85 + 0.26 * diffuseColor.rgb);`)
              .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float eps = 0.20;
    float hC = mtnRockH(vMtnWorldPos.xz);
    float hX = mtnRockH(vMtnWorldPos.xz + vec2(eps, 0.0));
    float hZ = mtnRockH(vMtnWorldPos.xz + vec2(0.0, eps));
    vec3 fdx = dFdx(vMtnWorldPos);
    vec3 fdy = dFdy(vMtnWorldPos);
    vec3 faceN = normalize(cross(fdx, fdy));
    vec3 viewFaceN = normalize((viewMatrix * vec4(faceN, 0.0)).xyz);
    float rockRelief = mix(1.05, 0.22, smoothstep(0.35, 0.85, snowPatch)) * smoothstep(0.8, 5.0, vMtnWorldPos.y + 0.8);
    vec3 wPerturb = vec3((hC - hX) / eps * rockRelief, 0.0, (hC - hZ) / eps * rockRelief);
    normal = normalize(mix(normal, viewFaceN, 0.88) + (viewMatrix * vec4(wPerturb, 0.0)).xyz);
  }`);
          };
        }
      } else if (loc.id === 'mountain') {
        terrainMat = new THREE.MeshStandardMaterial({ color: 0x263142, map: rockTex, bumpMap: rockTex, bumpScale: 0.14, roughness: 0.95, metalness: 0.04 });
      } else {
        const grassTex = makeGrassTexture();
        terrainMat = new THREE.MeshStandardMaterial({ map: grassTex, bumpMap: grassTex, bumpScale: 0.18, roughness: 0.96, metalness: 0.0 });
      }
      const terrain = new THREE.Mesh(terrainGeo, terrainMat);
      terrain.position.y = -1.65;
      groundGroup.add(terrain);

      if (loc.id === 'meadow') {
        const woodTex = makeWoodDeckTexture();
        const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 4.0), new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.02, roughness: 0.88 }));
        deck.position.set(0.15, -1.56, -1.45);
        groundGroup.add(deck);

        // Organic multi-tier pine silhouettes around perimeter
        const treeMat = new THREE.MeshStandardMaterial({ color: 0x081710, roughness: 0.97 });
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e130a, roughness: 0.95 });
        for (let i = 0; i < 30; i++) {
          const ang = (i / 30) * Math.PI * 2 + (i % 3) * 0.09;
          const dist = 15.5 + (i % 5) * 4.8;
          const tx = Math.sin(ang) * dist, tz = -Math.cos(ang) * dist;
          const hScale = 0.78 + (i % 4) * 0.36;
          const tree = buildRealisticPineTree(hScale, false, treeMat, trunkMat);
          tree.position.set(tx, -1.65, tz);
          tree.rotation.y = i * 1.1;
          groundGroup.add(tree);
        }
        // Natural field boulders
        const fieldRockMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockTex, bumpScale: 0.25, color: 0x3f4c5c, roughness: 0.95 });
        for (let b = 0; b < 10; b++) {
          const ba = (b / 10) * Math.PI * 2 + 0.6;
          const bd = 8.0 + (b % 3) * 3.5;
          const rock = new THREE.Mesh(makeDisplacedRockGeo(0.32 + (b % 3) * 0.18, b * 2.3), fieldRockMat);
          rock.position.set(Math.sin(ba) * bd, -1.54, -Math.cos(ba) * bd);
          rock.scale.set(1.25, 0.68, 1.0);
          groundGroup.add(rock);
        }

        // Cozy astronomer's dome tent + red lantern glow + deck step + stone-ring campfire
        const tent = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
        tent.position.set(-5.8, -1.62, -6.2);
        tent.scale.set(1.15, 0.95, 1.25);
        const tentGlow = new THREE.PointLight(0xef4444, 1.15, 7.0);
        tentGlow.position.set(-5.4, -1.1, -5.8);
        const deckStep = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.45), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }));
        deckStep.position.set(0.15, -1.63, 0.72);
        const emberLight = new THREE.PointLight(0xf97316, 1.0, 8.5);
        emberLight.position.set(6.5, -1.25, -7.8);
        const emberCore = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfb923c }));
        emberCore.position.set(6.5, -1.56, -7.8);
        for (let s = 0; s < 8; s++) {
          const sa = (s / 8) * Math.PI * 2;
          const st = new THREE.Mesh(makeDisplacedRockGeo(0.14, s * 1.7), fieldRockMat);
          st.position.set(6.5 + Math.sin(sa) * 0.42, -1.60, -7.8 + Math.cos(sa) * 0.42);
          st.scale.set(1.1, 0.65, 1.0);
          groundGroup.add(st);
        }
        groundGroup.add(tent, tentGlow, deckStep, emberLight, emberCore);
      } else if (loc.id === 'mountain') {
        // Organic alpine pines around lower valley foothills
        const alpinePineMat = new THREE.MeshStandardMaterial({ color: 0x0b1a1d, roughness: 0.96 });
        const alpineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.95 });
        for (let i = 0; i < 22; i++) {
          const ang = (i / 22) * Math.PI * 2 + 0.2;
          const dist = 19 + (i % 4) * 5.2;
          const tx = Math.sin(ang) * dist, tz = -Math.cos(ang) * dist;
          if (Math.abs(tx + 7.5) < 4.5 && Math.abs(tz + 11) < 4.5) continue;
          const tree = buildRealisticPineTree(0.85 + (i % 3) * 0.22, true, alpinePineMat, alpineTrunkMat);
          tree.position.set(tx, -1.65, tz);
          tree.rotation.y = i * 0.9;
          groundGroup.add(tree);
        }
        // Displaced jagged granite boulders around the plateau perimeter
        const boulderMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockTex, bumpScale: 0.28, color: 0x475569, roughness: 0.94 });
        for (let b = 0; b < 16; b++) {
          const ba = (b / 16) * Math.PI * 2 + 0.4;
          const bd = 8.2 + (b % 3) * 3.8;
          const bx = Math.sin(ba) * bd, bz = -Math.cos(ba) * bd;
          if (Math.abs(bx + 7.5) < 4 && Math.abs(bz + 11) < 4) continue;
          const rock = new THREE.Mesh(makeDisplacedRockGeo(0.42 + (b % 3) * 0.26, b * 3.1), boulderMat);
          rock.position.set(bx, -1.52, bz);
          rock.scale.set(1.25, 0.72, 1.05);
          rock.rotation.set(b * 0.3, b * 0.9, 0);
          groundGroup.add(rock);
        }
        // Crisp faceted 3D Alpine peaks (2 overlapping rings + distant silhouette, zero blurry heightmap blobs)
        const buildAlpinePeak = (rad, h, seed, snowLine) => {
          const raw = new THREE.ConeGeometry(rad, h, 8, 4);
          const p = raw.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
            const t = (vy + h * 0.5) / h; // 0 bottom .. 1 tip
            if (t > 0.02 && t < 0.99) {
              const ang = Math.atan2(vz, vx);
              const n1 = Math.sin(ang * 3.0 + seed * 1.7 + t * 2.5);
              const n2 = Math.cos(ang * 5.0 - seed * 2.3);
              const scaleR = 1.0 + n1 * 0.24 + n2 * 0.14;
              p.setX(i, vx * scaleR);
              p.setZ(i, vz * scaleR);
              p.setY(i, vy + n1 * h * 0.06);
            }
          }
          const geo = raw.toNonIndexed();
          geo.computeVertexNormals();
          const gp = geo.attributes.position;
          const gn = geo.attributes.normal;
          const cols = new Float32Array(gp.count * 3);
          for (let i = 0; i < gp.count; i++) {
            const ny = gn.getY(i);
            const hNorm = (gp.getY(i) + h * 0.5) / h;
            const jitter = Math.sin(gp.getX(i) * 0.35 + seed) * 0.07;
            const isSnow = (hNorm + jitter > snowLine) && ny > 0.28;
            if (isSnow) {
              const sShade = 0.78 + 0.22 * Math.max(0, ny);
              cols[i * 3] = 0.44 * sShade;
              cols[i * 3 + 1] = 0.53 * sShade;
              cols[i * 3 + 2] = 0.68 * sShade;
            } else {
              const rShade = 0.65 + 0.35 * Math.max(0, hNorm);
              cols[i * 3] = 0.055 * rShade;
              cols[i * 3 + 1] = 0.072 * rShade;
              cols[i * 3 + 2] = 0.105 * rShade;
            }
          }
          geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          return geo;
        };
        const peakMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.04, flatShading: true });
        // Ring 1: Foothill granite crags
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + (i % 3) * 0.08;
          const dist = 56 + (i % 4) * 5.5;
          const rad = 14 + (i % 3) * 4.5;
          const h = 12 + (i % 5) * 2.8;
          const pk = new THREE.Mesh(buildAlpinePeak(rad, h, i * 1.9, 0.72), peakMat);
          pk.position.set(Math.sin(ang) * dist, -1.75 + h * 0.5, -Math.cos(ang) * dist);
          pk.rotation.y = i * 0.85;
          groundGroup.add(pk);
        }
        // Ring 2: Towering snow-capped Alpine peaks
        for (let i = 0; i < 26; i++) {
          const ang = (i / 26) * Math.PI * 2 + 0.14;
          const dist = 80 + (i % 3) * 9.0;
          const rad = 20 + (i % 4) * 5.5;
          const h = 23 + (i % 5) * 3.8;
          const pk = new THREE.Mesh(buildAlpinePeak(rad, h, i * 3.1 + 7.0, 0.56), peakMat);
          pk.position.set(Math.sin(ang) * dist, -1.85 + h * 0.5, -Math.cos(ang) * dist);
          pk.rotation.y = i * 1.3;
          groundGroup.add(pk);
        }
        // Ring 3: Distant faceted horizon silhouette
        const farPts = 96;
        const farGeo = new THREE.CylinderGeometry(168, 174, 34, farPts, 1, true);
        const fp = farGeo.attributes.position;
        for (let i = 0; i < fp.count; i++) {
          const fy = fp.getY(i);
          if (fy > 0) {
            const ang = Math.atan2(fp.getZ(i), fp.getX(i));
            const hPeak = (1.0 - Math.abs(Math.sin(ang * 7.0 + 0.5))) * 15.0 + (1.0 - Math.abs(Math.cos(ang * 13.0 - 1.1))) * 8.5 + Math.sin(ang * 23.0) * 3.0;
            fp.setY(i, -2.0 + hPeak);
          } else {
            fp.setY(i, -12.0);
          }
        }
        farGeo.computeVertexNormals();
        const farMtn = new THREE.Mesh(farGeo, new THREE.MeshStandardMaterial({ color: 0x070d1a, roughness: 0.98, flatShading: true, side: THREE.BackSide }));
        farMtn.position.y = 3.5;
        groundGroup.add(farMtn);

        // Soft ground-hugging valley mist
        const mistMat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
          vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'varying float vY; void main(){ float t = clamp((vY + 2.5) / 5.0, 0.0, 1.0); float a = pow(sin(t * 3.14159), 1.8) * 0.11; gl_FragColor = vec4(0.14, 0.21, 0.35, a); }'
        });
        const valleyMist = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 5.0, 40, 1, true), mistMat);
        valleyMist.position.y = -0.2;
        groundGroup.add(valleyMist);

        // Concrete observation pad under player's tripod with low safety bollards
        const padMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.90, metalness: 0.1 });
        const obsPad = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.95, 0.12, 16), padMat);
        obsPad.position.set(0.15, -1.56, -1.45);
        groundGroup.add(obsPad);
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2 + 0.3;
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
          bollard.position.set(0.15 + Math.sin(ba) * 2.65, -1.36, -1.45 + Math.cos(ba) * 2.65);
          const bLed = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
          bLed.position.set(bollard.position.x, -1.14, bollard.position.z);
          groundGroup.add(bollard, bLed);
        }

        // Detailed Mountain Observatory building (ribbed concrete base, rotating rail collar, paneled aluminum dome, arch slit ribs & shutter, interior scope)
        if (!window._obsDomeTex) {
          const dc = document.createElement('canvas'); dc.width = 512; dc.height = 256;
          const dg = dc.getContext('2d');
          dg.fillStyle = '#cbd5e1'; dg.fillRect(0, 0, 512, 256);
          dg.strokeStyle = 'rgba(30,41,59,0.34)'; dg.lineWidth = 2;
          for (let x = 0; x <= 512; x += 32) { dg.beginPath(); dg.moveTo(x, 0); dg.lineTo(x, 256); dg.stroke(); }
          for (let y = 0; y <= 256; y += 32) { dg.beginPath(); dg.moveTo(0, y); dg.lineTo(512, y); dg.stroke(); }
          dg.fillStyle = 'rgba(15,23,42,0.22)';
          for (let x = 4; x < 512; x += 32) {
            for (let y = 4; y < 256; y += 32) { dg.fillRect(x, y, 2, 2); dg.fillRect(x + 22, y, 2, 2); }
          }
          const dt = new THREE.CanvasTexture(dc);
          dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
          window._obsDomeTex = dt;
        }
        const obsBase = new THREE.Mesh(
          new THREE.CylinderGeometry(2.55, 2.75, 2.3, 28),
          new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.88 })
        );
        obsBase.position.set(-7.5, -0.55, -11.0);
        for (let p = 0; p < 12; p++) {
          const pa = (p / 12) * Math.PI * 2;
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.28, 0.16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }));
          pil.position.set(-7.5 + Math.sin(pa) * 2.60, -0.55, -11.0 + Math.cos(pa) * 2.60);
          pil.rotation.y = pa;
          groundGroup.add(pil);
        }
        const obsPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.95, 0.24, 28), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 }));
        obsPlinth.position.set(-7.5, -1.56, -11.0);
        const obsDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.42, 0.12), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 }));
        obsDoor.position.set(-5.65, -0.92, -9.25);
        obsDoor.rotation.y = Math.PI * 0.25;
        const obsDoorLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        obsDoorLed.position.set(-5.58, -0.14, -9.18);
        groundGroup.add(obsPlinth, obsDoor);

        const obsCollar = new THREE.Mesh(
          new THREE.CylinderGeometry(2.68, 2.68, 0.22, 32),
          new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 })
        );
        obsCollar.position.set(-7.5, 0.56, -11.0);
        for (let r = 0; r < 16; r++) {
          const ra = (r / 16) * Math.PI * 2;
          const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.10, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 }));
          roller.rotation.z = Math.PI / 2;
          roller.rotation.y = ra;
          roller.position.set(-7.5 + Math.sin(ra) * 2.68, 0.56, -11.0 + Math.cos(ra) * 2.68);
          groundGroup.add(roller);
        }
        const obsDome = new THREE.Mesh(
          new THREE.SphereGeometry(2.55, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
          new THREE.MeshStandardMaterial({ map: window._obsDomeTex, bumpMap: window._obsDomeTex, bumpScale: 0.015, color: 0xdbeafe, roughness: 0.44, metalness: 0.58 })
        );
        obsDome.position.set(-7.5, 0.62, -11.0);
        const obsSlit = new THREE.Mesh(
          new THREE.SphereGeometry(2.57, 14, 18, 1.20, 0.38, 0.12, 1.32),
          new THREE.MeshBasicMaterial({ color: 0x020617, side: THREE.DoubleSide })
        );
        obsSlit.position.set(-7.5, 0.62, -11.0);
        [-0.20, 0.20].forEach(dAng => {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.045, 8, 28, Math.PI * 0.45), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.78 }));
          arch.position.set(-7.5, 0.62, -11.0);
          arch.rotation.y = -0.18 + dAng;
          groundGroup.add(arch);
        });
        const obsScope = new THREE.Mesh(
          new THREE.CylinderGeometry(0.20, 0.22, 1.48, 16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.68 })
        );
        obsScope.position.set(-7.05, 1.90, -9.65);
        obsScope.rotation.x = 0.85;
        obsScope.rotation.z = -0.25;
        const obsScopeRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8 }));
        obsScopeRing.position.set(-6.85, 2.38, -9.15);
        obsScopeRing.rotation.x = 0.85;
        obsScopeRing.rotation.z = -0.25;
        groundGroup.add(obsScopeRing);
        const metMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 }));
        metMast.position.set(-3.8, 0.45, -12.5);
        const metBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        metBeacon.position.set(-3.8, 2.58, -12.5);
        const obsIntLight = new THREE.PointLight(0xef4444, 1.4, 7.0);
        obsIntLight.position.set(-6.9, 1.55, -9.6);
        const padRail = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.022, 6, 16), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }));
        padRail.rotation.x = Math.PI / 2;
        padRail.position.set(0.15, -1.16, -1.45);
        const obsWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.08), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        obsWin.position.set(-5.05, -0.35, -10.8);
        obsWin.rotation.y = Math.PI * 0.42;
        groundGroup.add(obsBase, obsCollar, obsDome, obsSlit, obsScope, obsDoorLed, obsWin, metMast, metBeacon, obsIntLight, padRail);
      } else if (loc.id === 'atacama') {
        // Atacama Desert ALMA Plateau: displaced red-ochre rocks + detailed ALMA 12m radio antennas
        const desertRockMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockTex, bumpScale: 0.30, color: 0x5c2d1d, roughness: 0.95 });
        for (let r = 0; r < 24; r++) {
          const ra = (r / 24) * Math.PI * 2;
          const rd = 6.5 + (r % 5) * 4.2;
          const rock = new THREE.Mesh(makeDisplacedRockGeo(0.32 + (r % 3) * 0.24, r * 2.7), desertRockMat);
          rock.position.set(Math.sin(ra) * rd, -1.52, -Math.cos(ra) * rd);
          rock.scale.set(1.35, 0.62, 1.12);
          rock.rotation.y = r * 1.1;
          groundGroup.add(rock);
        }
        const almaWhite = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.38, side: THREE.DoubleSide });
        const almaSteel = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.72 });
        [[-14, -22, 0.4], [12, -26, -0.3], [24, -15, -0.7], [-26, -10, 0.9]].forEach(([ax, az, rotY]) => {
          const antGrp = new THREE.Group();
          antGrp.position.set(ax, -1.65, az);
          antGrp.rotation.y = rotY;
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 2.2, 12), almaSteel);
          ped.position.y = 1.1;
          const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 0.85), almaSteel);
          yoke.position.y = 2.2;
          const dish = new THREE.Mesh(new THREE.SphereGeometry(2.15, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.38), almaWhite);
          dish.position.y = 2.95;
          dish.rotation.x = Math.PI * 0.72;
          const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.35, 8), almaSteel);
          feed.position.set(0, 3.65, 0.95);
          feed.rotation.x = 0.75;
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
          beacon.position.set(0, 4.35, 1.35);
          window._blinkBeacons.push(beacon);
          antGrp.add(ped, yoke, dish, feed, beacon);
          groundGroup.add(antGrp);
        });
      } else if (loc.id === 'arctic') {
        // Arctic Polar Station: jagged glacial icebergs, stilted research cabin, met mast, and animated GLSL Aurora Borealis
        const iceMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockTex, bumpScale: 0.18, color: 0x7dd3fc, roughness: 0.24, metalness: 0.15, transparent: true, opacity: 0.86 });
        for (let i = 0; i < 18; i++) {
          const ia = (i / 18) * Math.PI * 2 + 0.15;
          const idist = 11 + (i % 4) * 5.8;
          const berg = new THREE.Mesh(makeDisplacedRockGeo(1.0 + (i % 3) * 0.55, i * 4.1), iceMat);
          berg.position.set(Math.sin(ia) * idist, -0.75, -Math.cos(ia) * idist);
          berg.scale.set(1.15, 1.7 + (i % 3) * 0.5, 0.95);
          berg.rotation.y = i * 0.7;
          groundGroup.add(berg);
        }
        const stiltMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.7 });
        [[-9.9, -12.9], [-7.1, -12.9], [-9.9, -11.1], [-7.1, -11.1]].forEach(([sx, sz]) => {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 1.4, 8), stiltMat);
          stilt.position.set(sx, -1.0, sz);
          groundGroup.add(stilt);
        });
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.55, 2.2), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
        cabin.position.set(-8.5, -0.25, -12.0);
        const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.48, 0.08), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
        cabinWin.position.set(-8.5, -0.18, -10.88);
        const cabinAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 2.2, 6), stiltMat);
        cabinAnt.position.set(-7.3, 1.5, -12.4);
        const cabinLight = new THREE.PointLight(0xf59e0b, 1.35, 9.5);
        cabinLight.position.set(-8.5, -0.1, -10.1);
        const auroraMat = new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0.0 } },
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              float edge = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
              float vert = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.45);
              float wave = sin(vUv.x * 26.0 + uTime * 0.45) * 0.5 + 0.5;
              float ray = sin(vUv.x * 78.0 - uTime * 0.75 + wave * 3.0) * 0.5 + 0.5;
              float alpha = edge * vert * (0.28 + 0.72 * wave * ray) * 0.34;
              vec3 col = mix(vec3(0.08, 0.88, 0.52), vec3(0.54, 0.32, 0.92), smoothstep(0.35, 0.92, vUv.y));
              gl_FragColor = vec4(col, alpha);
            }
          `
        });
        window._arcticAuroraMat = auroraMat;
        const auroraArc = new THREE.Mesh(new THREE.CylinderGeometry(85, 85, 26, 48, 1, true, -1.0, 2.0), auroraMat);
        auroraArc.position.set(0, 17, 0);
        groundGroup.add(cabin, cabinWin, cabinAnt, cabinLight, auroraArc);
      }
      if (typeof updateTimeOfDayAtmosphere === 'function') updateTimeOfDayAtmosphere(true);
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

