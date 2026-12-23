// Figures without a floor: the same path tracer, a longer lens from above and a transparent ground.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { vert, frag } from './studio.glsl.mjs'
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 60)); return s.replace(a, b) }
export function sprite(scene, o = {}) {
  let s = frag('vec3 fw(vec3 p){ p.xz = rot(.6)*p.xz; return p; }\n' + scene, { flat: true, eye: '0.,8.9,13.86', at: '0.,.9,0.', lens: '5.93', blur: '.0', ...o })
  s = swap(s, 'float D; int I;', 'bool GR = true; float D; int I;')
  s = swap(s, 'if (g < D) { D = g; I = 1; } }', 'if (GR && g < D) { D = g; I = 1; } }')
  s = swap(s, 'vec3 from = p; bool ok', 'GR = b > 0; vec3 from = p; bool ok')
  s = swap(s, 'if (!ok) { col += thr*(b==0 ? back(d) : sky(d)); break; }', 'if (!ok) { if (b==0) { O = texelFetch(P,ivec2(gl_FragCoord.xy),0); return; } col += thr*sky(d); break; }')
  s = swap(s, "else if (id == 40) m.e", "else if (id == 28) { m.c = vec3(.92); m.r = .04; m.m = 1.; }\n  else if (id == 29) { m.c = vec3(.13,.14,.165); m.r = .62; }\n  else if (id == 40) m.e")
  s = s.replace(/\{ float L = min\(length\(hit0-ro\),11\.\);[\s\S]*?\} \}\n/, '')
  s = s.replace(/vec3 sky\(vec3 d\)\{[\s\S]*?return c; \}/, `vec3 sky(vec3 d){ vec3 c = vec3(.02,.026,.036)*(1.+max(d.y,0.)*1.5);
  c += C2*17.*panel(d,normalize(vec3(-1.,.55,-.8)),.6,.8);
  c += C2*9.*panel(d,normalize(vec3(1.1,.5,-.8)),.4,.8);
  c += C3*3.4*panel(d,normalize(vec3(.45,1.2,.9)),.6,.55);
  c += C1*2.6*panel(d,normalize(vec3(-1.,.12,.55)),.35,.6);
  return c; }`)
  s = swap(s, 'col += glow;', 'col += glow*.16;')
  s = swap(s, 'march(p,d,16.,b==0,glow)', 'march(p,d,b==0?30.:16.,b==0,glow)')
  s = swap(s, '(b==0 ? .55 : 1.)', '(b==0 ? .19 : .8)')
  s = swap(s, 'm.c = vec3(.72,.7,.66); m.r = .5;', 'm.c = vec3(.3,.31,.33); m.r = .42;')
  s = swap(s, 'm.c = vec3(.55,.06,.05); m.r = .35;', 'm.c = vec3(.5,.035,.025); m.r = .32;')
  return s
}
const post = `#version 300 es
precision highp float; uniform sampler2D P; uniform vec2 R; uniform float S; uniform float N; out vec4 O;
vec3 tone(vec3 x){ x *= S; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec4 raw(vec2 u){ vec4 c = texture(P,u); return vec4(c.a > 0. ? c.rgb/c.a : vec3(0.), c.a/N); }
void main(){ vec2 u = gl_FragCoord.xy/R; vec4 c0 = raw(u); vec3 c = sqrt(c0.rgb); vec3 s = vec3(0.); float w = 0.;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 o = vec2(i,j); vec4 k0 = raw(u+o/R); if (k0.a <= 0.02) continue; vec3 k = sqrt(k0.rgb); vec3 d = c0.a > 0.02 ? k-c : vec3(0.); float g = k0.a*exp(-dot(o,o)*.3-dot(d,d)*60.); s += k*k*g; w += g; }
  vec3 x = w > 0. ? s/w : vec3(0.); x = pow(tone(x),vec3(.4545)); O = vec4(x,smoothstep(.03,.97,c0.a)); }`
/** Renders a list of { id, scene, colors, opts } into pictures with a transparent ground. */
export async function shootAll(list, { out, w = 320, h = 320, spp = 400, exposure = 1.3, q = 0.9, tiles = 1 } = {}) {
  mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const page = await b.newPage()
  await page.setContent('<canvas id=c></canvas>')
  await page.evaluate(({ w, h, vert, post }) => {
    const c = document.getElementById('c'); c.width = w; c.height = h
    const g = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: true, premultipliedAlpha: false }); g.getExtension('EXT_color_buffer_float'); g.getExtension('OES_texture_float_linear')
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x) + '\n'); return x }
    const prog = (f) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vert)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p }
    const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    const tex = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, w, h, 0, g.RGBA, g.FLOAT, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f } }
    const pp = prog(post)
    window.shoot = async ({ src, colors, spp, exposure, q, tiles = 1 }) => {
      const p = prog(src); let A = tex(), B = tex()
      g.viewport(0, 0, w, h)
      for (const x of [A, B]) { g.bindFramebuffer(g.FRAMEBUFFER, x.f); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT) }
      const t0 = performance.now()
      for (let i = 0; i < spp; i++) {
        g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, B.f); g.bindTexture(g.TEXTURE_2D, A.t)
        g.uniform2f(g.getUniformLocation(p, 'R'), w, h); g.uniform1i(g.getUniformLocation(p, 'F'), i)
        colors.forEach((c, k) => g.uniform3f(g.getUniformLocation(p, 'C' + (k + 1)), ...c))
        // Heavy scenes go tile by tile, the driver gives up on a frame which takes too long.
        const n = tiles, tw = Math.ceil(w / n), th = Math.ceil(h / n), px = new Float32Array(4)
        if (n > 1) g.enable(g.SCISSOR_TEST)
        for (let k = 0; k < n * n; k++) {
          if (n > 1) g.scissor((k % n) * tw, Math.floor(k / n) * th, tw, th)
          g.drawArrays(g.TRIANGLES, 0, 3)
          if (n > 1 && k % 4 === 3) { g.readPixels(0, 0, 1, 1, g.RGBA, g.FLOAT, px) }
        }
        g.disable(g.SCISSOR_TEST); [A, B] = [B, A]
        if (i % 12 === 11 || n > 1) { g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.readPixels(0, 0, 1, 1, g.RGBA, g.FLOAT, px); await new Promise((r) => setTimeout(r)) }
        if (g.isContextLost()) throw new Error('the graphics card gave up')
      }
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(pp); g.bindTexture(g.TEXTURE_2D, A.t); g.uniform2f(g.getUniformLocation(pp, 'R'), w, h); g.uniform1f(g.getUniformLocation(pp, 'S'), exposure); g.uniform1f(g.getUniformLocation(pp, 'N'), spp); g.drawArrays(g.TRIANGLES, 0, 3)
      const url = c.toDataURL('image/webp', q)
      g.deleteProgram(p); for (const x of [A, B]) { g.deleteTexture(x.t); g.deleteFramebuffer(x.f) }
      return { url, ms: Math.round(performance.now() - t0) }
    }
  }, { w, h, vert, post })
  for (const x of list) {
    try {
      const r = await page.evaluate((a) => window.shoot(a), { src: sprite(x.scene, x.opts), colors: x.colors, spp, exposure: x.exposure ?? exposure, q, tiles })
      writeFileSync(`${out}/${x.id}.webp`, Buffer.from(r.url.split(',')[1], 'base64'))
      console.log(x.id, r.ms + ' ms')
    } catch (e) { console.log('✖', x.id, String(e.message).split('\n').slice(0, 4).join(' | ').slice(0, 400)) }
  }
  await b.close()
}
