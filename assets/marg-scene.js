/* El Machete: Margaritas band animation. Liquid sim + game-style shading + cocktail shaker, one canvas. */
var AGAVE = "M60 104 C44.6 104.8 27 101.2 11.7 95.5 C28 95.3 45.8 97.9 60 104 Z M60 104 C39.2 98.5 17.2 86 -0.6 71.8 C21.2 78.6 43.8 89.8 60 104 Z M60 104 C38.3 88.9 18.2 65.3 3.6 41.4 C25.9 58.4 47.2 80.8 60 104 Z M54.2 97.6 C40.4 82.3 25.5 65.7 11.7 50.3 M60 104 C43.7 79 32.6 45.8 27.5 14.7 C43.6 41.9 56.4 74.3 60 104 Z M56.7 94.9 C48.7 73 40.1 49.3 32.1 27.4 M60 104 C53 74 54 38 60 6 C66 38 67 74 60 104 Z M60 94 C60 70 60 44 60 20 M60 104 C63.6 74.3 76.4 41.9 92.5 14.7 C87.4 45.8 76.3 79 60 104 Z M63.3 94.9 C71.3 73 79.9 49.3 87.9 27.4 M60 104 C72.8 80.8 94.1 58.4 116.4 41.4 C101.8 65.3 81.7 88.9 60 104 Z M65.8 97.6 C79.6 82.3 94.5 65.7 108.3 50.3 M60 104 C76.2 89.8 98.8 78.6 120.6 71.8 C102.8 86 80.8 98.5 60 104 Z M60 104 C74.2 97.9 92 95.3 108.3 95.5 C93 101.2 75.4 104.8 60 104 Z M18 106 H102";
// sim2.js: hybrid margarita liquid, the way games do it.
//  - Pour stream + splash droplets + drops clinging to the glass: particles.
//  - Bulk drink: level from poured volume (glass is a solid of revolution) and a 2D height field
//    on the surface disc (wave equation) for ripples, the plunge crater and a sloshing tilt mode.
//  - Air bubbles entrained at the impact, foam on the surface, floating ice with buoyancy.
// Units: CSS px of the 540x960 story frame, seconds. Fixed step 1/240 s, deterministic.
(function (root) {
  const SPS = 240, DT = 1 / SPS;
  const G = 6200;                       // px/s^2, a touch slow-motion so the pour reads
  const RIM_Y = 388, BOT_Y = 528, CX = 270, KZ = 0.16;   // KZ: depth squash of the 3/4 view (ry/rx of the rim)

  // ---------- glass profile (same curves as the line art) ----------
  function bez(a, b, c, d, n) {
    const o = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      o.push([u*u*u*a[0] + 3*u*u*t*b[0] + 3*u*t*t*c[0] + t*t*t*d[0], u*u*u*a[1] + 3*u*u*t*b[1] + 3*u*t*t*c[1] + t*t*t*d[1]]);
    }
    return o;
  }
  const LEFT = bez([120, 388], [124, 438], [166, 462], [208, 466], 60).concat(bez([208, 466], [204, 496], [228, 522], [262, 528], 40).slice(1));
  const XL = [];
  for (let k = 0; k <= (BOT_Y - RIM_Y) * 4; k++) {
    const y = RIM_Y + k / 4;
    let x = LEFT[LEFT.length - 1][0];
    for (let i = 0; i < LEFT.length - 1; i++) {
      const [x0, y0] = LEFT[i], [x1, y1] = LEFT[i + 1];
      if (y >= Math.min(y0, y1) && y <= Math.max(y0, y1)) { x = x0 + (x1 - x0) * ((y - y0) / ((y1 - y0) || 1e-6)); break; }
    }
    XL.push(x);
  }
  function halfW(y) {
    if (y < RIM_Y || y > BOT_Y) return 0;
    const f = (y - RIM_Y) * 4, k = Math.floor(f), u = f - k;
    const a = XL[Math.min(k, XL.length - 1)], b = XL[Math.min(k + 1, XL.length - 1)];
    return CX - (a + (b - a) * u);
  }
  const WALL = 1.6;
  function rIn(y) { return Math.max(0, halfW(y) - WALL); }

  // volume below a level (solid of revolution), table per 1/4 px
  const VT = new Float64Array((BOT_Y - RIM_Y) * 4 + 1);
  { let acc = 0; for (let k = VT.length - 1; k >= 0; k--) { const y = RIM_Y + k / 4, r = rIn(y); acc += Math.PI * r * r * 0.25; VT[k] = acc; } }
  function volAt(L) { const f = Math.max(0, Math.min(VT.length - 1, (L - RIM_Y) * 4)), k = Math.floor(f), u = f - k; return VT[k] + (VT[Math.min(k + 1, VT.length - 1)] - VT[k]) * u; }
  function levelFor(V) {
    if (V <= 0) return BOT_Y;
    let lo = 0, hi = VT.length - 1;           // VT decreasing with k
    if (V >= VT[0]) return RIM_Y;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (VT[m] > V) lo = m; else hi = m; }
    const u = (VT[lo] - V) / ((VT[lo] - VT[hi]) || 1);
    return RIM_Y + (lo + u) / 4;
  }

  // ---------- timeline (shared with the page) ----------
  const T = { BOTTLE_IN: 1.2, POUR_A: 1.75, POUR_B: 4.15, BOTTLE_OUT: 4.25, LIME_IN: 5.0, LIME: 5.4, ICE: [[5.55, 236, -0.35, 1.6, -12], [5.92, 304, 0.25, -1.9, 10]], END: 9.0 };
  const MOUTH = [338, 258], POUR_ROT = -128;
  // style knobs: glug = bottle air pulses (a strainer pour is steadier); foam decay/gain (a shaken margarita keeps a light froth)
  const CFG = { glug: 1, foamDecay: 1.3, foamGain: 1 };
  function ease(t) { return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }
  function cl(t) { return Math.max(0, Math.min(1, t)); }
  function bottlePose(t) {
    const pin = ease(cl((t - T.BOTTLE_IN) / 0.6)), pout = ease(cl((t - T.BOTTLE_OUT) / 0.6));
    const p = pin * (1 - pout);
    const rot = -150 + (POUR_ROT + 150) * p;
    const r = rot * Math.PI / 180;
    const ax = -Math.sin(r), ay = Math.cos(r);
    const off = (1 - p) * 520;
    return { x: MOUTH[0] + ax * off, y: MOUTH[1] + ay * off, rot, p };
  }
  // flow out of the bottle: ramps, plus the "glug" pulses of air entering the neck
  function flow(t) {
    if (t < T.POUR_A || t > T.POUR_B) return 0;
    if (POSE(t).p < 0.98) return 0;
    const ramp = Math.max(0, Math.min(0.6 + 0.4 * Math.min(1, (t - T.POUR_A) / 0.1), (T.POUR_B - t) / 0.4));
    const s = t - T.POUR_A;
    const glug = 1 + CFG.glug * (0.24 * Math.sin(2 * Math.PI * 4.4 * s) + 0.07 * Math.sin(2 * Math.PI * 10.7 * s + 1.3));
    return ramp * ramp * glug;
  }
  const FINAL_LEVEL = 401;
  let POSE = bottlePose, MOUTHc = MOUTH, FLOW_INT = 0, Q = 0;
  function calib() { FLOW_INT = 0; for (let t = T.POUR_A; t <= T.POUR_B; t += DT) FLOW_INT += flow(t) * DT; Q = volAt(FINAL_LEVEL) / FLOW_INT; }   // volume per unit flow-second
  calib();
  function setPose(fn, mouth) { POSE = fn; MOUTHc = mouth; calib(); }

  // ---------- height field on the surface disc (top view: x right, z toward camera) ----------
  const HN = 84, HD = 4, H0 = -HN * HD / 2;
  const WAVE_C = 210, WAVE_DAMP = 2.2, WAVE_NU = 0.06;

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function Sim() {
    this.rand = mulberry(20261218);
    this.step = 0; this.vol = 0; this.level = BOT_Y; this.rL = 0;
    this.h = new Float32Array(HN * HN); this.hv = new Float32Array(HN * HN); this.foam = new Float32Array(HN * HN);
    this.tmp = new Float32Array(HN * HN); this.mask = new Uint8Array(HN * HN);
    this.slosh = 0; this.sloshV = 0;
    this.stream = [];      // {x,y,vx,vy,w0,v0,vol,id}
    this.drops = [];       // {x,y,z,vx,vy,vz,r}
    this.wall = [];        // {x,y,side,r,vy,life,max}
    this.bubbles = [];     // {x,y,z,r,ph,vy}
    this.cubes = T.ICE.map(([t0, x, a, w, z], i) => ({ t0, x, y: -70, z, a, w, vx: 0, vy: 0, s: 34, on: false, wet: false, i }));
    this.impact = null; this.sid = 0; this.splashes = [];
  }
  Sim.prototype.idx = function (gx, gz) { return gz * HN + gx; };
  Sim.prototype.sampleRaw = function (arr, x, z) {
    const fx = (x - H0) / HD - 0.5, fz = (z - H0) / HD - 0.5;
    let ix = Math.floor(fx), iz = Math.floor(fz); const ux = fx - ix, uz = fz - iz;
    if (ix < 0) { ix = 0; } if (iz < 0) { iz = 0; } if (ix > HN - 2) ix = HN - 2; if (iz > HN - 2) iz = HN - 2;
    const a = arr[iz * HN + ix], b = arr[iz * HN + ix + 1], c = arr[(iz + 1) * HN + ix], d = arr[(iz + 1) * HN + ix + 1];
    return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
  };
  // total surface height (px, up = positive): ripples + slosh tilt
  Sim.prototype.hTot = function (x, z) { return this.sampleRaw(this.h, x, z) + (this.rL > 1 ? this.slosh * x / this.rL : 0); };
  Sim.prototype.foamAt = function (x, z) { return this.sampleRaw(this.foam, x, z); };
  Sim.prototype.surfY = function (x, z) { return this.level + KZ * z - this.hTot(x, z); };
  Sim.prototype.kick = function (arr, x, z, amp, sig) {
    const g0 = Math.floor((x - 3 * sig - H0) / HD), g1 = Math.ceil((x + 3 * sig - H0) / HD);
    const k0 = Math.floor((z - 3 * sig - H0) / HD), k1 = Math.ceil((z + 3 * sig - H0) / HD);
    for (let gz = Math.max(0, k0); gz <= Math.min(HN - 1, k1); gz++) for (let gx = Math.max(0, g0); gx <= Math.min(HN - 1, g1); gx++) {
      const i = gz * HN + gx; if (!this.mask[i]) continue;
      const dx = H0 + (gx + .5) * HD - x, dz = H0 + (gz + .5) * HD - z;
      arr[i] += amp * Math.exp(-(dx * dx + dz * dz) / (2 * sig * sig));
    }
  };
  Sim.prototype.updateMask = function () {
    const r = this.rL - 1.5, r2 = r * r;
    for (let gz = 0; gz < HN; gz++) for (let gx = 0; gx < HN; gx++) {
      const i = gz * HN + gx, x = H0 + (gx + .5) * HD, z = H0 + (gz + .5) * HD;
      const m = (this.vol > 0 && x * x + z * z < r2) ? 1 : 0;
      if (!m) { this.h[i] = 0; this.hv[i] = 0; this.foam[i] = 0; }
      this.mask[i] = m;
    }
  };
  Sim.prototype.waves = function () {
    const h = this.h, v = this.hv, m = this.mask, k = WAVE_C * WAVE_C / (HD * HD), damp = Math.exp(-WAVE_DAMP * DT);
    let sum = 0, n = 0;
    for (let gz = 1; gz < HN - 1; gz++) for (let gx = 1; gx < HN - 1; gx++) {
      const i = gz * HN + gx; if (!m[i]) continue;
      const c = h[i];
      const l = m[i - 1] ? h[i - 1] : c, r = m[i + 1] ? h[i + 1] : c, u = m[i - HN] ? h[i - HN] : c, d = m[i + HN] ? h[i + HN] : c;
      v[i] = (v[i] + k * (l + r + u + d - 4 * c) * DT) * damp;
    }
    const t2 = this.tmp;
    for (let gz = 1; gz < HN - 1; gz++) for (let gx = 1; gx < HN - 1; gx++) {
      const i = gz * HN + gx; if (!m[i]) { t2[i] = 0; continue; }
      const c = v[i], l = m[i - 1] ? v[i - 1] : c, r = m[i + 1] ? v[i + 1] : c, u = m[i - HN] ? v[i - HN] : c, d = m[i + HN] ? v[i + HN] : c;
      t2[i] = c + WAVE_NU * (l + r + u + d - 4 * c);
    }
    for (let i = 0; i < v.length; i++) if (m[i]) v[i] = t2[i];
    for (let i = 0; i < h.length; i++) if (m[i]) { h[i] += v[i] * DT; sum += h[i]; n++; }
    if (n) { const mean = sum / n; for (let i = 0; i < h.length; i++) if (m[i]) h[i] -= mean; }   // ripples never change the volume
    // slosh (first sloshing mode of the bowl)
    const w = 2 * Math.PI * 1.7, z = 0.07;
    this.sloshV += (-w * w * this.slosh - 2 * z * w * this.sloshV) * DT; this.slosh += this.sloshV * DT;
    // foam: decay + a little spreading
    const f = this.foam, tmp = this.tmp, fd = Math.exp(-CFG.foamDecay * DT);
    if (this.step % 3 === 0) {
      for (let gz = 1; gz < HN - 1; gz++) for (let gx = 1; gx < HN - 1; gx++) { const i = gz * HN + gx; tmp[i] = m[i] ? (f[i] * 0.8 + (f[i - 1] + f[i + 1] + f[i - HN] + f[i + HN]) * 0.05) : 0; }
      for (let i = 0; i < f.length; i++) f[i] = tmp[i] * fd * fd * fd;
    }
  };
  Sim.prototype.emit = function (t) {
    const f = flow(t); if (f <= 0) return;
    const b = POSE(t), r = b.rot * Math.PI / 180, dx = Math.sin(r), dy = -Math.cos(r);
    const sp = 330 + 40 * f;
    this.stream.push({ x: MOUTHc[0] + dx * 2 + (this.rand() - .5) * .3, y: MOUTHc[1] + dy * 2, vx: dx * sp, vy: dy * sp, w0: 12.5 * Math.sqrt(f), v0: sp, vol: Q * f * DT, id: this.sid++, f, b: this.step });
  };
  Sim.prototype.impactAt = function (p, sp) {
    const x = p.x - CX;
    this.vol += p.vol;
    const k = p.w0 / 12.5;
    this.kick(this.hv, x, 0, -16 * k * (sp / 1400), 6.5);
    this.sloshV += 0.0016 * p.vx * k;
    this.kick(this.foam, x + (this.rand() - .5) * 6, (this.rand() - .5) * 6, 0.05 * k * CFG.foamGain, 7);
    this.impact = { x, t: this.step * DT };
    if (this.rand() < 0.55 * k) this.bubbles.push({ x: x + (this.rand() - .5) * 10, y: this.level + 6 + this.rand() * this.rand() * Math.min(48, BOT_Y - this.level - 4), z: (this.rand() - .5) * 16, r: 0.7 + this.rand() * this.rand() * 2.6, ph: this.rand() * 6.28, vy: 0 });
    if (this.rand() < 0.16 * k * Math.min(1.4, sp / 1200)) {
      const a = (this.rand() - .5) * 1.9, s = (160 + this.rand() * 340) * Math.min(1.3, sp / 1300);
      this.drops.push({ x: p.x, y: p.y - 1, z: (this.rand() - .5) * 10, vx: Math.sin(a) * s + p.vx * 0.12, vy: -Math.cos(a) * s * 0.9, vz: (this.rand() - .5) * 120, r: 0.7 + this.rand() * 1.9 });
    }
  };
  Sim.prototype.stepOnce = function () {
    const t = this.step * DT;
    // level + disc
    this.level = levelFor(this.vol); this.rL = rIn(this.level);
    if (this.step % 2 === 0) this.updateMask();
    this.emit(t);
    // stream
    const keep = [];
    for (const p of this.stream) {
      p.vy += G * DT; p.x += p.vx * DT; p.y += p.vy * DT;
      const sy = this.vol > 0 ? this.surfY(p.x - CX, 0) : BOT_Y - 1;
      if (p.y >= Math.min(sy, BOT_Y - 1) && p.y > RIM_Y - 20) { this.impactAt(p, Math.hypot(p.vx, p.vy)); continue; }
      if (p.y < 1200) keep.push(p);
    }
    this.stream = keep;
    // splash droplets
    const dk = [];
    for (const d of this.drops) {
      d.vy += G * DT; d.x += d.vx * DT; d.y += d.vy * DT; d.z += d.vz * DT;
      const x = d.x - CX;
      if (d.y > RIM_Y && d.y < BOT_Y) {
        const rw = rIn(d.y);
        if (Math.hypot(x, d.z) > rw - 1) {          // hit the inside of the glass: cling and slide
          this.wall.push({ th: Math.atan2(d.z, x), y: d.y, r: d.r * 1.1, vy: 6 + this.rand() * 18, life: 1.4 + this.rand() * 1.6, y0: d.y });
          continue;
        }
        if (this.vol > 0 && Math.abs(x) < this.rL && d.y >= this.surfY(x, d.z) && d.vy > 0) {
          this.kick(this.hv, x, d.z, -5 * d.r, 3.5);
          if (this.rand() < 0.3) this.bubbles.push({ x, y: this.level + 2 + this.rand() * 6, z: d.z, r: 0.6 + this.rand() * 0.9, ph: this.rand() * 6.28, vy: 0 });
          continue;
        }
      }
      if (d.y < 1000) dk.push(d);
    }
    this.drops = dk;
    // drops clinging to the glass slide down and rejoin
    const wk = [];
    for (const w of this.wall) {
      w.life -= DT; w.y += w.vy * DT; w.vy *= 0.995;
      const rw = rIn(w.y) - 1.2; w.x = CX + rw * Math.cos(w.th); w.z = rw * Math.sin(w.th);
      if (w.life <= 0 || w.y >= this.surfY(w.x - CX, w.z) - KZ * w.z - 0.5 || w.y > BOT_Y) continue;
      wk.push(w);
    }
    this.wall = wk;
    // bubbles rise, wobble, pop at the surface
    const bk = [];
    for (const b of this.bubbles) {
      b.vy = Math.min(b.vy + 900 * DT, 45 + 38 * b.r);
      b.y -= b.vy * DT; b.ph += DT * (7 + b.r);
      b.x += Math.sin(b.ph) * 0.18;
      const rw = rIn(b.y) - b.r - 1; const rr = Math.hypot(b.x, b.z); if (rr > rw && rr > 0) { b.x *= rw / rr; b.z *= rw / rr; }
      if (b.y <= this.surfY(b.x, b.z) + b.r * 0.6) {
        this.kick(this.hv, b.x, b.z, -1.6 * b.r, 2.8);
        this.kick(this.foam, b.x, b.z, 0.03 * b.r * CFG.foamGain, 4);
        continue;
      }
      bk.push(b);
    }
    this.bubbles = bk;
    if (this.step === Math.round(T.LIME * SPS)) { this.kick(this.hv, 110, -77, -45, 8); this.kick(this.foam, 110, -77, 0.08, 6); }
    this.stepCubes(t);
    if (this.vol > 0) this.waves();
    this.step++;
  };
  Sim.prototype.stepCubes = function (t) {
    for (const c of this.cubes) {
      if (!c.on) { if (t >= c.t0) c.on = true; else continue; }
      const sy = this.vol > 0 ? this.level - (this.rL > 1 ? this.slosh * (c.x - CX) / this.rL : 0) : BOT_Y;
      const bottom = c.y + c.s * 0.5;
      const sub = Math.max(0, Math.min(1, (bottom - sy) / c.s));
      let ay = G;
      if (sub > 0) {
        ay -= G * sub * 1.32;                               // buoyancy: floats about 3/4 under
        const sp = Math.hypot(c.vx, c.vy), drag = Math.exp(-(3.2 + 0.05 * sp) * sub * DT);
        c.vx *= drag; c.vy *= drag; c.w *= Math.exp(-4 * sub * DT);
        if (!c.wet) {                                       // first contact: splash, crater ring, air
          c.wet = true;
          const sp = Math.max(0, c.vy), k = Math.min(1.6, sp / 900);
          const x = c.x - CX;
          this.splashes.push({ x, z: c.z, t: this.step * DT, k, w: c.s });
          this.kick(this.hv, x, c.z, -150 * k, 10);
          this.sloshV += 0.0025 * x * k;
          for (let i = 0; i < Math.round(22 * k); i++) {
            const a = (this.rand() - .5) * 1.7, s = (200 + this.rand() * 420) * k;
            this.drops.push({ x: c.x + (this.rand() - .5) * c.s, y: sy - 2, z: c.z + (this.rand() - .5) * 14, vx: Math.sin(a) * s, vy: -Math.cos(a) * s, vz: (this.rand() - .5) * 140, r: 0.9 + this.rand() * this.rand() * 2.6 });
          }
          for (let i = 0; i < Math.round(18 * k); i++) this.bubbles.push({ x: x + (this.rand() - .5) * c.s, y: sy + 4 + this.rand() * c.s, z: c.z + (this.rand() - .5) * 10, r: 0.6 + this.rand() * 2.2, ph: this.rand() * 6.28, vy: 0 });
          this.kick(this.foam, x, c.z, 0.35 * k, 10);
        }
        // a bobbing cube keeps making small waves
        this.kick(this.hv, c.x - CX, c.z, -c.vy * 0.0016 * sub, 10);
      }
      if (sub > 0) c.w += -Math.sin(4 * c.a) * 26 * sub * DT;
      c.vy += ay * DT; c.x += c.vx * DT; c.y += c.vy * DT; c.a += c.w * DT;
    }
    // cube vs cube
    const [a, b] = this.cubes;
    if (a.on && b.on) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = (a.s + b.s) * 0.62; if (d < min) { const k = (min - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; a.vx -= dx * k * 30; b.vx += dx * k * 30; } }
    // cube vs glass: keep corners inside the bowl
    for (const c of this.cubes) {
      if (!c.on || c.y < RIM_Y - c.s) continue;
      const ca = Math.cos(c.a), sa = Math.sin(c.a), h = c.s / 2;
      for (const [lx, ly] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
        const wx = c.x + lx * ca - ly * sa, wy = c.y + lx * sa + ly * ca;
        if (wy < RIM_Y) continue;
        const rw = rIn(Math.min(wy, BOT_Y)) - 1, dx = wx - CX;
        if (wy > BOT_Y - 1) { c.y -= (wy - BOT_Y + 1) * 0.6; c.vy = Math.min(c.vy, 0); }
        if (Math.abs(dx) > rw) { const pen = Math.abs(dx) - rw; c.x -= Math.sign(dx) * pen * 0.7; c.vx *= 0.6; c.vy *= 0.9; c.w += -Math.sign(dx) * ly * 0.0009 * pen * SPS; }
      }
    }
  };
  Sim.prototype.runTo = function (t) { const target = Math.round(t * SPS); while (this.step < target) this.stepOnce(); };

  const api = { Sim, SPS, T, cfg: CFG, calib, bottlePose, flow, MOUTH, setPose, pose: t => POSE(t), RIM_Y, BOT_Y, CX, KZ, halfW, rIn, levelFor, volAt, LEFT };
  if (typeof module !== 'undefined') module.exports = api; else root.LIQ = api;
})(this);

// liquid_render.js: screen-space shading for sim2 (game-style).
// Bulk: per-pixel. Surface = voxel-space march of the height field (front to back, y-buffer),
// Fresnel mix of a warm bar environment (lamp streak, marigold neon) and the cloudy body; foam; meniscus.
// Body = Beer-Lambert through the bowl (thickness from the glass profile), refracted slats, TIR band under
// the surface line, caustic glow, edge Fresnel. Then bubbles/aeration (clipped to the liquid), ice, stream, drops.
(function () {
  const BX0 = 110, BY0 = 296, BW = 320, BH = 240;
  const CX = LIQ.CX, KZ = LIQ.KZ, BOT = LIQ.BOT_Y, RIM = LIQ.RIM_Y;
  let S, PW, PH, buf, bctx, img, D, RROW;
  function setScale(s) {
    S = s; PW = Math.round(BW * S); PH = Math.round(BH * S);
    buf = document.createElement('canvas'); buf.width = PW; buf.height = PH;
    bctx = buf.getContext('2d'); img = bctx.createImageData(PW, PH); D = img.data;
    RROW = new Float32Array(PH);
    CY1 = new Float32Array(PH); CY2 = new Float32Array(PH);
    for (let p = 0; p < PH; p++) { const y = BY0 + (p + .5) / S; RROW[p] = (y >= RIM && y <= BOT) ? LIQ.rIn(y) : 0; CY1[p] = Math.exp(-(((y - (BOT - 13)) / 9) ** 2)); CY2[p] = Math.exp(-(((y - 463) / 5) ** 2)); }
  }
  const TOP = [240, 242, 176], DEEP = [190, 206, 92], SURF = [240, 243, 182];
  const SIG = [0.010, 0.0075, 0.030], SCAT = 0.024;
  // lookup tables for the body shading
  const TC = new Float32Array(1026), TF = new Float32Array(514), THB1 = new Float32Array(1026), THB2 = new Float32Array(1026);
  for (let i = 0; i < 1026; i++) { const xr = Math.min(1, i / 512 - 1); TC[i] = Math.sqrt(Math.max(0, 1 - xr * xr)); THB1[i] = Math.exp(-(((xr + 0.6) / 0.075) ** 2)) * 0.32; THB2[i] = Math.exp(-(((xr - 0.72) / 0.05) ** 2)) * 0.10; }
  for (let i = 0; i < 514; i++) { const c = Math.min(1, i / 512); TF[i] = 0.03 + 0.97 * Math.pow(1 - c, 5); }
  const TOP_ = new Float32Array(1202), TT0 = new Float32Array(1202), TT1 = new Float32Array(1202), TT2 = new Float32Array(1202);
  for (let i = 0; i < 1202; i++) { const th = i / 2; TOP_[i] = 1 - Math.exp(-SCAT * th); TT0[i] = Math.exp(-SIG[0] * th); TT1[i] = Math.exp(-SIG[1] * th); TT2[i] = Math.exp(-SIG[2] * th); }
  const TTIR = new Float32Array(402), TEL = new Float32Array(402);
  for (let i = 0; i < 402; i++) { const d = i / 20; TTIR[i] = Math.exp(-d / 2.4) * 0.55; TEL[i] = Math.exp(-d / 0.9) * 0.4; }
  let CY1, CY2;
  setScale(2);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  // foam cells: tileable Voronoi F1 texture (bubbles), 3.2 px cells in surface space
  const FN = 96, FC = 4.5, FT = new Float32Array(FN * FN);
  { const G = 30, pts = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + hash(i, j)) / G, (j + hash(j + 77, i + 13)) / G]);
    for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) {
      const u = x / FN, v = y / FN; let m = 9;
      const ci = Math.floor(u * G), cj = Math.floor(v * G);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = (ci + di + G) % G, jj = (cj + dj + G) % G, q = pts[jj * G + ii];
        let dx = q[0] - u, dy = q[1] - v; dx -= Math.round(dx); dy -= Math.round(dy);
        m = Math.min(m, Math.hypot(dx, dy) * G);
      }
      FT[y * FN + x] = Math.min(1, m / 0.7);
    } }
  function foamTex(x, z) { const fx = ((Math.floor(x / FC * 4) % FN) + FN) % FN, fz = ((Math.floor(z / FC * 4) % FN) + FN) % FN; return FT[fz * FN + fx]; }
  // environment seen in the surface: dark warm room, a pendant lamp, a marigold neon glow
  const ENV = [0, 0, 0];
  function env(rx, ry) {
    const k = sstep(-0.1, 0.45, ry);
    let r = 104 + (200 - 104) * k, g = 80 + (176 - 80) * k, b = 54 + (132 - 54) * k;
    const lamp = Math.exp(-((rx + 0.115) ** 2) / (2 * 0.016 ** 2) - ((ry - 0.17) ** 2) / (2 * 0.05 ** 2));
    const lamp2 = Math.exp(-((rx + 0.115) ** 2) / (2 * 0.05 ** 2) - ((ry - 0.17) ** 2) / (2 * 0.12 ** 2));
    const neon = Math.exp(-((rx - 0.15) ** 2) / (2 * 0.035 ** 2) - ((ry - 0.12) ** 2) / (2 * 0.07 ** 2));
    r += 640 * lamp + 80 * lamp2 + 90 * neon; g += 610 * lamp + 72 * lamp2 + 60 * neon; b += 540 * lamp + 60 * lamp2 + 20 * neon;
    ENV[0] = r; ENV[1] = g; ENV[2] = b;
  }
  // per-frame height field copies (ripples + slosh tilt) and gradients
  let HN = 0, HD = 4, H0 = 0, Hf = null, GXf = null, GZf = null;
  function prep(sim) {
    const h = sim.h; HN = Math.round(Math.sqrt(h.length)); H0 = -HN * HD / 2;
    if (!Hf || Hf.length !== h.length) { Hf = new Float32Array(h.length); GXf = new Float32Array(h.length); GZf = new Float32Array(h.length); }
    const tilt = sim.rL > 1 ? sim.slosh / sim.rL : 0;
    for (let gz = 0; gz < HN; gz++) for (let gx = 0; gx < HN; gx++) { const i = gz * HN + gx; Hf[i] = h[i] + tilt * (H0 + (gx + .5) * HD); }
    for (let gz = 1; gz < HN - 1; gz++) for (let gx = 1; gx < HN - 1; gx++) {
      const i = gz * HN + gx, m = sim.mask;
      const l = m[i - 1] ? Hf[i - 1] : Hf[i], r = m[i + 1] ? Hf[i + 1] : Hf[i], u = m[i - HN] ? Hf[i - HN] : Hf[i], d = m[i + HN] ? Hf[i + HN] : Hf[i];
      GXf[i] = (r - l) / (2 * HD); GZf[i] = (d - u) / (2 * HD);
    }
  }
  function bil(arr, x, z) {
    let fx = (x - H0) / HD - .5, fz = (z - H0) / HD - .5;
    if (fx < 0) fx = 0; if (fz < 0) fz = 0; if (fx > HN - 1.001) fx = HN - 1.001; if (fz > HN - 1.001) fz = HN - 1.001;
    const ix = fx | 0, iz = fz | 0, ux = fx - ix, uz = fz - iz, i = iz * HN + ix;
    return (arr[i] * (1 - ux) + arr[i + 1] * ux) * (1 - uz) + (arr[i + HN] * (1 - ux) + arr[i + HN + 1] * ux) * uz;
  }
  function put(i, r, g, b, a) { const k = i * 4; D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = a; }

  function drawBulk(sim, alpha) {
    D.fill(0);
    const L = sim.level, rL = sim.rL;
    if (sim.vol <= 0 || rL < 1) return null;
    prep(sim);
    const yFront = new Float32Array(PW).fill(1e9);
    const tdepth = Math.max(18, BOT - L);
    for (let px = 0; px < PW; px++) {
      const sx = BX0 + (px + .5) / S, x = sx - CX, ax = Math.abs(x);
      if (ax >= rL) continue;
      const covx = clamp((rL - ax) * S + .5, 0, 1);
      const zmax = Math.sqrt(rL * rL - x * x);
      // ---- surface: front-to-back march with a y-buffer ----
      let ybuf = 1e9, first = true;
      const vx = -x / 900, vy = 0.16, vz = 1, vn = Math.hypot(vx, vy, vz);
      for (let z = zmax, dz = Math.max(1.25, 0.9 / (KZ * S)); z >= -zmax; z -= dz) {
        const hgt = bil(Hf, x, z), sy = L + KZ * z - hgt;
        const yd = (sy - BY0) * S;
        if (first) { yFront[px] = sy; ybuf = yd; first = false; }
        if (yd >= ybuf) continue;
        // shade this surface sample
        const hx = bil(GXf, x, z), hz = bil(GZf, x, z);
        let nx = -hx * 1.3, ny = 1, nz = -hz * 1.3; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const Vx = vx / vn, Vy = vy / vn, Vz = vz / vn;
        const ndv = Math.max(0.0, nx * Vx + ny * Vy + nz * Vz);
        const F = (0.02 + 0.98 * Math.pow(1 - ndv, 5)) * (0.62 - 0.12 * z / Math.max(1, zmax));
        const Rx = 2 * ndv * nx - Vx, Ry = 2 * ndv * ny - Vy;
        env(Rx, Ry);
        const lit = 0.9 + 0.12 * (-x / rL);
        let r = SURF[0] * lit * (1 - F) + ENV[0] * F, g = SURF[1] * lit * (1 - F) + ENV[1] * F, b = SURF[2] * lit * (1 - F) + ENV[2] * F;
        // foam
        const fo = bil(sim.foam, x, z);
        if (fo > 0.01) { const ft = foamTex(x, z), c = sstep(ft - 0.55, ft + 0.35, fo * 2.2) * 0.75; r += (252 - r) * c; g += (250 - g) * c; b += (236 - b) * c; }
        // meniscus: the liquid climbs the glass and catches light
        const rr = Math.hypot(x, z), men = sstep(rL - 4, rL - 0.6, rr);
        r += 120 * men; g += 120 * men; b += 100 * men;
        // fill rows [yd, ybuf)
        const p0 = Math.max(0, Math.floor(yd)), p1 = Math.min(PH - 1, Math.ceil(ybuf) - 1);
        for (let p = p0; p <= p1; p++) {
          let cov = covx;
          if (p === Math.floor(yd)) cov *= 1 - (yd - Math.floor(yd));
          const i = p * PW + px, k = i * 4;
          const a = 255 * alpha * cov;
          if (a >= D[k + 3] || p > Math.floor(yd)) put(i, r, g, b, Math.max(a, p > Math.floor(yd) ? 255 * alpha * covx : 0));
        }
        ybuf = yd;
      }
      // ---- body: rows below the front edge (all the shading terms come from lookup tables) ----
      const pf = (yFront[px] - BY0) * S;
      const bxr = CX - x * 0.55, mm = ((bxr % 30) + 30) % 30, sl = mm < 2 ? 0.72 : mm < 4 ? 1.12 : 1;
      const bgr = 36 * sl, bgg = 23 * sl, bgb = 15 * sl;
      const cx1 = Math.exp(-((x / 15) ** 2)) * 0.45, cx2 = Math.exp(-((x / 40) ** 2)) * 0.18 * (L < 455 ? 1 : 0);
      const yF = yFront[px];
      for (let p = Math.max(0, Math.floor(pf)); p < PH; p++) {
        const y = BY0 + (p + .5) / S; if (y > BOT) break;
        const r0 = RROW[p]; if (r0 <= ax) continue;
        const cov = clamp((r0 - ax) * S + .5, 0, 1);
        const xr = x / r0, xi = ((xr + 1) * 512) | 0, c = TC[xi], thick = 2 * r0 * c, ti = (thick * 2) | 0;
        const dn = clamp((y - L) / tdepth, 0, 1);
        const op = TOP_[ti], iop = 1 - op;
        const lit = (0.80 + 0.24 * (1 - dn) - 0.14 * xr) * op;
        let r = bgr * TT0[ti] * iop + (TOP[0] + (DEEP[0] - TOP[0]) * dn) * lit;
        let g = bgg * TT1[ti] * iop + (TOP[1] + (DEEP[1] - TOP[1]) * dn) * lit;
        let b = bgb * TT2[ti] * iop + (TOP[2] + (DEEP[2] - TOP[2]) * dn) * lit;
        const F = TF[(c * 512) | 0], iF = 1 - F;
        r = r * iF + 40 * F; g = g * iF + 28 * F; b = b * iF + 18 * F;
        const dt = y - yF, tir = dt < 0 ? TTIR[0] : dt < 20 ? TTIR[(dt * 20) | 0] : 0;
        r += (255 - r) * tir; g += (255 - g) * tir; b += (226 - b) * tir;
        const de = r0 - ax, add = THB1[xi] * (1 - 0.6 * dn) + THB2[xi] + (de < 20 ? TEL[(de * 20) | 0] : 0);
        r += (255 - r) * add; g += (255 - g) * add; b += (238 - b) * add;
        const ca = cx1 * CY1[p] + cx2 * CY2[p];
        r += (255 - r) * ca; g += (250 - g) * ca; b += (200 - b) * ca;
        const k = (p * PW + px) * 4; D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = 255 * alpha * cov;
      }
    }
    bctx.putImageData(img, 0, 0);
    return yFront;
  }

  // ---------------- particles & props ----------------
  function aeration(t) { let a = 0; for (let k = 0; k < 90; k++) { const tau = k / 45; a += LIQ.flow(t - tau) * Math.exp(-tau / 0.45) / 45; } return a / 0.45; }
  function drawBubbles(ctx, sim, t, alpha) {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    // aeration plume under the impact
    const aer = aeration(t);
    if (aer > 0.01 && sim.impact) {
      const ix = CX + sim.impact.x, iy = sim.level;
      const depth = Math.min(40, BOT - iy);
      ctx.save(); ctx.translate(ix, iy + depth * 0.35); ctx.scale(1, 1.25);
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
      g.addColorStop(0, `rgba(255,255,244,${0.55 * aer * alpha})`); g.addColorStop(0.5, `rgba(255,255,240,${0.22 * aer * alpha})`); g.addColorStop(1, 'rgba(255,255,240,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      const fr = Math.floor(t * 30);
      ctx.fillStyle = `rgba(255,255,248,${0.75 * aer * alpha})`;
      for (let i = 0; i < 70; i++) {
        const a = hash(i, fr) * Math.PI * 2, d = Math.sqrt(hash(i + 9, fr)) * 24;
        const bx = ix + Math.cos(a) * d, by = iy + 3 + Math.abs(Math.sin(a)) * d * 1.1;
        ctx.fillRect(bx, by, 0.7, 0.7);
      }
    }
    for (const b of sim.bubbles) {
      const x = CX + b.x, y = b.y + KZ * b.z, r = b.r, back = b.z < 0 ? 0.6 : 1;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,236,${0.16 * alpha * back})`; ctx.fill();
      ctx.lineWidth = Math.min(0.9, 0.35 + r * 0.15); ctx.strokeStyle = `rgba(255,255,246,${0.8 * alpha * back})`; ctx.stroke();
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.38, Math.max(0.35, r * 0.28), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.95 * alpha * back})`; ctx.fill();
    }
    ctx.restore();
  }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawIce(ctx, sim, alpha) {
    for (const c of sim.cubes) {
      if (!c.on) continue;
      const h = c.s / 2, cx = c.x, cy = c.y + KZ * c.z;
      const wl = sim.vol > 0 ? sim.surfY(cx - CX, c.z) : 1e9;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.translate(cx, cy); ctx.rotate(c.a);
      rrect(ctx, -h, -h, c.s, c.s, 7);
      const g = ctx.createLinearGradient(-h, -h, h, h);
      g.addColorStop(0, 'rgba(255,255,255,.40)'); g.addColorStop(.5, 'rgba(225,242,250,.10)'); g.addColorStop(1, 'rgba(255,255,255,.26)');
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      // clear centre window with a frosted border
      rrect(ctx, -h + 5, -h + 5, c.s - 10, c.s - 10, 4); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fill();
      ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.stroke();
      // bevel corners
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(sx * (h - 2), sy * (h - 2)); ctx.lineTo(sx * (h - 5), sy * (h - 5)); }
      ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.stroke();
      // refraction streak and a frozen-in crack
      ctx.beginPath(); ctx.moveTo(-h + 7, h - 9); ctx.quadraticCurveTo(-2, 2, h - 9, -3); ctx.strokeStyle = 'rgba(70,80,30,.22)'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(1, -3); ctx.lineTo(-1, 4); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = .8; ctx.stroke();
      // edge glints
      ctx.beginPath(); ctx.moveTo(-h + 8, -h + 2.5); ctx.lineTo(-h + 17, -h + 2.5); ctx.moveTo(-h + 2.5, -h + 8); ctx.lineTo(-h + 2.5, -h + 13); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
      // under the waterline the cube is seen through the drink
      if (wl < cy + h * 1.5) {
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.rect(cx - 40, wl, 80, 80); ctx.clip();
        ctx.translate(cx, cy); ctx.rotate(c.a); rrect(ctx, -h - .5, -h - .5, c.s + 1, c.s + 1, 6);
        ctx.fillStyle = 'rgba(212,224,120,.55)'; ctx.fill();
        ctx.restore();
        // meniscus around the cube
        const half = Math.min(h * 1.25, 22);
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.ellipse(cx, wl + .5, half, 2.6, 0, 0, Math.PI); ctx.strokeStyle = 'rgba(255,255,240,.85)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
      }
    }
  }
  const OPTS = { flecks: 0 };
  function fhash(a, b) { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }
  function drawStream(ctx, sim, alpha) {
    const st = sim.stream; if (!st.length) return null;
    const runs = []; let cur = [st[0]];
    for (let i = 1; i < st.length; i++) { if (st[i].id === st[i - 1].id + 1) cur.push(st[i]); else { runs.push(cur); cur = [st[i]]; } }
    runs.push(cur);
    let tip = null;
    for (const run0 of runs) {
      const pts = [];
      for (const p of run0) {
        const v = Math.hypot(p.vx, p.vy), age = (sim.step - p.b) / LIQ.SPS;
        let w = p.w0 * Math.sqrt(p.v0 / Math.max(v, p.v0));
        const amp = Math.min(0.42, 0.05 * Math.exp(age / 0.085));
        w *= 1 + amp * Math.sin(p.id * 2 * Math.PI / 6.5 + 1.3) + 0.06 * Math.sin(p.id * 0.9);
        pts.push({ x: p.x, y: p.y, w, vx: p.vx, vy: p.vy, id: p.id });
      }
      pts.reverse();   // mouth first, lowest (oldest) last
      // reach down to the surface
      const last = pts[pts.length - 1];
      if (sim.vol > 0 && last.vy > 0) { const sy = sim.surfY(last.x - CX, 0); if (sy - last.y < 14 && sy > last.y - 2) { pts.push({ x: last.x + last.vx / last.vy * (sy - last.y), y: sy + 1, w: last.w, vx: last.vx, vy: last.vy }); tip = { x: pts[pts.length - 1].x, y: sy, w: last.w }; } }
      // split where it pinches off
      let seg = [];
      const segs = [];
      for (const q of pts) { if (q.w < 1.1) { if (seg.length) segs.push(seg); seg = []; } else seg.push(q); }
      if (seg.length) segs.push(seg);
      for (const s of segs) {
        if (s.length === 1) { const q = s[0]; ctx.beginPath(); ctx.arc(q.x, q.y, q.w / 2, 0, Math.PI * 2); ctx.fillStyle = `rgba(222,230,140,${.9 * alpha})`; ctx.fill(); continue; }
        const Lp = [], Rp = [];
        for (let i = 0; i < s.length; i++) {
          const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
          let tx = b.x - a.x, ty = b.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
          const nx = -ty, ny = tx, hw = s[i].w / 2;
          Lp.push([s[i].x + nx * hw, s[i].y + ny * hw]); Rp.push([s[i].x - nx * hw, s[i].y - ny * hw]);
        }
        const path = () => {
          ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
          for (let i = 1; i < Lp.length - 1; i++) ctx.quadraticCurveTo(Lp[i][0], Lp[i][1], (Lp[i][0] + Lp[i + 1][0]) / 2, (Lp[i][1] + Lp[i + 1][1]) / 2);
          ctx.lineTo(Lp[Lp.length - 1][0], Lp[Lp.length - 1][1]);
          const e = s[s.length - 1]; ctx.arcTo(e.x + (e.vx > 0 ? 0 : 0), e.y + e.w * 0.5, Rp[Rp.length - 1][0], Rp[Rp.length - 1][1], e.w * 0.5);
          ctx.lineTo(Rp[Rp.length - 1][0], Rp[Rp.length - 1][1]);
          for (let i = Rp.length - 2; i > 0; i--) ctx.quadraticCurveTo(Rp[i][0], Rp[i][1], (Rp[i][0] + Rp[i - 1][0]) / 2, (Rp[i][1] + Rp[i - 1][1]) / 2);
          ctx.lineTo(Rp[0][0], Rp[0][1]); ctx.closePath();
        };
        // body of the stream (translucent, a little darker at the edges than the core)
        path(); const g = ctx.createLinearGradient(s[0].x - 10, 0, s[0].x + 10, 0);
        ctx.fillStyle = `rgba(214,224,124,${0.86 * alpha})`; ctx.fill();
        ctx.lineWidth = 0.7; ctx.strokeStyle = `rgba(255,255,236,${0.55 * alpha})`; ctx.stroke();
        // core highlight on the lit side, and a darker shadow line on the other
        const line = (off, wmul, col) => {
          ctx.beginPath();
          for (let i = 0; i < s.length; i++) { const k = off; const x = Lp[i][0] * (0.5 - k) + Rp[i][0] * (0.5 + k), y = Lp[i][1] * (0.5 - k) + Rp[i][1] * (0.5 + k); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.strokeStyle = col; ctx.lineWidth = wmul; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
        };
        line(-0.22, Math.max(0.8, s[0].w * 0.16), `rgba(255,255,246,${0.85 * alpha})`);
        line(0.30, Math.max(0.6, s[0].w * 0.12), `rgba(140,150,48,${0.35 * alpha})`);
        // strained pour: fine air bubbles carried in the stream (they travel with it)
        if (OPTS.flecks) {
          ctx.fillStyle = `rgba(255,255,246,${0.8 * alpha * OPTS.flecks})`;
          for (let i = 0; i < s.length; i++) {
            const q = s[i], h1 = fhash(q.id || i, 1); if (h1 > 0.7) continue;
            const u = fhash(q.id || i, 2) - 0.5, x = Lp[i][0] * (0.5 - u * 0.8) + Rp[i][0] * (0.5 + u * 0.8), y = Lp[i][1] * (0.5 - u * 0.8) + Rp[i][1] * (0.5 + u * 0.8);
            const r = 0.45 + 0.75 * fhash(q.id || i, 3); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
          }
        }
      }
    }
    return tip;
  }
  function drawCrown(ctx, sim, tip, t, alpha) {
    if (!tip) return;
    const fr = Math.floor(t * 30), w = tip.w;
    ctx.save(); ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 8 + w * 1.4);
    g.addColorStop(0, 'rgba(255,255,246,.85)'); g.addColorStop(1, 'rgba(255,255,246,0)');
    ctx.save(); ctx.translate(tip.x, tip.y); ctx.scale(1, 0.32); ctx.translate(-tip.x, -tip.y);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tip.x, tip.y, 8 + w * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + hash(i, fr) * .6, rr = 3 + w * 0.7 + hash(i + 3, fr) * 4;
      const x = tip.x + Math.cos(a) * rr, y = tip.y + Math.sin(a) * rr * 0.32 - hash(i + 5, fr) * 3.5;
      ctx.beginPath(); ctx.arc(x, y, 0.6 + hash(i + 7, fr) * 1.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,248,.9)'; ctx.fill();
    }
    ctx.restore();
  }
  // splash crown: a thin sheet of liquid thrown up in a ring where the ice went in, rim breaking into beads
  function drawCrowns(ctx, sim, t, alpha) {
    for (const sp of sim.splashes) {
      const age = t - sp.t, D = 0.2; if (age < 0 || age > D) continue;
      const u = age / D, H = sp.k * 20 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * 0.3);
      const rx = sp.w * 0.55 + age * 150, ry = rx * KZ, cx = CX + sp.x, cy = sim.surfY(sp.x, sp.z);
      const a = alpha * (1 - u * u);
      const N = 26, top = [];
      for (let i = 0; i <= N; i++) {
        const th = Math.PI + i / N * Math.PI;   // back half first, then we close along the front
        const j = 0.8 + 0.2 * Math.sin(i * 1.45 + sp.x);
        top.push([cx + Math.cos(th) * rx * (1 + u * 0.18), cy + Math.sin(th) * ry - H * j]);
      }
      ctx.save();
      // back wall of the crown
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 2 * Math.PI);
      for (let i = N; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1]);
      ctx.closePath(); ctx.fillStyle = `rgba(236,242,184,${0.38 * a})`; ctx.fill();
      ctx.beginPath(); top.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.strokeStyle = `rgba(255,255,244,${0.8 * a})`; ctx.lineWidth = 1.1; ctx.stroke();
      // front wall, lower and brighter at the lip
      const ftop = [];
      for (let i = 0; i <= N; i++) { const th = i / N * Math.PI, j = 0.78 + 0.22 * Math.sin(i * 1.6 + sp.z); ftop.push([cx + Math.cos(th) * rx * (1 + u * 0.18), cy + Math.sin(th) * ry - H * 0.8 * j]); }
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
      for (let i = N; i >= 0; i--) ctx.lineTo(ftop[i][0], ftop[i][1]);
      ctx.closePath(); ctx.fillStyle = `rgba(232,240,170,${0.5 * a})`; ctx.fill();
      ctx.beginPath(); ftop.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.strokeStyle = `rgba(255,255,246,${0.9 * a})`; ctx.lineWidth = 1.2; ctx.stroke();
      // beads on the rim
      for (let i = 1; i < N; i += 3) { const p = (i % 2 ? ftop : top)[i]; ctx.beginPath(); ctx.arc(p[0], p[1] - 1.2, 1.1 + (i % 3) * 0.35, 0, Math.PI * 2); ctx.fillStyle = `rgba(248,250,214,${0.9 * a})`; ctx.fill(); }
      ctx.restore();
    }
  }
  function drawDrops(ctx, sim, alpha) {
    for (const d of sim.drops) {
      const x = d.x, y = d.y + KZ * d.z, r = d.r, v = Math.hypot(d.vx, d.vy) || 1;
      const st = 1 + Math.min(0.8, v / 1400);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(d.vy, d.vx)); ctx.scale(st, 1 / Math.sqrt(st));
      const dg = ctx.createRadialGradient(-r * .2, -r * .2, 0, 0, 0, r);
      dg.addColorStop(0, `rgba(248,250,210,${0.95 * alpha})`); dg.addColorStop(.7, `rgba(222,232,140,${0.9 * alpha})`); dg.addColorStop(1, `rgba(170,184,80,${0.85 * alpha})`);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = dg; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(x - r * .3, y - r * .35, Math.max(.35, r * .3), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.95 * alpha})`; ctx.fill();
    }
    for (const w of sim.wall) {
      const x = w.x, y = w.y + KZ * (w.z || 0), r = w.r, a = alpha * Math.min(1, w.life * 2);
      ctx.beginPath(); ctx.moveTo(x, w.y0 + KZ * (w.z || 0)); ctx.lineTo(x, y); ctx.strokeStyle = `rgba(232,238,170,${0.22 * a})`; ctx.lineWidth = r * 0.9; ctx.lineCap = 'round'; ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.scale(0.85, 1.15);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = `rgba(226,234,150,${0.8 * a})`; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(x - r * .3, y - r * .3, Math.max(.3, r * .3), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`; ctx.fill();
    }
  }

  // ---------------- lime wheel: a real 3D disc slotted on the back-right rim ----------------
  // The slit sits at the wheel's centre, so the wheel plane is radial to the glass at angle PHI.
  const LIME = { phi: -35 * Math.PI / 180, R: 46, T: 8, lift: 2 };
  const LE1 = [Math.cos(LIME.phi), 0, Math.sin(LIME.phi)], LN = [-Math.sin(LIME.phi), 0, Math.cos(LIME.phi)];
  function limeState(t) {
    const T0 = LIQ.T.LIME_IN, T1 = LIQ.T.LIME; if (t < T0) return null;
    const Cy = LIQ.RIM_Y - LIME.lift; let y = Cy, psi = 0;
    if (t < T1) { const u = (t - T0) / (T1 - T0); y = Cy - 430 * (1 - u * u); psi = 0.9 * (1 - u); }
    else { const tau = t - T1; psi = 0.13 * Math.exp(-5 * tau) * Math.sin(17 * tau); y = Cy + 2.2 * Math.exp(-7 * tau) * Math.sin(24 * tau); }
    return { x: 150 * Math.cos(LIME.phi), y, z: 150 * Math.sin(LIME.phi), psi, Cy };
  }
  function limeXf(ctx, x, y, z, flip) {
    const R = LIME.R, f = flip ? -1 : 1;
    ctx.transform(LE1[0] * R, KZ * LE1[2] * R, 0, R * f, CX + x, y + KZ * z);
  }
  function limeFace(ctx, psi) {
    ctx.rotate(psi);
    const disc = (r, col) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); };
    disc(1, '#3f7420'); disc(0.955, '#7fb03c'); disc(0.915, '#eef2cf'); disc(0.87, '#c9df8a');
    for (let i = 0; i < 10; i++) {
      const a0 = i * Math.PI / 5 + 0.045, a1 = (i + 1) * Math.PI / 5 - 0.045;
      ctx.beginPath(); ctx.arc(0, 0, 0.845, a0, a1); ctx.arc(0, 0, 0.21, a1 - 0.08, a0 + 0.08, true); ctx.closePath();
      const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 0.86);
      g.addColorStop(0, '#dcec9a'); g.addColorStop(0.5, '#b9d95a'); g.addColorStop(1, '#94c23b');
      ctx.fillStyle = g; ctx.fill();
      // juice vesicles: small radial teardrops
      for (let j = 0; j < 9; j++) {
        const a = a0 + 0.06 + (a1 - a0 - 0.12) * hash(i, j), r = 0.3 + 0.48 * hash(j + 11, i + 3);
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(r, 0, 0.075, 0.017, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(246,252,214,${0.3 + 0.25 * hash(i + 5, j)})`; ctx.fill(); ctx.restore();
      }
    }
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; ctx.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2); ctx.lineTo(Math.cos(a) * 0.87, Math.sin(a) * 0.87); }
    ctx.strokeStyle = '#eaf1c6'; ctx.lineWidth = 0.035; ctx.stroke();
    disc(0.21, '#e9f0c6'); disc(0.07, '#d4e49a');
    ctx.rotate(-psi);
    // wet cut face: soft sheen and two sharp glints from the bar light (top left)
    const sh = ctx.createRadialGradient(-0.38, -0.42, 0, -0.38, -0.42, 0.7);
    sh.addColorStop(0, 'rgba(255,255,245,.42)'); sh.addColorStop(1, 'rgba(255,255,245,0)');
    ctx.beginPath(); ctx.arc(0, 0, 0.87, 0, Math.PI * 2); ctx.fillStyle = sh; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(-0.46, -0.5, 0.11, 0.035, -0.75, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-0.2, -0.68, 0.05, 0.018, -0.3, 0, Math.PI * 2); ctx.fill();
    // rind edge catches light on the upper left
    ctx.beginPath(); ctx.arc(0, 0, 0.98, Math.PI * 1.05, Math.PI * 1.45); ctx.strokeStyle = 'rgba(214,240,150,.75)'; ctx.lineWidth = 0.035; ctx.stroke();
  }
  function drawLime(ctx, st, alpha, mode) {
    // mode 'body': rind side + face. mode 'refl': mirrored in the drink at the water plane.
    const L = mode === 'refl' ? st.L : 0;
    ctx.save(); ctx.globalAlpha = alpha;
    for (let k = mode === 'refl' ? 16 : 0; k <= 16; k++) {          // rind thickness: stack discs from the back face to the front
      const off = -LIME.T * (1 - k / 16);
      ctx.save();
      const y = mode === 'refl' ? 2 * L - st.y : st.y;
      limeXf(ctx, st.x + LN[0] * off, y, st.z + LN[2] * off, mode === 'refl');
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2);
      const g = ctx.createLinearGradient(-0.8, -0.8, 0.8, 0.8);
      g.addColorStop(0, '#86b84a'); g.addColorStop(0.5, '#4d8526'); g.addColorStop(1, '#264b16');
      ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    }
    ctx.save(); limeXf(ctx, st.x, mode === 'refl' ? 2 * L - st.y : st.y, st.z, mode === 'refl'); limeFace(ctx, st.psi); ctx.restore();
    ctx.restore();
  }
  function limeAfter(ctx, sim, st, alpha) {
    if (!st || sim.vol <= 0) return;
    const L = sim.level, rL = sim.rL;
    // reflection in the surface + contact shadow, clipped to the top of the drink
    ctx.save();
    ctx.beginPath(); ctx.ellipse(CX, L, rL - 0.5, (rL - 0.5) * KZ, 0, 0, Math.PI * 2); ctx.clip();
    ctx.filter = 'blur(1.2px)';
    drawLime(ctx, { ...st, L }, 0.15 * alpha, 'refl');
    ctx.filter = 'none';
    const cx = CX + st.x - 12, cy = L + KZ * (st.z + 6);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 22);
    g.addColorStop(0, `rgba(60,70,20,${0.22 * alpha})`); g.addColorStop(1, 'rgba(60,70,20,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.3); ctx.translate(-cx, -cy); ctx.fillStyle = g; ctx.fillRect(cx - 24, cy - 24, 48, 48); ctx.restore();
    ctx.restore();
    // waterline where the inner half of the wheel dips into the drink
    const v = (L - st.y) / LIME.R;
    if (false) {
      const w = Math.sqrt(1 - v * v);
      ctx.save(); ctx.globalAlpha = alpha; limeXf(ctx, st.x, st.y, st.z, false);
      ctx.beginPath(); ctx.moveTo(-w * 0.97, v); ctx.lineTo(-0.04, v);
      ctx.strokeStyle = 'rgba(255,255,240,.85)'; ctx.lineWidth = 0.05; ctx.stroke(); ctx.restore();
    }
  }
  // the stretch of glass rim that runs in front of the wheel's face (the rest is behind it)
  function rimOverLime(ctx, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const ph = LIME.phi + (i / 24) * 0.6, x = CX + 150 * Math.cos(ph), y = LIQ.RIM_Y + 24 * Math.sin(ph); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(246,200,120,.45)'; ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(248,242,226,.85)'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.shadowBlur = 0; ctx.restore();
  }
  window.LR = {
    setScale, opts: OPTS,
    draw(ctx, sim, t, alpha) {
      const ls = limeState(t);
      if (ls) { drawLime(ctx, ls, alpha, 'body'); if (t >= LIQ.T.LIME - 0.02) rimOverLime(ctx, alpha); }
      drawBulk(sim, alpha);
      ctx.drawImage(buf, BX0, BY0, BW, BH);
      if (ls && t >= LIQ.T.LIME - 0.05) limeAfter(ctx, sim, ls, alpha);
      drawBubbles(ctx, sim, t, alpha);
      drawIce(ctx, sim, alpha);
      drawCrowns(ctx, sim, t, alpha);
      drawDrops(ctx, sim, alpha);
      const tip = drawStream(ctx, sim, alpha);
      drawCrown(ctx, sim, tip, t, alpha);
    }
  };
})();

// shaker.js: stainless cobbler shaker (cap, strainer lid, tin) for the Margaritas band.
// Local coords: strainer spout tip at (0,0), tin along +y. Comes down, shakes until the tin frosts,
// the cap comes off, it strains the margarita into the glass, then leaves.
(function (root) {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const prog = (t, a, d) => clamp((t - a) / d, 0, 1);
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const eout = t => 1 - Math.pow(1 - t, 3), ein = t => t * t * t;
  const lerp = (a, b, u) => a + (b - a) * u;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  // profile (half-width at local y), a 0.82-scale cobbler next to the 300-unit rim
  const SC = 0.82, NECK = 22 * SC, DOME = 100 * SC, SKIRT = 118 * SC, LIP = 124 * SC, BASE = 400 * SC, LEN = 406 * SC;
  function hw(y) {
    if (y < NECK) return (12 + 1.5 * y / NECK) * SC;
    if (y < DOME) { const u = (y - NECK) / (DOME - NECK), e = u * u * (3 - 2 * u); return (13.5 + 56.5 * Math.pow(e, 0.8)) * SC; }
    if (y < SKIRT) return 70 * SC;
    if (y < LIP) return 74.5 * SC;
    if (y < BASE) return (73 - 15 * (y - LIP) / (BASE - LIP)) * SC;
    return (55 + 3 * Math.sqrt(Math.max(0, 1 - ((y - BASE) / (LEN - BASE)) ** 2))) * SC;
  }
  const poly = (y0, y1) => { const R = [], L = []; for (let y = y0; y <= y1 + 1e-6; y += 1) { const w = hw(Math.min(y, y1)); R.push([w, Math.min(y, y1)]); L.push([-w, Math.min(y, y1)]); } return R.concat(L.reverse()); };
  const OUT = poly(0, LEN), TIN = poly(SKIRT, LEN), DOMEP = poly(NECK, SKIRT);
  const FROST = []; for (let i = 0; i < 420; i++) FROST.push([hash(i, 1) * 2 - 1, SKIRT + 6 + hash(i, 2) * (BASE - SKIRT - 8), 0.5 + hash(i, 3) * 1.1, hash(i, 4)]);
  const DROPS = []; for (let i = 0; i < 30; i++) DROPS.push([hash(i, 7) * 1.7 - 0.85, SKIRT + 20 + hash(i, 8) * (BASE - SKIRT - 40), 1.3 + hash(i, 9) * 1.7, hash(i, 10)]);

  const MOUTH = [222, 258], HAND = 200;
  const rotv = (deg, x, y) => { const r = deg * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
  const mouthFrom = (H, rot) => { const v = rotv(rot, 0, HAND); return [H[0] - v[0], H[1] - v[1]]; };
  const handAt = (rot, m) => { const v = rotv(rot, 0, HAND); return [m[0] + v[0], m[1] + v[1]]; };
  // timeline (seconds, same clock as the liquid sim; the pour window is LIQ.T.POUR_A..POUR_B)
  const S = { IN: -0.95, SHAKE: -0.33, SHAKE_END: 0.85, CAP: 0.9, TIP: 1.02 };
  function pose(t) {
    const T = LIQ.T, HS = [84, 240];
    if (t < S.SHAKE) {
      const u = prog(t, S.IN, S.SHAKE - S.IN), H = [lerp(HS[0] - 40, HS[0], eout(u)), lerp(HS[1] - 760, HS[1], eout(u))];
      const rot = 10 - 8 * (1 - eout(u)), m = mouthFrom(H, rot);
      return { x: m[0], y: m[1], rot, p: 0, vis: t > S.IN ? 1 : 0 };
    }
    if (t < S.TIP) {
      // shake: hard strokes along a diagonal, the tin rocking with them
      const tau = t - S.SHAKE, env = sstep(0, 0.08, tau) * (1 - sstep(S.SHAKE_END - S.SHAKE - 0.1, S.SHAKE_END - S.SHAKE, tau));
      const ph = Math.sin(2 * Math.PI * 5.6 * tau), d = 15 * ph * env;
      const H = [HS[0] + d * 0.45, HS[1] - d * 0.89], rot = 10 + 7 * ph * env;
      const m = mouthFrom(H, rot); return { x: m[0], y: m[1], rot, p: 0, vis: 1 };
    }
    if (t < T.POUR_A) {
      const u = eio(prog(t, S.TIP, T.POUR_A - S.TIP)), rot = lerp(10, 128, u);
      const H1 = handAt(128, MOUTH), H = [lerp(HS[0], H1[0], u), lerp(HS[1], H1[1], u)];
      const m = mouthFrom(H, rot); return { x: m[0], y: m[1], rot, p: 0, vis: 1 };
    }
    if (t <= T.POUR_B) return { x: MOUTH[0], y: MOUTH[1], rot: 128 + 24 * sstep(T.POUR_A, T.POUR_B, t), p: 1, vis: 1 };
    const u = prog(t, T.POUR_B, 1.0), Hs = handAt(152, MOUTH);
    const rot = 152 - 140 * eio(prog(u, 0, 0.5));
    const H = [lerp(Hs[0], Hs[0] - 30, ein(u)), lerp(Hs[1], Hs[1] - 900, ein(u))];
    const m = mouthFrom(H, rot); return { x: m[0], y: m[1], rot, p: 0, vis: u < 1 ? 1 : 0 };
  }
  function path(ctx, P) { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); }
  // polished steel: a warm dark bar reflected in a cylinder (sharp window highlight, dark bands, a rim light)
  const STOPS = [[0, '#231c17'], [0.06, '#5e5248'], [0.15, '#cdbfaa'], [0.205, '#fffaf0'], [0.25, '#d9ccb8'], [0.36, '#7a6d60'], [0.5, '#3a3029'], [0.62, '#55493f'],
    [0.76, '#c9bba6'], [0.82, '#efe4d0'], [0.87, '#9b8e7e'], [0.95, '#463b33'], [1, '#1f1914']];
  function steel(ctx, w, side) {
    const g = ctx.createLinearGradient(-w * side, 0, w * side, 0);
    for (const [o, c] of STOPS) g.addColorStop(o, c);
    return g;
  }
  function Shaker() { this.pose = pose; this.T = LIQ.T; }
  Shaker.prototype.draw = function (ctx, t, alpha, icon) {
    const P = pose(t); if (!P.vis) return;
    const r = P.rot * Math.PI / 180;
    const side = Math.cos(r) >= 0 ? 1 : -1;   // keep the lamp on the same side of the screen when it tips over
    const frost = sstep(-0.2, 0.85, t) * 0.92;
    const W = 75 * SC;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(P.x, P.y); ctx.rotate(r);
    // body
    path(ctx, OUT); ctx.fillStyle = steel(ctx, W, side); ctx.fill();
    // strainer dome: darker as it turns away from us toward the neck, bright ring where it meets the skirt
    ctx.save(); path(ctx, DOMEP); ctx.clip();
    let g = ctx.createLinearGradient(0, NECK, 0, SKIRT);
    g.addColorStop(0, 'rgba(20,14,10,.55)'); g.addColorStop(0.45, 'rgba(20,14,10,.15)'); g.addColorStop(0.8, 'rgba(255,248,232,.18)'); g.addColorStop(1, 'rgba(20,14,10,.25)');
    ctx.fillStyle = g; ctx.fillRect(-W, NECK, 2 * W, SKIRT - NECK);
    ctx.restore();
    // tin: frost once it's been shaken with ice (matte haze that kills the shine, speckle, beads that start to run)
    if (frost > 0) {
      ctx.save(); path(ctx, TIN); ctx.clip();
      const fg = ctx.createLinearGradient(0, SKIRT, 0, LEN);
      fg.addColorStop(0, `rgba(226,232,234,${0.22 * frost})`); fg.addColorStop(0.25, `rgba(232,237,238,${0.4 * frost})`); fg.addColorStop(1, `rgba(232,237,238,${0.46 * frost})`);
      ctx.fillStyle = fg; ctx.fillRect(-W, SKIRT, 2 * W, LEN - SKIRT);
      for (const [u, y, sz, k] of FROST) { if (k > frost) continue; ctx.fillStyle = `rgba(255,255,255,${(0.35 + 0.5 * hash(u, y)) * frost})`; ctx.fillRect(u * hw(y) * 0.97, y, sz, sz); }
      for (const [u, y, sz, k] of DROPS) {
        if (k > frost * 1.05) continue;
        const run = k < 0.35 ? Math.max(0, t - 1.0 - k * 2) * (14 + 30 * k) : 0, x = u * hw(y), yy = Math.min(BASE - 4, y + run);
        if (run > 0) { ctx.strokeStyle = `rgba(150,150,150,${0.25 * frost})`; ctx.lineWidth = sz * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, yy); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(x, yy, sz * 0.8, sz, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(90,92,94,${0.32 * frost})`; ctx.fill();
        ctx.beginPath(); ctx.arc(x - sz * 0.25, yy - sz * 0.35, sz * 0.34, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.95 * frost})`; ctx.fill();
      }
      ctx.restore();
    }
    // etched brand (cut lines catch a little light under the dark)
    const ey = SKIRT + 0.36 * (BASE - SKIRT);
    ctx.save(); ctx.textAlign = 'center';
    for (const [dy, col] of [[0.8, 'rgba(255,250,238,.35)'], [0, 'rgba(32,24,18,.62)']]) {
      ctx.fillStyle = col; ctx.strokeStyle = col;
      if (icon) { ctx.save(); ctx.translate(-13, ey - 44 + dy); ctx.scale(26 / 120, 26 / 120); ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(icon); ctx.restore(); }
      ctx.font = "400 15px 'Bowlby One', Impact, sans-serif"; ctx.fillText('EL MACHETE', 0, ey + dy);
      ctx.font = "800 7px Inter, sans-serif"; ctx.fillText('D A N D R I D G E ,  T N', 0, ey + 14 + dy);
    }
    ctx.restore();
    // tin lip, neck ring, rolled base
    const ring = (y0, y1) => { ctx.save(); ctx.beginPath(); ctx.rect(-W, y0, 2 * W, y1 - y0); ctx.clip(); path(ctx, OUT); ctx.fillStyle = steel(ctx, W, side); ctx.fill();
      const rg = ctx.createLinearGradient(0, y0, 0, y1); rg.addColorStop(0, 'rgba(255,250,240,.55)'); rg.addColorStop(0.45, 'rgba(255,250,240,0)'); rg.addColorStop(1, 'rgba(15,10,6,.45)'); ctx.fillStyle = rg; ctx.fill(); ctx.restore(); };
    ring(SKIRT, LIP + 1); ring(BASE - 1, LEN);
    ctx.beginPath(); ctx.moveTo(-hw(NECK - 1), NECK - 1); ctx.lineTo(hw(NECK - 1), NECK - 1); ctx.strokeStyle = 'rgba(20,14,10,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    // line-art outline, same glow as the glass
    path(ctx, OUT); ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(246,200,120,.45)'; ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(244,236,217,.92)'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(-hw(SKIRT), SKIRT); ctx.lineTo(hw(SKIRT), SKIRT); ctx.moveTo(-hw(LIP), LIP); ctx.lineTo(hw(LIP), LIP); ctx.strokeStyle = 'rgba(244,236,217,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    // strainer holes in the spout once the cap is off
    if (t > S.CAP) { ctx.fillStyle = 'rgba(24,18,12,.85)'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 3.4 * SC, 2.4, 1.15, 0, Math.PI * 2); ctx.fill(); } }
    ctx.restore();
    // cap: twists off along the axis, then is tossed up and out of the band
    const cu = t - S.CAP;
    if (cu < 0.75) {
      let x = P.x, y = P.y, rr = r;
      if (cu >= 0) {
        const P0 = pose(S.CAP), r0 = P0.rot * Math.PI / 180, lift = 26 * eout(clamp(cu / 0.14, 0, 1)), fl = Math.max(0, cu - 0.14);
        x = P0.x + Math.sin(r0) * lift - 240 * fl; y = P0.y - Math.cos(r0) * lift - 1100 * fl + 900 * fl * fl; rr = r0 - 7 * fl;
      }
      const ch = 22 * SC, cw = 16 * SC;
      ctx.save(); ctx.globalAlpha = alpha * (1 - sstep(0.45, 0.75, cu)); ctx.translate(x, y); ctx.rotate(rr);
      ctx.beginPath(); ctx.moveTo(-cw, NECK * 0.8); ctx.lineTo(-cw, -ch + 4); ctx.quadraticCurveTo(-cw, -ch, -cw + 4, -ch); ctx.lineTo(cw - 4, -ch); ctx.quadraticCurveTo(cw, -ch, cw, -ch + 4); ctx.lineTo(cw, NECK * 0.8); ctx.closePath();
      ctx.fillStyle = steel(ctx, cw, Math.cos(rr) >= 0 ? 1 : -1); ctx.fill();
      ctx.shadowColor = 'rgba(246,200,120,.45)'; ctx.shadowBlur = 7; ctx.strokeStyle = 'rgba(244,236,217,.92)'; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(-cw, -ch + 7); ctx.lineTo(cw, -ch + 7); ctx.strokeStyle = 'rgba(20,14,10,.4)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  };
  root.SHAKER = { Shaker, pose, MOUTH, S };
})(typeof window !== 'undefined' ? window : this);

// scene.js: the Margaritas pour as one transparent canvas, for the homepage drinks band.
// Needs LIQ (sim2.js), LR (liquid_render.js), SHAKER (shaker.js). Scene units = the 540x960 ad frame.
(function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const prog = (t, a, d) => clamp((t - a) / d, 0, 1);
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const eout = t => 1 - Math.pow(1 - t, 3), ein = t => t * t * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, u) => a + (b - a) * u;
  // glass line art (3/4 view), same paths as the ads
  const RX = 150, RY = 24;
  const G = {
    LEFT: 'M120 388 C124 438 166 462 208 466 C204 496 228 522 262 528 C264 560 264 606 261 640',
    RIGHT: 'M420 388 C416 438 374 462 332 466 C336 496 312 522 278 528 C276 560 276 606 279 640',
    RIM_BACK: `M120 388 A${RX} ${RY} 0 0 1 420 388`, RIM_FRONT: `M120 388 A${RX} ${RY} 0 0 0 420 388`,
    SHOULDER_F: 'M208 466 A62 10 0 0 0 332 466', SHOULDER_B: 'M208 466 A62 10 0 0 1 332 466',
    FOOT_F: 'M184 650 A86 15 0 0 0 356 650', FOOT_B: 'M184 650 A86 15 0 0 1 356 650',
    FOOT_EDGE: 'M184 650 C184 656 196 662 214 664 M356 650 C356 656 344 662 326 664 M214 664 C246 670 294 670 326 664',
    STEM_FLARE: 'M261 640 C258 646 250 650 236 652 M279 640 C282 646 290 650 304 652',
    BOWL_FILL: 'M120 388 C124 438 166 462 208 466 C204 496 228 522 262 528 L278 528 C312 522 336 496 332 466 C374 462 416 438 420 388 A150 24 0 0 0 120 388 Z',
    HL: ['M140 403 C146 428 166 446 192 452', 'M222 480 C222 496 231 508 245 514', 'M268 540 C269 570 269 600 268 626', 'M398 404 C394 418 386 428 374 436'],
  };
  const BACK = [['RIM_BACK', 2.2, .75], ['SHOULDER_B', 1.6, .35], ['FOOT_B', 2.2, .8]];
  const FRONT = [['LEFT', 2.6, 1], ['RIGHT', 2.6, 1], ['RIM_FRONT', 2.8, 1], ['SHOULDER_F', 2, .8], ['FOOT_F', 2.6, 1], ['FOOT_EDGE', 2, .7], ['STEM_FLARE', 2.2, 1]];
  // salt grains round the rim (deterministic)
  let seed = 4; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const SALT = [];
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2 + (rnd() - .5) * .06, front = Math.sin(a) > 0;
    SALT.push({ k: i / 64, x: 270 + RX * Math.cos(a), y: 388 + RY * Math.sin(a) - 1.5 + (rnd() * 2.4 - 1.8), r: (1.2 + rnd() * 1.1) * (front ? 1 : .75) });
  }
  const STARS = [[146, 396], [212, 409], [300, 411], [372, 403], [180, 368], [330, 366]];
  const STAR = new Path2D('M0 -8 L1.7 -1.7 L8 0 L1.7 1.7 L0 8 L-1.7 1.7 L-8 0 L-1.7 -1.7 Z');

  function Scene(canvas, opts) {
    opts = opts || {};
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.box = opts.box || [-200, -200, 670, 890];   // x, y, w, h in scene units
    this.offset = opts.offset == null ? SHAKER.S.IN : opts.offset;   // scene time 0 = the shaker starts coming down
    // a shaken margarita: steady strained pour (no bottle glugs), fine bubbles in the stream, a froth that stays
    LIQ.cfg.glug = 0.15; LIQ.cfg.foamDecay = 0.12; LIQ.cfg.foamGain = 2.4; LR.opts.flecks = 1;
    LIQ.setPose(SHAKER.pose, SHAKER.MOUTH);
    this.sim = new LIQ.Sim();
    this.shaker = new SHAKER.Shaker();
    this.icon = opts.icon ? new Path2D(opts.icon) : null;
    this.maxS = opts.maxS || 2;
    this.resize();
  }
  Scene.prototype.resize = function () {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    this.cv.width = w; this.cv.height = h;
    this.k = w / this.box[2];                     // device px per scene unit
    LR.setScale(clamp(this.k, 0.6, this.maxS));
    // static glass layers, drawn once
    const mk = list => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.setTransform(this.k, 0, 0, this.k, -this.box[0] * this.k, -this.box[1] * this.k);
      g.lineCap = 'round'; g.lineJoin = 'round';
      return [c, g];
    };
    const [bc, bg] = mk(); bg.fillStyle = 'rgba(255,250,235,.05)'; bg.fill(new Path2D(G.BOWL_FILL));
    const stroke = (g, d, w, o) => {
      const p = new Path2D(d);
      g.globalAlpha = o; g.strokeStyle = 'rgba(246,200,120,.35)'; g.shadowColor = 'rgba(246,200,120,.6)'; g.shadowBlur = 7 * this.k; g.lineWidth = w; g.stroke(p);
      g.shadowColor = 'rgba(255,248,236,.9)'; g.shadowBlur = 1.5 * this.k; g.strokeStyle = '#F4ECD9'; g.stroke(p);
      g.shadowBlur = 0; g.globalAlpha = 1;
    };
    BACK.forEach(([n, w, o]) => stroke(bg, G[n], w, o));
    const [fc, fg] = mk();
    FRONT.forEach(([n, w, o]) => stroke(fg, G[n], w, o));
    G.HL.forEach((d, i) => stroke(fg, d, i ? 2.2 : 3, i ? .4 : .55));
    this.back = bc; this.front = fc;
  };
  Scene.prototype.render = function (s) {
    const t = s + this.offset, ctx = this.ctx, k = this.k, ts = Math.max(0, t);
    if (Math.round(ts * LIQ.SPS) < this.sim.step) this.sim = new LIQ.Sim();
    this.sim.runTo(ts);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    ctx.drawImage(this.back, 0, 0);
    ctx.setTransform(k, 0, 0, k, -this.box[0] * k, -this.box[1] * k);
    LR.draw(ctx, this.sim, t, 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.front, 0, 0);
    ctx.setTransform(k, 0, 0, k, -this.box[0] * k, -this.box[1] * k);
    // salt rim sweeps on, sparkles pop
    const sa = prog(t, 4.5, .5), hid = t >= LIQ.T.LIME - 0.03;
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    for (const g of SALT) { if (g.k >= sa || (hid && g.k > 0.843 && g.k < 0.903)) continue; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.shadowColor = 'rgba(255,248,236,.9)'; ctx.shadowBlur = 4 * k; ctx.fillStyle = '#FFF8EC';
    STARS.forEach(([x, y], i) => { const p = prog(t, 4.6 + i * .08, .45), sc = Math.sin(p * Math.PI) * 1.1; if (sc <= 0.01) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p * Math.PI / 2); ctx.scale(sc, sc); ctx.fill(STAR); ctx.restore(); });
    ctx.restore();
    this.shaker.draw(ctx, t, 1, this.icon);
  };
  window.MargScene = Scene;
})();

// homepage boot: plays the shake and pour when the drinks band scrolls into view, holds the last frame.
(function () {
  var fig = document.querySelector('.s-margscene');
  if (!fig || !window.requestAnimationFrame) return;
  var cv = fig.querySelector('canvas'); if (!cv || !cv.getContext) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var END = 9.65, scene = null, raf = 0, t0 = 0, elapsed = 0, playing = false, done = false, leftAt = 0, inView = false;
  var times = [], scale = 0;
  function frame(now) {
    if (!playing) return;
    var s = elapsed + (now - t0) / 1000;
    var a = performance.now();
    scene.render(Math.min(s, END));
    var dt = performance.now() - a;
    // keep it smooth on slower phones: lower the liquid's pixel density if frames get heavy
    times.push(dt); if (times.length === 12) { var m = times.reduce(function (x, y) { return x + y; }) / 12; times = []; if (m > 18 && scale > 0.7) { scale *= 0.75; LR.setScale(scale); } }
    if (s >= END) { playing = false; done = true; elapsed = END; return; }
    raf = requestAnimationFrame(frame);
  }
  function play() { if (playing || !scene) return; if (done) { elapsed = 0; done = false; } playing = true; t0 = performance.now(); raf = requestAnimationFrame(frame); }
  function pause() { if (!playing) return; playing = false; cancelAnimationFrame(raf); elapsed += (performance.now() - t0) / 1000; }
  function start() {
    try { scene = new MargScene(cv, { icon: AGAVE, maxS: window.innerWidth < 700 ? 1.4 : 2 }); } catch (e) { return; }
    scale = Math.min(scene.maxS, Math.max(0.6, scene.k)); fig.classList.add('live');
    if (reduce) { scene.render(END); return; }
    scene.render(0);
    if (!('IntersectionObserver' in window)) { play(); return; }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        inView = e.isIntersecting;
        if (inView) { if (done && performance.now() - leftAt < 1500) return; play(); }
        else { leftAt = performance.now(); pause(); }
      });
    }, { threshold: 0.35 }).observe(fig);
  }
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(function () { if (!scene) return; scene.resize(); scale = Math.min(scene.maxS, Math.max(0.6, scene.k)); scene.render(playing ? elapsed + (performance.now() - t0) / 1000 : (done ? END : elapsed)); }, 150);
  });
  var f = document.fonts;
  if (f && f.load) Promise.all([f.load("21px 'Bowlby One'"), f.load('17px Shrikhand'), f.load('800 8px Inter')]).then(start, start); else start();
})();

