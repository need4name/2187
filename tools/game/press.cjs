// An automatic player that presses the real buttons in a real browser, and says whenever something isn't right: words cut
// off or running out of their box, anything off the edge of the screen or underneath something else, a blank button, a
// page that can't be left, an error. Needs Playwright, and the game being served (npx vite preview --port 4187).
//   node tools/game/press.cjs WIDTH HEIGHT DPR SECONDS SEED OUT_FOLDER [saved game …]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [W, H, D, SECS, SEED, OUT, ...SAVES] = process.argv.slice(2), URL_ = process.env.URL_ || "http://localhost:4187/";
let s = Number(SEED) || 1;
const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), pick = (l) => l[Math.floor(rand() * l.length)];

/** Run on the page: everything that's wrong with what's on it now. */
function wrong() {
  const out = [], W = innerWidth, H = innerHeight, say = (what, e, more = "") => out.push(`${what}: ${e ? (e.innerText || e.className || "").replace(/\s+/g, " ").slice(0, 70) : ""} ${more}`.trim());
  const game = document.querySelector(".game"), box = (e) => e.getBoundingClientRect(), shown = (e) => { const r = box(e); return r.width > 0 && r.height > 0; };
  if (!game) return ["no game"];
  const text = game.innerText;
  for (const bad of ["undefined", "NaN", "[object", "null", "**", "{", "}", "|"]) if (text.includes(bad)) out.push(`"${bad}" on screen: ${text.slice(Math.max(0, text.indexOf(bad) - 30), text.indexOf(bad) + 30).replace(/\s+/g, " ")}`);
  const slides = (e) => e.closest(".people, .sheet-body, .faces, .news-roll");
  // words running out of whatever they're written on
  for (const e of game.querySelectorAll("button, .note, .sheet, .good, .block, .choice, .tag, .token, .found")) {
    if (!shown(e)) continue;
    if (e.scrollWidth > e.clientWidth + (e.classList.contains("cell") ? 8 : 2) && !e.classList.contains("sheet")) say("too wide for its box", e, `${e.scrollWidth} in ${e.clientWidth}`);
    const r = box(e);
    if (e.classList.contains("cell")) continue; // names hang under a face, and may be a hair wider than it
    for (const c of e.querySelectorAll("b, p, span")) if (shown(c) && c.textContent.trim() && !slides(c)) {
      const q = box(c);
      if (q.right > r.right + 2 || q.left < r.left - 2 || q.bottom > r.bottom + 3 || q.top < r.top - 3) say("out of its box", c, `(${[q.left - r.left, q.top - r.top, r.right - q.right, r.bottom - q.bottom].map(Math.round)})`);
    }
  }
  // names along the bottom running into the ones next to them
  const names = [...game.querySelectorAll(".tray .cell > b, .tray .cell > span:not(.block)")].filter((e) => shown(e) && (e.innerText || "").trim()).map((e) => { const t = document.createRange(); t.selectNodeContents(e); const q = t.getBoundingClientRect(), by = slides(e) ? box(slides(e)) : q; return { e, cell: e.closest(".cell"), r: { left: Math.max(q.left, by.left), right: Math.min(q.right, by.right), top: q.top, bottom: q.bottom } }; }).filter((q) => q.r.right > q.r.left);
  for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) if (a.cell !== b.cell && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2 && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > -3) say("names run together", a.e, `and ${b.e.textContent}`);
  // anything to press that's off the edge, or under something else
  for (const e of game.querySelectorAll("[data-act]")) {
    if (!shown(e)) continue;
    // whole sentences drop off the end of the line when there's no room for them, and that's as it should be
    const row = e.closest(".line"), r = e.getClientRects()[0], roll = slides(e);
    if (row && r.top > box(row).bottom - 6) continue;
    if (!e.innerText.trim() && !e.getAttribute("aria-label")) say("a blank button", e, e.dataset.act);
    if (!e.dataset.act && !e.disabled) say("a button that does nothing", e);
    if (roll) continue;
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 4) say("off the screen", e, `(${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    if (e.disabled) continue;
    const at = document.elementFromPoint(Math.min(W - 1, Math.max(0, (r.left + r.right) / 2)), Math.min(H - 1, Math.max(0, (r.top + r.bottom) / 2)));
    if (at && !e.contains(at) && !at.contains(e) && !at.closest(".veil")) say("covered up", e, `by ${at.className || at.tagName}`);
  }
  // the line that says how things stand: its first sentence has to be all there
  const line = document.querySelector(".tray .line, .foot-line .line"), first = line?.querySelector("span");
  if (line && !line.innerText.trim()) say("nothing said", line);
  if (first && shown(first)) {
    const a = box(line), b = box(first);
    if (b.bottom > a.bottom + 4 || b.right > a.right + 2) say("the first sentence doesn't fit", first);
  }
  // the card and its answers have to leave the tray alone, and stay under the top
  const above = document.querySelector(".above"), tray = document.querySelector(".tray");
  if (above && shown(above) && above.childElementCount) {
    const a = box(above);
    if (a.top < -1) say("higher than the screen", above, `by ${Math.round(-a.top)}`);
    if (tray && !document.querySelector(".side-panel") && a.bottom > box(tray).top + 3) say("over the tray", above, `by ${Math.round(a.bottom - box(tray).top)}`);
  }
  const body = document.querySelector(".sheet-body");
  if (body && body.clientHeight < 90 && body.scrollHeight > body.clientHeight + 10) say("no room to read the page", body, `${body.clientHeight} high`);
  if (document.documentElement.scrollWidth > W + 1 || document.documentElement.scrollHeight > H + 1) out.push("the page itself slides about");
  return [...new Set(out)];
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +D, hasTouch: true }), p = await c.newPage(), errors = [], seen = new Map(), name = `${W}x${H}`, told = {}, trail = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(`PAGE ${e.stack}`));
  p.on("download", (d) => d.cancel().catch(() => {}));
  let shots = 0, presses = 0;
  const note = async (l) => {
    for (const q of l) {
      const key = q.replace(/\d+/g, "#").slice(0, 60);
      if (seen.has(key)) { seen.set(key, { ...seen.get(key), n: seen.get(key).n + 1 }); continue; }
      const file = `${name}_${++shots}.png`;
      if (shots <= 24) await p.screenshot({ path: path.join(OUT, file) }).catch(() => {});
      seen.set(key, { q, n: 1, file, trail: trail.slice(-6).join(" > ") });
    }
  };
  const t0 = Date.now(), each = (+SECS * 1000) / Math.max(1, SAVES.length);
  for (const [k, save] of (SAVES.length ? SAVES : ["-"]).entries()) {
    await p.goto(URL_);
    await p.waitForSelector(".over", { timeout: 60000 });
    await note(await p.evaluate(wrong));
    if (save !== "-") {
      await p.locator("input[type=file]").setInputFiles(save);
      await p.waitForSelector(".tray", { timeout: 15000 });
      await p.waitForTimeout(400);
    }
    trail.push(`[${path.basename(save, ".json")}]`);
    let same = 0, was = "";
    while (Date.now() - t0 < each * (k + 1)) {
      const l = await p.evaluate(() => [...document.querySelectorAll("[data-act]:not(:disabled)")].filter((e) => e.getBoundingClientRect().width > 0 && !(e.closest(".line") && e.getClientRects()[0].top > e.closest(".line").getBoundingClientRect().bottom - 6)).map((e, i) => ((e.dataset.nth = i), { i, act: e.dataset.act })));
      const ok = l.filter((q) => !/^(import|export|title|sound|load|begin:page:saves|save:)/.test(q.act) && !(q.act === "in:skip" && rand() < 0.9)), roll = rand();
      let did = "";
      if (roll < 0.17 || !ok.length) {
        const board = await p.evaluate(() => (document.querySelector(".mode-inside") ? document.querySelector(".map-canvas").dataset.board : ""));
        let x = rand() * W, y = rand() * H * 0.6;
        if (board) { const [bx, by, bk, bw, bh = 16] = board.split(",").map(Number), t = Math.floor(rand() * bw * bh); x = (bx + (7 + (t % bw) * 20 + 10) * bk) / D; y = (by + (9 + Math.floor(t / bw) * 20 + 10) * bk) / D; }
        await p.mouse.click(Math.max(1, Math.min(W - 2, x)), Math.max(1, Math.min(H - 2, y)));
        did = `map ${Math.round(x)},${Math.round(y)}`;
      } else if (roll < 0.2) { await p.mouse.move(W / 2, H / 3); await p.mouse.wheel(0, rand() < 0.5 ? -200 : 200); did = "zoom"; }
      else {
        const answers = ok.filter((q) => /^(answer|in:do|in:say|siege|plan|go|foot|walk|sun)/.test(q.act)), q = answers.length && rand() < 0.45 ? pick(answers) : pick(ok);
        did = q.act;
        told[q.act.split(":").slice(0, 2).join(":").replace(/p\w+|c\w+$/, "")] = 1;
        await p.evaluate((i) => { const e = document.querySelector(`[data-nth="${i}"]`); e?.scrollIntoView({ block: "nearest", inline: "nearest" }); e?.click(); }, q.i);
      }
      presses++;
      trail.push(did);
      await p.waitForTimeout(rand() < 0.15 ? 700 : 110);
      await note(await p.evaluate(wrong));
      const sign = await p.evaluate(() => document.querySelector(".game").innerText + (document.querySelector(".map-canvas").dataset.board ?? ""));
      same = sign === was ? same + 1 : 0;
      was = sign;
      if (same === 40) await note([`forty presses and nothing's changed (${(await p.evaluate(() => document.querySelector(".game").className))})`]);
      if (errors.length) { await note(errors.splice(0).map((e) => `ERROR ${e.slice(0, 300)}`)); }
    }
  }
  console.log(`${name}@${D} seed ${SEED}: ${presses} presses, ${Object.keys(told).length} kinds of thing pressed, ${seen.size} things wrong`);
  for (const { q, n, file, trail } of seen.values()) console.log(`  ${n}x ${q}\n      ${file}  after ${trail}`);
  await b.close();
})().catch((e) => { console.log("FAILED", e.message.split("\n")[0]); process.exit(1); });
