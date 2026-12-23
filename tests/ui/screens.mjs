// Opens every screen on a desktop, a small laptop, a tablet and phones held both ways and looks for errors, texts out of their boxes
// and buttons which cannot be hit. ONLY=mapa,trh and SIZES=390x844 narrow it down, SHOTS=folder keeps pictures,
// GFX=1 looks at the real scenes instead of the flat pictures, TOUCH=1 puts a finger in place of the mouse even on big ones.
import assert from 'node:assert/strict'
import { districts } from '../../src/world/districts.ts'
import { check, core, done, launch, load, shoot, spills } from './kit.mjs'
import { scenes } from './scenes.mjs'

const sizes = (process.env.SIZES ?? '1440x860,1024x640,820x1180,390x844,390x664,844x390,667x375').split(',').map((x) => x.split('x').map(Number))
const only = process.env.ONLY?.split(',')
const { browser, window } = await launch(Boolean(process.env.GFX))
/** Buttons which somebody with a finger or a mouse could not press. */
const blocked = (page) =>
  page.evaluate(() => {
    const out = []
    const front = document.querySelector('.modal, .choice') ?? document.querySelector('.app')
    for (const el of front.querySelectorAll('button:not(:disabled)')) {
      if (el.closest('.pin, .hand, [aria-hidden=true]')) continue
      const r = el.getBoundingClientRect()
      if (!r.width || getComputedStyle(el).visibility === 'hidden') continue
      const name = `${el.className} "${el.textContent.slice(0, 30)}"`
      const over = () => {
        const b = el.getBoundingClientRect()
        const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
        if (!top) return 'cannot be reached: ' + name
        // How far apart the scissors have to stand is checked in `hidden`.
        if (el.matches('.bridge') && top.closest('.bridge')) return ''
        return el.contains(top) || top.contains(el) ? '' : `${name} lies under ${top.className?.baseVal ?? (top.className || top.tagName)}`
      }
      let problem = over()
      if (problem) {
        el.scrollIntoView({ block: 'center' })
        problem = over()
      }
      if (problem) out.push(problem)
      if (matchMedia('(hover: none)').matches && !el.matches('.link') && Math.min(r.width, r.height) < 30) out.push(`too small for a finger: ${name} ${Math.round(r.width)}×${Math.round(r.height)}`)
    }
    return out
  })
/** Stations, nodes and what stands over the ICE must not end up under the bars and buttons around them. */
const hidden = (page) =>
  page.evaluate(() => {
    if (document.querySelector('.modal')) return []
    const out = []
    const name = (el) => `${el.className} "${(el.getAttribute('aria-label') ?? el.textContent).slice(0, 40)}"`
    const bars = [...document.querySelectorAll('.dive-top > *, .rack > *, .belt .script, .belt .ally, .slots .script, .dive-right .btn, .radio, .stop-card, .district')].map((el) => [el, el.getBoundingClientRect()])
    for (const el of document.querySelectorAll('.stop-pin .stop, .stop-name, .dot, .spot.near, .spot-tags .tag, .foe-pin .plan, .foe-pin .hp')) {
      const a = el.getBoundingClientRect()
      if (!a.width) continue
      if (a.left < -2 || a.right > innerWidth + 2) out.push(`${name(el)} leaves the window`)
      // A stop which nobody can go back to may end up under the card of the one ahead.
      if (el.closest('.stop-pin.past, .stop-pin.lost, .stop-pin.gate')) continue
      const over = bars.find(([, b]) => a.left < b.right - 3 && b.left < a.right - 3 && a.top < b.bottom - 3 && b.top < a.bottom - 3)
      if (over) out.push(`${name(el)} meets ${name(over[0])}`)
    }
    // Two opponents one behind the other: both labels have to stay readable.
    const foes = [...document.querySelectorAll('.foe-pin .foe')].map((el) => [el, el.getBoundingClientRect()])
    for (const [i, [el, a]] of foes.entries())
      for (const [other, b] of foes.slice(i + 1)) {
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (wide > 0 && high > 0 && wide * high > 0.3 * Math.min(a.width * a.height, b.width * b.height)) out.push(`${name(el)} lies over ${name(other)}`)
      }
    for (const el of document.querySelectorAll('.spot.near, .spot.here')) {
      const s = el.getBoundingClientRect()
      const [x, y] = [s.left + s.width / 2, s.top + s.height / 2]
      const over = foes.find(([, b]) => x > b.left - 12 && x < b.right + 12 && y > b.top && y < b.bottom)
      if (over) out.push(`${name(over[0])} covers ${name(el)}`)
    }
    // The small labels of one node must not hide another one which the player can go to.
    for (const el of document.querySelectorAll('.spot.near, .spot.target, .spot.here')) {
      const s = el.getBoundingClientRect()
      const [x, y] = [s.left + s.width / 2, s.top + s.height / 2]
      const over = [...document.querySelectorAll('.tag')].find((t) => {
        const b = t.getBoundingClientRect()
        return !el.parentElement.contains(t) && x > b.left && x < b.right && y > b.top && y < b.bottom
      })
      if (over) out.push(`${name(over)} hides ${name(el)}`)
    }
    // Names on the maps have to stay readable, no other name or station may lie over them.
    const names = [...document.querySelectorAll('.stop-name')].map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.width)
    const marks = [...document.querySelectorAll('.stop-pin .stop, .dot')].map((el) => [el, el.getBoundingClientRect()])
    for (const [i, [el, a]] of names.entries())
      for (const [other, b] of [...names.slice(i + 1), ...marks.filter(([m]) => m.parentElement !== el.parentElement)]) {
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (wide > 0 && high > 0 && wide * high > 0.2 * a.width * a.height) out.push(`${name(el)} and ${name(other)} lie over each other`)
      }
    // Whatever the lifted program can hit has to be within reach.
    for (const el of document.querySelectorAll('.foe.target, .spot.target, .bridge')) {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      // The nearest scissors to the finger count, so their edges may touch, only their middles have to be apart.
      if (el.matches('.bridge') && top?.closest('.bridge')) {
        const far = (b) => Math.hypot(b.left - r.left, b.top - r.top)
        const next = Math.min(99, ...[...document.querySelectorAll('.bridge')].filter((b) => b !== el).map((b) => far(b.getBoundingClientRect())))
        if (next < 15) out.push(`${name(el)} stands ${Math.round(next)} px from the next one`)
      } else if (!el.contains(top)) out.push(`${name(el)} cannot be aimed at, it lies under ${top?.className?.baseVal ?? top?.className}`)
    }
    return out
  })
/** Looking at a node, an opponent or a program must not move the buttons, or a tap would land on something else. */
const restless = (page) =>
  page.evaluate(async () => {
    if (!document.querySelector('.dive') || document.querySelector('.modal, .choice')) return []
    const out = new Set()
    const name = (el) => `${el.className} "${(el.getAttribute('aria-label') ?? el.textContent).slice(0, 40)}"`
    const parts = [...document.querySelectorAll('.dive-left > *, .dive-right button, .dive-top > *, .belt > *, .rack > *')]
    const places = () => parts.map((el) => el.getBoundingClientRect())
    const before = places()
    for (const el of document.querySelectorAll('.spot.near, .spot.target, .foe, .bridge')) {
      el.focus()
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      for (const [i, b] of places().entries()) {
        const a = before[i]
        if (Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) > 1) out.add(`${name(parts[i])} moves when ${name(el)} is in focus`)
      }
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      // The node nearest to the finger counts, so their edges may lie over each other.
      if (!el.contains(top) && !(el.matches('.spot') && top?.matches('.spot'))) out.add(`${name(el)} in focus gets covered by ${top?.className}`)
    }
    document.activeElement?.blur()
    return [...out]
  })
for (const [w, h] of sizes) {
  const { page, errors, context } = await window({ size: [w, h], query: process.env.GFX ? '' : '?gfx=0', touch: w < 900 || Boolean(process.env.TOUCH) })
  for (const [name, scene] of Object.entries(scenes)) {
    if (only && !only.includes(name)) continue
    await check(`${name} ${w}×${h}`, async () => {
      errors.length = 0
      await load(page, scene.state())
      await scene.go?.(page)
      await page.locator(scene.need).first().waitFor()
      // The labels come with the first picture of a scene, and that may take a while.
      await page.waitForFunction(() => !document.querySelector('.pin') || [...document.querySelectorAll('.pin')].some((el) => el.style.visibility === 'visible'))
      // The pointer stays where it clicked the last time and could open a tip over the thing being checked.
      await page.mouse.move(3, h / 2)
      await page.waitForTimeout(450)
      await shoot(page, `${name}-${w}`)
      assert.deepEqual(await spills(page), [])
      assert.deepEqual(await blocked(page), [])
      assert.deepEqual(await hidden(page), [])
      assert.deepEqual(await restless(page), [])
      assert.deepEqual(errors, [])
    })
  }
  await context.close()
}
// The bar on top has a different arrangement for several widths, so it is tried with every district between them.
const widths = [360, 375, 390, 430, 431, 520, 568, 667, 720, 761, 844, 900, 961, 1024, 1081, 1100, 1180, 1261, 1300, 1440, 1600]
const signs = districts.map((d) => [d.name, core.RULES[d.rule]?.name ?? ''])
/** What the goal says and how many marks stand beside it, on the last line there are the most of them. */
const goals = [['Vytěž jádro', 6], ['Seber klíče', 6], ...['vymaz', 'prenos', 'pasazer', 'posel'].map((k) => [core.goalText[k].name, k === 'vymaz' || k === 'prenos' ? 3 : 2]), ['Zpátky ke vstupu', 2]]
for (const name of ['hacker', 'mapa-plna'])
  if (only ? only.includes('lista') : !process.env.SIZES)
    await check(`The bar on top at every width, ${name}`, async () => {
      const { page, errors, context } = await window({ size: [1440, 800], state: scenes[name].state(), query: '?gfx=0' })
      await scenes[name].go(page)
      await page.locator(scenes[name].need).first().waitFor()
      const out = []
      for (const size of widths.flatMap((w) => (w > 560 && w < 950 ? [[w, 0.5 * w], [w, 900]] : [[w, 800]]))) {
        await page.setViewportSize({ width: size[0], height: Math.round(size[1]) })
        const look = () => page.evaluate(([signs, goals]) => {
          const out = new Set()
          const parts = [...document.querySelectorAll('.sign, .dive-top .gauge, .dive-side > *, .belt .rack > *, .belt .script')].filter((el) => el.offsetWidth)
          const [title, rule] = ['.sign b', '.sign .rule'].map((q) => document.querySelector(q))
          const [step, pips] = ['.goal > span:not(.pips)', '.goal .pips'].map((q) => document.querySelector(q))
          const words = signs.toSorted((a, b) => b[0].length - a[0].length)
          for (const [district, law, goal, n] of rule ? [...signs, ...(pips ? goals.flatMap((g) => words.slice(0, 6).map((s) => [...s, ...g])) : [])] : [[title.textContent]]) {
            title.textContent = district
            if (rule) rule.lastChild.textContent = law
            if (goal) {
              step.textContent = goal
              pips.replaceChildren(...Array.from({ length: n }, () => document.createElement('i')))
            }
            if (title.scrollWidth > title.clientWidth + 1) out.add(`"${district}" is cut`)
            const boxes = parts.map((el) => [el, el.getBoundingClientRect()])
            for (const [i, [el, a]] of boxes.entries()) {
              if (a.left < -1 || a.right > innerWidth + 1) out.add(`${el.className} leaves the window by ${Math.round(a.right - innerWidth)} px with "${district}"${goal ? ` and "${goal}"` : ''}`)
              for (const [other, b] of boxes.slice(i + 1))
                if (!(el.closest('.rack') && other.closest('.rack')) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.add(`${el.className} meets ${other.className} with "${district}"${goal ? ` and "${goal}"` : ''}`)
            }
          }
          return [...out]
        }, [signs, goals])
        // Everything finds its new place within a few frames, a busy machine needs more time for them.
        await page.waitForTimeout(80)
        let problems = await look()
        if (problems.length) {
          await page.waitForTimeout(400)
          problems = await look()
        }
        if (problems.length) out.push(`${size.join('×')}: ${problems.slice(0, 3).join(', ')}${problems.length > 3 ? ` and ${problems.length - 3} more` : ''}`)
      }
      assert.deepEqual(out, [])
      assert.deepEqual(errors, [])
      await context.close()
    })
await browser.close()
done()
