# Transmate — Technical Design Baseline

## 1. Prototype architecture

The current prototype is intentionally a no-build static web application:

- `index.html` provides the workspace shell and stage views.
- `styles.css` provides responsive dashboard styling.
- `app.js` handles local intake, rule-based analysis, artifact templates, rendering and downloads.
- `localStorage` persists the workspace under `transmate.workspace.v1`.

No network API calls or remote model inference are made by application code. The Google Fonts stylesheet is an optional presentation dependency; the app falls back to local system fonts when unavailable.

## 2. Future production architecture (candidate)

```mermaid
flowchart TB
  UI[React / TypeScript workspace] --> API[API gateway and project service]
  API --> ORCH[Workflow orchestrator]
  API --> META[(Project metadata and artifact store)]
  ORCH --> INGEST[Secure source ingestion]
  INGEST --> PARSE[Language parser and symbol index]
  PARSE --> KNOW[Canonical modernization knowledge model]
  KNOW --> DISC[Discovery and business rule skills]
  KNOW --> DESIGN[Architecture and requirements skills]
  KNOW --> PLAN[Transformation planning]
  PLAN --> EXEC[Sandboxed transformation workers]
  EXEC --> QA[Build, test, security and equivalence workers]
  QA --> GIT[Git branch / pull request adapter]
  DISC --> DOC[Artifact intelligence service]
  DESIGN --> DOC
  QA --> DOC
  GIT --> DOC
  DOC --> META
```

## 3. Major services

- **Project service:** tenant, workspace, repository, branch and lifecycle metadata.
- **Ingestion service:** provider connectors, archive scanning, file classification, secret detection, malware controls and immutable source snapshots.
- **Language intelligence:** Tree-sitter and language-native parsers, symbol resolution, control-flow/data-flow indexes and dependency graph extraction.
- **Knowledge model:** requirements, business rules, components, symbols, interfaces, data entities, decisions, risks, tests, transformations and evidence links.
- **Workflow service:** durable workflow state, typed inputs/outputs, retries, idempotency, event correlation and human approval checkpoints.
- **Transformation workers:** isolated, resource-constrained workspaces; deterministic recipes; patch generation; source maps and change logs.
- **Verification workers:** builds, unit/integration/E2E tests, static analysis, software composition analysis, performance and behavioural equivalence.
- **Artifact service:** template-based documents, diagrams, exports, versions, review state, stale-document analysis and provenance.
- **Delivery adapters:** Git branch/PR operations and CI integration, never direct unreviewed writes to protected branches.

## 4. Canonical knowledge model (initial entities)

`Project`, `SourceSnapshot`, `SourceFile`, `Symbol`, `Component`, `Interface`, `DataEntity`, `BusinessCapability`, `BusinessRule`, `Requirement`, `NFR`, `ArchitectureDecision`, `Risk`, `TransformationPlan`, `TransformationChange`, `TestCase`, `TestRun`, `Artifact`, `Evidence`, `Approval`.

Important relationship examples:

- `BusinessRule DERIVED_FROM SourceEvidence`
- `Requirement REALIZES BusinessCapability`
- `Component IMPLEMENTS Requirement`
- `TransformationChange MODIFIES SourceSymbol`
- `TestCase VALIDATES Requirement`
- `Artifact DOCUMENTS KnowledgeEntity`
- `Evidence SUPPORTS Claim`
- `Approval APPROVES ArtifactVersion or TransformationChangeSet`

## 5. Technical controls

- Deterministic workflow orchestration and typed contracts; MCP is a tool interoperability layer, not the workflow engine.
- Strong tenant/project isolation and least-privilege connectors.
- Secret scanning and sensitive-data controls before model or external tool access.
- Sandbox every code execution with network, filesystem, process and resource restrictions.
- Reproducible worker images and pinned toolchain versions.
- Signed artifact provenance and immutable audit records.
- Explicit confidence and evidence class for inferred requirements and architecture.
- Human authorization before PR creation/merge or production release.

## 6. Technology candidates

- Web: React + TypeScript.
- API and workflow services: Python + FastAPI; durable workflow engine / LangGraph for specialist workflows where appropriate.
- Parsing: Tree-sitter plus language-specific build and compiler tooling.
- Java modernization: OpenRewrite recipes and Java build tooling.
- Graph/index: PostgreSQL as system of record, with graph/index capabilities chosen after scale and query patterns are measured; vector retrieval only where semantic search adds value.
- Model providers: adapter interface for approved OpenAI, Anthropic and Google model endpoints.
- Execution: ephemeral sandbox workers / containers with strict policy enforcement.
- Observability: OpenTelemetry traces, structured event logs and audit records.

## 7. Prototype caveats

The 0.1.0 app uses regular-expression heuristics and document templates. It does not implement the future architecture above, and its diagrams are conceptual rather than discovered deployment facts.
