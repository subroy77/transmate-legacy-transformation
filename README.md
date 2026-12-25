# Transmate — Legacy Modernization Workbench

Transmate is a browser-first prototype for legacy-system discovery, modernization planning, and engineering-artifact generation.

## Prototype capabilities
- Ten workflow views: command centre, discovery, functional design, architecture, NFR planning, transformation, testing, release, artifacts, and traceability.
- Local source/document intake with heuristic discovery.
- Candidate requirements and business-rule extraction. Findings are explicitly marked as inferred/draft and require review.
- Twenty engineering artifact templates, including BRD, FRS, HLD, LLD, API/integration specifications, data migration specification, NFR, test plan and test cases, traceability matrix, AS-IS/TO-BE architecture, deployment diagrams, cutover and operations documents.
- Editable Mermaid diagrams and Markdown, Mermaid, CSV and JSON exports.
- Browser-local persistence.

## Quick start
Extract `release/transmate-prototype-0.1.0.tar.xz`:

```bash
mkdir transmate
tar -xJf transmate-prototype-0.1.0.tar.xz -C transmate
cd transmate
python3 -m http.server 8000
```

Open http://localhost:8000.

## Validation
Run from the extracted project directory:

```bash
node --check app.js
node tests/verify.mjs
node tests/runtime-smoke.mjs
```

## Architecture and scope
See `docs/PRODUCT_SCOPE.md` and `docs/TECHNICAL_DESIGN.md` in the release archive.

This is a local-first prototype. It does not yet provide compiler-grade source analysis, autonomous code transformation, live LLM specialist-agent execution, isolated build/test execution, authentication, server-side project storage, or GitHub pull-request automation. Generated discovery findings and documents are draft engineering artifacts, not approved business facts.
