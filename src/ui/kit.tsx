import { type ReactNode, type TextareaHTMLAttributes, type InputHTMLAttributes, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

const P: Record<string, string> = {
  undo: 'M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3', redo: 'M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', down: 'M6 9l6 6 6-6', right: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', eyeOff: 'M3 3l18 18M10 5.2A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6.5 6.6C3.6 8.500 2 12 2 12s4 7 10 7a10 10 0 0 0 4.500-1M9.900 9.900a3 3 0 0 0 4.200 4.200',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', dl: 'M12 4v11M7 11l5 5 5-5M4 20h16', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', dice: 'M4 4h16v16H4zM8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', unlock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200', star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z', wand: 'M5 19L16 8M14 4v3M12.500 5.500h3M19 9v3M17.500 10.500h3M8 5v2M7 6h2', check: 'M5 12.500l4.500 4.500L19 7.500', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', up: 'M6 15l6-6 6 6', more: 'M5 12h.01M12 12h.01M19 12h.01', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
}
export const Icon = ({ n, s = 18 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={n === 'grip' || n === 'more' || n === 'dice' ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
export const IconBtn = ({ n, label, onClick, on, disabled, className = '' }: { n: string; label: string; onClick?: () => void; on?: boolean; disabled?: boolean; className?: string }) =>
  <button type="button" className={`ib ${on ? 'on' : ''} ${className}`} aria-label={label} title={label} aria-pressed={on} disabled={disabled} onClick={onClick}><Icon n={n} /></button>

export function Input({ label, value, onChange, hint, ...p }: { label: string; value: string; onChange: (v: string) => void; hint?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const id = useId()
  return <div className="fld"><label htmlFor={id}>{label}</label><input id={id} value={value} onChange={e => onChange(e.target.value)} autoComplete="off" {...p} />{hint && <p className="hint">{hint}</p>}</div>
}
/** Grows with its text. Ctrl+B and Ctrl+I add bold and italic marks. */
export function Area({ value, onChange, min = 1, inputRef, ...p }: { value: string; onChange: (v: string) => void; min?: number; inputRef?: (el: HTMLTextAreaElement | null) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'>) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const size = () => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px' } }
  useLayoutEffect(size, [value])
  useEffect(() => { const t = ref.current; if (!t) return; let w = t.clientWidth; const o = new ResizeObserver(() => { if (t.clientWidth !== w) { w = t.clientWidth; size() } }); o.observe(t); return () => o.disconnect() }, [])
  return <textarea rows={min} {...p} ref={el => { ref.current = el; inputRef?.(el) }} value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => {
    const m = (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'b' ? '**' : e.key === 'i' ? '*' : '')
    if (m) {
      e.preventDefault(); const t = e.currentTarget, a = t.selectionStart, z = t.selectionEnd, sel = value.slice(a, z)
      if (sel) { onChange(value.slice(0, a) + m + sel + m + value.slice(z)); requestAnimationFrame(() => t.setSelectionRange(a + m.length, z + m.length)) }
      return
    }
    p.onKeyDown?.(e)
  }} />
}
export function Select<T extends string>({ label, value, onChange, options, hideLabel }: { label: string; value: T; onChange: (v: T) => void; options: { v: T; t: string }[]; hideLabel?: boolean }) {
  const id = useId()
  return <div className="fld"><label htmlFor={id} className={hideLabel ? 'sr' : ''}>{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value as T)}>{options.map(o => <option key={o.v} value={o.v}>{o.t}</option>)}</select></div>
}
export function Seg<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { v: T; t: string }[] }) {
  return <div className="fld" role="group" aria-label={label}><span className="lab">{label}</span><div className="seg">{options.map(o => <button type="button" key={o.v} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>{o.t}</button>)}</div></div>
}
export function Range({ label, value, onChange, min, max, step, unit = '' }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; unit?: string }) {
  const id = useId()
  return <div className="fld rng"><label htmlFor={id}>{label}</label><output htmlFor={id}>{+value.toFixed(2)}{unit}</output><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /></div>
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="tog"><input type="checkbox" role="switch" checked={value} onChange={e => onChange(e.target.checked)} /><span>{label}</span></label>
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} className={wide ? 'wide' : ''} onCancel={e => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="dlg"><header><h2 id={id}>{title}</h2><IconBtn n="x" label="Close" onClick={onClose} /></header><div className="dlgb">{children}</div></div></dialog>
}
export function Menu({ label, icon, children, primary, text }: { label: string; icon?: string; text?: string; primary?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus() } }
    addEventListener('pointerdown', off); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', off); removeEventListener('keydown', esc) }
  }, [open])
  return <div className="menu" ref={ref}><button type="button" className={text ? `btn ${primary ? 'pri' : ''}` : 'ib'} aria-label={label} title={label} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>{icon && <Icon n={icon} />}{text}{text && <Icon n="down" s={16} />}</button>
    {open && <div className="pop">{children(() => setOpen(false))}</div>}</div>
}

/* ---------- drag to reorder ---------- */
export function Sortable<T extends { id: string }>({ items, onChange, children, className }: { items: T[]; onChange: (xs: T[]) => void; children: (item: T, handle: ReactNode, i: number) => ReactNode; className?: string }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const end = (e: DragEndEvent) => { const a = items.findIndex(i => i.id === e.active.id), b = items.findIndex(i => i.id === e.over?.id); if (a >= 0 && b >= 0 && a !== b) onChange(arrayMove(items, a, b)) }
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}><div className={className}>{items.map((it, i) => <Row key={it.id} id={it.id}>{h => children(it, h, i)}</Row>)}</div></SortableContext></DndContext>
}
function Row({ id, children }: { id: string; children: (h: ReactNode) => ReactNode }) {
  const s = useSortable({ id })
  return <div ref={s.setNodeRef} className={s.isDragging ? 'drag' : ''} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}>
    {children(<button type="button" className="ib grip" aria-label="Drag to reorder. With the keyboard, press space, then the arrow keys." title="Drag to reorder" {...s.attributes} {...s.listeners}><Icon n="grip" /></button>)}</div>
}
export const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }
