import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

for (const file of ['index.html','styles.css','app.js','README.md','docs/PRODUCT_SCOPE.md','docs/TECHNICAL_DESIGN.md']) {
  assert.ok(fs.existsSync(path.join(root,file)), `Missing required file: ${file}`);
}
for (const view of ['overview','intake','functional','architecture','nfr','transformation','testing','release','artifacts','traceability']) {
  assert.ok(html.includes(`id="view-${view}"`), `Missing view ${view}`);
}
for (const feature of ['analyseFiles','buildArtifacts','buildTests','mermaidCurrent','mermaidTarget','downloadArtifact','exportPack','handleFiles']) {
  assert.ok(js.includes(feature), `Missing core workflow function ${feature}`);
}
for (const artifact of ['Legacy System Discovery & Assessment','Business Rules Catalogue','Functional Requirements Specification','Current-State Architecture (AS-IS)','Solution Architecture & High-Level Design','Non-Functional Requirements Specification','Modernization Strategy & Delivery Roadmap','Test Strategy & Candidate Test Cases','Deployment Architecture Diagram','Requirements Traceability Matrix','Release, Cutover & Operations Readiness','Business Requirements Document (BRD)','Low-Level Design (LLD) — Draft Baseline','API & Integration Specification — Draft','Data Model & Migration Specification','Test Plan & Verification Matrix','Deployment & Environment Specification']) {
  assert.ok(js.includes(artifact), `Missing generated artifact: ${artifact}`);
}
assert.equal((js.match(/id:'DOC-\d+'/g) || []).length, 20, 'Expected 20 generated artifact templates');
assert.ok(js.includes('load-sample-button'), 'Sample workspace restore control missing');
assert.ok(js.includes('MAX_FILE_BYTES'), 'File size guard missing');
assert.ok(js.includes('MAX_TOTAL_CHARS'), 'Aggregate text guard missing');
assert.ok(js.includes('transmate.workspace.v1'), 'Workspace persistence key missing');
assert.ok(js.includes('Candidate') && js.includes('human'), 'Draft / human validation language missing');
assert.ok(!js.includes('fetch('), 'Prototype should not make remote API calls');
assert.ok(!js.includes('eval('), 'Dynamic eval must not be used');
assert.ok(css.includes('@media'), 'Responsive layout rules missing');
assert.ok(readme.includes('not a production modernization engine'), 'Prototype limits not documented');

console.log('Transmate verification passed.');
console.log(`Checked ${10} workspace views, core workflows, artifact templates, local limits, persistence, prototype boundaries and responsive styling.`);
