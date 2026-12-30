import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Resume } from '../model'
import { analyse } from '../analyze'
import { fitOnePage } from '../fit'
import { useStore } from '../store'
import { EMBEDDED } from '../platform'
import { Content, type Edit } from './content'
import { LayoutPanel } from './layout'
import { CheckPanel, LetterPanel, MatchPanel } from './tools'
import { DownloadDialog, ShareDialog, VersionsDialog, download, go, oops } from './dialogs'
import { type PageInfo, Preview } from './pages'
import { SaveState } from './account'
import { Icon, IconBtn, Menu } from './kit'

type Tab = 'write' | 'layout' | 'check' | 'match' | 'letter'
const TABS: { id: Tab; t: string }[] = [{ id: 'write', t: 'Write' }, { id: 'layout', t: 'Layout' }, { id: 'check', t: 'Check' }, { id: 'match', t: 'Job match' }, { id: 'letter', t: 'Letter' }]
let lastTab: Tab = 'write'

export function Editor({ r }: { r: Resume }) {
  const { edit: ed, undo, redo, duplicate, remove, say } = useStore.getState(), hist = useStore(s => s.hist[r.id]), all = useStore(s => s.resumes)
  const [tab, setT] = useState<Tab>(lastTab), [focus, setFocus] = useState({ path: '', n: 0 }), [info, setInfo] = useState<PageInfo>({ pages: 1, fill: 0 }), [zoom, setZoom] = useState(1), [dlg, setDlg] = useState(''), [view, setView] = useState<'edit' | 'page'>('edit'), [busy, setBusy] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const setTab = (t: Tab) => { lastTab = t; setT(t); panel.current?.scrollTo(0, 0) }
  const edit: Edit = useCallback((f, key) => ed(r.id, f, key), [r.id])
  const jump = useCallback((p: string) => { if (p === 'letter') { setTab('letter'); setView('edit'); return } setTab('write'); setView('edit'); setFocus(x => ({ path: p, n: x.n + 1 })) }, [])
  const score = useMemo(() => analyse(r, info.pages).score, [r, info.pages])
  const pdf = async () => { setBusy('pdf'); try { await download(r, 'pdf', tab === 'letter' && r.letter.body.trim() ? 'letter' : 'resume') } catch (e) { oops(e) } setBusy('') }
  const fit = async () => {
    setBusy('fit')
    try {
      const f = await fitOnePage(r)
      if (!f.ok) say('Even at the smallest readable size this needs more than one page. Trim a bullet or hide an entry.', { bad: true })
      else if (!f.changed) say('It already fills one page well.')
      else { edit(x => ({ ...x, design: f.design })); say(info.pages > 1 ? 'Fitted to one page.' : 'Opened up the spacing to fill the page.', { undo: () => undo(r.id) }) }
    } catch (e) { oops(e) }
    setBusy('')
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('dialog[open]')) return
      const c = e.key.toLowerCase()
      if (c === 'z') { e.preventDefault(); e.shiftKey ? redo(r.id) : undo(r.id) } else if (c === 'y') { e.preventDefault(); redo(r.id) } else if (c === 's') { e.preventDefault(); say('Changes save by themselves.') } else if (c === 'p') { e.preventDefault(); pdf() }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  return <div className={`ed v-${view}`}>
    <header className="bar1"><IconBtn n="home" label="All resumes" onClick={() => go('')} />
      <Menu label="Switch resume" icon="down">{close => <><ul>{[...all].sort((a, b) => b.updated - a.updated).map(x => <li key={x.id}><button type="button" aria-current={x.id === r.id} onClick={() => { close(); go('edit-' + x.id) }}>{x.name}</button></li>)}</ul></>}</Menu>
      <input className="nameb" aria-label="Resume name, only you see this" value={r.name} onChange={e => edit(x => ({ ...x, name: e.target.value }), 'nm')} onBlur={() => !r.name.trim() && edit(x => ({ ...x, name: 'My resume' }), 'nm')} />
      <SaveState /><span className="sp1" />
      <IconBtn n="undo" label="Undo" disabled={!hist?.past.length} onClick={() => undo(r.id)} /><IconBtn n="redo" label="Redo" disabled={!hist?.future.length} onClick={() => redo(r.id)} />
      <Menu label="More" icon="more">{close => <ul>
        <li><button type="button" onClick={() => { close(); go('edit-' + duplicate(r.id)); say('This is the copy. Rename it for the company you are applying to.') }}>Duplicate this resume</button></li><li><button type="button" onClick={() => { close(); setDlg('versions') }}>Saved versions</button></li>
        {!EMBEDDED && <li><button type="button" onClick={() => { close(); setDlg('share') }}>Share a link</button></li>}<li><button type="button" onClick={() => { close(); go(''); remove(r.id) }}>Delete</button></li></ul>}</Menu>
      <button type="button" className="btn hidem" onClick={() => setDlg('download')}>Other formats</button><button type="button" className="btn pri" onClick={pdf} disabled={busy === 'pdf'}><Icon n="dl" />{busy === 'pdf' ? 'Preparing…' : 'PDF'}</button></header>
    <nav className="tabs" aria-label="Editor"><div role="tablist">{TABS.map(t => <button type="button" role="tab" key={t.id} id={'t-' + t.id} aria-selected={tab === t.id} aria-controls="panel" onClick={() => { setTab(t.id); setView('edit') }}>{t.t}{t.id === 'check' && <small>{score}</small>}</button>)}</div>
      <button type="button" className="onlym" aria-pressed={view === 'page'} onClick={() => setView(view === 'page' ? 'edit' : 'page')}>{view === 'page' ? 'Edit' : 'See page'}</button></nav>
    <div className="panel" id="panel" role="tabpanel" aria-labelledby={'t-' + tab} ref={panel}>
      {tab === 'write' && <Content r={r} edit={edit} focus={focus} />}{tab === 'layout' && <LayoutPanel r={r} edit={edit} />}{tab === 'check' && <CheckPanel r={r} pages={info.pages} jump={jump} />}{tab === 'match' && <MatchPanel r={r} edit={edit} />}{tab === 'letter' && <LetterPanel r={r} edit={edit} />}</div>
    <main className="stage"><div className="zoom"><span className={info.pages > 1 ? 'over' : ''}>{info.pages > 1 ? `${info.pages} pages` : `One page, ${Math.min(100, Math.round(info.fill * 100))}% full`}</span>
      <button type="button" className="btn sm" disabled={busy === 'fit'} onClick={fit}>{busy === 'fit' ? 'Fitting…' : info.pages > 1 ? 'Fit to one page' : 'Fill the page'}</button>
      <IconBtn n="plus" label="Zoom in" onClick={() => setZoom(z => Math.min(2.5, z + 0.15))} /><button type="button" className="btn sm" onClick={() => setZoom(1)} aria-label="Reset zoom">{Math.round(zoom * 100)}%</button><IconBtn n="minus" label="Zoom out" onClick={() => setZoom(z => Math.max(0.4, z - 0.15))} /></div>
      <Preview r={r} kind={tab === 'letter' ? 'letter' : 'resume'} zoom={zoom} onInfo={i => { if (tab !== 'letter') setInfo(i) }} onPick={jump} /></main>
    {dlg === 'download' && <DownloadDialog r={r} onClose={() => setDlg('')} />}{dlg === 'share' && <ShareDialog r={r} onClose={() => setDlg('')} />}{dlg === 'versions' && <VersionsDialog r={r} onClose={() => setDlg('')} />}
    <button type="button" className="fab onlym" onClick={() => setDlg('download')} aria-label="Other download formats"><Icon n="more" /></button>
  </div>
}
