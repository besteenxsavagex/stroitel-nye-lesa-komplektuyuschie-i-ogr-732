// Frame scaffolding true to the drawing: ЛСПР-200 by ГОСТ 27321 and МДС 12-40.2008. Tier 2 m, bay 3 m, frame 2 x 1 m, tube 42 mm,
// link 3.05 m, diagonal 3.3 m, rail 1.1 m with a middle one, toe board 150 mm, screw feet, anchors every 4 m in a checkerboard.
// LESA('#hero') puts the scene behind the content of that section and builds the scaffold as the section scrolls by.
window.LESA = (where, opt = {}) => {
  const box = document.querySelector(where);
  if (!box || !window.THREE) return;
  const T = THREE, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 800;
  const tiers = opt.tiers || 4, bays = small ? 2 : (opt.bays || 4), BAY = 3, TIER = 2, DEEP = 1, accent = new T.Color(opt.accent || '#E85D04');
  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
  (box.querySelector('[data-scene]') || box).prepend(holder);
  let gl;
  try { gl = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return; }
  gl.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = !small;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  holder.append(gl.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 0.1, 160), mid = new T.Vector3(), V = (x, y, z) => new T.Vector3(x, y, z);
  scene.fog = new T.Fog('#171c21', 26, 78);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- The sky, its glow and the reflections on steel.
  const sky = new T.Mesh(new T.SphereGeometry(95, 40, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, a: { value: accent } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform float t;uniform vec3 a;
      float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float y=max(p.y,0.);vec2 q=p.xz/(y+.22);float c=n(q*1.6+t*.02)*.6+n(q*3.7-t*.03)*.3+n(q*8.)*.1;
        vec3 low=mix(vec3(.10,.115,.13),a*1.1,.7*exp(-y*6.)*(.55+.45*smoothstep(-.4,.9,p.x)));
        vec3 col=mix(low,vec3(.028,.036,.046),smoothstep(0.,.55,y));
        col+=a*.16*smoothstep(.45,.85,c)*exp(-y*3.2);col+=vec3(.05,.06,.07)*smoothstep(.5,.9,c)*(1.-y);
        gl_FragColor=vec4(col,1.);}`,
  }));
  scene.add(sky);
  const env = new T.Scene(), panel = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  env.background = new T.Color('#12161a');
  panel('#ffffff', 5, 0, 9, 3, 12, 5); panel('#dfe9f2', 3, -9, 2, 5, 4, 10); panel('#ff8a3c', 5, 9, 1, -2, 5, 7); panel('#aebccb', 2, 0, 1, 10, 16, 3);
  const pm = new T.PMREMGenerator(gl);
  scene.environment = pm.fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.75;
  const sun = new T.DirectionalLight('#ffd2a6', 2.6);
  sun.position.set(11, 15, 13);
  if (!small) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -6, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; }
  const rim = new T.DirectionalLight(accent, 1.5);
  rim.position.set(-12, 5, -3);
  scene.add(sun, sun.target, rim, new T.HemisphereLight('#8fa3b5', '#1b1712', 0.55));

  // ---- Shapes.
  function fuse(list) {
    const g = new T.BufferGeometry(), P = [], N = [];
    for (const x of list) { const q = x.index ? x.toNonIndexed() : x; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    return g;
  }
  const up = V(0, 1, 0);
  const tube = (a, b, r = 0.026) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), small ? 8 : 12, 1); return g.applyMatrix4(new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(up, d.normalize()), V(1, 1, 1))); };
  const block = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const collar = (y, z) => [tube(V(0, y - 0.035, z), V(0, y + 0.035, z), 0.037)];
  const frame = [tube(V(0, 0, 0), V(0, 2, 0)), tube(V(0, 0, DEEP), V(0, 2, DEEP)), tube(V(0, 1.9, 0), V(0, 1.9, DEEP)), tube(V(0, 1.55, 0), V(0, 1.55, DEEP), 0.019), ...[0.3, 0.7].map(z => tube(V(0, 1.55, z), V(0, 1.9, z), 0.016)), tube(V(0, 1.2, 0), V(0, 1.55, 0.3), 0.016), tube(V(0, 1.2, DEEP), V(0, 1.55, DEEP - 0.3), 0.016), ...collar(0.04, 0), ...collar(0.04, DEEP)];
  const rungs = [tube(V(0, 0, 0.38), V(0, 1.9, 0.38), 0.018), ...[0.25, 0.55, 0.85, 1.15, 1.45, 1.75].map(y => tube(V(0, y, 0), V(0, y, 0.38), 0.014))];
  const boards = []; for (let i = 0; i < 4; i++) boards.push(block(BAY - 0.02, 0.04, 0.222, BAY / 2, 0, 0.14 + i * 0.238));
  const screw = []; for (let i = 0; i < 9; i++) screw.push(tube(V(0, -0.2 + i * 0.022, 0), V(0, -0.192 + i * 0.022, 0), 0.024));
  const kinds = {
    foot: { geo: fuse([block(0.16, 0.012, 0.16, 0, -0.244, 0), tube(V(0, -0.24, 0), V(0, 0.06, 0), 0.018), ...screw, tube(V(0, -0.03, 0), V(0, 0, 0), 0.05)]), mat: 'dark' },
    pad: { geo: block(0.36, 0.05, 1.5, 0, -0.275, DEEP / 2), mat: 'wood' },
    frame: { geo: fuse(frame), mat: 'steel' },
    ladder: { geo: fuse([...frame, ...rungs]), mat: 'steel' },
    flag: { geo: fuse([block(0.012, 0.07, 0.03, 0, 0, 0.035), tube(V(0, 0, 0), V(0, 0, 0.06), 0.009)]), mat: 'hot' },
    link: { geo: fuse([tube(V(0, 0, 0), V(BAY, 0, 0), 0.0165)]), mat: 'steel' },
    cross: { geo: fuse([tube(V(0, 0, 0), V(BAY, 1.4, 0), 0.0165), tube(V(0, 1.4, 0.012), V(BAY, 0, 0.012), 0.0165)]), mat: 'steel' },
    deck: { geo: fuse(boards), mat: 'wood' },
    toe: { geo: block(BAY, 0.15, 0.026, BAY / 2, 0.075, 0), mat: 'wood' },
    rail: { geo: fuse([tube(V(0, 0, 0), V(BAY, 0, 0), 0.0165)]), mat: 'hot' },
    post: { geo: fuse([tube(V(0, 0, DEEP), V(0, 1.12, DEEP)), tube(V(0, 0, 0), V(0, 0.2, 0))]), mat: 'steel' },
    anchor: { geo: fuse([tube(V(0, 0, 0), V(0, 0, -0.52), 0.0165), block(0.09, 0.09, 0.012, 0, 0, -0.52)]), mat: 'dark' },
  };
  const mats = {
    steel: new T.MeshStandardMaterial({ color: '#c3cbd2', metalness: 0.85, roughness: 0.34 }),
    dark: new T.MeshStandardMaterial({ color: '#555d66', metalness: 0.8, roughness: 0.45 }),
    hot: new T.MeshStandardMaterial({ color: accent, metalness: 0.25, roughness: 0.4, emissive: accent, emissiveIntensity: 0.14 }),
    wood: new T.MeshStandardMaterial({ color: '#b98a55', metalness: 0, roughness: 0.82 }),
  };

  // ---- Where every piece stands and when it comes: from the ground up, as fitters really do it.
  const parts = [], X0 = -bays * BAY / 2, put = (kind, when, x, y, z) => parts.push({ kind, when, to: V(X0 + x, y, z) });
  for (let t = 0; t < tiers; t++) {
    const y = t * TIER, at = t / tiers, step = 1 / tiers;
    for (let b = 0; b <= bays; b++) {
      const x = b * BAY, d = (b / (bays + 1)) * step * 0.25;
      if (!t) { put('pad', d * 0.4, x, 0, 0); put('foot', 0.02 + d * 0.4, x, 0, 0); put('foot', 0.03 + d * 0.4, x, 0, DEEP); }
      put(b === 1 ? 'ladder' : 'frame', at + step * 0.12 + d, x, y, 0);
      for (const fy of [0.25, 1.1, 1.65]) put('flag', at + step * 0.14 + d, x, y + fy, DEEP);
      if ((t % 2 === 0) === (b % 2 === 0)) put('anchor', at + step * 0.8 + d, x, y + 1.7, 0);
      if (t === tiers - 1) put('post', at + step * 0.72 + d, x, y + 2, 0);
      if (b === bays) continue;
      put('link', at + step * 0.3 + d, x, y + 1.1, 0);
      put('link', at + step * 0.32 + d, x, y + 0.25, DEEP);
      if (b === 0 || b === bays - 1) put('cross', at + step * 0.4 + d, x, y + 0.25, DEEP + 0.03);
      put('deck', at + step * 0.52 + d, x, y + TIER - 0.04, 0);
      put('toe', at + step * 0.62 + d, x, y + TIER, DEEP - 0.01);
      put('rail', at + step * 0.7 + d, x, y + TIER + 0.55, DEEP);
      put('rail', at + step * 0.74 + d, x, y + TIER + 1.1, DEEP);
    }
  }
  const last = Math.max(...parts.map(p => p.when));
  for (const p of parts) { p.when = p.when / last * 0.86; p.from = p.to.clone().add(V((rnd() - 0.5) * 7, 4 + rnd() * 5, 5 + rnd() * 6)); p.q = new T.Quaternion().setFromEuler(new T.Euler((rnd() - 0.5) * 3, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3)); p.k = -1; }
  const meshes = {};
  for (const k of Object.keys(kinds)) {
    const mine = parts.filter(p => p.kind === k);
    if (!mine.length) continue;
    const m = meshes[k] = new T.InstancedMesh(kinds[k].geo, mats[kinds[k].mat], mine.length);
    m.castShadow = m.receiveShadow = !small;
    m.frustumCulled = false;
    mine.forEach((p, i) => { p.i = i; });
    scene.add(m);
  }

  // ---- The drawing the building grows out of: thin centre lines.
  const pts = [];
  for (const p of parts.slice().sort((a, b) => a.when - b.when)) {
    const o = p.to, l = (a, b) => pts.push(o.x + a[0], o.y + a[1], o.z + a[2], o.x + b[0], o.y + b[1], o.z + b[2]);
    if (p.kind === 'frame' || p.kind === 'ladder') { l([0, 0, 0], [0, 2, 0]); l([0, 0, DEEP], [0, 2, DEEP]); l([0, 1.9, 0], [0, 1.9, DEEP]); }
    if (p.kind === 'cross') { l([0, 0, 0], [BAY, 1.4, 0]); l([0, 1.4, 0], [BAY, 0, 0]); }
    if (p.kind === 'rail' || p.kind === 'link') l([0, 0, 0], [BAY, 0, 0]);
  }
  const lines = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), new T.LineBasicMaterial({ color: '#8fb4d6', transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(lines);

  // ---- The wall being worked on, the ground, the city, the dust.
  const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const wallW = bays * BAY + 4.5, wallH = tiers * TIER + 3.4;
  const face = lit => paper(1024, 1024, g => {
    g.fillStyle = lit ? '#000' : '#4b5157'; g.fillRect(0, 0, 1024, 1024);
    if (!lit) { for (let y = 0; y < 1024; y += 32) for (let x = -64; x < 1024; x += 64) { const v = 70 + rnd() * 22; g.fillStyle = `rgb(${v},${v + 4},${v + 8})`; g.fillRect(x + (y / 32 % 2) * 32, y, 62, 30); } }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 256 + 62, y = r * 256 + 52, on = (r * 7 + c * 5) % 3 === 0;
      if (lit) { if (on) { const s = g.createLinearGradient(x, y, x, y + 150); s.addColorStop(0, '#ffd79a'); s.addColorStop(1, '#b86a26'); g.fillStyle = s; g.fillRect(x + 8, y + 8, 116, 134); g.fillStyle = '#000'; g.fillRect(x + 62, y, 8, 150); } } else { g.fillStyle = '#23282d'; g.fillRect(x - 6, y - 6, 144, 162); g.fillStyle = on ? '#5b4630' : '#12171c'; g.fillRect(x + 8, y + 8, 116, 134); g.fillStyle = '#2d3339'; g.fillRect(x + 62, y, 8, 150); g.fillStyle = '#6b7279'; g.fillRect(x - 14, y + 154, 160, 12); }
    }
  });
  const skin = face(false), glow = face(true);
  for (const t of [skin, glow]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(wallW / 12, wallH / 12); }
  const wall = new T.Mesh(new T.BoxGeometry(wallW, wallH, 6), new T.MeshStandardMaterial({ map: skin, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.95 }));
  wall.position.set(0, wallH / 2 - 0.3, -3.52);
  wall.receiveShadow = !small;
  scene.add(wall);
  const ground = new T.Mesh(new T.PlaneGeometry(220, 220), new T.ShaderMaterial({
    transparent: true, uniforms: { a: { value: accent } }, vertexShader: 'varying vec2 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec2 w;uniform vec3 a;float g(vec2 q,float s,float k){vec2 r=abs(fract(q/s-.5)-.5)*s/fwidth(q);return (1.-min(min(r.x,r.y)/k,1.));}
      void main(){float d=length(w);vec3 c=vec3(.042,.05,.058);c+=vec3(.16,.22,.28)*g(w,1.,1.)*.35*exp(-d*.07);c+=a*g(w,3.,1.4)*.55*exp(-d*.055);c+=a*.10*exp(-d*.09);gl_FragColor=vec4(c,1.-smoothstep(38.,80.,d));}`,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.31;
  scene.add(ground);
  if (!small) { const sh = new T.Mesh(new T.PlaneGeometry(50, 50), new T.ShadowMaterial({ opacity: 0.45 })); sh.rotation.x = -Math.PI / 2; sh.position.y = -0.3; sh.receiveShadow = true; scene.add(sh); }
  const lamps = paper(64, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (rnd() > 0.72) { g.fillStyle = rnd() > 0.6 ? '#ffcf8f' : '#9db7cc'; g.fillRect(x, y, 3, 4); } });
  const city = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new T.MeshStandardMaterial({ color: '#12171c', emissiveMap: lamps, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 1 }), 54), M = new T.Matrix4();
  for (let i = 0; i < 54; i++) { const a = -Math.PI * (0.06 + 0.88 * (i / 53)), r = 30 + rnd() * 24; M.compose(V(Math.cos(a) * r * 1.25, -0.4, Math.sin(a) * r), new T.Quaternion().setFromAxisAngle(up, rnd() * 3), V(3 + rnd() * 4, 5 + rnd() * rnd() * 22, 3 + rnd() * 4)); city.setMatrixAt(i, M); }
  scene.add(city);
  // A tower crane turns slowly over the roofs.
  const crane = new T.Group(), dk = new T.MeshStandardMaterial({ color: '#2a3036', roughness: 0.8 }), arm = new T.Group();
  crane.add(new T.Mesh(fuse([tube(V(0, 0, 0), V(0, 20, 0), 0.28)]), dk));
  arm.add(new T.Mesh(fuse([tube(V(-5, 0, 0), V(15, 0, 0), 0.2), tube(V(0, 3, 0), V(14, 0.1, 0), 0.06), tube(V(0, 3, 0), V(-5, 0.1, 0), 0.06), tube(V(0, 0, 0), V(0, 3, 0), 0.16), tube(V(10, 0, 0), V(10, -6, 0), 0.03), block(2, 1, 1.2, -4.6, -0.5, 0)]), dk));
  const eye = new T.Mesh(new T.SphereGeometry(0.22, 8, 8), new T.MeshBasicMaterial({ color: '#ff5a2a', fog: false }));
  eye.position.set(0, 3.2, 0); arm.add(eye); arm.position.y = 20; crane.add(arm); crane.position.set(-21, -0.5, -24); scene.add(crane);
  const nDust = small ? 160 : 420, dust = new T.BufferGeometry(), dp = new Float32Array(nDust * 3);
  for (let i = 0; i < nDust; i++) { dp[i * 3] = (rnd() - 0.5) * 30; dp[i * 3 + 1] = rnd() * 13; dp[i * 3 + 2] = rnd() * 16 - 1; }
  dust.setAttribute('position', new T.BufferAttribute(dp, 3));
  const dot = paper(32, 32, g => { const s = g.createRadialGradient(16, 16, 0, 16, 16, 16); s.addColorStop(0, '#fff'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(0, 0, 32, 32); });
  const motes = new T.Points(dust, new T.PointsMaterial({ map: dot, size: 0.075, color: '#ffd9b0', transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending }));
  scene.add(motes);
  // Floodlight beams.
  const beams = [-1, 1].map(s => { const g = new T.ConeGeometry(2.6, 17, 28, 1, true).translate(0, -8.5, 0), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: s > 0 ? accent : new T.Color('#9fc0dd') } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;void main(){gl_FragColor=vec4(c,.085*pow(u.y,1.6));}' })); m.position.set(s * (wallW / 2 + 4), 14, -5); scene.add(m); return m; });

  // ---- Dimensions from the drawing, shown once the thing stands.
  const marks = [['3 м', V(X0 + BAY * 1.5, -0.1, DEEP + 0.5)], ['2 м', V(X0 + bays * BAY + 0.25, 1, DEEP + 0.1)], ['1 м', V(X0 - 0.25, 2.5, 0.5)]].map(([t, v]) => { const e = document.createElement('span'); e.textContent = t; e.style.cssText = `position:absolute;left:0;top:0;font:600 ${small ? 12 : 15}px/1 Bahnschrift,'Segoe UI',sans-serif;color:#fff;background:#14181ccc;border-left:3px solid #${accent.getHexString()};padding:6px 9px;opacity:0;transition:opacity .5s;white-space:nowrap`; holder.append(e); return { e, v }; });

  // ---- Running.
  let goal = calm ? 1 : 0, p = calm ? 1 : 0, born = performance.now(), seen = true, mx = 0, my = 0, sx = 0, sy = 0, shownAt = -1;
  const one = new T.Quaternion(), pos = V(), q = new T.Quaternion(), sc = V(), white = new T.Color('#ffffff'), tint = new T.Color();
  function place(at) {
    if (Math.abs(at - shownAt) < 0.0002) return;
    shownAt = at;
    const touched = new Set(), coloured = new Set();
    for (const x of parts) {
      const k = Math.max(0, Math.min(1, (at - x.when) / 0.085));
      if (k === x.k) continue;
      x.k = k;
      const e = 1 - Math.pow(1 - k, 4);
      pos.lerpVectors(x.from, x.to, e);
      q.copy(x.q).slerp(one, Math.min(1, e * 1.08));
      sc.setScalar(k <= 0 ? 0 : Math.min(1, 0.3 + e));
      M.compose(pos, q, sc);
      meshes[x.kind].setMatrixAt(x.i, M);
      touched.add(x.kind);
      if (kinds[x.kind].mat === 'steel') { tint.copy(accent).multiplyScalar(2).lerp(white, k < 0.7 ? 0.2 : (k - 0.7) / 0.3); meshes[x.kind].setColorAt(x.i, k >= 1 ? white : tint); coloured.add(x.kind); }
    }
    for (const k of touched) meshes[k].instanceMatrix.needsUpdate = true;
    for (const k of coloured) meshes[k].instanceColor.needsUpdate = true;
    lines.geometry.setDrawRange(0, Math.floor(pts.length / 6 * Math.min(1, 0.15 + at * 1.35)) * 2);
    lines.material.opacity = 0.5 * (1 - at * at) + 0.02;
  }
  function size() { const w = holder.clientWidth || 1, h = holder.clientHeight || 1; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(holder);
  size();
  const track = box.closest('[data-track]') || box;
  const read = () => { const r = track.getBoundingClientRect(), run = Math.max(1, r.height - innerHeight); goal = calm ? 1 : Math.max(0, Math.min(1, -r.top / run)); };
  addEventListener('scroll', read, { passive: true });
  read();
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  new IntersectionObserver(l => { const was = seen; seen = l[0].isIntersecting; if (seen && !was) requestAnimationFrame(tick); }, { rootMargin: '10%' }).observe(box);
  let before = 0;
  function tick(now) {
    if (!seen) return;
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016), time = now / 1000;
    before = now;
    // The first tier builds itself, so that the first screen is never empty.
    const own = calm ? 1 : Math.min(1, (performance.now() - born) / 3400) * 0.34, want = calm ? 1 : Math.max(own, 0.34 + goal * 0.72);
    p += ((goal > 0.001 ? Math.min(1, want) : own) - p) * Math.min(1, dt * 5);
    place(p);
    sx += (mx - sx) * Math.min(1, dt * 3); sy += (my - sy) * Math.min(1, dt * 3);
    const tall = cam.aspect < 0.9, g = goal, a = -0.62 + g * 1.08 + sx * 0.16 + (calm ? 0 : Math.sin(time * 0.22) * 0.02), far = tall ? 27 - g * 3 : 19.5 - Math.sin(g * Math.PI) * 4.5 + g * 1.5, high = 2.6 + g * 3.6 - sy * 1.2;
    // On a wide screen the scaffold stands to the right, the words to the left.
    const off = tall ? 0 : -Math.min(4.2, cam.aspect * 2.2) * (1 - g * 0.05);
    mid.set(off * Math.cos(a), tall ? 4.2 + g * 1.6 : 2.5 + g * 1.5, -off * Math.sin(a));
    cam.position.set(mid.x + Math.sin(a) * far, mid.y + high - 1.4, mid.z + Math.cos(a) * far);
    cam.lookAt(mid);
    sky.material.uniforms.t.value = time;
    if (!calm) { arm.rotation.y = Math.sin(time * 0.07) * 1.3; eye.visible = time % 1.6 < 0.9; motes.rotation.y = time * 0.012; motes.position.y = Math.sin(time * 0.2) * 0.4; beams.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (0.34 + Math.sin(time * 0.3 + i * 2) * 0.16); b.rotation.x = -0.3; }); }
    gl.render(scene, cam);
    for (const m of marks) { const v = m.v.clone().project(cam), on = p > 0.94 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.9; m.e.style.opacity = on ? 1 : 0; if (on) m.e.style.transform = `translate(${(v.x + 1) / 2 * holder.clientWidth}px,${(1 - v.y) / 2 * holder.clientHeight}px) translate(-50%,-50%)`; }
    if (!calm) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  if (calm) new ResizeObserver(() => requestAnimationFrame(tick)).observe(holder);
  return { set: v => { goal = v; } };
};
// The words come first: the scene starts once the page has loaded and is quiet, on a phone at the first touch or a little later. Until then the section's own background is seen.
{
  const build = window.LESA;
  window.LESA = (where, opt) => {
    const small = innerWidth < 800;
    let on = false;
    const go = () => { if (on) return; on = true; ['scroll', 'pointerdown', 'pointermove', 'keydown'].forEach(e => removeEventListener(e, go)); build(where, opt); const c = document.querySelector(where + ' canvas'); if (c) { c.style.opacity = 0; c.style.transition = 'opacity .8s'; requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = 1; })); } };
    ['scroll', 'pointerdown', 'pointermove', 'keydown'].forEach(e => addEventListener(e, go, { passive: true }));
    const later = () => setTimeout(go, small ? 6000 : 2500);
    document.readyState === 'complete' ? later() : addEventListener('load', later);
  };
}
