#!/usr/bin/env node
// Website fit and alignment audit: every page x 8 sizes x dark/light, on the built dist/.
// Read-only. Serves dist/ itself on a free port; nothing is deployed.
//
//   node build.mjs
//   PW_FROM=../Ordernest-pos-AI/server/package.json node scripts/site-audit.mjs
//   SHOTS=scripts/_capture/audit node scripts/site-audit.mjs   # also full-page shots at 1440 and 390
//
// PW_FROM: a package.json whose node_modules has Playwright (the website repo has no npm deps).
// Exit 1 on a blocking finding; "side-by-side-gap" is a warning to look at by eye.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(siteRoot, "dist");
if (!existsSync(join(dist, "index.html"))) { console.error("Run node build.mjs first."); process.exit(2); }
const require = createRequire(process.env.PW_FROM ? join(process.cwd(), process.env.PW_FROM) : import.meta.url);
const { chromium } = require("playwright");

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif", ".woff2": "font/woff2", ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain", ".mp4": "video/mp4", ".webm": "video/webm" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = join(dist, p);
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  try { res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file)); }
  catch { res.writeHead(404, { "content-type": "text/html" }).end(await readFile(join(dist, "404.html"))); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const sitemap = await readFile(join(dist, "sitemap.xml"), "utf8");
const pages = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]).concat("/404.html");
const sizes = (process.env.SIZES || "320x568,390x844,412x892,844x390,800x1280,1180x820,1280x800,1440x900").split(",").map((s) => s.split("x").map(Number));
const schemes = (process.env.SCHEMES || "dark,light").split(",");
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch();
const found = new Map();
const add = (where, issue) => { const k = issue.join(" | "); if (!found.has(k)) found.set(k, []); found.get(k).push(where); };
for (const scheme of schemes) for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of pages) {
    await page.goto(base + path, { waitUntil: "load" });
    await page.evaluate(async () => {
      document.querySelectorAll("img[loading=lazy]").forEach((i) => { i.loading = "eager"; });
      for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 25)); }
      scrollTo(0, 0);
      await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    });
    const issues = await page.evaluate(() => {
      const out = [];
      const visible = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0; };
      const name = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += "#" + e.id; else if (typeof e.className === "string" && e.className.trim()) s += "." + e.className.trim().split(/\s+/).slice(0, 2).join("."); const sec = e.parentElement?.closest("section[id],section[class],main,header,footer"); return (sec ? (sec.id ? "#" + sec.id : sec.tagName.toLowerCase() + "." + String(sec.className).split(" ")[0]) + " > " : "") + s; };
      // html/body use overflow-x:clip, so a page never scrolls sideways: look for content past the edge instead.
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(["overflow-x", document.documentElement.scrollWidth + "px"]);
      for (const img of document.images) {
        if (!visible(img)) continue;
        const b = img.getBoundingClientRect(), file = (img.currentSrc || img.src).split("/").pop();
        if (!img.naturalWidth) { out.push(["img-broken", file]); continue; }
        const fit = getComputedStyle(img).objectFit;
        if (fit !== "cover" && fit !== "contain" && Math.abs((b.width / b.height) / (img.naturalWidth / img.naturalHeight) - 1) > 0.03) out.push(["img-stretched", name(img), file]);
        if (b.width > img.naturalWidth * 1.15) out.push(["img-upscaled", name(img), file, Math.round(b.width) + "px > " + img.naturalWidth]);
        if (!img.hasAttribute("alt")) out.push(["img-no-alt", file]);
        if (b.right > innerWidth + 1) out.push(["img-off-screen", name(img), file]);
      }
      for (const el of document.querySelectorAll("h1,h2,h3,p,li,a.btn,button,td,th,label,summary")) {
        if (!visible(el)) continue;
        const b = el.getBoundingClientRect();
        if (b.width <= 2 || b.height <= 2 || getComputedStyle(el).clip !== "auto") continue; // screen-reader-only text
        if (b.right > innerWidth + 1 && !el.closest("[class*=scroll],[class*=track],[class*=marquee],[class*=rail],[class*=toc]")) out.push(["text-off-screen", name(el), el.textContent.trim().slice(0, 40)]);
        const s = getComputedStyle(el);
        if (el.scrollWidth > el.clientWidth + 2 && s.overflowX === "hidden" && s.textOverflow !== "ellipsis") out.push(["text-clipped", name(el), el.textContent.trim().slice(0, 40)]);
      }
      // Image beside text: flag a column much shorter than its neighbour (look at it, it may be fine).
      for (const el of document.querySelectorAll("main *")) {
        const s = getComputedStyle(el);
        if (!/grid|flex/.test(s.display)) continue;
        const kids = [...el.children].filter(visible);
        if (kids.length < 2 || kids.length > 4) continue;
        const bs = kids.map((k) => k.getBoundingClientRect());
        if (!bs.every((x, i) => i === 0 || (x.left >= bs[i - 1].right - 2 && x.top < bs[0].bottom))) continue;
        const media = kids.map((k) => /^(IMG|PICTURE|FIGURE|IFRAME|VIDEO)$/.test(k.tagName) || !!k.querySelector("img,picture,iframe,video"));
        if (!media.some(Boolean) || media.every(Boolean)) continue;
        const hs = bs.map((x) => x.height), tall = Math.max(...hs), short = Math.min(...hs);
        if (tall > 150 && tall - short > 160 && short / tall < 0.7) out.push(["side-by-side-gap", name(el), "heights " + hs.map(Math.round).join("/"), "align " + s.alignItems]);
      }
      // Raw template code that build.mjs did not replace (it does not support nested {{#if}}).
      if (/\{\{[#/>]?\s*[A-Za-z]/.test(document.body.innerText)) out.push(["raw-template", "{{…}} shows on the page"]);
      return out;
    });
    for (const i of issues) add(`${scheme} ${w}x${h}`, [path, ...i]);
    if (errors.length) add(`${scheme} ${w}x${h}`, [path, "js-error", errors.splice(0).join(" | ")]);
    if (shots && scheme === "dark" && (w === 1440 || w === 390)) {
      try { await page.screenshot({ path: join(shots, `${w}${path.replace(/\//g, "_") || "_"}.png`), fullPage: true }); }
      catch { add(`${scheme} ${w}x${h}`, [path, "screenshot-failed (page too tall?)"]); }
    }
  }
  await ctx.close();
}
await browser.close();
server.close();

let blocking = 0;
for (const [k, where] of found) {
  const warn = k.includes("side-by-side-gap");
  if (!warn) blocking++;
  console.log(`${warn ? "WARN " : "FAIL "}${k}  @ ${[...new Set(where)].join(", ")}`);
}
console.log(`${pages.length} pages x ${sizes.length} sizes x ${schemes.length} themes: ${blocking} blocking, ${found.size - blocking} to look at`);
process.exit(blocking ? 1 : 0);
