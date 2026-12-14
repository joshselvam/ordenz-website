#!/usr/bin/env node
// Read-only app ↔ website alignment scan (no deploy). Prefer after `node build.mjs`.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(root, "..");
const appRoot = process.env.APP_ROOT ? resolve(process.env.APP_ROOT) : join(siteRoot, "..", "Ordernest-pos-AI");
const issues = [];
const note = (s) => issues.push(s);
const load = (p) => import(pathToFileURL(p).href);
const read = (p) => readFileSync(join(siteRoot, p), "utf8");

const site = JSON.parse(read("site.config.json"));
const planPricesPath = join(appRoot, "server/public/js/plan-prices.js");
if (!existsSync(planPricesPath)) {
  console.error(
    `App repo missing plan-prices.js at ${planPricesPath} — clone ordenz-app next to ordenz-website or set APP_ROOT to your app checkout.`,
  );
  process.exit(2);
}
const { planListPrice } = await load(join(appRoot, "server/public/js/plan-prices.js"));
const readApp = (rel) => readFileSync(join(appRoot, rel), "utf8");
const growthText = readApp("server/src/growth.js");
const growthNum = (name) => {
  const m = new RegExp(`export const ${name}\\s*=\\s*(\\d+)`).exec(growthText);
  return m ? Number(m[1]) : NaN;
};
const TRIAL_DAYS = growthNum("TRIAL_DAYS");
const TRIAL_START_WINDOW_DAYS = growthNum("TRIAL_START_WINDOW_DAYS");
const REFERRAL_CREDIT_CAP = growthNum("REFERRAL_CREDIT_CAP");
const REFERRAL_CREDIT_EXPIRY_MONTHS = growthNum("REFERRAL_CREDIT_EXPIRY_MONTHS");
const modulesJsText = readApp("server/src/modules.js");
const paidM = /export const PAID_ADDON_MODULES\s*=\s*(\[[^\]]+\])/.exec(modulesJsText);
const PAID_ADDON_MODULES = paidM ? JSON.parse(paidM[1].replace(/'/g, '"')) : [];

const features = read("src/features.html");
const help = read("src/help.html");
const pricing = read("src/pricing.html");
const index = read("src/index.html");
const all = features + help + index;

for (const country of ["IN", "MY"]) {
  for (const tier of ["starter", "essentials", "pro"]) {
    if (site.pricing[country].monthly[tier] === undefined) continue;
    const list = planListPrice(country, tier);
    if (list.tier !== tier) continue;
    const majM = list.monthlyMinor / 100;
    const majA = list.annualMinor / 100;
    if (site.pricing[country].monthly[tier] !== majM) note(`C1 ${country} ${tier} monthly: site ${site.pricing[country].monthly[tier]} vs app ${majM}`);
    if (site.pricing[country].annual[tier] !== majA) note(`C1 ${country} ${tier} annual: site ${site.pricing[country].annual[tier]} vs app ${majA}`);
  }
}

const appJsText = existsSync(join(appRoot, "server/src/app.js")) ? readApp("server/src/app.js") : "";
const planTiersPath = join(appRoot, "server/public/js/plan-tiers.js");
const modulesPath = join(appRoot, "server/src/modules.js");
const planTiersText = existsSync(planTiersPath) ? readApp("server/public/js/plan-tiers.js") : "";
const planTierFlagFromText = (text, tier, flag) => {
  const block = new RegExp(`${tier}:\\s*\\{([^}]*)\\}`).exec(text);
  if (!block) return undefined;
  const m = new RegExp(`${flag}:\\s*(true|false)`).exec(block[1]);
  return m ? m[1] === "true" : undefined;
};
const offlineFromAppJs = () => {
  const out = {};
  if (!appJsText) return out;
  for (const m of appJsText.matchAll(/^\s*(free|starter|essentials|pro):\s*\{([^}]*)\}/gm)) {
    const off = /offline:\s*(true|false)/.exec(m[2]);
    if (off) out[m[1]] = off[1] === "true";
  }
  return out;
};

/** PLANS from plan-tiers.js when import works; else legacy app.js PLANS regex. */
let plansFromTiers = null;
if (existsSync(planTiersPath)) {
  try {
    ({ PLANS: plansFromTiers } = await load(planTiersPath));
  } catch {
    note("P1 plan-tiers.js failed to import (offline/grabGo checks may use legacy fallbacks)");
    plansFromTiers = null;
  }
}

const planOffline = {};
if (plansFromTiers) {
  for (const tier of ["free", "starter", "essentials", "pro"]) {
    if (typeof plansFromTiers[tier]?.offline === "boolean") planOffline[tier] = plansFromTiers[tier].offline;
  }
}
if (Object.keys(planOffline).length < 4) {
  const legacyOff = offlineFromAppJs();
  for (const tier of ["free", "starter", "essentials", "pro"]) {
    if (planOffline[tier] === undefined && legacyOff[tier] !== undefined) planOffline[tier] = legacyOff[tier];
  }
}
if (planOffline.free !== false) note("P1 plan free.offline should be false");
if (planOffline.starter !== true) note("P1 plan starter.offline should be true");
if (planOffline.essentials !== true) note("P1 plan essentials.offline should be true");
if (planOffline.pro !== true) note("P1 plan pro.offline should be true");

if (plansFromTiers && existsSync(modulesPath)) {
  if (planTiersText) {
    for (const tier of ["free", "starter", "essentials", "pro"]) {
      const imported = plansFromTiers[tier]?.offline;
      const parsed = planTierFlagFromText(planTiersText, tier, "offline");
      if (typeof imported === "boolean" && typeof parsed === "boolean" && imported !== parsed) {
        note(`P1 plan-tiers.js import ${tier}.offline (${imported}) disagrees with plan-tiers.js file (${parsed})`);
      }
    }
  }
  let planFeatures;
  try {
    ({ PLAN_FEATURES: planFeatures } = await load(modulesPath));
  } catch {
    note("P1 modules.js PLAN_FEATURES failed to import (grabGo drift check skipped)");
    planFeatures = undefined;
  }
  if (planFeatures) {
    const importedGg = plansFromTiers.starter?.grabGo;
    const modulesGg = planFeatures.starter?.grabGo;
    if (typeof importedGg === "boolean" && typeof modulesGg === "boolean" && importedGg !== modulesGg) {
      note(`P1 plan-tiers.js starter.grabGo (${importedGg}) disagrees with modules.js (${modulesGg})`);
    }
    // Intentional policy check: starter.offline vs modules starter.grabGo cross-field drift.
    const importedStarterOff = plansFromTiers.starter?.offline;
    if (typeof importedStarterOff === "boolean" && typeof modulesGg === "boolean" && modulesGg && !importedStarterOff) {
      note(`P1 plan-tiers.js starter.offline (${importedStarterOff}) disagrees with modules.js starter.grabGo (${modulesGg})`);
    }
    const legacyOff = offlineFromAppJs();
    for (const tier of ["free", "starter", "essentials", "pro"]) {
      const imported = plansFromTiers[tier]?.offline;
      if (typeof imported === "boolean" && typeof legacyOff[tier] === "boolean" && imported !== legacyOff[tier]) {
        note(`P1 plan-tiers.js ${tier}.offline (${imported}) disagrees with app.js PLANS (${legacyOff[tier]})`);
      }
    }
  }
}

/** Starter grabGo from plan-tiers / PLAN_FEATURES, else legacy app.js PLANS block. */
let starterGrabGo;
if (typeof plansFromTiers?.starter?.grabGo === "boolean") starterGrabGo = plansFromTiers.starter.grabGo;
if (starterGrabGo === undefined && existsSync(modulesPath)) {
  try {
    const { PLAN_FEATURES } = await load(modulesPath);
    if (typeof PLAN_FEATURES?.starter?.grabGo === "boolean") starterGrabGo = PLAN_FEATURES.starter.grabGo;
  } catch {
    note("P1 modules.js PLAN_FEATURES failed to import (starter grabGo uses text fallback)");
    const starterFeat = (/starter:\s*\{([^}]*grabGo:\s*(true|false)[^}]*)\}/.exec(modulesJsText) || [])[1];
    const ggM = starterFeat && /grabGo:\s*(true|false)/.exec(starterFeat);
    if (ggM) starterGrabGo = ggM[1] === "true";
  }
}
if (starterGrabGo === undefined && appJsText) {
  const starterLine = (/^\s*starter:\s*\{([^}]*)\}/m.exec(appJsText) || [])[1] || "";
  const gg = /grabGo:\s*(true|false)/.exec(starterLine);
  if (gg) starterGrabGo = gg[1] === "true";
}

const badOfflineTierCopy = /offline[^.]{0,120}Starter and Pro|Starter and Pro[^.]{0,80}offline/i;
for (const [label, html] of [
  ["features.html", features],
  ["help.html", help],
]) {
  if (badOfflineTierCopy.test(html)) note(`P1 ${label} offline copy omits Essentials (says Starter and Pro)`);
}

const exportsProOnly = /key==='exports'&&.*!=='pro'/.test(modulesJsText);
if (exportsProOnly) {
  const exportPages = features + help + pricing;
  if (/accounting exports?[^.]{0,80}(Starter|Essentials)/i.test(exportPages)) {
    note("P1 website claims accounting exports on Starter/Essentials but app gates exports to Pro");
  }
}

if (!all.includes(`${TRIAL_DAYS} days`)) note(`C2 missing ${TRIAL_DAYS} days trial copy`);
if (!all.includes(`day ${TRIAL_START_WINDOW_DAYS}`)) note(`C2 missing day ${TRIAL_START_WINDOW_DAYS} window`);
if (existsSync(join(appRoot, "server/src/grab-go.js"))) {
  if (!/id="grab-go"/.test(features)) note("C5 app has Counter / Grab & Go QR (server/src/grab-go.js) but features.html has no #grab-go block");
  if (!/id="grabgo"/.test(help)) note("C5 app has Grab & Go QR but help.html has no #grabgo topic");
  if (starterGrabGo === true) {
    if (!/Grab &amp; Go QR · Starter/.test(features)) note("C5 app puts Grab & Go on Starter (grabGo flag) but features.html does not say Starter");
    if (/essentials:\[[^\]]*Grab & Go/.test(readFileSync(join(siteRoot, "pricing.mjs"), "utf8"))) note("C5 pricing.mjs lists Grab & Go under Essentials but the app puts it on Starter");
  }
  if (starterGrabGo === false) {
    if (/Grab &amp; Go QR · Starter/.test(features)) note("C5 app keeps Grab & Go off Starter (grabGo flag) but features.html says Starter");
    const pricingSrc = readFileSync(join(siteRoot, "pricing.mjs"), "utf8");
    if (/starter:\[[^\]]*Grab & Go/.test(pricingSrc)) note("C5 pricing.mjs lists Grab & Go under Starter but the app keeps grabGo off Starter");
  }
}
const tableQrJs = existsSync(join(appRoot, "server/src/tableqr.js")) ? readApp("server/src/tableqr.js") : "";
if (/QR_MODES\s*=\s*\[[^\]]*"auto"/.test(tableQrJs) && !/straight to the kitchen/.test(features)) note("C5 table QR has a straight-to-kitchen mode but features.html says staff accept only");
if (!all.includes("50 orders")) note("C2 missing 50 orders/day Free limit");

if (!features.includes(`Up to ${REFERRAL_CREDIT_CAP} unused`)) note(`Referral cap ${REFERRAL_CREDIT_CAP} missing on features`);
if (!features.includes(`${REFERRAL_CREDIT_EXPIRY_MONTHS} months`)) note(`Referral expiry ${REFERRAL_CREDIT_EXPIRY_MONTHS} months missing`);

if (PAID_ADDON_MODULES.includes("ads")) {
  if (!/yearly Ads add-on|<b>Ads<\/b> yearly add-on|campaigns, Ads,/.test(all)) {
    note("C3 Ads yearly paid add-on missing from website marketing copy");
  }
  if (/Ads on the left if the owner turns them on in House/.test(all)) {
    note("C3 Guest ads still sound like a free House-only toggle");
  }
  if (/House turns Feature ads/.test(all)) {
    note("C3 Guest ads copy must not say House turns Feature ads on (owner must enable the switch)");
  }
}

const distIndex = join(siteRoot, "dist/index.html");
const distSupport = join(siteRoot, "dist/support/index.html");
if (existsSync(distIndex) && existsSync(distSupport)) {
  const built = readFileSync(distIndex, "utf8") + readFileSync(distSupport, "utf8");
  if (site.email && !built.includes(site.email)) note(`C4 built pages missing email ${site.email}`);
  const wa = String(site.whatsapp || "").replace(/\D/g, "");
  if (wa && !built.replace(/\D/g, "").includes(wa)) note(`C4 built pages missing WhatsApp ${site.whatsapp}`);
  if (!site.demoUrl && /Try the live demo/.test(built)) note("C3 built pages say live demo while demoUrl is empty");
}

if (!site.demoUrl) {
  for (const page of ["dist/features/index.html", "dist/demo/index.html", "dist/demo/preview/index.html"]) {
    const file = join(siteRoot, page);
    if (existsSync(file) && /Try the live demo|live demo (has|also)/i.test(readFileSync(file, "utf8"))) note(`C3 ${page} promises a live demo while demoUrl is empty`);
  }
}

console.log(issues.length ? `MISMATCHES (${issues.length}):\n- ${issues.join("\n- ")}` : "No mismatches found by align-check");
process.exit(issues.length ? 1 : 0);
