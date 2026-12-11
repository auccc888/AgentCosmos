    CELESTIAL_OBJECTS.forEach(obj => {
      const grp = new THREE.Group();
      const oc0 = getObjectCoords(obj);
      const pos = azAltToVec(oc0.az, oc0.alt, 170);
      grp.userData.objRef = obj;
      grp.position.copy(pos);

      if (obj.isCluster) {
        const cType = obj.clusterType || 'open';
        const cCount = cType === 'globular' ? 320 : cType === 'double' ? 240 : cType === 'pleiades' ? 110 : 180;
        const cPos = [], cCol = [];
        let cs = 9187 + (obj.id.charCodeAt(0) * 131);
        const crand = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };
        if (cType === 'pleiades') {
          // Blue reflection nebulosity around Merope/Maia
          const neb = new THREE.Sprite(new THREE.SpriteMaterial({
            map: makeStarGlowTexture(0x60a5fa), color: 0x93c5fd, transparent: true, opacity: 0.42,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: false
          }));
          neb.scale.set(obj.radius * 3.8, obj.radius * 2.8, 1);
          grp.add(neb);
        }
        for (let i = 0; i < cCount; i++) {
          let sx = 0, sy = 0, sz = 0;
          const rScale = obj.radius * (cType === 'globular' ? 1.6 : 2.4);
          if (cType === 'double') {
            const lobe = i % 2 === 0 ? -0.62 * rScale : 0.62 * rScale;
            const rad = Math.pow(crand(), 1.6) * rScale * 0.72;
            const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
            sx = lobe + rad * Math.sin(ph) * Math.cos(th);
            sy = rad * Math.sin(ph) * Math.sin(th);
            sz = rad * Math.cos(ph);
          } else {
            const pwr = cType === 'globular' ? 2.4 : 1.35;
            const rad = Math.pow(crand(), pwr) * rScale;
            const th = crand() * Math.PI * 2, ph = Math.acos(2 * crand() - 1);
            sx = rad * Math.sin(ph) * Math.cos(th);
            sy = rad * Math.sin(ph) * Math.sin(th);
            sz = rad * Math.cos(ph);
          }
          cPos.push(sx, sy, sz);
          const col = new THREE.Color(cType === 'pleiades' ? 0x93c5fd : cType === 'globular' ? (crand() > 0.35 ? 0xfef3c7 : 0xfdba74) : (crand() > 0.4 ? 0xe0f2fe : 0xfef08a));
          const br = 0.55 + crand() * 0.65;
          cCol.push(col.r * br, col.g * br, col.b * br);
        }
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
        cGeo.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
        const cMat = new THREE.PointsMaterial({
          map: makeRoundStarTexture(), size: obj.radius * 0.24, vertexColors: true,
          transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        });
        const cPts = new THREE.Points(cGeo, cMat);
        grp.userData.clusterMat = cMat;
        grp.userData.clusterBaseSize = obj.radius * 0.24;
        grp.add(cPts);
        const gSp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeStarGlowTexture(obj.color), transparent: true, opacity: 0.72,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        }));
        gSp.scale.set(2.8, 2.8, 1);
        grp.userData.glintSprite = gSp;
        grp.add(gSp);
      } else       if (obj.isNebula || obj.isGalaxy) {
        grp.lookAt(0, 0, 0);
        const sSize = obj.isGalaxy ? obj.radius * 5.6 : obj.radius * 4.8;
        if (obj.isGalaxy) {
          // 16K-grade M31 Andromeda matching real astrophotography: compact creamy-gold core, warm amber-brown dust lanes, silky lavender-blue outer arms
          const m31Mat = new THREE.ShaderMaterial({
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

                // Tightly wound logarithmic spiral arms
                float spiralPhase = 2.0 * angw - 9.2 * log(max(rw, 0.032));
                float armMain = pow(0.5 + 0.5 * cos(spiralPhase), 2.3);
                float armSub = pow(0.5 + 0.5 * cos(spiralPhase * 2.0 + 1.1 + fbm(dw * 10.0) * 1.4), 2.8) * 0.42;
                float armDensity = clamp(armMain * 0.74 + armSub * 0.36, 0.0, 1.0);
                float armClouds = fbm(dw * 13.0);
                float fineClouds = noise2(dw * 40.0) * 0.6 + noise2(dw * 88.0) * 0.4;

                // Fine stellar grain
                float grain1 = pow(hash21(floor(d * 320.0)), 12.0);
                float grain2 = pow(hash21(floor(d * 600.0)), 14.0);
                float starGrain = (grain1 * 0.55 + grain2 * 0.45) * diskEnv * (0.35 + 0.65 * armDensity);

                float h2Mask = smoothstep(0.62, 0.88, armMain) * smoothstep(0.64, 0.88, fineClouds) * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.52, 0.86, r));

                // Natural creamy-white bulge + subtle warm-tan inner disk + cool lavender-blue outer arms
                vec3 bulgeCol = mix(vec3(0.92, 0.84, 0.74), vec3(1.0, 0.97, 0.92), clamp(exp(-r * 8.0), 0.0, 1.0));
                vec3 diskCol = mix(vec3(0.86, 0.78, 0.70), vec3(0.44, 0.52, 0.96), smoothstep(0.12, 0.46, r));
                vec3 armCol = mix(diskCol, vec3(0.48, 0.48, 0.98), 0.55 * armMain * smoothstep(0.16, 0.55, r));
                armCol = mix(armCol, vec3(0.92, 0.42, 0.66), h2Mask * 0.38);

                float armLight = diskEnv * (0.36 + 0.72 * armDensity) * (0.58 + 0.50 * armClouds + 0.24 * fineClouds);
                vec3 galLight = bulgeCol * core + armCol * (armLight + starGrain * 0.42);

                // Subtle dark sepia-brown dust lanes without turning the disk orange
                float dustPhase = spiralPhase + 0.92;
                float dustArm = pow(0.5 + 0.5 * cos(dustPhase), 2.8);
                float dustFil = fbm(dw * 18.0 + vec2(3.7, 9.2));
                float dustFine = noise2(dw * 46.0 + warp * 3.8);
                float dustRing = smoothstep(0.10, 0.22, r) * (1.0 - smoothstep(0.48, 0.84, r));
                float nearSide = smoothstep(-0.22, 0.28, d.y);
                float dustDepth = dustRing * (0.34 + 0.66 * nearSide) * (dustArm * 0.65 + 0.35) * smoothstep(0.36, 0.84, dustFil * 0.70 + dustFine * 0.30);
                galLight *= exp(-dustDepth * vec3(1.25, 1.65, 2.05));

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
                float alpha = clamp(max(galLight.r, max(galLight.g, galLight.b)), 0.0, 1.0) * vig;
                float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                gl_FragColor = vec4(max(vec3(0.0), galLight * alpha + dither * vig), 1.0);
              }
            `
          });
          grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m31Mat));
        } else {
          // 16K-grade procedural GPU shader for Orion Nebula (M42 + M43 + Fish Mouth + Trapezium + H-alpha/O-III wings)
          const m42Mat = new THREE.ShaderMaterial({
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
                for (int i = 0; i < 5; i++) {
                  v += a * noise2(p);
                  p = rot * p * 2.06 + vec2(7.3, 13.1);
                  a *= 0.5;
                }
                return v;
              }
              float starDot(vec2 p, vec2 c, float rad) {
                float d = length(p - c);
                float core = exp(-d * d / (rad * rad));
                float halo = exp(-d / (rad * 4.5)) * 0.35;
                float spike = (exp(-abs(p.x - c.x) * 260.0) * exp(-abs(p.y - c.y) * 28.0) +
                               exp(-abs(p.y - c.y) * 260.0) * exp(-abs(p.x - c.x) * 28.0)) * 0.45;
                return core + halo + spike;
              }

              void main() {
                vec2 p = vUv * 2.0 - 1.0;
                vec2 center = vec2(-0.08, 0.08);
                vec2 q = p - center;
                float r = length(q);
                float ang = atan(q.y, q.x);

                vec2 warp1 = vec2(fbm(q * 3.4 + vec2(1.2, 4.1)), fbm(q * 3.4 + vec2(6.3, 2.7))) - 0.5;
                vec2 warp2 = vec2(fbm(q * 7.8 + warp1 * 1.8), fbm(q * 7.8 + warp1 * 1.8 + vec2(4.4, 8.1))) - 0.5;
                vec2 qw = q + warp1 * 0.16 + warp2 * 0.06;

                // Sweeping Hubble M42 silhouette: cyan-blue left curtain, rose basin below, rust-copper right cloud
                float wingAngle = cos(ang - 0.28) * 0.34 + sin(ang * 2.0 + 0.8) * 0.22;
                float env = exp(-length(qw * vec2(0.88, 1.05)) * (2.15 - wingAngle));
                float fil = fbm(qw * 6.8 + vec2(cos(ang), sin(ang)) * 1.1);
                float wisp = 0.5 + 0.5 * sin(ang * 7.0 + fbm(qw * 9.0) * 5.2);
                float gasDensity = env * (0.42 + 0.56 * fil + 0.24 * wisp);

                // Controlled creamy-gold Huygens/Trapezium core (detailed wisps, never blown-out)
                float coreDetail = 0.72 + 0.45 * fbm(qw * 22.0);
                float coreGlow = (exp(-r * 11.5) * 0.65 + exp(-r * 4.6) * 0.28) * coreDetail;
                vec3 huygensCol = vec3(1.00, 0.93, 0.80);

                // Hubble color zones matching 83026.jpg
                vec3 hAlphaPink = vec3(0.86, 0.28, 0.50);
                vec3 o3Teal = vec3(0.34, 0.70, 0.80);
                vec3 copperOrange = vec3(0.90, 0.42, 0.20);
                vec3 warmOchre = vec3(0.76, 0.50, 0.28);
                vec3 deepSlate = vec3(0.22, 0.38, 0.52);

                // Lower pink basin + left teal-cyan veil + right copper/orange cloud
                vec3 nebCol = mix(hAlphaPink, warmOchre, smoothstep(-0.15, 0.35, q.x + warp1.x * 0.15) * 0.65);
                nebCol = mix(nebCol, copperOrange, smoothstep(0.14, 0.56, q.x + warp1.x * 0.2) * (0.45 + 0.55 * fil) * 0.85);
                nebCol = mix(nebCol, o3Teal, (1.0 - smoothstep(-0.36, -0.02, q.x + warp1.x * 0.12)) * (1.0 - smoothstep(-0.35, 0.25, q.y)) * 0.82);
                nebCol = mix(nebCol, deepSlate, smoothstep(0.45, 0.90, r) * 0.50);

                vec3 col = nebCol * gasDensity * 1.25 + huygensCol * coreGlow;

                // Smooth, velvety Fish Mouth dark dust lane (zero harsh cutouts)
                vec2 fm = q - vec2(-0.20, 0.07);
                float fmDist = abs(fm.y - fm.x * 0.26 + (warp1.y * 0.05));
                float fmMask = smoothstep(-0.42, 0.02, q.x) * (1.0 - smoothstep(-0.10, 0.05, q.x)) * exp(-fmDist * 11.0);
                float softDust = smoothstep(0.44, 0.88, fbm(qw * 6.2 + vec2(3.1, 7.4)));
                float darkWedge = clamp(fmMask * 0.82 + smoothstep(0.14, 0.48, r) * softDust * 0.42, 0.0, 0.86);
                col *= exp(-darkWedge * vec3(1.1, 1.55, 1.95));

                // M43 (De Mairan's Nebula) pink-violet upper-left lobe
                vec2 m43q = p - vec2(-0.26, 0.42);
                vec2 m43w = m43q + warp1 * 0.04;
                float m43Env = exp(-length(m43w * vec2(1.12, 0.95)) * 6.8) * (0.62 + 0.50 * fbm(m43w * 10.0));
                vec3 m43Col = mix(vec3(0.86, 0.34, 0.56), vec3(1.0, 0.88, 0.94), exp(-length(m43q) * 14.0));
                col += m43Col * m43Env * 0.92;

                // Trapezium stars + M43 central star + bright blue bottom-right star (theta2/LP Ori)
                float trap =
                  starDot(p, center + vec2(-0.014, 0.012), 0.007) +
                  starDot(p, center + vec2(0.016, 0.007), 0.008) +
                  starDot(p, center + vec2(-0.005, -0.015), 0.007) +
                  starDot(p, center + vec2(0.013, -0.016), 0.006);
                col += vec3(0.92, 0.97, 1.0) * trap * 0.85;
                col += vec3(1.0, 0.92, 0.96) * starDot(p, vec2(-0.26, 0.42), 0.010) * 0.85;
                col += vec3(0.68, 0.86, 1.0) * starDot(p, vec2(0.24, -0.36), 0.013) * 1.15;

                float vig = pow(1.0 - smoothstep(0.38, 0.95, length(p)), 1.8);
                col *= vig;
                float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * vig;
                float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
                gl_FragColor = vec4(max(vec3(0.0), col * alpha + dither * vig), 1.0);
              }
            `
          });
          grp.add(new THREE.Mesh(new THREE.PlaneGeometry(sSize, sSize), m42Mat));
        }

        // Fine pinpoint foreground stars (natural circular distribution + realistic O/B/A/G/K colors)
        const starCount = obj.isGalaxy ? 340 : 120;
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
        grp.add(new THREE.Points(pGeo, new THREE.PointsMaterial({ map: makeRoundStarTexture(), size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
      } else {
        const maxTex = (renderer && renderer.capabilities) ? renderer.capabilities.maxTextureSize : 2048;
        const maps = obj.isBlackHole
          ? null
          : (obj.id === 'pluto' ? makeHiResPlutoMap(maxTex) : (obj.id === 'uranus' ? makeHiResUranusMap(maxTex) : (['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id) ? makeHiResDwarfMap(obj.id, maxTex) : makePlanetMaps(obj.id))));
        const isRockyDetail = ['mars', 'mercury', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id);
        const planetSunDirUniform = { value: computeSunDirForObj(obj) };
        grp.userData.sunDirUniform = planetSunDirUniform;
        const sphereMat = obj.isBlackHole
          ? new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
          : new THREE.MeshStandardMaterial({
              fog: false,
              map: maps ? maps.map : null,
              bumpMap: (obj.id === 'moon' || !maps) ? null : maps.bumpMap,
              bumpScale: ['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id) ? 0.022 : (obj.id === 'mars' ? 0.012 : 0.006),
              color: obj.id === 'saturn' ? 0xeed29a : (maps ? 0xffffff : obj.color),
              emissive: (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) ? 0xffffff : obj.color,
              emissiveMap: (['pluto', 'uranus', 'ceres', 'haumea', 'makemake', 'eris'].includes(obj.id)) && maps ? maps.map : null,
              emissiveIntensity: obj.id === 'uranus' ? 0.06 : (obj.id === 'pluto' ? 0.04 : (['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id) ? 0.03 : 0.0)),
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
          for (let i = 0; i < 75; i++) {
            const cx = Math.random() * 512, cy = Math.random() * 512, cr = 3 + Math.pow(Math.random(), 2) * 24;
            for (const ox of [-512, 0, 512]) {
              for (const oy of [-512, 0, 512]) {
                if (cx + ox < -cr || cx + ox > 512 + cr || cy + oy < -cr || cy + oy > 512 + cr) continue;
                const cg = dg.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, cr);
                cg.addColorStop(0, 'rgba(90,90,90,0.45)');
                cg.addColorStop(0.76, 'rgba(115,115,115,0.28)');
                cg.addColorStop(0.90, 'rgba(205,205,205,0.40)');
                cg.addColorStop(1, 'rgba(128,128,128,0)');
                dg.fillStyle = cg;
                dg.beginPath(); dg.arc(cx + ox, cy + oy, cr, 0, Math.PI * 2); dg.fill();
              }
            }
          }
          const dt = new THREE.CanvasTexture(dc);
          dt.wrapS = THREE.RepeatWrapping;
          dt.wrapT = THREE.RepeatWrapping;
          dt.minFilter = THREE.LinearMipmapLinearFilter;
          dt.magFilter = THREE.LinearFilter;
          window._rockyDetailTex = dt;
        }
        if (!obj.isBlackHole) {
          const isDwarf = ['ceres', 'haumea', 'makemake', 'eris'].includes(obj.id);
          if (obj.id === 'jupiter') {
            grp.userData.moonShadowsUniform = { value: [new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0), new THREE.Vector4(0,0,0,0)] };
            grp.userData.planetWorldPosUniform = { value: new THREE.Vector3() };
          }
          applyCosmicLightingShader(sphereMat, planetSunDirUniform, {
            isMoonRim: obj.id === 'moon',
            isRocky: isRockyDetail,
            isDwarfRim: isDwarf,
            moonShadowsUniform: grp.userData.moonShadowsUniform || null,
            planetWorldPosUniform: grp.userData.planetWorldPosUniform || null
          });
        }
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius, obj.id === 'saturn' ? 96 : 64, obj.id === 'saturn' ? 96 : 64),
          sphereMat
        );
        grp.lookAt(0, 0, 0);
        if (obj.id === 'moon') {
          sphere.rotation.y = -Math.PI * 0.5;
          grp.userData.moonSphere = sphere;
        } else if (obj.id === 'saturn') {
          grp.rotateZ(0.34);
          sphere.rotation.x = -0.10;
          grp.userData.saturnSphere = sphere;
          grp.userData.spinTarget = sphere;
        } else if (obj.id === 'jupiter') {
          grp.rotateZ(0.14);
          sphere.rotation.x = 0.05;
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
          sphere.rotation.y = -Math.PI * 0.5;
          sphere.rotation.z = 0.08;
        } else {
          sphere.rotation.z = 0.12;
          grp.userData.spinTarget = sphere;
        }
        const occ = new THREE.Mesh(
          new THREE.SphereGeometry(obj.radius * (obj.id === 'uranus' ? 0.985 : 0.996), 48, 48),
          new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, fog: false, polygonOffset: true, polygonOffsetFactor: 8, polygonOffsetUnits: 8 })
        );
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
          // pluto uses custom New Horizons Tombaugh Regio map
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
            tex.anisotropy = 8;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            sphereMat.map = tex;
            if (obj.id === 'moon') {
              sphereMat.bumpMap = tex;
              sphereMat.bumpScale = is8k ? 0.022 : 0.012;
            } else {
              sphereMat.bumpScale = obj.id === 'mars' ? 0.010 : 0.006;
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

        if (obj.id === 'mars') {
          // Distinct white CO2/water ice polar caps on North & South poles of Mars
          const capMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, fog: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
          applyCosmicLightingShader(capMat, planetSunDirUniform);
          const northCap = new THREE.Mesh(new THREE.SphereGeometry(obj.radius * 1.012, 28, 12, 0, Math.PI * 2, 0, 0.42), capMat);
          const southCap = new THREE.Mesh(new THREE.SphereGeometry(obj.radius * 1.012, 28, 12, 0, Math.PI * 2, Math.PI - 0.34, 0.34), capMat);
          northCap.renderOrder = 1;
          southCap.renderOrder = 1;
          sphere.add(northCap);
          sphere.add(southCap);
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
          const rg = new THREE.RingGeometry(innerR, outerR, 256, 8, thetaStart, Math.PI);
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
            depthTest: true
          });
          if (grp.userData.sunDirUniform) applyCosmicLightingShader(rm, grp.userData.sunDirUniform, { isRing: true, ringBUniform: grp.userData.saturnRingBUniform, ringPlanetR: obj.radius });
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
        uRingPivot.rotation.z = -0.18;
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
              y: 10 + rnd() * (H - 20),
              r: (minR + Math.pow(rnd(), 2.1) * (maxR - minR)) * 1.85,
              depth,
              brightRim
            });
          }
        };

        if (name === 'Io') addCraters(8, 1.5, 4.0, 0.25, 0.05);
        else if (name === 'Europa') addCraters(10, 1.5, 4.5, 0.28, 0.12);
        else if (name === 'Titan') { /* dense haze hides surface */ }
        else if (name === 'Callisto') addCraters(110, 1.4, 8.5, 0.72, 0.55);
        else if (name === 'Ganymede') addCraters(65, 1.5, 9.0, 0.58, 0.38);
        else if (name === 'Mimas') {
          addCraters(1, 16, 18, 0.95, 0.35); // Herschel crater
          addCraters(65, 1.4, 7.5, 0.62, 0.28);
        } else if (name === 'Tethys') {
          addCraters(1, 15, 17, 0.85, 0.30); // Odysseus crater
          addCraters(60, 1.4, 7.5, 0.58, 0.26);
        } else if (name === 'Phobos') {
          addCraters(1, 18, 20, 1.0, 0.22); // Stickney crater
          addCraters(55, 1.4, 7.0, 0.65, 0.18);
        } else {
          addCraters(60, 1.4, 8.0, 0.60, 0.28);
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
              const sulfur = n1 * 0.65 + n2 * 0.35;
              r = 212 + sulfur * 40;
              gr = 154 + sulfur * 62 - Math.max(0, n2 - 0.60) * 145;
              b = 32 + Math.max(0, sulfur - 0.68) * 115;
              const loki = Math.hypot((u - 0.42) * 2.0, (v - 0.46));
              if (loki < 0.085 && loki > 0.032) { r = 24; gr = 18; b = 16; hVal -= 0.22; } // Loki Patera lava lake
              else if (loki < 0.14) { r = 198; gr = 74; b = 26; } // red sulfur ring
              if (n2 > 0.75 && fine > 0.54) { r = 34; gr = 20; b = 16; hVal -= 0.25; } // volcanic caldera
            } else if (name === 'Europa') {
              const ice = 212 + n1 * 34 + fine * 10;
              r = ice; gr = ice - 4; b = ice - 10;
              if (n2 < 0.36) { r -= 18; gr -= 22; b -= 26; } // chaos terrain
            } else if (name === 'Ganymede') {
              const isDark = n1 < 0.46;
              const base = isDark ? (92 + n2 * 42) : (168 + n2 * 48);
              r = base + 8; gr = base + 2; b = base - 8;
              hVal += isDark ? -0.1 : 0.12;
            } else if (name === 'Callisto') {
              const valh = Math.hypot((u - 0.35) * 2.0, v - 0.44);
              const ring = valh < 0.28 ? Math.sin(valh * 95) * 12 : 0;
              const base = 66 + n1 * 34 + fine * 18 + ring;
              r = base + 8; gr = base + 2; b = base - 4;
            } else if (name === 'Enceladus') {
              const base = 228 + n1 * 24 + fine * 8;
              r = base - 4; gr = base; b = Math.min(255, base + 6);
              if (v > 0.76 && Math.sin(u * Math.PI * 10 + n1 * 4) > 0.55) {
                r = 120; gr = 195; b = 240; hVal -= 0.2; // Tiger stripes
              }
            } else if (name === 'Mimas' || name === 'Tethys' || name === 'Dione') {
              const base = (name === 'Mimas' ? 182 : name === 'Tethys' ? 204 : 194) + n1 * 32 + fine * 14;
              r = base; gr = base + 1; b = Math.min(255, base + 4);
              if (name === 'Dione' && n2 > 0.64) { r += 18; gr += 20; b += 24; }
            } else if (name === 'Titan') {
              const latBand = Math.sin(v * Math.PI) * 0.65 + Math.sin(v * Math.PI * 5.0 + n1 * 1.4) * 0.14 + (n2 - 0.5) * 0.16;
              const polarHood = Math.max(0, 1.0 - v / 0.24);
              const southHood = Math.max(0, (v - 0.82) / 0.18) * 0.45;
              const dark = polarHood * 0.52 + southHood * 0.28;
              r = (196 + latBand * 44) * (1 - dark) + 86 * dark;
              gr = (118 + latBand * 40) * (1 - dark) + 66 * dark;
              b = (36 + latBand * 22) * (1 - dark) + 58 * dark;
              hVal = 0;
            } else if (name === 'Iapetus') {
              const darkZone = Math.sin(u * Math.PI * 2 + 0.6 + (n1 - 0.5) * 0.7);
              const t = Math.min(1, Math.max(0, (darkZone + 0.15) * 2.4));
              r = 46 + t * 176; gr = 35 + t * 188; b = 30 + t * 198;
              if (Math.abs(v - 0.5) < 0.025) hVal += 0.35; // equatorial ridge
            } else if (name === 'Triton') {
              const cap = Math.max(0, (v - 0.54) / 0.46);
              const cantaloupe = v < 0.52 ? Math.sin(u * 90 + n1 * 6) * Math.sin(v * 45 + n2 * 5) * 12 : 0;
              r = 182 + cap * 48 + cantaloupe + (n2 - 0.5) * 30;
              gr = 160 + cap * 38 + cantaloupe * 0.8 + (n2 - 0.5) * 26;
              b = 152 + cap * 34 + cantaloupe * 0.7 + (n2 - 0.5) * 24;
              if (cap > 0.25 && n2 > 0.72 && Math.sin(u * 38 + v * 22) > 0.65) { r -= 55; gr -= 58; b -= 54; } // dark geyser streaks
            } else if (name === 'Charon') {
              const mordor = Math.max(0, 1 - v / (0.28 + (n1 - 0.5) * 0.12));
              const base = 132 + n1 * 42 + fine * 20;
              r = base * (1 - mordor * 0.28) + mordor * 42;
              gr = base * (1 - mordor * 0.58);
              b = base * (1 - mordor * 0.65);
            } else if (name === 'Phobos' || name === 'Deimos') {
              const base = (name === 'Phobos' ? 92 : 114) + n1 * 38 + fine * 24;
              r = base + 6; gr = base + 2; b = base - 4;
            } else {
              const isDark = name === 'Oberon' || name === 'Dysnomia';
              const base = (isDark ? 115 : 178) + n1 * 42 + fine * 18;
              r = base + (name === 'Oberon' ? 8 : 0);
              gr = base;
              b = base + (name === 'Rhea' || name === "Hi'iaka" ? 8 : -2);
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
                const rim = Math.exp(-Math.pow((d - 0.92) / 0.10, 2)) * cr.depth * 0.45;
                hVal = hVal - bowl * 0.55 + rim;
                // Subtle shadow on bowl floor, bright rim
                const shade = -bowl * 36 + rim * 70 + (cr.brightRim * rim * 95);
                r += shade; gr += shade; b += shade;
              } else if (cr.brightRim > 0.2) {
                const ejecta = Math.max(0, 1.0 - (d - 1.0) / 0.25) * cr.brightRim * 38;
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
            const slope = (-gx * 0.75 - gy * 0.65) * 45;
            const p = idx * 4;
            data[p] = clamp255(data[p] + slope);
            data[p + 1] = clamp255(data[p + 1] + slope);
            data[p + 2] = clamp255(data[p + 2] + slope);
            const bv = clamp255(128 + hField[idx] * 115);
            bdata[p] = bv; bdata[p + 1] = bv; bdata[p + 2] = bv; bdata[p + 3] = 255;
          }
        }

        g.putImageData(img, 0, 0);
        bg.putImageData(bimg, 0, 0);

        // Tectonic lineae, chasms, and wispy terrain overlays
        if (name === 'Europa') {
          for (let i = 0; i < 34; i++) {
            const x1 = rnd() * W, y1 = 14 + rnd() * (H - 28);
            const ang = (rnd() - 0.5) * 2.2, len = 80 + rnd() * 210;
            const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len * 0.5;
            for (const ox of [-W, 0, W]) {
              g.strokeStyle = `rgba(138,76,50,${(0.32 + rnd() * 0.35).toFixed(2)})`;
              g.lineWidth = 0.9 + rnd() * 1.4;
              g.beginPath(); g.moveTo(x1 + ox, y1); g.lineTo(x2 + ox, y2); g.stroke();
            }
          }
        } else if (name === 'Dione' || name === 'Tethys' || name === 'Titania' || name === 'Charon') {
          const cnt = name === 'Dione' ? 18 : 8;
          for (let i = 0; i < cnt; i++) {
            const x1 = (name === 'Dione' ? W * 0.45 : 0) + rnd() * W * 0.55;
            const y1 = 24 + rnd() * (H - 48);
            const ang = (rnd() - 0.5) * 1.4, len = 45 + rnd() * 120;
            const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len * 0.45;
            g.strokeStyle = name === 'Dione' ? 'rgba(245,250,255,0.42)' : 'rgba(65,58,52,0.48)';
            g.lineWidth = name === 'Charon' ? 2.4 : 1.3;
            g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          }
        } else if (name === 'Phobos') {
          for (let i = 0; i < 16; i++) {
            const y1 = 30 + rnd() * (H - 60);
            g.strokeStyle = 'rgba(42,38,34,0.35)';
            g.lineWidth = 1.1;
            g.beginPath(); g.moveTo(0, y1); g.lineTo(W, y1 + (rnd() - 0.5) * 32); g.stroke();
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
          { name: 'Phobos', color: 0xffffff, orbitR: obj.radius * 1.55, periodDays: 0.31891023, L0Deg: 192.0, size: obj.radius * 0.055, tilt: 0.04, irregular: [1.28, 0.92, 0.84] },
          { name: 'Deimos', color: 0xffffff, orbitR: obj.radius * 2.25, periodDays: 1.2624407, L0Deg: 247.0, size: obj.radius * 0.042, tilt: 0.05, irregular: [1.20, 0.94, 0.88] }
        ],
        jupiter: [
          { name: 'Io', color: 0xffffff, orbitR: obj.radius * 1.55, periodDays: 1.769137786, L0Deg: 106.077, size: obj.radius * 0.068, tilt: 0.05 },
          { name: 'Europa', color: 0xffffff, orbitR: obj.radius * 2.05, periodDays: 3.551181041, L0Deg: 175.732, size: obj.radius * 0.060, tilt: 0.05 },
          { name: 'Ganymede', color: 0xffffff, orbitR: obj.radius * 2.75, periodDays: 7.15455296, L0Deg: 120.559, size: obj.radius * 0.088, tilt: 0.05 },
          { name: 'Callisto', color: 0xffffff, orbitR: obj.radius * 3.85, periodDays: 16.6890184, L0Deg: 84.445, size: obj.radius * 0.075, tilt: 0.05 }
        ],
        saturn: [
          { name: 'Mimas', color: 0xffffff, orbitR: obj.radius * 3.07, periodDays: 0.942422, L0Deg: 127.6, size: obj.radius * 0.028, tilt: 0.10 },
          { name: 'Enceladus', color: 0xffffff, orbitR: obj.radius * 3.94, periodDays: 1.370218, L0Deg: 200.3, size: obj.radius * 0.032, tilt: 0.10 },
          { name: 'Tethys', color: 0xffffff, orbitR: obj.radius * 4.88, periodDays: 1.887802, L0Deg: 285.3, size: obj.radius * 0.038, tilt: 0.10 },
          { name: 'Dione', color: 0xffffff, orbitR: obj.radius * 6.25, periodDays: 2.736915, L0Deg: 254.7, size: obj.radius * 0.040, tilt: 0.10 },
          { name: 'Rhea', color: 0xffffff, orbitR: obj.radius * 8.73, periodDays: 4.518212, L0Deg: 359.2, size: obj.radius * 0.044, tilt: 0.10 },
          { name: 'Titan', color: 0xffffff, orbitR: obj.radius * 20.22, periodDays: 15.945421, L0Deg: 261.2, size: obj.radius * 0.054, tilt: 0.10 },
          { name: 'Iapetus', color: 0xffffff, orbitR: obj.radius * 58.94, periodDays: 79.3215, L0Deg: 76.4, size: obj.radius * 0.042, tilt: 0.25 }
        ],
        uranus: [
          { name: 'Titania', color: 0xffffff, orbitR: obj.radius * 2.10, periodDays: 8.705872, L0Deg: 24.6, size: obj.radius * 0.072, vertical: true },
          { name: 'Oberon', color: 0xffffff, orbitR: obj.radius * 2.75, periodDays: 13.463239, L0Deg: 283.1, size: obj.radius * 0.072, vertical: true }
        ],
        neptune: [
          { name: 'Triton', color: 0xffffff, orbitR: obj.radius * 2.25, periodDays: -5.876854, L0Deg: 264.5, size: obj.radius * 0.102, tilt: 0.32 }
        ],
        haumea: [
          { name: "Hi'iaka", color: 0xffffff, orbitR: obj.radius * 2.35, periodDays: 49.12, L0Deg: 131.8, size: obj.radius * 0.22, tilt: 0.45 },
          { name: 'Namaka', color: 0xffffff, orbitR: obj.radius * 1.85, periodDays: 18.28, L0Deg: 309.4, size: obj.radius * 0.16, tilt: -0.35 }
        ],
        eris: [
          { name: 'Dysnomia', color: 0xffffff, orbitR: obj.radius * 2.4, periodDays: 15.774, L0Deg: 80.2, size: obj.radius * 0.24, tilt: 0.22 }
        ],
        pluto: [
          { name: 'Charon', color: 0xffffff, orbitR: obj.radius * 2.35, periodDays: 6.387230, L0Deg: 223.1, size: obj.radius * 0.45, tilt: 0.18 }
        ]
      };
      if (PLANET_MOONS[obj.id]) {
        grp.userData.planetRadius = obj.radius;
        grp.userData.moons = PLANET_MOONS[obj.id].map(gm => {
          const mTex = makeMoonTexture(gm.name);
          const isTitan = gm.name === 'Titan';
          const moonMat = new THREE.MeshStandardMaterial({
            color: isTitan ? 0xffd596 : 0xffffff,
            map: mTex.map,
            bumpMap: mTex.bumpMap,
            bumpScale: isTitan ? 0.002 : 0.016,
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
              isMoonRim: !isTitan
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
              new THREE.SphereGeometry(gm.size * 1.12, 32, 24),
              new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false, fog: false })
            );
            moon.add(titanHaze);
          } else if (gm.name === 'Enceladus') {
            const plume = new THREE.Sprite(new THREE.SpriteMaterial({
              map: makeStarGlowTexture(0xbae6fd),
              transparent: true,
              opacity: 0.34,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              fog: false
            }));
            plume.position.set(0, -gm.size * 1.25, 0);
            plume.scale.set(gm.size * 1.8, gm.size * 2.4, 1);
            moon.add(plume);
          }
          moon.renderOrder = 6;
          moon.userData = gm;
          grp.add(moon);
          return moon;
        });
      }

      if (obj.isBlackHole) {
        grp.lookAt(0, 0, 0);
        // Relativistic accretion disk texture (hot inner plasma + Doppler asymmetry + soft fade)
        const bhC = document.createElement('canvas'); bhC.width = 512; bhC.height = 16;
        const bhG = bhC.getContext('2d');
        for (let x = 0; x < 512; x++) {
          const t = x / 512;
          const a = Math.sin(t * Math.PI) * (0.95 - t * 0.45);
          const rr = 255;
          const gg = Math.round(245 - t * 145);
          const bb = Math.round(180 - t * 165);
          bhG.fillStyle = `rgba(${rr},${gg},${bb},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
          bhG.fillRect(x, 0, 1, 16);
        }
        const innerB = obj.radius * 1.22, outerB = obj.radius * 3.1;
        const dGeo = new THREE.RingGeometry(innerB, outerB, 96, 1);
        const pAttr = dGeo.attributes.position, uAttr = dGeo.attributes.uv;
        for (let i = 0; i < pAttr.count; i++) {
          const dist = Math.hypot(pAttr.getX(i), pAttr.getY(i));
          uAttr.setXY(i, (dist - innerB) / (outerB - innerB), 0.5);
        }
        const disk = new THREE.Mesh(
          dGeo,
          new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(bhC),
            side: THREE.DoubleSide,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        disk.rotation.x = Math.PI * 0.5 - 0.22;
        disk.rotation.y = 0.12;
        grp.add(disk);

        // Photon ring / gravitational lensing halo facing camera
        const lCanvas = document.createElement('canvas'); lCanvas.width = 256; lCanvas.height = 256;
        const lg = lCanvas.getContext('2d');
        const lGrad = lg.createRadialGradient(128, 128, 48, 128, 128, 118);
        lGrad.addColorStop(0, 'rgba(0,0,0,0)');
        lGrad.addColorStop(0.24, 'rgba(255, 225, 145, 0.92)');
        lGrad.addColorStop(0.34, 'rgba(249, 115, 22, 0.55)');
        lGrad.addColorStop(0.65, 'rgba(234, 88, 12, 0.14)');
        lGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lg.fillStyle = lGrad;
        lg.beginPath(); lg.arc(128, 128, 118, 0, Math.PI * 2); lg.fill();
        const lensSprite = new THREE.Sprite(new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(lCanvas),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        lensSprite.scale.set(obj.radius * 4.8, obj.radius * 4.8, 1);
        grp.add(lensSprite);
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
    let dragging = false, lastX = 0, lastY = 0;
    skyCanvas.addEventListener('pointerdown', e => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (nakedEyeMode && laptopViewMode) {
        if (!isGoToSlewing) {
          const lapFov = Math.max(0.0055, Math.min(45, Math.max(0.85, Math.min(28, (82 / Math.max(1, getMagnification())) * 0.72)) / laptopZoom));
          const sens = Math.max(0.00012, lapFov * 0.0028);
          scopeAz -= dx * sens;
          scopeAlt = Math.max(6, Math.min(78, scopeAlt + dy * sens)); window._eqLockedRaDec = null;
          updateScopeHUD();
        }
        return;
      }
      if (nakedEyeMode && manualSteerMode && !isGoToSlewing) {
        const sens = 0.22;
        scopeAz -= dx * sens;
        scopeAlt = Math.max(6, Math.min(78, scopeAlt + dy * sens)); window._eqLockedRaDec = null;
        updateScopeHUD();
        return;
      }
      const mag = nakedEyeMode ? 1 : getMagnification();
      const curFov = nakedEyeMode ? 58 : Math.max(0.0055, Math.min(48, 82 / Math.max(1, mag)));
      const sens = Math.max(0.00012, curFov * 0.0028);
      if (nakedEyeMode) {
        camAz -= dx * sens;
        camAlt = Math.max(-18, Math.min(78, camAlt + dy * sens));
      } else {
        scopeAz -= dx * sens;
        scopeAlt = Math.max(6, Math.min(78, scopeAlt + dy * sens)); window._eqLockedRaDec = null;
        camAz = scopeAz;
        camAlt = scopeAlt;
      }
      updateScopeHUD();
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    function shortestAzDiff(targetAz, curAz) {
      return ((targetAz - curAz + 540) % 360) - 180;
    }
    function getNearestObjectInView() {
      const mag = getMagnification();
      const curFov = nakedEyeMode ? 58 : Math.max(0.0055, Math.min(48, 82 / Math.max(1, mag)));
      const lockRadius = Math.max(nakedEyeMode ? 4.0 : 0.08, curFov * 0.45);
      let best = null, bestDist = 999;
      const allTargets = activeRareEvent ? [...CELESTIAL_OBJECTS, activeRareEvent] : CELESTIAL_OBJECTS;
      allTargets.forEach(obj => {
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
      return Math.min(100, obj.idealFocus + barlowShift);
    }

    function getFocusQuality(obj) {
      if (!obj) return 0;
      const targetF = getIdealFocusForObj(obj);
      const diff = Math.abs(focusVal - targetF);
      return Math.max(0, Math.round(100 - diff * 3.2));
    }

