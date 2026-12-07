import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {renderPricing} from '../pricing.mjs';

const pricing=JSON.parse(fs.readFileSync(new URL('../site.config.json',import.meta.url))).pricing;
const script=fs.readFileSync(new URL('../src/assets/pricing.js',import.meta.url),'utf8');
const TIERS=['free','starter','essentials','pro'];
const API_NOTES='Current public list prices.';

class El{
  constructor(tag,attrs={},text=''){this.tag=tag;this.attrs={...attrs};this.textContent=text;this.hidden=false;this.tabIndex=0;this.children=[];this.dataset={}}
  add(...kids){this.children.push(...kids);return this}
  getAttribute(k){return this.attrs[k]??null}
  setAttribute(k,v){this.attrs[k]=String(v)}
  addEventListener(){}
  focus(){}
  matches(sel){
    let m=sel.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    if(m)return m[2]===undefined?m[1] in this.attrs:this.attrs[m[1]]===m[2];
    if(sel.startsWith('.'))return (this.attrs.class||'').split(/\s+/).includes(sel.slice(1));
    return this.tag===sel;
  }
  querySelectorAll(sel){const out=[];const walk=el=>{for(const c of el.children){if(c.matches(sel))out.push(c);walk(c)}};walk(this);return out}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null}
}

// Build the stub page from the real SSR markup so the test compares against what pricing.mjs prints.
function ssrPage(){
  const html=renderPricing(pricing,'#contact','https://app.example.invalid');
  const root=new El('section',{id:'pricing',class:'band'});
  root.dataset.pricingApi='https://app.example.invalid/api/plans/public';
  for(const r of ['IN','MY'])root.add(new El('button',{'data-region':r,'aria-controls':'pricing-'+r}));
  for(const c of ['monthly','annual'])root.add(new El('button',{'data-cycle':c}));
  const ssr={};
  for(const region of ['IN','MY']){
    const body=html.split(`id="pricing-${region}"`)[1].split('</div><p class="pricing-small">')[0];
    const panel=new El('div',{id:'pricing-'+region,class:'pricing-panel'});
    const status=body.match(/<p class="pricing-status">([^<]*)<\/p>/)[1];
    panel.add(new El('p',{class:'pricing-status'},status));
    ssr[region]={status};
    for(const key of TIERS){
      const card=body.split(`data-plan="${key}"`)[1].split('</article>')[0];
      const name=card.match(/<h3>([^<]*)<\/h3>/)[1];
      const monthly=card.match(/<span data-price-monthly>([^<]*)<\/span>/)[1];
      const annual=card.match(/<span data-price-annual hidden>([^<]*)<\/span>/)[1];
      ssr[region][key]={name,monthly,annual};
      panel.add(new El('article',{'data-plan':key,class:'card plan'}).add(new El('h3',{},name),new El('span',{'data-price-monthly':''},monthly),new El('span',{'data-price-annual':''},annual)));
    }
    const notice=body.match(/<p class="pricing-notice">([^<]*)<\/p>/)[1];
    panel.add(new El('p',{class:'pricing-notice'},notice));
    ssr[region].notice=notice;
    root.add(panel);
  }
  const byId=id=>id==='pricing'?root:root.querySelector(`[id="${id}"]`);
  const document={getElementById:byId,documentElement:{dataset:{country:'MY'}},addEventListener(){}};
  return {root,document,ssr};
}

function liveFeed(overrides={}){
  const regions={};
  for(const region of ['IN','MY']){
    const p=pricing[region],plans={};
    for(const key of ['starter','essentials','pro'])plans[key]={label:key[0].toUpperCase()+key.slice(1),monthlyMinor:p.monthly[key]*100,annualMinor:p.annual[key]*100,deviceLimit:key==='starter'?5:999,modules:null};
    regions[region]={currency:p.currency,plans};
  }
  return {regions,notes:API_NOTES,...overrides};
}

async function run(fetchImpl){
  const page=ssrPage();
  const calls=[];
  const fetch=(url,opts)=>{calls.push({url,opts});return fetchImpl()};
  vm.runInContext(script,vm.createContext({document:page.document,window:{},fetch,AbortSignal:{timeout:()=>undefined}}));
  for(let i=0;i<6;i++)await new Promise(r=>setImmediate(r));
  const panel=r=>page.document.getElementById('pricing-'+r);
  const card=(r,k)=>panel(r).querySelector(`[data-plan="${k}"]`);
  const shown=(r,k)=>({name:card(r,k).querySelector('h3').textContent,monthly:card(r,k).querySelector('[data-price-monthly]').textContent,annual:card(r,k).querySelector('[data-price-annual]').textContent});
  return {...page,calls,shown,status:r=>panel(r).querySelector('.pricing-status').textContent,notice:r=>panel(r).querySelector('.pricing-notice').textContent};
}
const ok=data=>()=>Promise.resolve({ok:true,json:()=>Promise.resolve(data)});

test('all three plans from the live feed render exactly like the SSR prices',async()=>{
  const page=await run(ok(liveFeed()));
  assert.equal(page.calls.length,1);
  assert.equal(page.calls[0].url,'https://app.example.invalid/api/plans/public');
  assert.equal(page.calls[0].opts.credentials,'omit');
  for(const region of ['IN','MY']){
    for(const key of TIERS)assert.deepEqual(page.shown(region,key),page.ssr[region][key],`${region} ${key} matches SSR`);
    assert.equal(page.status(region),'Current list prices');
    assert.equal(page.notice(region),API_NOTES+' '+page.ssr[region].notice,'API notes prepended; SSR notice kept');
  }
  assert.deepEqual(page.shown('MY','pro'),{name:'Pro',monthly:'RM\u00a0367',annual:'RM\u00a03,670'});
  assert.deepEqual(page.shown('MY','essentials'),{name:'Essentials',monthly:'RM\u00a0197',annual:'RM\u00a01,970'});
  assert.deepEqual(page.shown('IN','starter'),{name:'Starter',monthly:'₹699',annual:'₹6,990'});
  assert.deepEqual(page.shown('IN','pro'),{name:'Pro',monthly:'₹2,699',annual:'₹26,990'});
  for(const region of ['IN','MY'])for(const key of TIERS){const s=page.shown(region,key);assert.doesNotMatch(s.monthly+s.annual,/\.00/,'no decimals on whole amounts')}
});

test('changed live amounts replace the SSR amounts; non-whole amounts keep their sen',async()=>{
  const feed=liveFeed();feed.regions.MY.plans.pro.monthlyMinor=39900;feed.regions.MY.plans.pro.annualMinor=399000;feed.regions.MY.plans.starter.monthlyMinor=9750;
  const page=await run(ok(feed));
  assert.deepEqual(page.shown('MY','pro'),{name:'Pro',monthly:'RM\u00a0399',annual:'RM\u00a03,990'});
  assert.equal(page.shown('MY','starter').monthly,'RM\u00a097.50');
  assert.equal(page.shown('MY','starter').annual,'RM\u00a0970');
});

test('a plan missing from the feed shows On request and the status says other plans need a quote',async()=>{
  const feed=liveFeed();delete feed.regions.MY.plans.essentials;
  const page=await run(ok(feed));
  assert.equal(page.shown('MY','essentials').monthly,'On request');
  assert.equal(page.shown('MY','essentials').annual,'On request');
  assert.deepEqual(page.shown('MY','pro'),page.ssr.MY.pro);
  assert.equal(page.status('MY'),'Published prices shown where available; other plans need a quote.');
  assert.equal(page.status('IN'),'Current list prices','other country unaffected');
  assert.deepEqual(page.shown('MY','free'),page.ssr.MY.free,'Free card is never touched');
});

test('bad amounts keep the SSR list price and never show a negative or broken price',async()=>{
  for(const bad of [-1,-36700,1.5,'36700',null,undefined,Number.MAX_SAFE_INTEGER+2,NaN]){
    const feed=liveFeed();feed.regions.MY.plans.pro.monthlyMinor=bad;feed.regions.IN.plans.starter.annualMinor=bad;
    const page=await run(ok(feed));
    assert.deepEqual(page.shown('MY','pro'),page.ssr.MY.pro,`MY pro keeps SSR for ${String(bad)}`);
    assert.deepEqual(page.shown('IN','starter'),page.ssr.IN.starter,`IN starter keeps SSR for ${String(bad)}`);
    assert.notEqual(page.status('MY'),'Current list prices');
    assert.notEqual(page.status('IN'),'Current list prices');
    assert.deepEqual(page.shown('MY','essentials'),page.ssr.MY.essentials,'valid plans still refresh');
  }
});

test('a feed whose currency does not match the country is ignored for that country',async()=>{
  const feed=liveFeed();feed.regions.MY.currency='INR';feed.regions.MY.plans.pro.monthlyMinor=1;
  const page=await run(ok(feed));
  for(const key of TIERS)assert.deepEqual(page.shown('MY',key),page.ssr.MY[key]);
  assert.equal(page.status('MY'),page.ssr.MY.status);
  assert.equal(page.notice('MY'),page.ssr.MY.notice);
  assert.equal(page.status('IN'),'Current list prices');
});

test('a blank or non-text plan label keeps the SSR plan name',async()=>{
  const feed=liveFeed();feed.regions.MY.plans.pro.label='  ';feed.regions.IN.plans.pro.label=42;
  const page=await run(ok(feed));
  assert.equal(page.shown('MY','pro').name,'Pro');
  assert.equal(page.shown('IN','pro').name,'Pro');
});

test('a failed fetch keeps every SSR price and asks the visitor for a quote',async()=>{
  for(const [why,impl] of [
    ['HTTP 500',()=>Promise.resolve({ok:false,status:500,json:()=>Promise.resolve({})})],
    ['network error',()=>Promise.reject(new TypeError('Failed to fetch'))],
    ['bad JSON',()=>Promise.resolve({ok:true,json:()=>Promise.reject(new SyntaxError('Unexpected token'))})],
  ]){
    const page=await run(impl);
    for(const region of ['IN','MY']){
      for(const key of TIERS)assert.deepEqual(page.shown(region,key),page.ssr[region][key],`${why}: ${region} ${key}`);
      assert.equal(page.status(region),page.ssr[region].status+' · ask us for a current quote',why);
      assert.equal(page.notice(region),page.ssr[region].notice,why);
    }
  }
});

test('an empty feed leaves the SSR page as it was',async()=>{
  const page=await run(ok({}));
  for(const region of ['IN','MY']){
    for(const key of TIERS)assert.deepEqual(page.shown(region,key),page.ssr[region][key]);
    assert.equal(page.status(region),page.ssr[region].status);
  }
});
