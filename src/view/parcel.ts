import { parse, type Save } from './save.ts'

// The whole progress as a piece of text. It fits into a message to oneself, so it can move to a phone or wait in a drawer.

const MARK = 'GL6.'

const through = async (bytes: Uint8Array<ArrayBuffer>, way: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(way)).arrayBuffer())

export async function pack({ v, meta, run }: Save): Promise<string> {
  const text = JSON.stringify({ v, meta, run }, (k, x) => (k === 'out' ? null : x))
  // This format carries its own checksum, so a code with a missing piece never passes for a whole one.
  const bytes = await through(new TextEncoder().encode(text), new CompressionStream('deflate'))
  let raw = ''
  for (const b of bytes) raw += String.fromCharCode(b)
  return MARK + btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
/** Finds the progress in a link, in a message or in a file. Mail programs like to break long lines, so the code may
 * go on after a space, but the next word may just as well belong to the message. The checksum tells which it is. */
export async function unpack(text: string): Promise<Save | undefined> {
  const words = text.replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '').split(MARK)[1]?.trim().split(/\s+/) ?? []
  let code = ''
  for (const word of words) {
    const part = /^[\w-]*/.exec(word)![0]
    code += part
    const save = await open(code)
    if (save || part !== word) return save
  }
}
async function open(code: string): Promise<Save | undefined> {
  try {
    const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = await through(Uint8Array.from(raw, (c) => c.charCodeAt(0)), new DecompressionStream('deflate'))
    const json = new TextDecoder().decode(bytes)
    if (JSON.parse(json)?.v !== 6) return
    return parse(json)
  } catch {
    return
  }
}
/** Nothing worth keeping is in it. */
export const blank = ({ meta, run }: Save) => !meta.rides && !run && !meta.memories
