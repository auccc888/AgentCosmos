    CELESTIAL_OBJECTS.forEach(obj => {
      const grp = new THREE.Group();
      const oc0 = getObjectCoords(obj);
      const pos = azAltToVec(oc0.az, oc0.alt, 170);
      grp.userData.objRef = obj;
      grp.position.copy(pos);

      if (obj.isCluster) {
        const cType = obj.clusterType || 'open';
        const cPos = [], cCol = [];
        const bPos = [], bCol = [];
        let cs = 9187 + (obj.id.charCodeAt(0) * 131);
        const crand = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };

        function makeClusterStarTex(haloStrength) {
          const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
          const g = cv.getContext('2d');
          const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
          gr.addColorStop(0, 'rgba(255,255,255,1)');
          gr.addColorStop(0.32, 'rgba(255,255,255,0.98)');
          gr.addColorStop(0.55, `rgba(215,235,255,${Math.min(1, haloStrength * 1.15)})`);
          gr.addColorStop(0.82, `rgba(147,197,253,${haloStrength * 0.28})`);
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, 64, 64);
          return new THREE.CanvasTexture(cv);
        }

        // Crisp star sprite texture (bright pinpoint core + natural blue/white/gold diffraction halo, NO blobs)
        function makeBrightStarSpriteTex(hexColor) {
          const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
          const g = cv.getContext('2d');
          const col = new THREE.Color(hexColor);
          const rgb = `${Math.round(col.r*255)},${Math.round(col.g*255)},${Math.round(col.b*255)}`;
          const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
          gr.addColorStop(0, 'rgba(255,255,255,1)');
          gr.addColorStop(0.16, 'rgba(255,255,255,0.98)');
          gr.addColorStop(0.34, `rgba(${rgb},0.68)`);
          gr.addColorStop(0.68, `rgba(${rgb},0.15)`);
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, 64, 64);
          // Delicate 4-point optical diffraction rays for bright stars
          g.strokeStyle = `rgba(${rgb},0.28)`;
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(8, 32); g.lineTo(56, 32);
          g.moveTo(32, 8); g.lineTo(32, 56);
          g.stroke();
          return new THREE.CanvasTexture(cv);
        }

        const rScale = cType === 'pleiades' ? 2.95 : cType === 'double' ? 2.25 : cType === 'globular' ? 1.32 : 1.62;

        if (cType === 'pleiades') {
          // Real Seven Sisters as crisp FOV-scaling Sprites (matches Stellarium, zero blurry clouds!)
          const blueStarTex = makeBrightStarSpriteTex(0x60a5fa);
          const sisters = [
            [-0.10, -0.06, 0.56, 1.00], // Alcyone
            [-0.52, -0.18, 0.44, 0.92], // Atlas
            [-0.53, -0.06, 0.34, 0.80], // Pleione
            [ 0.16, -0.14, 0.48, 0.94], // Merope
            [ 0.42,  0.04, 0.48, 0.94], // Electra
            [ 0.18,  0.24, 0.50, 0.95], // Maia
            [ 0.24,  0.42, 0.42, 0.88], // Taygeta
            [ 0.46,  0.22, 0.34, 0.78], // Celaeno
            [ 0.08,  0.34, 0.32, 0.76], // Asterope
            [-0.32,  0.05, 0.30, 0.74], // 26 Tau
            [ 0.14,  0.64, 0.36, 0.82]  // 18 Tau
          ];
          sisters.forEach(([sx, sy, sc, op]) => {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({
              map: blueStarTex, color: 0xe0f2fe, transparent: true, opacity: op,
              blending: THREE.AdditiveBlending, depthWrite: false, fog: false
            }));
            sp.position.set(sx * rScale, sy * rScale, (crand() - 0.5) * 0.05);
            sp.scale.set(sc, sc, 1);
            sp.frustumCulled = false;
            sp.userData.isPleiadesSister = true;
            sp.userData.baseScale = sc;
            grp.add(sp);
          });
          // 240 crisp member & field stars across the 2° Pleiades field
          for (let i = 0; i < 280; i++) {
            const rad = Math.pow(crand(), 0.85) * rScale * 1.15;
            const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
            const sx = rad * Math.sin(ph) * Math.cos(th);
            const sy = rad * Math.sin(ph) * Math.sin(th);
            const sz = rad * Math.cos(ph) * 0.35;
            const col = new THREE.Color(crand() > 0.28 ? 0xdbeafe : (crand() > 0.45 ? 0x93c5fd : 0xfef3c7));
            const br = 0.48 + crand() * 0.52;
            if (i < 22) {
              bPos.push(sx, sy, sz);
              bCol.push(col.r, col.g, col.b);
            } else {
              cPos.push(sx, sy, sz);
              cCol.push(col.r * br, col.g * br, col.b * br);
            }
          }
        } else if (cType === 'double') {
          // NGC 869 (richer upper-left) & NGC 884 (lower-right with warm orange-gold giants)
          const blueTex = makeBrightStarSpriteTex(0x93c5fd);
          const goldTex = makeBrightStarSpriteTex(0xfdba74);
          const lobes = [
            { ox: -0.62 * rScale, oy: 0.32 * rScale, count: 400, spread: 0.62 * rScale, pwr: 1.75 },
            { ox:  0.62 * rScale, oy: -0.32 * rScale, count: 320, spread: 0.68 * rScale, pwr: 1.55 }
          ];
          lobes.forEach((lb, lIdx) => {
            for (let i = 0; i < lb.count; i++) {
              const rad = Math.pow(crand(), lb.pwr) * lb.spread;
              const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
              const sx = lb.ox + rad * Math.sin(ph) * Math.cos(th);
              const sy = lb.oy + rad * Math.sin(ph) * Math.sin(th);
              const sz = rad * Math.cos(ph) * 0.35;
              const isWarm = crand() > (lIdx === 1 ? 0.72 : 0.85);
              if (i < 8) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                  map: isWarm ? goldTex : blueTex, color: 0xffffff, transparent: true, opacity: 0.95,
                  blending: THREE.AdditiveBlending, depthWrite: false, fog: false
                }));
                sp.position.set(sx, sy, sz);
                const sc = i < 2 ? 0.36 : 0.25;
                sp.scale.set(sc, sc, 1);
                sp.frustumCulled = false;
                grp.add(sp);
              }
              const col = new THREE.Color(isWarm ? (crand() > 0.5 ? 0xfdba74 : 0xfef08a) : (crand() > 0.4 ? 0xe0f2fe : 0xbfdbfe));
              const br = 0.50 + crand() * 0.50;
              if (i < 18) {
                bPos.push(sx, sy, sz);
                bCol.push(col.r, col.g, col.b);
              } else {
                cPos.push(sx, sy, sz);
                cCol.push(col.r * br, col.g * br, col.b * br);
              }
            }
          });
          for (let i = 0; i < 200; i++) {
            const fr = Math.sqrt(crand()) * rScale * 1.55;
            const fa = crand() * Math.PI * 2;
            const sx = Math.cos(fa) * fr;
            const sy = Math.sin(fa) * fr * 0.85;
            const sz = (crand() - 0.5) * 0.4;
            const col = new THREE.Color(crand() > 0.3 ? 0xe2e8f0 : 0xfde68a);
            const br = 0.40 + crand() * 0.55;
            cPos.push(sx, sy, sz);
            cCol.push(col.r * br, col.g * br, col.b * br);
          }
        } else if (cType === 'globular') {
          // M15: 1,350 crisp pinpoint stars + 14 bright core star Sprites so it never vanishes in the eyepiece
          const m15GoldTex = makeBrightStarSpriteTex(0xfde68a);
          const m15BlueTex = makeBrightStarSpriteTex(0xdbeafe);
          for (let k = 0; k < 14; k++) {
            const kr = Math.pow(crand(), 1.6) * rScale * 0.28;
            const kth = crand() * Math.PI * 2;
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({
              map: k % 3 === 0 ? m15BlueTex : m15GoldTex, color: 0xffffff, transparent: true, opacity: k < 4 ? 0.96 : 0.85,
              blending: THREE.AdditiveBlending, depthWrite: false, fog: false
            }));
            sp.position.set(kr * Math.cos(kth), kr * Math.sin(kth), 0);
            const sc = k < 3 ? 0.28 : 0.19;
            sp.scale.set(sc, sc, 1);
            sp.frustumCulled = false;
            grp.add(sp);
          }
          for (let i = 0; i < 1600; i++) {
            const pwr = i < 240 ? 1.8 : 2.55;
            const maxR = i < 240 ? rScale * 0.24 : rScale;
            const rad = Math.pow(crand(), pwr) * maxR;
            const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
            const sx = rad * Math.sin(ph) * Math.cos(th);
            const sy = rad * Math.sin(ph) * Math.sin(th);
            const sz = rad * Math.cos(ph) * 0.45;
            const col = new THREE.Color(crand() > 0.42 ? 0xfef3c7 : (crand() > 0.45 ? 0xfdba74 : 0xdbeafe));
            const br = 0.52 + crand() * 0.48;
            if (i < 32) {
              bPos.push(sx, sy, sz);
              bCol.push(col.r, col.g, col.b);
            } else {
              cPos.push(sx, sy, sz);
              cCol.push(col.r * br, col.g * br, col.b * br);
            }
          }
        } else {
          // M37: Rich open cluster of blue-white & warm gold/amber pinpoint stars + bright central warm giant
          const goldTex = makeBrightStarSpriteTex(0xfdba74);
          const cSp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: goldTex, color: 0xfef08a, transparent: true, opacity: 0.95,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false
          }));
          cSp.position.set(0.03 * rScale, -0.02 * rScale, 0);
          cSp.scale.set(0.36, 0.36, 1);
          cSp.frustumCulled = false;
          grp.add(cSp);
          const m37BlueTex = makeBrightStarSpriteTex(0xbfdbfe);
          for (let i = 0; i < 500; i++) {
            if (i < 10) {
              const kr = Math.pow(crand(), 1.4) * rScale * 0.72;
              const kth = crand() * Math.PI * 2;
              const sp = new THREE.Sprite(new THREE.SpriteMaterial({
                map: i % 3 === 0 ? goldTex : m37BlueTex, color: 0xffffff, transparent: true, opacity: 0.92,
                blending: THREE.AdditiveBlending, depthWrite: false, fog: false
              }));
              sp.position.set(kr * Math.cos(kth), kr * Math.sin(kth), 0);
              sp.scale.set(0.24, 0.24, 1);
              sp.frustumCulled = false;
              grp.add(sp);
            }
            const rad = Math.pow(crand(), 1.48) * rScale;
            const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
            const sx = rad * Math.sin(ph) * Math.cos(th);
            const sy = rad * Math.sin(ph) * Math.sin(th);
            const sz = rad * Math.cos(ph) * 0.35;
            const col = new THREE.Color(crand() > 0.42 ? 0xe0f2fe : (crand() > 0.45 ? 0xfef08a : 0xfdba74));
            const br = 0.48 + crand() * 0.52;
            if (i < 20) {
              bPos.push(sx, sy, sz);
              bCol.push(col.r, col.g, col.b);
            } else {
              cPos.push(sx, sy, sz);
              cCol.push(col.r * br, col.g * br, col.b * br);
            }
          }
        }

        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
        cGeo.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
        const cBasePx = cType === 'globular' ? 3.6 : 4.2;
        const cMat = new THREE.PointsMaterial({
          map: makeClusterStarTex(0.32), size: 0.3, vertexColors: true,
          transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        });
        const cPts = new THREE.Points(cGeo, cMat);
        cPts.frustumCulled = false;
        grp.userData.clusterMat = cMat;
        grp.userData.clusterBasePx = cBasePx;
        grp.add(cPts);

        if (bPos.length > 0) {
          const bGeo = new THREE.BufferGeometry();
          bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
          bGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCol, 3));
          const bBasePx = cType === 'globular' ? 6.2 : 8.0;
          const bMat = new THREE.PointsMaterial({
            map: makeClusterStarTex(0.58), size: 0.6, vertexColors: true,
            transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
          });
          const bPts = new THREE.Points(bGeo, bMat);
          bPts.frustumCulled = false;
          grp.userData.clusterBrightMat = bMat;
          grp.userData.clusterBrightBasePx = bBasePx;
          grp.add(bPts);
        }
      } else       if (obj.isNebula || obj.isGalaxy) {
        grp.lookAt(0, 0, 0);
        const sSize = obj.id === 'orion' ? obj.radius * 2.15 : (obj.isGalaxy ? obj.radius * 4.4 : obj.radius * 3.0);
        if (obj.isGalaxy) {
          if (obj.id === 'whirlpool') {
            const m51Mat = new THREE.ShaderMaterial({
              uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              fog: false,
              side: THREE.DoubleSide,
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                precision highp float;
                uniform float uTime;
                uniform float uVisScale;
                uniform float uColorMix;
                varying vec2 vUv;
                float hash21(vec2 p) {
                  p = fract(p * vec2(123.34, 456.21));
                  p += dot(p, p + 45.32);
                  return fract(p.x * p.y);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p), f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
                }
                float fbm(vec2 p) {
                  float v = 0.0, a = 0.5;
                  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
                  for (int i = 0; i < 5; i++) {
                    v += a * noise2(p);
                    p = rot * p * 2.04 + vec2(9.1, 4.7);
                    a *= 0.5;
                  }
                  return v;
                }
                void main() {
                  vec2 p = vUv * 2.0 - 1.0;
                  vec2 c = p - vec2(-0.04, -0.10);
                  vec2 d = vec2(c.x, c.y / 0.88);
                  float r = length(d);
                  vec2 warp = vec2(fbm(d * 5.2), fbm(d * 5.2 + vec2(3.1, 7.4))) - 0.5;
                  vec2 dw = d + warp * 0.075;
                  float rw = length(dw);
                  float ang = atan(dw.y, dw.x);

                  float core = exp(-r * 17.5) * 1.35 + exp(-r * 6.5) * 0.45;
                  float diskEnv = (1.0 - smoothstep(0.10, 0.76, r)) * exp(-r * 1.45);
                  float sp = 2.0 * ang - 6.8 * log(max(rw, 0.035));
                  float armMain = pow(0.5 + 0.5 * cos(sp), 2.3);
                  float armSub = pow(0.5 + 0.5 * cos(sp * 2.0 + 1.4 + fbm(dw * 10.0) * 1.6), 3.0) * 0.42;
                  float clouds = fbm(dw * 14.0);
                  float fine = noise2(dw * 42.0) * 0.6 + noise2(dw * 96.0) * 0.4;

                  float h2 = smoothstep(0.62, 0.90, armMain) * smoothstep(0.64, 0.90, fine) * smoothstep(0.11, 0.25, r) * (1.0 - smoothstep(0.48, 0.72, r));
                  float ob = smoothstep(0.68, 0.92, fine) * armMain * smoothstep(0.12, 0.30, r) * (1.0 - smoothstep(0.52, 0.74, r));

                  vec3 coreCol = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.98, 0.92), clamp(exp(-r * 10.0), 0.0, 1.0));
                  vec3 armCol = mix(vec3(0.92, 0.80, 0.68), vec3(0.45, 0.66, 1.0), smoothstep(0.10, 0.34, r));
                  armCol = mix(armCol, vec3(0.98, 0.34, 0.62), h2 * 0.75);

                  vec3 col = coreCol * core + armCol * diskEnv * (0.28 + 0.88 * (armMain * 0.78 + armSub * 0.32)) * (0.55 + 0.55 * clouds + 0.28 * fine);
                  col += vec3(0.65, 0.82, 1.0) * ob * 0.36;

                  // Dark dust lanes tracing inner edge of spiral arms
                  float dustArm = pow(0.5 + 0.5 * cos(sp + 0.85), 2.6);
                  float dust = smoothstep(0.08, 0.20, r) * (1.0 - smoothstep(0.46, 0.72, r)) * dustArm * smoothstep(0.36, 0.82, fbm(dw * 18.0));
                  col *= exp(-dust * vec3(1.3, 1.8, 2.2));

                  // Companion galaxy NGC 5195 at tip of upper arm + tidal bridge
                  vec2 compPos = p - vec2(0.14, 0.44);
                  float compR = length(vec2(compPos.x * 1.15, compPos.y * 0.92));
                  float compGlow = exp(-compR * 18.0) * 1.15 + exp(-compR * 6.8) * 0.38;
                  vec3 compCol = mix(vec3(0.95, 0.80, 0.60), vec3(1.0, 0.95, 0.85), clamp(exp(-compR * 12.0), 0.0, 1.0));
                  col += compCol * compGlow * (0.78 + 0.35 * fbm(compPos * 16.0));
                  // Luminous tidal bridge connecting M51 arm to NGC 5195
                  float bridgeDist = abs(p.x - (0.04 + (p.y - 0.16) * 0.35 + warp.x * 0.05));
                  float bridge = exp(-bridgeDist * 14.0) * smoothstep(0.06, 0.22, p.y) * (1.0 - smoothstep(0.34, 0.48, p.y));
                  col += vec3(0.75, 0.82, 1.0) * bridge * 0.26;

                  float vig = pow(1.0 - smoothstep(0.44, 0.96, length(p)), 1.8);
                  col *= vig;
                  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                  float lumaV = dot(col, vec3(0.25, 0.55, 0.20));
                  vec3 scotV = vec3(lumaV * 0.78, lumaV * 0.94, lumaV * 0.96);
                  col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                  gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
                }
              `
            });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m51Mat));
          } else if (obj.id === 'sombrero') {
            const m104Mat = new THREE.ShaderMaterial({
              uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              fog: false,
              side: THREE.DoubleSide,
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                precision highp float;
                uniform float uVisScale;
                uniform float uColorMix;
                varying vec2 vUv;
                float hash21(vec2 p) {
                  p = fract(p * vec2(123.34, 456.21));
                  p += dot(p, p + 45.32);
                  return fract(p.x * p.y);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p), f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
                }
                float fbm(vec2 p) {
                  float v = 0.0, a = 0.5;
                  for (int i = 0; i < 4; i++) {
                    v += a * noise2(p);
                    p = p * 2.08 + vec2(5.7, 3.3);
                    a *= 0.5;
                  }
                  return v;
                }
                void main() {
                  vec2 p = vUv * 2.0 - 1.0;
                  float a = -0.22;
                  vec2 pr = vec2(cos(a)*p.x - sin(a)*p.y, sin(a)*p.x + cos(a)*p.y);

                  // Massive luminous golden-white spheroidal bulge + pinpoint nucleus
                  float rBulge = length(vec2(pr.x * 1.15, pr.y * 1.85));
                  float bulge = exp(-rBulge * 14.0) * 1.35 + exp(-rBulge * 4.8) * 0.55 + exp(-rBulge * 2.1) * 0.16;

                  // Razor-sharp edge-on stellar disk
                  float rDisk = length(vec2(pr.x * 1.05, pr.y * 7.8));
                  float disk = exp(-rDisk * 2.4) * (1.0 - smoothstep(0.55, 0.92, abs(pr.x))) * 0.72;

                  vec3 bulgeCol = mix(vec3(0.95, 0.80, 0.58), vec3(1.0, 0.97, 0.90), clamp(exp(-rBulge * 8.0), 0.0, 1.0));
                  vec3 diskCol = vec3(0.84, 0.88, 1.0);
                  vec3 col = bulgeCol * bulge + diskCol * disk * (0.85 + 0.25 * fbm(pr * 18.0));

                  // Iconic Sombrero dark equatorial dust lane slicing cleanly across near side
                  vec2 dRing = vec2(pr.x / 0.84, (pr.y + 0.025) / 0.088);
                  float ringDist = abs(length(dRing) - 0.88);
                  float nearArc = smoothstep(-0.02, 0.04, -pr.y + 0.01);
                  float dustTex = 0.75 + 0.45 * fbm(vec2(pr.x * 22.0, pr.y * 44.0));
                  float dustMask = exp(-ringDist * 14.5) * nearArc * (1.0 - smoothstep(0.68, 0.86, abs(pr.x))) * dustTex;
                  col *= exp(-dustMask * vec3(2.8, 3.2, 3.6));

                  float vig = pow(1.0 - smoothstep(0.45, 0.96, length(p)), 1.8);
                  col *= vig;
                  float lumaV = dot(col, vec3(0.25, 0.55, 0.20));
                  vec3 scotV = vec3(lumaV * 0.80, lumaV * 0.94, lumaV * 0.96);
                  col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                  gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
                }
              `
            });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m104Mat));
          } else {
            // 16K-grade M31 Andromeda matching real astrophotography: compact creamy-gold core, warm amber-brown dust lanes, silky lavender-blue outer arms
          const m31Mat = new THREE.ShaderMaterial({
            uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
            side: THREE.DoubleSide,
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              precision highp float;
              uniform float uVisScale;
              uniform float uColorMix;
              varying vec2 vUv;

              float hash21(vec2 p) {
                p = fract(p * vec2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return fract(p.x * p.y);
              }
              float noise2(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
              }
              float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
                for (int i = 0; i < 5; i++) {
                  v += a * noise2(p);
                  p = rot * p * 2.05 + vec2(11.3, 7.1);
                  a *= 0.5;
                }
                return v;
              }
              vec2 rot2(vec2 p, float a) {
                float c = cos(a), s = sin(a);
                return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
              }

              void main() {
                vec2 p = vUv * 2.0 - 1.0;
                vec2 pr = rot2(p, 0.54);
                vec2 d = vec2(pr.x, pr.y / 0.25);
                float r = length(d);

                vec2 warp = vec2(fbm(d * 4.8), fbm(d * 4.8 + vec2(5.2, 1.3))) - 0.5;
                vec2 dw = d + warp * 0.085;
                float rw = length(dw);
                float angw = atan(dw.y, dw.x);

                // Compact pinpoint creamy-gold nucleus + warm inner bulge
                float core = exp(-r * 24.0) * 1.15 + exp(-r * 7.8) * 0.42 + exp(-r * 2.75) * 0.16;
                float diskEnv = (1.0 - smoothstep(0.08, 0.98, r)) * exp(-r * 1.48);

                // Multi-ring logarithmic spiral structure + fine OB star-cloud filaments
                float spiralPhase = 2.0 * angw - 10.4 * log(max(rw, 0.028));
                float armMain = pow(0.5 + 0.5 * cos(spiralPhase), 2.4);
                float armSub = pow(0.5 + 0.5 * cos(spiralPhase * 2.0 + 1.2 + fbm(dw * 12.0) * 1.5), 3.0) * 0.48;
                float armDensity = clamp(armMain * 0.76 + armSub * 0.38, 0.0, 1.0);
                float armClouds = fbm(dw * 15.0);
                float fineClouds = noise2(dw * 48.0) * 0.58 + noise2(dw * 110.0) * 0.42;

                // Fine stellar grain & OB association knots along outer blue arms
                float grain1 = pow(hash21(floor(d * 360.0)), 11.0);
                float grain2 = pow(hash21(floor(d * 720.0)), 13.0);
                float starGrain = (grain1 * 0.55 + grain2 * 0.45) * diskEnv * (0.38 + 0.62 * armDensity);
                float obKnots = smoothstep(0.72, 0.94, fineClouds) * armMain * smoothstep(0.22, 0.40, r) * (1.0 - smoothstep(0.62, 0.90, r));
                float h2Mask = smoothstep(0.64, 0.90, armMain) * smoothstep(0.66, 0.89, fineClouds) * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.54, 0.86, r));

                // Creamy-gold nucleus -> warm amber inner bulge -> sapphire-blue outer spiral arms + pink H-II knots
                vec3 bulgeCol = mix(vec3(0.95, 0.84, 0.68), vec3(1.0, 0.97, 0.90), clamp(exp(-r * 9.0), 0.0, 1.0));
                vec3 diskCol = mix(vec3(0.88, 0.76, 0.62), vec3(0.42, 0.56, 0.98), smoothstep(0.12, 0.44, r));
                vec3 armCol = mix(diskCol, vec3(0.46, 0.58, 1.0), 0.62 * armMain * smoothstep(0.15, 0.55, r));
                armCol = mix(armCol, vec3(0.96, 0.38, 0.64), h2Mask * 0.48);

                float armLight = diskEnv * (0.38 + 0.78 * armDensity) * (0.56 + 0.52 * armClouds + 0.28 * fineClouds);
                vec3 galLight = bulgeCol * core + armCol * (armLight + starGrain * 0.48) + vec3(0.60, 0.76, 1.0) * obKnots * 0.32;

                // High-contrast dark sepia dust lanes slicing across the near side of the disk
                float dustPhase = spiralPhase + 0.95;
                float dustArm = pow(0.5 + 0.5 * cos(dustPhase), 2.5);
                float dustFil = fbm(dw * 20.0 + vec2(3.7, 9.2));
                float dustFine = noise2(dw * 56.0 + warp * 4.2);
                float dustRing = smoothstep(0.08, 0.19, r) * (1.0 - smoothstep(0.48, 0.86, r));
                float nearSide = smoothstep(-0.24, 0.26, d.y);
                float dustDepth = dustRing * (0.38 + 0.62 * nearSide) * (dustArm * 0.68 + 0.32) * smoothstep(0.32, 0.82, dustFil * 0.66 + dustFine * 0.34);
                galLight *= exp(-dustDepth * vec3(1.45, 1.95, 2.45));

                // M32 (crisp compact satellite above-left of core) & M110 (soft oval below-left)
                vec2 m32p = pr - vec2(-0.06, 0.14);
                vec2 m32r = rot2(m32p, 0.20);
                float m32d = length(vec2(m32r.x, m32r.y / 0.86));
                galLight += vec3(1.0, 0.93, 0.82) * (exp(-m32d * 52.0) * 0.95 + exp(-m32d * 20.0) * 0.22);

                vec2 m110p = pr - vec2(-0.24, -0.22);
                vec2 m110r = rot2(m110p, -0.56);
                float m110d = length(vec2(m110r.x, m110r.y / 0.52));
                galLight += vec3(0.84, 0.88, 1.0) * (exp(-m110d * 24.0) * 0.60 + exp(-m110d * 10.5) * 0.18);

                float vig = pow(1.0 - smoothstep(0.42, 0.95, length(p)), 1.8);
                galLight *= vig;
                float lumaV = dot(galLight, vec3(0.25, 0.55, 0.20));
                vec3 scotV = vec3(lumaV * 0.80, lumaV * 0.94, lumaV * 0.96);
                galLight = mix(scotV, galLight, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                float alpha = clamp(max(galLight.r, max(galLight.g, galLight.b)), 0.0, 1.0) * vig;
                float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                gl_FragColor = vec4(max(vec3(0.0), galLight * alpha + dither * vig), 1.0);
              }
            `
          });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m31Mat));
          }
        } else {
          if (obj.id === 'ring_neb') {
            const m57Mat = new THREE.ShaderMaterial({
              uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              fog: false,
              side: THREE.DoubleSide,
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                precision highp float;
                uniform float uVisScale;
                uniform float uColorMix;
                varying vec2 vUv;
                float hash21(vec2 p) {
                  p = fract(p * vec2(127.1, 311.7));
                  p += dot(p, p + 34.5);
                  return fract(p.x * p.y);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p), f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
                }
                float fbm(vec2 p) {
                  float v = 0.0, a = 0.5;
                  for (int i = 0; i < 4; i++) {
                    v += a * noise2(p);
                    p = p * 2.1 + vec2(4.1, 8.3);
                    a *= 0.5;
                  }
                  return v;
                }
                void main() {
                  vec2 p = vUv * 2.0 - 1.0;
                  float a = 0.45;
                  vec2 pr = vec2(cos(a)*p.x - sin(a)*p.y, sin(a)*p.x + cos(a)*p.y);
                  vec2 e = vec2(pr.x / 0.58, pr.y / 0.42);
                  float r = length(e);
                  float ang = atan(e.y, e.x);
                  float knots = 0.80 + 0.38 * fbm(vec2(cos(ang)*6.0, sin(ang)*6.0) + e * 4.5);

                  // O-III cyan-blue inner cavity + emerald-teal shell + golden-amber & crimson H-alpha outer rim
                  float innerGlow = (1.0 - smoothstep(0.0, 0.72, r)) * 0.45;
                  float tealRing = exp(-pow((r - 0.62) / 0.16, 2.0)) * 0.95;
                  float goldRing = exp(-pow((r - 0.74) / 0.12, 2.0)) * 0.72;
                  float redRim = exp(-pow((r - 0.86) / 0.11, 2.0)) * 1.15;

                  vec3 col = vec3(0.18, 0.55, 0.92) * innerGlow
                           + vec3(0.22, 0.86, 0.78) * tealRing * knots
                           + vec3(0.95, 0.70, 0.25) * goldRing * knots
                           + vec3(0.96, 0.22, 0.36) * redRim * knots;

                  // Faint outer halo + crisp central white dwarf star
                  col += vec3(0.45, 0.18, 0.32) * exp(-pow((r - 1.05) / 0.22, 2.0)) * 0.22;
                  float dStar = length(pr);
                  col += vec3(0.85, 0.95, 1.0) * (exp(-dStar * dStar / 0.00028) * 1.35 + exp(-dStar * 42.0) * 0.35);

                  float vig = pow(1.0 - smoothstep(0.48, 0.96, length(p)), 1.8);
                  col *= vig;
                  float lumaV = dot(col, vec3(0.25, 0.55, 0.20));
                  vec3 scotV = vec3(lumaV * 0.72, lumaV * 0.96, lumaV * 0.90);
                  col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                  gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
                }
              `
            });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m57Mat));
          } else if (obj.id === 'crab') {
            const m1Mat = new THREE.ShaderMaterial({
              uniforms: { uTime: { value: 0.0 }, uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              fog: false,
              side: THREE.DoubleSide,
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                precision highp float;
                uniform float uTime;
                uniform float uVisScale;
                uniform float uColorMix;
                varying vec2 vUv;
                float hash21(vec2 p) {
                  p = fract(p * vec2(127.1, 311.7));
                  p += dot(p, p + 34.5);
                  return fract(p.x * p.y);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p), f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
                }
                float fbm(vec2 p) {
                  float v = 0.0, a = 0.5;
                  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
                  for (int i = 0; i < 5; i++) {
                    v += a * noise2(p);
                    p = rot * p * 2.06 + vec2(3.7, 9.1);
                    a *= 0.5;
                  }
                  return v;
                }
                void main() {
                  vec2 p = vUv * 2.0 - 1.0;
                  float a = 0.62;
                  vec2 pr = vec2(cos(a)*p.x - sin(a)*p.y, sin(a)*p.x + cos(a)*p.y);
                  vec2 d = vec2(pr.x / 0.72, pr.y / 0.50);
                  float r = length(d);

                  vec2 w = vec2(fbm(d * 4.5), fbm(d * 4.5 + vec2(5.1, 2.3))) - 0.5;
                  vec2 dw = d + w * 0.24;
                  float env = exp(-length(dw) * 2.15) * (1.0 - smoothstep(0.70, 1.15, r));

                  // Tangled supernova filament cage (ridge-noise web, NaN-safe)
                  float f1 = max(0.0, 1.0 - abs(noise2(dw * 9.5) * 2.0 - 1.0));
                  float f2 = max(0.0, 1.0 - abs(noise2(dw * 18.0 + w * 2.5) * 2.0 - 1.0));
                  float f1c = f1 * f1 * f1;
                  float f2c = f2 * f2 * f2 * f2;
                  float filaments = f1c * 0.95 + f2c * 0.75;

                  // Sapphire-cyan synchrotron pulsar wind core (controlled exposure so 600x+ zoom stays crisp)
                  float synch = exp(-length(d) * 3.1) * (0.55 + 0.35 * fbm(d * 7.0));
                  vec3 col = vec3(0.28, 0.65, 0.98) * synch * 0.58
                           + mix(vec3(0.96, 0.26, 0.34), vec3(0.98, 0.58, 0.22), f2) * filaments * env * 1.28;

                  // Central Crab Pulsar (sharp blinking neutron star + relativistic jets + synchrotron torus)
                  float dp = length(pr);
                  float s1 = 0.5 + 0.5 * sin(uTime * 19.0);
                  float s2 = 0.5 + 0.5 * sin(uTime * 19.0 - 1.35);
                  float pMain = s1 * s1 * s1 * s1 * s1 * s1;
                  float pInter = 0.45 * s2 * s2 * s2 * s2 * s2 * s2 * s2 * s2;
                  float pulse = 0.22 + 0.95 * (pMain + pInter);
                  float jetAxis = exp(-abs(pr.x) * 65.0) * exp(-abs(pr.y) * 7.5) * (0.65 + 0.35 * sin(uTime * 6.0));
                  float tDiff = (dp - 0.095) * 34.0;
                  float torusRing = exp(-(tDiff * tDiff)) * 0.24 * (0.7 + 0.3 * sin(uTime * 4.5));
                  col += vec3(0.82, 0.96, 1.0) * (exp(-dp * dp / 0.00008) * 1.25 * pulse + exp(-dp * 58.0) * 0.28 * pulse);
                  col += vec3(0.38, 0.82, 1.0) * (jetAxis * 0.42 + torusRing);
                  col = col / (1.0 + col * 0.45);

                  float vBase = max(0.0, 1.0 - smoothstep(0.44, 0.96, length(p)));
                  float vig = vBase * vBase;
                  col *= vig;
                  float lumaV = dot(col, vec3(0.25, 0.55, 0.20));
                  vec3 scotV = vec3(lumaV * 0.75, lumaV * 0.95, lumaV * 0.90);
                  col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                  gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
                }
              `
            });
            window._m1NebulaMat = m1Mat;
            const m1Mesh = new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m1Mat);
            m1Mesh.frustumCulled = false;
            m1Mesh.renderOrder = 2;
            grp.add(m1Mesh);
          } else if (obj.id === 'horsehead') {
            const ic434Mat = new THREE.ShaderMaterial({
              uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
              fog: false,
              side: THREE.DoubleSide,
              vertexShader: `
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `,
              fragmentShader: `
                precision highp float;
                uniform float uVisScale;
                uniform float uColorMix;
                varying vec2 vUv;
                float hash21(vec2 p) {
                  p = fract(p * vec2(127.1, 311.7));
                  p += dot(p, p + 34.5);
                  return fract(p.x * p.y);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p), f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
                }
                float fbm(vec2 p) {
                  float v = 0.0, a = 0.5;
                  for (int i = 0; i < 6; i++) {
                    v += a * noise2(p);
                    p = p * 2.04 + vec2(8.1, 2.7);
                    a *= 0.5;
                  }
                  return v;
                }
                float ridged(vec2 p) {
                  float v = 0.0, a = 0.5;
                  for (int i = 0; i < 5; i++) {
                    float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
                    v += a * n * n;
                    p = p * 2.07 + vec2(5.3, 9.1);
                    a *= 0.5;
                  }
                  return v;
                }
                float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
                  vec2 pa = p - a, ba = b - a;
                  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
                  return length(pa - ba * h) - mix(ra, rb, h);
                }
                float smin(float a, float b, float k) {
                  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
                  return mix(b, a, h) - k * h * (1.0 - h);
                }
                float starLayer(vec2 p, float scale, float thresh, float szScale) {
                  vec2 gp = p * scale;
                  vec2 ip = floor(gp), fp = fract(gp);
                  vec2 jit = vec2(0.15 + 0.70 * hash21(ip), 0.15 + 0.70 * hash21(ip + vec2(17.3, 31.7)));
                  float ds = length(fp - jit);
                  float isS = step(thresh, hash21(ip + vec2(5.1, 9.4)));
                  float sz = (0.025 + 0.044 * hash21(ip + vec2(23.0, 41.0))) * szScale;
                  return isS * exp(-(ds * ds) / (sz * sz)) * (0.35 + 0.75 * hash21(ip + vec2(71.0, 13.0)));
                }
                void main() {
                  // Expanded canvas coordinates so outer nebulosity fades smoothly into empty space with NO box or circle cutoff
                  vec2 rawP = vUv * 2.0 - 1.0;
                  vec2 p = rawP * 1.42;
                  vec2 w = vec2(fbm(p * 2.4), fbm(p * 2.4 + vec2(4.4, 7.2))) - 0.5;
                  vec2 wf = vec2(fbm(p * 8.5 + w * 1.4), fbm(p * 8.5 + vec2(6.2, 1.9) + w * 1.4)) - 0.5;
                  vec2 ph = p + w * 0.12 + wf * 0.025;

                  // 1. Soft volumetric IC 434 H-alpha curtain (wispy transition, no hard hill edge)
                  float hump = 0.07 * exp(-pow((p.x + 0.22) / 0.26, 2.0));
                  float ridgeY = -0.10 - 0.16 * p.x + hump + w.x * 0.14 + wf.x * 0.04;
                  float leftCut = smoothstep(-1.05, -0.22, p.x);
                  float cloudWisps = (fbm(ph * 4.5) - 0.5) * 0.18;
                  float aboveRidge = smoothstep(-0.24, 0.26, (p.y - ridgeY) + cloudWisps) * leftCut;

                  float bandD = (p.y - ridgeY) / (0.42 + 0.22 * exp(-pow((p.x - 0.12) / 0.50, 2.0)));
                  float bandFade = exp(-pow(max(0.0, bandD), 1.38)) * exp(-pow((p.x - 0.04) * 0.56, 2.0));
                  // Upper-left ionized pillar rising above Alnitak (like in 86682.jpg)
                  float plume = exp(-pow((p.x + 0.34 + (p.y - 0.18) * 0.34) / 0.16, 2.0))
                              * smoothstep(-0.04, 0.14, p.y - ridgeY)
                              * exp(-pow(max(0.0, p.y - 0.24), 2.0) * 3.0);
                  float curtains = 0.72 + 0.36 * fbm(vec2(ph.x * 20.0 + w.x * 2.2, ph.y * 4.2));
                  float gasTex = (0.48 + 0.40 * fbm(vec2(ph.x * 6.8, ph.y * 4.8)) + 0.20 * ridged(vec2(ph.x * 14.0 + w.x * 2.0, ph.y * 6.0))) * curtains;
                  float icInt = (bandFade * 0.96 + plume * 0.78) * aboveRidge * gasTex;

                  vec3 col = vec3(0.95, 0.13 + 0.11 * clamp(p.y + 0.2, 0.0, 1.0), 0.22 + 0.10 * clamp(p.y + 0.2, 0.0, 1.0)) * icInt;
                  float frontGlow = exp(-pow((p.y - ridgeY - 0.025) / 0.055, 2.0)) * exp(-pow((p.x - 0.08) * 0.68, 2.0)) * leftCut * (0.30 + 0.26 * fbm(ph * 11.0));
                  col += vec3(1.0, 0.44, 0.48) * frontGlow;

                  // Soft background stars placed BEFORE dark dust walls
                  float s1 = starLayer(p, 20.0, 0.64, 1.00);
                  float s2 = starLayer(p + vec2(0.37, 0.81), 38.0, 0.68, 0.82) * 0.72;
                  float s3 = starLayer(p + vec2(1.13, 0.29), 66.0, 0.72, 0.65) * 0.46;
                  float sTemp = hash21(floor(p * 20.0) + vec2(3.0, 8.0));
                  col += (s1 * vec3(0.86 + 0.14 * sTemp, 0.88 + 0.06 * sTemp, 1.0 - 0.22 * sTemp) + (s2 + s3) * vec3(0.92, 0.90, 0.96)) * exp(-dot(rawP, rawP) * 0.95);

                  // 2. Soft smoky LDN 1630 dust wall + slate-blue reflection gap around Alnitak
                  float belowRidge = 1.0 - aboveRidge * 0.92;
                  float dustCloud = fbm(ph * 4.2 + vec2(1.2, 3.4));
                  col *= (1.0 - belowRidge * (0.64 + 0.22 * dustCloud));
                  float ldnGlow = belowRidge * (0.18 * dustCloud + 0.05) * exp(-pow(p.x * 0.54, 2.0)) * exp(-pow((p.y + 0.28) * 1.10, 2.0));
                  float blueGap = exp(-pow((p.x + 0.56) / 0.28, 2.0)) * exp(-pow((p.y - 0.08) / 0.24, 2.0));
                  col += vec3(0.46, 0.32, 0.25) * ldnGlow + vec3(0.14, 0.34, 0.58) * blueGap * (0.28 + 0.26 * dustCloud);

                  // 3. Barnard 33 Horsehead silhouette (smoky, sculpted, taller, zero background stars bleeding through)
                  vec2 hp = p - vec2(0.02, -0.11);
                  float dWall  = p.y - ridgeY;
                  float dNeck1 = sdSeg(hp, vec2(0.022, -0.055), vec2(0.028, 0.062), 0.046, 0.033);
                  float dNeck2 = sdSeg(hp, vec2(0.028,  0.062), vec2(0.008, 0.148), 0.033, 0.024);
                  float dHead  = sdSeg(hp, vec2(0.008,  0.148), vec2(-0.020, 0.152), 0.024, 0.019);
                  float dJaw   = sdSeg(hp, vec2(-0.008, 0.125), vec2(-0.034, 0.106), 0.018, 0.013);
                  float dSnout = sdSeg(hp, vec2(-0.016, 0.148), vec2(-0.078, 0.095), 0.020, 0.010);
                  float dCrown = sdSeg(hp, vec2(0.005,  0.160), vec2(0.016, 0.188), 0.011, 0.004);
                  float dh = smin(dWall, dNeck1, 0.028);
                  dh = smin(dh, dNeck2, 0.019);
                  dh = smin(dh, dHead,  0.014);
                  dh = smin(dh, dJaw,   0.010);
                  dh = smin(dh, dSnout, 0.012);
                  dh = smin(dh, dCrown, 0.008);
                  float dhDust = dh + (fbm(p * 18.0) - 0.5) * 0.018 + (fbm(p * 44.0) - 0.5) * 0.008;
                  float hhMask = 1.0 - smoothstep(-0.004, 0.015, dhDust);
                  col *= (1.0 - hhMask * 0.992);
                  // Soft glowing crimson-peach rim only on top/snout edge
                  float hhRim = exp(-pow((dhDust - 0.005) / 0.008, 2.0)) * clamp((hp.y - 0.03) / 0.09, 0.0, 1.0) * 0.34;
                  col += vec3(1.0, 0.54, 0.44) * hhRim;
                  // Subtle warm dusty scattering on base of neck (like in 86682.jpg)
                  float baseDust = hhMask * exp(-pow((hp.y + 0.02) / 0.07, 2.0)) * clamp(fbm(hp * 22.0), 0.0, 1.0);
                  col += vec3(0.16, 0.10, 0.08) * baseDust;

                  // 4. Flame Nebula (NGC 2024) at (-0.58, -0.34): soft golden-peach emission cloud with natural Cartesian dust filaments
                  vec2 fp = p - vec2(-0.58, -0.34);
                  float rf = length(fp);
                  float flameOuter = exp(-rf * 2.4) * (0.44 + 0.56 * fbm(fp * 4.8 + w * 1.1));
                  float flameInner = exp(-rf * 4.4) * (0.50 + 0.55 * fbm(fp * 8.5 + wf * 1.2));
                  vec2 fwp = fp + (vec2(fbm(fp * 6.5), fbm(fp * 6.5 + vec2(3.7, 9.1))) - 0.5) * 0.075;
                  float mainRift = exp(-pow((fwp.x + 0.028 * sin(fwp.y * 14.0)) / 0.026, 2.0)) * exp(-abs(fwp.y) * 5.2);
                  float sideBranch = exp(-pow((fwp.y - 0.45 * fwp.x - 0.02 * sin(fwp.x * 18.0)) / 0.022, 2.0)) * exp(-rf * 5.5);
                  float dustFil = smoothstep(0.42, 0.78, fbm(vec2(fwp.x * 16.0, fwp.y * 6.5) + w * 1.4)) * exp(-rf * 4.2);
                  float flameOcc = 1.0 - clamp(mainRift * 0.68 + sideBranch * 0.52 + dustFil * 0.36, 0.0, 0.82);
                  col += (vec3(0.92, 0.66, 0.44) * flameOuter * 0.52 + vec3(1.0, 0.62, 0.28) * flameInner * 1.05) * flameOcc;

                  // 5. NGC 2023 bright cyan-blue-white reflection nebula
                  vec2 np2 = p - vec2(-0.16, -0.28);
                  float rn = length(np2);
                  float ngcGlow = exp(-rn * 6.0) * (0.50 + 0.65 * fbm(np2 * 13.0 + w * 1.5));
                  col += vec3(0.40, 0.76, 1.0) * ngcGlow * 1.18;
                  col += vec3(0.88, 0.95, 1.0) * exp(-rn * rn / 0.00024);

                  // Dark smoky pocket right of NGC 2023
                  vec2 kp = p - vec2(-0.03, -0.26) + w * 0.06;
                  float rk = length(vec2(kp.x * 0.9, kp.y * 1.4));
                  col *= (1.0 - 0.65 * exp(-rk * rk * 85.0) * (0.5 + 0.6 * fbm(kp * 12.0)));

                  // 6. Alnitak (Zeta Orionis) at (-0.48, +0.08)
                  vec2 ap = p - vec2(-0.48, 0.08);
                  float ra = length(ap);
                  float alnitakHalo = exp(-ra * 7.0) * 0.46 + exp(-ra * ra / 0.00024) * 1.28;
                  vec2 apRot = vec2(ap.x * 0.707 - ap.y * 0.707, ap.x * 0.707 + ap.y * 0.707);
                  float spA = (exp(-abs(ap.y) * 150.0) * exp(-abs(ap.x) * 12.0) + exp(-abs(ap.x) * 150.0) * exp(-abs(ap.y) * 12.0)) * 0.36
                            + (exp(-abs(apRot.y) * 170.0) * exp(-abs(apRot.x) * 15.0) + exp(-abs(apRot.x) * 170.0) * exp(-abs(apRot.y) * 15.0)) * 0.24;
                  col += vec3(0.50, 0.80, 1.0) * alnitakHalo + vec3(0.72, 0.88, 1.0) * spA;

                  // 7. Sigma Orionis cluster above IC 434
                  vec2 sp2 = p - vec2(0.14, 0.54);
                  float rs = length(sp2);
                  float sigHalo = exp(-rs * 7.5) * 0.52 + exp(-rs * rs / 0.00028) * 1.32;
                  col += vec3(0.56, 0.84, 1.0) * sigHalo;

                  // Smooth radial fade far from center -> zero hard circle or square boundary!
                  float rEdge = length(rawP);
                  float vig = pow(1.0 - smoothstep(0.52, 0.98, rEdge), 1.6);
                  col *= vig;
                  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                  float lumaV = dot(col, vec3(0.25, 0.55, 0.20));
                  vec3 scotV = vec3(lumaV * 0.72, lumaV * 0.94, lumaV * 0.92);
                  col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;
                  gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
                }
              `
            });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize * 2.2, sSize * 2.2), ic434Mat));
          } else {
            // 16K-grade procedural GPU shader for Orion Nebula (M42 + M43 + Fish Mouth + Trapezium + H-alpha/O-III wings)
          const m42Mat = new THREE.ShaderMaterial({
            uniforms: { uVisScale: { value: 1.0 }, uColorMix: { value: 1.0 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
            side: THREE.DoubleSide,
            vertexShader: `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              precision highp float;
              uniform float uVisScale;
              uniform float uColorMix;
              varying vec2 vUv;

              float hash21(vec2 p) {
                p = fract(p * vec2(127.1, 311.7));
                p += dot(p, p + 34.5);
                return fract(p.x * p.y);
              }
              float noise2(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(
                  mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                  mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
                  f.y
                );
              }
              float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
                for (int i = 0; i < 7; i++) {
                  v += a * noise2(p);
                  p = rot * p * 2.06 + vec2(7.3, 13.1);
                  a *= 0.5;
                }
                return v;
              }
              float ridged(vec2 p) {
                float v = 0.0, a = 0.55;
                mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
                for (int i = 0; i < 5; i++) {
                  float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
                  v += a * (n * n);
                  p = rot * p * 2.15 + vec2(3.7, 9.2);
                  a *= 0.5;
                }
                return v;
              }
              float starDot(vec2 p, vec2 c, float rad, float spikeStr) {
                float d = length(p - c);
                float core = exp(-d * d / (rad * rad));
                float halo = exp(-d / (rad * 4.2)) * 0.32;
                float spike = (exp(-abs(p.x - c.x) * 320.0) * exp(-abs(p.y - c.y) * 24.0) +
                               exp(-abs(p.y - c.y) * 320.0) * exp(-abs(p.x - c.x) * 24.0)) * spikeStr;
                return core + halo + spike;
              }

              void main() {
                vec2 p = vUv * 2.0 - 1.0;
                vec2 center = vec2(-0.08, 0.08);
                vec2 q = p - center;
                float r = length(q);
                float ang = atan(q.y, q.x);

                vec2 warp1 = vec2(fbm(q * 3.2 + vec2(1.2, 4.1)), fbm(q * 3.2 + vec2(6.3, 2.7))) - 0.5;
                vec2 warp2 = vec2(fbm(q * 7.6 + warp1 * 1.9), fbm(q * 7.6 + warp1 * 1.9 + vec2(4.4, 8.1))) - 0.5;
                vec2 qw = q + warp1 * 0.17 + warp2 * 0.065;

                // Sweeping radial & curtain-like filaments matching Hubble 87834.jpg
                float wingAngle = cos(ang - 0.24) * 0.38 + sin(ang * 2.0 + 0.72) * 0.26;
                float env = exp(-length(qw * vec2(0.82, 1.00)) * (1.92 - wingAngle));
                vec2 radDir = vec2(cos(ang), sin(ang));
                float radialStream = fbm(vec2(ang * 3.6 + warp1.x * 1.8, r * 7.5 - warp1.y * 1.4));
                float fil = fbm(qw * 9.8 + radDir * 1.65);
                float ridgeFil = ridged(qw * 17.5 + warp2 * 3.1);
                float fineFil = noise2(qw * 48.0 + warp2 * 4.5);
                float wisp = 0.5 + 0.5 * sin(ang * 12.0 + fbm(qw * 14.0) * 6.5);

                // Razor-sharp diagonal Orion Bar ionization front below-left of Trapezium
                float barDist = abs((q.y + 0.15) * 0.80 + (q.x - 0.03) * 0.60 + warp1.y * 0.028 + warp2.x * 0.011);
                float orionBar = exp(-barDist * 48.0) * smoothstep(-0.38, 0.0, q.x) * (1.0 - smoothstep(0.18, 0.44, q.x)) * (0.60 + 0.65 * ridgeFil);

                // Arched copper shock fronts in the right wing (87834.jpg)
                float rightShock = exp(-abs(length(qw - vec2(0.46, -0.02)) - 0.18 + warp2.x * 0.04) * 28.0) * smoothstep(0.18, 0.48, q.x) * (0.55 + 0.55 * ridgeFil);

                float gasDensity = env * (0.24 + 0.36 * fil + 0.26 * radialStream + 0.34 * ridgeFil + 0.16 * wisp + 0.16 * fineFil)
                                 + orionBar * 0.64 + rightShock * 0.38;

                // Luminous creamy-white/warm-gold Huygens & Trapezium core with crisp inner dust tendrils
                float coreDetail = 0.62 + 0.54 * fbm(qw * 30.0) + 0.28 * ridgeFil;
                float coreGlow = (exp(-r * 11.0) * 0.72 + exp(-r * 4.4) * 0.32) * coreDetail;
                vec3 huygensCol = vec3(1.00, 0.95, 0.84);

                // Hubble 87834.jpg color zones
                vec3 hAlphaPink = vec3(0.92, 0.24, 0.50);
                vec3 deepMagenta = vec3(0.76, 0.16, 0.44);
                vec3 o3Teal = vec3(0.24, 0.72, 0.72);
                vec3 copperRust = vec3(0.90, 0.36, 0.16);
                vec3 warmOchre = vec3(0.72, 0.44, 0.22);
                vec3 deepSlate = vec3(0.18, 0.32, 0.46);

                // Lower-left vivid magenta-pink basin + left emerald-teal veil + right burnt copper-rust wing
                vec3 nebCol = mix(hAlphaPink, deepMagenta, smoothstep(0.12, 0.52, -q.y) * 0.55);
                nebCol = mix(nebCol, warmOchre, smoothstep(-0.12, 0.34, q.x + warp1.x * 0.15) * 0.68);
                nebCol = mix(nebCol, copperRust, smoothstep(0.16, 0.56, q.x + warp1.x * 0.18) * (0.48 + 0.52 * fil) * 0.92);
                nebCol = mix(nebCol, o3Teal, (1.0 - smoothstep(-0.38, -0.04, q.x + warp1.x * 0.10)) * (1.0 - smoothstep(-0.36, 0.24, q.y)) * 0.86);
                nebCol = mix(nebCol, deepSlate, smoothstep(0.48, 0.92, r) * 0.52);

                vec3 col = nebCol * gasDensity * 1.28 + huygensCol * coreGlow;

                // Sculpted Fish Mouth dark dust wedge + warm golden-brown backlit dust edges
                vec2 fm = q - vec2(-0.22, 0.08);
                float fmDist = abs(fm.y - fm.x * 0.24 + (warp1.y * 0.048));
                float fmMask = smoothstep(-0.46, 0.02, q.x) * (1.0 - smoothstep(-0.08, 0.06, q.x)) * exp(-fmDist * 11.5);
                float softDust = smoothstep(0.42, 0.86, fbm(qw * 6.8 + vec2(3.1, 7.4)));
                float darkWedge = clamp(fmMask * 0.88 + smoothstep(0.12, 0.46, r) * softDust * 0.44, 0.0, 0.90);
                // Warm amber-brown edge along dense dust silhouette
                float dustEdge = smoothstep(0.25, 0.65, fmMask) * (1.0 - smoothstep(0.65, 0.92, fmMask));
                col += vec3(0.45, 0.22, 0.08) * dustEdge * 0.48;
                col *= exp(-darkWedge * vec3(1.15, 1.65, 2.05));

                // M43 (De Mairan's Nebula) comma-shaped upper-left pink-violet lobe + separating dark dust arc
                vec2 m43q = p - vec2(-0.27, 0.43);
                vec2 m43w = m43q + warp1 * 0.04;
                float m43Lane = exp(-abs(length(m43q - vec2(-0.05, 0.02)) - 0.11 + warp2.x * 0.02) * 32.0) * smoothstep(0.06, -0.06, m43q.x);
                col *= (1.0 - clamp(m43Lane * 0.78, 0.0, 0.82));
                float m43Env = exp(-length(m43w * vec2(1.10, 0.92)) * 6.6) * (0.64 + 0.52 * fbm(m43w * 11.0));
                vec3 m43Col = mix(vec3(0.90, 0.30, 0.56), vec3(1.0, 0.88, 0.96), exp(-length(m43q) * 14.0));
                col += m43Col * m43Env * 0.96;

                float vig = pow(1.0 - smoothstep(0.36, 0.93, length(p)), 1.8);
                col *= vig;
                float wingMask = mix(exp(-r * 2.4), 1.0, clamp((uVisScale - 0.20) / 0.75, 0.0, 1.0));
                col *= wingMask;
                float lumaV = dot(col, vec3(0.22, 0.58, 0.20));
                vec3 scotV = vec3(lumaV * 0.68, lumaV * 0.98, lumaV * 0.88);
                col = mix(scotV, col, clamp(uColorMix, 0.0, 1.0)) * uVisScale;

                // Trapezium + M43 central star + bright Hubble diffraction-spike foreground stars
                float trap =
                  starDot(p, center + vec2(-0.016, 0.014), 0.0085, 0.28) +
                  starDot(p, center + vec2(0.018, 0.008), 0.0095, 0.35) +
                  starDot(p, center + vec2(-0.006, -0.017), 0.0085, 0.25) +
                  starDot(p, center + vec2(0.015, -0.018), 0.0075, 0.22);
                vec3 starsCol = vec3(0.92, 0.97, 1.0) * trap * 1.18;
                starsCol += vec3(1.0, 0.94, 0.98) * starDot(p, vec2(-0.27, 0.43), 0.010, 0.42) * 0.95;
                starsCol += vec3(0.55, 0.82, 1.0) * starDot(p, vec2(0.28, -0.44), 0.013, 0.55) * 1.25;
                starsCol += vec3(0.88, 0.94, 1.0) * starDot(p, vec2(0.05, 0.68), 0.011, 0.75) * 1.15;
                starsCol += vec3(0.84, 0.92, 1.0) * starDot(p, vec2(-0.56, 0.05), 0.010, 0.65) * 1.05;
                starsCol += vec3(0.88, 0.95, 1.0) * starDot(p, vec2(-0.52, -0.62), 0.011, 0.72) * 1.10;
                col += starsCol * vig;

                float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
              }
            `
          });
            grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m42Mat));
          }
        }

        // Fine pinpoint foreground stars (natural circular distribution + realistic O/B/A/G/K colors)
        const starCount = obj.isGalaxy ? 760 : 360;
        const pGeo = new THREE.BufferGeometry();
        const pPos = [], pCol = [];
        for (let i = 0; i < starCount; i++) {
          const r = Math.sqrt(Math.random()) * obj.radius * (obj.isGalaxy ? 2.85 : 2.1);
          const a = Math.random() * Math.PI * 2;
          pPos.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.2);
          const t = Math.random();
          const b = 0.45 + Math.pow(Math.random(), 1.8) * 0.55;
          if (t < 0.28) pCol.push(b * 1.0, b * 0.76, b * 0.48); // warm orange K-star
          else if (t < 0.62) pCol.push(b * 1.0, b * 0.96, b * 0.88); // white-gold
          else pCol.push(b * 0.68, b * 0.84, b * 1.0); // blue-white O/B-star
        }
        pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
        pGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
        const dsoStarsPts = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: makeRoundStarTexture(), size: 2.1, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        dsoStarsPts.userData.isDsoStars = true;
        grp.add(dsoStarsPts);
        // Fine deep-sky dust & H-II knot shimmer layer
        const dGeo = new THREE.BufferGeometry();
        const dPos = [], dCol = [];
        const dustCnt = obj.isGalaxy ? 320 : 200;
        for (let i = 0; i < dustCnt; i++) {
          const r = Math.pow(Math.random(), 0.72) * obj.radius * (obj.isGalaxy ? 2.5 : 1.9);
          const a = Math.random() * Math.PI * 2;
          dPos.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.25);
          if (obj.isNebula) { dCol.push(0.62, 0.84, 0.92); }
          else { dCol.push(0.58, 0.78, 1.0); }
        }
        dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
        dGeo.setAttribute('color', new THREE.Float32BufferAttribute(dCol, 3));
        grp.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ map: makeRoundStarTexture(), size: 1.5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
      } else if (obj.isL2Only) {
        grp.visible = false;
        grp.userData.objRef = obj;
        celestialMeshes[obj.id] = grp;
        scene.add(grp);
        return;
      } else if (obj.isStarTarget) {
        // Self-luminous 3D Star photosphere (limb darkening + convective granulation, NO phase shadow)
        const starCol = new THREE.Color(obj.color);
        const isCoolGiant = ['star_betelgeuse', 'star_antares', 'star_aldebaran', 'star_vycma', 'star_uyscuti'].includes(obj.id);
        const isExo = !!obj.isExoplanetHost;
        const starShaderMat = new THREE.ShaderMaterial({
          fog: false,
          uniforms: {
            uColor: { value: isExo ? new THREE.Color(0xdc3b28) : starCol },
            uGranStrength: { value: isExo ? 0.44 : (isCoolGiant ? 0.34 : 0.12) },
            uTime: { value: 0.0 },
            uExoMode: { value: isExo ? 1.0 : 0.0 },
            uTransitB: { value: new THREE.Vector3(-9.0, 0.12, 0.095) },
            uTransitE: { value: new THREE.Vector3(9.0, -0.18, 0.072) }
          },
          vertexShader: `
            varying vec3 vObjPos;
            varying vec3 vViewNorm;
            varying vec3 vViewDir;
            void main() {
              vObjPos = normalize(position);
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vViewNorm = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uGranStrength;
            uniform float uTime;
            uniform float uExoMode;
            uniform vec3 uTransitB;
            uniform vec3 uTransitE;
            varying vec3 vObjPos;
            varying vec3 vViewNorm;
            varying vec3 vViewDir;
            float hash3(vec3 p) {
              p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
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
                    mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
                f.z
              );
            }
            float fbm3(vec3 p) {
              float v = 0.0; float a = 0.5;
              for (int i = 0; i < 4; i++) { v += a * noise3(p); p *= 2.05; a *= 0.5; }
              return v;
            }
            void main() {
              vec3 vn = normalize(vViewNorm);
              float mu = clamp(dot(vn, normalize(vViewDir)), 0.0, 1.0);
              float limb = pow(mu, uExoMode > 0.5 ? 0.62 : 0.48);
              vec3 animPos = vObjPos + vec3(uTime * 0.035, -uTime * 0.02, uTime * 0.025) * uExoMode;
              float gran = fbm3(animPos * (uGranStrength > 0.2 ? 8.2 : 14.0));
              float cells = mix(1.0 - uGranStrength, 1.0 + uGranStrength * 0.65, gran);
              float spots = 1.0;
              if (uExoMode > 0.5) {
                float sp = fbm3(vObjPos * 4.6 + vec3(2.4, 1.1, 3.7));
                spots = 1.0 - 0.52 * smoothstep(0.62, 0.76, sp);
              }
              vec3 coreTarget = uExoMode > 0.5 ? vec3(1.0, 0.72, 0.46) : vec3(1.0, 0.99, 0.97);
              vec3 hotCore = mix(uColor, coreTarget, (uExoMode > 0.5 ? 0.68 : 0.58) * pow(mu, 1.45));
              vec3 col = hotCore * (uExoMode > 0.5 ? (0.28 + 0.85 * limb) : (0.42 + 0.68 * limb)) * cells * spots;
              if (uExoMode > 0.5) {
                vec2 dxy = vn.xy;
                float db = length(dxy - uTransitB.xy);
                float rb = uTransitB.z;
                float maskB = smoothstep(rb * 0.90, rb * 1.06, db);
                float ab = (db - rb * 1.02) / (rb * 0.14);
                float atmoB = exp(-(ab * ab)) * 0.45;
                col = col * maskB + vec3(0.95, 0.35, 0.12) * atmoB * (0.4 + 0.6 * mu);
                float de = length(dxy - uTransitE.xy);
                float re = uTransitE.z;
                float maskE = smoothstep(re * 0.90, re * 1.06, de);
                float ae = (de - re * 1.02) / (re * 0.15);
                float atmoE = exp(-(ae * ae)) * 0.40;
                col = col * maskE + vec3(0.95, 0.38, 0.15) * atmoE * (0.4 + 0.6 * mu);
              }
              gl_FragColor = vec4(col, 1.0);
            }
          `
        });
        const sMesh = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius, 96, 64),
          starShaderMat
        );
        if (obj.isOblate) sMesh.scale.set(1.16, 0.88, 1.16);
        grp.add(sMesh);

        // Soft exponential colored corona (NO white ring/contour around the star)
        const corCv = document.createElement('canvas'); corCv.width = 128; corCv.height = 128;
        const cg = corCv.getContext('2d');
        const rgb = `${Math.round(starCol.r*255)},${Math.round(starCol.g*255)},${Math.round(starCol.b*255)}`;
        const grC = cg.createRadialGradient(64, 64, 0, 64, 64, 64);
        grC.addColorStop(0.0, `rgba(${rgb},0.34)`);
        grC.addColorStop(0.35, `rgba(${rgb},0.16)`);
        grC.addColorStop(0.70, `rgba(${rgb},0.04)`);
        grC.addColorStop(1.0, 'rgba(0,0,0,0)');
        cg.fillStyle = grC; cg.fillRect(0, 0, 128, 128);
        const coronaSp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(corCv), transparent: true, opacity: 0.72,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        coronaSp.scale.set(obj.radius * 4.4, obj.radius * 4.4, 1);
        grp.add(coronaSp);

        // Delicate 4-point optical diffraction rays (thin, no thick white bars)
        const spkCv = document.createElement('canvas'); spkCv.width = 256; spkCv.height = 256;
        const sg = spkCv.getContext('2d');
        const grH = sg.createLinearGradient(0, 128, 256, 128);
        grH.addColorStop(0, 'rgba(0,0,0,0)'); grH.addColorStop(0.38, `rgba(${rgb},0.14)`);
        grH.addColorStop(0.5, `rgba(${rgb},0.55)`); grH.addColorStop(0.62, `rgba(${rgb},0.14)`); grH.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = grH; sg.fillRect(0, 127, 256, 2);
        const grV = sg.createLinearGradient(128, 0, 128, 256);
        grV.addColorStop(0, 'rgba(0,0,0,0)'); grV.addColorStop(0.38, `rgba(${rgb},0.14)`);
        grV.addColorStop(0.5, `rgba(${rgb},0.55)`); grV.addColorStop(0.62, `rgba(${rgb},0.14)`); grV.addColorStop(1, 'rgba(0,0,0,0)');
        sg.fillStyle = grV; sg.fillRect(127, 0, 2, 256);
        const spkSp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(spkCv), transparent: true, opacity: isExo ? 0.36 : 0.65,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        spkSp.scale.set(obj.radius * 9.0, obj.radius * 9.0, 1);
        grp.add(spkSp);

        if (obj.isExoplanetHost) {
          grp.userData.starShaderMat = starShaderMat;
        }
        if (obj.hasCompanion) {
          const siriusB = new THREE.Mesh(
            new THREE.SphereGeometry(obj.radius * 0.22, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe, fog: false })
          );
          siriusB.position.set(obj.radius * 2.8, obj.radius * 1.4, 0);
          grp.add(siriusB);
        }
      } else if (!obj.isISS && !obj.isComet) {
        const maxTex = (renderer && renderer.capabilities) ? renderer.capabilities.maxTextureSize : 2048;
        const buildMapsForObj = () => (
          obj.id === 'pluto' ? makeHiResPlutoMap(maxTex)
          : obj.id === 'uranus' ? makeHiResUranusMap(maxTex)
          : ['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id) ? makeHiResDwarfMap(obj.id, maxTex)
          : makePlanetMaps(obj.id)
        );
        const hasCdnTex = Boolean(obj.id === 'mercury' || obj.id === 'mars' || obj.id === 'jupiter' || obj.id === 'saturn' || obj.id === 'neptune');
        const deferTex = !obj.isBlackHole && obj.id !== 'moon' && obj.id !== 'pluto' && !hasCdnTex;
        const maps = (obj.isBlackHole || deferTex) ? null : buildMapsForObj();
        const isRockyDetail = ['mars', 'mercury', 'pluto', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id);
        const planetSunDirUniform = { value: computeSunDirForObj(obj) };
        grp.userData.sunDirUniform = planetSunDirUniform;
        const sphereMat = obj.isBlackHole
          ? new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
          : new THREE.MeshStandardMaterial({
              fog: false,
              map: maps ? maps.map : null,
              bumpMap: (obj.id === 'moon' || !maps) ? null : maps.bumpMap,
              bumpScale: obj.id === 'pluto' ? 0.12 : (['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id) ? 0.24 : (obj.id === 'mars' ? 0.012 : 0.006)),
              color: obj.id === 'saturn' ? 0xeed29a : (maps ? 0xffffff : obj.color),
              emissive: (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) ? 0xffffff : obj.color,
              emissiveMap: (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) && maps ? maps.map : null,
              emissiveIntensity: obj.id === 'uranus' ? 0.06 : 0.00,
              roughness: obj.id === 'moon' ? 0.96 : 0.92,
              metalness: 0.02,
              transparent: false,
              opacity: 1.0,
              blending: THREE.NormalBlending,
              depthWrite: true,
              depthTest: true,
              polygonOffset: (obj.id !== 'saturn' && obj.id !== 'uranus'),
              polygonOffsetFactor: -4,
              polygonOffsetUnits: -4
            });
        if (!obj.isBlackHole && !window._rockyDetailTex) {
          const dc = document.createElement('canvas'); dc.width = 512; dc.height = 512;
          const dg = dc.getContext('2d');
          dg.fillStyle = '#808080';
          dg.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 6500; i++) {
            const x = Math.random() * 512, y = Math.random() * 512;
            const v = i % 2 === 0 ? 155 + Math.random() * 45 : 70 + Math.random() * 40;
            dg.fillStyle = `rgb(${v|0},${v|0},${v|0})`;
            dg.fillRect(x, y, 1.5, 1.5);
          }

          const dt = new THREE.CanvasTexture(dc);
          dt.wrapS = THREE.RepeatWrapping;
          dt.wrapT = THREE.RepeatWrapping;
          dt.minFilter = THREE.LinearMipmapLinearFilter;
          dt.magFilter = THREE.LinearFilter;
          window._rockyDetailTex = dt;
        }
        if (!obj.isBlackHole) {
          const isDwarf = ['pluto', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id);
          if (obj.id === 'jupiter') {
            grp.userData.moonShadowsUniform = { value: [new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0)] };
            grp.userData.planetWorldPosUniform = { value: new THREE.Vector3() };
          } else if (obj.id === 'saturn') {
            grp.userData.planetWorldPosUniform = { value: new THREE.Vector3() };
            grp.userData.saturnRingNormalUniform = { value: new THREE.Vector3(0, 1, 0) };
          }
          applyCosmicLightingShader(sphereMat, planetSunDirUniform, {
            isMoonRim: obj.id === 'moon',
            isRocky: isRockyDetail && obj.id !== 'pluto',
            isDwarfRim: isDwarf && obj.id !== 'pluto',
            isUltraRes: isDwarf && obj.id !== 'pluto',
            isSaturn: obj.id === 'saturn',
            isJupiter: obj.id === 'jupiter',
            ringPlanetR: obj.id === 'saturn' ? obj.radius : 0.0,
            ringNormalUniform: grp.userData.saturnRingNormalUniform || null,
            moonShadowsUniform: grp.userData.moonShadowsUniform || null,
            planetWorldPosUniform: grp.userData.planetWorldPosUniform || null
          });
        }
        if (deferTex) {
          if (!window._deferredPlanetTexQueue) window._deferredPlanetTexQueue = [];
          if (!window._deferredPlanetTexMap) window._deferredPlanetTexMap = {};
          const texTask = {
            id: obj.id,
            done: false,
            tryCache: async function() {
              if (this.done || sphereMat._hasRealHiResTex) return true;
              const cache = window._asTexCache;
              if (!cache) return false;
              const mBmp = await cache.getBitmap('planet_' + obj.id + '_v1');
              if (!mBmp || this.done || sphereMat._hasRealHiResTex) return false;
              const bBmp = (obj.id === 'moon' || obj.id === 'saturn') ? null : await cache.getBitmap('planet_' + obj.id + '_bump_v1');
              this.done = true;
              const texM = new THREE.Texture(mBmp);
              texM.wrapS = THREE.RepeatWrapping;
              texM.anisotropy = 8;
              texM.minFilter = THREE.LinearMipmapLinearFilter;
              texM.magFilter = THREE.LinearFilter;
              texM.needsUpdate = true;
              sphereMat.map = texM;
              if (bBmp) {
                const texB = new THREE.Texture(bBmp);
                texB.wrapS = THREE.RepeatWrapping;
                texB.needsUpdate = true;
                sphereMat.bumpMap = texB;
              }
              sphereMat.color.setHex(obj.id === 'saturn' ? 0xeed29a : 0xffffff);
              if (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) {
                sphereMat.emissiveMap = texM;
              }
              sphereMat.needsUpdate = true;
              return true;
            },
            apply: function() {
              if (this.done) return;
              this.done = true;
              if (sphereMat._hasRealHiResTex) return;
              const m = buildMapsForObj();
              if (!m) return;
              if (sphereMat._hasRealHiResTex) return;
              sphereMat.map = m.map;
              sphereMat.bumpMap = (obj.id === 'moon' || obj.id === 'saturn') ? null : m.bumpMap;
              sphereMat.color.setHex(obj.id === 'saturn' ? 0xeed29a : 0xffffff);
              if (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) {
                sphereMat.emissiveMap = m.map;
              }
              sphereMat.needsUpdate = true;
              const cache = window._asTexCache;
              if (cache && m.map && m.map.image) {
                cache.saveCanvas('planet_' + obj.id + '_v1', m.map.image, 'image/webp', 0.90);
                if (m.bumpMap && m.bumpMap.image && obj.id !== 'moon' && obj.id !== 'saturn') {
                  cache.saveCanvas('planet_' + obj.id + '_bump_v1', m.bumpMap.image, 'image/webp', 0.85);
                }
              }
            }
          };
          window._deferredPlanetTexQueue.push(texTask);
          window._deferredPlanetTexMap[obj.id] = texTask;
        }
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius, obj.id === 'saturn' ? 96 : 64, obj.id === 'saturn' ? 96 : 64),
          sphereMat
        );
        grp.lookAt(0, 0, 0);
        grp.userData.planetSphere = sphere;
        if (obj.id === 'moon') {
          sphere.rotation.y = -Math.PI * 0.5;
          grp.userData.moonSphere = sphere;
        } else if (obj.id === 'saturn') {
          sphere.scale.set(1.0, 0.902, 1.0);
          sphere.rotation.x = -0.10;
          grp.userData.saturnSphere = sphere;
          grp.userData.spinTarget = sphere;
        } else if (obj.id === 'jupiter') {
          sphere.scale.set(1.0, 0.935, 1.0);
          grp.userData.spinTarget = sphere;
        } else if (obj.id === 'uranus') {
          sphere.rotation.y = -Math.PI * 0.5;
        } else if (obj.id === 'haumea') {
          sphere.scale.set(1.42, 0.86, 0.72);
          sphere.rotation.z = 0.48;
          sphere.rotation.x = 0.25;
        } else if (obj.id === 'ceres' || obj.id === 'makemake' || obj.id === 'eris') {
          sphere.rotation.y = -Math.PI * 0.5;
          sphere.rotation.z = 0.06;
        } else if (obj.id === 'pluto') {
          sphere.rotation.order = 'YXZ';
          sphere.rotation.y = -Math.PI * 0.52;
          sphere.rotation.x = -0.14;
          sphere.rotation.z = 0.05;
        } else {
          sphere.rotation.z = 0.12;
          grp.userData.spinTarget = sphere;
        }
        const occ = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius * 0.985, 48, 48),
          new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, fog: false, polygonOffset: true, polygonOffsetFactor: 8, polygonOffsetUnits: 8 })
        );
        occ.scale.copy(sphere.scale);
        occ.rotation.copy(sphere.rotation);
        occ.renderOrder = -8;
        if (obj.id !== 'saturn' && obj.id !== 'uranus') grp.add(occ);
        sphere.renderOrder = 0;
        grp.add(sphere);
        if (!obj.isBlackHole && !obj.isNebula && !obj.isGalaxy) {
          const caViolet = new THREE.Mesh(
            new THREE.SphereGeometry(obj.radius * 1.032, 32, 32),
            new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide })
          );
          caViolet.position.set(obj.radius * 0.028, obj.radius * 0.012, 0);
          caViolet.visible = false;
          const caCyan = new THREE.Mesh(
            new THREE.SphereGeometry(obj.radius * 1.028, 32, 32),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide })
          );
          caCyan.position.set(-obj.radius * 0.025, -obj.radius * 0.010, 0);
          caCyan.visible = false;
          grp.add(caViolet);
          grp.add(caCyan);
          grp.userData.caMeshes = [caViolet, caCyan];
        }

        const REAL_TEX_URLS = {
          moon: 'https://cdn.jsdelivr.net/gh/Shriisoot/Planets-texture@main/2k_moon.jpg',
          mercury: 'https://cdn.jsdelivr.net/gh/rajpatel5/Solar-System@master/2k_mercury.jpg',
          mars: 'https://cdn.jsdelivr.net/gh/rajpatel5/Solar-System@master/2k_mars.jpg',
          jupiter: 'https://cdn.jsdelivr.net/gh/rajpatel5/Solar-System@master/2k_jupiter.jpg',
          saturn: 'https://cdn.jsdelivr.net/gh/rajpatel5/Solar-System@master/2k_saturn.jpg',
          // uranus uses custom high-res cyan-magenta aurora map
          neptune: 'https://cdn.jsdelivr.net/gh/rajpatel5/Solar-System@master/2k_neptune.jpg',
          pluto: 'https://cdn.jsdelivr.net/gh/RTF22/Orrery@master/assets-quellen/texturen/pluto/albedo.jpg'
        };
        const HIRES_8K_URLS = {
          moon: 'https://cdn.jsdelivr.net/gh/smithcg1/DigitalSolarSystem@master/8k_moon.jpg',
          mercury: 'https://cdn.jsdelivr.net/gh/smithcg1/DigitalSolarSystem@master/8k_mercury.jpg',
          mars: 'https://cdn.jsdelivr.net/gh/smithcg1/DigitalSolarSystem@master/8k_mars.jpg',
          jupiter: 'https://cdn.jsdelivr.net/gh/smithcg1/DigitalSolarSystem@master/8k_jupiter.jpg'
        };
        if (REAL_TEX_URLS[obj.id]) {
          const tl = new THREE.TextureLoader();
          tl.setCrossOrigin('anonymous');
          const applyHiRes = (tex, is8k) => {
            let finalTex = tex;
            if (obj.id === 'pluto' && tex.image) {
              try {
                const pw = Math.max(2048, tex.image.width || 1024), ph = Math.max(1024, tex.image.height || 512);
                const pc = document.createElement('canvas'); pc.width = pw; pc.height = ph;
                const pg = pc.getContext('2d');
                pg.drawImage(tex.image, 0, 0, pw, ph);
                const pImg = pg.getImageData(0, 0, pw, ph);
                const pd = pImg.data;
                let fbData = null;
                if (maps && maps.map && maps.map.image) {
                  const fc = document.createElement('canvas'); fc.width = pw; fc.height = ph;
                  const fg = fc.getContext('2d');
                  fg.drawImage(maps.map.image, 0, 0, pw, ph);
                  fbData = fg.getImageData(0, 0, pw, ph).data;
                }
                // Smooth latitude-only crossfade (no lum-threshold artifacts in Cthulhu Macula, no jagged wavy seam)
                const y0 = Math.floor(ph * 0.58);
                const y1 = Math.floor(ph * 0.70);
                for (let y = y0; y < ph; y++) {
                  const rawT = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
                  const latT = rawT * rawT * (3 - 2 * rawT);
                  for (let x = 0; x < pw; x++) {
                    const idx = (y * pw + x) * 4;
                    const isVoid = (y > ph * 0.64 && pd[idx] < 12 && pd[idx + 1] < 12 && pd[idx + 2] < 12) ? 1 : 0;
                    const t = isVoid ? 1 : latT;
                    if (t > 0.001) {
                      const fr = fbData ? fbData[idx] * 0.84 : 156;
                      const fgCol = fbData ? fbData[idx + 1] * 0.82 : 146;
                      const fb = fbData ? fbData[idx + 2] * 0.80 : 134;
                      pd[idx] = (pd[idx] * (1 - t) + fr * t) | 0;
                      pd[idx + 1] = (pd[idx + 1] * (1 - t) + fgCol * t) | 0;
                      pd[idx + 2] = (pd[idx + 2] * (1 - t) + fb * t) | 0;
                      pd[idx + 3] = 255;
                    }
                  }
                }
                // Add crisp 2K micro-relief detail across the eastern & southern approach zones (for 9000x zoom)
                if (fbData) {
                  for (let y = Math.floor(ph * 0.25); y < y1; y++) {
                    for (let x = Math.floor(pw * 0.56); x < Math.floor(pw * 0.88); x++) {
                      const wx = Math.min(1, (x - pw * 0.56) / (pw * 0.08)) * Math.min(1, (pw * 0.88 - x) / (pw * 0.06));
                      const wy = Math.min(1, (y - ph * 0.25) / (ph * 0.10)) * Math.min(1, (y1 - y) / (ph * 0.08));
                      const w = wx * wy;
                      if (w > 0.01) {
                        const idx = (y * pw + x) * 4;
                        const d = (fbData[idx] - 172) * 0.48 * w;
                        pd[idx] = Math.max(0, Math.min(255, pd[idx] + d)) | 0;
                        pd[idx + 1] = Math.max(0, Math.min(255, pd[idx + 1] + d * 0.95)) | 0;
                        pd[idx + 2] = Math.max(0, Math.min(255, pd[idx + 2] + d * 0.90)) | 0;
                      }
                    }
                  }
                }
                pg.putImageData(pImg, 0, 0);
                finalTex = new THREE.CanvasTexture(pc);
              } catch (_) { finalTex = tex; }
            } else if ((obj.id === 'jupiter' || obj.id === 'mars') && tex.image && window._asTexWorker && window._asTexWorker.canWorker) {
              finalTex = tex;
              if (obj.id === 'jupiter') finalTex.colorSpace = THREE.SRGBColorSpace;
              const maxCap = Math.min(maxTex || 2048, is8k ? 4096 : 2048);
              const pw = Math.min(maxCap, Math.max(1024, tex.image.width || 2048));
              const ph = Math.max(512, Math.floor(pw * 0.5));
              const cacheKey = 'hi_' + obj.id + '_' + (is8k ? '4k' : '2k') + '_v1';
              (async () => {
                try {
                  const cache = window._asTexCache;
                  let outBmp = cache ? await cache.getBitmap(cacheKey) : null;
                  if (!outBmp && typeof createImageBitmap === 'function') {
                    const srcBmp = await createImageBitmap(tex.image);
                    const res = await window._asTexWorker.run(obj.id === 'jupiter' ? 'process_jupiter' : 'process_mars', { bmp: srcBmp, w: pw, h: ph }, [srcBmp]);
                    if (res && res.ok) {
                      outBmp = res.mapBmp;
                      if (cache && res.mapBlob) cache.saveBlob(cacheKey, res.mapBlob);
                    }
                  }
                  if (outBmp) {
                    const hiTex = new THREE.Texture(outBmp);
                    if (obj.id === 'jupiter') hiTex.colorSpace = THREE.SRGBColorSpace;
                    hiTex.anisotropy = 8;
                    hiTex.minFilter = THREE.LinearMipmapLinearFilter;
                    hiTex.magFilter = THREE.LinearFilter;
                    hiTex.needsUpdate = true;
                    sphereMat.map = hiTex;
                    sphereMat.bumpMap = hiTex;
                    sphereMat.needsUpdate = true;
                  }
                } catch (_) {}
              })();
            }
            finalTex.anisotropy = 8;
            finalTex.minFilter = THREE.LinearMipmapLinearFilter;
            finalTex.magFilter = THREE.LinearFilter;
            sphereMat._hasRealHiResTex = true;
            sphereMat.map = finalTex;
            sphereMat.color.setHex(obj.id === 'saturn' ? 0xeed29a : 0xffffff);
            if (obj.id === 'moon' || obj.id === 'pluto' || obj.id === 'mars' || obj.id === 'jupiter') {
              sphereMat.bumpMap = finalTex;
              sphereMat.bumpScale = obj.id === 'pluto' ? 0.009 : (obj.id === 'jupiter' ? 0.004 : (obj.id === 'mars' ? (is8k ? 0.024 : 0.016) : (is8k ? 0.022 : 0.012)));
            } else {
              sphereMat.bumpScale = obj.id === 'saturn' ? 0.0 : 0.006;
            }
            sphereMat.needsUpdate = true;
          };
          tl.load(REAL_TEX_URLS[obj.id], realTex => {
            applyHiRes(realTex, false);
            if (HIRES_8K_URLS[obj.id]) {
              tl.load(HIRES_8K_URLS[obj.id], tex8k => applyHiRes(tex8k, true));
            }
          }, undefined, () => {
            if (obj.id === 'moon') {
              tl.load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/textures/planets/moon_1024.jpg', fbTex => applyHiRes(fbTex, false));
            }
          });
        }


        if (obj.id === 'jupiter') {
          grp.userData.spinTarget = sphere;
          grp.userData.spinSpeed = 0.00035;
        }
      }

      // Pinpoint star-like glint visible ONLY when zoomed out
      if (obj.id !== 'moon') {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
          fog: false,
          map: makeStarGlowTexture(obj.color),
          transparent: true,
          opacity: 0.92,
          depthWrite: false
        }));
        sprite.scale.set(1.65, 1.65, 1);
        grp.userData.glintSprite = sprite;
        grp.add(sprite);
      }

      if (obj.hasRings) {
        const innerR = obj.radius * 1.24;
        const outerR = obj.radius * 2.28;
        const ringTex = makeSaturnRingRadialTexture();
        grp.userData.saturnRingMeshes = [];
        grp.userData.saturnRingBUniform = { value: -0.10 };
        const makeHalfRing = (thetaStart, order) => {
          const rg = new THREE.RingGeometry(innerR, outerR, 360, 8, thetaStart, Math.PI);
          const pa = rg.attributes.position, ua = rg.attributes.uv;
          for (let i = 0; i < pa.count; i++) {
            const vx = pa.getX(i), vy = pa.getY(i);
            ua.setXY(i, (Math.sqrt(vx * vx + vy * vy) - innerR) / (outerR - innerR), 0.5);
          }
          const rm = new THREE.MeshStandardMaterial({
            fog: false,
            map: ringTex,
            color: 0xead8b5,
            side: THREE.DoubleSide,
            transparent: true,
            alphaTest: 0.0,
            roughness: 0.62,
            emissive: 0xd9c296,
            emissiveIntensity: 0.16,
            depthWrite: false,
            depthTest: true,
            polygonOffset: true,
            polygonOffsetFactor: -8,
            polygonOffsetUnits: -8
          });
          if (grp.userData.sunDirUniform) applyCosmicLightingShader(rm, grp.userData.sunDirUniform, { isRing: true, ringBUniform: grp.userData.saturnRingBUniform, ringPlanetR: obj.radius, ringInner: innerR, ringOuter: outerR, ringNormalUniform: grp.userData.saturnRingNormalUniform, planetWorldPosUniform: grp.userData.planetWorldPosUniform });
          const mesh = new THREE.Mesh(rg, rm);
          mesh.renderOrder = order;
          mesh.rotation.x = Math.PI * 0.5 - 0.10;
          grp.userData.saturnRingMeshes.push(mesh);
          grp.add(mesh);
        };
        makeHalfRing(0, 2);
        makeHalfRing(Math.PI, -2);
      } else if (obj.id === 'uranus') {
        const uInner = obj.radius * 1.28, uOuter = obj.radius * 1.78;
        const uTex = makeUranusRingTexture();
        const uRingPivot = new THREE.Group();
        grp.userData.uranusRingPivot = uRingPivot;
        grp.userData.uranusRingMeshes = [];
        const makeUranusHalf = (thetaStart, order) => {
          const ug = new THREE.RingGeometry(uInner, uOuter, 192, 6, thetaStart, Math.PI);
          const up = ug.attributes.position, uu = ug.attributes.uv;
          for (let i = 0; i < up.count; i++) {
            const vx = up.getX(i), vy = up.getY(i);
            uu.setXY(i, (Math.sqrt(vx * vx + vy * vy) - uInner) / (uOuter - uInner), 0.5);
          }
          const um = new THREE.MeshBasicMaterial({
            fog: false,
            map: uTex,
            color: 0x94a3b8,
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
            depthWrite: false,
            depthTest: true
          });
          um.customProgramCacheKey = () => 'uranus_ring_clip_v1';
          const uPlanetR = obj.radius;
          um.onBeforeCompile = (shader) => {
            shader.uniforms.uUranusR = { value: uPlanetR };
            shader.vertexShader = 'varying vec2 vUraLocal;\n' + shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n  vUraLocal = position.xy;'
            );
            shader.fragmentShader = 'uniform float uUranusR;\nvarying vec2 vUraLocal;\n' + shader.fragmentShader.replace(
              '#include <clipping_planes_fragment>',
              `#include <clipping_planes_fragment>
               float uPx = vUraLocal.x * 0.2763556;
               float uPy = vUraLocal.y;
               float uPz = -vUraLocal.x * 0.9610554;
               if (uPz < 0.0 && (uPx * uPx + uPy * uPy) < (uUranusR * uUranusR * 0.995)) discard;`
            );
          };
          const m = new THREE.Mesh(ug, um);
          m.rotation.y = Math.PI * 0.5 - 0.28;
          m.renderOrder = order;
          grp.userData.uranusRingMeshes.push(m);
          uRingPivot.add(m);
        };
        makeUranusHalf(Math.PI * 0.5, 2);
        makeUranusHalf(-Math.PI * 0.5, -2);
        grp.add(uRingPivot);
      }

      function makeMoonTexture(name) {
        window._moonTexCache = window._moonTexCache || {};
        if (window._moonTexCache[name]) return window._moonTexCache[name];
        const W = 512, H = 256;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d');
        const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
        const bg = bc.getContext('2d');

        let seed = 0;
        for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0;
        const rnd = () => {
          seed = (seed + 0x6D2B79F5) >>> 0;
          let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const seedBase = (seed % 900) + 17;

        const img = g.createImageData(W, H);
        const bimg = bg.createImageData(W, H);
        const data = img.data, bdata = bimg.data;
        const hField = new Float32Array(W * H);

        // Build deterministic crater list (real bowl + rim, NOT smooth radial bubbles)
        const craters = [];
        const addCraters = (cnt, minR, maxR, depth, brightRim) => {
          for (let i = 0; i < cnt; i++) {
            craters.push({
              x: rnd() * W,
              y: 16 + rnd() * (H - 32),
              r: (minR + Math.pow(rnd(), 1.85) * (maxR - minR)) * 0.95,
              depth,
              brightRim
            });
          }
        };

        if (name === 'Io') {
          addCraters(14, 2.2, 6.0, 0.45, 0.10);
        } else if (name === 'Europa') {
          addCraters(18, 1.8, 5.5, 0.42, 0.22);
        } else if (name === 'Titan') {
          /* dense haze hides surface */
        } else if (name === 'Callisto') {
          addCraters(8, 7.5, 13.5, 0.88, 0.68);
          addCraters(125, 1.6, 8.0, 0.82, 0.65);
        } else if (name === 'Ganymede') {
          addCraters(6, 7.0, 12.5, 0.78, 0.55);
          addCraters(85, 1.6, 8.5, 0.70, 0.48);
        } else if (name === 'Mimas') {
          addCraters(1, 19, 22, 1.0, 0.48); // Herschel crater
          addCraters(80, 1.6, 8.0, 0.75, 0.36);
        } else if (name === 'Tethys') {
          addCraters(1, 18, 20, 0.95, 0.42); // Odysseus crater
          addCraters(75, 1.6, 8.0, 0.72, 0.35);
        } else if (name === 'Phobos') {
          addCraters(1, 20, 23, 1.0, 0.32); // Stickney crater
          addCraters(70, 1.6, 7.5, 0.78, 0.26);
        } else if (name === 'Enceladus') {
          addCraters(32, 1.5, 6.2, 0.58, 0.28);
        } else {
          addCraters(5, 7.0, 12.0, 0.78, 0.42);
          addCraters(80, 1.6, 8.5, 0.72, 0.38);
        }

        const clamp255 = v => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

        for (let y = 0; y < H; y++) {
          const v = y / (H - 1);
          const lat = (v - 0.5) * Math.PI;
          const polar = Math.abs(v - 0.5) * 2;
          for (let x = 0; x < W; x++) {
            const u = x / W;
            const idx = y * W + x;
            const n1 = fbmSeamless(u, v, 6, 4, seedBase);
            const n2 = fbmSeamless(u, v, 16, 3, seedBase + 41);
            const fine = fbmSeamless(u, v, 36, 2, seedBase + 89);

            let r = 160, gr = 160, b = 160;
            let hVal = (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.30 + (fine - 0.5) * 0.15;

            if (name === 'Io') {
              const sulfur = n1 * 0.62 + n2 * 0.38;
              const frost = Math.max(0, fine - 0.66) * 2.2;
              r = Math.min(255, 214 + sulfur * 40 + frost * 26);
              gr = Math.min(255, 166 + sulfur * 62 - Math.max(0, n2 - 0.56) * 135 + frost * 52);
              b = Math.min(255, 42 + Math.max(0, sulfur - 0.64) * 120 + frost * 140);
              const loki = Math.hypot((u - 0.42) * 2.0, (v - 0.46));
              if (loki < 0.085 && loki > 0.032) { r = 24; gr = 18; b = 16; hVal -= 0.22; } // Loki Patera lava lake
              else if (loki < 0.14) { r = 198; gr = 74; b = 26; } // red sulfur ring
              const pele = Math.hypot((u - 0.72) * 2.0, (v - 0.58));
              if (pele > 0.09 && pele < 0.155) {
                const pr = 1.0 - Math.abs(pele - 0.122) / 0.033;
                r = r * (1 - pr * 0.75) + 214 * pr * 0.75;
                gr = gr * (1 - pr * 0.75) + 56 * pr * 0.75;
                b = b * (1 - pr * 0.75) + 24 * pr * 0.75;
              } else if (pele < 0.035) { r = 28; gr = 16; b = 14; hVal -= 0.20; }
              if (n2 > 0.75 && fine > 0.54) { r = 34; gr = 20; b = 16; hVal -= 0.25; } // volcanic caldera
            } else if (name === 'Europa') {
              const ice = 218 + n1 * 30 + fine * 8;
              r = ice; gr = ice - 3; b = ice - 8;
              if (n2 < 0.35) { r -= 16; gr -= 22; b -= 28; } // chaos terrain
              const lineA = Math.abs(Math.sin((u * 5.5 + v * 3.8 + n1 * 0.65) * Math.PI));
              const lineB = Math.abs(Math.sin((u * 4.2 - v * 6.4 + n2 * 0.55) * Math.PI));
              const crack = (lineA < 0.055 ? (1.0 - lineA / 0.055) : 0.0) + (lineB < 0.045 ? (1.0 - lineB / 0.045) : 0.0);
              if (crack > 0.05) {
                const ck = Math.min(1, crack * 0.85);
                r = r * (1 - ck) + 148 * ck;
                gr = gr * (1 - ck) + 86 * ck;
                b = b * (1 - ck) + 64 * ck;
                hVal -= ck * 0.08;
              }
            } else if (name === 'Ganymede') {
              const galileo = Math.hypot((u - 0.38) * 1.8, v - 0.40) + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08;
              const darkBlend = Math.min(1, Math.max(0, (0.24 - galileo) * 8.0));
              const regDark = Math.max(darkBlend, n1 < 0.44 ? (0.44 - n1) * 4.5 : 0);
              const sulci = Math.sin((u * 28 + v * 16 + n1 * 3.0) * Math.PI) * 11 * (1 - regDark * 0.7);
              const base = (168 + n2 * 42 + sulci) * (1 - regDark * 0.46) + (88 + fine * 28) * (regDark * 0.46);
              r = base + 8; gr = base + 2; b = base - 8;
              hVal += regDark > 0.4 ? -0.08 : 0.10;
            } else if (name === 'Callisto') {
              const valh = Math.hypot((u - 0.35) * 2.0, v - 0.44);
              const ring = valh < 0.30 ? Math.sin(valh * 105) * 16 * (1.0 - valh / 0.30) : 0;
              const base = 64 + n1 * 34 + fine * 18 + ring;
              r = base + 8; gr = base + 2; b = base - 4;
            } else if (name === 'Enceladus') {
              const sulci = Math.sin((u * 18 + v * 12 + n1 * 2.4) * Math.PI) * 8;
              const base = 228 + n1 * 22 + fine * 8 + sulci;
              r = base - 6; gr = base; b = Math.min(255, base + 10);
              if (v > 0.74 && Math.sin(u * Math.PI * 10 + n1 * 3.8) > 0.45) {
                r = 96; gr = 186; b = 248; hVal -= 0.22; // Vivid blue Tiger Stripes
              }
            } else if (name === 'Mimas') {
              const base = 172 + n1 * 34 + fine * 16;
              r = base - 2; gr = base + 1; b = Math.min(255, base + 8);
              const herschel = Math.hypot((u - 0.46) * 1.9, v - 0.48);
              if (herschel < 0.15) {
                const hd = herschel / 0.15;
                const hBowl = (1 - hd * hd) * 32;
                const hRim = Math.exp(-Math.pow((hd - 0.90) / 0.10, 2)) * 46;
                const hPeak = hd < 0.22 ? (1 - hd / 0.22) * 38 : 0;
                r += hRim + hPeak - hBowl; gr += hRim + hPeak - hBowl; b += hRim + hPeak - hBowl;
                hVal += (hRim + hPeak - hBowl) * 0.012;
              }
            } else if (name === 'Tethys') {
              const eqBand = Math.exp(-Math.pow((v - 0.5) / 0.14, 2)) * 12;
              const base = 204 + n1 * 28 + fine * 12;
              r = base + eqBand * 0.8; gr = base - eqBand * 0.2; b = Math.min(255, base + 6 - eqBand * 0.6);
              const ody = Math.hypot((u - 0.36) * 1.9, v - 0.44);
              if (ody < 0.19) { r -= 16; gr -= 14; b -= 8; hVal -= 0.16; } // Odysseus basin
              if (Math.abs(u - 0.62 + (n1 - 0.5) * 0.03) < 0.016 && v > 0.22 && v < 0.78) {
                r -= 46; gr -= 48; b -= 44; hVal -= 0.32; // Ithaca Chasma
              }
            } else if (name === 'Dione') {
              const wispyHemi = Math.min(1, Math.max(0, (u - 0.38 + (n1 - 0.5) * 0.12) * 4.0));
              const wispLines = wispyHemi * Math.max(0, Math.sin((u * 24 - v * 16 + n2 * 3.2) * Math.PI)) * 38;
              const base = (154 + wispyHemi * 36) + n1 * 28 + fine * 14 + wispLines;
              r = base; gr = base + 2; b = Math.min(255, base + 8);
            } else if (name === 'Rhea') {
              const base = 166 + n1 * 34 + fine * 16;
              r = base + 4; gr = base + 2; b = base - 2;
              const ink = Math.hypot((u - 0.62) * 1.8, v - 0.55);
              if (ink < 0.16) {
                const ray = Math.max(0, 1 - ink / 0.16) * (0.55 + 0.45 * Math.sin(Math.atan2(v - 0.55, (u - 0.62) * 1.8) * 9));
                r = Math.min(255, r + ray * 68); gr = Math.min(255, gr + ray * 70); b = Math.min(255, b + ray * 74);
              }
            } else if (name === 'Titan') {
              const hemi = v < 0.48 ? -0.14 : 0.12;
              const latBand = Math.sin(v * Math.PI) * 0.55 + Math.sin(v * Math.PI * 7.0 + n1 * 1.6) * 0.22 + (n2 - 0.5) * 0.18 + hemi;
              const polarHood = Math.max(0, 1.0 - v / 0.26);
              const southVortex = Math.max(0, (v - 0.80) / 0.20);
              const mare = (v < 0.36 && n2 < 0.34) ? 0.24 : 0.0;
              const dark = polarHood * 0.68 + southVortex * 0.38 + mare;
              r = (208 + latBand * 46) * (1 - dark) + 58 * dark;
              gr = (130 + latBand * 42) * (1 - dark) + 48 * dark;
              b = (40 + latBand * 24) * (1 - dark) + 72 * dark;
              hVal = 0;
            } else if (name === 'Miranda') {
              const inv = Math.hypot((u - 0.50) * 1.7, v - 0.56);
              const els = Math.hypot((u - 0.24) * 1.7, v - 0.38);
              const corona = (inv < 0.20 || els < 0.16) ? Math.sin((u * 38 + v * 28 + n1 * 2) * Math.PI) * 22 : 0;
              const base = 148 + n1 * 40 + fine * 18 + corona;
              r = base; gr = base + 2; b = base + 6;
              if (Math.abs(v - 0.44) < 0.022 && u > 0.25 && u < 0.65) { r -= 38; gr -= 36; b -= 32; hVal -= 0.45; } // Verona Rupes
            } else if (name === 'Titania') {
              const base = 154 + n1 * 36 + fine * 16;
              r = base + 12; gr = base + 2; b = base - 2;
              if (Math.abs(v - 0.52 + Math.sin(u * 12) * 0.04) < 0.018 && u > 0.22 && u < 0.78) {
                r -= 42; gr -= 40; b -= 38; hVal -= 0.32; // Messina Chasma
              }
            } else if (name === 'Oberon') {
              const base = 112 + n1 * 34 + fine * 18;
              r = base + 14; gr = base + 2; b = base - 4;
              const hamlet = Math.hypot((u - 0.44) * 1.8, v - 0.52);
              if (hamlet < 0.11) { r -= 38; gr -= 36; b -= 34; hVal -= 0.22; } // dark carbonaceous crater floor
            } else if (name === 'Iapetus') {
              const darkZone = Math.sin(u * Math.PI * 2 + 0.6 + (n1 - 0.5) * 0.7);
              const t = Math.min(1, Math.max(0, (darkZone + 0.15) * 2.4));
              r = 46 + t * 176; gr = 35 + t * 188; b = 30 + t * 198;
              if (Math.abs(v - 0.5) < 0.025) hVal += 0.35; // equatorial ridge
            } else if (name === 'Triton') {
              const cap = Math.max(0, (v - 0.54) / 0.46);
              const cantaloupe = v < 0.52 ? Math.sin(u * 90 + n1 * 6) * Math.sin(v * 45 + n2 * 5) * 12 : 0;
              r = 186 + cap * 46 + cantaloupe + (n2 - 0.5) * 28;
              gr = 160 + cap * 36 + cantaloupe * 0.8 + (n2 - 0.5) * 24;
              b = 152 + cap * 34 + cantaloupe * 0.7 + (n2 - 0.5) * 22;
              if (cap > 0.25 && n2 > 0.70 && Math.sin(u * 38 + v * 22) > 0.62) { r -= 58; gr -= 60; b -= 56; }
            } else if (name === 'Charon') {
              const mordor = Math.max(0, 1 - v / (0.28 + (n1 - 0.5) * 0.12));
              const base = 136 + n1 * 40 + fine * 18;
              r = base * (1 - mordor * 0.24) + mordor * 48;
              gr = base * (1 - mordor * 0.56);
              b = base * (1 - mordor * 0.64);
            } else if (name === 'Phobos' || name === 'Deimos') {
              const base = (name === 'Phobos' ? 56 : 72) + n1 * 24 + fine * 14;
              r = base + 10; gr = base + 4; b = base - 4;
              if (name === 'Phobos') {
                const stick = Math.hypot((u - 0.65) * 1.9, v - 0.46);
                if (stick < 0.16 && stick > 0.10) { r -= 8; gr += 4; b += 14; } // bluish Stickney ejecta rim
              }
            } else if (name === "Hi'iaka" || name === 'Namaka') {
              const base = 198 + n1 * 30 + fine * 14;
              r = base - 4; gr = base + 2; b = Math.min(255, base + 12);
            } else {
              const base = 86 + n1 * 28 + fine * 16; // Dysnomia dark carbonaceous
              r = base + 2; gr = base + 4; b = base + 10;
            }

            // Apply realistic craters (depressed bowl + sharp rim + ejecta)
            for (let ci = 0; ci < craters.length; ci++) {
              const cr = craters[ci];
              let dx = x - cr.x;
              if (dx > W * 0.5) dx -= W;
              if (dx < -W * 0.5) dx += W;
              const dy = y - cr.y;
              const distSq = dx * dx + dy * dy;
              const maxD = cr.r * 1.25;
              if (distSq > maxD * maxD) continue;
              const d = Math.sqrt(distSq) / cr.r;
              if (d < 1.0) {
                const bowl = (1.0 - d * d) * cr.depth;
                const rim = Math.exp(-Math.pow((d - 0.90) / 0.11, 2)) * cr.depth * 0.62;
                const peak = (cr.r > 18 && d < 0.22) ? (1.0 - d / 0.22) * cr.depth * 0.35 : 0.0;
                hVal = hVal - bowl * 0.78 + rim + peak;
                // Deep crater bowl shadow, crisp bright rim & central peak
                const shade = -bowl * 12 + rim * 18 + peak * 28 + (cr.brightRim * rim * 24);
                r += shade; gr += shade; b += shade;
              } else if (cr.brightRim > 0.18) {
                const ejecta = Math.max(0, 1.0 - (d - 1.0) / 0.30) * cr.brightRim * 52;
                r += ejecta; gr += ejecta; b += ejecta;
              }
            }

            hField[idx] = hVal;
            const p = idx * 4;
            data[p] = clamp255(r);
            data[p + 1] = clamp255(gr);
            data[p + 2] = clamp255(b);
            data[p + 3] = 255;
          }
        }

        // Convert heightfield to crisp directional bump & subtle micro-shading
        for (let y = 0; y < H; y++) {
          const ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
          for (let x = 0; x < W; x++) {
            const xm = (x - 1 + W) % W, xp = (x + 1) % W;
            const idx = y * W + x;
            const gx = hField[y * W + xp] - hField[y * W + xm];
            const gy = hField[yp * W + x] - hField[ym * W + x];
            const slope = Math.max(-72, Math.min(58, (-gx * 0.78 - gy * 0.62) * 340));
            const p = idx * 4;
            data[p] = clamp255(data[p] + slope);
            data[p + 1] = clamp255(data[p + 1] + slope);
            data[p + 2] = clamp255(data[p + 2] + slope);
            const bv = clamp255(128 + hField[idx] * 155);
            bdata[p] = bv; bdata[p + 1] = bv; bdata[p + 2] = bv; bdata[p + 3] = 255;
          }
        }

        g.putImageData(img, 0, 0);
        bg.putImageData(bimg, 0, 0);

        // Organic sinuous tectonic lineae & chasms (never ruler-straight lines)
        const strokeSinuous = (ctx, sx, sy, ang, len, segs, jitter) => {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          let cx = sx, cy = sy, curAng = ang;
          const step = len / segs;
          for (let s = 0; s < segs; s++) {
            curAng += (rnd() - 0.5) * jitter;
            cx += Math.cos(curAng) * step;
            cy += Math.sin(curAng) * step * 0.5;
            ctx.lineTo(cx, cy);
          }
          ctx.stroke();
        };
        if (name === 'Europa') {
          for (let i = 0; i < 48; i++) {
            const x1 = rnd() * W, y1 = 18 + rnd() * (H - 36);
            const ang = (rnd() - 0.5) * 2.4, len = 110 + rnd() * 280;
            const eAlpha = 0.22 + rnd() * 0.20;
            const eLw = 1.6 + rnd() * 2.4;
            for (const ox of [-W, 0, W]) {
              g.strokeStyle = `rgba(148,92,62,${(eAlpha * 0.55).toFixed(2)})`;
              g.lineWidth = eLw * 2.2;
              strokeSinuous(g, x1 + ox, y1, ang, len, 6, 0.28);
              g.strokeStyle = `rgba(126,68,42,${eAlpha.toFixed(2)})`;
              g.lineWidth = eLw * 0.75;
              strokeSinuous(g, x1 + ox, y1, ang, len, 6, 0.28);
            }
          }
        } else if (name === 'Dione' || name === 'Tethys' || name === 'Titania' || name === 'Charon') {
          const cnt = name === 'Dione' ? 18 : 8;
          for (let i = 0; i < cnt; i++) {
            const x1 = (name === 'Dione' ? W * 0.45 : 0) + rnd() * W * 0.55;
            const y1 = 24 + rnd() * (H - 48);
            const ang = (rnd() - 0.5) * 1.4, len = 45 + rnd() * 120;
            g.strokeStyle = name === 'Dione' ? 'rgba(245,250,255,0.40)' : 'rgba(65,58,52,0.44)';
            g.lineWidth = name === 'Charon' ? 2.2 : 1.3;
            strokeSinuous(g, x1, y1, ang, len, 5, 0.42);
          }
        } else if (name === 'Phobos') {
          for (let i = 0; i < 16; i++) {
            const y1 = 30 + rnd() * (H - 60);
            g.strokeStyle = 'rgba(42,38,34,0.32)';
            g.lineWidth = 1.1;
            strokeSinuous(g, 0, y1, (rnd() - 0.5) * 0.08, W, 10, 0.14);
          }
        }

        const map = new THREE.CanvasTexture(c);
        map.anisotropy = 8;
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.ClampToEdgeWrapping;
        const bumpMap = new THREE.CanvasTexture(bc);
        bumpMap.anisotropy = 4;
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.ClampToEdgeWrapping;
        window._moonTexCache[name] = { map, bumpMap };
        return window._moonTexCache[name];
      }

      const PLANET_MOONS = {
        mars: [
          { name: 'Phobos', color: 0xffffff, orbitR: obj.radius * 2.25, periodDays: 0.31891023, L0Deg: 192.0, size: obj.radius * 0.080, tilt: 0.04, irregular: [1.28, 0.92, 0.84] },
          { name: 'Deimos', color: 0xffffff, orbitR: obj.radius * 3.85, periodDays: 1.2624407, L0Deg: 247.0, size: obj.radius * 0.060, tilt: 0.05, irregular: [1.20, 0.94, 0.88] }
        ],
        jupiter: [
          { name: 'Io', color: 0xffffff, orbitR: obj.radius * 3.25, periodDays: 1.769137786, L0Deg: 106.077, size: obj.radius * 0.095, tilt: 0.05 },
          { name: 'Europa', color: 0xffffff, orbitR: obj.radius * 4.95, periodDays: 3.551181041, L0Deg: 175.732, size: obj.radius * 0.085, tilt: 0.05 },
          { name: 'Ganymede', color: 0xffffff, orbitR: obj.radius * 7.60, periodDays: 7.15455296, L0Deg: 120.559, size: obj.radius * 0.122, tilt: 0.05 },
          { name: 'Callisto', color: 0xffffff, orbitR: obj.radius * 12.20, periodDays: 16.6890184, L0Deg: 84.445, size: obj.radius * 0.106, tilt: 0.05 }
        ],
        saturn: [
          { name: 'Mimas', color: 0xffffff, orbitR: obj.radius * 3.07, periodDays: 0.942422, L0Deg: 127.6, size: obj.radius * 0.045, tilt: 0.10 },
          { name: 'Enceladus', color: 0xffffff, orbitR: obj.radius * 3.94, periodDays: 1.370218, L0Deg: 200.3, size: obj.radius * 0.052, tilt: 0.10 },
          { name: 'Tethys', color: 0xffffff, orbitR: obj.radius * 4.88, periodDays: 1.887802, L0Deg: 285.3, size: obj.radius * 0.060, tilt: 0.10 },
          { name: 'Dione', color: 0xffffff, orbitR: obj.radius * 6.25, periodDays: 2.736915, L0Deg: 254.7, size: obj.radius * 0.062, tilt: 0.10 },
          { name: 'Rhea', color: 0xffffff, orbitR: obj.radius * 8.73, periodDays: 4.518212, L0Deg: 359.2, size: obj.radius * 0.068, tilt: 0.10 },
          { name: 'Titan', color: 0xffffff, orbitR: obj.radius * 20.22, periodDays: 15.945421, L0Deg: 261.2, size: obj.radius * 0.088, tilt: 0.10 },
          { name: 'Iapetus', color: 0xffffff, orbitR: obj.radius * 58.94, periodDays: 79.3215, L0Deg: 76.4, size: obj.radius * 0.066, tilt: 0.25 }
        ],
        uranus: [
          { name: 'Miranda', color: 0xffffff, orbitR: obj.radius * 2.80, periodDays: 1.413479, L0Deg: 311.0, size: obj.radius * 0.068, vertical: true },
          { name: 'Titania', color: 0xffffff, orbitR: obj.radius * 4.25, periodDays: 8.705872, L0Deg: 24.6, size: obj.radius * 0.105, vertical: true },
          { name: 'Oberon', color: 0xffffff, orbitR: obj.radius * 5.85, periodDays: 13.463239, L0Deg: 283.1, size: obj.radius * 0.105, vertical: true }
        ],
        neptune: [
          { name: 'Triton', color: 0xffffff, orbitR: obj.radius * 5.80, periodDays: -5.876854, L0Deg: 264.5, size: obj.radius * 0.140, tilt: 0.32 }
        ],
        haumea: [
          { name: "Hi'iaka", color: 0xffffff, orbitR: obj.radius * 3.45, periodDays: 49.12, L0Deg: 131.8, size: obj.radius * 0.22, tilt: 0.45 },
          { name: 'Namaka', color: 0xffffff, orbitR: obj.radius * 2.55, periodDays: 18.28, L0Deg: 309.4, size: obj.radius * 0.16, tilt: -0.35 }
        ],
        eris: [
          { name: 'Dysnomia', color: 0xffffff, orbitR: obj.radius * 3.50, periodDays: 15.774, L0Deg: 80.2, size: obj.radius * 0.24, tilt: 0.22 }
        ],
        pluto: [
          { name: 'Charon', color: 0xffffff, orbitR: obj.radius * 3.10, periodDays: 6.387230, L0Deg: 223.1, size: obj.radius * 0.45, tilt: 0.18 }
        ]
      };
      if (PLANET_MOONS[obj.id]) {
        const REAL_MOON_TEX_URLS = {
          Io: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/io.jpg',
          Europa: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/europa.jpg',
          Ganymede: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/ganymede.jpg',
          Callisto: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/callisto.jpg',
          Titan: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/titan.jpg',
          Triton: 'https://cdn.jsdelivr.net/gh/Sanghel/solar-system-3d@develop/public/textures/satellites/triton.jpg',
          Mimas: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/mimas.jpg',
          Enceladus: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/enceladus.jpg',
          Tethys: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/tethys.jpg',
          Dione: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/dione.jpg',
          Rhea: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/rhea.jpg',
          Iapetus: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/iapetus.jpg',
          Phobos: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/phobos.jpg',
          Deimos: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/deimos.jpg',
          Miranda: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/miranda.jpg',
          Titania: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/titania.jpg',
          Oberon: 'https://cdn.jsdelivr.net/gh/hyqzz/Solar-Wanderer@main/public/textures/oberon.jpg'
        };
        const moonTexLoader = new THREE.TextureLoader();
        moonTexLoader.setCrossOrigin('anonymous');
        grp.userData.planetRadius = obj.radius;
        grp.userData.moons = PLANET_MOONS[obj.id].map(gm => {
          const isTitan = gm.name === 'Titan';
          const cachedMoonTex = window._moonTexCache && window._moonTexCache[gm.name];
          const moonMat = new THREE.MeshStandardMaterial({
            color: isTitan ? 0xffd596 : (cachedMoonTex ? 0xffffff : 0xcbd5e1),
            map: cachedMoonTex ? cachedMoonTex.map : null,
            bumpMap: cachedMoonTex ? cachedMoonTex.bumpMap : null,
            bumpScale: isTitan ? 0.002 : 0.055,
            emissive: 0x000000,
            emissiveIntensity: 0.0,
            roughness: (gm.name === 'Europa' || gm.name === 'Enceladus') ? 0.34 : (isTitan ? 0.68 : 0.90),
            transparent: false,
            opacity: 1.0,
            depthWrite: true,
            depthTest: true,
            fog: false
          });
          if (grp.userData.sunDirUniform) {
            applyCosmicLightingShader(moonMat, grp.userData.sunDirUniform, {
              isRocky: !isTitan,
              isMoonRim: !isTitan,
              isUltraRes: !isTitan
            });
          }
          if (!cachedMoonTex && !REAL_MOON_TEX_URLS[gm.name]) {
            if (!window._deferredPlanetTexQueue) window._deferredPlanetTexQueue = [];
            if (!window._deferredMoonTexByParent) window._deferredMoonTexByParent = {};
            if (!window._deferredMoonTexByParent[obj.id]) window._deferredMoonTexByParent[obj.id] = [];
            const moonTask = {
              id: obj.id + '_' + gm.name,
              done: false,
              tryCache: async function() {
                if (this.done || moonMat._hasRealMoonTex) return true;
                const cache = window._asTexCache;
                if (!cache) return false;
                const mBmp = await cache.getBitmap('moon_' + gm.name + '_v1');
                if (!mBmp || this.done || moonMat._hasRealMoonTex) return false;
                const bBmp = await cache.getBitmap('moon_' + gm.name + '_bump_v1');
                this.done = true;
                const texM = new THREE.Texture(mBmp);
                texM.anisotropy = 8;
                texM.wrapS = THREE.RepeatWrapping;
                texM.wrapT = THREE.ClampToEdgeWrapping;
                texM.needsUpdate = true;
                moonMat.map = texM;
                if (bBmp) {
                  const texB = new THREE.Texture(bBmp);
                  texB.anisotropy = 4;
                  texB.wrapS = THREE.RepeatWrapping;
                  texB.wrapT = THREE.ClampToEdgeWrapping;
                  texB.needsUpdate = true;
                  moonMat.bumpMap = texB;
                }
                moonMat.color.setHex(isTitan ? 0xffd596 : 0xffffff);
                moonMat.needsUpdate = true;
                return true;
              },
              apply: function() {
                if (this.done) return;
                this.done = true;
                if (moonMat._hasRealMoonTex) return;
                const mTex = makeMoonTexture(gm.name);
                if (!mTex || moonMat._hasRealMoonTex) return;
                moonMat.map = mTex.map;
                moonMat.bumpMap = mTex.bumpMap;
                moonMat.color.setHex(isTitan ? 0xffd596 : 0xffffff);
                moonMat.needsUpdate = true;
                const cache = window._asTexCache;
                if (cache && mTex.map && mTex.map.image) {
                  cache.saveCanvas('moon_' + gm.name + '_v1', mTex.map.image, 'image/webp', 0.90);
                  if (mTex.bumpMap && mTex.bumpMap.image) {
                    cache.saveCanvas('moon_' + gm.name + '_bump_v1', mTex.bumpMap.image, 'image/webp', 0.85);
                  }
                }
              }
            };
            window._deferredPlanetTexQueue.push(moonTask);
            window._deferredMoonTexByParent[obj.id].push(moonTask);
          }
          if (REAL_MOON_TEX_URLS[gm.name]) {
            moonTexLoader.load(REAL_MOON_TEX_URLS[gm.name], realMoonTex => {
              realMoonTex.anisotropy = 8;
              realMoonTex.wrapS = THREE.RepeatWrapping;
              realMoonTex.wrapT = THREE.ClampToEdgeWrapping;
              realMoonTex.minFilter = THREE.LinearMipmapLinearFilter;
              realMoonTex.magFilter = THREE.LinearFilter;
              moonMat._hasRealMoonTex = true;
              moonMat.map = realMoonTex;
              moonMat.bumpMap = realMoonTex;
              moonMat.bumpScale = isTitan ? 0.002 : 0.085;
              moonMat.color.setHex(isTitan ? 0xffd596 : 0xffffff);
              moonMat.needsUpdate = true;
            }, undefined, () => {
              if (!moonMat._hasRealMoonTex) {
                const mTex = makeMoonTexture(gm.name);
                if (mTex) {
                  moonMat.map = mTex.map;
                  moonMat.bumpMap = mTex.bumpMap;
                  moonMat.color.setHex(isTitan ? 0xffd596 : 0xffffff);
                  moonMat.needsUpdate = true;
                }
              }
            });
          }
          const mGeo = new THREE.SphereGeometry(gm.size, 64, 48);
          if (gm.irregular || gm.name === 'Dysnomia' || gm.name === 'Iapetus') {
            const mPos = mGeo.attributes.position;
            for (let vi = 0; vi < mPos.count; vi++) {
              const vx = mPos.getX(vi), vy = mPos.getY(vi), vz = mPos.getZ(vi);
              const vr = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
              const nx = vx / vr, ny = vy / vr, nz = vz / vr;
              let scale = 1.0;
              if (gm.name === 'Iapetus') {
                // 13km equatorial ridge around Iapetus
                scale += Math.exp(-Math.pow(ny / 0.085, 2)) * 0.055;
              } else {
                // Lumpy asteroid vertex displacement
                scale += (Math.sin(nx * 4.3 + ny * 3.1) * Math.cos(nz * 3.7) * 0.12 + Math.sin(ny * 7.1 - nz * 5.3) * 0.06);
                if (gm.name === 'Phobos') {
                  const stickDist = Math.hypot(nx - 0.65, ny - 0.15, nz - 0.74);
                  if (stickDist < 0.42) scale -= (1.0 - stickDist / 0.42) * 0.18;
                }
              }
              mPos.setXYZ(vi, vx * scale, vy * scale, vz * scale);
            }
            mGeo.computeVertexNormals();
          }
          const moon = new THREE.Mesh(mGeo, moonMat);
          if (gm.irregular) moon.scale.set(gm.irregular[0], gm.irregular[1], gm.irregular[2]);
          if (isTitan) {
            const titanHaze = new THREE.Mesh(
              new THREE.SphereGeometry(gm.size * 1.08, 40, 32),
              new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
                uniforms: { uColA: { value: new THREE.Color(0xf59e0b) }, uColB: { value: new THREE.Color(0x38bdf8) } },
                vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
                fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 uColA; uniform vec3 uColB; void main(){ float r=clamp(0.58-dot(-vN,vV),0.0,1.0); float a=pow(r,2.6)*0.65; vec3 c=mix(uColA,uColB,smoothstep(0.2,0.7,r)); gl_FragColor=vec4(c,a); }'
              })
            );
            moon.add(titanHaze);
          } else if (gm.name === 'Enceladus') {
            [-0.22, 0.0, 0.22].forEach((ox, ji) => {
              const plume = new THREE.Sprite(new THREE.SpriteMaterial({
                map: makeStarGlowTexture(0xbae6fd),
                transparent: true,
                opacity: ji === 1 ? 0.38 : 0.24,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
              }));
              plume.position.set(ox * gm.size, -gm.size * (1.28 + (ji === 1 ? 0.18 : 0.0)), (ji - 1) * gm.size * 0.12);
              plume.scale.set(gm.size * 1.25, gm.size * 2.6, 1);
              moon.add(plume);
            });
          } else if (gm.name === 'Io') {
            const ioPlume = new THREE.Sprite(new THREE.SpriteMaterial({
              map: makeStarGlowTexture(0xfb923c),
              transparent: true,
              opacity: 0.36,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              fog: false
            }));
            ioPlume.position.set(gm.size * 1.05, gm.size * 0.35, 0);
            ioPlume.scale.set(gm.size * 1.5, gm.size * 1.5, 1);
            moon.add(ioPlume);
          }
          moon.renderOrder = 6;
          moon.userData = gm;
          grp.add(moon);
          return moon;
        });
      }

      if (obj.isISS) {
        const issPivot = new THREE.Group();
        const R = obj.radius;

        // 1. Detailed Solar Array Blanket texture (fine PV cells + busbars + specular grid)
        const makeSolarTex = (bgHex, cellHex, lineHex) => {
          const c = document.createElement('canvas'); c.width = 128; c.height = 512;
          const g = c.getContext('2d');
          g.fillStyle = bgHex; g.fillRect(0, 0, 128, 512);
          for (let y = 0; y < 512; y += 8) {
            g.fillStyle = (y % 32 === 0) ? '#e2e8f0' : cellHex;
            g.fillRect(4, y, 120, y % 32 === 0 ? 2 : 5);
          }
          for (let x = 0; x <= 128; x += 16) {
            g.fillStyle = (x === 0 || x === 128) ? '#cbd5e1' : lineHex;
            g.fillRect(x, 0, 2, 512);
          }
          const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
        };
        const solarGoldTex = makeSolarTex('#7c3f0c', 'rgba(217,119,6,0.55)', 'rgba(254,215,170,0.22)');
        const solarBlueTex = makeSolarTex('#1e293b', 'rgba(51,65,85,0.65)', 'rgba(148,163,184,0.30)');

        // 2. Integrated Truss lattice texture
        const trC = document.createElement('canvas'); trC.width = 512; trC.height = 64;
        const trG = trC.getContext('2d');
        trG.fillStyle = '#cbd5e1'; trG.fillRect(0, 0, 512, 64);
        trG.strokeStyle = '#475569'; trG.lineWidth = 4;
        for (let x = 0; x < 512; x += 32) {
          trG.beginPath(); trG.moveTo(x, 0); trG.lineTo(x + 32, 64); trG.moveTo(x + 32, 0); trG.lineTo(x, 64); trG.stroke();
          trG.fillStyle = '#f8fafc'; trG.fillRect(x - 2, 0, 5, 64);
        }
        const trussTex = new THREE.CanvasTexture(trC); trussTex.wrapS = THREE.RepeatWrapping; trussTex.repeat.set(3, 1);

        // 3. Module hull panel texture (white MLI blankets, ribs, docking rings)
        const modC = document.createElement('canvas'); modC.width = 256; modC.height = 256;
        const modG = modC.getContext('2d');
        modG.fillStyle = '#e2e8f0'; modG.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 32) {
          modG.fillStyle = '#94a3b8'; modG.fillRect(0, y, 256, 3);
          modG.fillStyle = '#f8fafc'; modG.fillRect(0, y + 3, 256, 12);
        }
        for (let x = 0; x < 256; x += 32) {
          modG.fillStyle = 'rgba(71,85,105,0.35)'; modG.fillRect(x, 0, 2, 256);
        }
        const modTex = new THREE.CanvasTexture(modC);

        const whiteMetal = new THREE.MeshStandardMaterial({ map: modTex, color: 0xf8fafc, metalness: 0.42, roughness: 0.36, emissive: 0x64748b, emissiveIntensity: 0.18, fog: false });
        const trussMat = new THREE.MeshStandardMaterial({ map: trussTex, color: 0xf1f5f9, metalness: 0.55, roughness: 0.40, emissive: 0x475569, emissiveIntensity: 0.22, fog: false });
        const goldFoilMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25, emissive: 0x78350f, emissiveIntensity: 0.22, fog: false });
        const radMat = new THREE.MeshStandardMaterial({ map: modTex, color: 0xffffff, metalness: 0.18, roughness: 0.32, emissive: 0xcbd5e1, emissiveIntensity: 0.24, side: THREE.DoubleSide, fog: false });
        const solarGoldMat = new THREE.MeshStandardMaterial({ map: solarGoldTex, color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.30, metalness: 0.62, roughness: 0.26, side: THREE.DoubleSide, fog: false });
        const solarBlueMat = new THREE.MeshStandardMaterial({ map: solarBlueTex, color: 0x94a3b8, emissive: 0x1e293b, emissiveIntensity: 0.32, metalness: 0.75, roughness: 0.20, side: THREE.DoubleSide, fog: false });

        // Main integrated horizontal truss + SARJ rotary joints
        const truss = new THREE.Mesh(new THREE.BoxGeometry(R * 4.2, R * 0.14, R * 0.16), trussMat);
        issPivot.add(truss);
        [-0.92, 0.92].forEach(jx => {
          const sarj = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.13, R * 0.13, R * 0.14, 12), goldFoilMat);
          sarj.rotation.z = Math.PI * 0.5;
          sarj.position.set(R * jx, 0, 0);
          issPivot.add(sarj);
        });

        // Central pressurized stack (Destiny + Harmony + Zvezda + Zarya + PMA nodes)
        const mainHab = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.15, R * 0.15, R * 1.85, 20), whiteMetal);
        mainHab.rotation.x = Math.PI * 0.5;
        mainHab.position.set(0, -R * 0.05, R * 0.12);
        issPivot.add(mainHab);
        [-0.38, 0.18, 0.68].forEach(rz => {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.175, R * 0.175, R * 0.07, 16), goldFoilMat);
          ring.rotation.x = Math.PI * 0.5;
          ring.position.set(0, -R * 0.05, R * rz);
          issPivot.add(ring);
        });

        // Side labs (Columbus + Kibo + JEM exposed platform)
        const sideLabs = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.13, R * 0.13, R * 1.25, 16), whiteMetal);
        sideLabs.rotation.z = Math.PI * 0.5;
        sideLabs.position.set(R * 0.08, -R * 0.14, R * 0.44);
        issPivot.add(sideLabs);

        // Cupola & docked Soyuz/Progress with small solar wings
        const cupola = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.06, R * 0.09, R * 0.10, 10), goldFoilMat);
        cupola.position.set(0, -R * 0.21, R * 0.18);
        issPivot.add(cupola);
        const soyuz = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.075, R * 0.095, R * 0.46, 14), whiteMetal);
        soyuz.rotation.x = Math.PI * 0.5;
        soyuz.position.set(0, -R * 0.05, -R * 1.02);
        issPivot.add(soyuz);
        const soyuzWing = new THREE.Mesh(new THREE.BoxGeometry(R * 0.56, R * 0.015, R * 0.12), solarBlueMat);
        soyuzWing.position.set(0, -R * 0.05, -R * 1.05);
        issPivot.add(soyuzWing);

        // 6 White thermal radiator panels (3 left + 3 right behind central truss, angled like photo)
        [-0.58, -0.40, -0.22, 0.22, 0.40, 0.58].forEach(rx => {
          const rad = new THREE.Mesh(new THREE.BoxGeometry(R * 0.15, R * 0.015, R * 0.58), radMat);
          rad.position.set(R * rx, R * 0.08, -R * 0.36);
          rad.rotation.x = -0.18;
          issPivot.add(rad);
        });

        // 8 Dual-blanket Solar Array Wings (upper: cool specular blue-silver; lower: warm copper-gold)
        [-1.74, -1.24, 1.24, 1.74].forEach(px => {
          [-1, 1].forEach(py => {
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.016, R * 0.016, R * 1.78, 6), trussMat);
            mast.position.set(R * px, R * py * 0.94, 0);
            issPivot.add(mast);
            const matWing = py > 0 ? solarBlueMat : solarGoldMat;
            [-0.105, 0.105].forEach(bx => {
              const blanket = new THREE.Mesh(new THREE.BoxGeometry(R * 0.165, R * 1.62, R * 0.015), matWing);
              blanket.position.set(R * (px + bx), R * py * 0.96, 0);
              issPivot.add(blanket);
            });
          });
        });

        issPivot.rotation.set(0.32, -0.22, 0.10);
        grp.userData.issPivot = issPivot;
        grp.add(issPivot);
      }

      if (obj.isComet) {
        if (!grp.userData.sunDirUniform) grp.userData.sunDirUniform = { value: computeSunDirForObj(obj) };
        const comaCore = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius * 0.16, 20, 16),
          new THREE.MeshBasicMaterial({ color: 0xf0fdfa, fog: false })
        );
        grp.add(comaCore);
        const innerComa = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeStarGlowTexture(0x99f6e4),
          transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        innerComa.scale.set(obj.radius * 2.2, obj.radius * 2.2, 1);
        grp.add(innerComa);
        const comaGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeStarGlowTexture(0x2dd4bf),
          transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        comaGlow.scale.set(obj.radius * 5.4, obj.radius * 5.4, 1);
        grp.add(comaGlow);

        const makeTailShaderMat = (colHex, baseAlpha, spread, curveAmt, streamerFreq) => new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
          uniforms: {
            uCol: { value: new THREE.Color(colHex) },
            uAlpha: { value: baseAlpha },
            uSpread: { value: spread },
            uCurve: { value: curveAmt },
            uFreq: { value: streamerFreq }
          },
          vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            precision highp float;
            varying vec2 vUv;
            uniform vec3 uCol;
            uniform float uAlpha, uSpread, uCurve, uFreq;
            float hash21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
            float noise2(vec2 p) {
              vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            void main() {
              float y = vUv.y;
              float x = (vUv.x - 0.5) * 2.0 - uCurve * y * y;
              float w = mix(0.12, uSpread, pow(y, 0.72));
              float radial = exp(-(x * x) / (w * w));
              float axial = smoothstep(0.0, 0.04, y) * exp(-y * 2.45) * (1.0 - smoothstep(0.78, 1.0, y));
              float streamer = 0.72 + 0.38 * noise2(vec2(x * uFreq, y * 5.5));
              float a = radial * axial * streamer * uAlpha;
              gl_FragColor = vec4(uCol * a, 1.0);
            }
          `
        });

        const tailsPivot = new THREE.Group();
        const addCrossedTail = (w, len, mat, rotZ) => {
          const g1 = new THREE.PlaneGeometry(w, len, 1, 1);
          g1.translate(0, len * 0.5, 0);
          const m1 = new THREE.Mesh(g1, mat);
          const m2 = new THREE.Mesh(g1, mat);
          m2.rotation.y = Math.PI * 0.5;
          const wrap = new THREE.Group();
          wrap.add(m1, m2);
          wrap.rotation.z = rotZ;
          tailsPivot.add(wrap);
        };
        addCrossedTail(obj.radius * 4.6, obj.radius * 16.0, makeTailShaderMat(0xfde68a, 0.34, 0.58, 0.24, 5.0), 0.14);
        addCrossedTail(obj.radius * 2.6, obj.radius * 21.0, makeTailShaderMat(0x38bdf8, 0.52, 0.30, 0.0, 11.0), 0.0);
        grp.userData.cometTailsPivot = tailsPivot;
        grp.add(tailsPivot);
      }

      if (obj.isBlackHole) {
        grp.lookAt(0, 0, 0);
        const bhShaderMat = new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0.0 } },
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          fog: false,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            precision highp float;
            uniform float uTime;
            varying vec2 vUv;
            float hash21(vec2 p) {
              p = fract(p * vec2(127.1, 311.7));
              p += dot(p, p + 34.5);
              return fract(p.x * p.y);
            }
            float noise2(vec2 p) {
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                         mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float fbm(vec2 p) {
              float v = 0.0, a = 0.5;
              for (int i = 0; i < 5; i++) {
                v += a * noise2(p);
                p = p * 2.06 + vec2(5.1, 3.7);
                a *= 0.5;
              }
              return v;
            }
            void main() {
              vec2 p = vUv * 2.0 - 1.0;
              // Slight tilt for cinematic Gargantua angle
              float cs = 0.985, sn = -0.174;
              vec2 pr = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
              float r = length(pr);
              float ang = atan(pr.y, pr.x);

              // Event horizon shadow & razor-sharp photon ring
              float shadowR = 0.215;
              float shadowMask = smoothstep(shadowR - 0.012, shadowR + 0.008, r);
              float doppler = 0.65 + 0.55 * clamp(-pr.x / max(0.08, r), -1.0, 1.0);
              float photonRing = exp(-pow((r - (shadowR + 0.008)) / 0.011, 2.0)) * (1.15 + 0.45 * doppler);

              // Gravitationally lensed upper & lower Einstein arcs (bent back-side of accretion disk)
              float arcRing = exp(-pow((r - (shadowR + 0.042)) / 0.036, 2.0)) * smoothstep(0.05, 0.35, abs(pr.y) / max(0.01, r));
              float arcLower = exp(-pow((r - (shadowR + 0.025)) / 0.020, 2.0)) * smoothstep(0.02, 0.30, -pr.y / max(0.01, r)) * 0.72;
              float arcSwirl = 0.55 + 0.55 * fbm(vec2(ang * 4.0 - uTime * 0.55, r * 18.0));

              // Main relativistic equatorial accretion disk (tilted ellipse)
              vec2 dp = vec2(pr.x, pr.y * 4.1);
              float rd = length(dp);
              float angD = atan(dp.y, dp.x);
              float diskBand = smoothstep(shadowR * 0.95, shadowR * 1.18, rd) * exp(-max(0.0, rd - shadowR * 1.12) * 3.1);
              // Only show back half of disk behind shadow, front half in front of shadow
              float inFront = smoothstep(0.02, -0.04, pr.y);
              float diskVis = mix(shadowMask, 1.0, inFront);
              float spiral = fbm(vec2(rd * 16.0 - uTime * 0.18, angD * 3.5 + rd * 8.0 - uTime * 0.75));
              float streaks = 0.45 + 0.85 * pow(spiral, 1.35);
              float diskInt = diskBand * streaks * diskVis * (0.72 + 0.62 * doppler);

              // Relativistic color palette: hot blue-white inner/approaching side -> amber-orange outer/receding
              vec3 hotCore = vec3(1.0, 0.96, 0.88);
              vec3 blueShift = vec3(0.84, 0.92, 1.0);
              vec3 warmPlasma = vec3(1.0, 0.54, 0.16);
              vec3 deepAmber = vec3(0.75, 0.18, 0.04);

              float heat = clamp((1.15 - (rd - shadowR) * 1.8) * (0.75 + 0.35 * doppler), 0.0, 1.0);
              vec3 diskCol = mix(deepAmber, warmPlasma, smoothstep(0.0, 0.45, heat));
              diskCol = mix(diskCol, hotCore, smoothstep(0.45, 0.92, heat));
              diskCol = mix(diskCol, blueShift, clamp(-pr.x * 0.45, 0.0, 0.35) * heat);

              vec3 arcCol = mix(warmPlasma, hotCore, clamp(arcSwirl * 0.85, 0.0, 1.0)) * (arcRing + arcLower) * arcSwirl * (0.85 + 0.35 * doppler);
              vec3 ringCol = mix(warmPlasma, hotCore, 0.78) * photonRing;

              // Outer subtle gravitational halo
              float outerHalo = exp(-r * 3.6) * 0.18 * shadowMask;
              vec3 col = diskCol * diskInt * 1.55 + arcCol * 1.15 + ringCol + warmPlasma * outerHalo;

              // Keep event horizon pitch black inside shadowR when not occluded by front disk
              float coreBlack = (1.0 - shadowMask) * (1.0 - clamp(diskInt * inFront * 1.4, 0.0, 1.0));
              float vig = 1.0 - smoothstep(0.76, 1.0, r);
              col *= vig;
              float lum = max(col.r, max(col.g, col.b));
              float alpha = clamp(max(coreBlack, lum * 1.15), 0.0, 1.0) * vig;
              gl_FragColor = vec4(col, alpha);
            }
          `
        });
        const bhPlane = new THREE.Mesh(new THREE.PlaneGeometry(obj.radius * 9.0, obj.radius * 9.0), bhShaderMat);
        bhPlane.renderOrder = 2;
        grp.add(bhPlane);
        grp.userData.bhShaderMat = bhShaderMat;
      }

      scene.add(grp);
      celestialMeshes[obj.id] = grp;
    });

    function resize3D() {
      const box = skyCanvas.parentElement;
      if (!box || box.clientWidth === 0) return;
      renderer.setSize(box.clientWidth, box.clientHeight, false);
      camera.aspect = box.clientWidth / box.clientHeight;
      camera.updateProjectionMatrix();
    }

    // Touch drag to pan telescope Az/Alt
    let dragging = false, activePointerId = null, lastX = 0, lastY = 0;
    window._camVelAz = 0; window._camVelAlt = 0; window._lastDragMoveMs = 0;
    skyCanvas.addEventListener('pointerdown', e => {
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      if (skyCanvas.setPointerCapture) { try { skyCanvas.setPointerCapture(e.pointerId); } catch (_) {} }
      if (e.cancelable) e.preventDefault();
      dragging = true;
      window._userDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      window._camVelAz = 0; window._camVelAlt = 0;
    });
    window.addEventListener('pointermove', e => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      if (e.cancelable) e.preventDefault();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (nakedEyeMode && laptopViewMode) {
        if (!isGoToSlewing) {
          const lapFov = Math.max(getMinScopeFov(), Math.min(45, Math.max(0.85, Math.min(28, (82 / Math.max(1, getMagnification())) * 0.72)) / laptopZoom));
          const sens = Math.max(0.0000001, lapFov * 0.0020);
          scopeAz -= dx * sens;
          scopeAlt = clampScopeAlt(scopeAlt + dy * sens); window._eqLockedRaDec = null;
          updateScopeHUD();
        }
        return;
      }
      if (nakedEyeMode && manualSteerMode && !isGoToSlewing) {
        const sens = 0.22;
        scopeAz -= dx * sens;
        scopeAlt = clampScopeAlt(scopeAlt + dy * sens); window._eqLockedRaDec = null;
        updateScopeHUD();
        return;
      }
      const mag = nakedEyeMode ? 1 : getMagnification();
      const curFov = nakedEyeMode ? 58 : Math.max(getMinScopeFov(), Math.min(48, 82 / Math.max(1, mag)));
      const sens = Math.max(0.0000001, curFov * 0.0020);
      const dAz = -dx * sens, dAlt = dy * sens;
      window._camVelAz = window._camVelAz * 0.45 + dAz * 0.55;
      window._camVelAlt = window._camVelAlt * 0.45 + dAlt * 0.55;
      window._lastDragMoveMs = performance.now();
      window._lastUserInputMs = window._lastDragMoveMs;
      if (nakedEyeMode) {
        camAz += dAz;
        camAlt = Math.max((typeof getLocation === 'function' && getLocation().id === 'orbit') ? -48 : -18, Math.min(88, camAlt + dAlt));
      } else {
        scopeAz += dAz;
        scopeAlt = clampScopeAlt(scopeAlt + dAlt); window._eqLockedRaDec = null;
        camAz = scopeAz;
        camAlt = scopeAlt;
      }
      updateScopeHUD();
    });
    const _endDrag = (e) => {
      if (!dragging) return;
      if (e && e.pointerId !== undefined && activePointerId !== null && e.pointerId !== activePointerId) return;
      dragging = false;
      activePointerId = null;
      window._userDragging = false;
      window._lastUserInputMs = performance.now();
      if (performance.now() - (window._lastDragMoveMs || 0) > 70) {
        window._camVelAz = 0; window._camVelAlt = 0;
      }
      if (typeof eqTracking !== 'undefined' && eqTracking && (!nakedEyeMode || laptopViewMode || manualSteerMode) && !isGoToSlewing) {
        if (!nakedEyeMode) {
          scopeAz = camAz = visualCamAz;
          scopeAlt = camAlt = visualCamAlt;
        }
        const nearAfter = getNearestObjectInView();
        if (nearAfter && nearAfter.obj && (nearAfter.obj.id === 'iss' || (typeof getLocation === 'function' && getLocation().id === 'orbit' && (nearAfter.obj.id === 'moon' || nearAfter.obj.id === 'earth_l2')))) {
          window._eqLockedObjId = nearAfter.obj.id;
          window._eqLockedRaDec = null;
        } else {
          window._eqLockedObjId = null;
          window._eqLockedRaDec = azAltToRaDec(scopeAz, scopeAlt);
        }
        updateScopeHUD();
      }
    };
    window.addEventListener('pointerup', _endDrag);
    window.addEventListener('pointercancel', _endDrag);

    function shortestAzDiff(targetAz, curAz) {
      return ((targetAz - curAz + 540) % 360) - 180;
    }
    function getNearestObjectInView() {
      const mag = getMagnification();
      const curFov = nakedEyeMode ? 58 : Math.max(getMinScopeFov(), Math.min(48, 82 / Math.max(1, mag)));
      const lockRadius = Math.max(nakedEyeMode ? 4.0 : 0.08, curFov * 0.45);
      let best = null, bestDist = 999;
      const allTargets = activeRareEvent ? [...CELESTIAL_OBJECTS, activeRareEvent] : CELESTIAL_OBJECTS;
      const isOrbit = (typeof getLocation === 'function' && getLocation().id === 'orbit');
      allTargets.forEach(obj => {
        if (isOrbit && obj.id === 'iss') return;
        if (!isOrbit && obj.isL2Only) return;
        const oc = getObjectCoords(obj);
        const d = Math.hypot(shortestAzDiff(oc.az, (nakedEyeMode && laptopViewMode) ? scopeAz : camAz), oc.alt - ((nakedEyeMode && laptopViewMode) ? scopeAlt : camAlt));
        if (d < lockRadius && d < bestDist) {
          best = obj;
          bestDist = d;
        }
      });
      return { obj: best, dist: bestDist };
    }

    function getIdealFocusForObj(obj) {
      if (!obj) return focusVal;
      const bf = getBarlowFactor();
      const barlowShift = bf > 1 ? (bf >= 10 ? 12 : (bf >= 7 ? 10 : (bf === 5 ? 8 : (bf === 3 ? 6 : 4)))) : 0;
      const baseF = Number.isFinite(obj.idealFocus) ? obj.idealFocus : 50;
      return Math.min(100, baseF + barlowShift);
    }

    function getFocusQuality(obj) {
      if (!obj) return 0;
      const targetF = getIdealFocusForObj(obj);
      const diff = Math.abs(focusVal - targetF);
      return Math.max(0, Math.round(100 - diff * 3.2));
    }


    window.ensurePlanetTextures = function(objId) {
      if (!objId) return;
      if (window._deferredPlanetTexMap) {
        const t = window._deferredPlanetTexMap[objId];
        if (t && !t.done) t.apply();
      }
      if (window._deferredMoonTexByParent && window._deferredMoonTexByParent[objId]) {
        window._deferredMoonTexByParent[objId].forEach(mt => {
          if (mt && !mt.done) mt.apply();
        });
      }
    };
    window.startBackgroundTexPipeline = async function() {
      const waitSplash = () => new Promise(res => {
        const chk = () => window._bootSplashDone ? res() : setTimeout(chk, 150);
        chk();
      });
      await waitSplash();
      if (typeof window.runL2UpgradePipeline === 'function') {
        try { window.runL2UpgradePipeline(); } catch (_) {}
      }
      const q = window._deferredPlanetTexQueue || [];
      // 1. Fast IndexedDB cache pass (non-blocking, ~5ms per cached texture)
      for (let i = 0; i < q.length; i++) {
        const t = q[i];
        if (t && !t.done && typeof t.tryCache === 'function') {
          try { await t.tryCache(); } catch (_) {}
        }
      }
      // 2. Gentle idle pass for any remaining uncached textures (only when not dragging/gliding)
      let idx = 0;
      function scheduleIdle(delay) {
        if (typeof requestIdleCallback === 'function') {
          setTimeout(() => requestIdleCallback(runNext, { timeout: 2000 }), delay);
        } else {
          setTimeout(runNext, delay);
        }
      }
      function runNext() {
        while (idx < q.length && q[idx].done) idx++;
        if (idx >= q.length) return;
        const idleMs = performance.now() - (window._lastUserInputMs || 0);
        const moving = Math.abs(window._camVelAz || 0) > 0.001 || Math.abs(window._camVelAlt || 0) > 0.001;
        if (window._userDragging || moving || idleMs < 2400) {
          scheduleIdle(650);
          return;
        }
        try { q[idx].apply(); } catch (_) {}
        idx++;
        if (idx < q.length) scheduleIdle(900);
      }
      scheduleIdle(1200);
    };
