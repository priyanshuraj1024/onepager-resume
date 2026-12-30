/* Accounts and sync. The site works without an account; signing in keeps the same resumes on every device.
   Two places can hold them: Supabase (the normal website) or the artifact database (inside claude.ai). */
import { create } from 'zustand'
import type { SupabaseClient } from '@supabase/supabase-js'
import { type Resume, normalise, uid } from './model'
import { fixDesign } from './design'
import { fixJob, onLocalChange, useStore } from './store'

export interface Doc { id: string; updated: number; data: any | null }
export interface Backend { list(): Promise<Doc[]>; put(d: Doc): Promise<void> }
interface CloudState {
  mode: 'loading' | 'none' | 'out' | 'in'; via: 'claude' | 'supabase' | ''; email: string
  status: 'idle' | 'saving' | 'saved' | 'offline' | 'error'; error: string; recovering: boolean
}
export const useCloud = create<CloudState>(() => ({ mode: 'loading', via: '', email: '', status: 'idle', error: '', recovering: false }))
const set = useCloud.setState

/* ---------- what this browser last agreed on with the account ---------- */
const BKEY = 'onepager.synced'
interface Base { user: string; at: Record<string, number> }
const readBase = (user: string): Base => { try { const b = JSON.parse(localStorage.getItem(BKEY) ?? 'null'); if (b?.user === user && b.at) return b } catch { /* start over */ } return { user, at: {} } }
const writeBase = (b: Base) => { try { localStorage.setItem(BKEY, JSON.stringify(b)) } catch { /* full */ } }

/** Decides what to do with one resume. Pure, so every case is tested. Nothing is ever dropped silently. */
export type Act = 'none' | 'push' | 'pull' | 'dropLocal' | 'tomb' | 'both'
export function decide(local: number | undefined, remote: { updated: number; gone: boolean } | undefined, base: number | undefined, deletedHere: boolean): Act {
  if (deletedHere && local === undefined) {
    if (!remote || remote.gone) return 'none'
    return remote.updated === base ? 'tomb' : 'pull' // edited elsewhere after we last looked: keep it
  }
  if (local === undefined) return remote && !remote.gone ? 'pull' : 'none'
  if (!remote) return 'push'
  if (remote.gone) return local === base ? 'dropLocal' : 'push'
  if (remote.updated === local) return 'none'
  if (remote.updated === base) return 'push'
  if (local === base) return 'pull'
  return 'both'
}

let backend: Backend | null = null, user = '', running: Promise<boolean> | null = null, again = false
const META = 'meta', RID = (id: string) => 'r-' + id

async function once(b: Backend, who: string) {
  const base = readBase(who), docs = new Map((await b.list()).map(d => [d.id, d]))
  const S = useStore.getState, put = async (d: Doc) => { await b.put(d); base.at[d.id] = d.updated; writeBase(base) }
  const ids = new Set([...S().resumes.map(r => RID(r.id)), ...Object.keys(S().gone).map(RID), ...[...docs.keys()].filter(k => k.startsWith('r-'))])
  for (const k of ids) {
    if (backend !== b) return
    const id = k.slice(2), local = S().resumes.find(r => r.id === id), rem = docs.get(k)
    const act = decide(local?.updated, rem && { updated: rem.updated, gone: rem.data === null }, base.at[k], id in S().gone)
    const incoming = (): Resume => ({ ...normalise(rem!.data, fixDesign), id, updated: rem!.updated })
    const same = () => S().resumes.find(r => r.id === id) === local // skip if it was edited while we waited
    if (act === 'push') await put({ id: k, updated: local!.updated, data: local })
    else if (act === 'tomb') { await put({ id: k, updated: Date.now(), data: null }); S().forgetGone(id) }
    else if (act === 'pull' && same()) { S().forgetGone(id); S().receive(rs => local ? rs.map(r => (r.id === id ? incoming() : r)) : [...rs, incoming()]); base.at[k] = rem!.updated }
    else if (act === 'dropLocal' && same()) { S().receive(rs => rs.filter(r => r.id !== id)); base.at[k] = rem!.updated }
    else if (act === 'both' && same()) {
      const copy = { ...local!, id: uid(), name: `${local!.name} (this device)`, updated: Date.now() }
      S().receive(rs => rs.flatMap(r => (r.id === id ? [incoming(), copy] : [r]))); base.at[k] = rem!.updated
      await put({ id: RID(copy.id), updated: copy.updated, data: copy })
      S().say(`"${local!.name}" was changed on two devices. Both versions are in your list.`)
    } else if (act === 'none') { if (rem) base.at[k] = rem.updated; if (rem?.data === null) S().forgetGone(id) }
  }
  // tracker and stars travel together in one document
  const m = docs.get(META), at = S().metaAt, mine = () => ({ jobs: S().jobs, favs: S().favs, dismissed: S().dismissed })
  const empty = !S().jobs.length && !S().favs.length && !S().dismissed.length
  if (!m || m.data === null) { if (!empty) await put({ id: META, updated: at || Date.now(), data: mine() }) }
  else if (m.updated !== at) {
    const list = (v: any): any[] => (Array.isArray(v) ? v : []), rj = list(m.data.jobs).map(fixJob), rf = list(m.data.favs).map(String), rd = list(m.data.dismissed).map(String)
    if (m.updated === base.at[META]) await put({ id: META, updated: at, data: mine() })
    else if (at === base.at[META] || empty) S().receiveMeta({ jobs: rj, favs: rf, dismissed: rd }, m.updated)
    else { // both changed: keep every job from both sides
      const have = new Set(S().jobs.map(j => j.id)), t = Date.now()
      S().receiveMeta({ jobs: [...S().jobs, ...rj.filter(j => !have.has(j.id))], favs: [...new Set([...S().favs, ...rf])], dismissed: [...new Set([...S().dismissed, ...rd])] }, t)
      await put({ id: META, updated: t, data: mine() })
    }
    if (base.at[META] !== S().metaAt && m.updated === S().metaAt) base.at[META] = m.updated
  } else base.at[META] = m.updated
  writeBase(base)
}

export function sync(): Promise<boolean> {
  if (!backend) return Promise.resolve(false)
  if (running) { again = true; return running }
  if (!navigator.onLine) { set({ status: 'offline', error: '' }); return Promise.resolve(false) }
  running = (async () => {
    set({ status: 'saving', error: '' })
    try {
      do { again = false; await once(backend!, user) } while (again && backend)
      set({ status: 'saved' }); return true
    } catch (e: any) {
      const off = !navigator.onLine || /fetch|network|load failed/i.test(String(e?.message))
      set({ status: off ? 'offline' : 'error', error: off ? '' : /docs_size|too large|256/i.test(String(e?.message)) ? 'One resume is too big to save online. Use a smaller photo.' : e?.code === 'PGRST205' || /relation .*docs/.test(String(e?.message)) ? 'The account database is not set up yet. Run supabase/schema.sql.' : String(e?.message || 'Could not reach your account.') })
      return false
    } finally { running = null }
  })()
  return running
}
let timer: ReturnType<typeof setTimeout> | undefined
onLocalChange(() => { if (backend) { set({ status: 'saving' }); clearTimeout(timer); timer = setTimeout(sync, 1500) } })
addEventListener('online', () => sync())
addEventListener('offline', () => { if (backend) set({ status: 'offline' }) })
document.addEventListener('visibilitychange', () => { if (backend) { clearTimeout(timer); sync() } })
setInterval(() => { if (backend && !document.hidden) sync() }, 60_000)

function connect(b: Backend | null, id: string, email: string) {
  backend = b; user = id
  set({ mode: b ? 'in' : 'out', email, status: 'idle', error: '' })
  if (b) sync()
}

/* ---------- Supabase ---------- */
let sb: SupabaseClient | null = null
export function supabaseBackend(c: SupabaseClient): Backend {
  return {
    async list() {
      const out: Doc[] = []
      for (let from = 0; ; from += 200) {
        const { data, error } = await c.from('docs').select('id,updated,data').order('id').range(from, from + 199)
        if (error) throw error
        out.push(...(data as Doc[]).map(d => ({ ...d, updated: Number(d.updated) })))
        if (data.length < 200) return out
      }
    },
    async put(d) { const { error } = await c.from('docs').upsert({ id: d.id, updated: d.updated, data: d.data }, { onConflict: 'user_id,id' }); if (error) throw error },
  }
}
const nice = (m: string) => /invalid login/i.test(m) ? 'That email and password do not match.' : /not confirmed/i.test(m) ? 'Open the link we emailed you first, then sign in.' : /already registered/i.test(m) ? 'There is already an account with that email. Sign in instead.' : /not authorized/i.test(m) ? 'This site cannot send email to that address yet, so the account or reset link was not sent.' : /rate limit/i.test(m) ? 'Too many emails were sent just now. Wait an hour, then try again.' : /fetch/i.test(m) ? 'Could not reach the account server. Check your connection.' : m
const must = <T extends { error: any }>(r: T): T => { if (r.error) throw new Error(nice(r.error.message ?? 'Something went wrong.')); return r }
const here = () => location.href.split('#')[0]
export const auth = {
  async signIn(email: string, password: string) { must(await sb!.auth.signInWithPassword({ email, password })) },
  /** true when signed in right away, false when a confirmation email was sent */
  async signUp(email: string, password: string) {
    const r = must(await sb!.auth.signUp({ email, password, options: { emailRedirectTo: here() } }))
    if (r.data.user && !r.data.session && r.data.user.identities?.length === 0) throw new Error('There is already an account with that email. Sign in instead.')
    return !!r.data.session
  },
  async forgot(email: string) { must(await sb!.auth.resetPasswordForEmail(email, { redirectTo: here() })) },
  async setPassword(password: string) { must(await sb!.auth.updateUser({ password })); set({ recovering: false }) },
  /** Clears this browser only after everything is safely in the account. */
  async signOut(): Promise<boolean> {
    clearTimeout(timer)
    const safe = await sync()
    backend = null
    if (safe) { useStore.getState().wipe(); try { localStorage.removeItem(BKEY) } catch { /* ignore */ } }
    await sb!.auth.signOut({ scope: 'local' })
    return safe
  },
  async deleteAccount() {
    must(await sb!.rpc('delete_me')); backend = null
    try { localStorage.removeItem(BKEY) } catch { /* ignore */ }
    await sb!.auth.signOut({ scope: 'local' })
  },
}

async function start() {
  const c = (window as any).claude
  if (c?.use) {
    const [db, who] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]), id = await who?.id?.().catch(() => null)
    if (!db || !id) { set({ mode: 'none' }); return }
    const col = db.collection('data/users/' + id)
    set({ via: 'claude' })
    connect({
      async list() { const s = await col.get(); return s.docs.map((d: any) => { const v = JSON.parse(JSON.stringify(d.data())); return { id: d.id, updated: Number(v.updated), data: v.data ?? null } }) },
      async put(d) { await col.doc(d.id).set(JSON.parse(JSON.stringify({ updated: d.updated, data: d.data }))) },
    }, 'claude-' + id, '')
    return
  }
  const cfg = await fetch('config.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
  if (!/^https?:\/\//.test(cfg?.supabaseUrl ?? '') || !cfg?.supabaseKey) { set({ mode: 'none' }); return }
  if (/^#(error|error_code)=/.test(location.hash)) { // an email link that is too old or was already used
    history.replaceState(null, '', here()); dispatchEvent(new Event('hashchange'))
    useStore.getState().say('That email link has expired or was already used. Try signing in, or ask for a new link.')
  }
  const { createClient } = await import('@supabase/supabase-js')
  sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'onepager.auth' } })
  set({ via: 'supabase' })
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') set({ recovering: true })
    if (s?.user) { if (user !== s.user.id || !backend) setTimeout(() => connect(supabaseBackend(sb!), s.user.id, s.user.email ?? ''), 0) } else { user = ''; connect(null, '', '') }
  })
}
start().catch(() => set({ mode: 'none' }))
