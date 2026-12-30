// Walks through the built site as a person would. Run "npm run build" first. Needs poppler.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'
import { checks, playwright, serve } from './serve.mjs'
const { ok, bad } = checks(), srv = await serve(4175, '/onepager-resume/'), URL0 = 'http://localhost:4175/onepager-resume/', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'op-'))
const b = await playwright().chromium.launch()
const fresh = async (vp = { width: 1366, height: 860 }) => { const c = await b.newContext({ viewport: vp, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, 'page error: ' + e.message)); p.on('console', m => m.type() === 'error' && ok(false, 'console error: ' + m.text())); await p.goto(URL0); return p }
const get = async (p, click) => { const [d] = await Promise.all([p.waitForEvent('download'), click()]), f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f); return f }
const settle = p => p.waitForTimeout(350), store = p => p.evaluate(() => JSON.parse(localStorage.getItem('onepager.v1')))
const text = f => execFileSync('pdftotext', ['-raw', f, '-']).toString()

const flows = {
  async 'start from nothing'() {
    const p = await fresh(); await p.click('text=Start my resume')
    for (const [l, v] of [['Full name', 'Ravi Kumar'], ['Email', 'ravi@example.com'], ['Phone', '+91 90000 11111'], ['College', 'City Engineering College'], ['Degree and branch', 'B.E. in ECE'], ['Started', 'Aug 2024'], ['Finishes', 'May 2028'], ['CGPA', 'CGPA: 8.1/10'], ['GitHub', 'github.com/ravik']]) await p.getByLabel(l, { exact: true }).fill(v)
    await p.click('button:text("Start writing")'); await p.waitForSelector('.sheet >> text=Ravi Kumar'); ok(true, 'guided start opens the editor')
    await p.click('.cdt:has-text("Projects")'); await p.click('.cdt:has-text("New project")')
    await p.getByLabel('Project name').fill('Line Follower'); await p.getByLabel('Tech used').fill('Arduino, C++')
    const one = p.getByLabel('Bullet 1', { exact: true }); await one.fill('Built a robot that follows a line at 0.8 m/s'); await one.press('Enter')
    await p.getByLabel('Bullet 2', { exact: true }).pressSequentially('Responsible for testing'); await settle(p)
    ok(await p.locator('.lint').isVisible(), 'weak bullet gets advice while typing')
    ok(await p.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'Bullet 2', 'Enter moves to the new bullet')
    await p.keyboard.press('Control+z'); await settle(p); await p.keyboard.press('Control+Shift+z'); await settle(p)
    ok((await store(p)).resumes[0].sections.find(s => s.type === 'projects').entries[0].bullets[1] === 'Responsible for testing', 'undo then redo restores the text')
    await one.evaluate((el) => { const d = new DataTransfer(); d.setData('text/plain', '• First pasted\n• Second pasted'); el.setSelectionRange(el.value.length, el.value.length); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }); await settle(p)
    ok(await p.getByLabel('Bullet 3', { exact: true }).inputValue() === 'Responsible for testing', 'pasting a list splits it into bullets')
    const f = await get(p, () => p.click('.btn.pri:has-text("PDF")')), t = text(f)
    ok(path.basename(f) === 'Ravi_Kumar_Resume.pdf' && t.includes('Line Follower | Arduino, C++') && t.includes('City Engineering College'), 'PDF downloads with a sensible name and the typed text')
    await p.reload(); await p.waitForSelector('.sheet >> text=Line Follower'); ok(true, 'everything is still there after a reload')
  },
  async 'arranging'() {
    const p = await fresh(); await p.click('text=Try it with an example'); await p.click('#t-layout'); await p.waitForSelector('.sheet >> text=Asha Verma')
    const edu = p.locator('.arr').first(), at = l => edu.getByRole('group', { name: l, exact: true })
    const from = await edu.getByRole('button', { name: 'Duration', exact: true }).boundingBox(), to = await at('Line 1, right').boundingBox()
    await p.mouse.move(from.x + 10, from.y + 10); await p.mouse.down(); await p.mouse.move(from.x, from.y - 10, { steps: 4 }); await p.mouse.move(to.x + 12, to.y + 12, { steps: 8 }); await p.mouse.up(); await settle(p)
    ok((await store(p)).resumes[0].design.edu === 'org|loc,date/title,score|', 'dragging Duration to the top right works: ' + (await store(p)).resumes[0].design.edu)
    await edu.getByRole('button', { name: 'CGPA', exact: true }).click(); await at('Hidden').getByRole('button', { name: /Put in/ }).click(); await settle(p)
    ok(!(await p.locator('.sheet').first().textContent()).includes('8.9/10'), 'tapping CGPA into Hidden removes it from the page')
    await p.locator('.arr select').first().selectOption('org|loc/title,date|score'); await settle(p)
    await edu.getByRole('button', { name: /Lock this/ }).click(); const before = (await store(p)).resumes[0].design.edu
    for (let i = 0; i < 8; i++) await p.click('text=Shuffle Jake style'); await settle(p)
    ok((await store(p)).resumes[0].design.edu === before, 'shuffle leaves the locked part alone')
    await p.click('text=Reset to the original Jake'); await settle(p); ok((await store(p)).resumes[0].design.edu === 'org|loc/title,score|date', 'reset returns to the original')
    await p.getByLabel('Text size').fill('12.5'); await p.waitForFunction(() => document.querySelectorAll('.sheet').length > 1)
    await p.click('text=Fit to one page'); await p.waitForFunction(() => document.querySelectorAll('.sheet').length === 1, null, { timeout: 15000 }); await settle(p)
    const d = (await store(p)).resumes[0].design; ok(d.size >= 8.7 && d.size < 12.5, `fit to one page works (text ${d.size} pt)`)
    await p.click('#t-write'); await p.click('.sheet [data-e] .ln:has-text("NoteLens")'); await settle(p); ok(await p.getByLabel('Project name').inputValue() === 'NoteLens', 'clicking the page opens that entry')
    await p.evaluate(() => { location.hash = 'templates' }); await p.click('.chips button:has-text("Two column")'); await p.selectOption('select[aria-label="Whose details to show"]', { index: 1 }); await p.click('button[aria-label="Use Ink column"]')
    await p.waitForSelector('.sheet .t-solid'); ok(true, 'a layout can be applied to an existing resume'); ok((await store(p)).resumes[0].sections.length === 6, 'and no text is lost')
  },
  async 'every format, and importing them back'() {
    const p = await fresh(); await p.click('text=Try it with an example'); await p.waitForSelector('.sheet'); await p.click('text=Other formats'); const f = {}
    for (const n of ['PDF', 'Word', 'LaTeX', 'Plain text', 'Markdown', 'Web page', 'JSON Resume', 'Editable copy']) f[n] = await get(p, () => p.locator('.fmts button', { has: p.locator(`b:text-is("${n}")`) }).click())
    ok(Object.values(f).every(x => fs.statSync(x).size > 800), 'all eight formats download'); await p.click('dialog [aria-label=Close]')
    for (const n of ['PDF', 'Word', 'LaTeX', 'JSON Resume', 'Editable copy']) {
      await p.evaluate(() => { location.hash = '' }); await p.click('.mine >> text=Import'); await p.setInputFiles('dialog input[type=file]', f[n]); await p.waitForSelector('.sheet', { timeout: 15000 }); await settle(p)
      const r = (await store(p)).resumes[0], s = t => r.sections.find(x => x.type === t)?.entries ?? []
      const got = [r.basics.name, r.basics.email, s('education').length, s('experience').map(e => `${e.title}/${e.org}/${e.start}/${e.end}/${e.bullets.length}`).join(), s('projects').map(e => `${e.title}/${e.bullets.length}`).join(), r.sections.find(x => x.type === 'skills')?.skills.length]
      const want = ['Asha Verma', 'asha.verma@example.com', 2, 'Software Engineering Intern/Northwind Payments/May 2026/Jul 2026/3,Undergraduate Research Assistant/Distributed Systems Lab/Jan 2026/Present/2', 'CampusRide/3,NoteLens/2,TinyShell/2', 3]
      ok(JSON.stringify(got) === JSON.stringify(want), `${n} imports back correctly` + (JSON.stringify(got) === JSON.stringify(want) ? '' : ' ' + JSON.stringify(got)))
    }
    if (process.env.KEEP) fs.cpSync(tmp, process.env.KEEP, { recursive: true })
    await p.evaluate(() => { location.hash = '' }); await p.click('.mine >> text=Import'); await p.setInputFiles('dialog input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{oops') }); await p.waitForSelector('dialog .alert'); ok(true, 'a damaged file gives a clear message')
  },
  async 'match, letter, share, versions, tracker'() {
    const p = await fresh(); await p.click('text=Try it with an example'); await p.click('#t-match'); await p.getByLabel('Job post').fill('We need Java, Kubernetes, React and strong SQL. Kubernetes experience is a must.'); await p.waitForSelector('.terms')
    ok(await p.locator('.terms button').allInnerTexts().then(x => x.join().includes('Kubernetes')), 'job match finds the missing skill'); await p.click('button[aria-label="Add Kubernetes to skills"]'); await settle(p); ok((await p.locator('.sheet').first().textContent()).includes('Kubernetes'), 'one tap adds it')
    await p.click('#t-letter'); await p.getByLabel('Company').fill('Acme'); await p.getByLabel('Role').fill('SDE Intern'); await p.click('text=Start from my resume'); await p.waitForSelector('.sheet >> text=I am applying for the SDE Intern'); const l = await get(p, () => p.click('text=Letter PDF')); ok(text(l).replace(/\s+/g, ' ').includes('position at Acme') && l.endsWith('Cover_Letter.pdf'), 'cover letter PDF works')
    await p.click('[aria-label=More]'); await p.click('text=Saved versions'); await p.getByLabel('Name', { exact: true }).fill('v1'); await p.click('button:text("Save version")'); await p.waitForSelector('.vers >> text=v1'); await p.click('dialog [aria-label=Close]')
    await p.click('#t-write'); await p.getByLabel('Full name').fill('Changed'); await settle(p); await p.click('[aria-label=More]'); await p.click('text=Saved versions'); await p.click('text=Restore'); await settle(p); ok(await p.getByLabel('Full name').inputValue() === 'Asha Verma', 'an old version can be restored')
    await p.click('[aria-label=More]'); await p.click('text=Share a link'); await p.click('text=Create link'); const u = await p.getByLabel('Link', { exact: true }).inputValue(), q = await fresh(); await q.goto(u); await q.waitForSelector('.sheet >> text=Asha Verma'); const st = await q.locator('.sheet').first().textContent()
    ok(!st.includes('98765') && st.includes('CampusRide'), `share link opens elsewhere without the phone number (${u.length} characters)`); await q.goto(u.slice(0, -300)); await q.reload(); await q.waitForSelector('text=This link is incomplete'); ok(true, 'a cut-off link explains itself')
    await p.click('dialog [aria-label=Close]'); await p.click('#t-write'); await p.click('button[aria-label="Reword bullet 1"]', { timeout: 500 }).catch(async () => { await p.click('.cdt:has-text("Experience")'); await p.click('.cdt:has-text("Software Engineering Intern")'); await p.click('button[aria-label="Reword bullet 1"]') })
    await p.click('text=Copy prompt'); ok((await p.evaluate(() => navigator.clipboard.readText())).includes('Never invent numbers'), 'AI help works without a key by copying the prompt'); await p.click('dialog [aria-label=Close]')
    await p.evaluate(() => { location.hash = 'jobs' }); await p.click('text=Add a job'); await p.locator('.jd input').first().fill('=Acme, "Labs"'); await p.selectOption('.jr select', 'Applied'); const c = await get(p, () => p.click('text=Download as CSV')); ok(fs.readFileSync(c, 'utf8').includes(`"'=Acme, ""Labs"""`), 'tracker exports safe CSV')
    await p.evaluate(() => { location.hash = '' }); await p.click('[aria-label^="More for"]'); await p.click('.pop >> text=Delete'); await p.waitForSelector('text=Start my resume'); await p.click('.toast >> text=Undo'); await p.waitForSelector('.mine'); ok(true, 'a deleted resume can be brought back')
  },
  async 'weak connection'() {
    const c = await b.newContext(), p = await c.newPage(); const tries = {}; p.setDefaultTimeout(12000)
    await p.route('**/fonts/*', r => (tries[r.request().url()] = (tries[r.request().url()] ?? 0) + 1) > 2 ? r.continue() : r.abort()); await p.goto(URL0); await p.click('text=Try it with an example'); await p.waitForSelector('.sheet >> text=Asha Verma'); ok(Object.values(tries).some(n => n > 2), 'the page still appears when font downloads fail at first')
    await p.unroute('**/fonts/*'); await p.route('**/fonts/*', r => r.abort()); await p.reload(); await p.waitForSelector('text=/did not load/'); ok(true, 'and says so when they never arrive')
  },
  async 'phone and dark mode'() {
    const p = await fresh({ width: 360, height: 740 }); const wide = () => p.evaluate(() => document.documentElement.scrollWidth); ok(await wide() <= 360, 'home fits a small phone')
    await p.click('text=Try it with an example'); for (const t of ['write', 'layout', 'check', 'match', 'letter']) { await p.click('#t-' + t); ok(await p.evaluate(() => { const x = document.getElementById('panel'); return x.scrollWidth <= x.clientWidth && document.documentElement.scrollWidth <= 360 }), `${t} fits a small phone`) }
    await p.click('text=See page'); await p.waitForSelector('.sheet:visible'); await p.emulateMedia({ colorScheme: 'dark' }); for (const h of ['templates', 'jobs', '']) { await p.evaluate(x => { location.hash = x }, h); await settle(p); ok(await wide() <= 360, `${h || 'resumes'} fits a small phone`) }
    ok(await p.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(19, 21, 29)', 'dark mode applies')
  },
}
const only = process.argv[2]
await Promise.all(Object.entries(flows).filter(([n]) => !only || n === only).map(([n, f]) => f().catch(e => ok(false, `${n}: ${e.message.split('\n').slice(0, 4).join(' ')}`))))
await b.close(); srv.close(); console.log(bad.length ? `\n${bad.length} failed` : '\nall passed'); process.exit(bad.length ? 1 : 0)
