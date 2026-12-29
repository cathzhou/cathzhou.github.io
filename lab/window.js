(function () {
    var canvas = document.getElementById('glass');
    var hero = document.getElementById('window');
    var modeBtn = document.getElementById('mode');
    var root = document.documentElement;
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) { canvas.style.display = 'none'; hero.style.display = 'none'; return; }

    var VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
    var FRAG = [
        'precision highp float;',
        'uniform vec2 uRes; uniform float uDpr; uniform float uScroll; uniform float uTime;',
        'uniform float uMix; uniform float uDark; uniform vec2 uSun; uniform vec3 uWin; uniform vec2 uSeed;',
        'const float TAU = 6.2831853;',
        'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
        'float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);',
        '  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }',
        'vec3 pal(float h){ h = fract(h) * 7.0;',
        '  if (h < 1.6) return vec3(0.04, 0.13, 0.62);',   // cobalt
        '  if (h < 2.8) return vec3(0.68, 0.04, 0.09);',   // ruby
        '  if (h < 3.8) return vec3(0.96, 0.60, 0.07);',   // amber
        '  if (h < 4.7) return vec3(0.03, 0.42, 0.27);',   // emerald
        '  if (h < 5.7) return vec3(0.36, 0.08, 0.55);',   // violet
        '  return vec3(0.08, 0.46, 0.74); }',              // azure
        // Rose window. Returns glass colour in rgb and lead amount in a; bd = distance to the nearest lead line.
        'vec4 glass(vec2 q, float px, out float bd){',
        '  float r = length(q);',
        '  if (r >= 0.93) { bd = 0.0; return vec4(0.0, 0.0, 0.0, 1.0); }',
        '  float a = atan(q.y, q.x) / TAU + 0.5;',
        '  float ring; float n; float rin; float rout; float off; float rep;',
        '  if (r < 0.15) { ring = 0.0; n = 1.0; rin = 0.0; rout = 0.15; off = 0.0; rep = 1.0; }',
        '  else if (r < 0.43) { ring = 1.0; n = 8.0; rin = 0.15; rout = 0.43; off = 0.0; rep = 2.0; }',
        '  else if (r < 0.70) { ring = 2.0; n = 16.0; rin = 0.43; rout = 0.70; off = 0.5; rep = 4.0; }',
        '  else { ring = 3.0; n = 24.0; rin = 0.70; rout = 0.93; off = 0.0; rep = 3.0; }',
        '  float s = a * n + off; float i = mod(floor(s), n); float f = fract(s);',
        '  float d = min(r - rin, rout - r);',
        '  if (ring > 0.5) d = min(d, min(f, 1.0 - f) * TAU / n * r);',
        '  float sub = 0.0;',
        '  if (ring > 0.5 && ring < 1.5) {',
        '    float mid = mix(rin, rout, 0.52) + 0.075 * cos(f * TAU);',
        '    sub = step(mid, r); d = min(d, abs(r - mid));',
        '  } else if (ring > 1.5 && ring < 2.5) {',
        '    float mid = mix(rin, rout, 0.52) - 0.065 * cos(f * TAU);',
        '    sub = step(mid, r); d = min(d, abs(r - mid));',
        '  } else if (ring > 2.5) {',
        '    float ang = ((floor(s) + 0.5 - off) / n - 0.5) * TAU;',
        '    vec2 c = vec2(cos(ang), sin(ang)) * mix(rin, rout, 0.5);',
        '    float dc = length(q - c) - 0.074;',
        '    sub = step(dc, 0.0); d = min(d, abs(dc));',
        '  }',
        '  vec2 id = vec2(ring * 7.0 + sub * 3.0, mod(i, rep));',
        '  vec3 c = mix(pal(hash(id + uSeed.x)), pal(hash(id + uSeed.y)), uMix);',
        '  if (ring < 0.5) c = mix(vec3(0.96, 0.60, 0.07), c, 0.25);',
        '  c *= 0.78 + 0.44 * hash(vec2(i, ring) + 3.1);',
        '  c *= 0.86 + 0.28 * vnoise(q * 26.0 + id * 5.0);',
        '  float w = 0.0115;',
        '  bd = d;',
        '  return vec4(c, 1.0 - smoothstep(w - px, w + px, d)); }',
        'void main(){',
        '  vec2 frag = gl_FragCoord.xy / uDpr;',
        '  vec2 p = vec2(frag.x, uRes.y / uDpr - frag.y + uScroll);',
        '  vec2 wc = uWin.xy; float R = uWin.z;',
        '  vec3 col = mix(vec3(1.0), vec3(0.035, 0.032, 0.05), uDark);',
        '  float bd;',
        // Light thrown through the window onto the page.
        '  vec2 off = R * vec2(-uSun.x * 0.95, 2.3 + 0.8 * uSun.y);',
        '  float throwLen = length(off) / R;',
        '  vec2 dir = off / (throwLen * R); vec2 perp = vec2(-dir.y, dir.x);',
        '  vec2 rel = p - wc - off;',
        '  vec2 q2 = (dir * dot(rel, dir) / (1.0 + throwLen * 0.2) + perp * dot(rel, perp) / 1.12) / R;',
        '  if (dot(q2, q2) < 1.25) {',
        '    float blur = 0.006 + 0.009 * throwLen;',
        '    vec3 acc = vec3(0.0);',
        '    for (int k = 0; k < 9; k++) {',
        '      float ang = float(k) * 2.399963; float rr = blur * sqrt(float(k) / 8.0);',
        '      vec4 g = glass(q2 + vec2(cos(ang), sin(ang)) * rr, 0.004, bd);',
        '      acc += g.rgb * (1.0 - g.a);',
        '    }',
        '    acc /= 9.0;',
        '    acc *= 0.88 + 0.24 * vnoise(q2 * 5.0 + uTime * 0.12);',
        '    float mx = max(max(acc.r, acc.g), max(acc.b, 0.0001));',
        '    vec3 tint = mix(vec3(1.0), acc / mx, 0.42);',
        '    vec3 lightPaper = col * mix(vec3(1.0), tint, smoothstep(0.0, 0.22, mx) * 0.7);',
        '    vec3 darkRoom = col + acc * (0.78 - 0.14 * uSun.y);',
        '    col = mix(lightPaper, darkRoom, uDark);',
        '  }',
        // The window itself.
        '  vec2 q = (p - wc) / R; float r = length(q);',
        '  if (r < 1.02) {',
        '    float px = 1.5 / (R * uDpr);',
        '    vec2 qg = q - uSun * 0.03 * (1.0 - min(r * r, 1.0));',
        '    vec4 g = glass(qg, px, bd);',
        '    vec2 sp = uSun * 0.7;',
        '    float glow = exp(-dot(q - sp, q - sp) * 2.4);',
        '    vec3 t = g.rgb * (0.5 + 2.1 * glow) + g.rgb * g.rgb * glow * 0.7;',
        '    t += vec3(1.0, 0.9, 0.7) * pow(glow, 6.0) * 0.35;',
        '    t *= mix(0.42, 1.0, smoothstep(0.0, 0.05, bd));',
        '    t *= 0.84 + 0.32 * vnoise(q * 48.0 + uSun * 1.6);',
        '    t += smoothstep(0.90, 1.0, vnoise(q * 130.0 + uSun * 2.4)) * 0.22 * (0.2 + glow);',
        '    t += pow(max(0.0, 1.0 - abs(dot(q - sp * 0.6, vec2(0.7071, 0.7071))) * 2.2), 6.0) * 0.09;',
        '    vec3 leadc = vec3(0.04, 0.04, 0.045) + vec3(0.16, 0.15, 0.13) * (1.0 - smoothstep(0.0, 0.0115, bd)) * (0.35 + glow);',
        '    vec3 w = mix(t, leadc, g.a);',
        '    if (r > 0.93) {',
        '      float ridge = 1.0 - abs((r - 0.965) / 0.035);',
        '      w = vec3(0.06, 0.055, 0.05) + vec3(0.30, 0.24, 0.15) * ridge * ridge * (0.3 + glow);',
        '    }',
        '    col = mix(col, w, 1.0 - smoothstep(1.0 - px, 1.0 + px, r));',
        '  } else {',
        '    float halo = exp(-(r - 1.0) * 5.0);',
        '    vec2 sp2 = uSun * 0.7;',
        '    float side = 0.55 + 0.45 * exp(-dot(q - sp2, q - sp2) * 0.9);',
        '    col += uDark * halo * side * vec3(0.30, 0.19, 0.11) * 0.55;',
        '    col *= 1.0 - (1.0 - uDark) * halo * 0.13;',
        '  }',
        '  col += (hash(gl_FragCoord.xy + 0.37) - 0.5) / 160.0;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
    ].join('\n');

    function compile(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
        return s;
    }
    var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    var prog = gl.createProgram();
    if (!vs || !fs) { canvas.style.display = 'none'; hero.style.display = 'none'; return; }
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); canvas.style.display = 'none'; hero.style.display = 'none'; return; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uRes', 'uDpr', 'uScroll', 'uTime', 'uMix', 'uDark', 'uSun', 'uWin', 'uSeed'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    var dpr = 1, win = [0, 0, 100];
    var forced = /[?&]mode=(light|dark)/.exec(location.search);
    var dark = forced ? forced[1] === 'dark' : localStorage.getItem('glass-mode') !== 'light';
    var sun = [0.25, -0.35], target = [0.25, -0.35], lastMove = -1e9;
    var seedA = 1.7, seedB = 1.7, mix = 0, mixStart = 0;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function applyMode() {
        root.classList.toggle('dark', dark);
        modeBtn.textContent = dark ? 'Switch to light' : 'Switch to dark';
    }
    function layout() {
        dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        var w = window.innerWidth, h = window.innerHeight;
        var R = Math.min(190, w * 0.38);
        hero.style.height = Math.round(R * 2 + 44) + 'px';
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        var b = hero.getBoundingClientRect();
        win = [b.left + b.width / 2, b.top + window.scrollY + b.height / 2, R];
    }
    function draw(t) {
        var now = t / 1000;
        if (!still && now - lastMove > 4) {
            target[0] = 0.55 * Math.sin(now * 0.21);
            target[1] = -0.25 + 0.4 * Math.sin(now * 0.13 + 1.3);
        }
        sun[0] += (target[0] - sun[0]) * 0.07; sun[1] += (target[1] - sun[1]) * 0.07;
        if (seedA !== seedB) {
            mix = Math.min(1, (now - mixStart) / 0.9);
            if (mix >= 1) { seedA = seedB; mix = 0; }
        }
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform1f(U.uScroll, window.scrollY);
        gl.uniform1f(U.uTime, still ? 0 : now);
        gl.uniform1f(U.uMix, mix * mix * (3 - 2 * mix));
        gl.uniform1f(U.uDark, dark ? 1 : 0);
        gl.uniform2f(U.uSun, sun[0], sun[1]);
        gl.uniform3f(U.uWin, win[0], win[1], win[2]);
        gl.uniform2f(U.uSeed, seedA, seedB);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!still) requestAnimationFrame(draw);
    }
    function redraw() { if (still) requestAnimationFrame(draw); }
    function point(x, y) {
        target[0] = Math.max(-1, Math.min(1, x / window.innerWidth * 2 - 1));
        target[1] = Math.max(-1, Math.min(1, y / window.innerHeight * 2 - 1));
        lastMove = performance.now() / 1000;
        if (still) { sun[0] = target[0]; sun[1] = target[1]; redraw(); }
    }
    window.addEventListener('pointermove', function (e) { point(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (t) point(t.clientX, t.clientY); }, { passive: true });
    window.addEventListener('resize', function () { layout(); redraw(); });
    window.addEventListener('scroll', redraw, { passive: true });
    hero.addEventListener('click', function () {
        if (seedA !== seedB) return;
        seedB = Math.random() * 50 + 2; mixStart = performance.now() / 1000;
        if (still) { seedA = seedB; redraw(); }
    });
    modeBtn.addEventListener('click', function () {
        dark = !dark; localStorage.setItem('glass-mode', dark ? 'dark' : 'light'); applyMode(); redraw();
    });
    applyMode(); layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); redraw(); });
    requestAnimationFrame(draw);
})();
