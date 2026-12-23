import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { vert, frag, post } from './studio.glsl.mjs'
/** Renders a list of { id, scene, colors, opts } into pictures. */
export async function render(list, { out, w = 480, h = 320, spp = 400, exposure = 1.25, type = 'image/webp', q = 0.9 } = {}) {
  mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const page = await b.newPage()
  await page.setContent('<canvas id=c></canvas>')
  await page.evaluate(({ w, h, vert, post }) => {
    const c = document.getElementById('c'); c.width = w; c.height = h
    const g = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); g.getExtension('EXT_color_buffer_float'); g.getExtension('OES_texture_float_linear')
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x) + '\n'); return x }
    const prog = (f) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vert)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p }
    const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    const tex = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, w, h, 0, g.RGBA, g.FLOAT, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f } }
    const pp = prog(post)
    window.shoot = async ({ src, colors, spp, exposure, type, q }) => {
      const p = prog(src); let A = tex(), B = tex()
      g.viewport(0, 0, w, h)
      for (const x of [A, B]) { g.bindFramebuffer(g.FRAMEBUFFER, x.f); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT) }
      const t0 = performance.now()
      for (let i = 0; i < spp; i++) {
        g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, B.f); g.bindTexture(g.TEXTURE_2D, A.t)
        g.uniform2f(g.getUniformLocation(p, 'R'), w, h); g.uniform1i(g.getUniformLocation(p, 'F'), i)
        colors.forEach((c, k) => g.uniform3f(g.getUniformLocation(p, 'C' + (k + 1)), ...c))
        g.drawArrays(g.TRIANGLES, 0, 3); [A, B] = [B, A]
        if (i % 12 === 11) { const px = new Float32Array(4); g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.readPixels(0, 0, 1, 1, g.RGBA, g.FLOAT, px); await new Promise((r) => setTimeout(r)) }
      }
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(pp); g.bindTexture(g.TEXTURE_2D, A.t); g.uniform2f(g.getUniformLocation(pp, 'R'), w, h); g.uniform1f(g.getUniformLocation(pp, 'S'), exposure); g.drawArrays(g.TRIANGLES, 0, 3)
      const url = c.toDataURL(type, q)
      g.deleteProgram(p); for (const x of [A, B]) { g.deleteTexture(x.t); g.deleteFramebuffer(x.f) }
      return { url, ms: Math.round(performance.now() - t0) }
    }
  }, { w, h, vert, post })
  const bad = []
  for (const x of list) {
    try {
      const r = await page.evaluate((a) => window.shoot(a), { src: frag(x.scene, x.opts), colors: x.colors, spp, exposure: x.exposure ?? exposure, type, q })
      writeFileSync(`${out}/${x.id}.${type.split('/')[1]}`, Buffer.from(r.url.split(',')[1], 'base64'))
      console.log(x.id, r.ms + ' ms')
    } catch (e) { bad.push(x.id); console.log('✖', x.id, String(e.message).split('\n').slice(0, 4).join(' | ').slice(0, 400)) }
  }
  await b.close()
  return bad
}
