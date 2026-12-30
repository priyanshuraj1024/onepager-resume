/* Saving files and copying text, on a normal website and inside a claude.ai artifact. */
const inClaude = !!(window as any).claude?.use
export const EMBEDDED = inClaude
export async function saveFile(name: string, data: Blob): Promise<boolean> {
  if (inClaude) {
    const d = await (window as any).claude.use('downloads')
    if (!d) throw new Error('Downloads are not available in this view. Open the page on its own and try again.')
    if (/\.tex$/.test(name)) name += '.txt' // .tex is not an allowed download there
    try { await d.save({ filename: name, data }); return true } catch (e: any) { if (/declin|cancel|denied/i.test(`${e?.code} ${e?.message}`)) return false; throw e }
  }
  const u = URL.createObjectURL(data), a = document.createElement('a')
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 60_000)
  return true
}
export async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'
    ;(document.querySelector('dialog[open]') ?? document.body).appendChild(t); t.select()
    const ok = document.execCommand('copy'); t.remove(); return ok
  }
}
