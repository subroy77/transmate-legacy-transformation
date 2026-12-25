import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const store = new Map();
class FakeNode {
  constructor(id='') { this.id=id; this.dataset={}; this.listeners={}; this.className=''; this.textContent=''; this.innerHTML=''; this.disabled=false; this.value=''; this.classList={add(){},remove(){},toggle(){}}; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  append() {}
  remove() {}
  click() { for (const fn of this.listeners.click || []) fn({target:this,preventDefault(){}}); }
  closest() { return null; }
}
const nodes = new Map();
const getNode = id => { if (!nodes.has(id)) nodes.set(id,new FakeNode(id)); return nodes.get(id); };
const views = ['overview','intake','functional','architecture','nfr','transformation','testing','release','artifacts','traceability'].map(view => { const n=new FakeNode(); n.dataset.view=view; return n; });
const filters = ['all','functional','architecture','quality','delivery'].map(filter => { const n=new FakeNode(); n.dataset.filter=filter; return n; });
const document = {
  querySelector(selector) { const id=selector.startsWith('#')?selector.slice(1):selector; return getNode(id); },
  querySelectorAll(selector) { if (selector==='.nav-item[data-view]') return views; if (selector==='.view') return views.map(v=>getNode(`view-${v.dataset.view}`)); if (selector==='.filter-tab') return filters; return []; },
  createElement(tag) { return new FakeNode(tag); },
  body: {append() {}}
};
const localStorage = {getItem(k){return store.get(k)||null;},setItem(k,v){store.set(k,v);}};
const window = {scrollTo(){}};
const context = vm.createContext({document,localStorage,window,console,Blob,URL,Date,Map,Set,JSON,Math,String,Number,Object,Array,RegExp,Promise,structuredClone,setTimeout,clearTimeout,navigator:{}});
vm.runInContext(source, context, {filename:'app.js'});
getNode('generate-artifact-pack').click();
const saved = JSON.parse(store.get('transmate.workspace.v1'));
assert.equal(saved.artifacts.length,20,'Full artifact pack should contain 20 artifacts');
for (const name of ['Business Requirements Document (BRD)','Functional Requirements Specification','Low-Level Design (LLD) — Draft Baseline','Non-Functional Requirements Specification','Test Plan & Verification Matrix','Deployment Architecture Diagram','Requirements Traceability Matrix']) {
  assert.ok(saved.artifacts.some(a=>a.name===name),`Generated artifact missing: ${name}`);
}
const manifest = JSON.parse(saved.artifacts.find(a=>a.id==='DOC-014').content);
assert.equal(manifest.artifacts.length,19,'Evidence manifest should list the other 19 artifacts');
const previousVersions = Object.fromEntries(saved.artifacts.map(a=>[a.id,a.version]));
getNode('generate-functional').click();
const refreshed = JSON.parse(store.get('transmate.workspace.v1'));
assert.equal(refreshed.artifacts.length,20,'Category regeneration should preserve other artifact categories');
assert.ok(refreshed.artifacts.find(a=>a.id==='DOC-002').version>previousVersions['DOC-002'],'Selected category artifact version should increment');
assert.equal(refreshed.artifacts.find(a=>a.id==='DOC-007').version,previousVersions['DOC-007'],'Unselected category artifact version should remain unchanged');
console.log('Transmate runtime smoke test passed: startup, demo discovery, 20 artifact generation, manifest integrity and category-specific regeneration.');
