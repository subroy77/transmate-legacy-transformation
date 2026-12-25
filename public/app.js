/* Transmate prototype 0.1.0
 * Local-first demonstration. Source analysis is heuristic; no remote AI or code execution.
 */
(() => {
  'use strict';
  const STORAGE_KEY = 'transmate.workspace.v1';
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_TOTAL_CHARS = 650000;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const now = () => new Date().toLocaleString(undefined, {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const escapeHtml = (value='') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmtBytes = bytes => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes/1024).toFixed(1)} KB` : `${(bytes/1048576).toFixed(2)} MB`;
  const fileExt = name => (name.split('.').pop() || 'txt').toLowerCase();
  const supportedExt = new Set(['java','jsp','jspx','xml','properties','sql','cbl','cob','cpy','jcl','md','txt','json','yaml','yml','py','cs','vb','js','ts','html','sh','cfg','ini']);
  const demoFiles = [
    {name:'OrderProcessor.java', path:'src/main/java/com/northstar/order/OrderProcessor.java', language:'Java', content:`package com.northstar.order;\nimport java.math.BigDecimal;\nimport java.sql.Connection;\nimport javax.servlet.http.HttpServletRequest;\n\npublic class OrderProcessor {\n  public OrderResult submit(Order order, Customer customer) {\n    if (order == null || order.getItems().isEmpty()) {\n      throw new IllegalArgumentException("Order must contain items");\n    }\n    BigDecimal total = calculateTotal(order);\n    if (customer.getCreditLimit().compareTo(total) < 0) {\n      return OrderResult.rejected("CREDIT_LIMIT_EXCEEDED");\n    }\n    if (order.getStatus().equals("NEW")) {\n      order.setStatus("ACCEPTED");\n    }\n    return persistOrder(order, total);\n  }\n}`},
    {name:'OrderDao.java', path:'src/main/java/com/northstar/order/OrderDao.java', language:'Java', content:`package com.northstar.order;\nimport java.sql.Connection;\nimport java.sql.PreparedStatement;\n\npublic class OrderDao {\n  public void save(Order order, Connection connection) throws Exception {\n    String sql = "INSERT INTO ORDERS (ORDER_ID, CUSTOMER_ID, STATUS, TOTAL_AMOUNT) VALUES (?, ?, ?, ?)";\n    PreparedStatement statement = connection.prepareStatement(sql);\n    statement.setString(1, order.getId());\n    statement.setString(2, order.getCustomerId());\n    statement.setString(3, order.getStatus());\n    statement.setBigDecimal(4, order.getTotal());\n    statement.executeUpdate();\n  }\n}`},
    {name:'CustomerService.java', path:'src/main/java/com/northstar/customer/CustomerService.java', language:'Java', content:`package com.northstar.customer;\nimport javax.ejb.Stateless;\nimport java.sql.Connection;\n\n@Stateless\npublic class CustomerService {\n  public Customer findCustomer(String customerId) {\n    // Retrieve customer and current credit limit from CUSTOMER_MASTER\n    return customerRepository.load(customerId);\n  }\n}`},
    {name:'OrderEntry.jsp', path:'src/main/webapp/OrderEntry.jsp', language:'JSP', content:`<%@ page import="com.northstar.order.OrderProcessor" %>\n<html><body>\n<form action="/submitOrder" method="post">\n  <input name="customerId" />\n  <input name="orderAmount" />\n  <button type="submit">Submit order</button>\n</form>\n</body></html>`},
    {name:'DAILYORD.cbl', path:'mainframe/DAILYORD.cbl', language:'COBOL', content:`IDENTIFICATION DIVISION.\nPROGRAM-ID. DAILYORD.\nDATA DIVISION.\nWORKING-STORAGE SECTION.\n01 WS-ORDER-STATUS PIC X(10).\n01 WS-ORDER-TOTAL PIC 9(9)V99.\nPROCEDURE DIVISION.\n    IF WS-ORDER-TOTAL > 0\n       PERFORM VALIDATE-CREDIT\n       IF WS-ORDER-STATUS = 'APPROVED'\n          PERFORM WRITE-ORDER\n       ELSE\n          PERFORM REJECT-ORDER\n       END-IF\n    END-IF.\n    STOP RUN.`},
    {name:'schema.sql', path:'database/schema.sql', language:'SQL', content:`CREATE TABLE ORDERS (\n  ORDER_ID VARCHAR(30) PRIMARY KEY,\n  CUSTOMER_ID VARCHAR(30) NOT NULL,\n  STATUS VARCHAR(20) NOT NULL,\n  TOTAL_AMOUNT DECIMAL(12,2) NOT NULL,\n  CREATED_AT TIMESTAMP\n);\nCREATE TABLE CUSTOMER_MASTER (\n  CUSTOMER_ID VARCHAR(30) PRIMARY KEY,\n  CREDIT_LIMIT DECIMAL(12,2),\n  CUSTOMER_STATUS VARCHAR(12)\n);`},
    {name:'application.properties', path:'config/application.properties', language:'Properties', content:`app.name=Northstar Order Core\napp.environment=legacy\ndatabase.url=jdbc:legacydb://orders-db:5432/northstar\ndatabase.pool.max=20\nsecurity.session.timeout=30\n`}
  ];
  const initial = {
    projectName:'Northstar Commerce', projectId:'TM-001', files:demoFiles.map(f=>({...f, size:new Blob([f.content]).size, addedAt:Date.now()})),
    analysis:null, artifacts:[], activeArtifact:null, lastUpdated:new Date().toISOString(), lastRun:null
  };
  let state = loadState();
  let activeView = 'overview';
  let artifactFilter = 'all';

  function loadState(){
    try { const raw = localStorage.getItem(STORAGE_KEY); if(!raw) return structuredClone(initial); const parsed=JSON.parse(raw); return {...structuredClone(initial),...parsed, files:Array.isArray(parsed.files)?parsed.files:[]}; }
    catch { return structuredClone(initial); }
  }
  function saveState(){
    state.lastUpdated = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { toast('Workspace storage is full. Export artifacts and remove some large source files.', 'error'); }
    $('#last-updated').textContent = now();
  }
  function toast(message, type='success'){
    const node=document.createElement('div'); node.className=`toast ${type==='error'?'error':''}`; node.textContent=message; $('#toast-region').append(node); setTimeout(()=>node.remove(),3200);
  }
  function go(view){
    if(!$('#view-'+view)) return;
    activeView=view; $$('.view').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
    $$('.nav-item[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
    const labels={overview:['Command centre','Your modernization programme at a glance.'],intake:['Intake & discovery','Ingest source evidence and recover a first view of the system.'],functional:['Functional design','Candidate business requirements and functional specifications.'],architecture:['Architecture studio','Current-state discovery and target-state architecture design.'],nfr:['NFR & planning','Quality attributes, modernization decisions and roadmap.'],transformation:['Transformation','Controlled modernization backlog and engineering safeguards.'],testing:['Verification & testing','Trace requirements to test scenarios and behavioural proof.'],release:['Release & operations','Deployment, migration and production-readiness preparation.'],artifacts:['Artifact library','Versioned documents, diagrams and engineering deliverables.'],traceability:['Traceability','Connect source evidence, requirements, design and tests.']};
    const [title,sub]=labels[view]; $('#page-heading h1').textContent=title; $('#page-heading p').textContent=sub; $('#sidebar').classList.remove('open'); window.scrollTo({top:0,behavior:'smooth'});
    renderAll();
  }
  function getFilesText(){return state.files.map(f=>({file:f, text:f.content||''}));}
  function detectLanguage(file){const ext=fileExt(file.name); const map={java:'Java',jsp:'JSP',jspx:'JSP',xml:'XML',properties:'Properties',sql:'SQL',cbl:'COBOL',cob:'COBOL',cpy:'COBOL copybook',jcl:'JCL',py:'Python',cs:'C#',vb:'Visual Basic',js:'JavaScript',ts:'TypeScript',html:'HTML',yaml:'YAML',yml:'YAML',json:'JSON',md:'Markdown',sh:'Shell'};return file.language||map[ext]||'Text';}
  function analyseFiles(){
    const sources=getFilesText(); const combined=sources.map(x=>x.text).join('\n'); const lower=combined.toLowerCase();
    const counts={}; sources.forEach(({file})=>{const lang=detectLanguage(file);counts[lang]=(counts[lang]||0)+1;});
    const signals=[]; const addSignal=(label,detail,confidence='MEDIUM')=>signals.push({label,detail,confidence});
    const has=(...tokens)=>tokens.some(token=>lower.includes(token.toLowerCase()));
    if(has('javax.servlet','<%@ page','struts')) addSignal('Java web tier','Servlet/JSP or legacy Java web framework indicators detected.','HIGH');
    if(has('@ejb','javax.ejb','ejb')) addSignal('Enterprise Java components','EJB annotation or namespace indicators detected.','HIGH');
    if(has('java.sql','preparedstatement','jdbc:')) addSignal('JDBC data access','Direct JDBC or SQL access appears in source.','HIGH');
    if(has('identification division','program-id.','procedure division','perform ')) addSignal('COBOL batch logic','COBOL program structure and procedural operations detected.','HIGH');
    if(has('exec sql','cics','vsam','jcl')) addSignal('Mainframe integration','Mainframe language or runtime markers detected.','MEDIUM');
    if(has('springframework','@restcontroller','spring-boot')) addSignal('Spring ecosystem','Spring framework indicators detected.','HIGH');
    if(has('create table','insert into','select ')) addSignal('Relational persistence','SQL DDL/DML and relational table references detected.','HIGH');
    if(has('http://','https://','soap','rest')) addSignal('External interface indicators','HTTP, REST or SOAP references appear in uploaded material.','LOW');
    if(has('password','secret','api_key','apikey')) addSignal('Potential secret/configuration exposure','Sensitive configuration keywords detected; inspect values manually.','LOW');
    const fileRows=sources.map(({file,text})=>({name:file.name,path:file.path||file.name,language:detectLanguage(file),lines:text.split(/\r?\n/).length,chars:text.length}));
    const componentMap=new Map();
    const componentRegex=/(?:class|interface|enum|PROGRAM-ID\.)\s+([A-Za-z_$][\w$-]*)/g; let match;
    sources.forEach(({file,text})=>{const re=new RegExp(componentRegex.source,'gi');while((match=re.exec(text))!==null){componentMap.set(match[1],{name:match[1],file:file.name,language:detectLanguage(file)});}});
    const sqlTables=[...new Set((combined.match(/(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+([A-Z_][A-Z0-9_$]*)/gi)||[]).map(s=>s.replace(/^(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+/i,'')))].filter(t=>!['SET','VALUES'].includes(t.toUpperCase()));
    const rules=[]; const rulePatterns=[
      {re:/(?:credit.?limit|credit_limit)[^\n]{0,100}/ig,title:'Customer credit-limit validation',desc:'Order acceptance may be blocked when the customer credit limit is insufficient.'},
      {re:/(?:status)[^\n]{0,90}(?:accepted|approved|rejected|new)/ig,title:'Order state transition',desc:'Order status appears to move between new, accepted, approved or rejected states.'},
      {re:/(?:total|amount)[^\n]{0,90}(?:>|<|compareTo|calculate)/ig,title:'Order amount validation',desc:'Order total is evaluated or calculated before persistence or processing.'},
      {re:/(?:isEmpty|must contain|not null|null)/ig,title:'Mandatory order content validation',desc:'The workflow includes a guard against missing or empty order information.'},
      {re:/(?:perform\s+\w+|executeUpdate|insert into)/ig,title:'Order persistence / processing step',desc:'A procedural operation or database write is present in the processing path.'}
    ];
    const seenRules=new Set();
    for(const p of rulePatterns){const m=p.re.exec(combined);if(m&&!seenRules.has(p.title)){seenRules.add(p.title);const source=sources.find(x=>x.text.includes(m[0].trim().slice(0,Math.min(15,m[0].trim().length))))||sources[0];rules.push({id:`BR-${String(rules.length+1).padStart(3,'0')}`,title:p.title,description:p.desc,evidence:source?.file.name||'Uploaded source',confidence:'Candidate',excerpt:m[0].trim().slice(0,160)});}}
    if(rules.length===0&&sources.length) rules.push({id:'BR-001',title:'Business rule candidate requires review',description:'Source has been ingested but no domain rule could be reliably inferred by current heuristics.',evidence:sources[0].file.name,confidence:'Low',excerpt:'No robust pattern match'});
    const risks=[];
    if(has('javax.servlet','javax.ejb','<%@ page'))risks.push({title:'Legacy Java EE namespace / web technology',detail:'Assess migration to supported Jakarta/Spring alternatives and compatibility boundaries.',level:'Medium'});
    if(has('java.sql','preparedstatement','jdbc:'))risks.push({title:'Direct database coupling',detail:'Inspect transaction boundaries, connection management and persistence abstractions.',level:'Medium'});
    if(has('connection','commit','rollback')&&!has('transactional'))risks.push({title:'Transaction handling needs inspection',detail:'Confirm atomicity, error recovery and transaction ownership across modules.',level:'High'});
    if(has('password=','secret=','api_key='))risks.push({title:'Possible embedded secret',detail:'Review configuration values and move credentials to a managed secret store.',level:'High'});
    if(sources.some(x=>x.file.name.toLowerCase().endsWith('.jsp')))risks.push({title:'Presentation and business logic coupling',detail:'Inspect server-side view logic and define a target API / presentation boundary.',level:'Medium'});
    if(!risks.length)risks.push({title:'Architecture and runtime baseline incomplete',detail:'Runtime topology, operational controls and external integration inventory require stakeholder confirmation.',level:'Medium'});
    const frameworks=[]; if(has('javax.servlet','<%@ page'))frameworks.push('Servlet/JSP');if(has('javax.ejb','@ejb'))frameworks.push('EJB');if(has('springframework','spring-boot'))frameworks.push('Spring');if(has('java.sql','jdbc:'))frameworks.push('JDBC');if(has('program-id.','identification division'))frameworks.push('COBOL batch');if(has('create table','insert into'))frameworks.push('Relational SQL');if(!frameworks.length)frameworks.push('Undetermined');
    const recommendations=[]; if(frameworks.includes('Servlet/JSP')||frameworks.includes('EJB'))recommendations.push('Inventory servlet mappings, session state, EJB boundaries and transaction semantics before framework migration.');if(frameworks.includes('COBOL batch'))recommendations.push('Recover copybook structures, job schedules, file layouts and batch restart/reconciliation rules.');if(frameworks.includes('JDBC'))recommendations.push('Map SQL statements to business operations and document transaction boundaries.');recommendations.push('Create executable characterization tests before changing business logic.');
    return {createdAt:new Date().toISOString(),fileCount:sources.length,lines:fileRows.reduce((n,f)=>n+f.lines,0),languages:counts,frameworks,signals,fileRows,components:[...componentMap.values()],tables:sqlTables,rules,risks,recommendations,systemName:state.projectName,sourceChars:combined.length};
  }
  function ensureAnalysis(){if(!state.analysis)state.analysis=analyseFiles();return state.analysis;}
  function buildRequirements(){const a=ensureAnalysis();return a.rules.map((r,i)=>({id:`FR-${String(i+1).padStart(3,'0')}`,title:r.title,statement:r.description,evidence:r.evidence,confidence:r.confidence,ruleId:r.id}));}
  function buildTests(){const reqs=buildRequirements();const tests=[];reqs.forEach((r,i)=>{tests.push({id:`TC-F-${String(tests.length+1).padStart(3,'0')}`,scenario:`Verify ${r.title.toLowerCase()} — valid path`,expected:'The system follows the approved business rule and returns the expected business outcome.',requirement:r.id,priority:'High'});tests.push({id:`TC-F-${String(tests.length+1).padStart(3,'0')}`,scenario:`Verify ${r.title.toLowerCase()} — boundary / negative path`,expected:'Invalid or boundary input is handled consistently with the approved rule and produces an auditable result.',requirement:r.id,priority:'High'});});
    tests.push({id:`TC-N-${String(tests.length+1).padStart(3,'0')}`,scenario:'Verify transaction rollback after persistence failure',expected:'No partial order state is committed; retry and reconciliation behaviour matches the approved design.',requirement:'NFR-REL-001',priority:'High'});
    tests.push({id:`TC-N-${String(tests.length+1).padStart(3,'0')}`,scenario:'Verify authorization on order operations',expected:'Only authorized actors can submit, amend or review orders.',requirement:'NFR-SEC-001',priority:'High'});return tests;}
  function mermaidCurrent(){const a=ensureAnalysis();const nodes=a.components.slice(0,6).map((c,i)=>`  C${i}["${c.name}<br/>${c.language}"]`).join('\n');const appNodes=a.components.length?nodes:'  C1["Detected application sources"]';const db=a.tables.slice(0,4).map((t,i)=>`  D${i}[("${t}")]`).join('\n')||'  D0[("Relational database")]';return `flowchart LR\n  U["Web / Batch entry"] --> A["Application workflow"]\n${appNodes}\n  A --> C0\n${db}\n  C0 --> D0\n  B["Batch processing"] -. "schedule / file exchange to validate" .-> A\n  X["External systems — inventory pending"] -.-> A\n  classDef app fill:#edf3ff,stroke:#7b9be0,color:#36517c\n  classDef data fill:#fff5e5,stroke:#d3a45b,color:#84612d\n  class C1 app\n  class D0 data`;
  }
  function mermaidTarget(){return `flowchart TB\n  UI["Web experience / API clients"] --> GW["API gateway and identity boundary"]\n  GW --> ORD["Order domain service"]\n  GW --> CUS["Customer domain service"]\n  ORD --> EVT["Event / batch integration adapters"]\n  CUS --> DATA[("Managed relational data store")]\n  ORD --> DATA\n  EVT --> EXT["External / mainframe boundary"]\n  OBS["Observability and platform controls"] -.-> GW\n  OBS -.-> ORD\n  OBS -.-> CUS\n  classDef layer fill:#edf3ff,stroke:#7b9be0,color:#36517c\n  classDef data fill:#fff5e5,stroke:#d3a45b,color:#84612d\n  class GW,ORD,CUS,EVT layer\n  class DATA data`;
  }
  function buildArtifacts(){
    const a=ensureAnalysis(), reqs=buildRequirements(), tests=buildTests(), stamp=new Date().toISOString();
    const sourceList=a.fileRows.map(f=>`- **${f.name}** (${f.language}, ${f.lines} lines) — **${f.path}**`).join('\n')||'- No source files are currently indexed.';
    const rules=a.rules.map(r=>`### ${r.id} — ${r.title}\n- Candidate interpretation: ${r.description}\n- Evidence: **${r.evidence}**\n- Confidence: ${r.confidence}\n- Observed excerpt: **${r.excerpt}**`).join('\n\n');
    const reqList=reqs.map(r=>`| ${r.id} | ${r.title} | ${r.evidence} | Candidate; confirm with owner |`).join('\n');
    const testCsv=['Test ID,Scenario,Expected result,Requirement,Priority',...tests.map(t=>[t.id,t.scenario,t.expected,t.requirement,t.priority].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','))].join('\n');
    const nfr=`# Non-functional requirements specification\n\n**Project:** ${state.projectName}  \n**Status:** Draft — baselines and service-level objectives require stakeholder approval  \n**Generated:** ${stamp}\n\n## Quality attribute register\n\n| ID | Attribute | Requirement / decision to baseline | Acceptance evidence |\n|---|---|---|---|\n| NFR-SEC-001 | Security | Define authentication, authorization, secrets, encryption, audit and vulnerability thresholds. | Threat model, security tests, access review |\n| NFR-PERF-001 | Performance | Establish workload profile and response-time / throughput objectives from production evidence. | Baseline and load-test report |\n| NFR-REL-001 | Reliability | Define availability, recovery point, recovery time, retry and transaction consistency objectives. | Failure-injection and recovery tests |\n| NFR-SCL-001 | Scalability | Define peak concurrency, batch volumes and growth assumptions. | Capacity and scale tests |\n| NFR-OBS-001 | Operability | Define logs, metrics, traces, alert ownership and support runbooks. | Operational acceptance review |\n| NFR-DR-001 | Continuity | Approve backup, restore, DR topology, RPO and RTO. | Restore / DR exercise evidence |\n| NFR-COMP-001 | Compliance | Confirm applicable retention, privacy, audit and regulatory obligations. | Compliance assessment and sign-off |\n\n## Open decisions\n\n- Workload volumes, peak rates and batch windows are not present in the uploaded evidence.\n- No numeric SLO is inferred by this prototype. Targets must be supplied by service owners and validated against measured baselines.\n- Data classification, retention, residency and regulatory obligations require explicit confirmation.\n`;
    const docs=[
      {id:'DOC-001',name:'Legacy System Discovery & Assessment',category:'architecture',stage:'01 · Discovery',format:'MD',description:'Technology inventory, source baseline, findings and modernization risks.',content:`# Legacy System Discovery & Assessment\n\n**Project:** ${state.projectName}  \n**Project ID:** ${state.projectId}  \n**Generated:** ${stamp}\n\n> Draft generated from uploaded source material using local pattern-based analysis. It is not a complete semantic or runtime assessment.\n\n## 1. Executive summary\n\nThe supplied source set contains **${a.fileCount} files** and approximately **${a.lines} lines** across ${Object.keys(a.languages).join(', ')||'unclassified text'}. Detected technology indicators include ${a.frameworks.join(', ')}. The system name and purpose should be confirmed with the application owner.\n\n## 2. Source inventory\n\n${sourceList}\n\n## 3. Technology and framework indicators\n\n${a.signals.map(s=>`- **${s.label} (${s.confidence})** — ${s.detail}`).join('\n')||'- No technology signals identified.'}\n\n## 4. Components and data references\n\n${a.components.map(c=>`- ${c.name} — ${c.language}; evidence in **${c.file}**`).join('\n')||'- Component extraction needs language-specific parsing.'}\n\nData objects referenced: ${a.tables.join(', ')||'Not confidently identified.'}\n\n## 5. Modernization risks and questions\n\n${a.risks.map(r=>`- **${r.level}: ${r.title}** — ${r.detail}`).join('\n')}\n\n## 6. Recommended next steps\n\n${a.recommendations.map(r=>`- ${r}`).join('\n')}\n\n## 7. Limitations\n\nThe current engine does not resolve symbols across a complete repository, execute code, inspect runtime telemetry or establish production topology. Findings must be validated against build files, runtime configuration, operations knowledge and stakeholder interviews.`,createdAt:stamp},
      {id:'DOC-002',name:'Business Rules Catalogue',category:'functional',stage:'02 · Functional recovery',format:'MD',description:'Candidate business rules linked to the file evidence that triggered them.',content:`# Business Rules Catalogue\n\n**Project:** ${state.projectName}  \n**Status:** Candidate rules — business-owner validation required  \n**Generated:** ${stamp}\n\n${rules}\n\n## Validation protocol\n\n1. Confirm rule meaning and ownership with a domain expert.\n2. Identify applicable actor, preconditions, exception paths and effective dates.\n3. Confirm source evidence against runtime behaviour and historical change records.\n4. Approve the rule before treating it as a modernization acceptance criterion.`,createdAt:stamp},
      {id:'DOC-003',name:'Functional Requirements Specification',category:'functional',stage:'02 · Functional recovery',format:'MD',description:'Draft functional requirements and acceptance considerations.',content:`# Functional Requirements Specification\n\n**Project:** ${state.projectName}  \n**Status:** Draft — confirm with product / domain owner  \n**Generated:** ${stamp}\n\n## 1. Purpose and scope\n\nDocument candidate functional behaviour recoverable from the current source set. This is not a substitute for stakeholder-approved business requirements.\n\n## 2. Functional requirements\n\n| ID | Requirement | Source evidence | Status |\n|---|---|---|---|\n${reqList||'| — | No requirements confidently derived | — | Review |'}\n\n## 3. Acceptance criteria\n\n- Given valid business inputs, the approved rule is applied consistently.\n- Given invalid or boundary inputs, the system returns an approved business outcome without partial state changes.\n- Every approved requirement has at least one source reference and one acceptance test.\n\n## 4. Open questions\n\n- Confirm user roles, channels, exception handling and operational ownership.\n- Confirm business meaning of status codes, rejection reasons and batch outcomes.\n- Confirm rounding, currency, date/time and transaction semantics.`,createdAt:stamp},
      {id:'DOC-004',name:'Current-State Architecture (AS-IS)',category:'architecture',stage:'01 · Discovery',format:'MMD',description:'Editable Mermaid diagram of inferred current-state components and data boundaries.',content:mermaidCurrent(),createdAt:stamp},
      {id:'DOC-005',name:'Solution Architecture & High-Level Design',category:'architecture',stage:'03 · Architecture',format:'MD',description:'Proposed target architecture, boundaries, design principles and open decisions.',content:`# Solution Architecture & High-Level Design\n\n**Project:** ${state.projectName}  \n**Status:** Proposed direction — architecture review required  \n**Generated:** ${stamp}\n\n## 1. Design objectives\n\n- Preserve approved business behaviour while decoupling legacy technology dependencies.\n- Establish explicit domain, API, data and integration boundaries.\n- Make security, observability, resilience and testability architectural concerns.\n- Modernize incrementally with measurable rollback points.\n\n## 2. Proposed logical architecture\n\n${mermaidTarget()}\n\n## 3. Candidate components\n\n| Component | Responsibility | Design questions |\n|---|---|---|\n| API and identity boundary | Authentication, authorization, request validation and API policies | Identity provider, API versioning, throttling |\n| Order domain service | Order lifecycle, validation and orchestration | Aggregate boundary, transaction ownership |\n| Customer domain service | Customer profile and credit policy | Source of truth, cache consistency |\n| Integration adapters | Batch, event and legacy interoperability | Delivery guarantee, idempotency, reconciliation |\n| Data layer | Persistence, migrations and data integrity | Target database, partitioning, migration strategy |\n| Platform controls | Delivery, telemetry, secrets and resilience | Hosting, SLOs, DR, operations ownership |\n\n## 4. Architecture decisions to approve\n\n- Target topology: modular monolith versus independently deployable services.\n- Transaction and consistency strategy across order and customer capabilities.\n- Coexistence, strangler and cutover approach for legacy workloads.\n- Identity, secrets, encryption, audit and network trust boundaries.\n\n## 5. Constraints and assumptions\n\nNo deployment runtime, environment topology, traffic profile or integration contract has been verified from the current sample. The target architecture is a discussion baseline, not an implementation specification.`,createdAt:stamp},
      {id:'DOC-006',name:'Target-State Architecture Diagram (TO-BE)',category:'architecture',stage:'03 · Architecture',format:'MMD',description:'Editable Mermaid target-state logical architecture diagram.',content:mermaidTarget(),createdAt:stamp},
      {id:'DOC-007',name:'Non-Functional Requirements Specification',category:'quality',stage:'04 · NFR & planning',format:'MD',description:'Security, performance, reliability, scalability and operational baselines.',content:nfr,createdAt:stamp},
      {id:'DOC-008',name:'Modernization Strategy & Delivery Roadmap',category:'delivery',stage:'04 · NFR & planning',format:'MD',description:'Candidate modernization waves, dependencies and decision gates.',content:`# Modernization Strategy & Delivery Roadmap\n\n**Project:** ${state.projectName}  \n**Status:** Planning proposal  \n**Generated:** ${stamp}\n\n## Recommended delivery sequence\n\n| Wave | Scope | Exit evidence |\n|---|---|---|\n| 0 — Baseline | Repository inventory, runtime discovery, stakeholder interviews, build and test baseline | Approved discovery pack and source inventory |\n| 1 — Characterize | Recover business rules, interfaces, data semantics and executable characterization tests | Approved rule catalogue and repeatable baseline tests |\n| 2 — Foundation | Establish target build, delivery pipeline, observability, security and test environments | Platform controls and architecture decisions approved |\n| 3 — First vertical slice | Modernize one low-risk end-to-end business capability | Functional parity evidence and operational acceptance |\n| 4 — Incremental migration | Migrate remaining modules and data / integration boundaries | Wave-level acceptance, reconciliation and rollback readiness |\n| 5 — Decommission | Retire replaced components after business and operational sign-off | Data retention, audit and decommission approvals |\n\n## Candidate strategy by workstream\n\n- Java/J2EE: inventory framework and API usage; characterize behaviour; upgrade in supported steps; refactor persistence and web boundaries.\n- COBOL/batch: recover copybooks, job dependencies, file layouts, transaction semantics and batch restart behaviour before selecting rewrite or coexistence strategy.\n- Database: map schema, constraints, stored procedures, volumes and referential integrity before migration.\n- Integrations: catalogue synchronous and asynchronous contracts, delivery guarantees and reconciliation paths.\n\n## Governance gates\n\nNo transformation should enter a protected branch until source-to-requirement mapping, code review, automated tests, security checks and human approval are complete.`,createdAt:stamp},
      {id:'DOC-009',name:'Test Strategy & Candidate Test Cases',category:'quality',stage:'06 · Verification',format:'MD',description:'Verification approach and generated functional / non-functional test scenarios.',content:`# Test Strategy & Candidate Test Cases\n\n**Project:** ${state.projectName}  \n**Status:** Draft catalogue — not executed  \n**Generated:** ${stamp}\n\n## 1. Verification approach\n\n- Characterization tests capture legacy behaviour before transformation.\n- Unit and component tests validate isolated business rules.\n- Integration tests validate database and external contracts.\n- End-to-end tests validate key user and batch journeys.\n- Non-functional tests validate approved security, performance, resilience and operational objectives.\n- Behavioural equivalence tests compare legacy and target outcomes for approved representative scenarios.\n\n## 2. Candidate functional tests\n\n${tests.map(t=>`### ${t.id} — ${t.scenario}\n- Expected: ${t.expected}\n- Linked requirement: ${t.requirement}\n- Priority: ${t.priority}\n- Execution status: Not executed`).join('\n\n')}\n\n## 3. Exit criteria\n\n- All critical approved requirements have passing tests or documented accepted exceptions.\n- No unresolved critical security finding.\n- Data reconciliation and rollback have been rehearsed.\n- Behavioural differences are explained and accepted by the business owner.`,createdAt:stamp},
      {id:'DOC-010',name:'Deployment Architecture Diagram',category:'delivery',stage:'07 · Release',format:'MMD',description:'Editable conceptual deployment flow for target runtime and delivery controls.',content:`flowchart TB\n  DEV["Engineering workspace"] --> CI["CI pipeline: build / scan / test"]\n  CI --> REG["Artifact registry"]\n  REG --> STG["Non-production environment"]\n  STG --> GATE{"Release approval"}\n  GATE -->|Approved| PRD["Production environment"]\n  GATE -->|Rejected| FIX["Remediation backlog"]\n  PRD --> OBS["Logs / metrics / traces / alerts"]\n  PRD --> DB[("Managed data service")]\n  OPS["Operations and support"] --> OBS`,createdAt:stamp},
      {id:'DOC-011',name:'Requirements Traceability Matrix',category:'quality',stage:'Cross-lifecycle',format:'MD',description:'Maps candidate functional requirements to evidence, design and generated tests.',content:`# Requirements Traceability Matrix\n\n**Project:** ${state.projectName}  \n**Generated:** ${stamp}\n\n| Requirement | Source evidence | Design reference | Test case | Status |\n|---|---|---|---|---|\n${reqs.map((r,i)=>`| ${r.id} — ${r.title} | ${r.evidence} | DOC-005 / target design | TC-F-${String(i*2+1).padStart(3,'0')}, TC-F-${String(i*2+2).padStart(3,'0')} | Candidate — validate |`).join('\n')||'| — | — | — | — | Needs discovery |'}\n\n## Traceability rules\n\n- Source evidence must identify file and (in the production version) symbol and line range.\n- Design references must point to an approved component, interface or ADR.\n- Test references must have execution evidence before a requirement is marked verified.\n- Generated links are provisional until the source parser and test execution adapters provide precise identities.`,createdAt:stamp},
      {id:'DOC-012',name:'Release, Cutover & Operations Readiness',category:'delivery',stage:'07 · Release',format:'MD',description:'Release gates, cutover sequence, rollback controls and operational handover.',content:`# Release, Cutover & Operations Readiness\n\n**Project:** ${state.projectName}  \n**Status:** Planning template — environment-specific details required  \n**Generated:** ${stamp}\n\n## 1. Pre-release gates\n\n- [ ] Approved HLD, LLD, NFRs and security threat model.\n- [ ] Functional, integration, regression and performance suites pass.\n- [ ] Data migration rehearsal and reconciliation report approved.\n- [ ] Backup, restore and rollback rehearsed.\n- [ ] Operational dashboards, alerts, runbooks and ownership confirmed.\n- [ ] Change window, communications and business sign-off approved.\n\n## 2. Cutover outline\n\n1. Freeze and reconcile source changes according to the approved migration plan.\n2. Execute data migration and validate record counts, referential integrity and key totals.\n3. Route a controlled traffic cohort to the target system.\n4. Monitor business and technical indicators against approved thresholds.\n5. Expand traffic only after the cutover gate is approved.\n\n## 3. Rollback conditions\n\nRollback triggers must be defined from approved business and operational thresholds. Preserve source-system recovery options until the stabilization period and decommission approval are complete.\n\n## 4. Operational handover\n\nDocument support tiers, service ownership, on-call escalation, incident categories, dashboards, SLOs, DR procedures, backup retention and known-error workarounds.`,createdAt:stamp},
      {id:'DOC-013',name:'Functional Test Cases (CSV)',category:'quality',stage:'06 · Verification',format:'CSV',description:'Structured candidate test case export for QA tooling and spreadsheets.',content:testCsv,createdAt:stamp},
      {id:'DOC-014',name:'Project Evidence Manifest',category:'delivery',stage:'Cross-lifecycle',format:'JSON',description:'Machine-readable manifest of analyzed source files and generated document references.',content:JSON.stringify({project:state.projectName,projectId:state.projectId,generatedAt:stamp,analysis:{fileCount:a.fileCount,lines:a.lines,languages:a.languages,frameworks:a.frameworks},sourceFiles:a.fileRows,artifacts:[],limitations:['Heuristic source analysis only','No compiler-grade AST or complete dependency graph','No code transformation execution','No test execution evidence']},null,2),createdAt:stamp},
      {id:'DOC-015',name:'Business Requirements Document (BRD)',category:'functional',stage:'02 · Functional recovery',format:'MD',description:'Business context, outcomes, scope, stakeholders, assumptions and open questions.',content:`# Business Requirements Document

**Project:** ${state.projectName}  
**Status:** Discovery draft — business sponsor approval required  
**Generated:** ${stamp}

## 1. Business context

The supplied technical sources suggest an order-processing capability. Confirm the actual business domain, sponsoring function, affected customer segments and business drivers with the product owner.

## 2. Desired business outcomes

- Preserve approved order lifecycle and customer policy outcomes during modernization.
- Improve maintainability, supportability, security and change delivery.
- Reduce dependence on obsolete runtime and framework components.
- Establish traceable functional, technical and operational documentation.

## 3. Scope candidates

- Order submission, validation, acceptance / rejection and persistence.
- Customer lookup and credit policy interaction.
- Batch processing and database integration where confirmed by application owners.

## 4. Stakeholders to confirm

Business process owner, product owner, application owner, solution architect, data owner, security, operations, QA and release manager.

## 5. Assumptions and unresolved questions

- Confirm the business purpose and criticality of the application.
- Confirm users, channels, process variants, service hours and batch windows.
- Confirm business KPIs, regulatory obligations, data classification and retention.
- Confirm whether legacy behaviour includes known defects that should not be carried forward.`,createdAt:stamp},
      {id:'DOC-016',name:'Low-Level Design (LLD) — Draft Baseline',category:'architecture',stage:'03 · Architecture',format:'MD',description:'Component responsibilities, interfaces, data handling, transaction and error design template.',content:`# Low-Level Design (LLD) — Draft Baseline

**Project:** ${state.projectName}  
**Status:** Template populated with candidate component responsibilities  
**Generated:** ${stamp}

## 1. Component inventory

${a.components.map(c=>`- **${c.name}** — ${c.language}; source file: ${c.file}`).join('\n')||'- Component-level discovery is incomplete.'}

## 2. Candidate component responsibilities

| Component | Responsibility | Detailed design to confirm |
|---|---|---|
| Order API / controller | Validate request and initiate order use case | Request schema, validation, authorization, idempotency |
| Order domain service | Enforce approved order lifecycle and business rules | Rule ordering, domain errors, transaction boundary |
| Customer policy adapter | Retrieve customer profile and credit policy | Source of truth, timeout, cache and failure mode |
| Persistence adapter | Read/write order and customer data | SQL, constraints, isolation, retry and migration mapping |
| Batch adapter | Process scheduled / file-driven work | Job dependencies, restart point, reconciliation |

## 3. Interface and sequence detail

Detailed API schemas, method signatures, sequence diagrams, validation rules and error catalogues must be derived from the approved target design and confirmed contracts.

## 4. Data and transaction handling

Document atomicity, isolation, idempotency, duplicate handling, optimistic/pessimistic locking, commit/rollback and recovery semantics. Do not assume current source patterns are correct target behaviour.

## 5. Security and observability

Specify authentication context propagation, authorization checks, sensitive-data handling, audit events, correlation IDs, logs, metrics and traces.`,createdAt:stamp},
      {id:'DOC-017',name:'API & Integration Specification — Draft',category:'architecture',stage:'03 · Architecture',format:'MD',description:'API and integration contract catalogue with required design fields.',content:`# API & Integration Specification — Draft

**Project:** ${state.projectName}  
**Status:** Contract discovery required  
**Generated:** ${stamp}

## 1. Interface inventory

The present source sample indicates web entry points, direct database access and potential batch processing. It does not establish the complete interface inventory.

## 2. Contract catalogue

| Interface | Direction | Contract fields to define |
|---|---|---|
| Order submission API | Inbound | Method/path, authentication, request/response schema, validation, idempotency, errors |
| Customer lookup | Internal / service boundary | Customer identifier, credit attributes, timeout, fallback and consistency |
| Database persistence | Internal | Schema, constraints, transaction, connection policy and migration |
| Batch / file exchange | Inbound or outbound | File layout, encoding, naming, schedule, duplicate handling, restart and reconciliation |

## 3. Standards to approve

API versioning, error envelope, correlation IDs, pagination, timeout budgets, retry policy, rate limits, backward compatibility and contract test ownership.

## 4. Required evidence

Collect deployed API specifications, gateway configuration, message schemas, file layouts, consumer/provider lists and production traffic samples.`,createdAt:stamp},
      {id:'DOC-018',name:'Data Model & Migration Specification',category:'architecture',stage:'03 · Architecture',format:'MD',description:'Candidate data entities, migration controls and reconciliation requirements.',content:`# Data Model & Migration Specification

**Project:** ${state.projectName}  
**Status:** Draft — schema and production data profiling required  
**Generated:** ${stamp}

## 1. Discovered data object candidates

${a.tables.map(t=>`- ${t}`).join('\n')||'- No database objects confidently identified.'}

## 2. Data design and mapping requirements

For each source entity, capture primary/foreign keys, nullability, defaults, indexes, constraints, code values, units, time zones, currency precision, effective dates and retention policy.

## 3. Migration controls

- Source-to-target column mapping and transformation rules.
- Data profiling, cleansing and exception handling.
- Referential integrity and duplicate detection.
- Reconciliation of record counts, financial totals and business aggregates.
- Encryption, masking, access control and retention.
- Migration rehearsal, delta capture, cutover and rollback.

## 4. Open questions

Production volumes, growth, data ownership, data residency, retention, archival, CDC capability and downtime tolerance are not established from this source sample.`,createdAt:stamp},
      {id:'DOC-019',name:'Test Plan & Verification Matrix',category:'quality',stage:'06 · Verification',format:'MD',description:'Test phases, responsibilities, environments, entry/exit criteria and evidence.',content:`# Test Plan & Verification Matrix

**Project:** ${state.projectName}  
**Status:** Draft — QA lead approval required  
**Generated:** ${stamp}

## 1. Test phases

| Phase | Scope | Entry evidence | Exit evidence |
|---|---|---|---|
| Characterization | Capture legacy behaviour | Stable legacy environment and scenario set | Repeatable expected results |
| Unit / component | Rule and component logic | Approved functional design | Passing unit tests and coverage review |
| Integration | Data, API, batch and external boundaries | Contract and environment setup | Passing contract and integration suites |
| System / E2E | End-to-end journeys | Deployed integrated candidate | Business scenario sign-off |
| NFR / security | Load, resilience, security, DR | Approved NFR thresholds | Test evidence against approved thresholds |
| Equivalence | Legacy vs target behaviour | Comparable data and execution harness | Accepted difference report |

## 2. Test data and environments

Define masked or synthetic test data, refresh ownership, environment parity, test account controls and data reset procedures.

## 3. Defect governance

Severity definitions, triage cadence, root-cause analysis, retest rules, waiver approval and residual-risk acceptance must be agreed before execution.

## 4. Exit criteria

No unresolved critical defect, all mandatory acceptance tests pass, deviations are approved, and traceability is complete for in-scope requirements.`,createdAt:stamp},
      {id:'DOC-020',name:'Deployment & Environment Specification',category:'delivery',stage:'07 · Release',format:'MD',description:'Environment topology, deployment controls, configuration and operations requirements.',content:`# Deployment & Environment Specification

**Project:** ${state.projectName}  
**Status:** Conceptual target template — hosting decision pending  
**Generated:** ${stamp}

## 1. Environment inventory

Development, integration, system test, performance test, UAT, pre-production and production environments are candidate stages; confirm required separation and data controls.

## 2. Deployment topology

- Client / API ingress and identity boundary.
- Application runtime and domain services.
- Data services, integration adapters and approved network paths.
- Secrets, key management, telemetry and backup services.
- CI/CD, artifact registry, deployment approvals and rollback automation.

## 3. Configuration and security

Externalize environment-specific configuration and secrets. Define least-privilege identities, encryption, network policies, patching, image provenance and audit retention.

## 4. Operational acceptance

Confirm capacity, autoscaling, health checks, readiness/liveness, logging, tracing, dashboards, alerts, on-call ownership, backup/restore, DR and cost controls.

## 5. Deployment parameters to resolve

Cloud/on-premise decision, region, network zones, runtime platform, topology, expected workload, data services, availability target and DR approach.`,createdAt:stamp}
    ];
    const manifestDoc=docs.find(d=>d.id==='DOC-014');
    if(manifestDoc){const manifest=JSON.parse(manifestDoc.content);manifest.artifacts=docs.filter(d=>d.id!=='DOC-014').map(d=>({id:d.id,name:d.name,format:d.format,category:d.category,stage:d.stage}));manifestDoc.content=JSON.stringify(manifest,null,2);}
    docs.forEach((d,i)=>{d.version=1;d.status='Draft';d.provenance='Generated from current workspace evidence and explicit templates';});
    return docs;
  }
  function generatePack(categories){
    const all=buildArtifacts(); const filtered=categories?all.filter(x=>categories.includes(x.category)):all;
    const old=new Map(state.artifacts.map(x=>[x.id,x]));
    const refreshed=filtered.map(doc=>{const prev=old.get(doc.id);return {...doc,version:prev?prev.version+1:1};});
    if(categories){
      const untouched=state.artifacts.filter(doc=>!categories.includes(doc.category));
      state.artifacts=[...untouched,...refreshed].sort((a,b)=>a.id.localeCompare(b.id));
    }else state.artifacts=refreshed;
    state.activeArtifact=filtered[0]?.id||state.artifacts[0]?.id||null; saveState(); renderAll(); toast(`${filtered.length} artifact${filtered.length===1?'':'s'} generated and saved in this browser.`);
  }
  function downloadText(name,content,mime='text/plain;charset=utf-8'){
    const blob=new Blob([content],{type:mime}); const url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download=name.replace(/[^a-zA-Z0-9._-]+/g,'_');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function extensionFor(format){return ({MD:'md',MMD:'mmd',CSV:'csv',JSON:'json'})[format]||'txt';}
  function downloadArtifact(doc){if(!doc)return;const ext=extensionFor(doc.format);const mime=doc.format==='JSON'?'application/json;charset=utf-8':doc.format==='CSV'?'text/csv;charset=utf-8':doc.format==='MMD'?'text/plain;charset=utf-8':'text/markdown;charset=utf-8';downloadText(`${doc.id}_${doc.name}.${ext}`,doc.content,mime);}
  function exportPack(){if(!state.artifacts.length)generatePack();const docs=state.artifacts;const bundle=docs.map(d=>`<!-- ${d.id} | ${d.name} | ${d.format} | v${d.version} -->\n${d.format==='MD'?d.content:`# ${d.name}\n\n\`\`\`${d.format.toLowerCase()}\n${d.content}\n\`\`\``}`).join('\n\n---\n\n');downloadText(`${state.projectId}_transmate_artifact_pack.md`,bundle,'text/markdown;charset=utf-8');toast('Combined artifact pack exported as Markdown.');}
  function renderOverview(){
    const a=ensureAnalysis(); $('#workspace-name').textContent=state.projectName;$('#metric-files').textContent=String(a.fileCount).padStart(2,'0');$('#metric-languages').textContent=`${Object.keys(a.languages).length} language${Object.keys(a.languages).length===1?'':'s'}`;$('#metric-components').textContent=String(a.components.length||Math.min(a.fileCount,3)).padStart(2,'0');$('#metric-rules').textContent=String(a.rules.length).padStart(2,'0');$('#metric-artifacts').textContent=String(state.artifacts.length).padStart(2,'0');$('#artifact-nav-count').textContent=String(state.artifacts.length).padStart(2,'0');$('#insight-title').textContent=state.projectName+' system profile';$('#insight-summary').textContent=`${a.frameworks.join(', ')} indicators across ${a.fileCount} indexed files.`;
    const items=[['Technology mix',Object.entries(a.languages).map(([k,v])=>`${k} (${v})`).join(' · ')||'No source files indexed'],['Data references',a.tables.join(', ')||'No SQL objects identified'],['Primary concern',a.risks[0]?.title||'Discovery baseline incomplete']];$('#insight-list').innerHTML=items.map(x=>`<div class="insight-line"><i class="mini-dot"></i><span><b>${escapeHtml(x[0])}:</b> ${escapeHtml(x[1])}</span></div>`).join('');
    const stages=[['01','Legacy discovery','Inventory, source evidence and technical assessment','done'],['02','Functional recovery','Business rules, process flows and requirements','current'],['03','Architecture & design','AS-IS, TO-BE, HLD, LLD and interface design','pending'],['04','NFR & planning','Quality attributes, migration strategy and roadmap','pending'],['05','Transformation','Incremental code modernization and refactoring','pending'],['06','Verification','Functional parity, regression and non-functional tests','pending'],['07','Release & operations','Deployment, cutover, rollback and runbooks','pending'],['08','Knowledge handover','Approved artifact pack and traceability baseline','pending']];
    $('#journey-list').innerHTML=stages.map(s=>`<div class="journey-row ${s[3]}"><span class="journey-number">${s[0]}</span><div class="journey-info"><strong>${s[1]}</strong><small>${s[2]}</small></div><span class="journey-state">${s[3]==='done'?'BASELINE':s[3]==='current'?'IN REVIEW':'UPCOMING'}</span></div>`).join('');
    $('#recent-artifacts').innerHTML=state.artifacts.length?state.artifacts.slice(-3).reverse().map(d=>`<div class="recent-card"><span class="doc-icon">${d.format}</span><div><strong>${escapeHtml(d.name)}</strong><small>${d.stage} · v${d.version}</small></div></div>`).join(''):'<div class="empty-inline">No generated artifacts yet. Start by generating the document pack.</div>';
  }
  function renderIntake(){
    $('#file-count-label').textContent=state.files.length;$('#intake-size').textContent=fmtBytes(state.files.reduce((n,f)=>n+(f.size||0),0));
    $('#file-list').innerHTML=state.files.map((f,i)=>`<div class="file-row"><span class="file-type">${escapeHtml(fileExt(f.name).toUpperCase().slice(0,4))}</span><div class="file-meta"><strong>${escapeHtml(f.name)}</strong><small>${escapeHtml(f.path||f.name)} · ${escapeHtml(detectLanguage(f))}</small></div><span class="file-size">${fmtBytes(f.size||new Blob([f.content||'']).size)}</span><button class="remove-file" data-remove-file="${i}" title="Remove file">×</button></div>`).join('')||'<div class="empty-inline">No source files added. Upload files or load the sample workspace.</div>';
    const a=ensureAnalysis();$('#evidence-count').textContent=`${a.signals.length+a.fileRows.length} evidence signals`;
    const cards=[['Languages',Object.entries(a.languages).map(([k,v])=>`${k} × ${v}`).join(', ')||'None detected'],['Framework indicators',a.frameworks.join(', ')||'None'],['Components extracted',a.components.map(c=>c.name).join(', ')||'No class / program names identified'],['SQL objects',a.tables.join(', ')||'No SQL tables identified'],['Candidate business rules',`${a.rules.length} candidate rule(s) · validate with owner`],['Risk signals',`${a.risks.length} preliminary risk(s) identified`]];
    $('#discovery-findings').innerHTML=cards.map(c=>`<div class="finding-card"><span class="finding-label">${escapeHtml(c[0].toUpperCase())}</span><strong>${escapeHtml(c[1])}</strong><p>Generated from uploaded source text. Inspect the underlying evidence before approval.</p><span class="confidence">HEURISTIC FINDING</span></div>`).join('');
    if(state.lastRun)$('#analysis-result').classList.add('visible');else $('#analysis-result').classList.remove('visible');
  }
  function renderFunctional(){
    const a=ensureAnalysis(),reqs=buildRequirements();$('#functional-summary').innerHTML=[['Business rules',a.rules.length,'Candidate rules extracted'],['Functional requirements',reqs.length,'Draft requirement statements'],['Source-linked coverage',`${reqs.filter(r=>r.evidence).length}/${reqs.length}`,'File-level evidence links']].map(x=>`<div class="summary-tile"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div>`).join('');
    $('#business-rules').innerHTML=a.rules.map(r=>`<div class="rule-item"><span class="rule-status">◇</span><div><strong>${escapeHtml(r.id)} · ${escapeHtml(r.title)}</strong><p>${escapeHtml(r.description)}<br/>Evidence: ${escapeHtml(r.evidence)}</p><span class="confidence-tag">CANDIDATE</span></div></div>`).join('');
    const caps=[['Order lifecycle','Capture, validate, accept and persist an order',['order','submit','accept']],['Customer & credit','Retrieve customer and evaluate credit policy',['customer','credit']],['Batch operations','Process scheduled or file-driven workloads',['cobol','batch']],['Data persistence','Read and write transactional records',['dao','sql','database']]];
    $('#capability-map').innerHTML=caps.map((c,i)=>`<div class="capability-item"><span class="capability-mark">${['◈','♙','↻','▤'][i]}</span><div><strong>${c[0]}</strong><p>${c[1]} · ${a.frameworks.some(x=>c[2].some(k=>x.toLowerCase().includes(k)))?'supporting technology signal detected':'confirm scope and source mapping'}</p></div></div>`).join('');
    $('#requirements-table').innerHTML=reqs.map(r=>`<tr><td>${r.id}</td><td><strong>${escapeHtml(r.title)}</strong><br/>${escapeHtml(r.statement)}</td><td>${escapeHtml(r.evidence)}</td><td><span class="table-status review">Candidate</span></td><td><span class="table-status">Needs approval</span></td></tr>`).join('')||'<tr><td colspan="5">No requirements derived yet.</td></tr>';
  }
  function renderArchitecture(){
    $('#current-diagram').innerHTML=diagramSvg();
    const adrs=[['ADR-001','Incremental modernization over big-bang rewrite','Proposed','Preserve delivery options and reduce cutover risk.'],['ADR-002','Separate domain logic from technology adapters','Proposed','Make business rules testable and reduce coupling.'],['ADR-003','Characterization tests before transformation','Required gate','Capture legacy behaviour where documentation is incomplete.']];
    $('#adr-list').innerHTML=adrs.map(d=>`<div class="decision-item"><span>${d[0]}</span><div><strong>${d[1]}</strong><p>${d[3]}</p></div><span class="confidence-tag">${d[2]}</span></div>`).join('');
    const docs=['AS-IS component and dependency view','Domain boundary / context diagram','Target HLD and deployment view','API and event contracts','Data model and migration design','Security and threat model'];$('#design-coverage').innerHTML=docs.map((d,i)=>`<div class="coverage-item"><span class="mini-dot"></span><strong>${d}</strong><b>${i<2?'Baseline':'Pending'}</b></div>`).join('');
  }
  function diagramSvg(){
    const a=ensureAnalysis();const comps=a.components.slice(0,4);const labels=comps.length?comps.map(c=>c.name):['Application module','Order workflow'];const box=(x,y,w,label,fill,stroke)=>`<rect x="${x}" y="${y}" width="${w}" height="48" rx="8" fill="${fill}" stroke="${stroke}"/><text x="${x+w/2}" y="${y+28}" text-anchor="middle" font-size="11" fill="#466080" font-family="DM Sans, sans-serif">${escapeHtml(label)}</text>`;
    return `<svg viewBox="0 0 610 260" role="img" aria-label="Conceptual current state architecture diagram"><defs><marker id="arr" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6" fill="none" stroke="#aab8ca" stroke-width="1"/></marker></defs><rect x="8" y="8" width="594" height="244" rx="10" fill="#fbfcff" stroke="#edf1f7"/><text x="305" y="30" text-anchor="middle" font-size="9" letter-spacing="1.5" fill="#98a6b8">INFERRED APPLICATION LANDSCAPE</text>${box(220,45,170,'Web / batch entry','#f3f6fc','#dbe4f0')}${box(220,121,170,labels[0],'#edf3ff','#8aa7df')}${box(25,121,145,labels[1]||'Business component','#edf3ff','#8aa7df')}${box(440,121,145,labels[2]||'Data access','#edf3ff','#8aa7df')}${box(220,198,170,a.tables[0]||'Relational data store','#fff5e5','#dbb36f')}<path d="M305 93 V119 M170 145 H218 M392 145 H438 M305 171 V196" stroke="#aab8ca" stroke-width="1.5" fill="none" marker-end="url(#arr)"/><text x="305" y="241" text-anchor="middle" font-size="8" fill="#9aa8b8">Conceptual only · validate runtime flows and dependencies</text></svg>`;
  }
  function renderNfr(){
    const cards=[['SECURITY','Identity & access','Authentication, authorization, secrets, encryption, audit and threat protection.'],['PERFORMANCE','Response & throughput','Baseline peak workload, latency percentiles, batch windows and capacity.'],['RELIABILITY','Resilience & recovery','Availability, retry, idempotency, recovery time and data consistency.'],['SCALABILITY','Capacity planning','Growth, concurrent users, event rates and scheduled processing volumes.'],['OBSERVABILITY','Operations visibility','Logs, metrics, traces, alert thresholds, SLOs and support ownership.'],['CONTINUITY','Backup & disaster recovery','RPO / RTO, restore tests, failover design and business continuity.'],['COMPLIANCE','Privacy & governance','Data classification, retention, residency, audit and regulatory requirements.'],['MAINTAINABILITY','Engineering quality','Code health, dependency lifecycle, documentation and deployment repeatability.']];
    $('#nfr-grid').innerHTML=cards.map(c=>`<div class="nfr-card"><span>${c[0]}</span><strong>${c[1]}</strong><p>${c[2]}</p></div>`).join('');
    const rows=[['Java/J2EE web tier','Incremental framework / API modernization','Framework inventory, session and transaction semantics'],['COBOL / batch processing','Coexistence, wrap or selectively rewrite','Copybooks, job control, file layouts and batch restart'],['Database layer','Schema and data-access modernization','Schema constraints, stored procedures and data volumes'],['Integrations','Contract-first adapter modernization','External API / file contracts and delivery guarantees']];$('#strategy-table').innerHTML=rows.map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td><span class="table-status review">Decision required</span></td></tr>`).join('');
    const steps=[['WAVE 0','Discover & baseline','Confirm source completeness, runtime, ownership and behaviour.'],['WAVE 1','Characterize behaviour','Approve business rules and create executable baseline tests.'],['WAVE 2','Build target foundation','Security, CI/CD, environments, telemetry and engineering standards.'],['WAVE 3','Modernize vertical slice','Deliver one end-to-end capability and prove parity.']];$('#roadmap').innerHTML=steps.map(s=>`<div class="roadmap-step"><span>${s[0]}</span><b>${s[1]}</b><small>${s[2]}</small></div>`).join('');
  }
  function renderTransformation(){
    const a=ensureAnalysis();const backlog=[['TM-101','Establish build and runtime baseline','HIGH','Architecture'],['TM-102','Recover and validate business rules','HIGH','Functional'],['TM-103','Isolate persistence and transaction boundaries','MEDIUM','Engineering'],['TM-104','Create characterization test suite','HIGH','Quality'],['TM-105','Design API and domain boundary for first slice','MEDIUM','Architecture'],['TM-106','Prepare data migration and reconciliation strategy','MEDIUM','Data']];$('#transformation-backlog').innerHTML=backlog.map(b=>`<div class="backlog-item"><span class="backlog-priority">${b[2]}</span><div><strong>${b[0]} · ${b[1]}</strong><p>${b[3]} workstream · candidate backlog item; refine estimate and owner.</p></div></div>`).join('');
    const mappings=a.frameworks.slice(0,6).map((f,i)=>[f,['Modern Jakarta / Spring boundary','Managed persistence adapter','Domain service + batch adapter','Modern Java runtime','Target platform service'][i%5]]);if(!mappings.length)mappings.push(['Legacy source','Modern application boundary']);$('#mapping-list').innerHTML=mappings.map(m=>`<div class="mapping-item"><span class="mapping-code">${escapeHtml(m[0])}</span><span class="mapping-arrow">→</span><span class="mapping-target">${escapeHtml(m[1])}</span></div>`).join('');
  }
  function renderTesting(){
    const tests=buildTests(),reqs=buildRequirements();$('#test-summary').innerHTML=[['Candidate test cases',tests.length,'Generated from candidate rules'],['Requirements with test ideas',reqs.length,'Coverage is provisional'],['Executed tests','0','No execution runtime connected']].map(x=>`<div class="summary-tile"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div>`).join('');
    $('#test-cases-table').innerHTML=tests.map(t=>`<tr><td>${t.id}</td><td><strong>${escapeHtml(t.scenario)}</strong></td><td>${escapeHtml(t.expected)}</td><td>${t.requirement}</td><td><span class="table-status review">${t.priority}</span></td></tr>`).join('');
    const layers=[['Unit / component tests','Business rule and component behaviour'],['Contract / integration tests','Database, API, messaging and batch boundaries'],['End-to-end tests','Critical user journeys and scheduled workloads'],['Non-functional tests','Performance, resilience, security and recovery'],['Equivalence tests','Compare legacy and target outcomes on the same scenarios']];$('#verification-layers').innerHTML=layers.map((l,i)=>`<div class="verification-item"><span>${i+1}</span><div><strong>${l[0]}</strong><p>${l[1]}</p></div></div>`).join('');
  }
  function renderRelease(){
    const cards=[['DEPLOYMENT','Target deployment view','Runtime zones, traffic entry, compute, data and platform controls.'],['DATA MIGRATION','Migration & reconciliation','Source-to-target mapping, rehearsal, validation and exception handling.'],['CUTOVER','Cutover runbook','Traffic switch, freeze, verification gates and communication plan.'],['OPERATIONS','Service handover','Runbooks, support ownership, alerting, SLOs and DR.']];$('#release-grid').innerHTML=cards.map(c=>`<div class="nfr-card"><span>${c[0]}</span><strong>${c[1]}</strong><p>${c[2]}</p></div>`).join('');
    const zones=[['ENGINEERING','Source repository · CI pipeline','Build, scan, test and publish immutable artifacts.'],['NON-PRODUCTION','Integration / UAT','Environment parity, masked data and business acceptance.'],['PRODUCTION','Runtime and data services','Approved release, controlled traffic and monitored operation.'],['OPERATIONS','Telemetry and incident response','Dashboards, alert routing, support runbooks and DR.']];$('#deployment-diagram').innerHTML=zones.map(z=>`<div class="deploy-zone"><span>${z[0]}</span><b>${z[1]}</b><small>${z[2]}</small></div>`).join('');
    const checks=['Target architecture and security review approved','NFR baselines and service ownership agreed','Functional and regression tests signed off','Performance and resilience evidence approved','Data migration rehearsal and reconciliation complete','Rollback and recovery rehearsal complete','Monitoring, alerts and runbooks tested','Business cutover and communications approved'];$('#release-checklist').innerHTML=checks.map(c=>`<div class="check-row"><span class="check-square"></span>${c}</div>`).join('');
  }
  function renderArtifacts(){
    const docs=state.artifacts;$('#artifact-stats').innerHTML=[['Total artifacts',docs.length],['Functional',docs.filter(d=>d.category==='functional').length],['Architecture',docs.filter(d=>d.category==='architecture').length],['Quality & delivery',docs.filter(d=>['quality','delivery'].includes(d.category)).length]].map(x=>`<div class="artifact-stat"><span>${x[0]}</span><strong>${String(x[1]).padStart(2,'0')}</strong></div>`).join('');$('#filter-count-all').textContent=docs.length;
    const visible=docs.filter(d=>artifactFilter==='all'||d.category===artifactFilter);$('#artifact-list').innerHTML=visible.length?visible.map(d=>`<div class="artifact-row ${state.activeArtifact===d.id?'selected':''}" data-artifact="${d.id}"><span class="doc-icon">${d.format}</span><div><strong>${escapeHtml(d.name)}</strong><small>${escapeHtml(d.stage)} · ${escapeHtml(d.description)}</small></div><em>v${d.version}</em></div>`).join(''):'<div class="empty-state"><div class="empty-icon">▤</div><h3>No artifacts in this category</h3><p>Generate the complete document pack to populate this library.</p></div>';
    $$('.filter-tab').forEach(el=>el.classList.toggle('active',el.dataset.filter===artifactFilter));
    const doc=docs.find(d=>d.id===state.activeArtifact);$('#preview-title').textContent=doc?.name||'Select an artifact';$('#preview-format').textContent=doc?.format||'—';$('#preview-meta').textContent=doc?`${doc.id} · ${doc.stage} · Version ${doc.version} · ${doc.status} · ${doc.provenance}`:'Choose a generated document from the library to inspect its contents.';$('#artifact-preview').textContent=doc?.content||'Document content will appear here.';$('#copy-artifact').disabled=!doc;$('#download-artifact').disabled=!doc;
  }
  function renderTraceability(){
    const reqs=buildRequirements(),tests=buildTests();$('#trace-summary').innerHTML=[['Candidate requirements',reqs.length,'Derived from source indicators'],['Linked test ideas',tests.length,'Draft scenarios generated'],['Verified requirements','0','Execution evidence not connected']].map(x=>`<div class="summary-tile"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></div>`).join('');
    $('#trace-table').innerHTML=reqs.map((r,i)=>`<tr><td><strong>${r.id}</strong><br/>${escapeHtml(r.title)}</td><td>${escapeHtml(r.evidence)}</td><td>DOC-005 · Target design (draft)</td><td>TC-F-${String(i*2+1).padStart(3,'0')} / TC-F-${String(i*2+2).padStart(3,'0')}</td><td><span class="table-status review">Candidate links</span></td></tr>`).join('')||'<tr><td colspan="5">No requirements found. Upload source and run discovery.</td></tr>';
  }
  function renderAll(){renderOverview();if(activeView==='intake')renderIntake();if(activeView==='functional')renderFunctional();if(activeView==='architecture')renderArchitecture();if(activeView==='nfr')renderNfr();if(activeView==='transformation')renderTransformation();if(activeView==='testing')renderTesting();if(activeView==='release')renderRelease();if(activeView==='artifacts')renderArtifacts();if(activeView==='traceability')renderTraceability();}
  async function handleFiles(fileList){
    const files=[...fileList];if(!files.length)return;let added=0;
    for(const file of files){const ext=fileExt(file.name);if(!supportedExt.has(ext)){toast(`${file.name}: unsupported file type. Upload a text-based source file.`, 'error');continue;}if(file.size>MAX_FILE_BYTES){toast(`${file.name}: exceeds the 5 MB per-file limit.`, 'error');continue;}if(!file.size)continue;try{const content=await file.text();if(state.files.reduce((n,f)=>n+(f.content||'').length,0)+content.length>MAX_TOTAL_CHARS){toast('Workspace text limit reached (650,000 characters). Remove files before adding more.','error');break;}state.files.push({name:file.name,path:file.webkitRelativePath||file.name,language:detectLanguage({name:file.name}),content,size:file.size,addedAt:Date.now()});added++;}catch{toast(`Could not read ${file.name}.`,'error');}}
    if(added){state.analysis=null;state.lastRun=null;saveState();renderIntake();toast(`${added} file${added===1?'':'s'} added to local workspace.`);}
  }
  function setupEvents(){
    $$('.nav-item[data-view]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.view)));$$('[data-go]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.go)));
    $('#mobile-menu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
    $('#help-button').addEventListener('click',()=>$('#help-modal').hidden=false);$('#close-help').addEventListener('click',()=>$('#help-modal').hidden=true);$('#close-help-cta').addEventListener('click',()=>$('#help-modal').hidden=true);$('#help-modal').addEventListener('click',e=>{if(e.target.id==='help-modal')$('#help-modal').hidden=true;});
    $('#file-input').addEventListener('change',e=>{handleFiles(e.target.files);e.target.value='';});$('#add-files-button').addEventListener('click',()=>$('#file-input').click());
    $('#load-sample-button').addEventListener('click',()=>{state.files=demoFiles.map(f=>({...f,size:new Blob([f.content]).size,addedAt:Date.now()}));state.analysis=null;state.lastRun=null;saveState();renderIntake();toast('Synthetic sample workspace loaded.');});
    const drop=$('#drop-zone');drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('dragging');});drop.addEventListener('dragleave',()=>drop.classList.remove('dragging'));drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('dragging');handleFiles(e.dataTransfer.files);});
    $('#file-list').addEventListener('click',e=>{const btn=e.target.closest('[data-remove-file]');if(!btn)return;state.files.splice(Number(btn.dataset.removeFile),1);state.analysis=null;state.lastRun=null;saveState();renderIntake();});
    $('#clear-files-button').addEventListener('click',()=>{if(!confirm('Remove all indexed source files from this workspace?'))return;state.files=[];state.analysis=null;state.lastRun=null;saveState();renderIntake();toast('Source file list cleared.');});
    $('#run-analysis').addEventListener('click',()=>{if(!state.files.length){toast('Add source files before running discovery.','error');return;}state.analysis=analyseFiles();state.lastRun=new Date().toISOString();saveState();$('#analysis-result').innerHTML=`<b>Discovery complete.</b> Analysed ${state.analysis.fileCount} files and ${state.analysis.lines} lines. Identified ${state.analysis.rules.length} business-rule candidates and ${state.analysis.risks.length} risk signals. Review all findings before approval.`;$('#analysis-result').classList.add('visible');renderIntake();toast('Discovery analysis completed.');});
    $('#generate-all-top').addEventListener('click',()=>generatePack());$('#generate-artifact-pack').addEventListener('click',()=>generatePack());$('#generate-functional').addEventListener('click',()=>generatePack(['functional']));$('#generate-nfr').addEventListener('click',()=>generatePack(['quality','delivery']));$('#generate-release').addEventListener('click',()=>generatePack(['delivery']));
    $('#download-architecture').addEventListener('click',()=>downloadText('transmate_current_state_architecture.mmd',mermaidCurrent(),'text/plain;charset=utf-8'));
    $('#download-tests').addEventListener('click',()=>{const tests=buildTests();const csv=['Test ID,Scenario,Expected result,Requirement,Priority',...tests.map(t=>[t.id,t.scenario,t.expected,t.requirement,t.priority].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','))].join('\n');downloadText('transmate_test_cases.csv',csv,'text/csv;charset=utf-8');});
    $('#artifact-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;artifactFilter=b.dataset.filter;renderArtifacts();});$('#artifact-list').addEventListener('click',e=>{const row=e.target.closest('[data-artifact]');if(!row)return;state.activeArtifact=row.dataset.artifact;renderArtifacts();});
    $('#download-artifact').addEventListener('click',()=>downloadArtifact(state.artifacts.find(d=>d.id===state.activeArtifact)));$('#copy-artifact').addEventListener('click',async()=>{const doc=state.artifacts.find(d=>d.id===state.activeArtifact);if(!doc)return;try{await navigator.clipboard.writeText(doc.content);toast('Artifact content copied.');}catch{toast('Clipboard access is not available in this context.','error');}});$('#download-all').addEventListener('click',exportPack);
  }
  function boot(){
    setupEvents();$('#last-updated').textContent=state.lastUpdated?new Date(state.lastUpdated).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):now();
    if(state.analysis){$('#analysis-result').innerHTML='<b>Discovery available.</b> Existing workspace analysis has been loaded. Run discovery again after source changes.';$('#analysis-result').classList.add('visible');}
    renderAll();
  }
  boot();
})();
