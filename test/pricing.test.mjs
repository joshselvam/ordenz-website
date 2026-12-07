import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {renderPricing} from '../pricing.mjs';
const pricing=JSON.parse(fs.readFileSync(new URL('../site.config.json',import.meta.url))).pricing;
test('India and Malaysia panels expose all prices with explicit invoice status',()=>{const h=renderPricing(pricing,'mailto:owner@example.invalid');assert.match(h,/role="tablist"/);assert.match(h,/id="pricing-IN"/);assert.match(h,/id="pricing-MY"/);assert.equal((h.match(/class="card plan/g)||[]).length,8);assert.match(h,/699/);assert.match(h,/1,699/);assert.match(h,/2,699/);assert.match(h,/6,990/);assert.match(h,/16,990/);assert.match(h,/26,990/);assert.match(h,/RM/);assert.doesNotMatch(h,/excl\. SST|exclude SST|SST is added|exclusive of GST|GST 18/,'no subscription tax wording until OrdenZ is registered');assert.match(h,/prepares MyInvois e-invoice files/);assert.match(h,/DuitNow QR depends on an approved payment provider connection/);assert.doesNotMatch(h,/Confirm taxes/,'no tax wording until OrdenZ is registered');});
test('region and currency mismatch or invalid amounts cannot be published',()=>{const p=structuredClone(pricing);p.MY.currency='INR';assert.throws(()=>renderPricing(p,'#contact'));p.MY.currency='MYR';p.MY.monthly.pro=-1;assert.throws(()=>renderPricing(p,'#contact'));});
test('contact links and text are escaped; non-mail links are preserved',()=>{const h=renderPricing(pricing,'#contact');assert.match(h,/href="#contact"/);assert.ok(!h.includes('#contact?subject'));const p=structuredClone(pricing);p.MY.status='<script>bad</script>';assert.ok(!renderPricing(p,'#contact').includes('<script>bad'));});

test('public price refresh uses the configured app and identifies plans without exposing private account data',()=>{const html=renderPricing(pricing,'#contact','https://app.example.invalid');assert.match(html,/data-pricing-api="https:\/\/app.example.invalid\/api\/plans\/public"/);assert.equal((html.match(/data-plan="starter"/g)||[]).length,2);assert.equal((html.match(/data-plan="essentials"/g)||[]).length,2);assert.equal((html.match(/data-plan="pro"/g)||[]).length,2);});

test('regional annual prices equal ten monthly payments',()=>{for(const region of ['IN','MY'])for(const tier of ['starter','essentials','pro'])assert.equal(pricing[region].annual[tier],pricing[region].monthly[tier]*10);assert.equal(pricing.MY.monthly.starter,97);assert.equal(pricing.MY.monthly.essentials,197);assert.equal(pricing.MY.monthly.pro,367);assert.equal(pricing.MY.annual.starter,970);assert.equal(pricing.MY.annual.essentials,1970);assert.equal(pricing.MY.annual.pro,3670);assert.equal(pricing.IN.monthly.starter,699);assert.equal(pricing.IN.monthly.essentials,1699);assert.equal(pricing.IN.monthly.pro,2699);});
test('yearly copy says 12 for the price of 10 (two months free)',()=>{const h=renderPricing(pricing,'#contact');assert.match(h,/pricing-cycle-note/);assert.match(h,/12 months for the price of 10 \(two months free\)/);assert.match(h,/Yearly: 12 months for the price of 10/);assert.match(h,/paid once for the year/);});
test('four tiers: Essentials holds former Pro tools; Pro includes former yearly add-ons',()=>{const h=renderPricing(pricing,'#contact');assert.match(h,/Plans are Free, Starter, Essentials and Pro/);assert.match(h,/Essentials covers recipes, intake, bulk, TableTurn/);assert.match(h,/Pro includes those plus loyalty, campaigns, delivery, linked outlets, ads and food court by default/);assert.doesNotMatch(h,/Starter and Pro stay the plans/);assert.doesNotMatch(h,/not a fourth plan/);assert.match(h,/data-for-country="IN">₹490<\/span><span data-for-country="MY">RM49<\/span> a year/);assert.match(h,/optional yearly extras/);assert.match(h,/Printed receipts, kiosk, kitchen and token screen/);assert.match(h,/Pickup slots/);assert.doesNotMatch(h,/Table QR is on Starter and Pro/);assert.doesNotMatch(h,/₹49 \/ RM4\.90 a month/);});
test('Pro cards show Recommended and Essentials-gated modules match the app',()=>{const h=renderPricing(pricing,'#contact');assert.equal((h.match(/class="plan-flag"/g)||[]).length,2);assert.match(h,/>Recommended</);assert.match(h,/Recipes, batch prep and costing/);assert.match(h,/Unlimited devices/);assert.match(h,/Bulk and catering orders/);assert.match(h,/Day book, SST working sheet and Tally import/);assert.match(h,/Day book, GST working sheet and Tally import/);assert.match(h,/Supplier invoices and wastage/);assert.match(h,/Everything in Essentials/);assert.match(h,/Loyalty, campaigns, delivery pack, linked outlets, ads and food court included/);assert.doesNotMatch(h,/Starter adds bulk/);assert.doesNotMatch(h,/999 devices/);
  // Slim Starter must not market Essentials-only tools as included.
  const starters=[...h.matchAll(/<article data-plan="starter"[\s\S]*?<\/article>/g)].map(m=>m[0]);
  assert.equal(starters.length,2);
  for(const card of starters){
    assert.doesNotMatch(card,/Recipes, batch prep/);
    assert.doesNotMatch(card,/Bulk and catering/);
    assert.doesNotMatch(card,/Table bookings/);
    assert.doesNotMatch(card,/Day book/);
  }
  const essentials=[...h.matchAll(/<article data-plan="essentials"[\s\S]*?<\/article>/g)].map(m=>m[0]);
  assert.equal(essentials.length,2);
  for(const card of essentials){
    assert.match(card,/Recipes, batch prep/);
    assert.doesNotMatch(card,/Loyalty, campaigns/);
  }
});
test('live price refresh updates amounts only and does not rebuild feature lists from catalog modules',()=>{
  const js=fs.readFileSync(new URL('../src/assets/pricing.js',import.meta.url),'utf8');
  assert.match(js,/data-price-monthly/);
  assert.match(js,/plan\.label/);
  assert.match(js,/\['starter','essentials','pro'\]/);
  assert.match(js,/updated===3/);
  assert.doesNotMatch(js,/replaceChildren/);
  assert.doesNotMatch(js,/deviceLimit\+' devices'/);
  assert.doesNotMatch(js,/Object\.values\(plan\.modules\)/);
  // API refresh must not wipe SSR MyInvois / India disclaimer copy in .pricing-notice.
  assert.match(js,/Keep SSR legal\/onboarding copy/);
  assert.match(js,/notice\.textContent=data\.notes/);
  assert.doesNotMatch(js,/\.pricing-notice'\)\.textContent=data\.notes\+'/);
  assert.doesNotMatch(js,/SST/,'live refresh adds no tax wording');
});
test('pricing.js parses after notice-preservation refactor',async()=>{
  const {spawnSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const file=fileURLToPath(new URL('../src/assets/pricing.js',import.meta.url));
  const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr||r.stdout);
});
test('owner management from any browser is on Starter (Essentials and Pro say Everything in …)',()=>{const h=renderPricing(pricing,'#contact');const card=k=>h.split(`data-plan="${k}"`)[1].split('</article>')[0];assert.match(card('starter'),/Owner management from any browser/);assert.doesNotMatch(card('essentials'),/Owner management from any browser/);assert.doesNotMatch(card('pro'),/Owner management from any browser/);assert.match(card('essentials'),/Everything in Starter/);assert.match(card('pro'),/Everything in Essentials/);assert.doesNotMatch(card('free'),/any browser/);});

test('each country panel shows only its own payment and tax words',()=>{const h=renderPricing(pricing,'#contact');
  const my=h.split('id="pricing-MY"')[1].split('id="pricing-IN"')[0]||h.split('id="pricing-MY"')[1];
  const inp=h.split('id="pricing-IN"')[1].split('id="pricing-MY"')[0];
  assert.match(my,/DuitNow QR once your payment provider is approved and connected/);assert.match(my,/SST working sheet/);
  assert.doesNotMatch(my,/UPI|GST/,'Malaysia panel must not show UPI or GST');
  assert.match(inp,/UPI once your payment gateway is connected/);assert.match(inp,/GST working sheet/);
  assert.doesNotMatch(inp,/DuitNow|SST working|MyInvois/,'India panel must not show DuitNow, SST or MyInvois');
  assert.doesNotMatch(h,/staff-star|Requested one-by-one|regional readiness|verified provider confirmation/,'plain words only');
});
