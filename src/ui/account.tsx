import { useState } from 'react'
import { auth, sync, useCloud } from '../cloud'
import { useStore } from '../store'
import { Dialog, Input } from './kit'

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const c = useCloud(), say = useStore(s => s.say), n = useStore(s => s.resumes.length)
  const [tab, setTab] = useState<'in' | 'up' | 'forgot'>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(''); setNote(''); try { await f() } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.') } setBusy(false) }
  if (c.recovering) return <Dialog title="Choose a new password" onClose={onClose}><form onSubmit={e => { e.preventDefault(); act(async () => { await auth.setPassword(pw); say('Password changed.'); onClose() }) }}>
    <Input label="New password" type="password" value={pw} onChange={setPw} minLength={8} required autoComplete="new-password" hint="At least 8 characters." />{err && <p className="alert" role="alert">{err}</p>}<footer className="row"><button className="btn pri" disabled={busy}>Save password</button></footer></form></Dialog>
  if (c.mode === 'in') return <Dialog title="Your account" onClose={onClose}>
    <p>Signed in as <b>{c.email}</b>. {n === 1 ? 'Your resume is' : `Your ${n} resumes are`} saved to your account and open on any device where you sign in.</p>
    {(c.error || err) && <p className="alert" role="alert">{c.error || err}</p>}
    <footer className="row"><button type="button" className="btn" disabled={busy} onClick={() => act(async () => { if (await sync()) say('Everything is saved.') })}>Save now</button><button type="button" className="btn pri" disabled={busy} onClick={() => act(async () => { const safe = await auth.signOut(); onClose(); location.hash = ''; say(safe ? 'Signed out. Your resumes are in your account.' : 'Signed out, but the last changes could not be saved online. They are still in this browser.') })}>Sign out</button></footer>
    <details><summary>Delete my account</summary><p className="hint">Removes your account and every resume saved online. The copies in this browser stay.</p>{sure ? <button type="button" className="btn bad" disabled={busy} onClick={() => act(async () => { await auth.deleteAccount(); onClose(); say('Account deleted.') })}>Yes, delete it for good</button> : <button type="button" className="btn" onClick={() => setSure(true)}>Delete account</button>}</details></Dialog>
  return <Dialog title={tab === 'in' ? 'Sign in' : tab === 'up' ? 'Create an account' : 'Reset your password'} onClose={onClose}>
    <p>{tab === 'forgot' ? 'We will email you a link to choose a new one.' : 'Keep all your resumes in one place and open any of them on any device.'}{tab !== 'forgot' && n > 0 && ` The ${n === 1 ? 'resume' : `${n} resumes`} in this browser will be added.`}</p>
    <form onSubmit={e => { e.preventDefault(); act(async () => {
      if (tab === 'in') { await auth.signIn(email, pw); onClose(); say('Signed in.') } else if (tab === 'up') { if (await auth.signUp(email, pw)) { onClose(); say('Account created.') } else setNote('Almost there. Open the link we emailed you, then sign in.') } else { await auth.forgot(email); setNote('If that email has an account, a link is on its way.') } }) }}>
      <Input label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" autoFocus />{tab !== 'forgot' && <Input label="Password" type="password" value={pw} onChange={setPw} required minLength={tab === 'up' ? 8 : undefined} autoComplete={tab === 'up' ? 'new-password' : 'current-password'} hint={tab === 'up' ? 'At least 8 characters.' : undefined} />}
      {err && <p className="alert" role="alert">{err}</p>}{note && <p className="note" role="status">{note}</p>}
      <footer className="row"><button className="btn pri" disabled={busy}>{busy ? 'One moment…' : tab === 'in' ? 'Sign in' : tab === 'up' ? 'Create account' : 'Email me a link'}</button></footer></form>
    <p className="row">{tab !== 'in' && <button type="button" className="lnk" onClick={() => setTab('in')}>I have an account</button>}{tab !== 'up' && <button type="button" className="lnk" onClick={() => setTab('up')}>Create an account</button>}{tab === 'in' && <button type="button" className="lnk" onClick={() => setTab('forgot')}>Forgot password</button>}</p></Dialog>
}

/** One short line that always tells the truth about where the work is saved. */
export function SaveState() {
  const c = useCloud(), local = useStore(s => s.saveError)
  if (local) return <span className="sv bad" title={local}>Not saved</span>
  if (c.mode !== 'in') return <span className="sv">Saved in this browser</span>
  return <span className={`sv ${c.status === 'error' ? 'bad' : ''}`} title={c.error}>{c.status === 'error' ? 'Not saved online' : c.status === 'offline' ? 'Offline, saved in this browser' : c.status === 'saved' ? 'Saved to your account' : 'Saving…'}</span>
}
