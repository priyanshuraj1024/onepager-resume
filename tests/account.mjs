// Login and sync, against a real local Supabase auth server and PostgREST. See README, "Testing login".
import { createHmac } from 'node:crypto'
import { checks, playwright, serve } from './serve.mjs'
const { AUTH = 'http://localhost:9999', REST = 'http://localhost:3000', JWT_SECRET } = process.env
if (!JWT_SECRET) { console.error('Set JWT_SECRET to the test server secret.'); process.exit(2) }
const b64 = x => Buffer.from(x).toString('base64url'), h = b64('{"alg":"HS256","typ":"JWT"}') + '.' + b64(JSON.stringify({ role: 'anon', iss: 'supabase', exp: Math.floor(Date.now() / 1000) + 3600 })), key = h + '.' + createHmac('sha256', JWT_SECRET).update(h).digest('base64url')
const { ok, bad } = checks(), U = 'http://localhost:4176/', srv = await serve(4176, '/', { config: { supabaseUrl: U.slice(0, -1), supabaseKey: key }, proxy: { '/auth/v1': AUTH, '/rest/v1': REST } })
const b = await playwright().chromium.launch(), run = Date.now(), A = `a${run}@example.com`, B = `b${run}@example.com`, pw = 'correct horse 9'
const device = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 850 } }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, 'page error: ' + e.message)); await p.goto(U); return p }
const form = async (p, email, pass, up) => { await p.locator('header >> text=/^Sign in$/').click(); if (up) await p.click('dialog >> text=Create an account'); await p.getByLabel('Email', { exact: true }).fill(email); await p.getByLabel('Password', { exact: true }).fill(pass); await p.click('dialog form button.pri') }
const list = p => p.evaluate(() => JSON.parse(localStorage.getItem('onepager.v1')).resumes.map(r => r.name + ':' + r.basics.name).sort())
const push = async p => { await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) }); await p.waitForTimeout(700) }
const home = async p => { await p.evaluate(() => { location.hash = '' }); await p.waitForTimeout(100) }
const open = async (p, i = 0) => { await home(p); await p.locator('.mine .th').nth(i).click(); await p.click('#t-write'); await p.waitForSelector('.sheet') }
const name = async (p, v) => { await p.getByLabel('Full name').fill(v); await p.waitForTimeout(400) }
const bearer = p => p.evaluate(() => JSON.parse(localStorage.getItem('onepager.auth'))?.access_token)
const rest = async (path, tok, o = {}) => { const r = await fetch(U + 'rest/v1/' + path, { ...o, headers: { apikey: key, authorization: 'Bearer ' + (tok ?? key), 'content-type': 'application/json', ...o.headers } }); return { s: r.status, d: await r.json().catch(() => null) } }
try {
  const x = await device(); await x.goto('about:blank'); await x.goto(U + '#error=access_denied&error_code=otp_expired'); await x.waitForSelector('text=That email link has expired'); ok(await x.evaluate(() => !location.hash), 'an expired email link explains itself')
  const p = await device(); await p.click('text=Try it with an example'); await p.waitForSelector('.sheet'); await home(p)
  await form(p, A, pw, true); await p.waitForSelector('text=Account created'); await push(p); ok((await rest('docs?select=id', await bearer(p))).d.some(d => d.id.startsWith('r-')), 'signing up saves the resume already in the browser')
  await open(p); await p.click('[aria-label=More]'); await p.click('.pop >> text=Duplicate this resume'); await p.waitForTimeout(300); await name(p, 'Second One'); await push(p)
  const q = await device(); await form(q, A, 'wrong password'); await q.waitForSelector('text=do not match'); ok(true, 'a wrong password is refused with a clear message')
  await q.getByLabel('Password', { exact: true }).fill(pw); await q.click('dialog form button.pri'); await q.waitForSelector('.mine'); await push(q); ok((await list(q)).length === 2 && JSON.stringify(await list(q)) === JSON.stringify(await list(p)), 'a second device shows the same resumes: ' + (await list(q)))
  await q.reload(); await q.waitForSelector('.mine'); await q.waitForTimeout(500); ok(!!(await bearer(q)) && (await list(q)).length === 2, 'still signed in after a reload')
  await open(p); await name(p, 'Edited On P'); await push(p); await push(q); ok((await list(q)).some(x => x.endsWith('Edited On P')), 'an edit reaches the other device')
  const idp = await p.evaluate(() => location.hash), other = await device(); await other.close()
  await q.evaluate(x => { location.hash = x }, idp); await q.click('#t-write'); await q.context().setOffline(true); await name(q, 'Offline Q'); await name(p, 'Online P'); await push(p); await q.waitForTimeout(1800); ok(await q.locator('.sv').first().textContent().then(t => /Offline/.test(t)), 'offline editing says it is only in this browser')
  await q.context().setOffline(false); await push(q); await q.waitForTimeout(800); await push(p); const lp = await list(p); ok(lp.length === 3 && lp.some(x => x.endsWith('Offline Q')) && lp.some(x => x.endsWith('Online P')), 'edits on both devices keep both versions: ' + lp)
  await home(p); await p.locator('[aria-label^="More for"]').first().click(); await p.click('.pop >> text=Delete'); await push(p); await push(q); ok((await list(p)).length === 2 && JSON.stringify(await list(q)) === JSON.stringify(await list(p)), 'deleting on one device deletes on the other')
  const r = await device(); await form(r, B, pw, true); await r.waitForSelector('text=Account created'); await push(r); const tb = await bearer(r), ta = await bearer(p)
  ok((await rest('docs?select=*', tb)).d.length === 0, 'another person sees none of these resumes'); const uidA = JSON.parse(Buffer.from(ta.split('.')[1], 'base64url')).sub
  ok((await rest('docs', tb, { method: 'POST', body: JSON.stringify({ user_id: uidA, id: 'r-x', updated: 1, data: {} }) })).s === 403, 'nor can they write into this account'); await rest('docs?id=neq.zzz', tb, { method: 'DELETE' }); ok((await rest('docs?select=id', ta)).d.length > 1, 'nor delete from it')
  const an = await rest('docs?select=*'); ok(an.s >= 400, `someone signed out is refused (${an.s})`)
  await home(q); await q.locator('header button:has-text("Account"), header [aria-label*="account" i]').first().click(); await q.click('dialog >> text=Sign out'); await q.waitForSelector('text=Signed out'); ok((await list(q)).length === 0 && !(await bearer(q)), 'signing out clears this browser')
  await form(q, A, pw); await q.waitForSelector('.mine'); await push(q); ok((await list(q)).length === 2, 'signing in again brings them back')
  await q.locator('header button:has-text("Account"), header [aria-label*="account" i]').first().click(); await q.click('dialog summary'); await q.click('dialog >> text=/^Delete account$/'); await q.click('text=Yes, delete it for good'); await q.waitForSelector('text=Account deleted'); ok((await list(q)).length === 2, 'deleting the account keeps the copies in this browser'); await form(q, A, pw); await q.waitForSelector('text=do not match'); ok(true, 'and the login is really gone')
} catch (e) { ok(false, e.message.split('\n').slice(0, 5).join(' ')) }
await b.close(); srv.close(); console.log(bad.length ? `\n${bad.length} failed` : '\nall passed'); process.exit(bad.length ? 1 : 0)
