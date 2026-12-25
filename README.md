# Transmate — Legacy Modernization Workbench

Transmate is a local-first, browser-based prototype for evidence-led legacy system discovery, modernization planning and engineering artifact generation.

## Prototype capabilities

- **Source intake:** Upload text-based source and configuration files (Java/J2EE, JSP, COBOL, JCL, SQL, .NET, Python, JavaScript/TypeScript, XML, YAML, Markdown and related formats). Files are read locally in the browser.
- **Discovery:** Deterministic pattern-based technology fingerprinting, component-name extraction, SQL object detection, candidate business-rule signals and preliminary risk indicators.
- **Functional recovery:** Candidate business rules, functional requirements and capability map.
- **Architecture studio:** Conceptual AS-IS and proposed TO-BE logical architecture views, with editable Mermaid diagram source export.
- **NFR and planning:** Quality-attribute register, candidate modernization strategy, and delivery waves.
- **Transformation planning:** Candidate engineering backlog, source-to-target mapping examples and execution guardrails.
- **Verification:** Draft functional test cases, verification layers and requirements-to-test traceability ideas.
- **Release planning:** Conceptual deployment topology, release checklist, cutover and operations artifact templates.
- **Artifact library:** Generates Markdown, Mermaid, CSV and JSON deliverables; inspect and download an individual artifact or combined Markdown pack.
- **Local persistence:** Workspace state is stored in browser `localStorage` under `transmate.workspace.v1`.

## Run locally

No build step or package installation is needed.

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Run the prototype checks with Node.js (no third-party packages required):

```bash
node tests/verify.mjs
node tests/runtime-smoke.mjs
```

You can also open `index.html` directly in a modern browser, although clipboard permissions and local file behavior may vary by browser.

## Supported intake formats

`.java`, `.jsp`, `.jspx`, `.xml`, `.properties`, `.sql`, `.cbl`, `.cob`, `.cpy`, `.jcl`, `.md`, `.txt`, `.json`, `.yaml`, `.yml`, `.py`, `.cs`, `.vb`, `.js`, `.ts`, `.html`, `.sh`, `.cfg`, `.ini`.

The prototype enforces a 5 MB per-file limit and an aggregate extracted-text limit of 650,000 characters. ZIP archives are not unpacked; extract files before upload. PDF and DOCX parsing are not included in this prototype.

## Important boundaries

This is an interactive product prototype, not a production modernization engine.

- Discovery is heuristic and transparent. It is **not** compiler-grade parsing, full symbol resolution, a complete call graph, data-flow analysis or runtime observation.
- Candidate rules, requirements, architecture, NFRs and test cases are drafts. Human review and domain-owner approval are required.
- The proposed target architecture is illustrative; runtime topology, integration contracts, volumes, security constraints and NFR thresholds must be established with the system owner.
- No LLM/API calls, code rewriting, build execution, test execution, GitHub integration, branch/PR workflow, authentication, multi-user tenancy or server-side storage are connected.
- Files stay in the browser for the local prototype. Browser localStorage is not a secure repository for sensitive production source code; use synthetic or non-sensitive samples only.
- Generated documents must not be represented as verified specifications until their evidence and approvals are complete.

## Project structure

```text
transmate/
├── index.html
├── styles.css
├── app.js
├── README.md
├── .gitignore
├── docs/
│   ├── PRODUCT_SCOPE.md
│   └── TECHNICAL_DESIGN.md
└── tests/
    └── verify.mjs
```

## Roadmap beyond prototype

1. Repository connectors and secure server-side project storage.
2. Language-specific parsers and symbol/dependency indexes (Tree-sitter plus language-native analyzers).
3. Canonical modernization knowledge model with source/symbol/line provenance and versioning.
4. Specialist skills and deterministic transformation recipes.
5. Sandboxed build, test, static-analysis and behavioural-equivalence execution.
6. Human-approved Git branch / pull-request delivery and CI integration.
7. Template-governed document generation, cross-artifact change impact and approval workflows.

## License

Prototype source is provided for evaluation and further development. Add a project license before external distribution.


## Cloudflare demo deployment

The demo is packaged as **Cloudflare Workers Static Assets**. Wrangler serves only the three files under `public/`; the source documentation, tests and repository metadata remain outside the deployed asset directory.

To enable deployment from GitHub:

1. In the repository, open **Settings → Environments → production** (create the environment if needed).
2. Add these environment secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Do not commit either value to the repository.
3. Open **Actions → Deploy Transmate to Cloudflare Workers → Run workflow** and select `main`.
4. After a successful run, use the `workers.dev` URL printed in the deployment log. Changes to files under `public/` will trigger subsequent deployments.

The workflow uses Wrangler 4 and the Worker name `transmate-legacy-transformation`. No build command or application package installation is needed.
