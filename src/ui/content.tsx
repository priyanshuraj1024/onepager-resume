import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Entry, type Resume, type SecType, type Section, SECS, entryBlank, kindOf, newEntry, newSection, plain, uid } from '../model'
import { arrFor } from '../render'
import { parseArr } from '../design'
import { hasBlank, lintBullet } from '../analyze'
import { STARTERS, VERBS } from '../library'
import { cleanLines, prompts } from '../ai'
import { useStore } from '../store'
import { AiDialog, oops } from './dialogs'
import { Area, Dialog, Icon, IconBtn, Input, Menu, Sortable } from './kit'

export type Edit = (f: (r: Resume) => Resume, key?: string) => void

export function Content({ r, edit, focus }: { r: Resume; edit: Edit; focus: { path: string; n: number } }) {
  const [open, setOpen] = useState<Record<string, boolean>>({ basics: true })
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!focus.path) return
    const [sec, ent] = focus.path.split('/')
    setOpen(o => ({ ...o, [sec]: true, ...(ent ? { [ent]: true } : {}) }))
    const t = setTimeout(() => { const el = wrap.current?.querySelector<HTMLElement>(`[data-id="${ent ?? sec}"]`); el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); el?.querySelector<HTMLElement>('input,textarea')?.focus({ preventScroll: true }) }, 60)
    return () => clearTimeout(t)
  }, [focus.n])
  const tog = (id: string) => setOpen(o => ({ ...o, [id]: !o[id] }))
  const patch = (id: string, f: (s: Section) => Section, key = '') => edit(x => ({ ...x, sections: x.sections.map(s => (s.id === id ? f(s) : s)) }), key)
  const say = useStore(s => s.say), undo = useStore(s => s.undo)
  const have = new Set(r.sections.map(s => s.type))
  return <div className="content" ref={wrap}>
    <section className="card" data-id="basics"><Head title="Name and contact" open={!!open.basics} onToggle={() => tog('basics')} />{open.basics && <Basics r={r} edit={edit} />}</section>
    <Sortable items={r.sections} onChange={sections => edit(x => ({ ...x, sections }))}>{(s, handle) =>
      <section className={`card ${s.hidden ? 'dim' : ''}`} data-id={s.id}>
        <Head title={s.title} open={!!open[s.id]} onToggle={() => tog(s.id)} handle={handle} note={s.hidden ? 'Hidden' : kindOf(s) === 'entries' && s.entries.length ? String(s.entries.filter(e => !entryBlank(e)).length || '') : ''}
          extra={<><IconBtn n={s.hidden ? 'eyeOff' : 'eye'} label={s.hidden ? `Show ${s.title}` : `Hide ${s.title}`} onClick={() => patch(s.id, q => ({ ...q, hidden: !q.hidden }))} />
            <IconBtn n="trash" label={`Delete ${s.title}`} onClick={() => { edit(x => ({ ...x, sections: x.sections.filter(q => q.id !== s.id) })); say(`Deleted "${s.title}"`, { undo: () => undo(r.id) }) }} /></>} />
        {open[s.id] && <div className="cb"><p className="tip">{SECS[s.type].tip}</p>
          <Input label="Heading" value={s.title} onChange={v => patch(s.id, q => ({ ...q, title: v }), s.id + 'title')} />
          <Body s={s} r={r} open={open} tog={tog} set={(f, k) => patch(s.id, f, k)} openIt={id => setOpen(o => ({ ...o, [id]: true }))} /></div>}
      </section>}</Sortable>
    <Menu label="Add a section" icon="plus" text="Add a section">{close => <ul>{(Object.keys(SECS) as SecType[]).filter(t => t === 'custom' || !have.has(t)).map(t => <li key={t}><button type="button" onClick={() => {
      const s = newSection(t, SECS[t].kind === 'entries' ? { entries: [newEntry()] } : SECS[t].kind === 'list' ? { list: [''] } : SECS[t].kind === 'skills' ? { skills: [{ id: uid(), label: '', items: '' }] } : {})
      edit(x => ({ ...x, sections: t === 'summary' ? [s, ...x.sections] : [...x.sections, s] })); setOpen(o => ({ ...o, [s.id]: true, ...(s.entries[0] ? { [s.entries[0].id]: true } : {}) })); close()
    }}>{SECS[t].title}</button></li>)}</ul>}</Menu>
  </div>
}

function Head({ title, open, onToggle, handle, extra, note }: { title: string; open: boolean; onToggle: () => void; handle?: ReactNode; extra?: ReactNode; note?: string }) {
  return <header className="cdh">{handle}<button type="button" className="cdt" aria-expanded={open} onClick={onToggle}><b>{title || 'Untitled'}</b>{note && <small>{note}</small>}<Icon n={open ? 'up' : 'down'} s={17} /></button>{extra}</header>
}

function Basics({ r, edit }: { r: Resume; edit: Edit }) {
  const b = r.basics, set = (p: Partial<Resume['basics']>, key: string) => edit(x => ({ ...x, basics: { ...x.basics, ...p } }), 'b' + key)
  const f = useRef<HTMLInputElement>(null)
  const photo = async (file?: File) => {
    if (!file) return
    try {
      const im = await createImageBitmap(file), k = Math.min(1, 520 / Math.max(im.width, im.height)), c = document.createElement('canvas')
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height)
      edit(x => ({ ...x, basics: { ...x.basics, photo: c.toDataURL('image/jpeg', 0.88) }, design: { ...x.design, photo: true } }))
    } catch { oops(new Error('That picture could not be opened. Try a JPG or PNG.')) }
  }
  return <div className="cb">
    <div className="g2"><Input label="Full name" value={b.name} onChange={v => set({ name: v }, 'n')} autoComplete="name" /><Input label="Role you want" value={b.role} onChange={v => set({ role: v }, 'r')} placeholder="Software Engineer" hint={r.design.showRole ? undefined : 'Not shown in this layout. Turn it on under Layout.'} /></div>
    <div className="g2"><Input label="Email" type="email" value={b.email} onChange={v => set({ email: v }, 'e')} autoComplete="email" /><Input label="Phone" type="tel" value={b.phone} onChange={v => set({ phone: v }, 'p')} placeholder="+91 98765 43210" autoComplete="tel" /></div>
    <Input label="City" value={b.location} onChange={v => set({ location: v }, 'l')} placeholder="Chennai, India" />
    <span className="lab">Links</span>
    <Sortable items={b.links} onChange={links => edit(x => ({ ...x, basics: { ...x.basics, links } }))}>{(l, h) => <div className="lrow">{h}
      <input aria-label="Link address" value={l.url} placeholder="github.com/you" onChange={e => set({ links: b.links.map(q => (q.id === l.id ? { ...q, url: e.target.value } : q)) }, l.id + 'u')} />
      <input aria-label="Text to show, optional" value={l.label} placeholder="Shown as (optional)" onChange={e => set({ links: b.links.map(q => (q.id === l.id ? { ...q, label: e.target.value } : q)) }, l.id + 't')} />
      <IconBtn n="x" label="Remove link" onClick={() => set({ links: b.links.filter(q => q.id !== l.id) }, '')} /></div>}</Sortable>
    <div className="row"><button type="button" className="btn sm" onClick={() => set({ links: [...b.links, { id: uid(), label: '', url: '' }] }, '')}><Icon n="plus" /> Add link</button>
      <button type="button" className="btn sm" onClick={() => f.current?.click()}>{b.photo ? 'Change photo' : 'Add photo'}</button>{b.photo && <button type="button" className="btn sm" onClick={() => edit(x => ({ ...x, basics: { ...x.basics, photo: '' } }))}>Remove photo</button>}
      <input ref={f} type="file" accept="image/*" hidden onChange={e => { photo(e.target.files?.[0]); e.target.value = '' }} /></div>
  </div>
}

function Body({ s, r, open, tog, set, openIt }: { s: Section; r: Resume; open: Record<string, boolean>; tog: (id: string) => void; openIt: (id: string) => void; set: (f: (s: Section) => Section, key?: string) => void }) {
  const [ai, setAi] = useState(false), k = kindOf(s), def = SECS[s.type]
  if (k === 'text') return <><div className="fld"><label htmlFor={'t' + s.id}>Text</label><Area id={'t' + s.id} min={3} value={s.text} onChange={v => set(q => ({ ...q, text: v }), s.id + 'x')} /></div>
    <button type="button" className="btn sm" onClick={() => setAi(true)}><Icon n="wand" /> Draft it from my resume</button>{ai && <AiDialog title="Draft a summary" prompt={prompts.summary(r)} onUse={t => set(q => ({ ...q, text: t }))} onClose={() => setAi(false)} />}</>
  if (k === 'skills') return <><Sortable items={s.skills} onChange={skills => set(q => ({ ...q, skills }))}>{(row, h) => <div className="srow">{h}
    <input aria-label="Group name" value={row.label} placeholder="Languages" onChange={e => set(q => ({ ...q, skills: q.skills.map(x => (x.id === row.id ? { ...x, label: e.target.value } : x)) }), row.id + 'l')} />
    <Area aria-label={`${row.label || 'Skills'}, separated by commas`} value={row.items} placeholder="Python, Java, SQL" onChange={v => set(q => ({ ...q, skills: q.skills.map(x => (x.id === row.id ? { ...x, items: v.replace(/\n/g, ' ') } : x)) }), row.id + 'i')} />
    <IconBtn n="x" label="Remove group" onClick={() => set(q => ({ ...q, skills: q.skills.filter(x => x.id !== row.id) }))} /></div>}</Sortable>
    <button type="button" className="btn sm" onClick={() => set(q => ({ ...q, skills: [...q.skills, { id: uid(), label: '', items: '' }] }))}><Icon n="plus" /> {def.add}</button></>
  if (k === 'list') return <Lines items={s.list} onChange={(list, key) => set(q => ({ ...q, list }), key && s.id + key)} add={def.add} />
  return <><Sortable items={s.entries} onChange={entries => set(q => ({ ...q, entries }))}>{(e, h) => <EntryCard e={e} s={s} r={r} handle={h} open={!!open[e.id]} tog={() => tog(e.id)}
    set={(f, key) => set(q => ({ ...q, entries: q.entries.map(x => (x.id === e.id ? f(x) : x)) }), key && e.id + key)} remove={() => set(q => ({ ...q, entries: q.entries.filter(x => x.id !== e.id) }))}
    copy={() => set(q => ({ ...q, entries: q.entries.flatMap(x => (x.id === e.id ? [x, { ...structuredClone(x), id: uid() }] : [x])) }))} />}</Sortable>
    <button type="button" className="btn sm" onClick={() => { const e = newEntry({ bullets: ['experience', 'projects', 'leadership'].includes(s.type) ? [''] : [] }); set(q => ({ ...q, entries: [...q.entries, e] })); openIt(e.id) }}><Icon n="plus" /> {def.add}</button></>
}

const FIELD_OF: Record<string, string> = { start: 'date', end: 'date', url: 'link', url2: 'link' }
function EntryCard({ e, s, r, handle, open, tog, set, remove, copy }: { e: Entry; s: Section; r: Resume; handle: ReactNode; open: boolean; tog: () => void; set: (f: (e: Entry) => Entry, key?: string) => void; remove: () => void; copy: () => void }) {
  const shown = new Set(parseArr(arrFor(s.type, r.design)).flatMap(l => [...l.l, ...l.r] as string[]))
  if (r.design.entry === 'dateLeft') shown.add('date')
  const main = plain(e.title || e.org) || `New ${s.type === 'projects' ? 'project' : 'entry'}`
  const fields = SECS[s.type].fields, noBul = s.type === 'certifications' || s.type === 'profiles'
  const off = [...new Set(fields.filter(f => (e[f.k] as string).trim() && !shown.has(FIELD_OF[f.k] ?? f.k) && f.k !== 'url').map(f => f.label.toLowerCase()))]
  return <article className={`ent ${e.hidden ? 'dim' : ''}`} data-id={e.id}><Head title={main} note={e.hidden ? 'Hidden' : plain(e.title && e.org ? e.org : '')} open={open} onToggle={tog} handle={handle} extra={<Menu label={`More for ${main}`} icon="more">{close => <ul>
    <li><button type="button" onClick={() => { set(x => ({ ...x, hidden: !x.hidden })); close() }}>{e.hidden ? 'Show on resume' : 'Hide from resume'}</button></li><li><button type="button" onClick={() => { copy(); close() }}>Duplicate</button></li><li><button type="button" onClick={() => { remove(); close() }}>Delete</button></li></ul>}</Menu>} />
    {open && <div className="cb"><div className="g2 auto">{fields.map(f => <Input key={f.k} label={f.label} value={e[f.k] as string} placeholder={f.ph} onChange={v => set(x => ({ ...x, [f.k]: v }), f.k)} />)}</div>
      {off.length > 0 && <p className="hint">Hidden by your layout: {off.join(', ')}. Change this under Layout, "Where things go".</p>}
      {!noBul && <Lines items={e.bullets} bullets ctx={{ r, about: [plain(e.title), plain(e.org), e.tech].filter(Boolean).join(', ') }} onChange={(bullets, key) => set(x => ({ ...x, bullets }), key)} add="Add bullet" />}</div>}
  </article>
}

/** One text box per line. Enter adds a line, Backspace on an empty one removes it, pasting a list splits it. */
function Lines({ items, onChange, add, bullets, ctx }: { items: string[]; onChange: (xs: string[], key?: string) => void; add: string; bullets?: boolean; ctx?: { r: Resume; about: string } }) {
  const refs = useRef<(HTMLTextAreaElement | null)[]>([]), [ai, setAi] = useState(-1), [lib, setLib] = useState(false), [at, setAt] = useState(-1)
  const ids = useRef<string[]>([]); while (ids.current.length < items.length) ids.current.push(uid()); ids.current.length = items.length
  const focus = (i: number, end = false) => requestAnimationFrame(() => { const t = refs.current[i]; t?.focus(); if (end && t) t.setSelectionRange(t.value.length, t.value.length) })
  const rows = items.map((t, i) => ({ id: ids.current[i], t }))
  return <div className="lines">{bullets && <span className="lab">Bullets</span>}
    <Sortable items={rows} onChange={xs => { ids.current = xs.map(x => x.id); onChange(xs.map(x => x.t)) }}>{(row, h, i) => {
      const tips = bullets ? lintBullet(row.t) : []
      return <div className="line">{h}<div className="lt"><Area inputRef={el => { refs.current[i] = el }} aria-label={`${bullets ? 'Bullet' : 'Line'} ${i + 1}`} value={row.t} placeholder={bullets ? 'Built … with …, so that …' : ''}
        onFocus={() => setAt(i)} onBlur={() => setAt(-1)} onChange={v => onChange(items.map((x, j) => (j === i ? v.replace(/\n/g, ' ') : x)), 'l' + ids.current[i])}
        onPaste={e => { const t = e.clipboardData.getData('text/plain'), ls = t.split(/\r?\n/).map(x => x.replace(/^\s*[•●▪◦*–-]\s+/, '').trim()).filter(Boolean); if (ls.length > 1) { e.preventDefault(); const el = e.currentTarget, head = row.t.slice(0, el.selectionStart), tail = row.t.slice(el.selectionEnd); ls[0] = head + ls[0]; ls[ls.length - 1] += tail; onChange([...items.slice(0, i), ...ls, ...items.slice(i + 1)]) } }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') { e.preventDefault(); const c = e.currentTarget.selectionStart, z = e.currentTarget.selectionEnd; ids.current.splice(i + 1, 0, uid()); onChange([...items.slice(0, i), row.t.slice(0, c).trimEnd(), row.t.slice(z).trimStart(), ...items.slice(i + 1)]); focus(i + 1) }
          else if (e.key === 'Backspace' && !row.t && items.length > 1) { e.preventDefault(); ids.current.splice(i, 1); onChange(items.filter((_, j) => j !== i)); focus(Math.max(0, i - 1), true) }
        }} />
        {tips.length > 0 && (at === i || hasBlank(row.t)) && <p className="lint">{tips[0]}</p>}</div>
        {ctx && row.t.trim() && <IconBtn n="wand" label={`Reword bullet ${i + 1}`} onClick={() => setAi(i)} />}
        <IconBtn n="x" label={`Remove line ${i + 1}`} onClick={() => { ids.current.splice(i, 1); onChange(items.filter((_, j) => j !== i)) }} /></div>
    }}</Sortable>
    <div className="row"><button type="button" className="btn sm" onClick={() => { onChange([...items, '']); focus(items.length) }}><Icon n="plus" /> {add}</button>{bullets && <button type="button" className="btn sm" onClick={() => setLib(true)}>Ideas and verbs</button>}</div>
    {ai >= 0 && ctx && <AiDialog title="Reword this bullet" prompt={prompts.bullet(items[ai] ?? '', ctx.about, ctx.r.jd)} lines={cleanLines} onUse={t => onChange(items.map((x, j) => (j === ai ? cleanLines(t)[0] ?? x : x)))} onClose={() => setAi(-1)} />}
    {lib && <Ideas onClose={() => setLib(false)} onPick={t => { onChange([...items.filter(x => x.trim()), t]); setLib(false) }} />}
  </div>
}
function Ideas({ onClose, onPick }: { onClose: () => void; onPick: (t: string) => void }) {
  const [role, setRole] = useState(STARTERS[0].role)
  return <Dialog title="Ideas and verbs" onClose={onClose} wide><p>A good bullet says what you did, how, and what came of it. Pick a line and replace every [blank] with your own true detail.</p>
    <div className="chips" role="group" aria-label="Kind of work">{STARTERS.map(s => <button type="button" key={s.role} aria-pressed={s.role === role} onClick={() => setRole(s.role)}>{s.role}</button>)}</div>
    <ul className="opts">{STARTERS.find(s => s.role === role)!.lines.map(l => <li key={l}><span>{l}</span><button type="button" className="btn" onClick={() => onPick(l)}>Add</button></li>)}</ul>
    <h3>Strong first words</h3><dl className="verbs">{Object.entries(VERBS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(', ')}</dd></div>)}</dl></Dialog>
}
