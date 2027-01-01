/* Six-second procedural identity: GPU point morph, lightweight Canvas fallback. */
(() => {
  "use strict";
  const D = 6000,
    KEY = "econogreen-intro-2027-v4";
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (location.hash && location.hash !== "#top")
  )
    return;
  const replay =
    new URLSearchParams(location.search).get("replay-intro") === "1";
  try {
    if (!replay && sessionStorage.getItem(KEY)) return;
  } catch {}
  const root = document.documentElement,
    overlay = document.createElement("section");
  overlay.className = "eg-intro";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Econogreen Apps introduction");
  overlay.setAttribute("aria-modal", "true");
  // Decorative HTML/SVG only; never changes the original storefront.
  function circuitScene() {
    let tracks = "";
    for (let i = 0; i < 12; i++) {
      const a = 110 + i * 28,
        b = 290 + i * 18,
        c = 100 + i * 12;
      const paths = [
        `M-80 ${a}H${c}l70 70H${b}l55 55`,
        `M1080 ${1000 - a}H${1000 - c}l-70 -70H${1000 - b}l-55 -55`,
        `M${a} -80V${c}l70 70V${b}l55 55`,
        `M${1000 - a} 1080V${1000 - c}l-70 -70V${1000 - b}l-55 -55`,
      ];
      for (const d of paths) {
        tracks += `<path class="trace" d="${d}"/><path class="pulse" style="--delay:${-i * 0.19}s" d="${d}"/>`;
      }
      tracks += `<circle class="pad" cx="${c}" cy="${a}" r="4"/><circle class="pad" cx="${1000 - c}" cy="${1000 - a}" r="4"/>`;
    }
    return `<div class="eg-board" aria-hidden="true"><svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice"><defs><pattern id="eg-grid" width="38" height="38" patternUnits="userSpaceOnUse"><path d="M38 0H0V38" fill="none" stroke="#4a7491" stroke-opacity=".10"/></pattern></defs><rect width="1000" height="1000" fill="url(#eg-grid)"/>${tracks}</svg></div><div class="eg-modules" aria-hidden="true"><div class="eg-ceramic eg-c1"></div><div class="eg-ceramic eg-c2"></div><div class="eg-ceramic eg-c3"></div><div class="eg-ceramic eg-c4"></div><div class="eg-chip"><i class="eg-contact"></i><i class="eg-ring"></i></div></div>`;
  }
  overlay.innerHTML =
    circuitScene() +
    '<canvas aria-hidden="true"></canvas><button class="eg-intro-skip" type="button" aria-label="Skip introduction"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  let canvas = overlay.querySelector("canvas");
  const skip = overlay.querySelector("button"),
    before = document.activeElement,
    siblings = [];
  let frame = 0,
    timer,
    finished = false,
    start = 0,
    renderer,
    w = 0,
    h = 0,
    dpr = 1,
    unit = 1;
  // Central, idempotent cleanup for auto-complete, Skip, Escape and errors.
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    window.removeEventListener("resize", resize);
    document.removeEventListener("keydown", keys);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pageshow", pageshow);
    try {
      renderer?.dispose?.();
    } catch {}
    overlay.remove();
    root.classList.remove("eg-intro-active");
    for (const e of siblings) e.inert = false;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    if (before && before !== document.body && document.contains(before))
      before.focus({ preventScroll: true });
  }
  function keys(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      finish();
    } else if (e.key === "Tab") {
      e.preventDefault();
      skip.focus({ preventScroll: true });
    }
  }
  function visibility() {
    if (document.hidden) finish();
  }
  function pageshow(e) {
    if (e.persisted) finish();
  }
  function resize() {
    w = innerWidth;
    h = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, root.classList.contains("eg-embedded") ? 1 : w < 700 ? 1.7 : 1.8);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    unit = Math.min(w * 0.34, h * 0.29, 330);
    try { renderer.resize(); } catch (error) { finish(); }
  }
  const rnd = (() => {
    let s = 2712027;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  })();
  const TAU = Math.PI * 2,
    clamp = (t) => Math.max(0, Math.min(1, t)),
    smooth = (t) => {
      t = clamp(t);
      return t * t * t * (t * (t * 6 - 15) + 10);
    };
  const mask = atob(
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAIAAAQAAAAABgAABAAAAAAEAAAEAAAAAAwAAAYAAAAADAAABgAAAAB4AAAGAAAAAPwBgAcAAAAA/gPgDwAAAAD+B/APAAAAAP8P+B8AAAAA/w/4HwAAAAD/H/wfAAAAAP8f/D8AAAAA/z/+PwAAAAD/P/4/AAAAAP8//h8AAAAA/z/+HwAAEAD+P/8fAAgwAP4//x8ABCAA/j/+DwACYAD8P/4PAAPAAPg//geAAYA/+B/+A/4AgH/wH/wD/wDA/+AP+ID/AMD/AQMAwP8AwP8DAADg/wDA/wcAAOD/AMD/BwAA8P8AwP8HAADw/wDA/w/AAfD/AID/D/gP+H8AgP8P/D/4fwAA/w/+f/g/AAD+j///8R8AAPyH///zDwAA+Mf//+cHAADg4f//zwAAAADw//8PAAAAAPgP+B8AAAAA+AfwPwAAAAD8B+A/AAAAAP4H4H8AAAAA/g/w/wAAAAD+P/7/AAAAAP////8AAAAA/////wAAAAD/////AAAAAP///38AAAAA////PwAAAAD///AfAAAAAP4fAAMAAAAA/AEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    ),
    paw = [];
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++)
      if (mask.charCodeAt((y * 64 + x) >> 3) & (1 << ((y * 64 + x) & 7)))
        paw.push([x, y]);
  const palette = [
    [0.55, 0.94, 1],
    [0.14, 0.79, 1],
    [0.74, 0.87, 0.97],
    [0.36, 0.71, 0.96],
    [0.16, 0.92, 0.98],
    [0.93, 0.98, 1],
  ];
  // Interleaved vertex buffer: initial, sphere, device, logo, seed/size and color.
  function createPoints(count) {
    const data = new Float32Array(count * 18);
    let j = 0;
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU,
        v = 2 * rnd() - 1,
        l = Math.sqrt(1 - v * v),
        r = 0.76 + 0.27 * rnd(),
        orb = 1.65 + rnd() * 1.75;
      const initial = [Math.cos(a) * orb, v * 2, Math.sin(a) * orb],
        sphere = [Math.cos(a) * l * r, v * r, Math.sin(a) * l * r];
      const side = i % 8,
        u = rnd() * 2 - 1,
        k = rnd() * 2 - 1;
      let device;
      if (side < 2) device = [(side === 0 ? -1 : 1) * 0.86, u * 1.12, k * 0.13];
      else if (side < 4)
        device = [u * 0.86, (side === 2 ? -1 : 1) * 1.12, k * 0.13];
      else if (side < 6) {
        let q = i % 5,
          c = q % 2,
          row = Math.floor(q / 2);
        device = [
          (c - 0.5) * 0.72 + u * 0.29,
          (row - 1) * 0.54 + k * 0.2,
          0.19,
        ];
      } else device = [u * 0.83, k * 1.09, -0.15];
      const p = paw[Math.floor(rnd() * paw.length)],
        logo = [
          (p[0] - 31.5 + (0.5 - rnd())) / 34,
          (p[1] - 31.5 + (0.5 - rnd())) / 34,
          (rnd() - 0.5) * 0.1,
        ],
        color = palette[i % 6];
      for (const item of [
        ...initial,
        ...sphere,
        ...device,
        ...logo,
        a,
        rnd() * TAU,
        0.65 + rnd() * 1.5,
        ...color,
      ])
        data[j++] = item;
    }
    return data;
  }
  // Smooth 6s timeline; no discontinuity at phase boundaries.
  function state(t) {
    let phase, blend;
    if (t < 1.45) {
      phase = 0;
      blend = smooth(t / 1.45);
    } else if (t < 3.3) {
      phase = 1;
      blend = smooth((t - 1.45) / 1.85);
    } else {
      phase = 2;
      blend = smooth((t - 3.3) / 1.75);
    }
    const rotFade = 1 - smooth((t - 3.3) / 1.75);
    return {
      phase,
      blend,
      rx: (0.18 * Math.cos(t * 1.4) - 0.04) * rotFade,
      ry: (0.62 * Math.sin(t * 1.15) + 0.2) * rotFade,
      spread: smooth((t - 5.4) / 0.6),
      wiggle: 0.018 + 0.1 * Math.sin(blend * Math.PI),
      opacity: smooth(t / 0.42),
    };
  }
  // GPU path: one vertex buffer and one drawArrays call per frame.
  function makeGpu() {
    let gl;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        depth: false,
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: true,
      });
    } catch {}
    if (!gl) return null;
    const vs = `attribute vec3 a0;attribute vec3 a1;attribute vec3 a2;attribute vec3 a3;attribute vec3 meta;attribute vec3 color;uniform vec2 viewport;uniform float uUnit,uDpr,uTime,uPhase,uBlend,uRx,uRy,uSpread,uWiggle,uOpacity;varying vec3 vColor;varying float vAlpha;void main(){vec3 A=a0;vec3 B=a1;if(uPhase>1.5){A=a2;B=a3;}else if(uPhase>.5){A=a1;B=a2;}vec3 p=mix(A,B,uBlend);p+=vec3(sin(uTime*6.+meta.y),cos(uTime*4.5+meta.y),sin(uTime*3.7+meta.x))*uWiggle*(1.-uBlend*.5);p.xy+=vec2(cos(meta.x),sin(meta.x))*uSpread*2.9;p.z+=uSpread;float ca=cos(uRy),sa=sin(uRy),cb=cos(uRx),sb=sin(uRx);float xx=p.x*ca+p.z*sa;float zz=-p.x*sa+p.z*ca;vec3 q=vec3(xx,p.y*cb-zz*sb,p.y*sb+zz*cb);float pers=3.9/(3.9+q.z);vec2 px=vec2(viewport.x*.5,viewport.y*.46)+q.xy*uUnit*pers;gl_Position=vec4(px.x/viewport.x*2.-1.,1.-px.y/viewport.y*2.,0.,1.);gl_PointSize=clamp((1.45+meta.z*.75)*pers*uDpr*1.32,1.5,9.);vColor=color;vAlpha=(.57+.37*clamp((1.5-q.z)/3.,0.,1.))*uOpacity*(1.-uSpread*.85);}`;
    const fs = `precision mediump float;varying vec3 vColor;varying float vAlpha;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);float glow=exp(-r*r*21.)*.32;float core=1.-smoothstep(.10,.24,r);float a=(glow+core*.88)*vAlpha;if(a<.012)discard;gl_FragColor=vec4(vColor,a);}`;
    function shader(type, source) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    let prog, buf, vert, frag;
    try {
      vert = shader(gl.VERTEX_SHADER, vs);
      frag = shader(gl.FRAGMENT_SHADER, fs);
      prog = gl.createProgram();
      gl.attachShader(prog, vert);
      gl.attachShader(prog, frag);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const count = w < 700 ? 16000 : 26000;
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, createPoints(count), gl.STATIC_DRAW);
      ["a0", "a1", "a2", "a3", "meta", "color"].forEach((name, i) => {
        const loc = gl.getAttribLocation(prog, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 72, i * 12);
      });
      const U = {};
      for (const name of [
        "viewport",
        "uUnit",
        "uDpr",
        "uTime",
        "uPhase",
        "uBlend",
        "uRx",
        "uRy",
        "uSpread",
        "uWiggle",
        "uOpacity",
      ])
        U[name] = gl.getUniformLocation(prog, name);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE,
        gl.ONE,
        gl.ONE_MINUS_SRC_ALPHA,
      );
      gl.clearColor(0, 0, 0, 0);
      return {
        resize() {
          gl.viewport(0, 0, canvas.width, canvas.height);
        },
        draw(t, s) {
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform2f(U.viewport, w, h);
          gl.uniform1f(U.uUnit, unit);
          gl.uniform1f(U.uDpr, dpr);
          gl.uniform1f(U.uTime, t);
          gl.uniform1f(U.uPhase, s.phase);
          gl.uniform1f(U.uBlend, s.blend);
          gl.uniform1f(U.uRx, s.rx);
          gl.uniform1f(U.uRy, s.ry);
          gl.uniform1f(U.uSpread, s.spread);
          gl.uniform1f(U.uWiggle, s.wiggle);
          gl.uniform1f(U.uOpacity, s.opacity);
          gl.drawArrays(gl.POINTS, 0, count);
        },
        dispose() {
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
          gl.deleteShader(vert);
          gl.deleteShader(frag);
        },
      };
    } catch (e) {
      console.warn("Particle GPU unavailable", e);
      return null;
    }
  }
  // Fallback for unavailable GPUs; adapts particle density on slow devices.
  function makeCanvas() {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return null;
    const count = root.classList.contains("eg-embedded") ? 2200 : w < 700 ? 5100 : 8500,
      pts = createPoints(count),
      colors = palette.map(
        (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(",")})`,
      );
    const sprites = colors.map((col) => {
      let c = document.createElement("canvas");
      c.width = c.height = 24;
      let x = c.getContext("2d"),
        g = x.createRadialGradient(12, 12, 0, 12, 12, 12);
      g.addColorStop(0, col);
      g.addColorStop(0.18, col);
      g.addColorStop(0.45, col.replace("rgb", "rgba").replace(")", ",.26)"));
      g.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 24, 24);
      return c;
    });
    let stride = 1,
      last = 0,
      slow = 0;
    return {
      resize() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      },
      draw(t, s) {
        if (last && t - last > 0.046) slow++;
        else slow = Math.max(0, slow - 1);
        if (slow >= 8 && t < 3.0) stride = 2;
        last = t;
        ctx.clearRect(0, 0, w, h);
        const ca = Math.cos(s.ry),
          sa = Math.sin(s.ry),
          cb = Math.cos(s.rx),
          sb = Math.sin(s.rx),
          o = s.phase * 3,
          b = o + 3,
          m = s.blend,
          wig = s.wiggle * (1 - m * 0.5),
          cx = w * 0.5,
          cy = h * 0.46;
        for (let i = 0; i < count; i += stride) {
          const j = i * 18,
            a = pts[j + 12],
            seed = pts[j + 13];
          let x =
              pts[j + o] +
              (pts[j + b] - pts[j + o]) * m +
              Math.sin(t * 6 + seed) * wig +
              Math.cos(a) * s.spread * 2.9,
            y =
              pts[j + o + 1] +
              (pts[j + b + 1] - pts[j + o + 1]) * m +
              Math.cos(t * 4.5 + seed) * wig +
              Math.sin(a) * s.spread * 2.9,
            z =
              pts[j + o + 2] +
              (pts[j + b + 2] - pts[j + o + 2]) * m +
              Math.sin(t * 3.7 + a) * wig +
              s.spread;
          let xx = x * ca + z * sa,
            zz = -x * sa + z * ca,
            qy = y * cb - zz * sb,
            qz = y * sb + zz * cb,
            pers = 3.9 / (3.9 + qz),
            px = cx + xx * unit * pers,
            py = cy + qy * unit * pers,
            sz = (1.45 + pts[j + 14] * 0.75) * pers * 1.72;
          ctx.globalAlpha =
            (0.57 + 0.37 * clamp((1.5 - qz) / 3)) *
            s.opacity *
            (1 - s.spread * 0.85);
          ctx.drawImage(sprites[i % 6], px - sz * 0.5, py - sz * 0.5, sz, sz);
        }
        ctx.globalAlpha = 1;
      },
    };
  }
  // Time-based playback; duration stays stable regardless of frame rate.
  function render(now) {
    if (finished) return;
    const ms = now - start;
    if (ms >= D) {
      finish();
      return;
    }
    const t = ms / 1000;
    try { renderer.draw(t, state(t)); } catch (error) { finish(); return; }
    if (t > 5.42) overlay.classList.add("eg-out");
    frame = requestAnimationFrame(render);
  }
  try {
    w = innerWidth;
    h = innerHeight;
    // Embedded Android/social browsers can corrupt overlapping WebGL layers.
    renderer = root.classList.contains("eg-embedded") ? null : makeGpu();
    if (!renderer) {
      const replacement = document.createElement("canvas");
      replacement.setAttribute("aria-hidden", "true");
      canvas.replaceWith(replacement);
      canvas = replacement;
      renderer = makeCanvas();
    }
    if (!renderer) return;
    timer = setTimeout(finish, D + 350);
    document.body.append(overlay);
    for (const el of document.body.children) {
      if (el !== overlay && !el.inert) {
        siblings.push(el);
        el.inert = true;
      }
    }
    root.classList.add("eg-intro-active");
    resize();
    if (finished) return;
    skip.addEventListener("click", finish, { once: true });
    window.addEventListener("resize", resize);
    document.addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", pageshow);
    canvas.addEventListener("webglcontextlost", finish, { once: true });
    start = performance.now();
    frame = requestAnimationFrame(render);
  } catch (e) {
    finish();
    console.warn("Entrance unavailable", e);
  }
})();
