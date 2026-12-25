# Transmate — Product Scope and Prototype Definition

## Product statement

Transmate is an evidence-led legacy modernization engineering platform. It aims to take an existing software estate through discovery, functional recovery, target design, incremental transformation, verification and governed delivery while producing a traceable engineering artifact set throughout the lifecycle.

## Target users

- Enterprise and solution architects
- Legacy modernization programme leads
- Business analysts and domain SMEs
- Application and platform engineers
- QA, test automation and performance engineers
- Security, operations and release teams

## Core product engines

1. **Legacy Intelligence Engine:** source ingestion, technology identification, component and dependency analysis, data lineage, runtime discovery, business-rule recovery and risk assessment.
2. **Modernization Engineering Engine:** strategy selection, target design, deterministic transformation recipes, AI-assisted change proposals, sandboxed builds and tests, behavioural comparison and controlled delivery.
3. **Engineering Artifact Intelligence:** document/diagram generation, source-to-requirement traceability, cross-artifact consistency, versioning, approvals and change-impact regeneration.

## Lifecycle and key outputs

| Lifecycle stage | Primary outputs |
|---|---|
| Discovery | Source inventory, technology assessment, AS-IS architecture, interface inventory, data inventory, dependency maps, technical debt and risk report |
| Functional recovery | BRD, FRS, business-rule catalogue, use cases, process flows, data dictionary, capability map, user stories and acceptance criteria |
| Target design | SAD, HLD, LLD, TO-BE diagrams, sequence/activity/data-flow diagrams, API contracts, database design, security architecture and ADRs |
| NFR and planning | NFR specification, performance/reliability/security requirements, sizing, modernization strategy, WBS, epics, stories and roadmap |
| Transformation | Source-to-target mappings, implementation design, generated code, migration scripts, change log, code review and updated design docs |
| Verification | Test strategy, test plan, unit/integration/system/E2E/regression/performance/security tests, RTM, execution reports and equivalence evidence |
| Release and operations | Deployment diagrams, CI/CD documentation, environment specs, cutover/rollback plan, reconciliation, runbooks, monitoring, DR, release notes and sign-offs |

## Prototype scope (0.1.0)

A static browser app demonstrates the journey and generates local draft artifacts from uploaded text source. The sample workspace contains synthetic Java/JSP, COBOL, SQL and configuration snippets. User uploads replace or extend this sample. The app uses localStorage to retain its current workspace.

## Explicitly out of scope for 0.1.0

- Real multi-agent orchestration or LLM reasoning
- Full language parser / AST / call graph / data-flow analysis
- Production-grade business rule extraction
- Actual source code conversion or autonomous refactoring
- Compiler, build, container or test execution
- Git provider integrations, PR creation or CI execution
- PDF/DOCX ingestion, ZIP extraction or binary analysis
- Authentication, authorization, multi-user tenancy, backend persistence or cloud deployment
- Production security controls for customer source code

## Trust model

All generated inferences are marked as candidates or drafts. The product must preserve provenance and distinguish verified evidence, model/heuristic inference, assumptions and unresolved questions. No generated artifact becomes approved by virtue of being generated.

## Product success measures for later phases

- Percentage of source elements with stable identity and provenance
- Business-rule precision confirmed by domain SMEs
- Requirements-to-code-to-test traceability completeness
- Transformation success and rollback rates by recipe
- Build and regression pass rate
- Functional equivalence coverage and accepted difference count
- Artifact consistency and stale-document detection rate
- Human review time and approval outcomes
