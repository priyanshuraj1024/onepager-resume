import { useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { type Field, type Resume, SECS, type SecType } from '../model'
import { type Design, EDU, EXP, FONTS, type Line, ORDERS, PROJ, type Preset, formatArr, orderSections, parseArr, shuffleJake, templateById } from '../design'
import { applyTemplate, patchDesign, useStore } from '../store'
import type { Edit } from './content'
import { Icon, IconBtn, Range, Seg, Select, Toggle } from './kit'
import { go } from './dialogs'

const NAMES: Record<'edu' | 'exp' | 'proj', Partial<Record<Field, string>>> = {
  edu: { org: 'College', title: 'Degree', date: 'Duration', loc: 'Place', score: 'CGPA' },
  exp: { title: 'Role', org: 'Company', date: 'Duration', loc: 'Place', tech: 'Tech used', link: 'Link' },
  proj: { title: 'Project name', tech: 'Tech used', date: 'Duration', link: 'Links', org: 'Course or event', loc: 'Place' },
}
const PRE: Record<string, Preset[]> = { edu: EDU, exp: EXP, proj: PROJ }
type Lock = 'edu' | 'exp' | 'proj' | 'head' | 'sec' | 'skills' | 'details'
const KEYS: Record<Lock, (keyof Design)[]> = { edu: ['edu'], exp: ['exp'], proj: ['proj'], head: ['header', 'nameCase', 'nameSize', 'contactSep', 'underline'], sec: ['heading', 'headCase', 'headBold', 'headSize'], skills: ['skills'], details: ['sep', 'bullet', 'entry'] }

export function LayoutPanel({ r, edit }: { r: Resume; edit: Edit }) {
  const d = r.design, set = (p: Partial<Design>, key = '') => edit(x => patchDesign(x, p), key && 'd' + key)
  const [locks, setLocks] = useState<Set<Lock>>(new Set()), t = templateById(d.tpl), fav = useStore(s => s.favs)
  const lock = (k: Lock) => <IconBtn n={locks.has(k) ? 'lock' : 'unlock'} on={locks.has(k)} label={locks.has(k) ? 'Locked. Shuffle will not change this.' : 'Lock this so Shuffle leaves it alone'} onClick={() => setLocks(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })} />
  const roll = () => { const keep = new Set([...locks].flatMap(k => KEYS[k] as string[])); edit(x => ({ ...x, design: shuffleJake(x.design, keep) })) }
  const two = d.layout === 'left' || d.layout === 'right' || d.layout === 'split'
  return <div className="lay">
    <section className="mixer"><div><h3>{t ? `${t.family === 'Jake' ? 'Jake: ' : ''}${t.name}` : 'Your own layout'}</h3><p>Start from a layout, or roll a new Jake style. Lock the parts you like.</p></div>
      <div className="row"><button type="button" className="btn pri" onClick={roll}><Icon n="dice" /> Shuffle Jake style</button><button type="button" className="btn" onClick={() => go('templates')}>Browse layouts</button></div>
      {fav.length > 0 && <div className="chips" role="group" aria-label="Starred layouts">{fav.map(id => templateById(id)).filter(x => !!x).map(x => <button type="button" key={x.id} aria-pressed={x.id === d.tpl} onClick={() => edit(q => applyTemplate(q, x.id))}>{x.name}</button>)}</div>}</section>

    <h3 className="gh">Where things go</h3>
    <p className="tip">Drag a detail to where you want it, or tap it and then tap a spot. Put it in Hidden to leave it out.</p>
    <Arrange k="edu" title="Education" d={d} set={v => set({ edu: v })} extra={lock('edu')} />
    <Arrange k="exp" title="Experience and positions" d={d} set={v => set({ exp: v })} extra={lock('exp')} />
    <Arrange k="proj" title="Projects" d={d} set={v => set({ proj: v })} extra={lock('proj')} />
    <div className="g2"><Seg label="Between details" value={d.sep} onChange={v => set({ sep: v })} options={[{ v: '|', t: '|' }, { v: ',', t: ',' }, { v: '·', t: '·' }, { v: '–', t: '–' }]} />
      <Seg label="Date column" value={d.entry} onChange={v => set({ entry: v })} options={[{ v: 'flat', t: 'Off' }, { v: 'dateLeft', t: 'On the left' }, { v: 'timeline', t: 'Timeline' }]} /></div>
    <Seg label="Date style" value={d.dateStyle} onChange={v => set({ dateStyle: v })} options={[{ v: 'auto', t: 'Original' }, { v: 'plain', t: 'Plain' }, { v: 'italic', t: 'Italic' }, { v: 'bold', t: 'Bold' }, { v: 'accent', t: 'Colour' }]} />
    <Select label="Section order" value={ORDERS.find(o => { const a = r.sections.map(s => s.id).join(); return a === orderSections(r.sections, o.id).map(s => s.id).join() })?.id ?? ''} onChange={v => v && edit(x => ({ ...x, sections: orderSections(x.sections, v) }))} options={[{ v: '', t: 'Your own order (drag sections under Write)' }, ...ORDERS.map(o => ({ v: o.id, t: o.name }))]} />

    <h3 className="gh">Name and contact {lock('head')}</h3>
    <Select label="Header" value={d.header} onChange={v => set({ header: v })} options={[{ v: 'center', t: 'Centred (original)' }, { v: 'left', t: 'Left' }, { v: 'right', t: 'Right' }, { v: 'split', t: 'Name left, contact right' }, { v: 'inline', t: 'All on one line' }, { v: 'stack', t: 'Contact under a line' }, { v: 'ruled', t: 'Name between lines' }, { v: 'boxed', t: 'Boxed' }, { v: 'banner', t: 'Colour band' }, { v: 'bannerCenter', t: 'Colour band, centred' }]} />
    <div className="g2"><Seg label="Name letters" value={d.nameCase} onChange={v => set({ nameCase: v })} options={[{ v: 'normal', t: 'Abc' }, { v: 'smallcaps', t: 'Small caps' }, { v: 'upper', t: 'ABC' }]} /><Seg label="Between contacts" value={d.contactSep} onChange={v => set({ contactSep: v })} options={[{ v: '|', t: '|' }, { v: '•', t: '•' }, { v: '·', t: '·' }, { v: ' ', t: 'Space' }]} /></div>
    <Range label="Name size" value={d.nameSize} min={1.2} max={4} step={0.05} unit="×" onChange={v => set({ nameSize: v }, 'ns')} />
    <div className="togs"><Toggle label="Icons" value={d.icons} onChange={v => set({ icons: v })} /><Toggle label="Underline links" value={d.underline} onChange={v => set({ underline: v })} /><Toggle label="Show role" value={d.showRole} onChange={v => set({ showRole: v })} /><Toggle label="Show photo" value={d.photo} onChange={v => set({ photo: v })} /></div>

    <h3 className="gh">Section headings {lock('sec')}</h3>
    <Select label="Style" value={d.heading} onChange={v => set({ heading: v })} options={[{ v: 'rule', t: 'Line below (original)' }, { v: 'thick', t: 'Thick line below' }, { v: 'double', t: 'Double line' }, { v: 'dotted', t: 'Dotted line' }, { v: 'ruleTop', t: 'Line above' }, { v: 'sandwich', t: 'Lines above and below' }, { v: 'center', t: 'Centred, line below' }, { v: 'lines', t: 'Centred between lines' }, { v: 'plain', t: 'No line' }, { v: 'short', t: 'Short colour line' }, { v: 'bar', t: 'Mark on the left' }, { v: 'strip', t: 'Light strip' }, { v: 'fill', t: 'Solid strip' }, { v: 'box', t: 'Box' }]} />
    <Seg label="Letters" value={d.headCase} onChange={v => set({ headCase: v })} options={[{ v: 'smallcaps', t: 'Small caps' }, { v: 'normal', t: 'Abc' }, { v: 'upper', t: 'ABC' }]} />
    <Range label="Heading size" value={d.headSize} min={0.9} max={2} step={0.05} unit="×" onChange={v => set({ headSize: v }, 'hs')} />
    <Toggle label="Bold headings" value={d.headBold} onChange={v => set({ headBold: v })} />

    <h3 className="gh">Skills and bullets {lock('skills')}</h3>
    <Select label="Skills" value={d.skills} onChange={v => set({ skills: v })} options={[{ v: 'inline', t: 'One line per group (original)' }, { v: 'table', t: 'Two-column table' }, { v: 'grid', t: 'Side by side' }, { v: 'bullets', t: 'Bullets' }, { v: 'para', t: 'One paragraph' }, { v: 'chips', t: 'Tags' }]} />
    <Seg label="Bullet" value={d.bullet} onChange={v => set({ bullet: v })} options={[{ v: '•', t: '•' }, { v: '–', t: '–' }, { v: '›', t: '›' }, { v: '', t: 'None' }]} />

    <h3 className="gh">Type and spacing</h3>
    <Select label="Font" value={d.font} onChange={v => set({ font: v })} options={FONTS.map(f => ({ v: f.id, t: f.name + (f.like ? ` (like ${f.like})` : '') }))} />
    <Range label="Text size" value={d.size} min={8} max={13} step={0.1} unit=" pt" onChange={v => set({ size: v }, 'sz')} />
    <Range label="Line height" value={d.lh} min={1} max={1.8} step={0.02} onChange={v => set({ lh: v }, 'lh')} />
    <Range label="Space between sections" value={d.gapSec} min={1} max={24} step={0.5} unit=" pt" onChange={v => set({ gapSec: v }, 'gs')} />
    <Range label="Space between entries" value={d.gapEntry} min={0} max={16} step={0.5} unit=" pt" onChange={v => set({ gapEntry: v }, 'ge')} />
    <Range label="Space between bullets" value={d.gapBullet} min={0} max={8} step={0.2} unit=" pt" onChange={v => set({ gapBullet: v }, 'gb')} />
    <Range label="Side margins" value={d.mx} min={6} max={30} step={0.5} unit=" mm" onChange={v => set({ mx: v }, 'mx')} />
    <Range label="Top and bottom margins" value={d.my} min={6} max={30} step={0.5} unit=" mm" onChange={v => set({ my: v }, 'my')} />
    <Range label="Indent" value={d.indent} min={0} max={0.4} step={0.01} unit=" in" onChange={v => set({ indent: v }, 'in')} />
    <div className="g2"><Seg label="Paper" value={d.paper} onChange={v => set({ paper: v })} options={[{ v: 'a4', t: 'A4' }, { v: 'letter', t: 'US Letter' }]} /><div className="togs"><Toggle label="Justify text" value={d.justify} onChange={v => set({ justify: v })} /></div></div>

    <h3 className="gh">Colour</h3>
    <div className="sw" role="group" aria-label="Colour">{['#000000', '#1f3a8a', '#0b4f6c', '#0e7490', '#14532d', '#7f1d1d', '#9a3412', '#4c1d95', '#374151'].map(c => <button type="button" key={c} style={{ background: c }} aria-label={c} aria-pressed={d.accent === c} onClick={() => set({ accent: c })} />)}<label className="cust">Custom<input type="color" value={d.accent} onChange={e => set({ accent: e.target.value }, 'ac')} /></label></div>
    <div className="togs"><Toggle label="Headings" value={d.colorHead} onChange={v => set({ colorHead: v })} /><Toggle label="Name" value={d.colorName} onChange={v => set({ colorName: v })} /><Toggle label="Entry titles" value={d.colorTitle} onChange={v => set({ colorTitle: v })} /></div>

    <h3 className="gh">Columns</h3>
    <Select label="Page" value={d.layout} onChange={v => set({ layout: v })} options={[{ v: 'single', t: 'One column (original, safest)' }, { v: 'gutter', t: 'Headings in the left margin' }, { v: 'left', t: 'Side column, left' }, { v: 'right', t: 'Side column, right' }, { v: 'split', t: 'Two equal columns' }]} />
    {two && <>{d.layout !== 'split' && <Seg label="Side column look" value={d.tone} onChange={v => set({ tone: v })} options={[{ v: 'plain', t: 'Open' }, { v: 'line', t: 'Line' }, { v: 'tint', t: 'Tint' }, { v: 'solid', t: 'Solid' }]} />}
      <span className="lab">In the {d.layout === 'split' ? 'second' : 'side'} column</span><div className="togs">{r.sections.map(s => <Toggle key={s.id} label={s.title} value={d.side.includes(s.type)} onChange={v => set({ side: v ? [...d.side, s.type] : d.side.filter((x: SecType) => x !== s.type) })} />)}</div></>}
    <p className="tip">{SECS.projects && 'Want a clean slate?'} <button type="button" className="lnk" onClick={() => edit(x => applyTemplate(x, 'jake-classic'))}>Reset to the original Jake</button></p>
  </div>
}

/* ---------- the placement board ---------- */
function Arrange({ k, title, d, set, extra }: { k: 'edu' | 'exp' | 'proj'; title: string; d: Design; set: (v: string) => void; extra: React.ReactNode }) {
  const [sel, setSel] = useState<Field | null>(null), names = NAMES[k]
  const lines: Line[] = parseArr(d[k]); while (lines.length < 3) lines.push({ l: [], r: [] })
  const placed = new Set(lines.flatMap(l => [...l.l, ...l.r])), hidden = (Object.keys(names) as Field[]).filter(f => !placed.has(f))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor))
  const move = (f: Field, to: string) => {
    const next = lines.map(l => ({ l: l.l.filter(x => x !== f), r: l.r.filter(x => x !== f) }))
    if (to !== 'hidden') { const [i, side] = to.split('-'); next[+i][side as 'l' | 'r'].push(f) }
    // close up empty lines so the first line is always used
    const full = next.filter(l => l.l.length || l.r.length)
    if (!full.length) return
    set(formatArr(full)); setSel(null)
  }
  const cell = (id: string, fs: Field[], cls: string) => <Cell key={id} id={`${k}:${id}`} cls={cls} armed={!!sel} label={id === 'hidden' ? 'Hidden' : `Line ${+id[0] + 1}, ${id.endsWith('l') ? 'left' : 'right'}`} onPut={() => sel && move(sel, id)}>
    {fs.filter(f => names[f]).map(f => <Chip key={f} id={`${k}:${f}`} name={names[f]!} on={sel === f} onTap={() => setSel(sel === f ? null : f)} />)}</Cell>
  const cur = PRE[k].find(p => p.v === d[k])?.v ?? ''
  return <div className="arr"><div className="arrh"><b>{title}</b>{extra}</div>
    <Select hideLabel label={`${title} arrangement`} value={cur} onChange={v => v && set(v)} options={[...(cur ? [] : [{ v: '', t: 'Your own arrangement' }]), ...PRE[k].map(p => ({ v: p.v, t: p.name }))]} />
    <DndContext sensors={sensors} collisionDetection={a => { const p = pointerWithin(a); return p.length ? p : rectIntersection(a) }} onDragStart={e => setSel(String(e.active.id).split(':')[1] as Field)} onDragCancel={() => setSel(null)} onDragEnd={e => { const to = e.over && String(e.over.id).split(':')[1]; if (to) move(String(e.active.id).split(':')[1] as Field, to); else setSel(null) }}>
      <div className="board">{lines.map((l, i) => [cell(`${i}-l`, l.l, i ? '' : 'first'), cell(`${i}-r`, l.r, 'rt')])}</div>{cell('hidden', hidden, 'hid')}</DndContext></div>
}
function Cell({ id, label, cls, children, armed, onPut }: { id: string; label: string; cls: string; children: React.ReactNode; armed: boolean; onPut: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return <div ref={setNodeRef} className={`cell ${cls} ${isOver ? 'over' : ''} ${armed ? 'armed' : ''}`} role="group" aria-label={label} onClick={e => { if (armed && e.target === e.currentTarget) onPut() }}>{cls === 'hid' && <span className="cl">Hidden</span>}{children}{armed && <button type="button" className="put" onClick={onPut} aria-label={`Put in ${label}`}>Here</button>}</div>
}
function Chip({ id, name, on, onTap }: { id: string; name: string; on: boolean; onTap: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id })
  return <button type="button" ref={setNodeRef} {...attributes} {...listeners} className={`chip ${isDragging ? 'drag' : ''}`} aria-pressed={on} onClick={onTap} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)` } : undefined}>{name}</button>
}
