import type { Module } from '@/types'

export const azureModules: Module[] = [
  {
    id: 'azure-m1',
    title: 'Azure Fundamentals',
    blurb: 'The hierarchy of resources, physical footprint, ARM — the vocabulary every Azure interview assumes.',
    lessons: [
      {
        id: 'azure-hierarchy',
        title: 'Resource Hierarchy, Groups & ARM',
        priority: 'must',
        minutes: 14,
        summary:
          'Everything in Azure is a resource inside a containment tree — management groups → subscriptions → resource groups → resources. ARM is the API brain that creates and enforces anything in that tree.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Think of Azure as a company: management groups are company divisions, subscriptions are departmental budgets (each with its own credit card limits), resource groups are project teams, and resources are the tools each team uses. The company handbook (ARM) defines how tools are requested, permitted and tracked — no one buys a tool outside it.',
              },
              {
                type: 'p',
                text: 'In Azure, everything you interact with — a VM, a database, a webhook endpoint — is a **resource**. Resources always live inside exactly one **resource group**, which belongs to a **subscription**, which belongs to management groups in large organisations. Azure Resource Manager (ARM) is the service underneath the portal, CLI and Terraform alike: every create/update/delete goes through ARM, which is why policies, tags and RBAC apply uniformly no matter which client you use.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Without this containment tree you would have flat lists of VMs with no way to answer: "who pays?", "who is allowed to change it?", "what happens if I remove it?" Cost boundaries (subscription), access boundaries (RBAC at any level with inheritance) and lifecycle boundaries (resource group) would not exist. Resource groups in particular give you *atomic deployment/teardown of related services* — delete a resource group and everything inside it is deleted, in dependency order.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What ARM actually does when you create a resource',
                steps: [
                  { title: 'Client submits desired state', detail: 'CLI, portal, Bicep/ARM template, or Terraform all compile down to the same ARM REST call with JSON describing the resource. There is no privileged path — the portal is just another ARM client.' },
                  { title: 'ARM validates structure & policy', detail: 'ARM checks the resource provider accepts that resource type, validates the JSON against schemas, then evaluates Azure Policy (allowed locations, required tags, SKU restrictions) before doing anything.' },
                  { title: 'Authorisation check', detail: 'Entra ID token is verified; RBAC is evaluated with inheritance down the tree (management group → subscription → resource group → resource). Least-privilege roles like Contributor or Reader matter here.' },
                  { title: 'Resource provider provisions', detail: 'ARM passes the request to the right resource provider namespace (e.g. Microsoft.Compute for VMs, Microsoft.Web for App Service) via an async PUT. Deployments orchestrate many of these with dependency ordering — dependsOn and template expressions resolve here.' },
                  { title: 'State written & pollable', detail: 'ARM tracks the deployment record; you can query it for success/failure per operation. A deployment is transactional from ARM\'s point of view: you can roll back to the last known good deployment.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Trace a resource creation through ARM',
                props: {
                  steps: [
                    { node: 'az / portal /terraform', packet: 'JSON', narration: 'Any client sends the same ARM request', detail: 'az vm create, a Bicep file, or the portal form all resolve to one ARM REST PUT. Clients differ, contract does not.' },
                    { node: 'ARM API', packet: 'validate', narration: 'ARM validates and applies policy', detail: 'Schema validation, then Azure Policy evaluation — a deny policy kills the request here, before any billing resource exists.' },
                    { node: 'RBAC check', narration: 'Authorisation on the hierarchy', detail: 'Your Entra token must have write permission at the target scope (or a parent). Reader-only engineers get rejected here.' },
                    { node: 'Resource provider', packet: 'async PUT', narration: 'Provider (e.g. Microsoft.Compute) provisions', detail: 'Long-running operations are async: ARM returns 202 with a polling URL, not a synchronous response.' },
                    { node: 'Deployment record', narration: 'State recorded, pollable', detail: 'The deployment appears in the resource group\'s deployments list with full per-operation status — this is your audit trail.' },
                  ],
                },
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🏠 Tenant (Entra)',
                    note: 'One identity boundary: all subscriptions in your organisation share this Entra ID. Users and service principals from here are granted roles anywhere below.',
                    children: [
                      { name: 'MG: platform', note: 'Management group: policy + RBAC inheritance across everything below, e.g. "deny SKUs without tags" or "only West Europe" for the whole platform.',
                        children: [
                          { name: 'MG: landing zones', note: 'Nests management groups — enterprise landing zones typically have platform (network, identity) and workload children.',
                            children: [
                              { name: 'Sub: prod', note: 'Billing and admin boundary. Deployments, costs and quotas are scoped here. Common pattern: separate subs for prod / non-prod / network.',
                                children: [
                                  { name: 'RG: orders-api-prod', note: 'Lifecycle boundary — the deployment/teardown unit. Resources in one RG can be in different regions; a RG itself is a logical grouping, not geographic. Deleting it deletes everything inside.', children: [{ name: 'VM / SQL / Key Vault', note: 'Actual deployed services. Always tagged, always inside a lifecycle-aware resource group.' }] },
                                  { name: 'RG: shared-network', note: 'Hub-and-spoke architecture keeps networking in its own resource group so app teams deploy spokes independently.' }
                                ] },
                              { name: 'Sub: non-prod', note: 'Second subscription so dev has separate quota/billing/permissions; same Entra tenant.' },
                            ] },
                        ] },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A payments team at a mid-size company typically has: one subscription per environment (prod, staging, dev), a `payments-prod` resource group holding the API app, its SQL database, Key Vault and Application Insights, and a platform-level policy that denies resources without a `costcenter` tag. The API and database deploy together as one Bicep module set into one resource group so rollback and cost attribution are trivial. A shared networking team separately owns the hub VNet resource group.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS equivalent',
                text: 'AWS accounts ≈ subscriptions, AWS Organizations SCPs ≈ management group policies, tags-based grouping ≈ resource groups (but no atomic RG delete — CloudFormation stacks are the closest analogue), and CloudControl/CloudFormation ≈ ARM. Key difference: Azure has one ARM control plane for everything; AWS control planes are per-service.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Where would each thing go?',
                  options: ['Subscriptions', 'Resource Groups', 'Management Groups', 'Tags'],
                  scenarios: [
                    { scenario: 'Your CIO wants a hard rule: no production storage account may be created in any region except North Europe, forever, for all teams.', correct: 2, explanation: 'Management groups apply policy at organisation scale with inheritance to every subscription under them — that is exactly what Azure Policy on a management group is for.', wrong: { 0: 'A subscription-scope policy only covers that sub; new subs would inherit nothing.', 1: 'Resource groups are per-deployment; you would have to repeat the policy hundreds of times.', 3: 'Tags describe resources but cannot enforce a rule.' } },
                    { scenario: 'Your orders API, its queue, its cache and its dashboard should be torn down together as one unit after a failed experiment.', correct: 1, explanation: 'Resource groups are the lifecycle boundary: one delete removes all contained resources in dependency order. This is the most common correct "why resource groups" answer.', wrong: { 0: 'Deleting a subscription is an administrative nuclear option, not a routine teardown.', 2: 'Management groups exist for policy/access, not lifecycle.', 3: 'Tags group things for billing/search but deleting them does not touch resources.' } },
                    { scenario: 'Finance wants a monthly report: cost of each project, even though tools from a project may live in two different resource groups.', correct: 3, explanation: 'Tags (like `project: fraud-detection`) survive resource group boundaries and feed cost analysis groups. Cross-RG projects are the classic case where tags are the answer.', wrong: { 0: 'Subscriptions are cost boundaries, but moving between them per project is an organisational change, not a report.', 1: 'Cost by resource group only works when the whole project fits in one group.', 2: 'Management groups aggregate subscriptions; too coarse for per-project attribution.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'ARM = Azure Resource Manager, the central control plane all clients use.',
                  'Resource provider = namespace owning a resource type (Microsoft.Compute, Microsoft.Web).',
                  'Azure Policy = rules evaluated by ARM (deny/audit/append); distinct from RBAC, which is authorisation.',
                  'Deployment = ARM record of a template execution with per-operation status and rollback.',
                  'Scope = level of the hierarchy where a role assignment or policy sits.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Everything is a resource; resource groups are lifecycle boundaries, not geographic ones.',
          'Portal, CLI, Bicep and Terraform all speak to the same ARM control plane.',
          'Management groups → subscriptions → resource groups → resources: policy and RBAC inherit top-down.',
          'RBAC is authorisation, Azure Policy is enforcement of rules — you usually need both.',
          'ARM creation is asynchronous (202 + polling); deployment records are your audit trail.',
        ],
        terminology: [
          { term: 'ARM', def: 'Azure Resource Manager — the central deployment/control-plane API' },
          { term: 'Resource group', def: 'Logical container with a shared lifecycle for related resources' },
          { term: 'Management group', def: 'Organisation-scale container for policy & RBAC across subscriptions' },
          { term: 'Subscription', def: 'Billing, quota and administrative boundary; belongs to a tenant' },
          { term: 'Azure Policy', def: 'Evaluate/enforce rules (deny, audit, append) at any hierarchy scope' },
          { term: 'RBAC', def: 'Role-based access control with inheritance down the hierarchy' },
        ],
        mentalModel:
          'Azure is nested boxes: policy and permission flow down the boxes, cost and lifecycle belong to the small boxes. ARM is the single doorman.',
        thirtySecondAnswer:
          'Azure organises everything as a resource inside resource groups, which live in subscriptions and management groups. The ARM control plane handles every create, update and delete regardless of the client, validating schema, RBAC and Azure Policy before the responsible resource provider provisions asynchronously. So I use subscriptions for billing/blast-radius isolation, resource groups for shared lifecycles, management groups for org-wide policy, and tags for anything that crosses those lines.',
        interview: [
          {
            kind: 'concept',
            question: 'What does "everything is a resource in ARM" buy you in practice, and where does it break down?',
            answer: 'One control plane means uniform validation, RBAC, policy, tagging and deployment semantics whatever tool you use — plus a consistent REST surface (PUT/PATCH with async polling). It breaks down in per-service nuances: not all providers support all ARM verbs (some resources can\'t be PATCHed, some lack listkeys), quotas are per-provider, and some operations (like VM guest actions) use non-ARM extensions.',
            explanation: 'Tests understanding that ARM is protocol, not UI.',
            testing: 'Whether you grasped that ARM is a control plane with real limitations rather than a buzzword.',
            commonWrong: 'Saying "ARM is the portal for resources" — ARM is the API layer; the portal is a client.',
          },
          {
            kind: 'concept',
            question: 'Resource group vs subscription vs management group — when is each the right boundary?',
            answer: 'Subscription for billing/quotas/security isolation and distinct admin estates; management group for org-scale policy and delegation; resource group for shared lifecycle and deployment cohesion of related resources.',
            explanation: 'Boundary placement is the daily job of an Azure engineer.',
            testing: 'Whether you design with the tool you have rather than one hammer.',
            commonWrong: 'Confusing resource group and subscription — e.g. trying to isolate cost with resource groups alone.',
          },
          {
            kind: 'concept',
            question: 'Can resources in the same resource group live in different regions?',
            answer: 'Yes. A resource group is a metadata container with no location semantics for its contents — its "location" only determines where its resource-group metadata is stored.',
            explanation: 'Common surprise for people coming from AWS regions.',
            testing: 'Factual precision about the model.',
            commonWrong: 'Believing a resource group forces co-location or that its location applies to children.',
          },
          {
            kind: 'scenario',
            question: 'A team wants to guarantee that no storage account created on the platform allows public network access. How do you implement it and where do you attach it?',
            answer: 'Define an Azure Policy effect Deny (or Modify for remediation) on `Microsoft.Storage/storageAccounts` properties.allowSharedKeyAccess/publicNetworkAccess and assign it at the management group scope covering all production subscriptions. Also audit existing accounts and use Modify to remediate in bulk.',
            explanation: 'Policy is the enforcement point for declarative rules, not RBAC or manual review.',
            testing: 'Knowledge of Azure Policy effects and scopes.',
            commonWrong: 'Assigning the policy per resource group (misses future ones) or using RBAC roles (RBAC grants, it does not enforce resource properties).',
          },
          {
            kind: 'scenario',
            question: 'Two applications share a SQL server but must deploy and fail independently. How do you structure resource groups and deployments?',
            answer: 'Separate resource groups (and ideally separate databases on a shared server) with independent Bicep modules. Databases deploy independently per app so one app\'s migration failure doesn\'t block the other. Tag both with `platform: orders` for shared cost attribution.',
            explanation: 'Lifecycle isolation at the smallest sensible boundary.',
            testing: 'Whether you can reason about blast radius of deployments.',
            commonWrong: 'One big resource group for "convenience" or one shared RG and one database to rule them all.',
          },
          {
            kind: 'followup',
            question: 'You delete a resource group and a deployment for an existing app is still running. What does ARM actually do, and what could go wrong?',
            answer: 'ARM queues deletes in dependency order (e.g. VM before its NIC and disks); in-flight creates in a running deployment can fail as their targets vanish. You may see 409/404 errors on the deployment. Since deletes are async, the resource group remains until all deletes finish. Safe practice: stop deployments, drain traffic, snapshot anything with unique data, then delete.',
            explanation: 'Async lifecycle semantics and failure modes of the control plane.',
            testing: 'Depth on ARM internals beyond the basics.',
            commonWrong: 'Assuming deletion is instantaneous and all at once, or that the deployment is cancelled automatically.',
          },
        ],
        sources: [
          { label: 'Azure Resource Manager docs', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/overview' },
          { label: 'Management groups', url: 'https://learn.microsoft.com/en-us/azure/governance/management-groups/overview' },
        ],
      },
      {
        id: 'azure-regions',
        title: 'Regions, Availability Zones & Fault Domains',
        priority: 'must',
        minutes: 12,
        summary:
          'Regions are geographic clusters of datacenters; availability zones inside a region are physically separated failure domains with independent power, cooling and networking — the unit you design HA around.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A region is a city; an availability zone is a different self-sufficient neighbourhood with its own power plant and internet lines — flood one, the other keeps running. Fault domains are buildings inside that neighbourhood. Data replication mirrors to the next city (paired region) for city-level disasters.',
              },
              {
                type: 'p',
                text: 'Each Azure **region** is a group of datacenters within a latency-optimised boundary. Inside selected regions, **availability zones (AZs)** are physically separate zones with independent power/cooling/networking, connected by high-bandwidth low-latency links. Within a zone, VMs are spread across **fault domains** (protects against rack/NIC/power failure) and **update domains** (protects against planned maintenance). Region pairs replicate in one direction for disaster recovery; not all services are zone-redundant by default — you must choose SKUs and tiers that are.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Zone-aware vs zone-redundant',
                text: 'A VM in zone 1 is in one zone only — it fails if that zone fails. Zone-redundant services (like Zonal SQL, Standard ZRS storage, App Service with ≥2 instances across zones) spread across zones so a single-zone loss doesn\'t take you down. "Zone-redundant" is a property of the SKU/service tier, not a global default.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Without this model there would be no vocabulary for "what happens if a rack, a datacenter or a whole region goes away" — and SLAs would be meaningless. Azure explicitly prices and documents reliability in terms of these units, so interviews expect you to reason: rack → fault domain, datacenter → AZ, city-pair → region pair.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How failures map to units',
            blocks: [
              {
                type: 'table',
                headers: ['Failure', 'Defended by', 'How you configure it'],
                rows: [
                  ['Rack / power / NIC', 'Fault domain', 'Availability set or spread VMs across zones'],
                  ['Planned host patching', 'Update domain', 'Availability set (up to 20 UDs), one reboots at a time'],
                  ['Datacenter loss', 'Availability zone or zone-redundant SKU', 'Zone-redundant (ZRS/zone-redundant tiers), or ≥2 VMs across zones'],
                  ['Region loss', 'Region pair + geo-redundancy', 'Geo-redundant storage, active geo-replication, DR plan in paired region'],
                ],
              },
              {
                type: 'p',
                text: 'Latency between zones is ~1–2 ms (traffic crosses the metro network). RTO/RPO then become your design targets: RTO = how fast can you restore service, RPO = how much data loss you tolerate. Geo-replication choices trade RPO against replication lag — geo-redundant storage (GRS) typically seconds-to-minutes RPO across the paired region.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure region ≈ AWS region; Azure AZ ≈ AWS AZ. Differences: (1) Azure pairs regions for guaranteed one-direction replication for some services, AWS has no strict pairing concept; (2) Azure "availability set" is a VM-only rack-diversity construct (like placing instances on separate underlying hardware) — in AWS you get fault diversity automatically within an AZ.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Design the reliability',
                  options: ['Availability set', 'Zone-redundant SKU', 'Region pair geo-redundancy', 'Two zones + ZRS'],
                  scenarios: [
                    { scenario: 'A legacy 3-tier app runs on 2 VMs; you want them not to reboot together during host maintenance and not share a single rack power supply.', correct: 0, explanation: 'Availability sets explicitly group the VMs across fault and update domains — designed exactly for host/rack diversity within a datacenter.', wrong: { 1: 'Zone redundancy needs multi-instance services that can spread; raw VMs would be 2 separate deployments, and ZRS is about storage.', 2: 'Region-pair geo-redundancy is DR-scale, overkill for surviving a host reboot.', 3: 'Two zones would indeed work but requires VMs to be aware of zones and duplicates data path-wise; classic answer for VMs is availability set.' } },
                    { scenario: 'A SQL transactional system must survive loss of an entire datacenter with minutes of RPO.', correct: 1, explanation: 'Use the zone-redundant tier (e.g. Azure SQL Database Zone Redundant) which synchronously replicates across zones, giving datacenter loss resilience with low RPO and low RTO.', wrong: { 0: 'Availability set protects rack-level, not datacenter-level failure.', 2: 'Region pair is for DR when the whole region is lost — an order of magnitude slower RTO and costlier.', 3: 'Two zones + ZRS describes the storage pattern but isn\'t the SQL service answer; "Two zones + ZRS" would be a partial description.' } },
                    { scenario: 'Backup requirement: survive a whole-region event and keep compliance residency in the same geopolitical area for backups.', correct: 2, explanation: 'Region pairs satisfy both: geo-replication goes to the paired region in the same geography (e.g. West Europe ⇄ North Europe), with replication in one direction for most services.', wrong: { 3: 'Two zones survive datacenter loss, not a whole-region outage.', 0: 'Availability sets are rack scale and cannot help with region events.', 1: 'Zone-redundant SKUs keep data inside one region.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'An order-processing service running on AKS in West Europe typically: uses zone-redundant AKS (nodes across 3 AZs), Premium ZRS storage for anything stateful, Azure SQL tier with zone redundancy, and Application Insights to observe availability per zone. Backups go to GRS so the paired region (North Europe) has current-enough data. DR runbook: redeploy Bicep to the paired region if a regional outage exceeds your RTO.',
              },
            ],
          },
        ],
        takeaways: [
          'Fault domain = rack-scale failure; update domain = planned maintenance; zone = datacenter-scale; region pair = DR.',
          'Zone redundancy is per-SKU/per-tier, never automatic.',
          'AZs are inside a region, connected by low-latency metro links; ~1–2 ms cross-zone.',
          'RTO/RPO vocabulary: geo-replication trades RPO for distance.',
          'Region pairs give compliant, predictable DR destinations.',
        ],
        terminology: [
          { term: 'AZ', def: 'Physically separate zone inside a region with independent power/cooling/networking' },
          { term: 'Fault domain', def: 'Grouping that shares a rack, power or NIC' },
          { term: 'Update domain', def: 'Grouping for planned maintenance reboot waves' },
          { term: 'ZRS / GRS', def: 'Zone-redundant / geo-redundant storage replication options' },
          { term: 'RTO / RPO', def: 'Recovery time objective / recovery point objective' },
          { term: 'Region pair', def: 'Paired Azure regions with prioritised replication for DR and compliance' },
        ],
        mentalModel:
          'Nested failure onion: rack → datacenter → region → geography. Choose SKU and topology per onion layer you want to survive.',
        thirtySecondAnswer:
          'Azure models failure in layers: fault domains and update domains inside a datacenter, availability zones across separate datacenter footprints within a region, and region pairs for geographical DR. When designing HA I pick zone-redundant SKUs where I want resilience inside one region and plan cross-region geo-replication for DR, keeping RTO and RPO targets explicit. Fault domain and update domain tuning still matters for legacy VMs via availability sets.',
        interview: [
          {
            kind: 'concept',
            question: 'Difference between an availability set and availability zones?',
            answer: 'Availability set keeps VMs on separate host hardware inside ONE datacenter (rack/diverse power, update domains). Availability zones place VMs in SEPARATE datacenter buildings inside the same region — a zone loss is survivable, a fault loss in a set is not.',
            explanation: 'Classic confusion question.',
            testing: 'You understand the physical failure model.',
            commonWrong: 'Calling them equivalent — they are different layers of the onion.',
          },
          {
            kind: 'concept',
            question: 'You deploy 3 VMs in a single availability zone. What have you guaranteed, and what haven\'t you?',
            answer: 'You\'ve guaranteed VM diversity across fault domains within one zone; you have NOT protected against loss of that zone — all three are down together.',
            explanation: 'Zone-local resilience vs cross-zone resilience.',
            testing: 'Whether you actually understand the layering.',
            commonWrong: 'Assuming one zone implies multi-datacenter diversity.',
          },
          {
            kind: 'concept',
            question: 'What is the difference between AZRS, ZRS, GRS and RA-GRS backups?',
            answer: 'ZRS: 3 copies across AZs, survives zone loss; AZRS is zone-redundant-archive (archive tier in ZRS). GRS: geo-replication to paired region (async); RA-GRS = GRS + read-only secondary. Each trades RPO/availability vs cost.',
            explanation: 'Storage replication tiers are a recurring interview probe.',
            testing: 'Precision on the replication tiers.',
            commonWrong: 'Assuming ZRS gives DR (it does not — data stays in one region).',
          },
          {
            kind: 'scenario',
            question: 'Your SQL database is in West Europe and you need a DR plan for a regional event. Describe two realistic designs and their trade-offs.',
            answer: 'Active geo-replication to the paired region (readable secondary, RPO seconds–minutes, manual or automatic failover) vs geo-redundant backups restored in paired region (cheaper, RPO hours, RTO longer). Also active-active with app-level data partitioning as an advanced option.',
            explanation: 'Trade-offs of synchronous vs async replication and cost.',
            testing: 'Practical DR design.',
            commonWrong: 'Claiming zone redundancy protects against regional failure.',
          },
          {
            kind: 'scenario',
            question: 'Your platform team requires every new production VM to be tagged with its zone and to have a second instance ready. How would you enforce that reliably?',
            answer: 'Azure Policy to deny VMs by location or without tag, plus VMSS with zone rebalancing (Automatic Zone-Redundant scaling) so instance counts survive zone loss, and Application Insights to verify.',
            explanation: 'Policy + the actual platform service (VMSS zones) rather than manual process.',
            testing: 'Combining governance with technical design.',
            commonWrong: 'Trying to enforce resilience by policy alone, or by manual runbook.',
          },
          {
            kind: 'followup',
            question: 'You deploy into a region without availability zones. What options remain for HA?',
            answer: 'Availability sets for VMs to cover fault/update domains, paired region replication for DR, and services that are HA-by-default. You cannot get zone-level protection if the region does not offer zones — the honest answer is to deploy into a zone-enabled region or accept the limitation explicitly.',
            explanation: 'Understanding region capabilities vary and honesty over pretending.',
            testing: 'Realistic practical judgement.',
            commonWrong: 'Claiming you can get zone redundancy without zones.',
          },
        ],
        sources: [
          { label: 'Regions & AZs overview', url: 'https://learn.microsoft.com/en-us/azure/reliability/availability-zones-overview' },
          { label: 'SLA for Azure VMs', url: 'https://www.azure.com/support/legalsla/sla-virtual-machines-v1.pdf' },
        ],
      },
    ],
  },
  {
    id: 'azure-m2',
    title: 'Compute Services',
    blurb: 'VMs, App Service, Functions, AKS, Container Apps and Container Registry — what each one is, and which to pick on an interview whiteboard.',
    lessons: [
      {
        id: 'azure-compute-options',
        title: 'VMs vs App Service vs Functions vs AKS vs Container Apps',
        priority: 'must',
        minutes: 16,
        summary:
          "Azure compute is a ladder of abstraction: VMs give you the OS, App Service gives you a runtime, Functions give you code-run-on-event, AKS gives you the Kubernetes control plane, Container Apps gives you containers-without-Kubernetes-complexity. Interviews test whether you pick by workload constraints, not by novelty.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Choosing compute is like choosing housing: a VM is buying land and building a house (you also fix the plumbing). App Service is a serviced apartment (rented, furnished, landlord maintains the building; you keep your stuff). Functions are hotel rooms billed per night you actually stay. AKS is renting your own apartment block with staff but you manage every flat. Container Apps is that same block with a building manager who handles the boring stuff.',
              },
              {
                type: 'p',
                text: 'Each service answers one question: **how much of the server do you want to own?** VMs: everything below the virtual hardware. App Service: you own app code and config; Azure owns OS patching, IIS/Kestrel hosting, scale-out. Azure Functions: you own a function that reacts to events; Azure owns everything else. Azure Kubernetes Service (AKS): you get managed Kubernetes — masters are Azure\'s, nodes are yours to manage. Azure Container Apps: containers with scale-to-zero and built-in ingress, no Kubernetes YAML exposed. Container Registry (ACR) is not compute — it stores the container images all the container services pull from.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'This lesson exists because "which compute service would you use?" is one of the most-asked Azure interview questions. The correct answer is never a single service — it is a chain of reasoning: OS control? legacy runtime? event-driven bursts? microservices with many moving parts? Team Kubernetes skills? The service follows from the constraints.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How they differ internally',
            blocks: [
              {
                type: 'table',
                headers: ['Service', 'You manage', 'Azure manages', 'Scale model', 'Typical price curve'],
                rows: [
                  ['VMs / VM Scale Sets', 'OS, patching, runtime, everything', 'Hardware, host, availability options', 'Manual or VMSS autoscale', 'Always-on per hour, even idle'],
                  ['App Service', 'App code, packages, config', 'OS, web server, patching, load balancing', 'Scale out/instances, autoscale rules', 'Always-on plan; Basic tier has no scale-to-zero'],
                  ['Functions', 'Function code + triggers/bindings', 'Everything: runtime, OS, patching, scaling', 'Event-driven scale controller, scale to zero (Consumption/Flex)', 'Pay per execution (serverless tiers)'],
                  ['AKS', 'Nodes, workloads, upgrades, RBAC config', 'Kubernetes control plane (API server, etcd)', 'HPA/cluster autoscaler/KEDA', 'Control plane free or per-tier + node costs'],
                  ['Container Apps', 'Container image, revision config', 'Kubernetes internals hidden, ingress, scaling (incl. KEDA)', 'Scale rules incl. to zero', 'Consumption plan, per-vCPU/second'],
                ],
              },
              {
                type: 'p',
                text: 'Two cross-cutting rules interviews check: (1) **Container Registry** (ACR) is the shared image store — AKS, Container Apps and even App Service (custom containers) pull from it; (2) **App Service Environment** (ASE) and Functions Premium/Dedicated exist when you need VNet injection or predictable capacity. Also know that AKS and Container Apps both sit on Kubernetes internally — Container Apps is opinionated and hides it, AKS exposes everything.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Compute decision tree',
                props: {
                  root: {
                    name: '🖥️ What kind of workload?',
                    note: 'Start from the constraints, not from the service you enjoyed using last. Ask about OS control, runtime, scaling pattern and team skills.',
                    children: [
                      { name: 'Need OS/OS-level install (legacy, agents, DB engine)',
                        note: 'VMs or VM Scale Sets. You own patching and hardening — usually a signal something is not cloud-native. Modern replacement: move that concern to PaaS if you can.',
                        children: [
                          { name: 'Many identical VMs', note: 'VM Scale Sets: identical instances from one template, autoscale and spread across zones/fault domains.' },
                          { name: 'One-off / snowflake', note: 'Single VM with availability set (or zone) — document it as legacy to migrate.' },
                        ] },
                      { name: 'Web app / API on a known runtime (.NET, Node, Python, Java)',
                        note: 'App Service: you get managed patching, deployments with slots, autoscale, easy custom domains and TLS. Default answer for lift-and-shift and modest-scale web apps.' },
                      { name: 'Event-driven code, short-lived, spiky or idle most of the day',
                        note: 'Azure Functions on Consumption or Flex Consumption: scales in (even to zero) with queue/HTTP load, pay per execution. Long-running or VNet-needing work → Functions Premium or Durable Functions.' },
                      { name: 'Many containerised microservices, full Kubernetes control needed',
                        note: 'AKS: you need cluster-level control, service mesh, GPU pools, or ecosystem tooling. Trade-off: you own node pools, upgrades and much more YAML.' },
                      { name: 'Container workloads, but you mainly want ingress + autoscaling without k8s ops',
                        note: 'Container Apps: containers with scale-to-zero, KEDA-driven scale rules, managed ingress and revisions — no cluster to run.' },
                    ],
                  },
                },
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Pick the compute service',
                props: {
                  title: 'Which compute service fits?',
                  options: ['App Service', 'Functions', 'AKS', 'Container Apps', 'VM Scale Sets'],
                  scenarios: [
                    { scenario: 'A legacy ASP.NET 4.8 Web Forms app that must run on IIS with a Windows installer for COM components; the team wants to cloud-host it with the least code change.', correct: 4, explanation: 'COM/native installs need OS-level control — App Service sandboxes that away. VMs (or VMSS if you need instances) are the honest answer; containerising legacy native deps is risky and App Service with code deployment would fail.', wrong: { 0: 'App Service on Windows runs many ASP.NET apps, but it cannot install system-wide COM components — sandbox restriction.', 1: 'Functions are for event-driven code, not hosting a Web Forms UI; also the same COM limit applies.', 2: 'Kubernetes adds heavy operational cost with no benefit here — and the native COM dep still needs OS control.', 3: 'Container Apps could host a Windows container image, but the classic interview answer for legacy native installs is VMs; also Web Forms porting into a container is a rewrite risk.' } },
                    { scenario: 'An HTTP API for an internal dashboard, deployed by a .NET team that knows nothing about containers; expected traffic is a few thousand requests/day with an office-hours peak.', correct: 0, explanation: 'App Service is the sweet spot: a known runtime, no container knowledge needed, slots for zero-downtime deploys, and modest pricing for a small always-on plan.', wrong: { 1: 'Functions would also serve HTTP but adds cold-start and per-execution licensing considerations for a plain always-on API — acceptable, but App Service is simpler for a whole API.', 2: 'AKS is overkill: no container skills, tiny scale, high ops burden.', 3: 'Container Apps presumes you build container images; the team does not.', 4: 'VMSS means the team now patches Windows every month — exactly what they wanted to avoid.' } },
                    { scenario: 'A nightly batch that processes uploaded invoice PDFs; it runs 20 minutes once a day, must not cost anything while idle, and can time out if needed.', correct: 1, explanation: 'Functions with scale to zero (Consumption/Flex Consumption) — pay per second/execution only when the batch runs, no idle cost, triggered by blob upload.', wrong: { 0: 'App Service always-on billing would charge 24h/day for 20 minutes of work; Basic tier has no scale-to-zero.', 2: 'An entire cluster for one daily job is the worst cost/ops trade-off in this quiz.', 3: 'Container Apps do scale to zero, but the trigger here is a blob upload — Functions binds blobs natively; Container Apps would need custom polling or KEDA blob scaler, more machinery for one job.', 4: 'A VM idles 23h40m per day; terrible cost fit.' } },
                    { scenario: 'Twelve .NET microservices with sidecars, gRPC between services, service-mesh policies, GPU node pool for one ML pod — the org runs Kubernetes clusters already.', correct: 2, explanation: 'Full cluster-level needs (mesh, GPU pools, cluster policy) are AKS territory, especially when a platform team already operates clusters.', wrong: { 0: 'App Service is single-app scoped; it cannot host 12 services with mesh policies in one place.', 1: 'Functions is per-function scope and would scatter 12 services with no shared cluster constructs.', 3: 'Container Apps covers many of these needs but hides the cluster, has no GPU pool story like AKS and is not where an org with existing Kubernetes platform investment lands.', 4: 'VMSS is raw infrastructure — you would rebuild Kubernetes by hand.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical mid-size .NET platform ends up with a mix, not one service: the main public API on App Service (team knows IIS/Kestrel, slots are enough), invoice processing and webhook receivers on Functions, a growing set of containerised services on Container Apps while the org evaluates AKS, and two legacy Windows VMs held alive by change-averse software. ACR stores all container images; the same ImagePull from ACR works for AKS, Container Apps and custom-container App Service.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'VMs ≈ EC2; VMSS ≈ EC2 Auto Scaling; App Service ≈ Elastic Beanstalk/ECS-on-Fargate-in-terms-of-abstraction; Functions ≈ Lambda (Azure Consumption ≈ Lambda, Premium ≈ Lambda with provisioned concurrency); AKS ≈ EKS; Container Apps ≈ App Runner + Fargate hybrid; ACR ≈ ECR.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'ACR = Azure Container Registry, stores container images (Basic/Standard/Premium tiers; Premium adds geo-replication and private endpoints).',
                  'App plan = App Service plan — the size-and-count definition of the compute your web app/function runs on.',
                  'Flex Consumption = current-generation serverless Functions plan with VNet support, fast scale and per-execution billing.',
                  'KEDA = event-driven autoscaler (built into Container Apps and usable in AKS) that scales pods on queue length/metrics.',
                  'Revision = a versioned snapshot of a Container Apps container; traffic can be split across revisions.',
                  'VM Scale Set (VMSS) = group of identical VMs from one template with autoscale and zone spread.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Pick compute by constraints (OS control? runtime? events? container ops appetite?) — never by fashion.',
          'Container Registry is the shared image source for AKS, Container Apps and App Service custom containers.',
          'App Service is the default lift-and-shift answer; Functions the default event-driven/spiky answer.',
          'AKS = you own the cluster ops; Container Apps = Kubernetes-like features with the cluster hidden.',
          'Scale-to-zero only exists in serverless tiers — App Service Basic/Standard keeps instances (and billing) warm.',
        ],
        terminology: [
          { term: 'ACR', def: 'Azure Container Registry — private Docker/OCI image registry' },
          { term: 'App Service plan', def: 'The instance size/count and OS that App Service apps and (dedicated) Functions run on' },
          { term: 'Flex Consumption', def: 'Serverless Functions hosting plan: scale to zero, VNet integration, per-execution billing' },
          { term: 'KEDA', def: 'Kubernetes-based event-driven autoscaler used by Container Apps and AKS' },
          { term: 'Revision', def: 'Immutable version of a Container Apps container with its own settings' },
          { term: 'VMSS', def: 'VM Scale Sets — autoscaling group of identical VMs' },
        ],
        mentalModel:
          'A ladder of abstraction: VM → App Service → Functions. Containers add a parallel ladder: AKS (raw) → Container Apps (managed). ACR feeds the whole container half.',
        thirtySecondAnswer:
          'I choose by constraint chain: legacy apps needing OS control get VMs or VMSS; plain web apps and APIs get App Service for managed patching and deployment slots; short-lived event-driven code gets Functions with scale-to-zero; full Kubernetes control (mesh, GPU pools, existing platform team) gets AKS; and container workloads wanting ingress plus autoscaling without cluster ops get Container Apps. All container images come from ACR. In interviews I state the trade I am making at each rung — mainly between operational ownership and control.',
        interview: [
          {
            kind: 'concept',
            question: 'When would you choose Container Apps over AKS, and what would change your mind back to AKS?',
            answer: 'Container Apps when you want containers + ingress + KEDA scaling (including to zero) without owning a cluster — small or medium microservice estates. Move to AKS when you need cluster-level constructs: custom CRDs/operators, service mesh at scale, GPU node pools, cluster-wide policy (e.g. OPA/Gatekeeper), specialised schedulers, or an existing Kubernetes platform team that wants full control.',
            explanation: 'Tests the boundary between managed-container and raw-Kubernetes.',
            testing: 'Whether you can articulate what "hiding the cluster" costs you.',
            commonWrong: 'Saying Container Apps is "AKS but cheaper" — the real difference is control surface and ops ownership, not just price.',
          },
          {
            kind: 'concept',
            question: 'Why is Container Registry required for AKS and Container Apps, and what tiers matter?',
            answer: 'Every container service needs the image somewhere pullable; ACR is the private OCI-compliant registry, integrated with Entra ID auth (managed identity pull, no admin password). Tiers: Basic (dev), Standard (throughput), Premium (geo-replication for multi-region pull speed, private endpoints, cache support for upstream registries).',
            explanation: 'The registry is the piece juniors forget when whiteboarding container architectures.',
            testing: 'Attention to the supporting service nobody names but every container design needs.',
            commonWrong: 'Mentioning Docker Hub or assuming images are stored inside the compute service.',
          },
          {
            kind: 'concept',
            question: 'What does "PaaS" actually remove, in the specific case of App Service?',
            answer: 'It removes OS provisioning/patching, web server install/config, TLS termination plumbing, load balancing and instance health management. It keeps: your app code, app settings/secrets, scaling decisions (instance count) and dependencies. So you still own app-level perf and config, not the box.',
            explanation: 'Clarifies the split of responsibility — the heart of the PaaS question.',
            testing: 'Whether you can split ownership of concerns precisely.',
            commonWrong: 'Saying "Azure manages everything" — app runtime version, dependencies and scaling policy remain yours.',
          },
          {
            kind: 'scenario',
            question: 'A team deploys .NET APIs to App Service behind Application Gateway. Traffic doubles every month and they now also run a Node.js frontend. What do you recommend moving and why?',
            answer: 'Keep App Service if runtimes are simple and deploys are slots-based; but with growth and mixed runtimes, containerising both onto one ACR-backed Container Apps (or App Service for Containers) simplifies multi-runtime hosting and lets images be the single deployable. If they later need service-to-service mTLS, mesh semantics or GPU work, AKS becomes the evolution path. Scale: switch plan autoscale to KEDA-driven (Container Apps) or App Service autoscale rules.',
            explanation: 'Tests progression planning, not a single-service answer.',
            testing: 'Design under growth, not just initial pick.',
            commonWrong: 'Jumping straight to AKS without naming the actual cluster-level need.',
          },
          {
            kind: 'scenario',
            question: 'Finance wants the compute bill down 40%. What are the three biggest levers in a mixed compute estate?',
            answer: 'Move spiky/idle workloads to serverless (Functions Flex/Container Apps scale-to-zero) so nothing idles; right-size App Service plans (merge multiple small plans, drop oversized SKUs, use autoscale out/in windows); and for AKS use spot node pools for interruptible work plus cluster autoscaler to drain idle nodes. Dev/test gets start/stop schedules or auto-shutdown.',
            explanation: 'Cost questions test whether you know how billing units work per service.',
            testing: 'Cost reasoning grounded in billing mechanics.',
            commonWrong: 'Naming discounts (reservations) as levers, when the real levers are architecture and topology.',
          },
          {
            kind: 'followup',
            question: 'If I told you this app must stay within one region for latency, but be deployable as one unit, which pick from your list changes?',
            answer: 'It mostly pins scaling and deployment topology, not the service: App Service with 2+ instances across zones still satisfies it; Container Apps environments are region-scoped too. What changes is the DR story — you cannot lean on multi-region load; you rely on zone-redundant SKUs and the paired-region plan from the fundamentals lesson.',
            explanation: 'Distinguishes compute choice from resilience architecture.',
            testing: 'Whether you separate concerns cleanly instead of mixing resilience into compute choice.',
            commonWrong: 'Claiming a specific compute service gives cross-region resilience on its own.',
          },
        ],
        sources: [
          { label: 'Azure App Service overview', url: 'https://learn.microsoft.com/en-us/azure/app-service/overview' },
          { label: 'Functions hosting plans', url: 'https://learn.microsoft.com/en-us/azure/azure-functions/flex-consumption-plan' },
          { label: 'Container Apps overview', url: 'https://learn.microsoft.com/en-us/azure/container-apps/overview' },
          { label: 'Azure Kubernetes Service', url: 'https://learn.microsoft.com/en-us/azure/aks/what-is-aks' },
        ],
      },
      {
        id: 'azure-app-service',
        title: 'App Service: Plans, Slots & Request Flow',
        priority: 'must',
        minutes: 13,
        summary:
          "App Service is Azure's managed web hosting: an App Service plan defines the instances, deployment slots let you swap versions with zero-downtime and instant rollback, and requests flow through a front-end/load-balancer layer onto your worker in Kestrel or IIS.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'An App Service plan is a floor of an office building: it defines how many desks of what size exist (instance count, SKU). Apps are tenants on that floor — several apps can share one floor and its capacity. Deployment slots are adjacent offices with the same furniture: you move your new version in, test it, then swap nameplates with the live office in seconds.',
              },
              {
                type: 'p',
                text: 'You deploy an app (code zip, git, CI, or a custom container) into an **App Service plan** — the compute contract (SKU like Premium P1v3, instance count, zone redundancy option). Multiple apps in one plan share its instances. Each app gets default domain `*.azurewebsites.net`, managed TLS, and **deployment slots**: staging, canary, etc., which are live apps you can **swap** with production — Azure warms the target and flips the routing, so rollback is swapping back. Slots are the single most-interviewed App Service feature.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Slots solve a real problem: blue/green with a database-connection-string mismatch, or cold-start-after-deploy, is where naive deploys fail. Swap pre-warms the new code and can carry slot-specific settings (connection strings marked "deployment slot setting") with it — so staging can point at staging DB and prod swap keeps prod secrets.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How requests and deploys actually flow',
            blocks: [
              {
                type: 'steps',
                title: 'An HTTP request through App Service',
                steps: [
                  { node: 'DNS', packet: 'A/CNAME', narration: 'Custom domain resolves', detail: 'Your domain CNAMEs to your-app.azurewebsites.net; Azure managed DNS/TLS terminates here with SNI. Front Door or App Gateway could sit in front for WAF/global routing.' },
                  { node: 'Front-end LB', narration: 'App Service front ends load balance', detail: 'The plan\'s instances sit behind a front-end layer with the same public endpoint; you never manage the VMs. HTTPS certificate (App Service Managed Certificate or Key Vault cert) is served here.' },
                  { node: 'Worker (Kestrel/IIS)', packet: 'HTTP', narration: 'Request arrives at your app process', detail: 'On Windows, IIS hosts your app (in-process For ASP.NET Core or w3wp for classic); on Linux, OCI containers or Oryx builds run Kestrel. Your code sees standard ASP.NET middleware pipeline.' },
                  { node: 'VNet integration', narration: 'Outbound calls to private resources', detail: 'App Service VNet integration (regional VNet) routes outbound calls through your VNet so the API can reach Private-Endpoint SQL or Redis. Inbound private hosting is a different feature — App Service can be fronted by private endpoints with Private Link.' },
                  { node: 'Logs/metrics', packet: 'telemetry', narration: 'Logs and metrics stream out', detail: 'HTTP logs, App Insights SDK data and platform metrics flow to App Insights/Log Analytics — your observability hook without touching infra.' },
                ],
              },
              {
                type: 'code',
                lang: 'bash',
                code: '# Create plan, app, slot and swap — the CLI flow you should recognise\naz appservice plan create -g orders-prod -p orders-plan --sku P1v3 --is-linux\naz webapp create -g orders-prod -p orders-plan -n orders-api --runtime "DOTNET:8"\naz webapp deployment slot create -n orders-api --slot staging\naz webapp deployment slot swap -n orders-api --slot staging --target-name production\ngit config azure.git-rev-validate false  # not needed; showing deploy sources exists',
                caption: 'Plan → app → slot → swap: the four-command core of App Service lifecycle',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Warm-swap deployment (slots)',
                props: {
                  steps: [
                    { node: 'dev/CI', packet: 'build', narration: 'New build deployed to staging slot', detail: 'CI pushes to staging, a live app with its own URL. You can run smoke tests, and slot-specific settings (e.g. staging connection string) stay in staging.' },
                    { node: 'warm-up', narration: 'Azure pre-warms the target instance', detail: 'Swap triggers instance warm-up so the first real user does not pay cold-start. This is a big reason slots beat plain restarts.' },
                    { node: 'swap', packet: 'flip', narration: 'Routing flipped between slots', detail: 'Swap exchanges the hostnames\' binding, not the binaries — production hostname now serves the new bits. No downtime window by design.' },
                    { node: 'verify', narration: 'Monitor, then either stay or roll back', detail: 'If something breaks, swap back: instant rollback. Also use traffic-percentage slot "swap with preview" for gradual exposure.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A common production setup: one Premium P1v3 plan with 2 instances (zone-redundant where available), VNet integration for access to Private-Endpoint SQL, App Insights wired with sampling, and a CI pipeline that deploys to `staging`, runs e2e smoke tests, then swaps to production. Secrets come from Key Vault via managed identity (system-assigned) — no connection strings in appsettings.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'App Service ≈ Elastic Beanstalk for the "managed web host" idea; deployment slots ≈ a built-in, simpler Elastic Beanstalk environment swap (or CodeDeploy blue/green). VNet integration ≈ VPC connectivity from Lambda/ECS via private subnets. Managed certs ≈ ACM.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Slot = parallel deployment environment of the same app, swap-able with production.',
                  'Deployment slot setting = app setting marked to stay with a specific slot across swaps.',
                  'VNet integration = App Service feature routing outbound calls through your VNet.',
                  'ASE = App Service Environment — single-tenant VNet-deployed App Service for strict isolation.',
                  'Always On = keep-alive flag required for things like continuous webjobs or warm instances on some tiers.',
                  'Oryx = Linux App Service build system that detects and builds runtimes on deploy.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Plan = compute (SKU and instance count); app lives in the plan; multiple apps may share one plan.',
          'Slots are built-in blue/green: warm swap, instant rollback, slot-sticky settings.',
          'Windows vs Linux hosting differs: IIS in-process vs OCY Linux runtimes/containers.',
          'VNet integration is for outbound access to private resources; inbound private is via Private Endpoints.',
          'Secrets to Key Vault via managed identity; connection strings in appsettings are anti-pattern.',
        ],
        terminology: [
          { term: 'Slot', def: 'Parallel environment of the same app, swappable with production' },
          { term: 'Swap', def: 'Warm routing flip between slots for zero-downtime deploy/rollback' },
          { term: 'VNet integration', def: 'Routes app outbound traffic through a VNet' },
          { term: 'ASE', def: 'App Service Environment — dedicated, VNet-injected single-tenant App Service' },
          { term: 'Always On', def: 'Setting to keep warm-hosted app alive instead of idling out' },
        ],
        mentalModel:
          'One plan is a floor of desks (instances). Apps are tenants, slots are twin offices you swap nameplates with.',
        thirtySecondAnswer:
          'App Service is managed web hosting: an App Service plan gives me instances with managed patching, my code gets deployed to apps in that plan, and deployment slots let me push to staging, warm-swap into production with instant rollback, and keep secrets per slot via slot settings. Requests come in through a front-end layer to Kestrel or IIS on worker instances; with VNet integration my app can reach private resources like SQL behind a Private Endpoint while observability ships to App Insights automatically.',
        interview: [
          {
            kind: 'concept',
            question: 'What is a deployment slot, and what does swapping actually move?',
            answer: 'A slot is a parallel live app instance of the same App Service (its own hostname, app settings, and possibly its own plan size on some tiers). Swap flips the hostname routing between slots — it does not redeploy bits. With "deployment slot settings" app settings stick to their slot and travel across swaps accordingly.',
            explanation: 'Core PaaS feature, extremely commonly probed.',
            testing: 'Does the candidate know swap is a routing flip, plus sticky settings?',
            commonWrong: 'Saying it copies files or restarts the app in place.',
          },
          {
            kind: 'concept',
            question: 'Why do you typically pick Premium (Pv3) over Basic tier for a production API?',
            answer: 'Premium gives autoscale, ≥2 instances for SLA (Basic is 1 instance, no SLA), zone redundancy availability, deployment slots (Basic has none), more powerful SKUs and VNet integration. Production without slots means deploy-downtime — that alone usually rules Basic out.',
            explanation: 'SKU awareness is a real interview differentiator.',
            testing: 'Practical tier/SLA/slots relationships.',
            commonWrong: 'Picking Basic "because cheap" with no slots awareness or SLA consideration.',
          },
          {
            kind: 'concept',
            question: 'Can App Service live entirely inside your private network? How does inbound vs outbound differ?',
            answer: 'Yes, inbound: attach a Private Endpoint to the app, disable public network access, resolve via private DNS zone privatelink.azurewebsites.net. Outbound: VNet integration routes calls into your VNet. They are separate features — a common interview trap.',
            explanation: 'Private networking is a big interview topic.',
            testing: 'Precision on inbound private endpoints vs outbound VNet integration.',
            commonWrong: 'Mixing up VNet integration (outbound) with private endpoints (inbound).',
          },
          {
            kind: 'scenario',
            question: 'You release an app that works in staging but throws on a missing database connection string in production. How do you prevent this class of bug?',
            answer: 'Use slot-specific app settings: mark prod-only connection strings/app settings as "deployment slot setting" so swap carries only staging ones to staging and prod ones stay in prod. Better: stop using connection strings in appsettings entirely — use managed identity + Azure SQL/Key Vault reference, and inject environment-specific config via slot or environment variables through IaC. Validate with smoke tests in staging before swap.',
            explanation: 'Realistic config-drift debugging.',
            testing: 'Whether they understand sticky settings and secret management.',
            commonWrong: 'Suggesting "add it to appsettings.json" — that pushes secrets into source control.',
          },
          {
            kind: 'scenario',
            question: 'A deploy swapped in and CPU is at 90% for 3 minutes after (warm-up) then settles. Users see timeouts. How do you fix the design?',
            answer: 'Use swap with preview (slot-level warm-up and gradual traffic), increase instance count or use a slightly larger plan with autoscale to absorb warm-up, and ensure ApplicationInitialization/warm-up code runs before swap completes (swap blocks until warm-up, or use swap-with-preview so you can control when). Also set Always On and add Application Insights to distinguish cold-start from genuine perf regression.',
            explanation: 'Realistic warm-up problem.',
            testing: 'Practical handling of deployment warm-up and SLA.',
            commonWrong: 'Assuming swap fully guarantees no spike — warm-up is a real, common surprise.',
          },
          {
            kind: 'followup',
            question: 'If I put Front Door in front of your App Service, what changes in your slot workflow?',
            answer: 'Front Door (global, L7) keeps its routing rules but the origin becomes your app\'s azurewebsites.net hostname; swap still works but Front Door may cache or hold connections — you need origin health checks and correct TTL/cache rules, and ideally a dedicated Front Door origin-group per slot so swap doesn\'t confuse routing. Also configure private-link origin if you disable public access.',
            explanation: 'Layering global load balancer on top of slots has non-obvious interactions.',
            testing: 'Depth on multi-layer traffic management.',
            commonWrong: 'Thinking Front Door automatically discovers slot swaps — you must configure origin groups and health checks.',
          },
        ],
        sources: [
          { label: 'App Service deployment slots', url: 'https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots' },
          { label: 'App Service plans', url: 'https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans' },
          { label: 'VNet integration', url: 'https://learn.microsoft.com/en-us/azure/app-service/overview-vnet-integration' },
        ],
      },
      {
        id: 'azure-functions',
        title: 'Azure Functions: Triggers, Bindings & Scaling',
        priority: 'must',
        minutes: 15,
        summary:
          "Azure Functions is event-driven serverless compute: a trigger starts code (HTTP, queue, blob, timer), input/output bindings connect it to data without boilerplate, and the scale controller reacts to the trigger source — including scaling to zero on serverless plans.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A function is a door with a bell. The bell is the trigger (queue message, HTTP call, timer, blob upload); the mail slot by the door is the binding — inbound mail (input binding) and outbound mail (output binding) arrive/leave without you manning the door. The concierge (Azure) decides how many copies of the door-bell setup exist based on how often the bell rings.',
              },
              {
                type: 'p',
                text: 'A **trigger** is what starts the function — it is the one mandatory binding. **Input/output bindings** are declarative connections to data services (blob, Service Bus, Table, Event Hub, Cosmos DB) so you write the business logic, not the SDK plumbing. Hosting plans trade control for cost: **Consumption** (per-execution, scale to zero, ~default), **Flex Consumption** (modern serverless with faster scale and VNet), **Premium** (pre-warmed instances, VNet), **Dedicated** (runs on an App Service plan), and **Container Apps hosting** for containerised functions. The **scale controller** watches the trigger source (queue length, incoming requests, event lag) and adds/removes instances.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Cold start is plan-dependent, not myth',
                text: 'Consumption spins down idle instances; the first request after idle pays JIT + instance spin-up (hundreds of ms to seconds, worse for heavy runtimes like Java). Premium keeps pre-warmed instances. Flex Consumption has faster cold starts. Design-wise: minimise dependencies, use AOT/trimming for .NET, or pay for Premium if latency matters.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How a queue-triggered function actually runs',
            blocks: [
              {
                type: 'steps',
                title: 'From queue message to completed invocation',
                steps: [
                  { node: 'Producer', packet: 'enqueue', narration: 'Service sends a message', detail: 'e.g. order service inserts a message into a Storage Queue or Service Bus queue (or a blob is uploaded, or Event Grid delivers). Nothing needs to be running yet.' },
                  { node: 'Scale controller', packet: 'monitor', narration: 'Scale controller sees trigger backlog', detail: 'Watches queue length / event lag. Adds instances when backlog or concurrency demand rises, removes them when idle — this is why Functions handles bursts without your config.' },
                  { node: 'Listener', packet: 'dequeue', narration: 'Function host polls/deduplicates the trigger', detail: 'The Functions host runs a listener per trigger type. For queues it uses a lock (peek-lock on Service Bus, visibility timeout on Storage Queues) while your function runs.' },
                  { node: 'Your code', narration: 'Function executes with bindings resolved', detail: 'Bindings materialise as parameters; you just code against them. Async code matters — a synchronous blocking work item wastes concurrency.' },
                  { node: 'Retry or DLQ', packet: 'ack/poison', narration: 'Success → message removed; failure → retry policy', detail: 'On failure the message is returned and retried per policy (Service Bus: maxDeliveryCount, then Dead-Letter Queue). Consumption for Storage Queues defaults to 5 tries then moves to a `poison` queue.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: '// .NET isolated worker model (modern Functions)\n[Function("ProcessOrder")]\npublic async Task Run(\n    [ServiceBusTrigger("orders", Connection = "ServiceBus")] ServiceBusReceivedMessage msg,\n    [BlobOutput("processed/{rand-guid}.json", Connection = "Storage")] string output)\n{\n    var order = JsonSerializer.Deserialize<Order>(msg.Body);\n    await _processor.HandleAsync(order);          // idempotent handler\n    // return = signal success -> message removed; throw -> retry/DLQ per policy\n}',
                caption: 'Trigger + bindings: the SDK plumbing is declarative, you write only logic',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Scale controller reacts to load',
                props: {
                  steps: [
                    { node: 'idle', narration: '0 instances (scale to zero)', detail: 'Serverless plans shrink to zero when idle. Cost is zero; next trigger pays cold start.' },
                    { node: '100 msg burst', packet: 'queue: 100', narration: 'Backlog detected', detail: 'Scale controller samples queue depth/concurrency and decides target instance count per plan limits.' },
                    { node: 'scale out', packet: '+4 instances', narration: 'Instances added', detail: 'Scale-out is not instant (tens of seconds) — long-running triggers or non-idempotent work should be sized for that.' },
                    { node: 'backlog cleared', narration: 'Scale-in after idle window', detail: 'Instances drain gracefully. In-flight messages finish; new work flows to remaining instances.' },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Durable Functions is the standard answer for multi-step workflows that Functions alone cannot express — orchestrator functions coordinate activity functions with checkpoints (durable execution: replay-based state, so orchestrator code must be deterministic), supporting patterns like fan-out/fan-in, human interaction (wait for external event), and function chaining.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic .NET estate: an HTTP "orders" API on App Service puts validated orders on a Service Bus queue; a queue-triggered Function consumes with retry policy and DLQ; Durable Functions orchestrates the multi-step fulfilment (reserve stock → charge payment → email, with compensation). Blob-triggered Functions handle invoice OCR. Timer triggers run nightly reconciliation. Everything authenticates via managed identity, never connection strings.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Functions ≈ Lambda. Triggers ≈ event sources (SQS trigger ≈ Lambda with SQS event source mapping). Consumption ≈ standard Lambda; Premium ≈ provisioned concurrency; Durable Functions ≈ Step Functions (but coded inline). Bindings ≈ Lambda event/payload mapping plus a bit of SDK abstraction. Max execution limits differ: Lambda 15 min hard cap; Functions Consumption 10 min default (configurable), Premium/Dedicated can run longer, and Durable orchestrations can run for days.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Functions troubleshooting picks',
                props: {
                  title: 'Which knob fixes it?',
                  options: ['Switch to Premium plan', 'Add message idempotency', 'Raise maxDeliveryCount / fix DLQ handling', 'Make function code faster / AOT'],
                  scenarios: [
                    { scenario: 'Your function is invoked twice for one payment message during a scale event; the payment is now double-charged.', correct: 1, explanation: 'Delivery semantics for queues is at-least-once — duplicates and re-delivery are normal. The fix is idempotency at the handler (idempotency key per message), which is the industry-correct answer for any queue.', wrong: { 0: 'Premium solves cold starts, not duplicate delivery.', 2: 'Delivery count governs how many redeliveries before DLQ, not duplicate parallel delivery, and raising it makes retries worse.', 3: 'Faster code does not make delivery semantics any safer.' } },
                    { scenario: 'Your HTTP-triggered API is user-facing and the first request after quiet periods takes 2.5 seconds.', correct: 0, explanation: 'Classic cold start: pre-warmed instances on Premium (or Flex with always-ready instances) remove the idle-spindown tax for latency-sensitive HTTP functions.', wrong: { 1: 'Idempotency keys are about duplicate delivery, not latency.', 2: 'Delivery count is queue retry config, irrelevant to HTTP cold start.', 3: 'Shaving milliseconds helps but cannot fix an instance cold spin-up; pre-warming is the real fix.' } },
                    { scenario: 'A poison message keeps re-entering the queue 6 times, filling logs, and is stuck.', correct: 2, explanation: 'That is maxDeliveryCount exhaustion — after the limit the message goes to the dead-letter queue (or `poison` queue for Storage Queues). Fix root cause and handle/re-inject DLQ messages deliberately.', wrong: { 0: 'Switching plans does not change poison-message semantics.', 1: 'Idempotency is about duplicates, not about a message that always fails.', 3: 'Performance tuning does not help a message that deterministically throws.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Trigger = the event source that starts a function (mandatory).',
                  'Binding = declarative input/output connection to another service.',
                  'Scale controller = component deciding how many host instances to run based on trigger source.',
                  'Flex Consumption = modern serverless hosting: fast scale, VNet, per-execution billing.',
                  'Durable Functions = orchestration extension with durable/checkpointed workflows.',
                  'Isolated worker model = modern .NET hosting where Functions run in a separate process from the host.',
                  'DLQ / poison queue = where a message goes after exceeding delivery attempts.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Trigger is mandatory and defines scaling; bindings are the declarative plumbing.',
          'Hosting plan determines scaling behaviour, cold start and price model — pick consciously.',
          'Queue-driven Functions are at-least-once: idempotency is mandatory, not optional.',
          'Scale-out reacts to trigger backlog; design for non-instant scaling and long-running limits.',
          'Durable Functions for multi-step, stateful workflows — fan-out, chaining, human approval.',
        ],
        terminology: [
          { term: 'Trigger', def: 'Event source that starts a function (HTTP, queue, blob, timer, event)' },
          { term: 'Binding', def: 'Declarative input/output connection to a data service' },
          { term: 'Scale controller', def: 'Decides instance count by monitoring trigger source backlog' },
          { term: 'Durable Functions', def: 'Orchestrator/activity workflows with checkpointed, replayable state' },
          { term: 'Flex Consumption', def: 'Serverless plan: fast scale, VNet integration, per-execution billing' },
          { term: 'Poison queue', def: 'Storage-queue analogue of Service Bus DLQ after max delivery attempts' },
        ],
        mentalModel:
          'Function = code behind a doorbell. Trigger is the bell, bindings are the mail slots, the scale controller is a concierge hiring/casING bell-ringers by how loud the doorbell rings.',
        thirtySecondAnswer:
          'Azure Functions is event-driven serverless: I define functions with a trigger (HTTP, Service Bus, blob, timer) and use bindings to connect to data services declaratively. Each hosting plan trades cost for control — Consumption/Flex scale to zero with per-execution billing, Premium keeps pre-warmed instances, Dedicated runs on an App Service plan. The scale controller watches the trigger source and scales out on backlog — including to zero. Because queue delivery is at-least-once, handlers must be idempotent and failures flow through retries to the DLQ; for multi-step workflows Durable Functions gives checkpointed orchestrations.',
        interview: [
          {
            kind: 'concept',
            question: 'How does the Functions scale controller decide to scale out and in?',
            answer: 'It monitors the trigger source — queue depth, HTTP request concurrency, event hub lag, blob arrival rate. When concurrency demand exceeds what current instances handle, it adds instances (bounded by plan max). When idle, serverless plans scale to zero; dedicated plans stay warm. Scale-out is not instant — design for latency on burst and use partition-friendly triggers for high throughput.',
            explanation: 'The core serverless mechanics question.',
            testing: 'Grasp of the monitoring-driven scaling loop.',
            commonWrong: 'Saying "Functions magically auto-scales" with no trigger-source model.',
          },
          {
            kind: 'concept',
            question: 'What is the difference between Consumption, Flex Consumption and Premium plans?',
            answer: 'Consumption: classic per-execution, scale to zero, limited networking. Flex Consumption: modern successor — faster scale, larger instance options, VNet integration, always-ready instances, still per-execution. Premium: pre-warmed instances (no cold start), more memory, VNet, but you pay for idle reserved capacity. Dedicated: runs on an App Service plan (shared with other apps).',
            explanation: 'Plan fluency matters in real sizing interviews.',
            testing: 'Current naming and plan distinction.',
            commonWrong: 'Describing only Consumption as if it were the only option; or inventing "Durable plan".',
          },
          {
            kind: 'concept',
            question: 'When does a queue-triggered function end up with a message in the DLQ, and what should your handler do?',
            answer: 'After the message exhausts maxDeliveryCount failed attempts — Service Bus moves it to the Dead-Letter Queue (Storage Queues: poison queue). Your design should monitor DLQ depth, inspect DeliveryCount and exception details, fix the root cause, and decide re-injection or archiving — not just requeue blindly.',
            explanation: 'Interview staple for queue reliability.',
            testing: 'Whether they treat DLQ as an operational surface.',
            commonWrong: 'Ignoring DLQ monitoring or re-enqueueing in a tight loop.',
          },
          {
            kind: 'scenario',
            question: 'A payment-processing Function is invoked twice for the same order id during a scale-out event, causing a double charge. How do you prevent this class of bug permanently?',
            answer: 'At-least-once delivery means duplicates are normal, so make handlers idempotent: store an idempotency key (order id + message id) in a durable store (Cosmos/SQL/Table) with a unique constraint, and short-circuit if present. Also use Service Bus duplicate detection where possible, and make the payment call itself idempotent via a idempotency header. Retries will re-deliver so pure in-process locks will not help.',
            explanation: 'Classic distributed-systems failure mode.',
            testing: 'Whether they know at-least-once and design accordingly.',
            commonWrong: 'Trying to configure "exactly-once" delivery or assuming one instance per message guarantees uniqueness.',
          },
          {
            kind: 'scenario',
            question: 'You replaced a 2-minute background job with a queue-triggered Function and now see high cost and occasional timeouts. What is likely and what do you change?',
            answer: 'Long-running work on serverless plans is the wrong fit — consider Functions Premium/Dedicated or Durable Functions (split long work into checkpointed activities), or move it to a VM/Container App. Cost rises because the instance is busy per second and scale-out multiplies it. Optimise: reduce per-call runtime, use batching, avoid blocking synchronous code, and check host-level concurrency settings.',
            explanation: 'Runtime/plan mismatch diagnosis.',
            testing: 'Sizing serverless workloads correctly.',
            commonWrong: 'Blindly increasing timeout limits rather than restructuring.',
          },
          {
            kind: 'followup',
            question: 'If I asked you to move this workload to Container Apps, what would change in your design?',
            answer: 'You would containerise the app (HTTP or queue-driven) and use KEDA scale rules instead of the Functions scale controller; bindings would be replaced with SDK calls (or Dapr components for pub-sub/state). You get the same scale-to-zero and faster cold start (containers are heavier, so check), full process control, and can host long-running jobs better. Durable Functions workflows would need a substitute (Dapr workflow or a state machine).',
            explanation: 'Tests whether they can port a serverless design.',
            testing: 'Model translation between compute paradigms.',
            commonWrong: 'Thinking bindings exist in Container Apps or that Durable Functions runs unchanged.',
          },
        ],
        sources: [
          { label: 'Azure Functions triggers & bindings', url: 'https://learn.microsoft.com/en-us/azure/azure-functions/functions-triggers-bindings' },
          { label: 'Durable Functions overview', url: 'https://learn.microsoft.com/en-us/azure/azure-functions/durable/durable-functions-overview' },
          { label: 'Function hosting plans', url: 'https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale' },
        ],
      },
      {
        id: 'azure-aks',
        title: 'AKS Essentials',
        priority: 'good',
        minutes: 12,
        summary:
          "AKS is managed Kubernetes: Azure runs the control plane, you run node pools and workloads. Interviews expect the shape (pods, services, ingress, node pools, upgrades) rather than deep k8s internals — the differentiator is knowing what you own and what Azure handles.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'AKS is renting an apartment block where the landlord (Azure) maintains the building, lifts and security (control plane, API server, etcd), but you are responsible for anything inside your flat (nodes running pods) — the furniture you install, the wiring between rooms, and how you upgrade your flat\'s systems.',
              },
              {
                type: 'p',
                text: 'You get a **cluster** with managed control plane (free tier or Standard/Premium with SLA), and one or more **node pools** — sets of VMs (system pool and user pools, optional spot pools for cheap interruptible work). Pods are scheduled onto nodes; workloads are exposed via **Services** (ClusterIP, LoadBalancer → creates an Azure LB) or **Ingress** (L7 routing, typically NGINX or Azure Application Gateway/AGIC). Storage via Persistent Volumes backed by Azure Disks/Azure Files. Scaling three ways: HPA (pods), vertical, cluster autoscaler (nodes), KEDA (event-driven).',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'AKS matters in interviews because it tests whether you know the boundary: control plane free of ops, but everything on nodes — security, upgrades, node pool health — is your job. The usual production baseline: system + user node pools, zone spread, Azure CNI or overlay networking, Key Vault CSI driver for secrets, managed identity (workload identity) for pod auth.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How a request reaches a pod',
            blocks: [
              {
                type: 'steps',
                title: 'Public request to a pod behind ingress',
                steps: [
                  { node: 'DNS', packet: 'A record', narration: 'Static public IP of the LB/ingress', detail: 'The cluster\'s LoadBalancer service or ingress controller gets a public IP (or a Private IP for internal); DNS points a record at it.' },
                  { node: 'Azure LB', narration: 'L4 load balances to ingress controller pods', detail: 'Standard Load Balancer health-probes and spreads across nodes; with multiple zones the LB is zone-redundant.' },
                  { node: 'Ingress pod', packet: 'HTTP', narration: 'L7 routing rules apply', detail: 'NGINX (or App Gateway via AGIC, or Istio ingress) matches Host/path, applies TLS, adds headers/rate limits, then proxies to a backend Service.' },
                  { node: 'Target pod', narration: 'Service routes to a healthy pod', detail: 'ClusterIP service picks a ready pod matching label selectors; readiness gates prevent routing to non-ready pods.' },
                  { node: 'CNI networking', narration: 'Pod-to-pod routing', detail: 'Azure CNI (real VNet IPs, easier VNet comms, more IP planning) vs overlay/kubenet (pod CIDR overlay, fewer IPs, NAT for outbound). Choice matters for IP exhaustion and VNet integration questions.' },
                ],
              },
              {
                type: 'code',
                lang: 'bash',
                code: '# Minimal production-shaped cluster\naz aks create -g rg-platform -n aks-prod \\\n  --node-count 3 --zones 1 2 3 \\\n  --enable-cluster-autoscaler --min-count 3 --max-count 10 \\\n  --enable-oidc-issuer --enable-workload-identity \\\n  --network-plugin azure --network-policy cilium\naz aks nodepool add -g rg-platform --cluster-name aks-prod -n spotpool \\\n  --priority Spot --enable-cluster-autoscaler --min-count 1 --max-count 5',
                caption: 'az aks with zones, autoscaler and workload identity — the common baseline',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Cluster anatomy',
                props: {
                  root: {
                    name: 'aks-prod',
                    note: 'One managed control plane (free or Standard/Premium SLA). You never patch it; upgrades of Kubernetes version are one command but you must schedule them for both control plane and node pools.',
                    children: [
                      { name: 'Node pool: system',
                        note: 'Dedicated to cluster add-ons (CoreDNS, metrics-server, controllers). Isolating system workload from user workloads is a production best practice.',
                        children: [
                          { name: 'Nodes (VMs, zoned)', note: 'Each node a VM in a zone; upgrade rolls one node at a time with surge.' },
                          { name: 'Pods: CoreDNS, metrics-server', note: 'Cluster infrastructure the workloads depend on.' },
                        ] },
                      { name: 'Node pool: user',
                        note: 'Your application nodes; label-driven scheduling keeps workloads separated. Cluster autoscaler adds/removes nodes on pending pods and low utilisation.',
                        children: [
                          { name: 'Deployment: orders-api', note: 'Declares desired pods; HPA scales on CPU/memory/custom metrics.' },
                          { name: 'Ingress: NGINX', note: 'L7 entry point. Alternative: Application Gateway Ingress Controller (AGIC) — routes via an external App Gateway rather than in-cluster NGINX.' },
                          { name: 'Key Vault CSI driver pod', note: 'Mounts secrets from Key Vault as volumes (or Secrets Store CSI with rotation).' },
                        ] },
                      { name: 'Node pool: spot (optional)',
                        note: 'Cheap interruptible nodes for batch/AI jobs — reclaimable at 30s notice; design workloads to tolerate eviction.' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical .NET org runs AKS only where the abstraction buys something: stateless microservices, one ML batch tier on spot nodes, a cluster with workload identity so a service account maps to an Entra managed identity for Key Vault/AcrPull without secrets. Everything else stays App Service/Functions. Images live in ACR; CI pushes there, CD applies Helm/Bicep, and Azure Monitor / Container Insights watches the cluster.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'AKS ≈ EKS (both managed control plane, you run nodes or serverless pods: Azure gives Container Apps and Virtual Nodes; AWS gives Fargate profiles). AGIC ≈ AWS Load Balancer Controller with ALB. Key Vault CSI ≈ Secrets Manager/Parameter Store integration. Workload identity ≈ IRSA.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Node pool = group of same-VM-size nodes (system/user/spot).',
                  'Workload identity = federation between a Kubernetes service account and a managed identity (modern replacement for pod identity).',
                  'AGIC = Application Gateway Ingress Controller — routes ingress via a real App Gateway.',
                  'Azure CNI vs kubenet/overlay = real VNet IPs per pod vs overlay network with NAT.',
                  'HPA / cluster autoscaler = pod autoscaling vs node autoscaling.',
                  'Key Vault Secrets Store CSI = mounts Key Vault secrets/key/certs as volumes in pods.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Azure runs the control plane; you own nodes, upgrades, network policy and workloads.',
          'System + user node pools is the standard separation; spot pools for interruptible work.',
          'Ingress choices: in-cluster NGINX, AGIC (App Gateway), or Istio — different trade-offs.',
          'Networking choice (Azure CNI vs overlay) has real IP-planning consequences.',
          'Workload identity + Key Vault CSI replace raw secrets in pods.',
        ],
        terminology: [
          { term: 'Node pool', def: 'A group of identical VM nodes; system/user/spot variants' },
          { term: 'AGIC', def: 'Application Gateway Ingress Controller — maps ingress to an App Gateway' },
          { term: 'Workload identity', def: 'Federates k8s service accounts with Entra managed identities' },
          { term: 'Azure CNI', def: 'Pods get real VNet IPs (vs overlay/kubenet which uses a pod CIDR)' },
          { term: 'CSI driver', def: 'Container Storage Interface plugin; e.g. Key Vault Secrets Store CSI' },
        ],
        mentalModel:
          'AKS is EKS with Entra identity: Azure runs the brain, you run the muscle; the interesting interview territory is what you own.',
        thirtySecondAnswer:
          'AKS is managed Kubernetes: the control plane is Azure\'\'s, node pools are mine. I run a system pool for cluster add-ons, user pools for workloads, and spot pools for interruptible jobs, all zone-spread. Traffic enters via an ingress (NGINX, or AGIC to route through a real App Gateway), Standard LB balances across zones, and Azure CNI or overlay decides whether pods get real VNet IPs. Scaling combines HPA for pods, cluster autoscaler for nodes and KEDA for queue-driven load. Auth is workload identity federated from an Entra managed identity; secrets mount via Key Vault CSI from ACR-backed images.',
        interview: [
          {
            kind: 'concept',
            question: 'What does Azure manage for you in AKS, and what stays on your shoulders?',
            answer: 'Azure: control plane (API server, etcd, controllers), control-plane upgrades, built-in add-ons opt-in, availability/SLA on Premium/Standard tiers. You: node OS and cluster version upgrades, node pool health, network policy, RBAC on the cluster, workloads, storage classes, ingress config, image scanning — and the blast radius of misconfiguring any of these.',
            explanation: 'Ownership boundary is the whole point of AKS questions.',
            testing: 'Whether they know where managed ends.',
            commonWrong: 'Claiming AKS removes all Kubernetes ops.',
          },
          {
            kind: 'concept',
            question: 'Azure CNI vs kubenet overlay — what is the real trade-off?',
            answer: 'Azure CNI gives each pod a real VNet IP: excellent for VNet-level comms, but IP-hungry (plan subnet sizes carefully) and slightly slower scale. Overlay/kubenet uses a virtual pod CIDR with NAT: far fewer IPs consumed, easier subnet sizing, but pods are not directly routable from VNet and service-to-service via VNet needs extra config. Choose CNI for deep VNet integration and IP headroom, overlay for scale and IP savings.',
            explanation: 'Networking is the hardest AKS interview axis.',
            testing: 'Whether they understand why both exist.',
            commonWrong: 'Picking one without mentioning IP consumption.',
          },
          {
            kind: 'concept',
            question: 'What is workload identity, and why is it better than storing a client secret in a pod?',
            answer: 'Workload identity federates a Kubernetes service account with an Entra managed identity (OIDC issuer + subject), so a pod gets an Entra token to access ACR/Key Vault/SQL with managed-identity security — no client secret stored, rotated, or leaked in a manifest.',
            explanation: 'Modern identity design in k8s.',
            testing: 'Current practice versus older pod-identity hacks.',
            commonWrong: 'Describing the legacy pod identity or baking secrets into images.',
          },
          {
            kind: 'scenario',
            question: 'Your AKS service uses a single node pool and a batch job sometimes starves your user-facing API. How do you isolate them?',
            answer: 'Separate node pools with taints/tolerations (batch only on batch pool), node labels + nodeSelectors, resource requests/limits and PriorityClasses for API pods, and a spot pool for batch with graceful eviction handling. If the pool is under pressure, cluster autoscaler scales batch pool independently.',
            explanation: 'Realistic multi-tenant cluster management.',
            testing: 'Practical scheduling knowledge.',
            commonWrong: 'Only setting resource requests (helps but does not isolate node-level contention).',
          },
          {
            kind: 'scenario',
            question: 'During a cluster upgrade an API pod is evicted and users see 502s briefly. What do you improve?',
            answer: 'Ensure multiple replicas with a PodDisruptionBudget, proper readiness/liveness probes with sensible thresholds, preStop hooks for connection draining, and surge upgrades in node pools so pods stay alive during rolling node replacement. Also put a health-check-aware load balancer/ingress in front so traffic skips unready pods.',
            explanation: 'Upgrade-safety is a classic ops interview probe.',
            testing: 'Whether they design for rolling disruption.',
            commonWrong: 'Just increasing replicas with no disruption budget or probes.',
          },
          {
            kind: 'followup',
            question: 'You would not pick AKS here — name the actual alternative and why.',
            answer: 'For a handful of containerised services without cluster-level needs, Container Apps (or App Service for Containers) gives the same ingress + scaling with far less ownership; for event-driven pieces, Functions. Honestly: pick AKS when you truly need cluster constructs like CRDs/operators, mesh at scale, custom schedulers, or a platform team already running k8s — not as a default.',
            explanation: 'Restraint question — tests if they default to k8s out of habit.',
            testing: 'Self-aware design, not resume-driven.',
            commonWrong: 'Defaulting to Kubernetes when a managed-container service suffices.',
          },
        ],
        sources: [
          { label: 'AKS concepts', url: 'https://learn.microsoft.com/en-us/azure/aks/concepts-clusters-workloads' },
          { label: 'AKS networking', url: 'https://learn.microsoft.com/en-us/azure/aks/concepts-network' },
          { label: 'Workload identity', url: 'https://learn.microsoft.com/en-us/azure/aks/workload-identity-overview' },
        ],
      },
    ],
  },
  {
    id: 'azure-m3',
    title: 'Networking',
    blurb: 'VNets, subnets, NSGs, private IPs, Private Link, load balancers and DNS — plus the request-flow story interviewers want you to narrate.',
    lessons: [
      {
        id: 'azure-vnet',
        title: 'VNet, Subnets, NSGs & IPs',
        priority: 'must',
        minutes: 16,
        summary:
          "A VNet is your private IP address space in Azure; subnets partition it, NSGs are per-subnet/NIC firewalls, and private/public IPs attach at NIC level. Almost every production security question traces back to this model plus route tables and peering.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A VNet is your own private office building with its own address range (e.g. 10.0.0.0/16). Subnets are floors (10.0.1.0/24 = app floor, 10.0.2.0/24 = data floor). NSGs are the security guards at each floor\'s door with a rulebook of allowed visitors. A public IP is the building\'s front-door address; private IPs are desk numbers only staff on the internal corridors can reach.',
              },
              {
                type: 'p',
                text: 'A **VNet** is a private, regional software-defined network (CIDR like 10.0.0.0/16). **Subnets** carve it up; Azure reserves 5 IPs per subnet (network, broadcast, 3 internal). **Network Security Groups** are stateful firewall rules (priority ordered, deny/allow) applied at subnet or NIC level — default rules already allow intra-VNet and deny inbound internet. **Route tables** (UDR) override where traffic flows — essential for forcing egress through a firewall (Azure Firewall in a hub VNet). **VNet peering** connects VNets (private, non-transitive, no bandwidth charge over the backbone). IP addresses attach to **NICs**: private always present, public optional.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The two questions this lesson must fix',
                text: '1) "NSG at subnet vs NIC?" — subnet wins for uniform rules; NIC for exceptions. 2) "Are NSGs stateful?" — yes, return traffic is automatically allowed once a rule admits an established flow. Also remember: peering is NOT transitive (hub-spoke needs gateways or NVA for spoke-to-spoke via hub).',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Hub-and-spoke layout',
                props: {
                  root: {
                    name: '🌐 vnet-hub (10.0.0.0/16)',
                    note: 'Hub hosts shared services: Azure Firewall, VPN/ExpressRoute gateway, bastion. Spokes peer to it; NSPs/firewall rules govern spoke-to-spoke traffic.',
                    children: [
                      { name: 'Subnet: AzureFirewallSubnet (10.0.1.0/24)', note: 'Reserved name, one per hub. All spoke egress UDR-forced here for filtering/logging.' },
                      { name: 'Subnet: GatewaySubnet (10.0.2.0/24)', note: 'Reserved name for VPN/ExpressRoute gateway. On-prem connectivity lands here.' },
                      { name: '🔗 vnet-spoke-app (10.1.0.0/20)',
                        note: 'Peered to hub. Contains the app-tier subnets. Spoke-to-spoke traffic must transit the firewall because peering is non-transitive.',
                        children: [
                          { name: 'snet-app (10.1.0.0/24)', note: 'VMSS/app subnets. NSG allows inbound only from subnet-web and Azure internal; UDR send default route to hub firewall.' },
                          { name: 'snet-web (10.1.1.0/24)', note: 'Front-end subnet. NSG allows HTTP/HTTPS from Internet (or only Front Door ranges); everything else denied.' },
                          { name: 'Private endpoint subnet', note: 'Where Private Endpoints to SQL/Storage live — tiny subnet, /26 is plenty; NICs receive private IPs of the services.' },
                        ] },
                      { name: '🔗 vnet-spoke-data (10.2.0.0/20)',
                        note: 'Data services peered to hub. NSG flow logs to Log Analytics; no direct public exposure.',
                        children: [
                          { name: 'snet-db (10.2.0.0/24)', note: 'Database subnet. NSG permits only subnet-app IPs on 3306/5432/1433; no public inbound.' },
                        ] },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens to a packet',
            blocks: [
              {
                type: 'table',
                headers: ['Traffic path', 'Key pieces', 'Typical gotcha'],
                rows: [
                  ['Internet → public IP', 'Public IP on NIC / LB, then NSG on NIC or subnet', 'NSG default denies inbound — you must allow your ports'],
                  ['Subnet → subnet (same VNet)', 'Direct routing, private IPs', 'Azure reserved 5 IPs per subnet; plan capacity'],
                  ['VNet → VNet (peered)', 'Peering, Microsoft backbone, non-transitive', 'Spoke A cannot reach spoke C via hub automatically'],
                  ['Egress to Internet', 'Default route → Internet next hop unless UDR/firewall', 'UDR 0.0.0.0/0 → firewall NVA to force egress policy'],
                  ['Service → service (PaaS)', 'Private Endpoint / Private Link (see private-link lesson)', 'DNS must resolve the privatelink FQDN inside the VNet'],
                ],
              },
              {
                type: 'p',
                text: 'Rule evaluation: NSGs are **stateful and priority-ordered** (100 highest wins), combining **security rules** (inbound/outbound, source/destination by IP, service tag like `Internet` or `VirtualNetwork`, port, protocol) — service tags save you from hardcoding Microsoft IP ranges. If two NSGs (subnet + NIC) both apply to a flow, the **effective** rules are the union across both, with each group\'s priorities evaluated — interviewers like the precision that the *most specific allow* does not automatically win; conflicting rules are resolved by priority.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Internet request into a private subnet VM',
                props: {
                  steps: [
                    { node: 'Internet', packet: 'SYN', narration: 'Client connects to public IP', detail: 'Public IP (often on a Load Balancer or NAT, not the VM NIC directly in modern designs).' },
                    { node: 'LB / public IP', narration: 'Maps to backend NIC private IP', detail: 'Standard LB distributes to backend pool in the app subnet; health probes only route to live instances.' },
                    { node: 'Subnet NSG', packet: 'rule check', narration: 'NSG evaluates inbound rules', detail: 'Priority-ordered allow/deny by source IP, port, protocol, service tags. First match wins; default inbound from internet is denied.' },
                    { node: 'NIC', narration: 'NIC applies its NSG (if any), delivers to OS', detail: 'Security rules can be layered at NIC scope for finer exceptions; effective rules combine both scopes.' },
                    { node: 'Route table', narration: 'UDR decides next hop for any outbound reply', detail: 'Default route (0.0.0.0/0) may be forced to hub firewall to keep egress audited and filtered.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A mid-size Azure prod network: hub VNet with Azure Firewall + VPN gateway, two spokes (app, data), Private Endpoints for storage/SQL/Key Vault in dedicated small subnets, NSG flow logs shipping to Log Analytics, and no NSG rule wider than the CIDR ranges that genuinely need the port. The DB subnet NSG allows only the app subnet over 1433. Outbound internet from app tier is forced through the firewall by a 0.0.0.0/0 UDR.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'VNet ≈ VPC; subnets identical concept; NSG ≈ security group (Azure adds the ability to attach an NSG at subnet scope for uniform rules); route tables ≈ route tables; peering ≈ VPC peering (same non-transitivity). Azure Firewall ≈ Network Firewall; service tags ≈ managed prefix lists (AWS SG references).',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Network boundary picks',
                props: {
                  title: 'Which network control fixes it?',
                  options: ['Subnet-level NSG', 'NIC-level NSG', 'UDR via hub firewall', 'VNet peering'],
                  scenarios: [
                    { scenario: 'All VMs in a subnet must never accept inbound RDP/SSH from the internet, no matter who creates them.', correct: 0, explanation: 'Subnet-scope NSG applies uniformly to every NIC placed in the subnet — the right granularity for platform-enforced rules.', wrong: { 1: 'NIC-level rules depend on each VM\'s config and drift; you cannot guarantee the guarantee at subnet level.', 2: 'A firewall route affects egress paths, not which ports a subnet accepts inbound.', 3: 'Peering connects networks — it does not govern port-level access.' } },
                    { scenario: 'One app server in the subnet needs an extra inbound port (e.g. 8443) for a legacy vendor appliance; policy says do not widen subnet rules.', correct: 1, explanation: 'NIC-level NSG is exactly the "exception per interface" case on top of subnet-scope rules.', wrong: { 0: 'Would widen the rule for everyone — the policy explicitly forbids it.', 2: 'A firewall UDR changes routing, not inbound port policy for one host.', 3: 'Peering has nothing to do with a single-host port exception.' } },
                    { scenario: 'You must make sure no app-tier VM can reach the internet directly; all egress must be logged and filtered.', correct: 2, explanation: 'A 0.0.0.0/0 UDR pointing at Azure Firewall in the hub forces egress through inspect-and-log — the canonical hub-spoke design.', wrong: { 0: 'NSGs can deny ports but cannot force traffic through a logging/firewall hop.', 3: 'Peering only provides reachability, not egress policy.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'VNet = regional private IP address space; subnets live inside it.',
                  'NSG = stateful rule set (allow/deny by priority) applied at subnet or NIC scope.',
                  'UDR / route table = custom next-hop override, e.g. force egress via firewall.',
                  'Service tag = managed IP-range labels (Internet, VirtualNetwork, AzureCloud) used inside NSGs.',
                  'GatewaySubnet / AzureFirewallSubnet = reserved, fixed-name subnets with special roles.',
                  'Private IP = NIC-internal address reachable within VNet/peering only.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'VNet is a private regional address space; subnets carve it with 5 reserved IPs each.',
          'NSGs are stateful, priority-ordered, apply at subnet or NIC; effective rules union both scopes.',
          'Peering is private but non-transitive — hub-spoke transits the hub firewall.',
          'UDRs shape traffic (e.g. 0.0.0.0/0 → Azure Firewall) — not NSGs.',
          'Public IPs are rarely on VM NICs directly — put them on Load Balancers/Gateways.',
        ],
        terminology: [
          { term: 'NSG', def: 'Network Security Group — stateful firewall rule set (subnet or NIC scope)' },
          { term: 'UDR', def: 'User-defined route; overrides next-hop for matching prefixes' },
          { term: 'Peering', def: 'Private, non-transitive connection between VNets on the Microsoft backbone' },
          { term: 'Service tag', def: 'Named Azure-managed IP group for use in NSG rules' },
          { term: 'NIC', def: 'Network interface — the object that carries a VM\'s private (and optional public) IP' },
          { term: 'Bastion', def: 'Managed jump-host service for SSH/RDP without exposing VMs' },
        ],
        mentalModel:
          'Office building: VNet = building, subnets = floors, NSGs = door guards with rulebooks, UDR = signage for which corridor to take, peering = private skyway between buildings (not automatically chaining through a third).',
        thirtySecondAnswer:
          'A VNet gives me a private, regional CIDR I subdivide into subnets, with Azure reserving 5 IPs per subnet. NSGs are stateful, priority-ordered allow/deny rules I attach at subnet scope for uniform policy and NIC scope for exceptions; service tags avoid hardcoding ranges. UDRs shape traffic direction — a 0.0.0.0/0 route through the hub Firewall forces egress through inspection. VNets peer privately but not transitively, so hub-and-spoke means spoke-to-spoke goes through the hub. Public IPs sit on load balancers or gateways, private IPs on NICs, and any inbound from the internet must be explicitly allowed by NSG.',
        interview: [
          {
            kind: 'concept',
            question: 'Are NSGs stateful? Explain how inbound and outbound rules interact for an established flow.',
            answer: 'Yes. When an inbound rule admits a flow, the response traffic is automatically allowed to return without an explicit outbound rule — the connection is tracked. Rules are evaluated by priority (100 highest wins) and the first match wins, so a lower-priority allow is irrelevant once a higher-priority deny exists.',
            explanation: 'Statefulness and rule precedence basics.',
            testing: 'Precision about firewall semantics.',
            commonWrong: 'Believing you must add an outbound allow for return traffic, or treating all priorities equally.',
          },
          {
            kind: 'concept',
            question: 'When is a NIC-level NSG the right choice over subnet-level?',
            answer: 'For per-host exceptions that must not widen the platform rules — e.g. a single admin VM that needs SSH, or one app server with a vendor-specific port. Best practice: keep the broad policy at subnet scope, then layer finer NIC-scope rules. Both scopes\' effective rules combine.',
            explanation: 'Granularity judgement.',
            testing: 'Where to place rules under real constraints.',
            commonWrong: 'Either "always subnet" (ignores exceptions) or "always NIC" (drift).',
          },
          {
            kind: 'concept',
            question: 'Is VNet peering transitive? What are the consequences?',
            answer: 'No — A↔B and B↔C does not imply A↔C. In hub-and-spoke, spokes cannot reach each other directly; the pattern is either to peer spokes to each other (full mesh, rarely wanted) or route spoke-to-spoke through the hub firewall/NVA for inspection. Gateways and routing must also be explicitly configured (use remote gateways / transit).',
            explanation: 'Core design constraint.',
            testing: 'Whether they have actually designed hub-spoke networks.',
            commonWrong: 'Assuming peering chains automatically.',
          },
          {
            kind: 'scenario',
            question: 'Your team needs to force all egress from a spoke through a central firewall for compliance. How, and what breaks?',
            answer: 'Attach a route table (UDR 0.0.0.0/0 → Azure Firewall private IP) to each spoke subnet that needs forcing. What can break: PaaS private endpoints (the firewall may intercept their traffic — add rules to allow Private Link ranges; modern designs route them directly), peering propagation for hub services, and services that need direct internet (add explicit allows before the 0/0 catch). Verify with connection troubleshoot / effective routes.',
            explanation: 'Practical consequence analysis.',
            testing: 'Do they think beyond "just add a UDR"?',
            commonWrong: 'Forgetting that forced tunneling can break private endpoint and peering traffic if not excluded.',
          },
          {
            kind: 'scenario',
            question: 'Your DB server (VM) is reachable on 1433 from anywhere over the internet and you have been asked to close it. Steps?',
            answer: 'First stop relying on a public IP on the NIC: move inbound access to a Private Endpoint or private IP with peering/App Gateway. Then NSG: remove the 1433-allow from Internet, keep only the app subnet source over 1433 (or the VNet service tag). Remove the public IP entirely if nothing truly needs it. Audit with effective security rules and flow logs before and after.',
            explanation: 'Classic lockdown request.',
            testing: 'Whether they think in layers (IP removal + NSG) rather than one fix.',
            commonWrong: 'Only adding an NSG deny while leaving the public IP attached (still open to other ports).',
          },
          {
            kind: 'followup',
            question: 'Two subnets can no longer talk to each other — how do you debug?',
            answer: 'Check NSG effective rules on both sides (source, destination, port, priority conflicts), then route tables (a UDR may have blackholed the path), then peering state, then app-level firewalls. Azure Network Watcher gives IP flow verify, NSG flow logs and connection troubleshoot for exactly this; Application Insights for app-layer confirmation.',
            explanation: 'Layered debugging is what network interviews really test.',
            testing: 'Systematic approach versus guessing.',
            commonWrong: 'Blaming the service or restarting VMs without checking effective rules/routes.',
          },
        ],
        sources: [
          { label: 'Virtual Network overview', url: 'https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview' },
          { label: 'NSG how it works', url: 'https://learn.microsoft.com/en-us/azure/virtual-network/network-security-group-how-it-works' },
          { label: 'Hub-spoke topology', url: 'https://learn.microsoft.com/en-us/azure/architecture/reference-architectures/hub-spoke' },
        ],
      },
      {
        id: 'azure-privatelink',
        title: 'Private Endpoints & Private Link',
        priority: 'must',
        minutes: 14,
        summary:
          'Private Link lets you consume PaaS services (SQL, Storage, Key Vault) through a private IP inside your VNet — a private endpoint — with DNS integration being the piece that actually makes it work. Service Endpoints are the older, still-useful alternative.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A PaaS service normally has a front door on the public street (its public endpoint). A Private Endpoint builds a private corridor from your building straight to that service\'s back door — traffic never touches the street. DNS is the internal directory telling everyone to use the corridor instead of the front door; if DNS lies, your packets walk out onto the street anyway.',
              },
              {
                type: 'p',
                text: 'A **Private Endpoint** is a NIC in your VNet that gets a private IP and a mapping to a specific PaaS service instance (also works for your own services behind a Private Link Service). Enabling it disables nothing by default — you should also disable public network access on the resource. **DNS is the crux**: the service\'s public name (e.g. `myaccount.blob.core.windows.net`) must resolve, from inside your VNet, to the private IP of the endpoint. Azure does this with a **privatelink DNS zone** linked to your VNet. Without that, the client resolves the public IP and either fails (public access disabled) or bypasses private networking.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'DNS is where 90% of Private Link bugs live',
                text: 'Symptom: SQL client times out or "server not found" from the app VM while the portal shows the endpoint healthy. Cause: the VNet does not resolve the privatelink zone (zone not linked, custom DNS server without forwarders, or on-prem DNS not forwarding to the hybrid resolver). Fix: link the private DNS zone (or Azure DNS Private Resolver + forwarder), not by pinning a hosts entry.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Private Endpoint vs Service Endpoint',
            blocks: [
              {
                type: 'table',
                headers: ['', 'Private Endpoint (Private Link)', 'Service Endpoint'],
                rows: [
                  ['What you get', 'A private IP NIC in your VNet pointing at one specific resource', 'Traffic routed over Azure backbone to the service, no public internet hop'],
                  ['Identity', 'Resource-bound (per-instance)', 'Network-bound (all instances reachable from subnet)'],
                  ['Exfiltration risk', 'Low — data plane tied to the endpoint', 'Higher — credentials allow reaching any service instance in that region'],
                  ['On-prem access', 'Yes, via private routing (hybrid resolver)', 'No — only from peered/on-VNet subnets with service endpoint'],
                  ['Cost', 'Per-endpoint hourly + data processing', 'Free (service feature) + outbound data'],
                  ['FQDN resolution', 'Requires privatelink DNS zone / private resolver', 'Service keeps public DNS; routing is by route table'],
                ],
              },
              {
                type: 'p',
                text: 'The DNS mechanics, precisely: when you create a Private Endpoint for, say, `mystorage.blob.core.windows.net`, Azure creates/uses the private DNS zone `privatelink.blob.core.windows.net` and adds an A record `mystorage` → private IP. If that zone is linked to your VNet, queries for the storage account resolve to the private IP; queries from outside get the public CNAME `mystorage.privatelink.blob.core.windows.net` which still works if public access is allowed. For on-prem, use Azure DNS Private Resolver\'s inbound endpoint or forward the `privatelink.*` zones to Azure.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'App connecting to SQL via Private Endpoint',
                props: {
                  steps: [
                    { node: 'App VM', packet: 'DNS', narration: 'App resolves sql-server.database.windows.net', detail: 'VNet DNS is Azure-provided (or hybrid); the privatelink zone is linked, so the FQDN resolves inside the VNet.' },
                    { node: 'Private DNS zone', packet: 'A record', narration: 'Returns private endpoint IP', detail: 'Zone `privatelink.database.windows.net` holds an A record for this server → its private IP (e.g. 10.1.2.4).' },
                    { node: 'App → endpoint NIC', packet: 'TCP 1433', narration: 'Traffic goes to the private IP inside the subnet', detail: 'The endpoint is an NIC in a small subnet; NSG rules on that subnet can restrict which app subnets may connect.' },
                    { node: 'Private Link', packet: 'backbone', narration: 'Azure maps private IP → real service', detail: 'Microsoft\'s backbone forwards the private-IP traffic to the specific SQL server; your credentials (managed identity / SQL user) authorise at the service.' },
                    { node: 'SQL server', narration: 'Public access disabled; only private path works', detail: 'Network access control at the service denies the public endpoint; DNS from outside still shows public address but connection fails.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Standard production: Storage, SQL, Key Vault, Redis and Service Bus each get a Private Endpoint in a dedicated `snet-privatelink` (/26 is ample) in the app VNet. Azure Policy (DeployIfNotExists on Private Endpoints or deny public access) enforces the pattern. On-prem and other spokes resolve through Azure DNS Private Resolver hybrid endpoints. App Service outbound integration + Private Endpoints is the usual app-to-SQL story in a locked-down environment.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Private Endpoints ≈ VPC Interface Endpoints (PrivateLink); Service Endpoints ≈ VPC Gateway Endpoints (for S3/DynamoDB). The private DNS zone concept ≈ private hosted zone; on-prem resolution ≈ Route 53 Resolver inbound/outbound endpoints. Conceptually Azure and AWS are aligned — Azure just names it "Private Endpoint" for the interface-type case.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Private networking picks',
                props: {
                  title: 'Which mechanism fits?',
                  options: ['Private Endpoint', 'Service Endpoint', 'DNS zone fix', 'Public access + firewall rules'],
                  scenarios: [
                    { scenario: 'A banking client requires that the storage account is not reachable from the internet at all, and on-prem apps must reach it privately.', correct: 0, explanation: 'Private Endpoint + public access disabled: traffic via private IP, on-prem resolves through the hybrid resolver. The only option of the four that supports on-prem private access.', wrong: { 1: 'Service Endpoint does not close the public internet path and never helps on-prem.', 2: 'A DNS zone alone does nothing without an endpoint to resolve to.', 3: 'Firewall rules still leave the public endpoint reachable — fails the "not reachable at all" bar.' } },
                    { scenario: 'You just created a Private Endpoint; the app VM still connects via the public IP and sometimes fails. What is broken?', correct: 2, explanation: 'DNS: the privatelink private zone is not linked to the app VNet (or a custom DNS server is not forwarding). Fix resolution, not network path.', wrong: { 0: 'The endpoint already exists — adding another does not help if DNS still resolves publicly.', 1: 'A Service Endpoint is a different mechanism and is irrelevant to fixing DNS resolution.', 3: 'Re-enabling public access masks the bug, not fixes it, and violates the design goal.' } },
                    { scenario: 'You need a cheap way to keep a dev storage account reachable only from one specific subnet, with no extra cost and no DNS work.', correct: 1, explanation: 'Service Endpoint: free, subnet-scoped via firewall rules on the storage account, no DNS changes needed — the pragmatic dev answer.', wrong: { 0: 'Per-endpoint cost and DNS setup — fine, but overkill for the stated constraint.', 2: 'Nothing to fix — DNS is not part of this requirement.', 3: 'Public access contradicts "only from one subnet" (service firewall does scope it, so it is a partial right answer — but cost/permission simplicity makes Service Endpoint the leaner fit).' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Private Endpoint = NIC in your VNet bound to one PaaS instance.',
                  'Private Link = the mechanism/umbrella also letting you publish your own services privately.',
                  'privatelink zone = the private DNS zone (e.g. privatelink.blob.core.windows.net) holding endpoint A records.',
                  'Azure DNS Private Resolver = managed hybrid DNS service with inbound/outbound endpoints.',
                  'Public network access = per-resource flag to allow/deny the public endpoint path.',
                  'Firewall rules (on PaaS) = CIDR/service-based allow list, distinct from endpoints.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Private Endpoint = private IP NIC mapped to one resource; Service Endpoint = subnet-level routing, no private IP.',
          'DNS is the crux: link privatelink.* private zones to the VNet; for on-prem use Private Resolver.',
          'Private Link also works for your own services via the Private Link Service (behind an internal LB).',
          'Disable public network access on the resource once endpoints exist; enforce via Azure Policy.',
          'Cost is per-endpoint plus data processing — dozens of endpoints add up on non-prod.',
        ],
        terminology: [
          { term: 'Private Endpoint', def: 'NIC with private IP mapped to a specific PaaS/service instance' },
          { term: 'Private Link Service', def: 'Lets you expose your own service behind an internal LB privately' },
          { term: 'privatelink DNS zone', def: 'Private zone holding the FQDN → private-IP A records for endpoints' },
          { term: 'AZ DNS Private Resolver', def: 'Managed DNS bridging on-prem ↔ Azure private zones' },
          { term: 'Service Endpoint', def: 'Subnet-level Azure-backbone route to a PaaS service, no private IP' },
        ],
        mentalModel:
          'Private corridor from your building straight to the service\'\'s back door, with a directory (DNS) that everyone must actually use. Skip the DNS part and everyone still walks to the street door.',
        thirtySecondAnswer:
          'Private Link gives PaaS a private face: a Private Endpoint is a NIC in my VNet with a private IP mapped to that specific storage account or SQL server, and I disable public access. The DNS story is what makes or breaks it — I link the privatelink.* private DNS zone so the public FQDN resolves to the private IP inside my VNet, and for on-prem I publish resolution via Azure DNS Private Resolver. Service Endpoints are the lighter, subnet-level alternative with no private IP and higher exfiltration surface.',
        interview: [
          {
            kind: 'concept',
            question: 'Private Endpoint vs Service Endpoint — when is Service Endpoint still the right answer?',
            answer: 'Service Endpoint wins on cost (free), simplicity (no DNS setup) and speed to configure, when the threat model tolerates subnet-level access — dev/test, or when credentials already gate the service. Private Endpoint wins when you need private IP semantics, on-prem access, per-resource isolation, or tight exfiltration risk reduction.',
            explanation: 'Not a "always use Private Endpoint" world.',
            testing: 'Practical trade-off, not dogma.',
            commonWrong: 'Treating Service Endpoint as deprecated or equivalent.',
          },
          {
            kind: 'concept',
            question: 'Why does a Private Endpoint without DNS setup silently leak traffic out the public path?',
            answer: 'Because clients resolve the resource FQDN via normal DNS. If the privatelink zone is not linked to the VNet (or a custom DNS server does not forward), the name still resolves to the public endpoint — connection either fails (public access disabled) or succeeds only via the public path. The endpoint exists but nobody is using it.',
            explanation: 'The subtlest thing about Private Link.',
            testing: 'Whether they have actually deployed this.',
            commonWrong: 'Assuming endpoint creation rewrites DNS automatically.',
          },
          {
            kind: 'concept',
            question: 'You want to expose a self-hosted internal service privately to another organisation. What part of Private Link applies?',
            answer: 'Private Link Service: put your service behind an internal Standard Load Balancer in your VNet, create a Private Link Service pointing at it; a consumer in another VNet (even another tenant) creates a Private Endpoint to consume it — traffic crosses Microsoft backbone privately, no public endpoint, optional NAT/IP allowlist.',
            explanation: 'The part of Private Link people forget.',
            testing: 'Fullness of knowledge about Private Link (not just PaaS endpoints).',
            commonWrong: 'Only knowing the PaaS private endpoint story.',
          },
          {
            kind: 'scenario',
            question: 'After deploying Private Endpoints for SQL/Storage, your on-prem integration breaks. Diagnose and fix.',
            answer: 'On-prem DNS still resolves the public FQDN; with public access disabled, connections fail. Fix DNS: deploy Azure DNS Private Resolver, an inbound endpoint for on-prem queries, and either forward privatelink.* zones or copy A records into on-prem DNS; outbound endpoints let Azure resolve on-prem if needed. Verify from an on-prem host (nslookup should return the private IP).',
            explanation: 'Real hybrid DNS debugging.',
            testing: 'Whether they can take DNS to on-prem.',
            commonWrong: 'Suggesting a hosts file or re-enabling public access.',
          },
          {
            kind: 'scenario',
            question: 'Security wants every PaaS resource in a subscription to have a private endpoint by default. How do you enforce it?',
            answer: 'Azure Policy: deny public network access at the management group scope, plus DeployIfNotExists to auto-create Private Endpoints + DNS A records for supported resource types, and an audit policy to report gaps. Pair with naming/automation for the subnet and a CI check that terraform/bicep templates include the endpoint resources.',
            explanation: 'Policy + automation pattern.',
            testing: 'Scale enforcement, not per-resource clicks.',
            commonWrong: 'Manually reviewing each resource, or only an audit policy with no enforcement.',
          },
          {
            kind: 'followup',
            question: 'If both a Private Endpoint and a VNet-side NSG rule exist and traffic stops, where do you look first?',
            answer: 'The NSG on the private endpoint subnet — inbound rules must allow the calling subnet/VNet; effective rules in Network Watcher tell you which rule rejected. Also confirm the DNS answer (that the name resolves to that private IP), and service-level firewall (IP/resource rules). Order: DNS resolution → endpoint NIC/NSG → route → service access control.',
            explanation: 'Layered network debugging order.',
            testing: 'Methodical troubleshooting.',
            commonWrong: 'Blaming the service and recreating the endpoint.',
          },
        ],
        sources: [
          { label: 'Private Link / Private Endpoint', url: 'https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-overview' },
          { label: 'Azure Private Endpoint DNS', url: 'https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-dns' },
          { label: 'Service Endpoints', url: 'https://learn.microsoft.com/en-us/azure/virtual-network/virtual-network-service-endpoints-overview' },
        ],
      },
      {
        id: 'azure-loadbalancing',
        title: 'Load Balancer vs Application Gateway',
        priority: 'must',
        minutes: 14,
        summary:
          'Azure Load Balancer is a fast L4 (TCP/UDP) regional distributor; Application Gateway is an L7 reverse proxy with TLS termination, cookie affinity, WAF and path-based routing. Front Door is the global L7 layer (covered deeper in the reliability module).',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Load Balancer is a highway toll plaza: it counts lanes and spreads cars (connections), but never opens a car to read the letter inside. Application Gateway is a hotel reception: it reads your request ("Room 501", path-based), terminates TLS, can set a cookie so you keep the same clerk all evening (affinity), and checks the guest list (WAF).',
              },
              {
                type: 'p',
                text: 'Azure **Load Balancer (Standard)** is L4: distributes TCP/UDP flows by hash across backend pool VMs / VMSS in a single region, supports public or internal tiers, health probes, and outbound SNAT via public IP. It is extremely fast (pass-through, no TLS understanding) and free at Standard tier. **Application Gateway** is L7: TLS termination (or end-to-end re-encryption), cookie-based session affinity, host/path routing, redirects/rewrites, Web Application Firewall (OWASP rules, bots, custom), and autoscaling in v2.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The classic interview trap: TLS. LB does not terminate TLS (pass-through at TCP level); App Gateway does, and can re-encrypt to the backend. If you need to inspect HTTPS, you need an L7 proxy — an NSG or LB alone cannot see HTTP headers/paths.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Request through Application Gateway',
                props: {
                  steps: [
                    { node: 'Client', packet: 'HTTPS', narration: 'Client connects to gateway public/frontend IP', detail: 'App Gateway v2 has public and private frontend IPs; DNS A record points here (or Front Door → gateway).' },
                    { node: 'Listener', narration: 'TLS terminated by gateway cert', detail: 'Listener binds port + cert; cert in Key Vault, or default. End-to-end TLS possible with backend re-encryption.' },
                    { node: 'Routing rules', packet: 'path/host', narration: 'Path/host-based routing', detail: 'Rules map URL path or host to a backend pool (e.g. /api → app pool, /admin → admin pool); also redirects, custom headers, rewrites.' },
                    { node: 'WAF', packet: 'inspect', narration: 'WAF inspects request', detail: 'OWASP CRS rules, bot/botnet detection, IP restrictions; custom rules to block specific paths/user agents. Runs on the gateway in v2.' },
                    { node: 'Backend pool', packet: 'HTTP', narration: 'Routed to a healthy backend', detail: 'Health probe per backend checks path/port; cookie affinity can pin a session to one target.' },
                  ],
                },
              },
              {
                type: 'table',
                headers: ['Need', 'Load Balancer (L4)', 'Application Gateway (L7)', 'Front Door (global L7)'],
                rows: [
                  ['Terminate TLS', 'No (pass-through)', 'Yes', 'Yes'],
                  ['WAF', 'No', 'Yes (v2, option)', 'Yes (Front Door WAF)'],
                  ['Global / multi-region', 'No (regional)', 'No (regional)', 'Yes (anycast, failover)'],
                  ['TCP/UDP for DB/streams', 'Yes', 'No', 'No (HTTP/S only)'],
                  ['Path routing', 'No', 'Yes', 'Yes'],
                  ['Session affinity', 'By 5-tuple hash + persistence option', 'Cookie affinity', 'Cookie affinity'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A common production chain for a web app in one region: Front Door (global) → Application Gateway (regional WAF, path routing) → App Service or AKS pods → internal Load Balancer for database-tier VMs. If there is no global layer, App Gateway sits directly on the public endpoint. For pure DB/stream traffic inside a VNet, internal Standard LB is what you reach for.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Load Balancer (Standard, regional) ≈ NLB; Application Gateway ≈ ALB (path/host routing, TLS) with WAF add-on; Front Door ≈ CloudFront + AWS Global Accelerator hybrid. Azure App Gateway WAF ≈ AWS WAF on ALB/CloudFront.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Which load-balancer layer?',
                props: {
                  title: 'Pick the balancer',
                  options: ['Internal Standard LB', 'Public Standard LB', 'Application Gateway with WAF', 'Front Door'],
                  scenarios: [
                    { scenario: 'SQL Server VMs in a VNet need a stable internal IP for Always On availability-group listener.', correct: 0, explanation: 'Internal Standard LB provides the private VIP for the listener — classic L4 in-VNet pattern.', wrong: { 1: 'Public exposure for a database tier is exactly what you must not do.', 2: 'L7 gateway adds nothing for non-HTTP DB traffic.', 3: 'Front Door is HTTP/S only, for global web traffic.' } },
                    { scenario: 'Public web app, single region, two app server pools split by /api and /shop, needs WAF and TLS termination.', correct: 2, explanation: 'App Gateway v2 does path routing, TLS termination and WAF — the textbook regional web tier pick.', wrong: { 0: 'Internal and no L7 — nothing public can route here.', 1: 'L4 cannot inspect paths to split pools and cannot run WAF rules.', 3: 'Front Door helps if global; for one region it adds cost without solving path routing better than App Gateway (and can still sit in front later).' } },
                    { scenario: 'Users across Europe and Asia; you want TLS at the edge and automatic failover to a second region on primary outage.', correct: 3, explanation: 'Front Door is the global, anycast, edge TLS, health-probe-driven failover layer for HTTP/S across regions.', wrong: { 0: 'Internal L4 — wrong scope entirely.', 2: 'Regional gateway cannot fail across regions.', 1: 'Regional public LB, single-region.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Backend pool = set of targets (VM NICs/IPs, VMSS instances, IP addresses) a balancer distributes to.',
                  'Health probe = per-target liveness check configuring routing decisions.',
                  'SNAT = load balancer\'\'s outbound source-NAT for internet egress from private backends.',
                  'Listener = L7 binding (port, cert, hostname) on App Gateway / Front Door.',
                  'WAF policy = OWASP/bot/custom rule set applied at App Gateway or Front Door.',
                  'Session affinity = keeping a client on the same backend across requests (cookie or tuple hash).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'LB = regional L4 pass-through, fast, free (Standard); App Gateway = regional L7 proxy with TLS + WAF.',
          'Path/host routing requires an L7 proxy — never try with LB.',
          'Front Door is the global layer (anycast, edge, cross-region failover); covered more in module 10.',
          'Internal LB for in-VNet VIPs (DB listeners, internal services); public LB (with NSG allow) for internet front-ends.',
          'App Gateway v2 autoscales; WAF and custom rules are a production must for public web tiers.',
        ],
        terminology: [
          { term: 'Standard LB', def: 'Regional L4 load balancer, free tier, public or internal' },
          { term: 'App Gateway v2', def: 'Autoscaling regional L7 reverse proxy with TLS/WAF' },
          { term: 'Front Door', def: 'Global L7 anycast CDN/WAF layer with edge TLS' },
          { term: 'Health probe', def: 'Liveness check the balancer uses to include/exclude a target' },
          { term: 'SNAT', def: 'Source-NAT used by the LB for outbound flows from private instances' },
          { term: 'WAF', def: 'Web Application Firewall rule engine on App Gateway/Front Door' },
        ],
        mentalModel:
          'Layers: street toll (L4) → hotel reception (regional L7, WAF) → global concierge (Front Door). Pick by what must be seen: headers/paths → L7; connections only → L4; cross-planet → Front Door.',
        thirtySecondAnswer:
          'Load Balancer is Azure\'\'s regional L4: pass-through TCP/UDP distributor with health probes and a free Standard tier — right for DB listeners, internal VIPs, non-HTTP traffic. Application Gateway is regional L7: TLS termination, host/path routing, session affinity, WAF and autoscaling in v2 — right for public web apps that need inspection or routing. When the need goes global, Front Door provides anycast, edge TLS, CDN and cross-region failover, and can sit in front of an App Gateway per region.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does an Azure Load Balancer not terminate TLS, and when is that actually a benefit?',
            answer: 'LB works at L4 — it distributes connections without inspecting payloads, so TLS termination simply is not its job. The benefit: pass-through means zero TLS overhead/latency and lower cost, and the backend handles its own certs. When you must inspect or route on HTTP content, switch to App Gateway.',
            explanation: 'Layer semantics matter.',
            testing: 'L4 vs L7 precision.',
            commonWrong: 'Saying "LB does TLS too" or confusing with App Gateway.',
          },
          {
            kind: 'concept',
            question: 'What does a WAF on Application Gateway actually protect against, and what does it not?',
            answer: 'Protects against OWASP Top-10-style HTTP attacks — SQLi, XSS, known exploit patterns, bots, rule evasion — via CRS rules and custom rules, on the request body/headers/URL. It does NOT protect against application logic abuse (valid-but-malicious business flows), broken access control inside your code, or supply-chain issues — WAF is a network-layer shield, not a code-quality substitute.',
            explanation: 'Realistic security expectations.',
            testing: 'Whether they oversell security controls.',
            commonWrong: 'Treating WAF as complete app security.',
          },
          {
            kind: 'concept',
            question: 'Internal vs public Application Gateway — when would you use internal only?',
            answer: 'Internal (private frontend IP): APIs consumed only inside your VNet/peering/on-prem, private-only microservice tier behind a Private Endpoint, or when Front Door provides the public face and the gateway handles regional WAF/path routing privately.',
            explanation: 'The private-L7 case is often forgotten.',
            testing: 'Beyond "gateway = public".',
            commonWrong: 'Only ever configuring public frontends.',
          },
          {
            kind: 'scenario',
            question: 'Public web app, 3 regions, needs WAF, TLS at the edge, and per-region path routing. Design the chain.',
            answer: 'Front Door (global) → per-region Application Gateway (WAF, path routing) → backend tier (App Service/VMSS pods) per region. Front Door handles anycast edge TLS, health probes and failover; the App Gateway handles regional inspection and internal path splitting; origins should be private where possible (Private Link origins / private endpoint with Front Door Premium).',
            explanation: 'Full chain design.',
            testing: 'Layer stacking fluency.',
            commonWrong: 'Putting only LB behind Front Door (no regional L7) and losing path routing.',
          },
          {
            kind: 'scenario',
            question: 'Your App Gateway health probe marks all backends unhealthy though the app works. Likely causes?',
            answer: 'Probe path/port wrong (e.g. probing /healthz on an app that does not expose it), HTTPS vs HTTP mismatch or backend cert trust, backend responding with non-2xx/3xx codes the probe rejects, NSG blocking the probe from the gateway subnet, or backend pool IPs misconfigured. Probe timeout is often too tight under load.',
            explanation: 'Ops realism.',
            testing: 'Practical probe debugging.',
            commonWrong: 'Assuming a network outage rather than misconfigured probe.',
          },
          {
            kind: 'followup',
            question: 'If I ask you to add a CDN for static assets, does that change this design?',
            answer: 'Front Door already doubles as a CDN for dynamic+static with caching rules; for pure static, Azure CDN or Blob with Front Door caching profile is the lean option. If a separate CDN sits in front, watch for cache-key/TTL interactions with Front Door (double-layer caching) and WAF coverage.',
            explanation: 'Layer interactions matter.',
            testing: 'Whether they consider caching layer conflicts.',
            commonWrong: 'Stacking Azure CDN blindly on top of Front Door without cache rules.',
          },
        ],
        sources: [
          { label: 'Azure Load Balancer', url: 'https://learn.microsoft.com/en-us/azure/load-balancer/load-balancer-overview' },
          { label: 'Application Gateway', url: 'https://learn.microsoft.com/en-us/azure/application-gateway/overview' },
          { label: 'Front Door overview', url: 'https://learn.microsoft.com/en-us/azure/frontdoor/front-door-overview' },
        ],
      },
      {
        id: 'azure-dns',
        title: 'Azure DNS (Public, Private, Custom)',
        priority: 'good',
        minutes: 8,
        summary:
          'Azure DNS hosts public zones (yourcompany.com), private zones for VNet-internal names (privatelink, corp), and hybrid resolution with DNS Private Resolver. Interviews mostly probe the private side.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Azure DNS is the internal phone book for Microsoft\'s infrastructure, plus the public one everyone can call. Zones are sections of the book; records are lines. Private zones are books only your building can read. For hybrid (on-prem ↔ Azure) you need a translator who forwards queries — Azure DNS Private Resolver.',
              },
              {
                type: 'p',
                text: 'Three pieces: **Public zones** (A/AAAA/CNAME/TXT/MX, delegating your NS records to Azure name servers). **Private zones** linked to VNets — the classic ones are `privatelink.*` for Private Endpoints and corp domains for app VMs (e.g. `orders.internal`). A record must be maintained (auto-registration on private zone for VMs if enabled). **Resolution**: VNet uses Azure-provided DNS (168.63.129.16) or custom DNS servers (VM/DNS forwarder) — if custom, you are responsible for forwarding Azure/public and private zones.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Resolving a Private Endpoint name from three vantage points',
                props: {
                  steps: [
                    { node: 'App VM (VNet)', packet: 'query', narration: 'storage.blob.core.windows.net', detail: 'VNet uses Azure-provided DNS; the privatelink private zone linked to the VNet answers with the endpoint private IP.' },
                    { node: 'Private DNS zone', packet: 'A', narration: 'Answers with 10.1.2.4', detail: 'The zone privatelink.blob.core.windows.net is linked to the VNet — resolution is local to it.' },
                    { node: 'On-prem client', packet: 'query', narration: 'Same name, different path', detail: 'On-prem DNS must forward privatelink.* to Azure DNS Private Resolver inbound endpoint; else it gets the public IP and (with public access off) fails.' },
                    { node: 'Private Resolver', packet: 'forward', narration: 'Bridged via inbound endpoint', detail: 'Managed inbound endpoint inside your VNet receives forwarded queries and answers from the private zone.' },
                    { node: 'Internet client', narration: 'Keeps the public answer', detail: 'Public DNS still holds the real public record; with public access disabled, the connection fails by design.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Common setup: `corp.contoso.com` public zone for the company domain and subdomains (azurewebsites CNAMEs); private zone `corp.internal` auto-registers VM hostnames; privatelink zones per service (blob, database, vaultcore) linked to spokes. On-prem DNS forwards `privatelink.*` and `corp.internal` to the Private Resolver. Split-horizon: same zone name can exist public and private.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure Public zone ≈ Route 53 hosted zone; Private zone ≈ Route 53 private hosted zone; Private Resolver ≈ Route 53 Resolver inbound/outbound endpoints. Azure custom DNS VM ≈ bind on EC2.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Public zone = internet-facing authoritative zone hosted by Azure DNS.',
                  'Private zone = zone resolved only by linked VNets (and their peers via link).',
                  'Custom DNS server = VM/forwarder you manage; VNet DNS is then your responsibility.',
                  'Azure-provided DNS = 168.63.129.16 virtual internal resolver.',
                  'Private Resolver endpoints = inbound (queries into Azure) / outbound (queries out to Azure).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Public zones for internet-facing DNS; private zones for VNet/local naming.',
          'VNet resolution: Azure-provided 168.63.129.16 by default, or custom DNS (you own forwarding).',
          'For on-prem ↔ Azure private names, Azure DNS Private Resolver is the managed bridge.',
          'Auto-registration only works on private zones linked to VMs in the VNet.',
          'Never hand-pin hosts entries for private endpoints — fix the DNS layer.',
        ],
        terminology: [
          { term: 'Private zone', def: 'Zone resolvable only via VNet links' },
          { term: 'Private Resolver', def: 'Managed hybrid DNS service (inbound/outbound endpoints)' },
          { term: 'Split-horizon DNS', def: 'Same FQDN resolving differently inside vs outside your network' },
          { term: 'Custom DNS', def: 'VNet configured to use your own resolvers instead of Azure-provided' },
        ],
        mentalModel:
          'Public phone book, private phone book, and a translator (Private Resolver) for cross-network queries.',
        thirtySecondAnswer:
          'Azure DNS hosts public zones and private zones linked to VNets. Default VNet DNS is Azure-provided (168.63.129.16); custom DNS shifts resolution responsibility to me, including forwarding. For Private Link, the privatelink.* private zones must be linked or forwarded — hybrid resolution via Azure DNS Private Resolver inbound/outbound endpoints. On-prem forwards the private zones; external clients keep the public answer, which fails by design when public access is off.',
        interview: [
          {
            kind: 'concept',
            question: 'What is 168.63.129.16?',
            answer: 'A virtual, ever-present internal IP for Azure-provided DNS. When a VNet uses default Azure DNS, this serves as the resolver. Custom DNS replaces it with your own resolvers, after which you own forwarding rules for both private zones and public names.',
            explanation: 'A well-known detail worth one crisp line.',
            testing: 'Real operational experience signals.',
            commonWrong: 'Confusing it with a public DNS or Google DNS.',
          },
          {
            kind: 'concept',
            question: 'When is split-horizon a problem, and how do you spot it?',
            answer: 'When a name (e.g. api.contoso.com) exists in both public and private zones and clients resolve differently. Spot by comparing nslookup inside vs outside your network, and by checking which zone-link actually answers. Common gotcha: VNet resolution picks private zone with a wildcard record and breaks a public subdomain unintentionally.',
            explanation: 'Subtle DNS design question.',
            testing: 'Attention to resolution layers.',
            commonWrong: 'Assuming one zone per name globally.',
          },
          {
            kind: 'concept',
            question: 'Public vs private zone — what differs in practice for a resource like a storage account?',
            answer: 'Public: real internet resolution (FQDN → public IP). Private: only linked VNets see the record — e.g. privatelink.blob.core.windows.net has A records only for endpoints in your network, returning private IPs. Same FQDN, different audiences.',
            explanation: 'Anchor for the Private Link DNS story.',
            testing: 'Whether they separate resolution audiences clearly.',
            commonWrong: 'Thinking private zones need no VNet link.',
          },
          {
            kind: 'scenario',
            question: 'Your on-prem app resolves a Private-Endpoint-backed service to a public IP and fails after public access was turned off.',
            answer: 'On-prem DNS is not resolving the privatelink zone. Fix at DNS: forward the relevant privatelink.* zones and corp/internal domains from the on-prem DNS (bind, AD DNS, etc.) to Azure DNS Private Resolver inbound endpoints. Confirm with nslookup from on-prem showing the private IP, and add outbound endpoints so Azure can reverse-resolve if needed.',
            explanation: 'Real hybrid DNS failure.',
            testing: 'Debugging across networks.',
            commonWrong: 'Trying to fix at the network layer — this is a DNS problem.',
          },
          {
            kind: 'scenario',
            question: 'A subnet uses custom DNS VMs, and Private Endpoints stopped resolving after a change. What is the first thing to check?',
            answer: 'Whether the custom DNS VM still forwards privatelink.* to Azure (168.63.129.16 or Private Resolver), and whether an Azure Policy or someone changed its resolver config. Also check the VNet\'s DNS servers setting (requires reboot/lease renewal to apply).',
            explanation: 'Custom-DNS forwarding is a common production footgun.',
            testing: 'Practical DNS ops.',
            commonWrong: 'Blaming the endpoint itself.',
          },
          {
            kind: 'followup',
            question: 'In a hub-spoke design, where do you place Private Resolver and private DNS zones and why?',
            answer: 'Centralise in the hub (or dedicated DNS subnet): resolver inbound/outbound endpoints in the hub, and all privatelink zones linked only to the hub VNet with peering allowing resolution via forwarding — avoids linking dozens of zones to every spoke, simplifies on-prem forwarding, and keeps one authority for private names.',
            explanation: 'Centralisation vs sprawl judgement.',
            testing: 'Network-design maturity.',
            commonWrong: 'Linking every private zone to every spoke VNet and duplicating resolver config.',
          },
        ],
        sources: [
          { label: 'Azure DNS', url: 'https://learn.microsoft.com/en-us/azure/dns/dns-overview' },
          { label: 'Private DNS zones for Public Endpoints', url: 'https://learn.microsoft.com/en-us/azure/virtual-network/what-is-azure-dns' },
          { label: 'Azure DNS Private Resolver', url: 'https://learn.microsoft.com/en-us/azure/dns/private-resolver-overview' },
        ],
      },
    ],
  },
  {
    id: 'azure-m4',
    title: 'Storage',
    blurb: 'Storage accounts, Blob tiers, Azure Files, managed disks and the replication ladder (LRS → ZRS → GRS → RA-GRS) — plus access keys vs SAS vs managed identity.',
    lessons: [
      {
        id: 'azure-storage-account',
        title: 'Storage Accounts & Replication',
        priority: 'must',
        minutes: 13,
        summary:
          "A storage account is the billing/security umbrella over Blob, Files, Queue and Table services, with a replication mode (LRS/ZRS/GRS/RA-GRS/GZRS) chosen at account level. Access control runs from account keys → SAS → Entra ID (managed identity), and modern design leans on the last one.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A storage account is a warehouse. Blob is the pallet storage (objects of any size), Files are the shelf space you rent to a shop (shared drives, SMB/NFS), Queues are the in-tray for messages, and Tables are simple ledger rows. Replication mode is your insurance policy: LRS keeps 3 copies in one building, ZRS spreads them across the neighbourhood (zones), GRS mirrors to a warehouse in the next city.',
              },
              {
                type: 'p',
                text: 'A **storage account** exposes four services over REST: **Blob** (block/append/page blobs), **Azure Files** (SMB/NFS shares), **Queue** (simple messages), **Table** (NoSQL key-value). Names must be globally unique and DNS-compatible; endpoints look like `myaccount.blob.core.windows.net`, optionally with a **private endpoint** for private access. **Replication** is a per-account choice: LRS (3 copies, one zone/datacenter), ZRS (3 copies across AZs), GRS (LRS + async replication to paired region), RA-GRS (GRS + read access to secondary), GZRS/GZRS+RA (zone-redundant primary + geo). **Access layers**: account keys (god-mode, rotate/avoid), SAS tokens (scoped, time-limited URLs), and **Entra ID/managed identity** (the modern default).',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Replication is not backup',
                text: 'LRS/ZRS/GRS protect against infrastructure loss, not human error: deleting a blob or overwriting data replicates the mistake. Real backup needs soft delete / point-in-time restore / immutable (WORM) containers / backup-to-another-account. Interviews punish conflating redundancy with data protection.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Replication and access, precisely',
            blocks: [
              {
                type: 'table',
                headers: ['Mode', 'Copies', 'Survives', 'RPO', 'Use when'],
                rows: [
                  ['LRS', '3 in one zone/datacenter', 'Drive/rack/server failure', 'n/a (synchronous)', 'Cheap, transient data, rebuildable'],
                  ['ZRS', '3 across availability zones', 'Datacenter/zone loss', 'n/a (synchronous)', 'Default for prod inside one region'],
                  ['GRS', '3 LRS + async copy to paired region', 'Regional outage', 'Minutes (async)', 'Regulatory/dr-safe data'],
                  ['RA-GRS', 'GRS + readable secondary', 'Regional outage + read offload', 'Minutes', 'DR with read-side in paired region'],
                  ['GZRS / RA-GZRS', 'Zone-redundant primary + geo copy', 'Zone + region events', 'Minutes', 'High-tier prod with DR'],
                ],
              },
              {
                type: 'code',
                lang: 'bash',
                code: 'az storage account create -g rg-data -n ordersdata --sku Standard_GZRS \\\n  -l westeurope --kind StorageV2 --min-tls-version TLS1_2 \\\n  --allow-shared-key-access false --public-network-access Disabled\naz storage account keys list -g rg-data -n ordersdata  # keys still exist — but app should use Entra\naz storage blob service-properties update -n ordersdata --enable-delete-retention true --delete-retention-days 30',
                caption: 'Modern account shape: GZRS, TLS 1.2, shared-key access off, public access off, soft delete on',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'The access-control ladder',
                props: {
                  steps: [
                    { node: 'Entra ID', packet: 'token', narration: 'App authenticates with managed identity', detail: 'DefaultAzureCredential picks up the identity; RBAC (Storage Blob Data Contributor etc.) scopes what the app may do. Preferred path — no secrets.' },
                    { node: 'SAS', packet: 'signed URL', narration: 'Time-limited, scoped URL for specific access', detail: 'Delegation SAS (Entra-signed) preferred over account-key SAS. Used for browser uploads/downloads or short-lived grants.' },
                    { node: 'Blob service', packet: 'REST', narration: 'Request hits blob endpoint', detail: 'publicNetworkAccess disabled → only private endpoints / trusted networks accepted. TLS 1.2 enforced.' },
                    { node: 'Storage replication', packet: 'sync', narration: 'Data durably replicated per SKU', detail: 'LRS/ZRS write synchronously; GRS/GZRS additionally replicate async to the paired region — the RPO gap is where data loss could occur in a region event.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Access keys vs SAS vs Entra: keys are all-or-nothing credentials to the whole account (disable with allowSharedKeyAccess=false); SAS is delegation without sharing keys but lives as a URL that can leak; Entra ID/RBAC gives least-privilege, rotation-free, auditable access — which is why Microsoft\'s guidance and every security interview point there. SAS still has a legitimate niche: direct end-client access to blob content.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic prod account: StorageV2 with GZRS (or ZRS in non-DR-critical cases), static website off for API accounts, hierarchical namespace (ADLS Gen2) when data lake workloads exist, private endpoints for blob/files, Entra-only access (allowSharedKeyAccess=false), soft delete + point-in-time restore on containers with versioning enabled, and lifecycle policies managing tier movement.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Storage account ≈ S3 + EFS + SQS + DynamoDB crammed together (blob ≈ S3, Files ≈ EFS/SMB via FSx, Queue ≈ SQS, Table ≈ DynamoDB). Replication mapping: LRS/ZRS are Azure-specific regional redundancy options (S3 is 11-nines across ≥3 AZs by default); GRS/RA-GRS ≈ CRR (Cross-Region Replication) with RA-GRS readable secondary having no exact S3 equivalent. SAS ≈ S3 presigned URL. Access keys ≈ IAM access keys (discouraged).',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Storage control picks',
                props: {
                  title: 'Which control fits?',
                  options: ['LRS + soft delete', 'ZRS', 'GRS + immutable container', 'RA-GRS'],
                  scenarios: [
                    { scenario: 'Temp files for a daily ETL job; loss is inconvenient but recoverable by re-running the job; cost matters.', correct: 0, explanation: 'LRS with soft delete (or even just LRS) is the cheapest honest choice — redundant copies beyond the regional minimum buy nothing for rebuildable data.', wrong: { 1: 'ZRS adds datacenter-loss protection the workload does not need — pure cost.', 2: 'GRS + immutability is overkill (and immutability actively blocks deletion — bad for temp data).', 3: 'RA-GRS pays for geo redundancy and a readable secondary for files that are rebuildable.' } },
                    { scenario: 'Production app data (invoices, user docs) must survive zone loss without cross-region cost.', correct: 1, explanation: 'ZRS keeps data available through a single-zone outage within the region, at moderate cost — the standard prod default.', wrong: { 0: 'LRS dies with the datacenter/zone — fails the survivability bar.', 2: 'GRS survives region loss but primary is still only LRS (zone-loss vulnerable) — wrong replication axis for the stated risk.', 3: 'RA-GRS solves region + read-offload; primary is still LRS. Overshoots cost without fixing zone survivability of the primary.' } },
                    { scenario: 'Audit records that must be kept verbatim for 7 years and survive even a whole-region failure.', correct: 2, explanation: 'GRS + immutable (WORM) policy: geo-redundant copies plus write-once-read-many immutability that no admin or compromise can alter.', wrong: { 0: 'Soft delete is retention for deletes, not tamper-proofing, and not geographically safe.', 1: 'ZRS has no region-level protection and no tamper-proofing.', 3: 'RA-GRS is about reading the secondary, not about immutability or compliance retention.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Block / append / page blob = object, log-stream / VHD disk blob types.',
                  'SAS = shared access signature — delegated, time-limited access URL.',
                  'allowSharedKeyAccess = account flag that disables key-based data-plane auth.',
                  'Soft delete / versioning / PITR = data-protection features (not replication).',
                  'Immutable blob storage = WORM policies (time-based / legal hold).',
                  'ADLS Gen2 = Blob with hierarchical namespace for data-lake workloads.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'One account, four services (Blob, Files, Queue, Table), one replication mode, one security surface.',
          'LRS/ZRS are intra-region, GRS/RA-GRS add cross-region async DR with an RPO window.',
          'Replication is not backup — soft delete, versioning, immutability are the data-protection layer.',
          'Managed identity / RBAC beats keys and SAS for app access; disable shared-key access where possible.',
          'GZRS/RAGZRS combine zone-redunant primary with geo replication for high-end prod.',
        ],
        terminology: [
          { term: 'LRS', def: 'Locally redundant: 3 copies in one datacenter/zone' },
          { term: 'ZRS', def: 'Zone-redundant: 3 copies across availability zones' },
          { term: 'GRS / RA-GRS', def: 'Geo-redundant (async to paired region); RA adds read access to the secondary' },
          { term: 'SAS', def: 'Shared Access Signature — signed, scoped, time-limited URL' },
          { term: 'allowSharedKeyAccess', def: 'Flag to disable account-key data-plane auth (Entra-only mode)' },
          { term: 'Immutable storage', def: 'WORM retention (time-based or legal hold) on blob containers' },
        ],
        mentalModel:
          'Warehouse with four services, one insurance policy (replication), and three kinds of visitor pass (keys, SAS, Entra passes).',
        thirtySecondAnswer:
          'A storage account is the umbrella over Blob, Files, Queue and Table with one replication mode: LRS keeps 3 copies in one datacenter, ZRS spreads them across zones, GRS/RA-GRS asynchronously replicate to the paired region, and GZRS combines zone-level primary with geo copy — I pick ZRS/GZRS for prod, LRS for throwaway. I treat replication as durability, not backup — soft delete, versioning and immutability are the separate data-protection layer. App access is managed identity with RBAC where possible, delegation SAS for direct end-client access, and shared-key access disabled.',
        interview: [
          {
            kind: 'concept',
            question: 'ZRS vs GRS — what exactly does each protect against and what are the trade-offs?',
            answer: 'ZRS: 3 synchronous copies across availability zones in one region — survives drive/rack/datacenter/zone loss, same-region latency, no DR. GRS: LRS primary plus asynchronous replication to the paired region — survives regional loss but with minutes of RPO (data loss window) and primary redundancy is only LRS. Trade-off: ZRS better within-region availability; GRS disaster survivability. GZRS combines both.',
            explanation: 'The core replication ladder question.',
            testing: 'Whether they can rank and combine redundancy correctly.',
            commonWrong: 'Assuming GRS is strictly better — the primary is only LRS and RPO is async.',
          },
          {
            kind: 'concept',
            question: 'Account keys vs SAS tokens vs Entra ID — where does each belong?',
            answer: 'Keys: never for app data access — they are account-wide credentials (disable with allowSharedKeyAccess=false). SAS: bounded legitimate use for direct end-client content access (browser upload/download) — prefer user-delegation SAS signed with Entra. Entra ID + RBAC: default for apps and automation via managed identity — least privilege, no rotation, full audit.',
            explanation: 'Identity-led security design is the modern expectation.',
            testing: 'Whether they have internalised the security guidance.',
            commonWrong: 'Defaulting to keys because the SDK examples use them.',
          },
          {
            kind: 'concept',
            question: 'Why is RA-GRS useful beyond disaster recovery?',
            answer: 'The secondary endpoint is readable — read geo-redundantly for read-heavy workloads, regional failover drills, or serving cached/static data closer to a second geography. Also useful as a warm standby for cross-region read failover before full failover.',
            explanation: 'Tests the RA part specifically.',
            testing: 'Whether the secondary read path is understood.',
            commonWrong: 'Only associating RA-GRS with "more copies".',
          },
          {
            kind: 'scenario',
            question: 'An engineer accidentally deleted 1000 blobs on the production account and replication copied the deletion. How do you prevent and how do you recover?',
            answer: 'Prevent/recover: enable soft delete for blobs (deleted blobs recoverable for retention days), blob versioning, and point-in-time restore to roll back to a moment. For stronger guarantees use immutable containers. Recover now by restoring versions/deleted blobs if retention was already on; otherwise restore from backup account snapshots. Replication copying deletion is expected — durability is not data protection.',
            explanation: 'Human-error scenario.',
            testing: 'Data-protection layer versus replication layer.',
            commonWrong: 'Expecting replication to undo deletes.',
          },
          {
            kind: 'scenario',
            question: 'Your blob-stored app uses an account key baked into appsettings; a static site client needs direct upload. Redesign the access.',
            answer: 'App: use managed identity (system-assigned) with Storage Blob Data Contributor scoped to the container — no key at all, enable allowSharedKeyAccess=false. Static client: user-delegation SAS generated server-side with short expiry and scoped permissions, returned on a trusted API call. Rotate and disable the old keys after migration.',
            explanation: 'Modern access redesign.',
            testing: 'Real security migration.',
            commonWrong: 'Generating a very long-lived SAS from the key and calling it done.',
          },
          {
            kind: 'followup',
            question: 'If I add hierarchical namespace (ADLS Gen2) to this account, what changes?',
            answer: 'Blob service gains a real directory tree with ACLs — better for data-lake analytics (native POSIX-ish ACLs), but some blob features (e.g. certain SAS patterns/portal experiences) change; account is then a data-lake Gen2 account. Decide per account: hierarchical namespace is an account-level choice, not container level.',
            explanation: 'Tests whether they know Gen2 is account-scoped.',
            testing: 'Gen2 nuance.',
            commonWrong: 'Thinking ADLS Gen2 is a separate service or a container toggle.',
          },
        ],
        sources: [
          { label: 'Storage account overview', url: 'https://learn.microsoft.com/en-us/azure/storage/common/storage-account-overview' },
          { label: 'Redundancy options', url: 'https://learn.microsoft.com/en-us/azure/storage/common/storage-redundancy' },
          { label: 'Authorize with Entra ID', url: 'https://learn.microsoft.com/en-us/azure/storage/common/storage-auth-aad' },
        ],
      },
      {
        id: 'azure-blob-tiers',
        title: 'Blob Tiers & Lifecycle',
        priority: 'must',
        minutes: 12,
        summary:
          'Block blobs live in access tiers — Hot, Cool, Cold, Archive — trading per-GB storage cost against access cost and latency; lifecycle policies move blobs automatically. Tier choice is the classic "cost vs access" question.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Blob tiers are warehouse shelves: Hot = front-of-store, instant grab, pricey rent. Cool/Cold = back-of-store, cheaper rent, small handling fee each visit. Archive = off-site vault — cheap rent, hours to fetch. Lifecycle policy is the moving company that automatically shifts boxes along the shelves by their last-touched date.',
              },
              {
                type: 'p',
                text: 'Block blobs have an **access tier** (per-blob or per-container default): **Hot** (lowest access cost, highest storage), **Cool** (lower storage, higher access + early-deletion minimum ~30 days), **Cold** (lower still, ~90-day minimum), **Archive** (cheapest storage, rehydration hours, ~180-day minimum, tier change not instant, offline). **Lifecycle management policies** automate tier changes or deletes on last-modified/accessed age. Rehydrating from Archive means setting the tier back (Cool/Hot) and waiting — hours, not seconds.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Interviews love this because it is a cost model, not a technology: pick the tier by access pattern, not by price table. Log data no one reads → Archive; report backing data read occasionally → Cool; anything with user-facing latency → Hot. Then let lifecycle rules enforce it — no manual tagging.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Lifecycle in practice',
                props: {
                  steps: [
                    { node: 'upload', packet: 'Hot', narration: 'New blob lands in Hot', detail: 'Account or container default tier applies; lifecycle rules override per blob by age.' },
                    { node: '30 days', packet: 'Cool', narration: 'Rule moves to Cool', detail: 'Rule: lastModified > 30 days → Cool. Early-deletion minimums mean you pay Cool prices retroactively if accessed/deleted too early.' },
                    { node: '180 days', packet: 'Archive', narration: 'Rule archives old blobs', detail: 'Offline tier: data intact, but retrieving costs time (hours) and a rehydration path.' },
                    { node: '7 years', packet: 'delete', narration: 'Rule deletes expired blobs', detail: 'Or snapshot/previous-version cleanup — lifecycle can prune old versions and snapshots independently.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'json',
                code: '{\n  "rules": [{\n    "name": "archive-old-logs",\n    "enabled": true,\n    "type": "Lifecycle",\n    "definition": {\n      "filters": { "blobTypes": ["blockBlob"], "prefixMatch": ["logs/"] },\n      "actions": {\n        "baseBlob": {\n          "tierToCool": { "daysAfterModificationGreaterThan": 30 },\n          "tierToArchive": { "daysAfterLastAccessTimeGreaterThan": 180 },\n          "delete": { "daysAfterModificationGreaterThan": 2555 }\n        }\n      }\n    }\n  }]\n}',
                caption: 'Lifecycle rule: touch-based tiering plus 7-year retention',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical SaaS: invoices and reports uploaded into a container (Hot), lifecycle archives them after a year and deletes after statutory retention; audit logs to a separate immutable container (Archive after 180 days, no delete); user-avatars always Hot with CDN or SAS delivery. Monitoring keeps an eye on Archive rehydrations (they signal process bugs) and on early-deletion penalties.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Hot ≈ S3 Standard, Cool ≈ S3 Standard-IA, Cold ≈ Glacier Instant Retrieval, Archive ≈ Glacier Deep Archive. Lifecycle rules ≈ S3 lifecycle transitions. Rehydration ≈ Glacier restore.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Tier picks',
                props: {
                  title: 'Which tier?',
                  options: ['Hot', 'Cool', 'Archive', 'Lifecycle + Archive'],
                  scenarios: [
                    { scenario: 'Product images served directly to web users, many reads per second, millisecond latency expected.', correct: 0, explanation: 'Hot: lowest access cost and latency; per-GB storage price is the price of being user-facing.', wrong: { 1: 'Per-read pricing on Cool would destroy the bill for a many-reads workload and add latency.', 2: 'Archive is offline — impossible to serve live.', 3: 'An archive lifecycle rule would actively downgrade hot data — harmful.' } },
                    { scenario: 'Monthly backup files kept 90 days, read about twice total, deleted after.', correct: 1, explanation: 'Cool: cheap storage, tolerable per-access cost, and the ~30-day early-deletion floor fits a 90-day retention cleanly.', wrong: { 0: 'Hot storage price for barely-read data wastes the main cost lever.', 2: 'Archive makes the handful of legitimate reads an hours-long ordeal — wrong for a backup you may restore in an emergency.', 3: 'Lifecycle to Archive over 90-day retention would trigger early-deletion charges and complexity for little gain.' } },
                    { scenario: '10 TB of raw sensor data, written once, must be kept 5 years, expected to be read rarely for machine-learning experiments.', correct: 3, explanation: 'Lifecycle policy moving blobs to Archive (after some months) best fits write-rarely-read-rarely at scale; rehydration via lifecycle when an experiment needs data.', wrong: { 0: 'Hot would be ruinous for 5 years of rarely-read data.', 1: 'Cool is a fine intermediate but misses the big savings at 10 TB scale over 5 years — Archive is the classic answer.', 2: 'Archive alone is fine without lifecycle at this scale, but lifecycle automates tiering by age — and the option combines that.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Access tier = per-blob or per-container/default cost tier (Hot/Cool/Cold/Archive).',
                  'Lifecycle policy = rule set for automated tier changes and deletion by age.',
                  'Early deletion = retroactive charge when a tiered blob is deleted before its minimum days.',
                  'Rehydration = moving a blob out of Archive back to an online tier (takes hours).',
                  'Immutability container = WORM container for compliance (time-based / legal hold).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Hot/Cool/Cold/Archive trade access cost/latency against storage price.',
          'Early-deletion minimums differ per tier (~30/90/180 days) — plan retention accordingly.',
          'Lifecycle rules automate tier changes and deletes; use last-access-time for data you cannot predict.',
          'Archive is offline tier: hours to rehydrate, cannot serve live reads.',
          'Choose by access pattern, not by sticker price.',
        ],
        terminology: [
          { term: 'Hot / Cool / Cold / Archive', def: 'Blob access tiers from cheap-to-read to cheap-to-store' },
          { term: 'Lifecycle policy', def: 'Rules that automatically tier/expire blobs and versions' },
          { term: 'Rehydration', def: 'Moving a blob out of Archive online (hours)' },
          { term: 'Early deletion', def: 'Charge for deleting below the tier minimum retention' },
          { term: 'Blob versioning', def: 'Automatic previous-version retention on writes' },
        ],
        mentalModel:
          'Warehouse shelving: the closer to front, the pricier the rent and the faster the grab. Lifecycle rules are the automated moving company.',
        thirtySecondAnswer:
          'Block blobs live in access tiers — Hot for user-facing reads, Cool/Cold for occasionally-accessed content with ~30/90-day minimums, Archive for rarely-touched data with hours-long rehydration. I pick by access pattern and let lifecycle policies enforce it (tier by age, delete at retention end) rather than price tables. Trade-offs are early-deletion charges, archive latency and per-access cost — for 10 TB of cold data, lifecycle to Archive pays for itself; for user-facing content, never leave Hot.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain the early-deletion charge and why it exists.',
            answer: 'Each online tier carries a minimum retention (Hot n/a, Cool ~30d, Cold ~90d, Archive ~180d). Deleting (or moving out) a blob before its minimum charges the full remaining period at that tier\'s rate. It exists because moving tiers has real cost and the model prices commitment to the tier, like a rental minimum term.',
            explanation: 'The subtle cost mechanic.',
            testing: 'Whether the cost model is understood.',
            commonWrong: 'Not knowing minimums exist per tier.',
          },
          {
            kind: 'concept',
            question: 'How is Archive tier different from Cool/Cold in a way your application must handle?',
            answer: 'Archive is offline: requests to read/overwrite a blob in Archive fail; you set the tier back to Cool/Hot (rehydration, up to several hours) then read. Apps should fail gracefully or proactively rehydrate; lifecycle rules can automate both directions.',
            explanation: 'Behavioral distinction rather than just pricing.',
            testing: 'Practical app implications.',
            commonWrong: 'Treating Archive as merely "pricier to read".',
          },
          {
            kind: 'concept',
            question: 'Per-blob vs per-container tier — how do they interact and which do you set?',
            answer: 'You can set an account/container default tier, then override per blob (tier property) or via lifecycle rules. Practical pattern: account default Hot for general containers; lifecycle overrides per prefix for specific data classes. Per-blob tier changes are cheap but tier-change history (and any minimums) applies.',
            explanation: 'Configuration granularity.',
            testing: 'Whether they have set this up, not just read about it.',
            commonWrong: 'Setting per-blob tiers manually forever instead of automating.',
          },
          {
            kind: 'scenario',
            question: 'Audit logs must be kept 7 years, tamper-proof, and read only in investigations. Design the blob storage.',
            answer: 'Write-only container with immutability (time-based policy 7 years, or legal hold per record), lifecycle tiering to Archive after some months, soft delete disabled for that container (or retained for short window) since immutability forbids deletion anyway, RA-GRS/GZRS for geo resilience. Access via RBAC, allowSharedKeyAccess=false, and audit reads.',
            explanation: 'Compliance-aware storage design.',
            testing: 'Combining retention, immutability and redundancy layers.',
            commonWrong: 'Relying on lifecycle delete for retention (delete + immutability conflict) or ignoring tamper-proofing.',
          },
          {
            kind: 'scenario',
            question: 'Your blob bill is unexpectedly 3x and you find hot-tier blobs that are 2 years old. What went wrong and how to fix?',
            answer: 'No lifecycle policy (or a rule that only targets some prefixes), account default tier Hot, and no automatic tiering. Fix: define lifecycle rules by prefix/age (Cool at 30 days, Archive per data class), set the account default tier to the tier most content actually is, enable last-access-time tracking so access-aware tiering works, and alert on tiering coverage (which prefixes are inside the policy).',
            explanation: 'Cost debugging in practice.',
            testing: 'Practical lifecycle enforcement.',
            commonWrong: 'Manually re-tiering blobs one by one.',
          },
          {
            kind: 'followup',
            question: 'If I need to keep some blobs in Archive but occasionally list them (metadata only), is that possible?',
            answer: 'Yes — listing works across tiers; only blob content reads/writes to Archive fail. Blob metadata (name, size, tier, last-modified) is always online. So cataloguing and lifecycle rules work against Archive blobs without rehydration.',
            explanation: 'Practical Archive nuance.',
            testing: 'Depth beyond the headline tier semantics.',
            commonWrong: 'Assuming listing requires rehydration.',
          },
        ],
        sources: [
          { label: 'Blob access tiers', url: 'https://learn.microsoft.com/en-us/azure/storage/blobs/access-tiers-overview' },
          { label: 'Lifecycle management', url: 'https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview' },
          { label: 'Immutable blob storage', url: 'https://learn.microsoft.com/en-us/azure/storage/blobs/immutable-blob-storage' },
        ],
      },
      {
        id: 'azure-files-disks',
        title: 'Azure Files & Managed Disks',
        priority: 'good',
        minutes: 10,
        summary:
          'Azure Files is a managed SMB/NFS share usable from anywhere (VMs, containers, even on-prem over SMB 3); managed disks are VM block storage in Standard HDD/SSD, Premium and Ultra tiers. Both are common interview questions when containers or VMs are involved.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Managed disks are a hard drive you rent for exactly one computer — locked to that VM, no shared shelves. Azure Files is a filing cabinet in a shared suite: multiple computers (VMs, on-prem machines, containers) mount it as one drive letter or volume.',
              },
              {
                type: 'p',
                text: '**Azure Files** exposes SMB 3 (encryption in transit, works from Linux/Windows/on-prem over the internet with port 445) or NFS 4.1 (mostly from VNets). Two tiers: **Standard** (HDD-backed, transaction-priced) and **Premium** (SSD-backed, provisioned capacity). Integrates into **AD/AAD Kerberos** for Windows-style permissions. Useful for lift-and-shift apps expecting a file share, container persistent volumes, or legacy log/config shares. **Managed disks** for VMs: Standard HDD/SSD, Premium SSD, Premium v2, Ultra (per-config tuning, lowest latency). Bursting exists for smaller Premium disks; snapshots, disk encryption (SSE with platform/customer-managed keys), and disk-level Azure Backup.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The distinction matters for containers and stateful services: AKS uses Premium managed disks via CSI for single-writer volumes, Azure Files CSI for shared, multi-pod file volumes, and Ultra for latency-critical DBs. Knowing which storage primitive a workload needs (shared file vs exclusive block) is the differentiator.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Mounting Azure Files from three vantage points',
                props: {
                  steps: [
                    { node: 'Windows VM', packet: 'SMB', narration: 'net use Z: \\\\myaccount.file.core.windows.net\\share', detail: 'SMB 3 with encryption in transit; AD-based Kerberos auth if domain-joined with Azure Files AD integration.' },
                    { node: 'Linux VM', packet: 'mount', narration: 'mount -t cifs / NFS', detail: 'CIFS with Kerberos/Entra credentials or account key; NFS via VNet-peered endpoint (privatelink supported).' },
                    { node: 'App VM to endpoint', packet: 'private', narration: 'Private endpoint keeps traffic inside', detail: 'file endpoint via privatelink zone; port 445 blocked by many ISPs — private endpoint solves the ISP-block case too.' },
                    { node: 'Backup', packet: 'daily', narration: 'Share snapshots/backup', detail: 'Point-in-time snapshots or Azure Backup for shares; soft-delete for shares is available and should be on.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical uses: legacy file server lift-and-shift (mount Azure Files share instead of rebuilding a file server); AKS workloads needing many pods to read the same config (Azure Files CSI); SQL Server VMs with Premium SSD disks; IOPS-heavy DB using Ultra disks; VM backup with disk snapshots + Backup vault.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure Files ≈ EFS (NFS) / FSx for Windows File Server (SMB) — SMB + NFS in one service is Azure\'s differentiator. Managed disks ≈ EBS (Standard/Premium/Ultra ≈ gp2/gp3/io1-io2).',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Premium Azure Files = SSD-backed share, provisioned capacity and IOPS.',
                  'SMB 3 with encryption = secure share usable from anywhere with port 445.',
                  'NFS 4.1 = file share restricted to VNet-connected clients.',
                  'Page blob = underlying backing store for managed unmanaged disks (page blobs live in blob storage).',
                  'Ultra disk = per-VM, configurable IOPS/throughput disk for latency-critical workloads.',
                  'Disk snapshot = point-in-time disk copy for backup/recovery.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Azure Files: shared SMB/NFS share, mountable from VMs, containers, and on-prem.',
          'Managed disks: exclusive to one VM, tiers Standard HDD/SSD, Premium, Premium v2, Ultra.',
          'AD integration gives Azure Files Kerberos-based Windows permissions.',
          'Ultra disks for latency-critical DBs are per-VM and cannot attach to multiple VMs simultaneously (except via disk-level shared feature).',
          'CSI drivers in AKS: Azure Disk for single-writer volumes, Azure Files for multi-pod shares.',
        ],
        terminology: [
          { term: 'Azure Files', def: 'Managed SMB/NFS share, Standard or Premium tier' },
          { term: 'Managed disk', def: 'VM-attached block storage with several performance tiers' },
          { term: 'Ultra disk', def: 'Highest-performance, per-config IOPS/MBps block storage' },
          { term: 'CSI driver', def: 'Kubernetes storage plugin exposing Azure Disk/Files as PVCs' },
          { term: 'Page blob', def: 'Random-write blob type backing VHDs/older disks' },
        ],
        mentalModel:
          'One rented hard drive (disk) vs a filing cabinet anyone with the key can use (Azure Files share).',
        thirtySecondAnswer:
          'Azure Files gives shared SMB 3 and NFS shares usable from VMs, containers or on-prem — great for lift-and-shift file servers and multi-pod access, with Premium SSD-backed tiers and AD Kerberos integration. Managed disks are VM block storage that scale from Standard HDD through Premium v2 and Ultra for latency-critical workloads; snapshots and customer-managed keys give data protection. In AKS, the Disk CSI gives single-writer block volumes while the Files CSI gives multi-pod file volumes — choosing means knowing whether the workload shares access or owns it exclusively.',
        interview: [
          {
            kind: 'concept',
            question: 'When would you choose Azure Files over Blob (Data Lake) for a file-storage workload?',
            answer: 'When the workload needs filesystem semantics — SMB paths, POSIX locks, mounted drives, directory-level permissions — e.g. a legacy app with \\\\server\\share configs, or multi-pod shared volumes. Blob wins for massive-scale object storage, HTTP access, lifecycle tiering and data-lake analytics.',
            explanation: 'The classic Files-vs-Blob boundary.',
            testing: 'Whether they know the semantic difference, not just the products.',
            commonWrong: 'Treating Azure Files and Blob as interchangeable.',
          },
          {
            kind: 'concept',
            question: 'How do Ultra disks differ from Premium SSD, and what workload justifies one?',
            answer: 'Ultra disks let you configure IOPS/throughput/size independently at attach time and support sub-millisecond class latencies — for high-end OLTP databases, real-time analytics. You pay for the configuration; Premium v2 now offers configurable IOPS/throughput too, so the Ultra story narrows to truly extreme-latency needs.',
            explanation: 'Nuanced storage-tier question.',
            testing: 'Depth beyond "Premium is faster than standard".',
            commonWrong: 'Saying Ultra is just a bigger Premium.',
          },
          {
            kind: 'concept',
            question: 'Can two VMs mount one managed disk and why does that matter?',
            answer: 'Not as a normal shared volume — managed disks are exclusive per VM (shared disks exist for specific scenarios like Windows Server Failover Clustering where the OS handles coordination). This is why multi-writer shared storage belongs on Azure Files or another purpose-built store.',
            explanation: 'Block vs file storage semantics.',
            testing: 'Whether they know exclusivity constraints.',
            commonWrong: 'Assuming managed disks are shareable across VMs like a SAN.',
          },
          {
            kind: 'scenario',
            question: 'A legacy Windows app expects a D:\\data file share; 5 VMs must access it. What do you deploy?',
            answer: 'Azure Files with SMB 3 in a premium (or standard) tier, AD Kerberos integration (or Entra), private endpoint for private access, snapshot/backup for data protection. Optionally DFS namespaces for the classic UNC path so app config barely changes.',
            explanation: 'Lift-and-shift realistic pattern.',
            testing: 'Practical PaaS substitution for a file server.',
            commonWrong: 'Proposing a new VM with a file server, or a blob container with POSIX-like expectations.',
          },
          {
            kind: 'scenario',
            question: 'Your VM hosts have grown and the managed disk is hitting IOPS limits. What are your options?',
            answer: 'Resize the disk tier (Standard SSD → Premium), switch to Premium v2 or Ultra for configurable IOPS and throughput, use bursting on smaller Premium disks, and check the VM SKU itself for IOPS caps (often the VM, not the disk, is the bottleneck). Also consider caching settings (host caching read/write) and separating OS/data disks.',
            explanation: 'Perf troubleshooting.',
            testing: 'Whether they know disk and VM limits are coupled.',
            commonWrong: 'Blaming the disk alone when the VM SKU throttles.',
          },
          {
            kind: 'followup',
            question: 'If I ask the same file share to be available from three regions, what changes?',
            answer: 'Azure Files is regional — no native multi-region share. Options: Premium tier with ADFS/DFS-R-style replication is not built-in for Azure Files cross-region; realistic answers are ZRS in-region for durability, Azure File Sync for on-prem caching, or an application-level replication strategy. Being honest: single-region share + cross-region DR plan is the default design.',
            explanation: 'Honest limitation.',
            testing: 'Whether they know Files is regional.',
            commonWrong: 'Claiming Azure Files replicates cross-region natively.',
          },
        ],
        sources: [
          { label: 'Azure Files overview', url: 'https://learn.microsoft.com/en-us/azure/storage/files/storage-files-introduction' },
          { label: 'Managed disks overview', url: 'https://learn.microsoft.com/en-us/azure/virtual-machines/disks-types' },
        ],
      },
    ],
  },
  {
    id: 'azure-m5',
    title: 'Databases & Caching',
    blurb: 'Azure SQL, PostgreSQL flexible server, Cosmos DB (partition keys, consistency, RUs) and Azure Cache for Redis — with the caching patterns interviews expect.',
    lessons: [
      {
        id: 'azure-sql',
        title: 'Azure SQL vs PostgreSQL Flexible Server',
        priority: 'must',
        minutes: 14,
        summary:
          "Azure SQL Database is PaaS SQL Server per-database (or elastic pool / managed instance); Azure Database for PostgreSQL Flexible Server is the standard managed Postgres. Buying decisions hinge on deployment options (single DB vs pool vs MI), DTU vs vCore, HA/geo-replication and cost.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Azure SQL single database is a self-contained apartment: one DB, its own resources, no neighbours. Elastic pool is a shared floor where tenants borrow capacity from a common bank — perfect for dozens of small unevenly-loaded DBs. Managed Instance is a whole building in SQL-Server-compatible form — closest to on-prem SQL Server, but pricier and VNet-only.',
              },
              {
                type: 'p',
                text: 'Options for relational data on Azure: **Azure SQL Database** (single DB, elastic pool — PaaS SQL Server, serverless tier auto-pauses), **Azure SQL Managed Instance** (near-full SQL Server compatibility, VNet-private), and **Azure Database for PostgreSQL Flexible Server** (managed Postgres with configurable compute/storage, zone-redundant HA, flexible maintenance windows). Pricing: **DTU** (bundled units) vs **vCore** (choose compute + storage, cheaper at scale, supports reserved capacity/savings plan). **Serverless tier** (SQL DB) autoscales/pauses and is ideal for dev or spiky usage.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Common confusions',
                text: 'Single DB vs MI (single is PaaS, MI closer to full SQL Server, VNet-only and pricier); "Serverless" SQL means autoscaling compute, not free; and flexible server PostgreSQL uses vCore/GB pricing with burstable SKUs that throttle under sustained load — bursts are for dev, not steady prod.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'App → Azure SQL with private networking',
                props: {
                  steps: [
                    { node: 'App', packet: 'DNS', narration: 'App resolves sql-server.database.windows.net', detail: 'SQL connection string uses the FQDN; with managed identity the app authenticates with an Entra token, not a password.' },
                    { node: 'Private endpoint', packet: 'private IP', narration: ' privatelink zone resolves to private IP', detail: ' privatelink.database.windows.net maps to a private endpoint NIC in the app VNet — public access can be disabled.' },
                    { node: 'SQL gateway', narration: 'Connection accepted, authZ via RBAC/roles', detail: 'Entra admin + per-DB users; least privilege at DB level with fixed roles; audit logs to Log Analytics.' },
                    { node: 'Database engine', packet: 'TDS', narration: 'Query executes on the SQL engine', detail: 'Indexes, query store and intelligent query processing operate as usual for SQL Server workloads.' },
                    { node: 'Replication / HA', packet: 'sync', narration: 'HA option replicates as configured', detail: 'Zone-redundant (synchronous across zones), geo-replication (async to secondary for DR/read), or backups-based recovery.' },
                  ],
                },
              },
              {
                type: 'table',
                headers: ['', 'Azure SQL single DB / pool', 'Azure SQL Managed Instance', 'PostgreSQL Flexible Server'],
                rows: [
                  ['Engine', 'SQL Server (T-SQL subset)', 'SQL Server (near-full compatibility)', 'PostgreSQL'],
                  ['Networking', 'Public + private endpoint', 'VNet only', 'Public + private endpoint/VNet Delegated subnet'],
                  ['Pricing', 'DTU or vCore (serverless tier)', 'vCore only', 'vCore (burstable / general / memory-optimized)'],
                  ['HA', 'Zone-redundant / geo-replication', 'Zone-redundant, auto-failover groups', 'Zone-redundant HA, standby in another zone'],
                  ['Scale', 'Autoscale (serverless), elastic pools', 'Scale compute/storage separately', 'Compute/storage scale + storage auto-grow'],
                  ['Best for', 'Cloud-native apps, many small DBs', 'Lift-and-shift SQL Server estates', 'Open-source Postgres apps, .NET with Npgsql'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical .NET SaaS: one Azure SQL logical server per environment, databases per service with app authentication via managed identity (Entra admin + contained users), Zone-redundant for prod, Business-critical tier or geo-replication for DR, and Query Store + automatic tuning enabled. Where the codebase is EF Core + Npgsql, PostgreSQL Flexible Server is common: General Purpose 4 vCore, zone-redundant HA, PgBouncer for connection pooling.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure SQL single DB ≈ Aurora/RDS SQL Server-ish PaaS; Managed Instance ≈ RDS SQL Server (but MI is far more compatible); PostgreSQL Flexible Server ≈ RDS/Aurora PostgreSQL. Elastic pool ≈ Aurora Serverless multi-tenant-ish savings; read geo-replica ≈ Aurora replica; server SQL tier ≈ EC2 self-managed.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Database shape picks',
                props: {
                  title: 'Which deployment shape?',
                  options: ['Single DB / server', 'Elastic pool', 'Managed Instance', 'PostgreSQL Flexible'],
                  scenarios: [
                    { scenario: '30 small tenant DBs, each used a few hours a day; you pay for 30 always-on DBs.', correct: 1, explanation: 'Elastic pool: shared capacity among tenants, pay for the pool not 30 separate instances — designed for many DBs with uneven load.', wrong: { 0: '30 separate DBs pay 30 premiums; waste on idle DBs.', 2: 'Managed Instance is for SQL Server compatibility, not multi-tenancy of small DBs, and is VNet-only.', 3: 'PostgreSQL Flexible is a different engine — not a multi-tenancy fix for SQL Server DBs.' } },
                    { scenario: 'You are migrating an on-prem SQL Server that uses CLR, cross-DB queries and SQL Agent jobs; you cannot rewrite the code.', correct: 2, explanation: 'Managed Instance: near-full SQL Server compatibility, including SQL Agent, CLR and cross-DB queries, inside a VNet.', wrong: { 0: 'Single DB lacks CLR/cross-DB/Agent support — most of this workload breaks.', 3: 'Wrong engine for a SQL Server migration with T-SQL features.' } },
                    { scenario: 'A new .NET service using EF Core; team is happy with Postgres; needs steady 4 vCore with HA.', correct: 3, explanation: 'PostgreSQL Flexible Server: General Purpose 4 vCore, zone-redundant HA, PgBouncer for pooling — the standard choice for a Postgres-native team.', wrong: { 0: 'Works too, but the engine pick is a team decision; the question pins Postgres.', 1: 'Pools are for many DBs, not for one service\'s main DB.', 2: 'Managed Instance is for SQL Server compatibility, not Postgres.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'DTU = bundled CPU/IO/memory unit; vCore = choose compute + storage separately.',
                  'Serverless tier = Azure SQL compute tier that autoscales and auto-pauses; billed per second used.',
                  'Elastic pool = shared capacity among many databases in one logical server.',
                  'Zone-redundant HA = standby in another AZ; automatic failover, no data loss.',
                  'Auto-failover group = geo-replication pair with automatic failover and endpoint redirection.',
                  'PgBouncer = connection pooler for Postgres (built into flexible server, enabled by opt-in).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Engine/deployment shape is a team-decision: SQL Server (Single/Pool/MI) or Postgres Flexible.',
          'Elastic pool to share capacity among many small DBs; managed instance for SQL Server compatibility.',
          'DTU vs vCore pricing: vCore + reserve for scale, DTU for simplicity.',
          'Zone-redundant HA for in-region; auto-failover/geo-replica for cross-region DR with async RPO.',
          'Managed identity authentication instead of SQL passwords; private endpoints for network access.',
        ],
        terminology: [
          { term: 'DTU', def: 'Bundled compute unit (CPU/IO/memory combined) for Azure SQL' },
          { term: 'Elastic pool', def: 'Shared compute capacity for many small Azure SQL databases' },
          { term: 'Managed Instance', def: 'Azure SQL deployment with near-full SQL Server compatibility; VNet-scoped' },
          { term: 'Flexible Server', def: 'Azure Database for PostgreSQL (MySQL) managed service deployment mode' },
          { term: 'Auto-failover group', def: 'SQL DB geo-failover set with automatic endpoint switch' },
        ],
        mentalModel:
          'Apartment (single DB), shared floor (elastic pool), whole building with legacy fixtures (Managed Instance). Postgres Flexible is the Postgres twin of "single DB with a VM-style sizing knob".',
        thirtySecondAnswer:
          'For relational data I pick between Azure SQL (single database, elastic pool, or Managed Instance) and PostgreSQL Flexible Server. Single DB is cloud-native PaaS SQL Server with a serverless autoscaling tier; elastic pools share capacity across many small tenant DBs; Managed Instance gives near-full SQL Server compatibility inside a VNet for tricky migrations. PostgreSQL Flexible is my choice for Npgsql/EF Core teams, with zone-redundant HA and PgBouncer. Auth is managed identity + Entra admin rather than passwords, access is through private endpoints, and DR is either zone-redundant in-region or geo-replication/auto-failover groups cross-region.',
        interview: [
          {
            kind: 'concept',
            question: 'Single database vs elastic pool vs Managed Instance — how do you choose?',
            answer: 'Single database for one cloud-native app DB (including serverless autoscale). Elastic pool when you have many small, unevenly-used databases to share capacity. Managed Instance when you need near-full SQL Server compatibility (Agent, CLR, cross-DB queries) or want the simplest lift-and-shift of a SQL Server estate, accepting VNet-only networking and higher cost.',
            explanation: 'The core deployment-shape judgement.',
            testing: 'Practical SQL Server ecosystem knowledge.',
            commonWrong: 'Defaulting to Managed Instance for everything.',
          },
          {
            kind: 'concept',
            question: 'DTU vs vCore — what is each and why do you choose one?',
            answer: 'DTU bundles compute/IOPS/memory into a single number (simple but opaque and often costlier at scale). vCore lets you pick compute cores, storage and independently scale them, plus reserved capacity/savings plans. Choose DTU for simplicity/small workloads, vCore for scale or when you need control (and for the reserved pricing).',
            explanation: 'The standard cost-model question.',
            testing: 'Whether they can reason about pricing.',
            commonWrong: 'Believing DTU is cheaper for everything.',
          },
          {
            kind: 'concept',
            question: 'What does zone-redundant HA do for Azure SQL vs an auto-failover group?',
            answer: 'Zone-redundant keeps a synchronous standby in another AZ — transparent failover within the region, zero data loss. Auto-failover group replicates geo (async) with automatic DNS re-pointing to the secondary — covers region loss but with an RPO window. They solve different failure scopes and are often combined.',
            explanation: 'HA vs DR distinction in databases.',
            testing: 'Whether they separate failure scopes.',
            commonWrong: 'Using geo-replication as in-region HA, or assuming zero RPO.',
          },
          {
            kind: 'scenario',
            question: 'A microservice\'s DB is on Azure SQL single database with 2 vCore, and a batch job times out nightly. Where do you look first?',
            answer: 'Start with the query/plan, not the tier: Query Store for regressed plans, missing indexes, blocking. Check lock contention around the batch table, connection pool exhaustion, and DTU/vCore saturation during the window. If the engine is right, consider scaling up, moving the batch off-peak, or splitting read/write (read-scale replicas on Business-critical tier). Only after that consider redesign (e.g. Cosmos or queue-based processing).',
            explanation: 'Debugging-first approach.',
            testing: 'Whether they blame capacity before diagnosing.',
            commonWrong: 'Throwing vCores at a plan issue, or rewriting to another DB.',
          },
          {
            kind: 'scenario',
            question: 'You are migrating from on-prem to cloud: 40 small SQL Server databases with Agent jobs. What do you recommend and why?',
            answer: 'Two realistic answers: Managed Instance if the SQL Server feature surface is too broad to rewrite; or single DB/elastic pool where compatibility allows (dropping Agent for elastic jobs, no cross-DB queries). Migration path: use the Azure SQL migration assessment (Data Migration Assistant) to classify which features break, plan per-DB, then bulk-copy with the DMS. Elastic pool on single DB is far cheaper once compatible.',
            explanation: 'Migration decision under real constraints.',
            testing: 'Whether they know feature compat drives the engine choice.',
            commonWrong: 'Assuming everything portably goes to single DB.',
          },
          {
            kind: 'followup',
            question: 'If I added read-heavy traffic that outgrows the primary, what is your plan?',
            answer: 'Start with query/caching fixes (Redis for the hottest reads), add read replicas (Azure SQL Business-critical read scale, or Postgres read replica), then consider horizontal partitioning, or Cosmos DB if the workload is truly scale-out with a partition key. Be explicit that geo replicas are not scaling replicas (sync in-region only for read-scale).',
            explanation: 'Scaling path progression.',
            testing: 'Layered scale-out reasoning.',
            commonWrong: 'Adding geo-replicas as read scale (async lag) for transactionally-consistent reads.',
          },
        ],
        sources: [
          { label: 'Azure SQL Database', url: 'https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview' },
          { label: 'PostgreSQL Flexible Server', url: 'https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/overview' },
          { label: 'Connect with managed identity (SQL)', url: 'https://learn.microsoft.com/en-us/azure/azure-sql/database/authentication-azure-ad' },
        ],
      },
      {
        id: 'azure-cosmos',
        title: 'Cosmos DB: Partition Keys, Consistency & RUs',
        priority: 'must',
        minutes: 16,
        summary:
          'Cosmos DB is a globally distributed NoSQL store where you choose the partition key (routing + cardinality), a consistency level (5 options on the spectrum), and pay in Request Units per operation. The three questions interviewers always ask: partition key, consistency, RU design.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Cosmos is a worldwide filing system. The partition key decides which filing cabinet (logical partition) a document lives in — like sorting by customer ID. Consistency level is how fresh your copy of the page is: Strong = the only page, ever; Boundless staleness = a photocopy from yesterday may do. RUs are the electricity per light switched on — every read, write or query consumes a little.',
              },
              {
                type: 'p',
                text: 'Cosmos DB distributes data across global regions. You pick a **partition key** (e.g. `/customerId`) — all documents with the same key live in one logical partition (max ~20 GB, limited throughput); hot keys or keys with low cardinality cause hot partitions. **Consistency levels** (strong→eventual): Strong, Bounded Staleness, Session, Consistent Prefix, Eventual — cost/latency trade with write penalties for Strong. **RUs** are the throughput currency: reads ~1 RU (1 KB point read), writes cost more and are charged per partition; provisioned throughput (autoscale or manual) per container/database, or serverless pay-per-use for spiky/low-traffic.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Partition-key mistakes are the #1 Cosmos interview trap',
                text: 'Wrong key → hot partitions, 20GB partition limit hits, or scatter-gather cross-partition queries that burn thousands of RUs. Good keys: high cardinality (many distinct values), even distribution, aligned to your most common query (point reads / single-partition queries), and no giant single key (e.g. one tenant with 10x data of everyone else).',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Write routed through the partition',
                props: {
                  steps: [
                    { node: 'App', packet: 'SDK', narration: 'Document with /customerId=42', detail: 'The SDK hashes the partition-key value into a target logical partition; you do not choose which physical node.' },
                    { node: 'Routing layer', narration: 'Cosmos routes to the right partition', detail: 'Logical partitions (same key) live together; physical shards hold many logical partitions and are transparent to you.' },
                    { node: 'Local write', packet: 'RU meter', narration: 'Write costed in RUs, replicated', detail: 'RU cost depends on payload size and consistency; writes cost more than point reads; per-partition throughput is shared.' },
                    { node: 'Replica set', narration: 'Replicas per consistency level', detail: 'Strong/Bounded-staleness needs more replica acks — adds latency; Session/Eventual ack from local replica — faster.' },
                    { node: 'Cross-region', packet: 'async', narration: 'Replication to configured regions', detail: 'Multi-region writes (if enabled) replicate outbound; single-region write + multi-region read is a common cost/perf design.' },
                  ],
                },
              },
              {
                type: 'table',
                headers: ['Level', 'Read freshness', 'Latency', 'Common use'],
                rows: [
                  ['Strong', 'Linearizable, always newest', 'Highest (esp. writes cross-region)', 'Financial, per-document strictness'],
                  ['Bounded Staleness', 'Max K versions or T seconds behind', 'Slightly higher', 'Group chat, dashboards with acceptable lag'],
                  ['Session', 'Read-your-own-writes within session', 'Low', 'Most web/app workloads (default)'],
                  ['Consistent Prefix', 'No out-of-order reads', 'Low', 'Feeds/streams where order matters'],
                  ['Eventual', 'No ordering/freshness guarantee', 'Lowest', 'Counters, analytics, non-critical data'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical e-commerce usage: Orders container with partition key `/customerId` (high cardinality, aligns with read-your-own-orders queries), Session consistency via default, autoscale 4k–40k RUs, Change Feed to power a fulfillment pipeline, TTL 90 days on a separate Session container, and .NET SDK with a Singleton cosmos client to avoid socket exhaustion.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The Change Feed is a unique Cosmos superpower: server-side, ordered, guaranteed-once-per-document stream of inserts/updates you can listen to (SDK or Azure Functions trigger) — you get event propagation for free. TTL (time-to-live) gives automatic expiry; hierarchical partitions (`/tenantId/userId`) fix very-hot single-key patterns.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Cosmos design picks',
                props: {
                  title: 'Fix the design',
                  options: ['Change partition key', 'Lower consistency level', 'Add autoscale / better RU sizing', 'Add TTL / Change Feed'],
                  scenarios: [
                    { scenario: 'One tenant in a 1000-tenant app generates 90% of all writes; their partition is throttling and the app slows for everyone.', correct: 0, explanation: 'The hot-key problem: move to hierarchical partitioning (/tenantId/userId) or a coarser key like /tenantId_shard to split that tenant across partitions and spread load.', wrong: { 1: 'Lowering consistency does not fix the throughput ceiling on that partition.', 2: 'More RUs will not help if writes still funnel to one physical partition.', 3: 'TTL/Change Feed manage lifecycle/events, not partition-hot-spotting.' } },
                    { scenario: 'Your app reads its own writes on a dashboard but sometimes sees a stale number and the team assumed Cosmos is eventually-consistent by definition.', correct: 1, explanation: 'This is the Session consistency level\'s exact job — read-your-own-writes in a session; if they set the SDK session token right it should be correct, but if they chose Eventual for the container, the fix is moving to Session.', wrong: { 0: 'A partition key change is unrelated to write visibility.', 2: 'Throughput does not fix a consistency semantics problem.', 3: 'TTL/Change Feed do not control read-your-writes.' } },
                    { scenario: 'Container is steady-throughput provisioned but usage is 200 RUs in the morning and 30k at lunch; you are either throttled or over-paying.', correct: 2, explanation: 'Autoscale provisioned throughput (or serverless for low/irregular traffic): pay for what the app actually uses, with headroom during peaks.', wrong: { 0: 'Partition key is fine if throughput is the issue, not routing.', 1: 'Consistency changes latency/semantics, not billing efficiency.', 3: 'TTL/Change Feed are lifecycle/event features, not throughput levers.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Partition key = JSON path routing a document to a logical partition (/customerId).',
                  'Logical partition = all items under one key, max ~20 GB, limited throughput.',
                  'RU = Request Unit — cost per read/write/query; provisioned or autoscale or serverless.',
                  'Consistency level = Strong / Bounded Staleness / Session / Consistent Prefix / Eventual.',
                  'Change Feed = ordered server-side stream of inserts/updates for listening clients.',
                  'TTL = time-to-live for automatic document expiry.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Partition key decides routing, cardinality and hot spots — design it per workload.',
          'Consistency is a spectrum; Session covers most apps, Strong costs latency.',
          'RUs are the throughput currency; autoscale or serverless for spiky usage.',
          'Change Feed gives event-driven consumers — no extra messaging needed for that pattern.',
          'Point reads (single-partition by key) are dramatically cheaper than cross-partition queries.',
        ],
        terminology: [
          { term: 'Partition key', def: 'JSON path deciding logical partition placement' },
          { term: 'RU', def: 'Request Unit — metering currency for Cosmos operations' },
          { term: 'Session consistency', def: 'Read-your-own-writes within a client session (default)' },
          { term: 'Change Feed', def: 'Ordered stream of item inserts/updates, consumable via SDK/Functions' },
          { term: 'Hierarchical partition', def: 'Composite multi-level partition key for hotspot mitigation' },
          { term: 'TTL', def: 'Per-document expiry after N seconds' },
        ],
        mentalModel:
          'Worldwide filing system: key → cabinet, consistency → how stale your copy is, RUs → electricity meter, Change Feed → a tannoy announcing every change.',
        thirtySecondAnswer:
          'Cosmos is a globally distributed NoSQL store where three design decisions define everything. Partition key: high cardinality, even spread, aligned to your dominant query — hierarchical keys for hotspot tenants. Consistency: the spectrum from Strong to Eventual, with Session as the sensible default for web apps (read-your-own-writes) and Strong reserved for per-account-critical cases — each level trades latency for freshness. RUs: throughput currency — point reads ~1 RU, writes and cross-partition queries cost more; autoscale or serverless for spiky traffic. Plus Change Feed for event pipelines and TTL for expiry.',
        interview: [
          {
            kind: 'concept',
            question: 'How do you choose a partition key in Cosmos DB?',
            answer: 'Optimise for: (1) alignment with the dominant query so most operations are single-partition reads/writes; (2) high cardinality and even distribution to avoid hot partitions; (3) bounded per-key data (<20 GB). If one tenant could dominate, use hierarchical/composite keys. Avoid synthetic GUID keys that force cross-partition queries. Test with realistic access patterns and monitor partition-level RU usage.',
            explanation: 'The #1 Cosmos design judgement.',
            testing: 'Whether they think in partitions, not just schema.',
            commonWrong: 'Picking a low-cardinality key (country/status) or one that forces cross-partition reads.',
          },
          {
            kind: 'concept',
            question: 'Explain the Cosmos consistency levels and what each is actually for.',
            answer: 'Strong (linearizable, cost/latency high); Bounded Staleness (max K versions or T seconds behind — good for semi-real-time aggregation); Session (read-your-own-writes in a session — app default); Consistent Prefix (reads never see out-of-order writes); Eventual (cheapest/freshest latency, no guarantees). Trade-off axis is latency/staleness, not correctness; all five exist because real apps need different points.',
            explanation: 'The classic consistency question.',
            testing: 'Depth on trade-offs and use cases, not just names.',
            commonWrong: 'Listing names without the "when to use each" dimension.',
          },
          {
            kind: 'concept',
            question: 'How does RU pricing work, and when do you choose serverless vs provisioned throughput?',
            answer: 'Every operation costs RUs (point read ~1 RU/1KB, writes and queries cost more, cross-partition queries burn more). Provisioned (manual or autoscale) reserves throughput hourly and is economical for steady workloads; serverless charges per request and suits spiky/low-traffic or dev. Autoscale handles diurnal peaks; manual is cheapest for flat loads.',
            explanation: 'The RU/cost model question.',
            testing: 'Whether they know the metering granularity.',
            commonWrong: 'Provisioning to the daily peak for a spiky workload.',
          },
          {
            kind: 'scenario',
            question: 'Your app does a cross-partition query that burns 5000 RUs and throttles during peak. How do you fix it?',
            answer: 'First diagnose: is the query cross-partition because the partition key was not included in the filter? If the workload can include the key (point reads / single-partition queries) that is the fix. Otherwise: use a composite index / better indexing policy to cut query RU cost, consider materialising a query-specific container (read-optimised with Change Feed), or cache hot results (Redis). Also review the indexing policy (path inclusion/exclusion).',
            explanation: 'Classic Cosmos performance debugging.',
            testing: 'Whether they debug the partition alignment vs blindly adding RUs.',
            commonWrong: 'Just bumping throughput — expensive and dodges the root cause.',
          },
          {
            kind: 'scenario',
            question: 'A tenant complains that some of their write data occasionally misses cross-region replication for a few seconds and reads served from another region are stale. What is happening?',
            answer: 'Cosmos replicates cross-region asynchronously (unless you run in Strong multi-region writes, which is expensive). Reads in a secondary region lag by the replication window — that is normal. If you need cross-region read-your-own-writes quickly, use Bounded Staleness with a tight T, or point cross-region reads to the write region, or accept eventual with app-level tolerance. Explain, don\'t "fix" by claiming it should be instant.',
            explanation: 'Distributed-systems expectation setting.',
            testing: 'Whether they know what async cross-region means.',
            commonWrong: 'Promising zero lag without understanding the consistency level.',
          },
          {
            kind: 'followup',
            question: 'If I ask you to switch this workload to Cosmos DB, what is your biggest risk and how do you mitigate?',
            answer: 'Biggest risk is partition-key and query-pattern mismatch — a Cosmos container designed for the wrong access pattern gets expensive, not just slow. Mitigate by writing the top-N queries first and choosing the key to satisfy them, load-testing real RU costs, and using Change Feed to build secondary read containers per query pattern when several access patterns collide.',
            explanation: 'Tests realism about NoSQL adoption.',
            testing: 'Risk identification plus concrete mitigation.',
            commonWrong: 'Vague "schema design matters" without the partition-key anchor.',
          },
        ],
        sources: [
          { label: 'Azure Cosmos DB overview', url: 'https://learn.microsoft.com/en-us/azure/cosmos-db/introduction' },
          { label: 'Partitioning', url: 'https://learn.microsoft.com/en-us/azure/cosmos-db/partitioning-overview' },
          { label: 'Consistency levels', url: 'https://learn.microsoft.com/en-us/azure/cosmos-db/consistency-levels' },
          { label: 'Request Units', url: 'https://learn.microsoft.com/en-us/azure/cosmos-db/request-units' },
        ],
      },
      {
        id: 'azure-redis',
        title: 'Azure Cache for Redis',
        priority: 'must',
        minutes: 12,
        summary:
          "Azure Cache for Redis is a managed Redis for caching, session state, pub/sub, and distributed locks. Interviews probe cache-aside vs write-through, eviction policies, hot-key / stampede patterns, and tier choice (Standard for HA, Premium for VNet/persistence/clustering).",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Redis is your fridge: everything you use every hour is put at arm\'s length, not kept in the deep basement (database) each time. Cache-aside = you check the fridge before walking to the shop (DB); write-through = you buy one bottle and put one on the shelf immediately; eviction = when the fridge is full, the least-recently-touched item goes in the bin.',
              },
              {
                type: 'p',
                text: 'Redis is an in-memory key-value store. Azure Cache for Redis is fully managed with tiers: **Basic** (single node, no SLA — dev only), **Standard** (primary/replica, SLA), **Premium** (VNet, persistence, clustering, zone-redundancy, geo-replication), **Enterprise/Flash** (Redis Enterprise software, higher availability, larger scale). Common patterns: **cache-aside** (app checks cache, on miss reads DB and populates), **write-through / write-behind**, distributed **pub/sub**, session state, rate-limiting counters, and distributed **locks** (SET NX). Eviction policies (`allkeys-lru`, `volatile-lru`, `noeviction`, etc.) decide what is dropped on memory pressure.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Caching is deceptively simple — interviews test the failure modes: cache stampede (thousands of parallel misses on the same key hammer the DB), hot keys, stale data (TTL too long / no invalidation), and non-atomic updates. Knowing the standard fixes (single-flight locking, jittered TTLs, versioned keys, pub/sub invalidation) is the real differentiator.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Cache-aside read path',
                props: {
                  steps: [
                    { node: 'App', packet: 'GET', narration: 'GET orders:user42', detail: 'Try Redis first — O(1) in-memory lookup, ms-class latency regardless of DB load.' },
                    { node: 'Redis', narration: 'HIT — return cached value', detail: 'If key exists and not expired, you are done; no DB touch. TTL + LRU keep the cache honest over time.' },
                    { node: 'MISS', packet: 'miss', narration: 'Not cached — fetch from DB', detail: 'Only on miss; stampede risk if 100 requests hit the same missing key simultaneously.' },
                    { node: 'DB', packet: 'query', narration: 'Read authoritative data', detail: 'SQL/Cosmos query — slower but correct. Single-flight lock or in-process memo prevents N parallel DB hits for the same key.' },
                    { node: 'SET back', packet: 'SETEX', narration: 'Populate cache with TTL', detail: 'Write back with a jittered TTL (e.g. 300 + rand 60s) so many keys are not all evicted at once (thundering herd).' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: 'using StackExchange.Redis;\n\nvar redis = await ConnectionMultiplexer.ConnectAsync("mycache.redis.cache.windows.net:6380,password=...,ssl=true");\nvar db = redis.GetDatabase();\n\n// cache-aside with JITTERED TTL\nvar key = $"orders:user:{userId}";\nvar cached = await db.StringGetAsync(key);\nif (cached.IsNull)\n{\n    var data = await _repository.GetOrdersAsync(userId);   // DB hit\n    var ttl = TimeSpan.FromSeconds(300 + Random.Shared.Next(60));\n    await db.StringSetAsync(key, JsonSerializer.Serialize(data), ttl);\n    return data;\n}\nreturn JsonSerializer.Deserialize<List<Order>>(cached);',
                caption: 'Cache-aside with jittered TTL: the pattern every .NET service uses',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: ' Typical use: product catalog and per-user session data cached with 5-15 minute TTLs plus explicit invalidation on write; rate limiting counters with atomic INCR; distributed locks for scheduled tasks; SignalR backplane on Premium tier; allkeys-lru eviction so hot keys stay and cold keys fade naturally.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure Cache for Redis ≈ ElastiCache for Redis (managed Redis) or MemoryDB; Premium tier ≈ ElastiCache cluster mode; Enterprise ≈ MemoryDB (Redis Enterprise engine). Azure does not offer managed Memcached — Redis is the one service.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Cache behavior picks',
                props: {
                  title: 'Which fix?',
                  options: ['Jitter TTL', 'Single-flight / lock', 'Write-through', 'Change eviction policy'],
                  scenarios: [
                    { scenario: 'At midnight, 500 API calls miss the same product-key simultaneously and hammer the DB.', correct: 1, explanation: 'Cache stampede: use single-flight locking (one request rehydrates; others wait on a short lock or serve stale) to collapse N misses into 1.', wrong: { 0: 'Jittered TTL evicts at different times, but does not help when 500 requests all miss at once on a cold/stale key.', 2: 'Write-through is about consistency on writes, not on read misses.', 3: 'Eviction policy affects what to drop on memory pressure — not the simultaneous-miss problem.' } },
                    { scenario: 'DB writes are frequent and data must be immediately consistent in the cache.', correct: 2, explanation: 'Write-through: update DB and cache together on write, so cache is never stale and reads stay hot. Write-behind trades durability for latency if durability can be deferred.', wrong: { 0: 'Jitter only manages eviction timing, not freshness.', 1: 'Locking is for misses, not for staleness on write.', 3: 'Eviction does not address write-time consistency at all.' } },
                    { scenario: 'Cache is full and the default policy is evicting keys you wanted to keep (session data) because there is lots of low-value bulk data.', correct: 3, explanation: 'Eviction policy: choose volatile-* (only keys with TTL evicted) plus segregating session keys away from bulk data (different DB index or separate cache instance), or allkeys-lru if you want the least-recently-used out.', wrong: { 0: 'TTL does not decide what to evict, only expiry.', 1: 'Single-flight is unrelated to memory pressure.', 2: 'Write-through is about write consistency, not memory pressure.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Cache-aside = app checks cache, on miss reads DB and writes back with TTL.',
                  'Write-through / write-behind = update cache with DB on write (synchronously vs async).',
                  'Eviction policy = what Redis drops on memory pressure (allkeys-lru, volatile-ttl, noeviction).',
                  'Stampede = many parallel misses on the same key; mitigated with single-flight locking.',
                  'Geo-replication (Premium) = active-passive cluster replication across regions.',
                  'PERSIST / TTL = key expiry metadata, controls cache freshness.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Tiers: Basic (no SLA), Standard (HA), Premium (VNet, persistence, clustering, zones, geo-replication), Enterprise for Redis Enterprise features.',
          'Cache-aside is the default app pattern; write-through for write-time consistency.',
          'Eviction policy decides what drops under memory pressure allkeys-lru vs volatile-*.',
          'Mitigate stampede with single-flight locking and jittered TTLs.',
          'Redis is also pub/sub, sessions, rate limiters, and distributed locks — not just a cache.',
        ],
        terminology: [
          { term: 'Cache-aside', def: 'App pattern: check cache, on miss read DB, populate cache with TTL' },
          { term: 'Write-through', def: 'Update cache with the DB on every write' },
          { term: 'Eviction policy', def: 'Rule for which key Redis drops when memory is full' },
          { term: 'Stampede', def: 'Thundering-herd of parallel misses; fixed via single-flight/lock' },
          { term: 'Geo-replication', def: 'Premium/Enterprise cross-region Redis replication (passive secondary)' },
          { term: 'SET NX', def: 'Redis primitive for distributed locks' },
        ],
        mentalModel:
          'Fridge: keep the things you re-use every hour up front, expire them honestly, and know what to throw out when the fridge fills up.',
        thirtySecondAnswer:
          'Azure Cache for Redis is managed Redis for caching, session data, pub/sub, rate-limits and locks. App pattern is cache-aside: read Redis, on miss hit the DB and write back with a jittered TTL to prevent the thundering herd; use single-flight locking or serve-stale to collapse parallel misses. For write consistency use write-through. Premium tier buys you VNet, persistence, clustering, zonal redundancy and geo-replication. Eviction policy matters under memory pressure — allkeys-lru to age out cold data, volatile-* to protect TTL-tagged session keys.',
        interview: [
          {
            kind: 'concept',
            question: 'Cache-aside vs write-through — when does each pattern fit?',
            answer: 'Cache-aside: read-heavy workloads where lazy population is fine (product pages, session lookups); stale-on-miss acceptable within TTL; simple, resilient to cache failures. Write-through: when cache must always be consistent (e.g. reference data), on every write update both DB and cache synchronously — heavier writes, always-fresh reads. Write-behind trades durability for latency but risks loss on failure.',
            explanation: 'The basic caching decision.',
            testing: 'Whether they know patterns beyond "just cache it".',
            commonWrong: 'Calling everything cache-aside when the requirement was write-consistency.',
          },
          {
            kind: 'concept',
            question: 'What is a cache stampede, and name two mitigations.',
            answer: 'Many concurrent requests miss the same (missing/expired) key and all hit the DB. Mitigations: single-flight locking (first request rehydrates while others wait or serve stale) and jittered TTL (keys do not all expire together). Also pub/sub invalidation, in-process memo, and pre-warming before TTL expiry.',
            explanation: 'The failure modes interview probes.',
            testing: 'Failure-mode awareness.',
            commonWrong: 'Treating it as a network issue or blaming Redis.',
          },
          {
            kind: 'concept',
            question: 'What does the eviction policy actually decide, and which policy protects session data?',
            answer: 'Under memory pressure, which key Redis drops. allkeys-lru drops least-recently-used across all keys; volatile-* only keys with TTL; noeviction fails writes. To protect session keys: use volatile-* with TTLs on everything else, or segregate session keys to a separate cache/database index.',
            explanation: 'Operational depth.',
            testing: 'Whether they know the policy mechanics.',
            commonWrong: 'Assuming Redis refuses to cache when full (noeviction nuance).',
          },
          {
            kind: 'scenario',
            question: 'A flash sale spikes product-page traffic 100x; DB is melting because cache misses dominate. What do you do in the next hour and long-term?',
            answer: 'Short-term: pre-warm hot keys before the event, raise eviction policy (allkeys-lru), scale up Redis tier/cluster shard for memory, and enable serving-stale-under-pressure (lock-free stale reads) if the SDK/stack supports it, plus a CDN/static-cache layer in front. Long-term: single-flight locking, jittered TTLs, read-scale caching by top-N, autoscaling cache tier, and possibly moving read-heavy parts to Cosmos with point reads.',
            explanation: 'Realistic crisis response.',
            testing: 'Under-pressure judgement.',
            commonWrong: 'Only scaling DB, or adding cache capacity without any single-flight control.',
          },
          {
            kind: 'scenario',
            question: 'Two pods both try to run the nightly cleanup task; you get duplicates. Where does Redis fit?',
            answer: 'Use a distributed lock (SET key NX PX ttl) around task acquisition; release with a token-checked Lua script or Redlock-style pattern if safety-critical. Document that Redis locking is best-effort — for exactly-once scheduling prefer a scheduler with built-in mutual exclusion (Durable Functions, Service Bus sessions) rather than leaning on cache locks.',
            explanation: 'Realistic use of Redis primitives.',
            testing: 'Awareness of best-effort semantics.',
            commonWrong: 'Trust a Redis lock as exactly-once guarantee.',
          },
          {
            kind: 'followup',
            question: 'If cache is down, what should your app do?',
            answer: 'Degrade gracefully: fall back to DB (with a circuit breaker to prevent a stampede when cache returns), rate-limit DB reads, log and alert. Design for cache as an optimization, never a correctness dependency — anything critical must still be readable from the DB alone. Also watch for a "cache-recovery storm" as mass rehydration bursts the DB when cache returns — drain via incremental warm-up.',
            explanation: 'Resilience design.',
            testing: 'Whether cache is treated as optional optimization vs single point of dependence.',
            commonWrong: 'Treating Redis as a hard dependency, so the app errors out.',
          },
        ],
        sources: [
          { label: 'Azure Cache for Redis overview', url: 'https://learn.microsoft.com/en-us/azure/azure-cache-for-redis/cache-overview' },
          { label: 'Cache development patterns', url: 'https://learn.microsoft.com/en-us/azure/azure-cache-for-redis/cache-dotnet-core-aspnet-session-state-provider' },
          { label: 'Redis eviction policies', url: 'https://learn.microsoft.com/en-us/azure/azure-cache-for-redis/controlling-caching-redis-cli' },
        ],
      },
    ],
  },
  {
    id: 'azure-m6',
    title: 'Identity & Security',
    blurb: 'Entra ID (authN vs authZ, tokens, OIDC), service principals vs managed identities, RBAC, Key Vault and the secure service-to-service story.',
    lessons: [
      {
        id: 'azure-entra',
        title: 'Entra ID: AuthN vs AuthZ & Tokens',
        priority: 'must',
        minutes: 14,
        summary:
          'Microsoft Entra ID is the identity provider: it authenticates users and machines (OIDC/OAuth2), issues tokens (ID, access, refresh), and apps then authorise using claims and roles. Knowing which token carries what — and where authorisation actually happens — is the interview core.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Entra ID is the company HR plus security office: it verifies who you are (authN) and issues you badges (tokens). Your badge lists its claims (name, department, roles) — the door scanners (your app, your API) read the badge and decide what you may do (authZ). Entra issues the badge; it does not walk you to the right room.',
              },
              {
                type: 'p',
                text: 'Microsoft **Entra ID** (formerly Azure AD) is the identity plane. **AuthN** = who you are (sign-in with OIDC/SAML against Entra); **authZ** = what that identity may do — enforced by Entra roles (directory-level, e.g. Global Administrator), **Azure RBAC** (resource actions), and **app-level authorisation** (app roles, groups, claims in the token). Apps register as **app registrations** in the tenant; tokens: **ID token** (JWT for OIDC sign-in), **access token** (JWT to call a resource — audience-bound), **refresh token** (to get new access tokens). Access tokens are short-lived (~60–90 min) and must not be consumed by the wrong audience.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The standard interview confusion is "Entra is my database of users" — it is an identity provider that issues signed claims. Apps should never parse untrusted identity data; they verify the token (issuer, audience, signature) and then make authorisation decisions from claims. This framing cleanly separates Entra\'s authN role from your app\'s authZ responsibility.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'User signs in to an API (authorization code + PKCE)',
                props: {
                  steps: [
                    { node: 'User', packet: 'redirect', narration: 'Redirected to Entra sign-in', detail: 'Front-end (SPA/Blazor) redirects to /authorize with client_id, scope, PKCE code challenge. User authenticated by Entra (MFA/CP per policy).' },
                    { node: 'Entra ID', packet: 'code', narration: 'Authorization code issued', detail: 'Entra returns an auth code (not tokens) to the redirect URI; user not yet holding credentials of the app.' },
                    { node: 'Backend / token endpoint', packet: 'exchange', narration: 'Code exchanged for tokens', detail: 'App (confidential client or PKCE-verified SPA) posts code + verifier to /token; gets ID token, access token, refresh token.' },
                    { node: 'API call', packet: 'Bearer JWT', narration: 'Access token to the API', detail: 'Authorization: Bearer header; API verifies signature, issuer, audience (its app id), scope/roles, and expiry — then authorises.' },
                    { node: 'Claims-based authZ', narration: 'App authorises from claims/roles', detail: 'e.g. [Authorize(Roles="Orders.Reader")] or role-based checks in code; Entra issued claims but the API decides.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: '// ASP.NET Core: validate Entra JWTs\nbuilder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)\n    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("AzureAd"));\n\n[Authorize(Roles = "Orders.Admin")]             // app role claim -> authZ in your API\n[HttpGet("orders/{id}")]\npublic async Task<IActionResult> Get(Guid id) => Ok(await _svc.GetAsync(id));',
                caption: 'Entra validates the token; your code does role-based authorisation',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Principals, apps and permissions',
            blocks: [
              {
                type: 'table',
                headers: ['Object', 'What it is', 'When you create one'],
                rows: [
                  ['User', 'Human identity in tenant', 'Organisation staff; external guests via B2B invitation'],
                  ['App registration', 'App\'s identity definition in Entra', 'For authN of any app/service you build'],
                  ['Service principal', 'Local instance of an app in a tenant (has permissions)', 'When an app must access resources in the tenant'],
                  ['Group', 'Collection for assignment', 'RBAC and app-role assignment, Conditional Access'],
                  ['Managed identity', 'Azure-managed service principal', 'Whenever an Azure service calls another Azure service'],
                  ['Enterprise application', 'Service principal view of an app registration', 'Auto-created on first use / consent'],
                ],
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Entra ID ≈ IAM + Cognito + parts of IAM Identity Center. Users/groups ≈ IAM Identity Center directory; service principals ≈ IAM roles for non-human principals; managed identities ≈ IAM roles attached to resources; tokens/OIDC ≈ Cognito JWTs; Entra roles (directory) ≈ IAM policies attached for admin (different concept); Azure RBAC ≈ IAM policies.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Entra tenant anatomy',
                props: {
                  root: {
                    name: '🏢 Tenant: contoso.onmicrosoft.com',
                    note: 'One identity boundary. Users, groups, app registrations and enterprise apps live here. Azure subscriptions attach to this tenant.',
                    children: [
                      { name: 'Users & groups', note: 'Humans + B2B guests. Groups are the unit of assignment for RBAC, app roles and Conditional Access.' },
                      { name: 'App registrations', note: 'Definitions of apps that can authenticate: client id, redirect URIs, certificates/secrets, API permissions, app roles.',
                        children: [
                          { name: 'orders-api (app reg)', note: 'API exposing scopes/roles. Enterprise app auto-created for it. Exposes app roles like Orders.Reader.' },
                          { name: 'orders-web (app reg)', note: 'Front-end app; requests delegated permission to orders-api and Graph as needed.' },
                        ] },
                      { name: 'Enterprise applications', note: 'Service principals in this tenant; the security principal you grant Azure RBAC roles to.' },
                      { name: 'Conditional Access / MFA', note: 'Policy layer deciding whether a sign-in is allowed (device compliant, location, MFA).' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A .NET API secured by Entra: front-end (Blazor/SPA) uses MSAL; API validates JWTs; app roles define fine-grained permissions; groups (e.g. `orders-admins`) assigned to app roles; Conditional Access enforces MFA for admins. For the app\'s own Azure access (Key Vault, SQL, Service Bus), managed identity — no client secrets anywhere.',
              },
              {
                type: 'qa',
                question: 'Is Entra ID an authorisation system?',
                answer: 'Partly — Entra issues claims/roles and can gate sign-in (Conditional Access), but the app decides what a user may do inside the app. Confusing "who you are" with "what you may do" is exactly the authN/authZ boundary question interviews probe.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'AuthN = verifying identity (sign-in); AuthZ = granting access (roles/claims/policy).',
                  'App registration = app identity definition; Enterprise app = its tenant-local principal.',
                  'Access token = JWT used to call a resource; audience-bound, short-lived.',
                  'App role = named permission assigned to users/groups via Entra.',
                  'Conditional Access = policy gate on sign-in (device, location, MFA).',
                  'OIDC = authentication protocol on top of OAuth2; SAML alternative for enterprise apps.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'AuthN = who; AuthZ = what; Entra issues signed claims, apps enforce access.',
          'Tokens: ID (sign-in), access (call a resource, audience-bound), refresh (renew).',
          'App registration + enterprise app = client definition + tenant-local principal.',
          'RBAC lives both in Entra (directory roles) and Azure (resource roles) — different concepts.',
          'Managed identity for Azure-to-Azure; client secrets are the fallback, not the default.',
        ],
        terminology: [
          { term: 'Entra ID', def: 'Microsoft\'s cloud identity provider (formerly Azure AD)' },
          { term: 'App registration', def: 'App identity object in Entra (client id, scopes, secrets)' },
          { term: 'Service principal', def: 'Tenant-local security principal of an app' },
          { term: 'Managed identity', def: 'Azure-managed principal; no secret management for you' },
          { term: 'Access token', def: 'JWT used to authorise calls to a resource' },
          { term: 'Conditional Access', def: 'Sign-in policy enforcement (MFA, device, location)' },
        ],
        mentalModel:
          'HR + security office issuing badges that doors (apps) read and act on. Entra issues; apps enforce.',
        thirtySecondAnswer:
          'Entra ID is the identity provider: it authenticates users and services via OIDC/OAuth2 and issues signed claims — ID tokens for sign-in, short-lived audience-bound access tokens for API calls, refresh tokens for renewal. AuthN happens at Entra; authZ splits into Entra-side policy (Conditional Access, app roles, directory roles), Azure RBAC for resource actions, and app-level role checks on claims. Apps are app registrations with tenant-local service principals; Azure services get managed identities so secrets disappear. Access token validation means signature, issuer, audience, expiry, then role/claims-based authorisation inside the app.',
        interview: [
          {
            kind: 'concept',
            question: 'AuthN vs AuthZ — where does each happen in a classic Entra-secured web API?',
            answer: 'AuthN: Entra sign-in (via MSAL in front-end or app service EasyAuth) plus token verification at the API (signature, issuer, audience, expiry) — this proves who. AuthZ: after the verified claims, the API decides what that identity may do — via app roles/groups/claims, scope checks, and internal policy. Conditional Access is Entra-side authZ for sign-in gating.',
            explanation: 'The most fundamental identity question.',
            testing: 'Whether they separate the two cleanly.',
            commonWrong: 'Merging them ("Entra handles both") and skipping app-level authorisation.',
          },
          {
            kind: 'concept',
            question: 'What is an app registration vs a service principal vs a managed identity?',
            answer: 'App registration: the app identity definition (client id, redirect URIs, secrets/certs, API permissions). Service principal: the tenant-local instantiation of that identity — the object you actually grant RBAC roles to (auto-created as an enterprise app on consent). Managed identity: an Azure-managed service principal with credentials handled entirely by Azure, used by Azure services like App Service/AKS/Functions.',
            explanation: 'Core Entra vocabulary.',
            testing: 'Whether they can articulate the triangle.',
            commonWrong: 'Treating app registration and service principal as the same thing, or mixing managed identity into app registration discussions.',
          },
          {
            kind: 'concept',
            question: 'What does an access token contain, and why audience matters?',
            answer: 'A JWT with issuer, audience (the resource it is for — aud claim), subject (oid), tenant, issued/expire times, scopes/roles claims, name/email. Audience matters because it binds a token to one resource: a token for Graph should not be accepted by your API, and your API should verify aud matches its own app id. Also verify the signature against Entra\'s published keys (JWKS).',
            explanation: 'Token mechanics.',
            testing: 'Real security understanding rather than hand-waving.',
            commonWrong: 'Ignoring audience validation or accepting tokens across APIs.',
          },
          {
            kind: 'scenario',
            question: 'A partner organisation wants to access your API with SSO from their own IdP. How do you do this?',
            answer: 'Entra B2B: the partner\'s federation or direct OIDC with your API as a confidential/authorized app; OR (cleaner) invite guest users or federate the partner Entra tenant via B2B direct federation, then assign app roles to a partner group. Alternatively accept tokens from their IdP via Entra External ID/B2C if unmanaged. Do not mint internal accounts for them.',
            explanation: 'Federated identity design.',
            testing: 'Whether they know guest/federation options over hand-rolling accounts.',
            commonWrong: 'Creating shadow user accounts in your tenant for partner users.',
          },
          {
            kind: 'scenario',
            question: 'A security review demands that no client secrets are stored anywhere. How do you achieve this for a service?',
            answer: 'Use managed identity wherever the workload is an Azure service (App Service/Functions/AKS workload identity/VM). Where not possible (on-prem, GitHub Actions), use certificate-based or federated credentials — not client secrets. If secrets must exist (legacy), store rotated in Key Vault and rotate programmatically.',
            explanation: 'Secrets-free design.',
            testing: 'Whether they reach for managed identity first.',
            commonWrong: 'Putting client secrets in app settings/env vars as the "secure" solution.',
          },
          {
            kind: 'followup',
            question: 'If your app needs to call Microsoft Graph on behalf of itself (no user), how do you do it?',
            answer: 'App-only (client credentials) flow: the service principal obtains its own access token for Graph using managed identity or a certificate; Graph permissions must be application permissions with admin consent, not delegated. Note the difference: delegated = on behalf of a user; application = the app itself — and managed identity tokens do not use a client secret.',
            explanation: 'API-to-API nuance.',
            testing: 'Delegated vs application permission fluency.',
            commonWrong: 'Mixing delegated and application permissions, or adding a user context where none is needed.',
          },
        ],
        sources: [
          { label: 'Microsoft Entra ID fundamentals', url: 'https://learn.microsoft.com/en-us/entra/fundamentals/whatis' },
          { label: 'Authentication vs authorization', url: 'https://learn.microsoft.com/en-us/entra/identity-platform/authentication-vs-authorization' },
          { label: 'Secured web API with JWT bearer', url: 'https://learn.microsoft.com/en-us/azure/active-directory/develop/quickstart-webapi-aspnet-core-protect-api' },
        ],
      },
      {
        id: 'azure-managed-identity',
        title: 'Managed Identities & Key Vault',
        priority: 'must',
        minutes: 14,
        summary:
          'System-assigned and user-assigned managed identities give Azure services secretless access to Azure resources; Key Vault stores secrets, keys and certificates. Together they replace connection strings and client secrets in production — the single most common "describe the design" question.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A managed identity is an employee ID badge issued and managed by the building itself: the badge exists as long as the job exists, renews itself, and the holder never carries a key copy. Key Vault is the safe where real valuables (passwords, certs, keys) live, opened only by badge-holders with permission — so your code never holds a credential at all.',
              },
              {
                type: 'p',
                text: 'Two flavours: **system-assigned** (one identity per service instance, lifecycle tied to the resource — delete the resource, identity dies) and **user-assigned** (standalone identities attachable to multiple services, lifecycle independent — better when many resources or cross-resource sharing need one identity). An Azure service with a managed identity gets Entra tokens to call anything Entra-aware (Key Vault, Storage, SQL, Service Bus, Graph) with **Azure RBAC** or resource-level access control. **Key Vault** stores secrets/keys/certificates with versioning, soft delete, purge protection; access is by **RBAC roles** (Vault Secrets User etc., preferred) or the legacy **access policies**. Certificate/key rotation is centralised in Key Vault.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The old world: connection strings and client secrets in app settings, rotation by hand, secrets leaking in logs and repos. The managed-identity world: no credential to leak, roles are auditable, rotation is automatic. Interviews basically assume you know to reach here first — and the question "how does your app get its connection string, safely?" is answered by managed identity + Key Vault references, never appsettings.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'App service → Key Vault secret, with no secret stored',
                props: {
                  steps: [
                    { node: 'App Service', packet: 'identity', narration: 'App has system-assigned managed identity', detail: 'Azure ties the identity to this App Service instance; no client id/secret stored anywhere in your config.' },
                    { node: 'Entra ID', packet: 'token', narration: 'App requests an access token', detail: 'DefaultAzureCredential talks to the IMDS endpoint or App Service identity env; Entra issues a token for audience keyvault (aud: https://vault.azure.net).' },
                    { node: 'Key Vault', packet: 'GET secret', narration: 'Vault checks RBAC on the app\'s identity', detail: 'e.g. Key Vault Secrets User on the vault scope (or the specific secret); no access policy needed anymore in modern design.' },
                    { node: 'Secret returned', narration: 'Value (e.g. SQL connection string) served', detail: 'Versioned, soft-deleted, and audited in the vault log. The app caches with SecretClient and respects KeyVault refresh (e.g. Azure.Extensions.AspNetCore.Configuration.Secrets).' },
                    { node: 'Runtime', narration: 'Config resolved from Key Vault, not appsettings', detail: '#mysecret syntax in appsettings with the config provider, or read directly at runtime. Rotation automatic on new secret version.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: '// With Azure.Extensions.AspNetCore.Configuration.Secrets\nbuilder.Configuration.AddAzureKeyVault(\n    new Uri("https://orders-kv.vault.azure.net/"),\n    new DefaultAzureCredential());\n\n// Direct use\nvar secretClient = new SecretClient(new Uri("https://orders-kv.vault.azure.net"), new DefaultAzureCredential());\nvar apiKey = await secretClient.GetSecretAsync("PaymentGatewayKey");',
                caption: 'DefaultAzureCredential finds managed identity automatically — no secrets in code',
              },
            ],
          },
          {
            id: 'internals',
            title: 'System vs user-assigned, precisely',
            blocks: [
              {
                type: 'table',
                headers: ['', 'System-assigned', 'User-assigned'],
                rows: [
                  ['Created with', 'The resource itself (opt-in)', 'Separately, then assigned to resources'],
                  ['Lifecycle', 'Tied to the resource (deleted with it)', 'Independent; survives resource deletion'],
                  ['Count', '1 per resource', 'Multiple per resource'],
                  ['Use when', 'Single-resource identity; simplest default', 'Shared identity, pre-created in IaC, or cross-resource access'],
                  ['Common gotcha', 'Name equals resource name, harder to reference in policy', 'Extra resource to manage; deletion breaks all consumers'],
                ],
              },
              {
                type: 'p',
                text: 'Token source: the service\'s local **IMDS endpoint** (169.254.169.254) / App Service identity env, or workload identity on AKS via federated credentials. RBAC grant on the target resource is what makes it work — forgetting the role assignment is the #1 newbie issue (identity exists but no permission). For cross-tenant or non-Azure workloads, use client-certificate-based service principals. For CI/CD pipelines: **workload identity federation** (GitHub Actions OIDC → federated credential on a user-assigned managed identity or app registration) eliminates pipeline secrets too.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Identity design picks',
                props: {
                  title: 'Which identity?',
                  options: ['System-assigned MI', 'User-assigned MI', 'Client certificate SP', 'Client secret SP'],
                  scenarios: [
                    { scenario: 'One App Service instance that calls Storage, SQL and Service Bus; simple lifecycle.', correct: 0, explanation: 'System-assigned managed identity: created with the app, dies with it, zero secret material. Roles per target resource grant access.', wrong: { 1: 'Possible, but adds a standalone identity resource for no benefit when only one consumer exists.', 2: 'Certificates are for when managed identity is not available (on-prem/non-Azure).', 3: 'Secrets are the last resort — avoid wherever identity can be managed.' } },
                    { scenario: 'AKS pods, App Service and a VM must all share one identity to access a shared data store.', correct: 1, explanation: 'User-assigned managed identity: one identity attachable to many resources with a lifecycle independent of any of them.', wrong: { 0: 'System-assigned is per-resource; three identities would triple the roles to manage.', 2: 'Certificate SP is a workaround, not a managed-identity replacement.', 3: 'A secret-based SP is the anti-pattern the question is nudging you away from.' } },
                    { scenario: 'On-prem Windows service must call an Azure API with no managed identity available.', correct: 2, explanation: 'Client certificate service principal: identity with a cert credential from Key Vault, best available when managed identity does not reach.', wrong: { 0: 'Managed identity does not exist on non-Azure compute (except via hybrid options like Arc, which is beyond the basic answer).', 1: 'Same reason — user-assigned MI needs Azure-attached workload.', 3: 'A client secret is weaker than a cert; prefer cert/key-based or federated credentials.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Production pattern: App Service with system-assigned MI gets Key Vault Secrets User (via RBAC, not access policy), keys stored/referenced in appsettings like `#PaymentGatewayKey`, SQL access via MI (Entra admin + contained user `CREATE USER [orders-api] FROM EXTERNAL PROVIDER`), Service Bus/Storage RBAC grants, and CI/CD using federated credentials on a user-assigned MI (not GitHub PAT/Azure service principal secrets).',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Managed identity ≈ IAM role attached to a resource (instance profile/Lambda role). System-assigned ≈ role attached to that specific resource; user-assigned ≈ standalone IAM role you attach. Key Vault ≈ Secrets Manager + KMS (KV also stores certs like ACM). Workload identity on AKS ≈ IRSA.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'System-assigned MI = identity created with (and tied to) one Azure resource.',
                  'User-assigned MI = standalone identity attachable to multiple resources.',
                  'IMDS = Azure Instance Metadata Service endpoint a workload uses to get its token.',
                  'Key Vault RBAC roles = modern access model (secrets/keys/certs as ARM resources).',
                  'Federated credential = OIDC trust between an external IdP (e.g. GitHub) and a managed identity/app.',
                  'Key rotation = replacing the active value of a secret/cert; centralised in Key Vault.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Managed identity gives secretless Azure-to-Azure auth; system tied to one resource, user-assigned shareable.',
          'RBAC (not access policies) is the modern Key Vault access model.',
          'DefaultAzureCredential finds managed identity automatically — write code once, works locally and in cloud.',
          'Key Vault stores secrets/keys/certs with versioning, soft delete and purge protection.',
          'Federated credentials (OIDC) also eliminate pipeline secrets (GitHub Actions, Azure DevOps).',
        ],
        terminology: [
          { term: 'System-assigned MI', def: 'Managed identity tied to one resource, dies with it' },
          { term: 'User-assigned MI', def: 'Standalone managed identity attachable to many resources' },
          { term: 'Key Vault', def: 'Managed store for secrets, keys and certificates' },
          { term: 'DefaultAzureCredential', def: 'Azure SDK credential chain (MI → env → Visual Studio…)' },
          { term: 'Federated credential', def: 'OIDC trust between an external IdP and an MI/app registration' },
          { term: 'Soft delete / purge protection', def: 'Key Vault safety features against accidental/permanent deletion' },
        ],
        mentalModel:
          'Building-issued badges (managed identity) opening safes (Key Vault) that hold the actual secrets. Code never carries a key.',
        thirtySecondAnswer:
          'For Azure-to-Azure auth I use managed identities: system-assigned when one resource consumes another (simplest lifecycle), user-assigned when several resources share one identity. The service obtains an Entra token automatically (IMDS/workload identity) and access is granted with RBAC — Key Vault Secrets User for the vault, Data Contributor for storage. In code DefaultAzureCredential resolves it, so appsettings never carry connection strings; where secrets still exist (legacy or third-party) they rotate in Key Vault with RBAC access, versioning, soft delete and purge protection. Even CI/CD uses federated OIDC credentials instead of service principal secrets.',
        interview: [
          {
            kind: 'concept',
            question: 'System-assigned vs user-assigned managed identity — when is user-assigned the right answer?',
            answer: 'User-assigned wins when (1) multiple resources must share one identity (same roles to manage), (2) you want to pre-create it in IaC independent of the compute, (3) the resource that needs it is recreated often (system-assigned identity and its role assignments vanish with the resource). System-assigned wins for simple one-resource ownership and for not having an extra standalone resource to manage.',
            explanation: 'The standard identity-flavour question.',
            testing: 'Lifecycle thinking.',
            commonWrong: 'Defaulting to system-assigned everywhere without considering role-assignment churn.',
          },
          {
            kind: 'concept',
            question: 'How does an app on App Service actually get a token with managed identity, without any credential?',
            answer: 'The service exposes an internal identity endpoint (App Service env vars / IMDS on VMs) that returns an Entra access token for the requested audience, signed by Entra. Azure SDK\'s DefaultAzureCredential calls that transparently; the token has no secret anywhere — trust is from Azure platform control of the resource.',
            explanation: 'Mechanics behind the magic.',
            testing: 'Whether they know what is actually happening.',
            commonWrong: 'Treating managed identity as "a username/password you don\'t see".',
          },
          {
            kind: 'concept',
            question: 'Key Vault access policies vs RBAC — which do you choose and why?',
            answer: 'RBAC (recommended): vault is an ARM resource, roles are granular and auditable, consistent with the rest of Azure, supports PIM and management-plane governance. Access policies: legacy per-vault ACLs — simpler, no inheritance, but not policy-manageable at scale. New designs: key-vault Contributor + per-secret/per-key RBAC.',
            explanation: 'Modern Key Vault governance.',
            testing: 'Whether they know the current best practice.',
            commonWrong: 'Defaulting to access policies because older docs use them.',
          },
          {
            kind: 'scenario',
            question: 'Your app needs to connect to Azure SQL. How does it get its credentials?',
            answer: 'Managed identity: enable it on the app, run CREATE USER [app-name] FROM EXTERNAL PROVIDER with Entra admin rights in the DB, grant that user DB roles, then the connection string omits credentials (Authentication=Active Directory Default in Microsoft.Data.SqlClient). No password to rotate. Fallback if MI is unavailable: credential from Key Vault rotated programmatically — never appsettings.',
            explanation: 'The concrete app-to-DB identity path.',
            testing: 'Practical identity setup.',
            commonWrong: 'Storing a SQL connection string in appsettings and calling it "env vars are safe".',
          },
          {
            kind: 'scenario',
            question: 'A CI pipeline deploys Bicep to your subscription today using a service principal with a client secret. Security asks to remove the secret.',
            answer: 'Use federated credentials (OIDC): create a user-assigned managed identity (or app registration) with a federated credential trusting GitHub/Azure DevOps OIDC (issuer, subject — e.g. repo+environment), grant it the deployment roles (Contributor on the target RG), and change the pipeline to request an OIDC token instead of a secret. Rotation-free and scoped per environment/repo.',
            explanation: 'Current CI/CD identity practice.',
            testing: 'Modern secrets-free pipeline auth.',
            commonWrong: 'Rotating the secret more often instead of removing it.',
          },
          {
            kind: 'followup',
            question: 'If Key Vault is down or unreachable, what does your app do?',
            answer: 'Cache values (with configurable refresh) so startup failures are tolerable; retry with backoff; fail fast for genuinely required secrets rather than silently running degraded; and never fall back to a baked-in secret. App Service "Key Vault references" resolve at startup only — consider the SDK/config provider for runtime refresh if key rotation must propagate without restart.',
            explanation: 'Resilience around a security dependency.',
            testing: 'Whether they design for dependency failure.',
            commonWrong: 'Assuming Key Vault is always available, or silently falling back to a local secret.',
          },
        ],
        sources: [
          { label: 'Managed identities for Azure resources', url: 'https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview' },
          { label: 'Key Vault overview', url: 'https://learn.microsoft.com/en-us/azure/key-vault/general/overview' },
          { label: 'Use Key Vault references in App Service', url: 'https://learn.microsoft.com/en-us/azure/app-service/app-service-key-vault-references' },
        ],
      },
      {
        id: 'azure-rbac',
        title: 'Azure RBAC, Least Privilege & PIM',
        priority: 'good',
        minutes: 10,
        summary:
          'RBAC grants actions on Azure resources at a scope (management group → subscription → resource group → resource). Roles are collections of actions; the interview expectation is scope thinking, least privilege, and PIM-style just-in-time elevation.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'RBAC is a key-card system in an office park: you get a card (role) for a specific area (scope) that opens specific doors (actions). Owner is master key for that area; Contributor can use/change anything except adding card-holders; Reader just looks.',
              },
              {
                type: 'p',
                text: '**Azure RBAC** defines role assignments: a **security principal** (user, group, service principal, managed identity) gets a **role** (built-in Owner/Contributor/Reader or custom) at a **scope** (MG/sub/RG/resource). Permissions inherit down the tree. Built-ins cover common cloud + data-plane roles (Storage Blob Data Reader, Key Vault Secrets User). Custom roles are defined with actions/notActions; best practice: assign roles to groups, not individuals. **PIM** (Entra Privileged Identity Management) adds just-in-time elevation: engineers activate a role for a window instead of holding it permanently, with approval and audit.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Where roles live (scopes)',
                props: {
                  root: {
                    name: 'Scope: Management group',
                    note: 'Broadest; roles here inherit over every subscription below. Platform engineers usually get Contributor here.',
                    children: [
                      { name: 'Scope: Subscription', note: 'Where most org-wide roles sit (e.g. Billing Reader). Security Principal assignments inherit down.' },
                      { name: 'Scope: Resource group rg-orders-prod', note: 'Common project-level scope — e.g. app team Contributor.',
                        children: [
                          { name: 'Scope: Resource (Key Vault)', note: 'Narrowest; fine-grained role like Key Vault Secrets User to one resource.' },
                          { name: 'Assignment: Group "orders-team" → Contributor', note: 'Best practice: assign to Entra groups, not individuals, so team changes are a group edit.' },
                        ] },
                    ],
                  },
                },
              },
              {
                type: 'code',
                lang: 'bash',
                code: 'az role assignment create \\\n  --assignee-object-id $(az ad signed-in-user show --query id -o tsv) \\\n  --assignee-principal-type Group \\\n  --role "Key Vault Secrets User" \\\n  --scope /subscriptions/<sub>/resourceGroups/rg-orders-prod/providers/Microsoft.KeyVault/vaults/orders-kv',
                caption: 'Assign a scoped data-plane role — the narrow scope is the point',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic setup: engineers get read-only on prod by default; PIM makes Contributor/Owner activatable with justification and approval; deployment pipelines use a user-assigned managed identity scoped to the specific resource groups; break-glass admin accounts excluded from PIM with alerting on their use. RBAC denies are rare — absence of an allow is what denies.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure RBAC ≈ IAM policies (allow-based, no default deny — same additive model). Built-in roles ≈ AWS managed policies; custom roles ≈ customer-managed policies; PIM ≈ IAM Identity Center permission sets with eligibility/just-in-time access.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'RBAC picks',
                props: {
                  title: 'Which role/scope?',
                  options: ['Reader at subscription', 'Contributor at resource group', 'Custom data-plane role', 'Owner at subscription'],
                  scenarios: [
                    { scenario: 'Platform engineer needs to deploy infra across all subscriptions; cannot be granted data-plane access to customer data.', correct: 1, explanation: 'Contributor at management group or subscription covers all actions minus role assignment — and avoids Owner so they cannot escalate or read data planes they are not entitled to.', wrong: { 0: 'Reader cannot deploy.', 2: 'A custom role with a data-plane permission would accidentally grant access to data they should not see.', 3: 'Owner includes role management — over-privileged and breaks separation of duties.' } },
                    { scenario: 'A data scientist needs to read blobs in one container but nothing else in the storage account.', correct: 2, explanation: 'A custom role (or scoped built-in like Storage Blob Data Reader with a data-plane condition) narrowed to the container is the least-privilege answer; data-plane roles support conditions/ABAC.', wrong: { 0: 'Subscription Reader gives read over everything — too broad.', 1: 'Contributor at RG is far too broad, plus it is control-plane, not data-plane.', 3: 'Owner is wildly over-privileged.' } },
                    { scenario: 'Auditor needs to see everything but change nothing, organisation-wide.', correct: 0, explanation: 'Reader at management group: full read visibility, no write, inherited to every subscription.', wrong: { 1: 'Contributor can write — violates the audit-only requirement.', 2: 'A custom data-plane role is for specific data services, not org-wide audit.', 3: 'Owner allows changes.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Role assignment = principal + role + scope.',
                  'Built-in roles = curated (Owner, Contributor, Reader, Data-plane roles).',
                  'Custom role = JSON definition of actions/notActions at chosen assigneable scopes.',
                  'PIM = Privileged Identity Management — eligible roles activated just-in-time.',
                  'ABAC conditions = attribute-based conditions (e.g. blob prefix) narrowing a role.',
                  'No default deny = absence of an allow is what blocks access; explicit deny is rare.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Role assignment = principal + role + scope, inherits down the hierarchy.',
          'Prefer groups over individual users; narrow scope over wide.',
          'Contributor vs Owner distinction: Owner can manage access, Contributor cannot.',
          'Data-plane roles (Blob Data Reader, Secrets User) differ from control-plane roles.',
          'PIM gives just-in-time elevation with justification, approval and audit.',
        ],
        terminology: [
          { term: 'RBAC', def: 'Role-based access control on Azure resources (control-plane + data-plane roles)' },
          { term: 'Scope', def: 'Where a role assignment applies (MG/sub/RG/resource), inherited down' },
          { term: 'PIM', def: 'Entra Privileged Identity Management for just-in-time elevation' },
          { term: 'ABAC', def: 'Attribute/condition-based narrowing of role effects (e.g. blob path)' },
          { term: 'Eligible assignment', def: 'PIM role held but not active until requested/approved' },
        ],
        mentalModel:
          'Key-card system: card (role), area (scope), doors (actions). Hand cards to groups, not people, and use a time-limited guest pass (PIM) for admin.',
        thirtySecondAnswer:
          'Azure RBAC is additive allow-based control: a security principal gets a role at a scope, and permissions inherit down the hierarchy — so I assign to Entra groups at the narrowest sensible scope. Contributor can do everything but manage access; Owner also manages roles; data-plane roles like Storage Blob Data Reader or Key Vault Secrets User govern the data itself. Custom roles and ABAC conditions narrow further when built-ins overflow. For admin access I use PIM just-in-time elevation with approval and audit rather than permanent rights, and break-glass accounts are excluded but alerted on use.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the difference between Contributor and Owner?',
            answer: 'Contributor: full control-plane management (create/update/delete resources) but cannot grant roles or manage access. Owner: everything Contributor does plus role assignment — i.e. can grant others access. That distinction is why least-privilege designs prefer Contributor for teams and reserve Owner for platform admins.',
            explanation: 'Foundational RBAC distinction.',
            testing: 'Core role vocabulary.',
            commonWrong: 'Calling them interchangeable.',
          },
          {
            kind: 'concept',
            question: 'Control-plane roles vs data-plane roles in Azure — give an example.',
            answer: 'Control-plane roles manage the resource object itself (Reader/Contributor on a storage account, Key Vault). Data-plane roles act on content inside (Storage Blob Data Reader, Key Vault Secrets User). A person with Contributor on a vault still cannot read secrets unless they have a data-plane role — a common interview gotcha.',
            explanation: 'Role-plane nuance.',
            testing: 'Whether they have actually been locked out by this.',
            commonWrong: 'Assuming Contributor equals access to data.',
          },
          {
            kind: 'concept',
            question: 'Why assign roles to Entra groups rather than individual users?',
            answer: 'Group assignment gives one place to onboard/offboard (membership change, not N role assignments), simplifies PIM (group can be PIM-managed), enables consistent policy (Conditional Access, ABAC conditions on the group), and makes role assignments auditable against roles rather than people.',
            explanation: 'Scale-appropriate RBAC practice.',
            testing: 'Operational maturity.',
            commonWrong: 'Per-user assignments because "it is quicker".',
          },
          {
            kind: 'scenario',
            question: 'A platform engineer must be able to deploy infra in all subscriptions but never read customer data.',
            answer: 'Contributor at management group/subscriptions for deployment; do not grant Owner (role-management rights); do not grant data-plane read roles. If certain resources have data-plane access baked in (managed identities owned by deployment), use separate deployment identities per environment so the engineer does not own the data path. PIM can be layered for temporary elevation.',
            explanation: 'Separation of concerns between identity roles and data access.',
            testing: 'Practical least-privilege design.',
            commonWrong: 'Granting Owner for convenience, or a data-plane role that leaks read.',
          },
          {
            kind: 'scenario',
            question: 'You discover an engineer got Owner on prod six months ago. How do you fix going forward?',
            answer: 'Remove the standing assignment, introduce PIM eligibility so they activate when needed with justification and optional approver, audit past actions from that period, and add policy/alerting for new Owner assignments on prod Mgs so this cannot recur silently. Also review break-glass accounts and their monitoring.',
            explanation: 'Governance recovery.',
            testing: 'Whether they think process + control, not one-off removal.',
            commonWrong: 'Just removing the role without PIM/policy to stop recurrence.',
          },
          {
            kind: 'followup',
            question: 'If RBAC is additive, how do you design denial of a specific action?',
            answer: 'By not granting it, plus Azure Policies for deny-level control-plane rules (e.g. refuse specific SKUs/locations) — RBAC has no general explicit-deny. For data-plane restrictions, conditions (ABAC) and service-level policies (e.g. firewall, private access) provide the real enforcement. So "deny" is modelled as default-deny with narrow allows.',
            explanation: 'Distinguishes RBAC from Azure Policy.',
            testing: 'Whether they reach for the right control.',
            commonWrong: 'Looking for an "RBAC Deny rule" that does not exist.',
          },
        ],
        sources: [
          { label: 'Azure RBAC overview', url: 'https://learn.microsoft.com/en-us/azure/role-based-access-control/overview' },
          { label: 'Key Vault RBAC', url: 'https://learn.microsoft.com/en-us/azure/key-vault/general/rbac-guide' },
          { label: 'Privileged Identity Management', url: 'https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure' },
        ],
      },
    ],
  },
  {
    id: 'azure-m7',
    title: 'Messaging',
    blurb: 'Service Bus queues/topics, Event Grid vs Event Hubs, delivery semantics, retries, dead-lettering and idempotency — the distributed-systems heart of the track.',
    lessons: [
      {
        id: 'azure-service-bus',
        title: 'Service Bus: Queues, Topics, Retries & DLQ',
        priority: 'must',
        minutes: 16,
        summary:
          "Service Bus is the enterprise broker: queues for point-to-point, topics with subscriptions for pub/sub, peek-lock delivery for exactly-once-processing-style semantics, retry policies flowing to a dead-letter queue, and sessions/duplicate detection/transactions for the hard cases.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A queue is a Post Office box: messages wait until the receiver collects them with a postal receipt in hand (peek-lock). A topic is a notice board with folders (subscriptions) — each subscriber gets their own copy filtered by rules. Dead-letter is the Lost Property office for letters nobody could deliver; duplicate detection is the clerk who says "you already gave me this one, ref 12345".',
              },
              {
                type: 'p',
                text: '**Queues** = one receiver per message (competing consumers OK, each message once). **Topics** = pub/sub: senders publish; **subscriptions** each keep their own copy, with SQL-like filter rules. Delivery: **peek-lock** — receiver locks the message, works, then `Complete` (delete), `Abandon` (return for retry), `DeadLetter`, or `Defer`. On lock expiry/abandon the message redelivers (at-least-once). **Retry**: each delivery counts; after `MaxDeliveryCount` the message moves to the **DLQ** where you monitor and handle. Enterprise features: **sessions** (FIFO per SessionId with one handler at a time), **duplicate detection** (dedupe by MessageId within a window), **transactions** (send × N / receive-complete across entities), **deferred messages**, **scheduled sends**, and **partitioned entities**. Retention: up to 14 days in the queue, 7 in DLQ by default.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Delivery semantics, stated honestly',
                text: 'Service Bus with peek-lock gives **at-least-once** delivery: a crash completes nothing and the message redelivers — duplicates are possible (e.g. completed work but process died before Complete). Exactly-once processing does not exist at the broker; you get close via idempotent consumers (message id stored with unique constraint) plus duplicate detection to limit repeats. Interviews: saying "at-least-once, so consumers must be idempotent" is the correct answer.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Message lifecycle with retries and DLQ',
                props: {
                  steps: [
                    { node: 'Sender', packet: 'send', narration: 'Message delivered to queue/topic', detail: 'Entra-token auth, JSON payload + properties (MessageId, SessionId, CorrelationId), delivery count starts at 0.' },
                    { node: 'Receiver', packet: 'peek-lock', narration: 'Message locked for processing', detail: 'Lock duration configurable (default 60s–5min); renewal via lock renewal for long processing.' },
                    { node: 'Handler', narration: 'Business logic runs', detail: 'Transient failures (network blip) may Abandon; poison failures (bad data) should DeadLetter immediately with a reason — do not let bad messages retry to the limit then pollute logs.' },
                    { node: 'Complete', packet: 'ack', narration: 'Message removed', detail: 'Successful path. If the app crashes before Complete, the lock expires and the message redelivers — hence idempotent handlers.' },
                    { node: 'Retry / DLQ', packet: 'redeliver', narration: 'Failed attempts increment delivery count', detail: 'After MaxDeliveryCount (default 10) the message dead-letters automatically. DLQ has Receive-only access; you inspect DeliveryCount, reason, and choose fix/requeue to aux queue.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: 'await using var client = new ServiceBusClient(ns, new DefaultAzureCredential());\nvar sender = client.CreateSender("orders");\nvar receiver = client.CreateProcessor("orders");\n\nawait sender.SendMessageAsync(new ServiceBusMessage(JsonSerializer.Serialize(order))\n{\n    MessageId = $"order-{order.Id}",       // duplicate detection keying\n    CorrelationId = correlation\n});\n\nreceiver.ProcessMessageAsync += async args =>\n{\n    if (await AlreadyProcessedAsync(args.Message)) { await args.CompleteMessageAsync(args.Message); return; }\n    await _handler.HandleAsync(args.Message);   // MUST be idempotent\n    await args.CompleteMessageAsync(args.Message);\n};\nreceiver.ProcessErrorAsync += args => { _log.LogError(args.Exception, "SB error"); return Task.CompletedTask; };\nawait receiver.StartProcessingAsync();',
                caption: 'Producer + competing consumer with idempotency check — the canonical pattern',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Queues vs topics, sessions and duplicate detection',
            blocks: [
              {
                type: 'table',
                headers: ['Feature', 'What it buys', 'Interview phrase'],
                rows: [
                  ['Queue vs Topic', 'Point-to-point vs one-to-many fan-out', 'Subscriptions each see their own copy'],
                  ['Peek-lock', 'Lock-then-complete; safe with concurrent consumers', 'At-least-once, so be idempotent'],
                  ['Sessions', 'Ordered handling within a SessionId; one handler at a time', 'FIFO for a specific entity (e.g. per user)'],
                  ['Duplicate detection', 'Broker discards replays of same MessageId in window', 'Not a substitute for idempotent consumers'],
                  ['Transactions', 'All-or-nothing send/receive across entities', 'Cross-entity atomicity (same namespace)'],
                  ['Dead-letter queue', 'Poison message isolation for ops to handle', 'Monitor DLQ depth, alert, handle deliberately'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Why Service Bus over Storage Queue? The interview answer: enterprise guarantees — sessions/FIFO, transactions, duplicate detection, at-least-once with locking semantics, topics with rich subscriptions, DLQ and scheduled/deferred messages, plus bigger message size and AMQP with VNet/PE connectivity. Storage queues are cheap and simple without these.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Queue design picks',
                props: {
                  title: 'Which mechanism fits?',
                  options: ['Queue', 'Topic + subscriptions', 'Sessions', 'Duplicate detection'],
                  scenarios: [
                    { scenario: 'Order service must notify payment, shipping and email teams; each receives independently and can retry at its own pace.', correct: 1, explanation: 'Topic: three subscriptions, each with its own copy, independent retry and DLQ — the pub/sub design.', wrong: { 0: 'A queue gives each message to exactly one consumer — the other two never see it.', 2: 'Sessions order messages per key, they do not fan out.', 3: 'Duplicate detection is about MessageId replays, not fan-out.' } },
                    { scenario: 'Events for a customer must process in order, and slow processing of one event must not block other customers.', correct: 2, explanation: 'Sessions: SessionId = customerId; all events for one customer run in one session handler sequentially, while other sessions run in parallel.', wrong: { 0: 'A queue gives no ordering guarantee under competing consumers.', 1: 'Topics do not fix intra-customer ordering either.', 3: 'Duplicate detection does not order anything.' } },
                    { scenario: 'Payment retry logic accidentally sent the same charge message twice in 60 seconds; you cannot afford it being processed twice.', correct: 3, explanation: 'Duplicate detection (with EnableDuplicateDetection and a MessageId per payment attempt) makes the broker discard the replay within the window — but still pair it with idempotent handling.', wrong: { 0: 'A queue does not dedupe by itself.', 1: 'Fan-out is unrelated.', 2: 'Sessions order, not dedupe.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Standard estate: one namespace per environment, queues for command-style messages (orders, refunds), topics for domain events (OrderPlaced topic with subscriptions payment/shipping/email), sessions for any per-entity ordering need, DLQ monitored with Azure Monitor alert on queue size, and dead-letter handling app that inspects headers, logs, and a repair/replay path. Consumers run as Functions/Container Jobs; everything via managed identity + Private Endpoint.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Service Bus queue ≈ SQS (with locking semantics), topics ≈ SNS + SQS fan-out. Sessions ≈ SQS FIFO message groups; duplicate detection ≈ FIFO content dedup; transactions ≈ nothing quite like it at that scale; DLQ ≈ SQS redrive DLQ. Storage Queue is Azure\'s simpler SQS-like primitive.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Peek-lock = receive-with-lock mode; Complete/Abandon/DeadLetter/Defer outcomes.',
                  'Topic/Subscription = pub-sub with per-subscriber copy and filter rules.',
                  'DLQ = dead-letter queue (per queue/topic subscription) for poison/undeliverable messages.',
                  'MaxDeliveryCount = number of failed deliveries before auto dead-lettering (default 10).',
                  'Session = ordered FIFO processing within a SessionId.',
                  'Duplicate detection = broker-level replay rejection within a window.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Queues are point-to-point; topics with subscriptions fan out to many consumers.',
          'Peek-lock = at-least-once: consumers must be idempotent, no broker-level exactly-once.',
          'Retry policy → DLQ after MaxDeliveryCount; DLQ must be monitored and handled deliberately.',
          'Sessions give per-key FIFO with parallelism across different keys.',
          'Duplicate detection limits replays; it supplements, never replaces, idempotent handlers.',
        ],
        terminology: [
          { term: 'Peek-lock', def: 'Receive mode where the message is locked until Complete/Abandon' },
          { term: 'Topic', def: 'Pub-sub entity; subscriptions each receive their own copy' },
          { term: 'DLQ', def: 'Sub-queue holding dead-lettered messages for operator handling' },
          { term: 'Session', def: 'Ordered message stream keyed by SessionId' },
          { term: 'MaxDeliveryCount', def: 'Failed deliveries before auto-dead-letter' },
          { term: 'Duplicate detection', def: 'Broker rejects repeats of a MessageId within a time window' },
        ],
        mentalModel:
          'Post Office: queue = private box, topic = notice board with folders, peek-lock = signed receipt, DLQ = lost property, duplicate detection = clerk who remembers your reference number.',
        thirtySecondAnswer:
          'Service Bus is the enterprise broker: queues for point-to-point work, topics with subscriptions for pub/sub fan-out, session support for per-key FIFO ordering, and transactions/duplicate detection for harder guarantees. Delivery is peek-lock — at-least-once: a handler that dies before Complete causes redelivery, so consumers must be idempotent. Retries are automatic with delivery counts; after MaxDeliveryCount messages move to the DLQ, which should be alerted on and handled deliberately. Duplicate detection rejects replays by MessageId within a window but complements rather than replaces idempotent design.',
        interview: [
          {
            kind: 'concept',
            question: 'Queue vs Topic vs Session in Service Bus — when is each right?',
            answer: 'Queue: one consumer per message, point-to-point command semantics. Topic + subscriptions: one message fanned to multiple independent consumers with their own retry/DLQ. Session: required when ordering within a logical entity (customerId/orderId) matters — enables sequential handling per key with parallelism across keys.',
            explanation: 'Core Service Bus vocabulary.',
            testing: 'Whether they pick mechanisms by semantics.',
            commonWrong: 'Using a queue where a pub/sub topic was needed, or hoping for queue-level ordering under competing consumers.',
          },
          {
            kind: 'concept',
            question: 'Explain at-least-once delivery and how you design around it.',
            answer: 'With peek-lock, a message redelivers if the consumer crashes before Complete (or the lock expires). The broker cannot guarantee exactly-once, so: consumers idempotent (store processed message ids / business keys with a unique constraint), duplicate detection for known replays, and side-effect-free retries where possible (e.g. charge via idempotency key to the payment gateway).',
            explanation: 'The central distributed-systems answer.',
            testing: 'Whether they know delivery semantics precisely.',
            commonWrong: 'Claiming Service Bus gives exactly-once processing.',
          },
          {
            kind: 'concept',
            question: 'What ends up in the DLQ, and what should your DLQ strategy be?',
            answer: 'Messages that exhaust MaxDeliveryCount, are explicitly dead-lettered by a consumer (e.g. validation failure with a reason), or expire (expired messages with TTL policy). Strategy: monitor DLQ depth (alert on >0 or growth rate), an operator flow to inspect headers/error, either fix-and-resend to the original or route to a repair queue, and never blindly requeue into a loop.',
            explanation: 'Operational reliability.',
            testing: 'Whether DLQ is treated as a first-class monitoring and handling surface.',
            commonWrong: 'Ignoring the DLQ, or auto-requeueing forever.',
          },
          {
            kind: 'scenario',
            question: 'A payment message is processed, but the app crashes right after the payment gateway call and before Complete. What happens, and how do you prevent double charges?',
            answer: 'The message redelivers once the lock expires (or after process restart). Prevention: (1) send the payment gateway an idempotency key derived from MessageId/order id so the second call is a no-op or returns the original receipt; (2) persist a processed-marker in durable storage within the same transaction where possible; (3) enable duplicate detection at the broker level for accidental repeats. At-least-once makes duplicates normal, so idempotent side-effects are the real fix.',
            explanation: 'Realistic failure-recovery design.',
            testing: 'Idempotency under crash conditions.',
            commonWrong: 'Believing duplicates "should not happen" and skipping the idempotency key.',
          },
          {
            kind: 'scenario',
            question: 'Order processing requires that events for one customer never process out of order, even under high load.',
            answer: 'Use Service Bus sessions with SessionId = customerId; the broker ensures one session\'s messages are delivered sequentially to a single handler (lock held until session closed), while different customers process in parallel. Set session handler concurrency, and account for session lock expiry/renewal on long processing. Fallback: a single-partition ordering design or per-key state machines.',
            explanation: 'Ordering under concurrency design.',
            testing: 'Whether they know the sessions feature exists.',
            commonWrong: 'Assuming a queue or topic preserves order under competing consumers.',
          },
          {
            kind: 'followup',
            question: 'If the consumer is a Function with a queue trigger, what do you set to avoid duplicate processing on scale-out?',
            answer: 'Idempotency is still your defence; broker-side duplicate detection window can also catch replays within minutes. Batched trigger and concurrency/lock settings per instance matter (maxConcurrentCalls, prefetch count tuned to avoid long lock waits). Keep handler short so lock does not expire; renew on long work, and rely on the poison-queue for genuinely unprocessable messages rather than unlimited retries.',
            explanation: 'Serverless-specific queue interaction.',
            testing: 'Practical Functions+queue tuning.',
            commonWrong: 'Setting huge prefetch causing lock expiry before processing finishes.',
          },
        ],
        sources: [
          { label: 'Service Bus messaging', url: 'https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messaging-overview' },
          { label: 'Dead-letter queues', url: 'https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues' },
          { label: 'Sessions', url: 'https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions' },
        ],
      },
      {
        id: 'azure-events',
        title: 'Event Grid vs Event Hubs',
        priority: 'must',
        minutes: 13,
        summary:
          'Event Grid is low-latency reactive pub/sub for discrete events (push-model, webhooks); Event Hubs is high-throughput streaming ingestion (pull-model, partitions, Kafka-compatible). Choosing between them is the most common messaging interview question.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Event Grid is the postman — someone pokes him and he immediately rings a specific doorbell (push, small payload, per-subscriber routing). Event Hubs is a giant conveyor belt — data streams past continuously in numbered lanes (partitions), and consumers grab from their lane at their own pace (pull, big throughput, durable ordering per lane).',
              },
              {
                type: 'p',
                text: '**Event Grid**: serverless publish/subscribe for discrete events — a blob created, a resource deleted, a custom event. Push model: it HTTP-delivers to webhook/Function/Service Bus/Queue; built-in retry with exponential backoff and dead-lettering to a Storage account after 24h of failures. Managed resources (Microsoft.EventGrid.* / blob / Key Vault events) or custom topics. **Event Hubs**: massively scalable streaming ingest — partitions (ordering unit), consumer groups (independent offsets), up to MBs-GBs/s, AMQP or Kafka API. Consumers read from partitions with their own offsets — at-least-once, per-partition ordering, retention 1–90 days, and Event Hubs Capture to blob automatically. Also: **Azure Event Hubs with Kafka protocol endpoint** lets Kafka clients connect unchanged; Event Streams (recent service) for managed Kafka-ish streaming.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The interview litmus: is it a discrete business event (blob uploaded, order placed) or a high-volume telemetry/data stream (app logs, IoT sensor ticks, clickstream)? Grid handles discrete reactive with push; Hubs handles continuous data with pull+partitions. When both need to interact, Grid can forward to Hubs (e.g. blob-created → Hub partition for downstream batch).',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Blob created → Event Grid fan-out',
                props: {
                  steps: [
                    { node: 'Blob Storage', packet: 'event', narration: 'Blob created', detail: 'Storage emits a discrete event to Event Grid as the built-in event source (no code needed).' },
                    { node: 'Event Grid', narration: 'Routes event to matching subscriptions', detail: 'Filters (prefix `invoices/`, event type) applied at the subscription; no message bus needed by the app.' },
                    { node: 'Function subscriber', packet: 'HTTPS push', narration: 'Delivery to webhook/Function', detail: 'Push model: Event Grid calls your endpoint; you must acknowledge (HTTP 2xx) or it retries.' },
                    { node: 'Retry policy', packet: 'backoff', narration: 'Retries on non-2xx', detail: 'Exponential backoff for ~1 day (per subscription policy); if still failing, dead-letters to a Storage account you specify.' },
                    { node: 'Optional → Event Hubs', packet: 'stream', narration: 'Grid can also deliver to Hubs for downstream', detail: 'Mixed architectures: discrete trigger starts processing, streaming layer holds bulk telemetry for batch consumers.' },
                  ],
                },
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Event Hubs partition consumption',
                props: {
                  steps: [
                    { node: 'Producers', packet: 'ingest', narration: 'High-rate events land', detail: 'AMQP or Kafka clients; partition key (e.g. deviceId) determines which partition the event lands in.' },
                    { node: 'Partitions', packet: 'lanes', narration: 'Ordering unit', detail: 'Ordering guaranteed within a partition only; across partitions you design for eventual aggregation. Partition count fixed at creation (can be increased on some tiers).' },
                    { node: 'Consumer groups', narration: 'Independent per-consumer offsets', detail: 'Each group (e.g. realtime processor, nightly batch) tracks its own position — replay/decoupling between consumers.' },
                    { node: 'Processor', packet: 'batch read', narration: 'Pull-model consumption', detail: 'EventProcessorClient/Kafka consumer reads batches at its pace; checkpointing to Blob for restart resilience — at-least-once with per-partition order.' },
                    { node: 'Capture (optional)', packet: '→ Blob', narration: 'Auto-archival', detail: 'Built-in Capture writes raw stream to Blob/ADLS on schedule/size trigger — cheap data lake landing.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical combined architecture: IoT devices → Event Hubs (Kafka protocol) → Stream Analytics/Functions → Cosmos; meanwhile Blob-storage file arrival → Event Grid → Function for per-file processing. Payment events → Service Bus topic. Each tool in its strength zone, with Event Grid as the reactive glue and Event Hubs the high-throughput spine.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Event Grid ≈ EventBridge (rules-based routing of discrete events); Event Hubs ≈ Kinesis Data Streams (partitions, consumer groups) with Kafka-compatible endpoint ≈ MSK; Capture ≈ Kinesis Firehose to S3.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Event service picks',
                props: {
                  title: 'Which event service?',
                  options: ['Event Grid', 'Event Hubs', 'Service Bus', 'Storage Queue'],
                  scenarios: [
                    { scenario: 'A JSON file lands in a storage container; a Function must parse it within seconds and push the result to Cosmos.', correct: 0, explanation: 'Event Grid: discrete trigger, push to Function, no polling, filterable by path — the canonical reactive design.', wrong: { 1: 'Event Hubs is for high-volume streaming, not one-shot file events.', 2: 'Service Bus would need your app to publish the event; the trigger comes from storage itself.', 3: 'Storage Queue would need a poller to fill it — Event Grid delivers directly.' } },
                    { scenario: '100k devices send sensor readings every second; a realtime dashboard and a nightly batch job must both see the stream.', correct: 1, explanation: 'Event Hubs: high-throughput ingest with partitions and two independent consumer groups for dashboard and batch.', wrong: { 0: 'Grid is per-event push, not built for continuous high-rate streams from devices.', 2: 'Service Bus handles business messaging at much lower throughput/ cost profile — wrong scale.', 3: 'Storage Queue cannot sustain this ingest pattern.' } },
                    { scenario: 'Order service must notify payment, shipping and email, each with its own retry and DLQ, in strict per-customer order.', correct: 2, explanation: 'Service Bus topic with sessions (SessionId = customer) and subscriptions with their own retry/DLQ — the enterprise fan-out with ordering.', wrong: { 0: 'Grid gives per-subscription delivery but no per-key ordering or sessions.', 1: 'Partitions give per-key order in the stream, but not independent per-consumer retry/DLQ semantics for business messages.', 3: 'Storage Queue is one consumer per message, no fan-out, no ordering guarantee.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Discrete event = single occurrence (blob created, VM deleted) — Event Grid zone.',
                  'Push model = event delivered to your webhook (Grid), no consumer polling.',
                  'Pull model = consumers read at their pace (Event Hubs).',
                  'Partition = Event Hubs ordering + throughput unit; consumer group = independent offset per consumer.',
                  'Consumer group = independent position in the stream.',
                  'Capture = Event Hubs feature to continuously write stream to Blob/ADLS.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Event Grid = discrete, push, reactive, low-latency pub/sub with retry + DLQ to storage.',
          'Event Hubs = high-throughput streaming, pull, partitions + consumer groups, Kafka-compatible.',
          'Ordering: per-partition in Hubs; Grid does not promise ordering.',
          'Grid dead-letters to Storage after failed push retries; Hubs retention/Capture covers the bulk.',
          'Combine them: Grid triggers, Hubs streams.',
        ],
        terminology: [
          { term: 'Event Grid', def: 'Serverless pub/sub routing of discrete events with push delivery' },
          { term: 'Event Hubs', def: 'Managed streaming ingest with partitions and consumer groups' },
          { term: 'Partition', def: 'Event Hubs ordering unit; events with same key go to one' },
          { term: 'Consumer group', def: 'Independent offset view of the stream per consumer' },
          { term: 'Capture', def: 'Auto-writes Event Hubs stream to Blob/ADLS' },
          { term: 'Kafka endpoint', def: 'Event Hubs protocol compatibility for Kafka clients' },
        ],
        mentalModel:
          'Postman for discrete deliveries (Grid) vs conveyor belt with numbered lanes for continuous data (Hubs).',
        thirtySecondAnswer:
          'Event Grid is reactive pub/sub for discrete events: push delivery to webhooks/Functions with retry and dead-lettering, filtered by event type/prefix — perfect for "blob created" or custom business events. Event Hubs is streaming ingestion: partitions for per-key ordering and throughput, consumer groups for independent offsets, pull model so consumers go at their pace, Kafka protocol for existing clients, and Capture to a data lake. Choose by whether it is a discrete trigger or a continuous stream; for high-rate ingest with ordering per device/user, Hubs; for lightweight reactions to system events, Grid.',
        interview: [
          {
            kind: 'concept',
            question: 'Event Grid vs Event Hubs — when do you reach for each?',
            answer: 'Grid for discrete business/system events reacted to one-to-many with push — low latency, small payload, retry+DLQ. Hubs for continuous high-volume data streams from many producers, with partition-based ordering, consumer-group independence and capture to ADLS. If you need high-throughput ingestion of app/IoT data, Hubs; if you need "someone did something in Azure, react now", Grid.',
            explanation: 'The flagship messaging comparison.',
            testing: 'Whether they can classify a workload correctly.',
            commonWrong: 'Using Grid for bulk telemetry, or Hubs for small-volume discrete triggers.',
          },
          {
            kind: 'concept',
            question: 'How does ordering work in Event Hubs?',
            answer: 'Per-partition only. Events with the same partition key go to the same partition in order; consumer groups read partitions independently. Across partitions, you either accept eventual aggregation or design with correlation, not strict order. Partition count is fixed at creation on standard tiers — size it or plan for scaling limits.',
            explanation: 'The core streaming-semantics question.',
            testing: 'Whether they know per-partition is the only ordering guarantee.',
            commonWrong: 'Assuming global ordering, or choosing too few partitions.',
          },
          {
            kind: 'concept',
            question: 'What are consumer groups in Event Hubs, and why do they matter?',
            answer: 'An independent cursor per consumer set — multiple distinct consumers (realtime analytics, batch pipeline, archiver) each read the same stream at their own pace with their own offsets. The number of consumer groups per Event Hub is limited, so plan; they decouple downstream processors from each other.',
            explanation: 'Core Event Hubs mechanics.',
            testing: 'Whether they understand independent consumer positions.',
            commonWrong: 'Treating consumer group as a worker group.',
          },
          {
            kind: 'scenario',
            question: 'You are streaming clickstream from 100k users and need per-user ordering for personalization, with a separate batch analytics consumer. Design it.',
            answer: 'Event Hubs with partition key = userId for per-user ordering; two consumer groups — one powers a realtime personalization processor (Functions with batch trigger or Kafka consumer), the other feeds nightly batch to ADLS (or via Event Hubs Capture). Partition count sized for peak throughput per partition (e.g. 1 MB/s per partition target); plan partitions ahead since count is fixed at creation on standard tiers.',
            explanation: 'Real streaming architecture.',
            testing: 'Partition-key + consumer-group design fluency.',
            commonWrong: 'Assuming you can freely add partitions later, or reusing one consumer group for two workloads.',
          },
          {
            kind: 'scenario',
            question: 'A Grid subscription to a Function has been failing (non-2xx) for hours; what is happening and what should you check?',
            answer: 'Grid retries with exponential backoff for about 1 day, then dead-letters to the Storage account configured for that subscription. Check the Function logs/errors (poisoned handler? auth? app down?), the DLQ container for events lost to the failure window, and whether a fix (deploy revert, code fix, auth repair) makes the endpoint healthy before replaying DLQ events. Also consider an alternate subscriber (e.g. forward to a Service Bus queue during outage).',
            explanation: 'Push-model failure response.',
            testing: 'Operational understanding of Grid delivery guarantees.',
            commonWrong: 'Assuming Grid buffers indefinitely, or replaying DLQ without checking the consumer is fixed.',
          },
          {
            kind: 'followup',
            question: 'If your app sends ~10 events/day with a tiny payload and needs to trigger a cleanup job, which of these two?',
            answer: 'Event Grid: tiny discrete volume, push delivery to a Function, near-zero latency and cost; Event Hubs is built for high-throughput streams and is overkill for 10/day. Grid can be consumed by a serverless Function with no infrastructure to run.',
            explanation: 'Right-sizing.',
            testing: 'Whether they match volume/semantics to the service.',
            commonWrong: 'Picking Event Hubs because "events = events".',
          },
        ],
        sources: [
          { label: 'Event Grid overview', url: 'https://learn.microsoft.com/en-us/azure/event-grid/overview' },
          { label: 'Event Hubs overview', url: 'https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-about' },
          { label: 'Event Grid delivery and retry', url: 'https://learn.microsoft.com/en-us/azure/event-grid/delivery-and-retry' },
        ],
      },
    ],
  },
  {
    id: 'azure-m8',
    title: 'Monitoring',
    blurb: 'Azure Monitor, App Insights, Log Analytics and KQL — metrics vs logs vs traces, distributed tracing, sampling and alerting.',
    lessons: [
      {
        id: 'azure-monitor',
        title: 'Azure Monitor, Metrics & Alerting',
        priority: 'must',
        minutes: 13,
        summary:
          "Azure Monitor is the platform's observability surface: near-real-time metrics for fast alerting, log analytics for rich querying (KQL), and alert rules with action groups. Knowing where a given signal lives and how alerting flows is the interview core.",
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Azure Monitor is the hospital monitoring ward: metrics are the beeping vitals monitors (fast, cheap, numeric — ideal for alarms), logs are the detailed nursing notes (rich, searchable, costlier), action groups are the pager tree that decides who gets woken up.',
              },
              {
                type: 'p',
                text: 'Every Azure resource emits **platform metrics** (time-series, near real-time, free-ish, short retention, used for autoscale/alerts) and **diagnostic logs** (detailed records routed to destinations). **Log Analytics** is the KQL workspace the logs land in (also app traces, NSG flow logs, SQL audit). **App Insights** (module\'s next lesson) is the APM layer feeding the same workspace. **Alerts**: two kinds — **metric alerts** (fast evaluate on platform metrics, e.g. CPU > 80% for 5m) and **log alerts** (KQL query on schedule, richer but slower). **Action groups** fan out: email, SMS, webhook, Logic App, ITSM.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Metrics vs logs is a cost and latency trade',
                text: 'Metrics: cheap, seconds-level latency, limited cardinality (dimensions), best for threshold alerting and dashboards. Logs: rich, searchable, expensive per GB and slower to ingest — best for ad-hoc investigation, not for tight-latency alarms. A wrong design sends everything to Log Analytics and bills a fortune; the right design alerts on metrics and investigates in logs.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Signal to action',
                props: {
                  steps: [
                    { node: 'Resource', packet: 'telemetry', narration: 'Platform metrics + diagnostic logs emitted', detail: 'Metrics stream to the metrics store within seconds; logs need a diagnostic setting routed somewhere to persist longer than default.' },
                    { node: 'Diagnostic setting', narration: 'Route: Log Analytics / Storage / Event Hub', detail: 'Without a diagnostic setting, logs are lost (only Activity Log is kept). Decide destination per category (audit to Storage, analysis to Log Analytics, integration via Event Hub).' },
                    { node: 'Metric alert', packet: 'threshold', narration: 'CPU/success-rate/duration crosses threshold', detail: 'Dynamic or static thresholds, aggregation windows, action groups assigned. Also anomaly-driven dynamic thresholds.' },
                    { node: 'Log alert (KQL)', narration: 'Scheduled query detect rich conditions', detail: 'e.g. count of 5xx > 20 in 5m per route, or DLQ depth > 0 — evaluated per schedule, slightly slower but far more expressive.' },
                    { node: 'Action group', packet: 'notify', narration: 'Email/SMS/Teams/webhook/ITSM', detail: 'Fanned notification paths; plus runbooks/Logic Apps for automated remediation. Test them — unverified groups are a classic incident failure.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Where a signal lives, and KQL shape',
            blocks: [
              {
                type: 'table',
                headers: ['Signal', 'Lives in', 'Latency', 'Best for'],
                rows: [
                  ['Platform metrics', 'Azure Monitor metrics store', 'Seconds–minute', 'Alerts, autoscale, dashboards'],
                  ['Diagnostic logs', 'Log Analytics (KQL)', 'Seconds–minutes', 'Investigation, audit, structured events'],
                  ['Activity Log', 'Control-plane ops (who did what)', 'Minutes', 'Governance, change auditing'],
                  ['App Insights telemetry', 'Log Analytics workspace (custom tables)', 'Seconds–minutes', 'Traces, requests, dependencies, user flows'],
                  ['NSG flow logs', 'Storage / Log Analytics', 'Minutes', 'Network forensics'],
                ],
              },
              {
                type: 'code',
                lang: 'kql',
                code: '// 5xx spikes per route, last hour\nAppRequests | where TimeGenerated > ago(1h) and ResultCode startswith \'5\'\n| summarize failures = count() by Name, bin(TimeGenerated, 5m)\n| order by failures desc\n\n// Service Bus DLQ depth growth (metric alert via KQL)\nAzureDiagnostics\n| where Category == "ServiceBus" and Operation == "SendMessage"\n| summarize count() by bin(TimeGenerated, 5m)\n\n// Which resource emitted the most cost-significant diagnostic data in a day\nAzureDiagnostics\n| where TimeGenerated > ago(1d)\n| summarize gigabytes = count() * 1.4 / 1000 / 1000 by _ResourceId  // rough per-row heuristic',
                caption: 'KQL: filter → summarize by bin → order — the pattern everywhere',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Log Analytics pricing is by data ingested: a runaway diagnostic setting (Verbose-level on a chatty database) costs real money. Interviews reward knowing per-category routing and sampling in App Insights rather than dumping everything verbose into one workspace.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Standard production observability: one Log Analytics workspace per environment (or per tenant for cost isolation), diagnostic settings for every critical resource (SQL audit → workspace, app logs → App Insights), metric alerts on availability/5xx/queue depth/DLQ, a few log-based alerts for business anomalies, action groups on-call via Teams/webhook, and a dashboard or workbook per service for drill-down. Cost guard: default sampling in App Insights and cap on workspace daily ingestion.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Azure Monitor ≈ CloudWatch (metrics + logs + alarms); Log Analytics ≈ CloudWatch Logs Insights; metric alerts ≈ CloudWatch alarms; action groups ≈ SNS/pager integration; App Insights ≈ X-Ray + a big slice of CloudWatch RUM; Workbooks ≈ CloudWatch dashboards.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Signal & monitor picks',
                props: {
                  title: 'How do you monitor this?',
                  options: ['Metric alert + action group', 'Log-based KQL alert', 'Workbook dashboard', 'Diagnostic setting to Storage'],
                  scenarios: [
                    { scenario: 'CPU on your App Service plan must page on-call within a minute when sustained over 85%.', correct: 0, explanation: 'Metric alert on platform metric with an action group — fastest, cheapest path for numeric thresholds with paging.', wrong: { 1: 'Log-based alerts are minutes-frequency KQL evaluations — slower and pricier for a numeric threshold.', 2: 'A dashboard shows but does not notify.', 3: 'Storage routing archives data; it does not alert at all.' } },
                    { scenario: 'You must alert when a specific exception appears in logs more than 10 times in 15 minutes.', correct: 1, explanation: 'Log-based alert: scheduled KQL over the exceptions table with count threshold — a condition metrics cannot express.', wrong: { 0: 'No platform metric counts a specific exception type; that is log-level detail.', 2: 'Workbook is a dashboard, not an alert engine.', 3: 'Storage routing archives; alerts are not evaluated there.' } },
                    { scenario: 'Security audit requires that SQL audit logs are retained 7 years, immutable.', correct: 3, explanation: 'Route the audit category to a Storage account (with immutability/GRS as needed) — cheap archival, not a query workspace.', wrong: { 0: 'No alerting is implied in the requirement — retention is the ask.', 1: 'Log Analytics retention for 7 years is astronomically expensive; archival to Storage with retention policy fits.', 2: 'Workbooks query; they do not retain.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Platform metrics = time-series, cheap, fast; used for alerting/autoscale.',
                  'Diagnostic setting = routes logs/metrics per category to a destination.',
                  'Log Analytics = KQL workspace for logs and APM tables.',
                  'Metric alert vs log alert = threshold on metrics vs scheduled KQL query.',
                  'Action group = fan-out of notifications/remediation on an alert.',
                  'Workbook = interactive Azure Monitor dashboard (richer than classic dashboards).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Metrics for fast/cheap alerting, logs for rich investigation — choose per signal.',
          'Diagnostic settings are required to keep detailed logs; default is lossy short-term.',
          'KQL: filter → summarize by bin → order; tables differ per signal type.',
          'Log Analytics pricing is per GB ingested — control verbosity and use sampling.',
          'Action groups decide who gets notified; test them and include automated remediation where safe.',
        ],
        terminology: [
          { term: 'Azure Monitor', def: 'Umbrella observability service (metrics, logs, traces, alerts)' },
          { term: 'Log Analytics', def: 'KQL query workspace and log store' },
          { term: 'Diagnostic setting', def: 'Per-resource routing of logs/metrics to a destination' },
          { term: 'Metric alert', def: 'Threshold/anomaly alert on platform metrics' },
          { term: 'Action group', def: 'Notification/remediation fan-out attached to alerts' },
          { term: 'Workbook', def: 'Rich interactive dashboard combining metrics/logs' },
        ],
        mentalModel:
          'Hospital ward: cheap fast beeps (metrics) for alarms, rich nursing notes (logs) for the deep dive, pager tree (action groups) to wake the right person.',
        thirtySecondAnswer:
          'Azure Monitor is the observability umbrella: every resource emits platform metrics (time-series, near real-time — used for autoscale and fast alerts) and diagnostic logs that persist only if routed via diagnostic settings to Log Analytics, Storage or Event Hub. Log Analytics is a KQL workspace — filter, summarize by time bin, drill down. Metric alerts give fast thresholds, log alerts give richer scheduled queries; action groups fan out notifications or run remediation. App Insights feeds the same workspace for APM. Design-wise, I alert on metrics because they are cheap and fast, and investigate in logs because they are rich but priced per GB.',
        interview: [
          {
            kind: 'concept',
            question: 'Metrics vs logs in Azure Monitor — when do you use each and what does each cost you?',
            answer: 'Metrics: numeric time-series, near-real-time (seconds), low cost, limited dimensionality — best for alerts, autoscale triggers, dashboards. Logs: rich searchable records in Log Analytics (KQL), minutes-level ingest, priced per GB — best for investigation, audit, structured events. Wrong design: alerting on log queries for low-latency signals, or shipping everything verbose to Log Analytics (cost explosion).',
            explanation: 'The fundamental observability split.',
            testing: 'Whether they choose signals by latency/cost properties.',
            commonWrong: 'Alerting on slow log queries for a fast-moving incident, or shipping everything verbose to Log Analytics (cost explosion).',
          },
          {
            kind: 'concept',
            question: 'What is a diagnostic setting, and what happens without one?',
            answer: 'A per-resource routing rule choosing destinations per log category (Log Analytics, Storage account, Event Hub). Without it, detailed diagnostic logs are NOT persisted beyond brief internal retention — only the Activity Log (control-plane) is always kept. A missing diagnostic setting is the classic "where did my logs go?" answer.',
            explanation: 'Operational detail.',
            testing: 'Whether they know the routing step is required.',
            commonWrong: 'Assuming logs are retained by default.',
          },
          {
            kind: 'concept',
            question: 'Explain how a metric alert with an action group works, and how you would alert on DLQ depth.',
            answer: 'Metric alert: signal (platform metric), aggregation window/frequency, threshold (static or dynamic), severity, and linked action groups that execute notifications (email/SMS/Teams/webhook/ITSM) or runbooks. For DLQ depth, use the Service Bus metric `DeadletteredMessages` (per queue) as a metric alert — or a log-based KQL alert if you need richer correlation with a specific period.',
            explanation: 'Concrete alerting fluency.',
            testing: 'Practical monitoring design.',
            commonWrong: 'Believing there is an automatic DLQ alarm.',
          },
          {
            kind: 'scenario',
            question: 'Your Log Analytics bill tripled. Where do you look and what do you change?',
            answer: 'Diagnose by table/resource: KQL query data volume per table/_ResourceId, check diagnostic settings for over-collection (Verbose/audit categories, SQL, firewall logs). Fix: trim categories, use Basic/auxiliary logs or Storage for cheap retention instead of Analytics, set workspace daily cap, enable sampling in App Insights, and route audit-only categories to Storage rather than Analytics.',
            explanation: 'Cost debugging for observability.',
            testing: 'Whether they can act on cost data.',
            commonWrong: 'Migrating to a new workspace without addressing what is being ingested.',
          },
          {
            kind: 'scenario',
            question: 'At 2 am, the on-call gets an alert for elevated 5xx on an API. Walk through your triage.',
            answer: 'Start with the app dashboard/App Insights: failures table to identify the failing endpoint and exception; correlate with dependency failures (SQL/redis timeouts?), recent deployments, platform metrics on the host. Check Log Analytics for structured errors and any resource logs over the window; look for correlation with autoscale/CPU. Escalate to service owners with the trace ID/operation Id as the investigation handle, mitigations (rollback, scale-out) before lengthy diagnosis.',
            explanation: 'Incident triage flow.',
            testing: 'Whether they narrate a structured debugging path.',
            commonWrong: 'Jumping to code fixes without identifying the failing dependency or signal source.',
          },
          {
            kind: 'followup',
            question: 'If I asked you to alert on business level events (e.g. order volume dropped), what changes?',
            answer: 'Business metrics belong with custom metrics (e.g. App Insights customDimensions/metric, or a metric published via customMetrics) and log-based alerts over a scheduled KQL that computes order counts per window — with dynamic thresholds to avoid false alarms on diurnal patterns. Alert on rate of change rather than absolute numbers to catch the meaningful drop.',
            explanation: 'Beyond infra monitoring.',
            testing: 'Whether they think business-SLO not just CPU.',
            commonWrong: 'Thresholding absolute volume and paging on every lunch hour.',
          },
        ],
        sources: [
          { label: 'Azure Monitor overview', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/overview' },
          { label: 'Log Analytics tutorial', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/logs/log-analytics-tutorial' },
          { label: 'Metric alerts', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/alerts/alertstypes' },
        ],
      },
      {
        id: 'azure-appinsights',
        title: 'App Insights, KQL & Distributed Tracing',
        priority: 'must',
        minutes: 14,
        summary:
          'App Insights is APM for your code — auto-collected requests/dependencies/exceptions plus your custom telemetry, tied together by a correlation context so one user action spans an HTTP call, a SQL dependency and a queue message. KQL is the query language for all of it.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Every request in your app carries a passport (trace id) that gets stamped at each stop — a page load, an HTTP call, a SQL query, a queue message. App Insights collects the stamps (telemetry items) and stitches the journey back into one tree so you can see exactly where it slowed or broke.',
              },
              {
                type: 'p',
                text: 'App Insights auto-instrument .NET apps (codeless via App Service/Azure Monitor Auto-Instrumentation, or via the SDK/OpenTelemetry): collects **requests** (server-side API calls), **dependencies** (SQL, Redis, HTTP calls out), **exceptions**, **traces** (logs), **customEvents/metrics**, **availability tests**, **page views**. Correlation works via W3C trace context headers (traceparent / operation_Id); a user journey becomes a **distributed trace** across services. **Sampling** (fixed or adaptive) reduces volume while keeping correlated items. KQL over App Insights tables: `requests`, `dependencies`, `exceptions`, `traces`, `customMetrics`, `availabilityResults`, `performanceCounters`.',
              },
              {
                type: 'qa',
                question: 'How does a request in Service A produce one trace that includes Service B\'s SQL query?',
                answer: 'The SDK propagates W3C trace context (traceparent header with trace id + span id) when Service A calls Service B. Service B\'s OpenTelemetry/App Insights picks it up (continues the trace with a child span) and its own outgoing SQL call becomes a nested dependency. App Insights reconstructs the tree using operation_Id; that is the whole distributed-tracing magic in one sentence.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Trace propagation across three services',
                props: {
                  steps: [
                    { node: 'Web', packet: 'traceparent', narration: 'Request enters; App Insights SDK generates traceId', detail: 'Incoming request creates a root span with operation_Id; outgoing HTTP call adds/propagates W3C trace context.' },
                    { node: 'API', packet: 'span', narration: 'Continues the trace as a child span', detail: 'Same traceId; App Insights emits a Request telemetry for the incoming call, marked as child of Web.' },
                    { node: 'SQL dep', packet: 'dependency', narration: 'Outgoing SQL recorded as dependency', detail: 'Dependency telemetry with duration and success; nested inside the API span — visible in the same trace tree.' },
                    { node: 'Queue publisher', packet: 'traceparent msg', narration: 'Correlation carried in message properties', detail: 'Diagnostic-Id / correlation properties let the consumer continue the trace across async boundary.' },
                    { node: 'App Insights', narration: 'Map / trace view stitches all into one tree', detail: 'Application Map and the trace detail view show Web→API→SQL and the async continuation for troubleshooting.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Sampling, KQL and real diagnosis',
            blocks: [
              {
                type: 'table',
                headers: ['Table', 'Content', 'Typical question asked'],
                rows: [
                  ['requests', 'Server-side request telemetry', 'Latency/failure per endpoint'],
                  ['dependencies', 'Outbound calls (SQL/Redis/HTTP)', 'Which dependency is slow or failing'],
                  ['exceptions', 'Exceptions with stack details', 'What is throwing, grouped'],
                  ['traces', 'Log statements (ILogger) with severity', 'Free-text debugging, correlation'],
                  ['customMetrics/events', 'Business counters and events', 'Product-level insight, custom alerting'],
                  ['availabilityResults', 'Web tests / ping probes', 'External availability from regions'],
                ],
              },
              {
                type: 'code',
                lang: 'kql',
                code: '// Slowest endpoints last 24h\nrequests\n| where timestamp > ago(1d)\n| summarize avg(duration), percentile(duration, 95), count() by name\n| order by avg_duration desc\n\n// Which dependency causes failures for the checkout endpoint\nrequests\n| where name == "POST /checkout"\n| join kind=leftouter (dependencies) on operation_Id\n| where success == false\n| summarize count() by name1, resultCode\n| order by count_ desc\n\n// Exception groups with frequency trend\nexceptions\n| summarize count() by problemId, bin(timestamp, 1h)\n| order by count_ desc',
                caption: 'The three KQL patterns interviews expect you to type from memory-ish',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Sampling is the cost lever: fixed/adaptive sampling keeps 1-in-N with correlated parent/child, so a trace either shows or does not — never half a trace. Ingestion sampling discards at ingestion; SDK/adaptive sampling discards earlier. Always record your sampling rate when interpreting counts (or use "affected" count, which extrapolates).',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A .NET service with OpenTelemetry: App Insights wired via OpenTelemetry exporter, ILogger structured logs (searchable in traces), custom metric for order count, availability ping from multiple regions, sampling set to 50% for prod, alerts on availability < 99% over 5m and on failed-requests rate. Application Map gives service-level dependency health at a glance.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'App Insights ≈ CloudWatch (Logs + Insights queries) plus X-Ray for distributed tracing. Sampling ≈ X-Ray sampling rules; Application Map ≈ X-Ray service map. OpenTelemetry is the modern cross-cloud standard, so a well-instrumented .NET app exports to either.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'APM diagnosis picks',
                  options: ['Sampling', 'Distributed tracing', 'Custom metrics', 'Availability tests'],
                  scenarios: [
                    { scenario: 'You need to know exactly where a slow order-submission spent its time across Web → API → SQL.', correct: 1, explanation: 'Distributed tracing: correlation with W3C trace context stitches the whole journey; the trace detail view shows each span and its duration.', wrong: { 0: 'Sampling reduces collected traces — it is the cost lever, not the diagnosis mechanism.', 2: 'Custom metrics give aggregate counts, not per-request journeys.', 3: 'Availability tests measure up/down from regions, not in-request latency breakdown.' } },
                    { scenario: 'App Insights ingestion cost blew up; you must reduce volume while keeping correlated traces.', correct: 0, explanation: 'Fixed/adaptive sampling keeps parent+child together — you halve (or more) telemetry while each retained trace is complete.', wrong: { 1: 'Tracing still needs sampling underneath; tracing alone does not cut volume.', 2: 'Custom metrics usually add cost, not reduce it.', 3: 'Availability tests add a little traffic, not reduce it.' } },
                    { scenario: 'A dashboard must show "orders processed per hour" as a business signal, independent of HTTP traffic.', correct: 2, explanation: 'Custom metrics: emit a count/metric on each business event and chart/alert on it — cleaner than inferring business events from HTTP requests.', wrong: { 0: 'Sampling weakens the signal — wrong tool for a business KPI.', 1: 'Traces tell you the journey, not an aggregate business count.', 3: 'Availability tests are synthetic up/down probes, not business counts.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Trace/span = correlated unit of work; W3C traceparent header carries it between services.',
                  'Request telemetry = server-side span for an incoming call.',
                  'Dependency telemetry = outbound call (SQL/HTTP/Redis) with duration.',
                  'Operation_Id = link tying all telemetry of one user journey together.',
                  'Adaptive sampling = SDK-side, keeps N% while preserving correlation.',
                  'Application Map = auto-generated service dependency/health view.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Requests, dependencies, exceptions, traces, custom metrics/events — the telemetry types to know.',
          'W3C trace context makes one user journey one correlated trace across services.',
          'Sampling reduces volume while keeping trace correlation intact.',
          'KQL over requests/dependencies/exceptions tables is the daily debug verb.',
          'Application Map gives a service-level health view; availability tests from regions give external view.',
        ],
        terminology: [
          { term: 'App Insights', def: 'Azure APM service (APM telemetry for apps and services)' },
          { term: 'Trace / span', def: 'Correlated unit of work; spans nest within a trace' },
          { term: 'Dependency telemetry', def: 'Record of an outbound call (SQL/HTTP/Redis) with duration' },
          { term: 'sampling', def: 'Reduce telemetry volume while retaining correlated traces' },
          { term: 'OpenTelemetry', def: 'Vendor-neutral instrumentation standard; App Insights supports OTel exporters' },
          { term: 'KQL', def: 'Query language for Log Analytics / App Insights' },
        ],
        mentalModel:
          'Passport with stamps: one trace id stamped at every hop, App Insights stitches the passport back into one journey.',
        thirtySecondAnswer:
          'Application Insights collects requests, dependencies, exceptions and logs for each service, and stitches them via W3C trace context so one user journey is one correlated trace across Web → API → SQL → queue. Auto-instrumentation covers .NET; OpenTelemetry exporters are the modern wiring. KQL is the query language: I aggregate requests by name with percentiles for latency, join to dependencies for the failing dependency, and group exceptions by problemId. Sampling (fixed or adaptive) keeps correlated traces and halves cost; custom metrics give business signals; availability tests add multi-region probes.',
        interview: [
          {
            kind: 'concept',
            question: 'How does distributed tracing work in a system of microservices, in the App Insights world?',
            answer: 'Each service propagates W3C trace context; the incoming side continues the trace as a child span, outgoing calls become dependency spans, async boundaries (queue) carry correlation properties. App Insights stitches the tree via operation_Id; the trace detail and Application Map views give the journey. Without correlation, every log line is an island — with it, you find the exact failing hop.',
            explanation: 'The core observability mechanism.',
            testing: 'Whether they can explain the mechanics, not just name it.',
            commonWrong: 'Treating distributed tracing as magic, or not knowing the traceparent mechanism.',
          },
          {
            kind: 'concept',
            question: 'What is sampling and why does correlation survive it?',
            answer: 'Sampling keeps a percentage of telemetry (fixed rate or adaptive). Because the SDK samples at the trace level — the whole operation is kept or dropped as a unit (with SDK sampling) — correlated parent/child items either all appear or none, so a retained trace is complete. Ingestion sampling drops items later, which can break correlation — a nuance worth knowing.',
            explanation: 'Cost-quality balancing in APM.',
            testing: 'Depth on sampling modes.',
            commonWrong: 'Assuming sampling loses correlation.',
          },
          {
            kind: 'concept',
            question: 'What is in the requests table vs dependencies table, and why does the join matter?',
            answer: 'Requests: server-side spans for incoming calls (per endpoint). Dependencies: outbound calls (SQL, Redis, HTTP). Joining on operation_Id or operation_ParentId tells you which upstream endpoint is suffering because of which downstream dependency — the actual root-cause join (e.g. /checkout latency caused by Redis deps).',
            explanation: 'KQL practical knowledge.',
            testing: 'Whether they work in the tables, not just the UI.',
            commonWrong: 'Confusing requests with dependencies.',
          },
          {
            kind: 'scenario',
            question: 'p95 latency on an API jumped from 120ms to 2s and users complain; you have App Insights wired. What do you do?',
            answer: 'Start with the requests table: percentile aggregation per endpoint over the affected window, then join to dependencies to see which dependency (SQL, Redis, downstream HTTP) is slow — look for timeouts/retries. Check for a deployment correlation, recent config change, autoscale events, or connection pool exhaustion visible in dependencies. Trace one of the slow operation_Ids end-to-end to inspect the exact span breakdown, then fix that dependency, not the API.',
            explanation: 'Structured latency debugging.',
            testing: 'Whether they can move from signal to span.',
            commonWrong: 'Restarting or scaling without identifying the dependency that slowed down.',
          },
          {
            kind: 'scenario',
            question: 'A customer reports errors on their account only. How do you find only their sessions?',
            answer: 'If you log a stable per-customer dimension (customDimension userId or tenantId), query requests/exceptions filtered by that dimension over the window and pull operation_Ids — then replay those traces. Cloud/role instance name, sessionId and userId in App Insights also help segmentation. Instrumenting a tenantId as a custom dimension is the design decision that makes customer-level investigation cheap.',
            explanation: 'Per-tenant debugging.',
            testing: 'Whether they know to design dimensions in.',
            commonWrong: 'Digging through generic logs, or trying to grep by customer name.',
          },
          {
            kind: 'followup',
            question: 'If I ask you to instrument a Node.js service too, what changes?',
            answer: 'The same OpenTelemetry approach: instrument with OTel Node SDK, export via the App Insights exporter with the same connection string, propagate the same W3C traceparent. Because both sides speak W3C, the trace joins across runtimes; Application Map then shows the polyglot dependency chain. Custom metrics and ILogger-style logs translate to OTel logs API.',
            explanation: 'Language-agnostic observability.',
            testing: 'Whether they think in standards rather than SDK per language.',
            commonWrong: 'Assuming App Insights is .NET-only, or wiring a second, uncorrelated telemetry stack.',
          },
        ],
        sources: [
          { label: 'Application Insights overview', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/app/app-insights-overview' },
          { label: 'Distributed tracing / correlation', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/app/correlation' },
          { label: 'Sampling in Application Insights', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/app/sampling' },
          { label: 'KQL quick reference', url: 'https://learn.microsoft.com/en-us/azure/data-explorer/kusto/query/' },
        ],
      },
    ],
  },
  {
    id: 'azure-m9',
    title: 'Deployment & IaC',
    blurb: 'Azure CLI, Bicep vs ARM vs Terraform, and GitHub Actions / Azure DevOps CI/CD with OIDC — leaner lessons, still interview-relevant.',
    lessons: [
      {
        id: 'azure-iac',
        title: 'Bicep, ARM & Terraform',
        priority: 'good',
        minutes: 10,
        summary:
          'IaC on Azure: Bicep is the Microsoft-endorsed clean DSL compiling to ARM templates; Terraform uses the AzureRM provider; both talk to the same ARM control plane. Interviews expect a stance on which one and why, plus az CLI fluency and what-if discipline.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'ARM templates are the machine code of Azure provisioning; Bicep is the readable high-level language that compiles to it; Terraform is a translator that speaks Azure, AWS and GCP from one grammar. All three end up filing the same form (ARM request) at the same counter.',
              },
              {
                type: 'p',
                text: '**Bicep**: declarative DSL, transpiles to ARM JSON, first-party, modules with scope/conditional/expression support, no state file (deployment history is state). **ARM templates**: verbose JSON, the underlying engine — rarely hand-authored now. **Terraform**: plugin/provider-based, **state file** (local or remote backend with locking — Azure Storage container is the standard), plan to preview, works across clouds. Every one of them is a client to the ARM control plane from module 1. **az cli** remains the language of scripts and one-offs.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The interview stance: Bicep for Azure-only estates (no state file, native modules, Azure-validated examples); Terraform when multi-cloud or when the org standardises on it. Neither is "wrong" — the tell is whether you understand state management (Terraform) vs declarative recompile (Bicep) and can argue for the team\'s context.',
              },
              {
                type: 'code',
                lang: 'bicep',
                code: '// main.bicep — a minimal modern Azure app shape\nparam location string = resourceGroup().location\nparam name string\n\nvar suffix = uniqueString(resourceGroup().id)\n\nresource kv \'Microsoft.KeyVault/vaults@2023-07-01\' = {\n  name: \'${name}-kv-${suffix}\'\n  location: location\n  properties: {\n    sku: { family: \'A\', name: \'standard\' }\n    tenantId: subscription().tenantId\n    enableRbacAuthorization: true\n  }\n}\n\nresource plan \'Microsoft.Web/serverfarms@2023-12-01\' = {\n  name: \'${name}-plan\'\n  location: location\n  sku: { name: \'P1v3\', capacity: 2 }\n}\n\noutput kvUri string = kv.properties.vaultUri\n\n// deploy: az deployment group create -g rg-orders-prod -f main.bicep -p name=orders',
                caption: 'Bicep: typed resources, param/var scoping, module outputs — readable JSON without the braces',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'An IaC deploy pipeline',
                props: {
                  steps: [
                    { node: 'IaC source', packet: 'git', narration: 'Bicep/Terraform in repo', detail: 'Infra is code-reviewed like app code; PRs trigger validation/lint (bicep build, terraform fmt/validate).' },
                    { node: 'Plan/what-if', packet: 'diff', narration: 'Preview the change', detail: '`az deployment group what-if` or `terraform plan` — the reviewer sees exactly what will be created/destroyed before it happens.' },
                    { node: 'Apply', packet: 'ARM', narration: 'Deployment submitted to ARM', detail: 'Same validated control plane as module 1; Bicep compiles to a template at apply, Terraform makes ARM-equivalent calls via the azurerm provider.' },
                    { node: 'State/history', narration: 'Where the truth lives', detail: 'Terraform: state in the Azure Storage backend (locking prevents two applies racing). Bicep: deployment history in ARM, no separate state file.' },
                    { node: 'Verify', narration: 'Drift detection / policy check', detail: 'Terraform plan reveals drift on next run; Azure Policy audits whether deployed resources pass organisational rules.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A pragmatic Azure-only shop: Bicep for modules (network, app, data), az cli in build scripts, what-if gate in PR, and environment folders prod/staging reusing the same modules with different params. Multi-cloud orgs: Terraform modules with AzureRM, remote state per environment, and plan-only in PRs with apply gated on approval.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Bicep ≈ AWS Cloud Development Kit-ish (though CDK is imperative code generating CloudFormation); ARM ≈ CloudFormation; Terraform is literally the same tool on both clouds (different providers).',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Bicep = DSL compiling to ARM templates.',
                  'ARM template = underlying declarative JSON engine.',
                  'Terraform state = source of truth; Azure Storage container backend with blob lease locking.',
                  'what-if / plan = preview of the change before apply.',
                  'az deployment = ARM deployment submission (one-shot or incremental mode).',
                  'Module = reusable IaC unit (Bicep module or Terraform module).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Bicep compiles to ARM; no state file, deployment history is ARM-based.',
          'Terraform uses AzureRM provider and requires a remote state backend with locking.',
          'Both compile down to the same ARM control plane calls.',
          'what-if / plan in PRs is the safety gate.',
          'az cli still wins for scripts and one-off operations.',
        ],
        terminology: [
          { term: 'Bicep', def: 'Declarative Azure DSL, compiles to ARM templates' },
          { term: 'ARM template', def: 'JSON declarative form of Azure resources (compiled to by Bicep)' },
          { term: 'Terraform state', def: 'Terraform source-of-truth; stored in a remote backend (Azure Storage)' },
          { term: 'what-if', def: 'Bicep/ARM preview of pending changes' },
          { term: 'AzureRM', def: 'Terraform provider for Azure resources' },
        ],
        mentalModel:
          'Three languages, one government counter (ARM). Bicep compiles, Terraform carries a memory (state), az cli speaks in scripts.',
        thirtySecondAnswer:
          'On Azure I default to Bicep — native modules, no state file, compiles to ARM and integrates with what-if for PR previews. Terraform when multi-cloud or when the org has it standardised; then I manage remote state in Azure Storage with blob-lease locking, plan-gates in PRs, and import/drift discipline. Both submit to the same ARM control plane from module 1, so Azure Policy and RBAC apply regardless. For scripts and one-offs, az cli.',
        interview: [
          {
            kind: 'concept',
            question: 'Bicep vs Terraform — where does each win?',
            answer: 'Bicep: Azure-only estates; no state file (deployment history is the truth), Azure-native docs and day-0 support, first-party. Terraform: multi-cloud or unified tooling across clouds, huge module ecosystem, mature state/drift workflow. Team skill and cloud strategy decide — the wrong answer is dogma either way.',
            explanation: 'Tool-choice judgement.',
            testing: 'Whether they argue from context.',
            commonWrong: 'Asserting one is always better.',
          },
          {
            kind: 'concept',
            question: 'In Terraform, what is state and why must it be remote with locking?',
            answer: 'State is Terraform\'s record of what it believes it provisioned, used to compute diffs between desired and actual. If local, only one machine has the truth. Remote (Azure Storage container) centralises it, and blob-lease locking stops two parallel applies corrupting it. State contains secrets — so it must be secured and never committed.',
            explanation: 'Terraform mechanics.',
            testing: 'Whether they understand state, not just commands.',
            commonWrong: 'Treating state as an accident of a tool, or storing it in git.',
          },
          {
            kind: 'concept',
            question: 'What does what-if/plan actually preview?',
            answer: 'Resource-level diffs: creates, deletes, modifications (with property-level detail where ARM can determine it), including no-change entries. It is your PR safety gate — a reviewer should see destruction (VM/DB deletes) explicitly, and policy (e.g. "no resource deletes in prod") is enforced around that gate.',
            explanation: 'Deployment safety.',
            testing: 'Whether they use the preview mechanism.',
            commonWrong: 'Applying directly and reading the result, or skipping preview in CI.',
          },
          {
            kind: 'scenario',
            question: 'Terraform plan shows a database resource will be destroyed. How do you respond?',
            answer: 'Do not apply. Read the diff: is it a rename (new name → forced replacement) rather than a real desired deletion? Check for in-place update alternatives (e.g. change of a mutable property) that avoid replacement. If rename is the fix, use `terraform import`/`moved` blocks rather than destroy + create. Add a policy/human approval gate for destructive changes on prod.',
            explanation: 'Real change-management thinking.',
            testing: 'Whether they recognise a rename as destroy+create.',
            commonWrong: 'Approving because "plan is usually right", without noticing a replacement.',
          },
          {
            kind: 'scenario',
            question: 'You inherit a subscription where resources were made by hand. How do you bring them under IaC?',
            answer: 'Inventory with az cli/Resource Graph, then either export: `az bicep` export from existing resources (or Terraformer/aztfexport) to bootstrap, then rewrite into clean, reviewed modules, and adopt `terraform import` or `az deployment` existing-resource detection for the remainder. Aim: infra that can be recreated from code, with manual changes locked out by policy (deny via IAM for engineers) so drift stops.',
            explanation: 'Practical brownfield migration.',
            testing: 'Whether they can take over an unmanaged estate.',
            commonWrong: 'Rewriting everything from scratch without a baseline import plan.',
          },
          {
            kind: 'followup',
            question: 'If two branches both apply a Bicep change to prod, what actually happens?',
            answer: 'The second ARM apply wins the last write (incremental mode merges; missing properties stay). So you get drift — one branch\'s expectations silently diverge. Mitigation: deployments gated on main only, what-if in PR to expose divergence, and drift detection via what-if on a schedule or Azure Policy audits.',
            explanation: 'Concurrency semantics of IaC on Azure.',
            testing: 'Whether they know Bicep has no automatic locking (Terraform does).',
            commonWrong: 'Assuming Bicep has state-based locking like Terraform.',
          },
        ],
        sources: [
          { label: 'Bicep documentation', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/overview' },
          { label: 'Bicep what-if', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deploy-what-if' },
          { label: 'Terraform on Azure', url: 'https://learn.microsoft.com/en-us/azure/developer/terraform/overview' },
        ],
      },
      {
        id: 'azure-cicd',
        title: 'GitHub Actions & Azure DevOps CI/CD',
        priority: 'good',
        minutes: 9,
        summary:
          'Continuous delivery to Azure: pipelines that build, test, and release via OIDC-authenticated federated credentials, deployment slots/environment gates, and environment-scoped identities. Repo-agnostic — GitHub Actions and Azure DevOps share the same Azure target mechanics.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'CI/CD is the factory line from commit to production: code is assembled (build), inspected (test/scan), packaged (image/artifact), then shipped with a signature (federated OIDC rather than a password) through a controlled gate (environment approval) into its final parking slot (deployment slot or AKS revision).',
              },
              {
                type: 'p',
                text: 'A pipeline has **build** (restore, test, publish artifact/image to ACR) and **deploy** (release to environment). Auth is modern: **OIDC federation** to a user-assigned managed identity — no service-principal secret. Deploy targets: App Service (slot deploy + swap, or Azure-webapps-deploy to slot), AKS (kubectl/Helm via kubeconfig-less OIDC or cluster creds), Functions (zip/site deploy), VMs (script/agent). **Environment gates**: approvals, branch protection, and separate scoped identities per environment so prod deploys only happen with prod credentials. Database migrations are usually a separate step (EF migrations, sqlpackage) run before/after the app deploy.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Deploy pipeline to App Service with slots',
                props: {
                  steps: [
                    { node: 'PR merge', packet: 'main', narration: 'Build triggered on push', detail: 'Restore, unit tests, publish, container image pushed to ACR with a tag (commit sha) — immutable artifact reference.' },
                    { node: 'OIDC auth', packet: 'token', narration: 'Pipeline gets federated token', detail: 'GitHub/Azure DevOps OIDC token trusted by a federated credential on the managed identity; no stored secret, so no rotation and no leak surface.' },
                    { node: 'Staging deploy', packet: 'staging slot', narration: 'Deploy to slot + smoke tests', detail: 'Slot-specific settings (staging DB/config) apply; e2e/test suite or canary traffic warms the version.' },
                    { node: 'Approval gate', narration: 'Environment protection rules', detail: 'Environment-based approvals and branch protection; prod-only managed identity with Contributor only on prod resource group.' },
                    { node: 'Swap & verify', packet: 'swap', narration: 'Warm-swap to production', detail: 'Instant rollback if needed; monitoring watches error rate/latency via App Insights during and after the swap.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'yaml',
                code: '# GitHub Actions with federated OIDC (no client secret)\npermissions:\n  id-token: write\n  contents: read\njobs:\n  deploy:\n    runs-on: ubuntu-latest\n    environment: production\n    steps:\n      - uses: azure/login@v2\n        with:\n          client-id: ${{ vars.AZURE_CLIENT_ID }}\n          tenant-id: ${{ vars.AZURE_TENANT_ID }}\n          allow-no-subscriptions: false\n      - uses: azure/cli@v2\n        with:\n          inlineScript: |\n            az webapp deploy -g rg-orders-prod -n orders-api \\\n              --src-path ./publish.zip --slot staging\n            az webapp deployment slot swap -n orders-api -g rg-orders-prod \\\n              --slot staging --target-name production',
                caption: 'Federated OIDC login + slot swap — the secrets-free CI you should recognise',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic setup: GitHub Actions for app pipelines, Azure DevOps for org-standard enterprise pipelines; user-assigned managed identity per environment with federated credentials; staging deploy + swap for App Service, Helm/kubectl for AKS; migrations via EF or sqlpackage with a separate gate; App Insights and Azure Monitor alerts verified post-deploy.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'GitHub Actions is GitHub itself (cloud-agnostic); Azure DevOps ≈ AWS CodePipeline/CodeBuild. OIDC federation ≈ GitHub OIDC to AWS IAM role. Deployment slots ≈ CodeDeploy blue/green or Elastic Beanstalk environment swap.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Federated credential = OIDC trust between pipeline and Entra ID (managed identity).',
                  'Environment = pipeline protection tier (approvals, branch, secrets, deploy identity).',
                  'Deployment slot = App Service parallel build target with warm swap for zero-downtime.',
                  'Pipeline artifact = immutable build output (zip, container image).',
                  'Migration step = schema/data deploy (EF migrations, sqlpackage) before app rollout.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'OIDC federation removes stored pipeline secrets — the modern default.',
          'Environment-scoped federated identities: prod deploys only happen from the prod environment.',
          'Deployment slots keep zero-downtime deploys; environments/gates provide approvals.',
          'Migrations (EF/sqlpackage) are a separate step around the app deploy.',
          'Post-deploy monitoring verification is part of the release, not an afterthought.',
        ],
        terminology: [
          { term: 'Federated credential', def: 'OIDC trust between an external IdP (GitHub/Azure DevOps) and Entra identity' },
          { term: 'Environment', def: 'Pipeline deploy tier with approvals, branch rules and scoped secret/identity' },
          { term: 'Slot swap', def: 'Warm app-service deployment rotation with instant rollback' },
          { term: 'Artifact', def: 'Immutable build output used by the deploy step' },
        ],
        mentalModel:
          'Factory line: build → test → package with a signed manifest (OIDC) → staged parking slot → approved handover.',
        thirtySecondAnswer:
          'A pipeline builds and tests, publishes an artifact or image to ACR, then deploys via federated OIDC to a user-assigned managed identity — no stored secrets anywhere. For App Service I deploy to a staging slot (slot-specific settings, smoke tests) and warm-swap to production, with environment approvals and a prod-scoped identity so accidental prod deploys are impossible. AKS gets Helm or kubectl with workload identity; Functions get zip deploy. Migrations run as a separate step, and post-deploy verification via App Insights and Azure Monitor alerts completes the release.',
        interview: [
          {
            kind: 'concept',
            question: 'Why use OIDC federation instead of a service principal secret in a pipeline?',
            answer: 'No stored secret means nothing to rotate, leak, or share across repos — the pipeline presents a short-lived OIDC token the federated credential on a managed identity trusts, scoped to repo/environment/branch. Secrets are also non-revocable mid-flight; OIDC tokens expire in minutes. This is Microsoft\'s recommended pattern for both GitHub Actions and Azure DevOps.',
            explanation: 'The modern pipeline auth pattern.',
            testing: 'Whether they reach for secrets-free credentials.',
            commonWrong: 'Describing service principal secrets with rotation as the best available option.',
          },
          {
            kind: 'concept',
            question: 'What do deployment slots actually buy you versus plain redeploys?',
            answer: 'Zero-downtime swap with warm-up, instant rollback, slot-specific secrets/config, and the option to run smoke/e2e tests against the staging slot before it goes live — plus safe staged exposure via swap-with-preview for gradual traffic.',
            explanation: 'Slots are the PaaS answer to blue/green.',
            testing: 'Whether they use the slot workflow.',
            commonWrong: 'Treating slots as merely "a second environment" without the swap/warm-up value.',
          },
          {
            kind: 'concept',
            question: 'How do you safely sequence DB schema migrations and app deploys?',
            answer: 'Backwards-compatible changes first: additive migrations (new columns/tables, not destructive), deploy app, verify, then follow with a destructive migration in a later release, or split into expand/migrate/contract. Never block the app on data migration that cannot complete quickly, and make migrations idempotent where possible.',
            explanation: 'Real schema-deploy sequencing.',
            testing: 'Whether they think backwards compatibility, not just ordering.',
            commonWrong: 'Running a destructive migration alongside the new code with no graceful window.',
          },
          {
            kind: 'scenario',
            question: 'A pipeline failed because it tried to deploy a container image whose tag does not exist in ACR. What went wrong and how do you prevent it?',
            answer: 'Build and deploy split across jobs/runs, but the tag reference drifted (e.g. latest vs SHA tag). Prevent by passing the exact image digest/tag produced by the build step as a pipeline output, tagging by commit SHA (never mutable `latest`), and verifying the image exists in ACR before deploying; or use an attested, signed artifact reference.',
            explanation: 'Artifact traceability.',
            testing: 'Practical pipeline correctness.',
            commonWrong: 'Using mutable "latest" tags or hardcoding a tag.',
          },
          {
            kind: 'scenario',
            question: 'You need a 5-minute canary on the staging slot before it goes live, and a manual approval step. How?',
            answer: 'Use environment protection rules (required approval) plus a deployment job targeting the staging slot; after swap-with-preview / manual smoke or scripted canary, complete the swap. Alternatively use Azure Deployment Slots "swap with preview" so pre-swap you can verify the new bits against a small fraction of traffic before the real swap.',
            explanation: 'Safe rollout mechanics.',
            testing: 'Release-gating fluency.',
            commonWrong: 'Skipping approval because the pipeline "should be safe".',
          },
          {
            kind: 'followup',
            question: 'If I require that no one can deploy outside the pipeline, what do you change?',
            answer: 'Revoke standing Contributor on Azure resources for engineers, restrict deployment identities (federated credentials tied to main/environment), add Azure Policy/Audit for changes made outside expected actor pipelines, use Activity Log alerts for resources changed by humans, and lock prod RG/subscription with management locks (ReadOnly) except through pipeline.',
            explanation: 'Governance of deployments.',
            testing: 'Whether they connect pipeline and RBAC/policy.',
            commonWrong: 'Relying on convention without removing engineer permissions.',
          },
        ],
        sources: [
          { label: 'GitHub Actions OIDC to Azure', url: 'https://learn.microsoft.com/en-us/azure/developer/github/connect-from-azure' },
          { label: 'Azure DevOps release', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/release/' },
          { label: 'App Service slots with CI/CD', url: 'https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots' },
        ],
      },
    ],
  },
  {
    id: 'azure-m10',
    title: 'Reliability & Architecture',
    blurb: 'Front Door, autoscaling, HA/DR patterns, cost levers and a production architecture you can draw on a whiteboard — tying the whole track together.',
    lessons: [
      {
        id: 'azure-frontdoor',
        title: 'Front Door & Global Load Balancing',
        priority: 'must',
        minutes: 11,
        summary:
          'Azure Front Door is the global L7 entry: anycast edge with TLS termination, CDN caching, health-probe-driven multi-region failover and WAF. It is the layer that makes multi-region designs one URL for users.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Front Door is a global hotel concierge with branches everywhere: whichever branch a guest walks into, the concierge routes them to the currently-healthiest hotel (region), hands them a welcome pack at the door (edge TLS + cached static content), and screens suspicious guests before they enter (WAF).',
              },
              {
                type: 'p',
                text: '**Key concepts**: anycast public IP (user connects to nearby edge), **origins/origin groups** (your backends across regions), **routing rules** (path/host → origin group), **health probes** (per-origin, drive failover), **edge caching** (cacheable static/dynamic with rules), **WAF** at edge, **TLS termination at edge** (or end-to-end to origins). Compared to the regional layer: Front Door is global L7 (App Gateway is regional L7, LB is regional L4 — see networking module). Front Door also fronts private origins via Private Link (Premium tier), hiding public exposure of backends.',
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Front Door is the only Azure service that can give one global endpoint plus automatic cross-region failover at HTTP level; a regional App Gateway or LB cannot. If the interview is "design for global users and survive a region loss", Front Door is the first box you draw. Also the CDN caching story: static assets and even dynamic content with cache rules get served at edge, taking load off origins.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Global request through Front Door',
                props: {
                  steps: [
                    { node: 'User (Asia)', packet: 'HTTPS', narration: 'Connects to anycast edge', detail: 'DNS/anycast routes to the nearby Front Door PoP, not to your origins — first byte served from local edge.' },
                    { node: 'Edge PoP', packet: 'TLS', narration: 'TLS terminated, WAF applied, cache consulted', detail: 'Certificate at edge; WAF rules; cacheable assets (and cache-eligible dynamic with rules) served here without touching the origin.' },
                    { node: 'Routing rules', narration: 'Path/host → origin group', detail: 'e.g. /api → app origin group, static → CDN cache; origin group has priority-based origins (primary region first, secondary fallback).' },
                    { node: 'Health probes', packet: 'probe', narration: 'Failover decision', detail: 'Per-origin probes with thresholds; an unhealthy primary is deprioritised automatically — cross-region failover in seconds to a minute.' },
                    { node: 'Origin (App Gateway)', packet: 'HTTPS', narration: 'Delivery to the regional layer', detail: 'Front Door → App Gateway (regional WAF/path) → App Service/AKS, with Private Link origin option hiding backends from the internet.' },
                  ],
                },
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Global routing picks',
                  options: ['Front Door', 'App Gateway', 'Traffic Manager', 'Standard LB'],
                  scenarios: [
                    { scenario: 'Users in EU and APAC get sub-100ms responses with automatic failover to a second region when the first dies.', correct: 0, explanation: 'Front Door: anycast edge + health-probe failover across origin groups — the only option here that is global L7 with automatic cross-region routing.', wrong: { 1: 'App Gateway is regional — no cross-region awareness or edge presence.', 2: 'Traffic Manager is DNS-based global routing (L3-ish): works for failover but cannot terminate TLS, cache, or run WAF at edge — and DNS TTLs slow failover.', 3: 'Standard LB is regional L4 — no global scope.' } },
                    { scenario: 'You must do path-based routing and WAF within one region for a web app, no global need.', correct: 1, explanation: 'App Gateway v2: regional L7 with TLS termination, path/host rules, WAF, autoscaling — the right regional layer.', wrong: { 0: 'Front Door adds cost and is built for global; a regional-only need is served more directly by App Gateway.', 2: 'Traffic Manager does not inspect paths or run WAF.', 3: 'L4 balancer has no path routing or WAF.' } },
                    { scenario: 'Two backend IPs for a non-HTTP internal service (e.g. custom TCP app) need load balancing inside a VNet.', correct: 3, explanation: 'Internal Standard LB: regional L4, private VIP, pass-through for TCP — exactly the non-HTTP internal case.', wrong: { 0: 'Front Door is HTTP/S only.', 2: 'Traffic Manager is DNS-based, not for private TCP traffic.', 1: 'App Gateway is L7/HTTP only.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic chain: Front Door (with WAF, edge cache for assets) → per-region App Gateway (regional WAF, path routing) → App Service/Container Apps/AKS backends in two regions, with Front Door origin group prioritising the primary. Static assets cached at edge; dynamic cache rules off by default. Private Link fronting to hide backends in Premium. Front Door rules engine does header/redirect manipulation (e.g. enforce www, security headers).',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Front Door ≈ CloudFront (edge, TLS, CDN) + Route 53 (global endpoint) + part of Global Accelerator (anycast) with rules-based routing ≈ EventBridge-style rules; App Gateway ≈ ALB; Traffic Manager ≈ Route 53 simple/failover records.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Front Door = global L7 anycast CDN + WAF + failover layer.',
                  'Origin / origin group = backend (and its failover set) per region.',
                  'Routing rule = path/host → origin group mapping.',
                  'Health probe = per-origin liveness for failover decisions.',
                  'Traffic Manager = DNS-based global routing (no edge TLS/cache).',
                  'Rules engine = Front Door header/redirect/cache manipulation layer.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Front Door = global L7 anycast: edge TLS, CDN caching, WAF, health-based cross-region failover.',
          'Chain: Front Door → App Gateway (regional L7/WAF) → regional backends.',
          'Traffic Manager is DNS-based (no edge), LB is regional L4, App Gateway regional L7.',
          'Private Link origin (Premium) hides backends from the public internet.',
          'Failover speed depends on probe interval and DNS/anycast — expect seconds to a minute, not instant.',
        ],
        terminology: [
          { term: 'Front Door', def: 'Global L7 anycast CDN+WAF+failover service' },
          { term: 'Origin group', def: 'Set of regional backends Front Door routes to with failover priorities' },
          { term: 'Anycast', def: 'Same IP announced from many edge locations; nearest edge serves' },
          { term: 'Traffic Manager', def: 'DNS-based global traffic routing (no edge TLS/WAF/cache)' },
          { term: 'Rules engine', def: 'Front Door feature for header/redirect/cache manipulation' },
        ],
        mentalModel:
          'Global concierge: nearby branch serves at the door (edge TLS/cache/WAF) and routes to the healthiest regional hotel.',
        thirtySecondAnswer:
          'Front Door is the global layer: anycast edge terminates TLS, applies WAF, serves cacheable content, and routes by path/host rules to origin groups with health-probe-driven failover across regions — the only Azure service that gives one URL plus automatic regional failover. I stack it above a per-region App Gateway (regional WAF/path) and backends in each region; Premium lets me front private origins via Private Link. Compared to Traffic Manager (DNS-based, no edge) or regional LB/App Gateway, Front Door is the global HTTP answer.',
        interview: [
          {
            kind: 'concept',
            question: 'Front Door vs App Gateway vs Traffic Manager vs Load Balancer — when is each the right layer?',
            answer: 'Front Door: global L7, edge TLS/cache, anycast, cross-region failover. App Gateway: regional L7 (TLS termination, path routing, WAF). Traffic Manager: DNS-based global routing without edge TLS/cache/WAF (works for endpoints Front Door cannot front, e.g. non-HTTP). Load Balancer: regional L4 for TCP/UDP. Often combined: Front Door → App Gateway → backends.',
            explanation: 'The flagship layering question.',
            testing: 'Whether they can place each on its correct layer.',
            commonWrong: 'Substituting App Gateway for Front Door on a global design, or Traffic Manager where edge TLS/WAF is required.',
          },
          {
            kind: 'concept',
            question: 'How does Front Door know to fail over, and how fast is it, really?',
            answer: 'Per-origin health probes (interval configurable down to ~30s, threshold of failures); when the primary fails probes, the origin group favours the next priority origin. Failover is fast but not instant — expect seconds to about a minute depending on probe settings, and cached content may briefly serve. Pair with per-region monitoring so you also know from inside.',
            explanation: 'Realistic latency expectations.',
            testing: 'Whether they distinguish design intent from actual timings.',
            commonWrong: 'Claiming instant failover.',
          },
          {
            kind: 'concept',
            question: 'What does edge caching in Front Door give you, and what must you be careful about?',
            answer: 'Reduced origin load and latency for cacheable responses (static assets, cacheable dynamic content via rules). Care: cache keys/TTLs, invalidation on deploy (purge cache or version assets with content-hash filenames), auth/security implications of caching personalized responses, and double-cache interference with an outer CDN.',
            explanation: 'CDN nuances interviewers like.',
            testing: 'Whether they understand cache invalidation risk.',
            commonWrong: 'Blindly enabling "cache everything" on dynamic endpoints.',
          },
          {
            kind: 'concept',
            question: 'How does Front Door WAF differ from App Gateway WAF?',
            answer: 'Front Door WAF runs at the global edge (blocked before hitting origins, protects against volumetric/exploitative abuse globally); App Gateway WAF runs regionally (protects the backend in that region, deeper regional controls). Both support OWASP CRS rules and custom rules — many designs run both (edge WAF as first line, regional WAF as second).',
            explanation: 'WAF layering.',
            testing: 'Whether they can place security controls at the right layer.',
            commonWrong: 'Thinking one WAF replaces the other.',
          },
          {
            kind: 'scenario',
            question: 'You have a multi-region web app in two Azure regions. Draw the chain from a user in India hitting the site.',
            answer: 'User → anycast edge (Front Door) → TLS/WAF/cache at edge → routing rule → App Gateway in the healthier region (regional WAF, path routing) → App Service/Container Apps/AKS pods in that region. Static assets from edge cache, dynamic to origin. Backends hidden behind Private Link origins (Premium) or firewalled. Cross-region failover automatic on probe failure; data still single-region unless the DR design (module 1/Front Door pairing) replicates it.',
            explanation: 'Full global architecture design.',
            testing: 'Layer-by-layer reasoning, not just naming Front Door.',
            commonWrong: 'Mixing in a CDN between Front Door and origins without cache rules, or leaving App Gateway out and losing regional path routing.',
          },
          {
            kind: 'followup',
            question: 'If I want to enforce a single region failover only when primary is unavailable (manual control), what changes?',
            answer: 'Traffic Manager with a priority profile and manual endpoint state, or Front Door origin priority with probing disabled / one origin only — or keep Front Door but disable automated failover so you can validate/decide before switching, accepting slower MTTR. Choose by tolerance vs control trade-off.',
            explanation: 'Failover policy nuance.',
            testing: 'Whether they can dial automation.',
            commonWrong: 'Treating automatic failover as the only mode.',
          },
        ],
        sources: [
          { label: 'Front Door overview', url: 'https://learn.microsoft.com/en-us/azure/frontdoor/front-door-overview' },
          { label: 'Front Door routing methods', url: 'https://learn.microsoft.com/en-us/azure/frontdoor/routing-methods' },
          { label: 'Front Door with Private Link origins', url: 'https://learn.microsoft.com/en-us/azure/frontdoor/private-link' },
        ],
      },
      {
        id: 'azure-scaling-ha',
        title: 'Autoscaling & HA Patterns',
        priority: 'must',
        minutes: 14,
        summary:
          'Autoscaling on Azure: App Service autoscale rules, Functions scale controller, AKS HPA + cluster autoscaler + KEDA — all reactive to demand. HA means zone-redundant SKUs inside a region; DR means a plan in the paired region (see the regions lesson). The interview test: what to scale, by what signal, and what failure each choice actually survives.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Autoscaling is a restaurant: when the dining room is full you bring in more waiters (scale out); when it empties, you send some home (scale in). HA is having a second kitchen in the building (zone) so a fuse blow does not close the restaurant; DR is a partner restaurant across town that can serve your menu if the whole street closes.',
              },
              {
                type: 'p',
                text: 'Scaling options by service: **App Service** autoscale rules (CPU/memory/HTTP queue/schedule, scale out instances on metric, scale in with cool-down), serverless **Functions/Container Apps** scale on triggers (incl. to zero), **AKS** HPA (pods on CPU/memory/custom metrics) + cluster autoscaler (nodes) + KEDA (event sources like queue depth). HA inside a region = **zone redundancy** (App Service with ≥2 instances, zone-redundant AKS/SQL/CMKs — see regions lesson). **DR across regions** = geo-replication / paired region with RTO/RPO targets: active-passive (standby in paired region, warm or cold), active-active (both serve, data partitioned or replicated), or backup-based restore (cheapest, slowest).',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Scale-in is trickier than scale-out',
                text: 'Removing an instance while it is mid-request loses requests (App Service), or evicts pods (AKS, mitigated by PDB). Design scale-in: minimum instance counts, slow cool-downs (15–20 min), connection draining, and for AKS PodDisruptionBudgets plus pre-scaled capacity at scale-in. Scale-out latency matters too: pre-warm before predictable peaks (schedule-based autoscale), not after the queue overflows.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Scaling across services',
                props: {
                  steps: [
                    { node: 'Traffic surges', packet: '5x', narration: 'Demand rises', detail: 'Same principle on every service: a signal (metric/queue depth/event rate) exceeds a threshold.' },
                    { node: 'App Service', packet: 'instances', narration: 'Instances +1 to limit', detail: 'Autoscale rule with CPU/HTTP-queue threshold, cool-down windows to avoid flap; schedule-based pre-warm for known peaks.' },
                    { node: 'AKS', packet: 'HPA', narration: 'Pods +N via HPA; nodes via cluster autoscaler', detail: 'HPA scales pods within node capacity; cluster autoscaler adds nodes when pods stay Pending; KEDA scales on queue/event metrics.' },
                    { node: 'Functions/CA', packet: 'scale', narration: 'Scale controller reacts to trigger', detail: 'Backlog/concurrency-driven; can shrink to zero when idle, paying cold-start on next burst.' },
                    { node: 'Traffic drops', narration: 'Scale-in with cool-down + draining', detail: 'Minimum floors to keep warm capacity, PDBs on AKS, connection draining — the scale-in is where designs actually fail.' },
                  ],
                },
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Resilience picks',
                props: {
                  title: 'Which design fits?',
                  options: ['Zone-redundant (in-region)', 'Active-passive DR (paired region)', 'Active-active (multi-region)', 'Backup-based DR'],
                  scenarios: [
                    { scenario: 'E-commerce site must survive a datacenter loss with no downtime; no cross-region latency needed.', correct: 0, explanation: 'Zone-redundant SKUs (SQL ZRS/GZRS, AKS across zones, App Service ≥2 instances zones) give in-region datacenter-loss survival with minimal latency cost.', wrong: { 1: 'DR in paired region is for whole-region loss — overshot for a datacenter event, adds complexity and cost.', 2: 'Active-active serves two regions; the scenario is a single datacenter failure, not a regional one.', 3: 'Backups restore after the fact — downtime, not "no downtime".' } },
                    { scenario: 'Financial data must survive a whole-region outage with an RPO of minutes and near-automatic failover.', correct: 1, explanation: 'Active-passive DR into the paired region with geo-replication (auto-failover SQL, GRS storage) plus redeploy runbook — the classic DR design with explicit RTO/RPO (module 1 concept).', wrong: { 0: 'Zone-redundancy does not survive a region loss.', 2: 'Active-active is a higher tier than the scenario needs (cost/complexity) unless writes must be continuous in both regions.', 3: 'Backup-based restore has hours of RPO, not minutes, and longer RTO.' } },
                    { scenario: 'A daily-report batch that is not critical if a region goes down for a day.', correct: 3, explanation: 'Backup-based DR (or even none + re-run) is proportionate — matching cost to criticality is the interview answer they want, not always the most expensive option.', wrong: { 0: 'Zone redundancy would keep the region alive but for a non-critical batch is wasted spend.', 1: 'Geo-replication and standby for a batch job is disproportionate.', 2: 'Active-active for a daily batch is a severe over-engineering.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Realistic prod design: App Service P2v3 with 2 instances min across zones, autoscale to 10 on HTTP queue length; AKS with cluster autoscaler 3–10 nodes, HPA on the API deployments, KEDA on a Service Bus queue; Functions queue consumers with scale-to-zero. DR plan: paired-region deployment via the same Bicep, geo-replicated SQL auto-failover groups, GZRS storage, and a documented RTO/RPO (e.g. RTO 30 min, RPO 5 min), tested twice a year. Cost levers merged in: reservations on steady instances, spot pools for batch, right-sizing via App Advisor.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'App Service autoscale ≈ ASG with scaling policies; Functions scale controller ≈ Lambda concurrency; HPA + cluster autoscaler ≈ Kubernetes standard tools (EKS/KEDA on AWS too). Zone-redundant SKUs ≈ multi-AZ deployments; GZRS/GRS ≈ CRR; active-passive DR ≈ pilot light/warm standby patterns.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Autoscale rule = threshold + direction + cool-down for scale-in/out.',
                  'HPA / cluster autoscaler = pod-level vs node-level scaling in AKS.',
                  'KEDA = event-source-driven autoscaler (queues, topics, metrics).',
                  'Zone redundancy = intra-region HA (module 1 concept).',
                  'Active-passive DR = warm/cold standby in paired region with RTO/RPO targets.',
                  'Business continuity target = RTO (time to restore) and RPO (data loss tolerated).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Scale on the right signal: CPU/memory for compute-bound, queue depth/HTTP-queue for backlog, schedule for known peaks.',
          'Scale-in is the hard part: cool-downs, minimum counts, draining, PDBs.',
          'HA in-region (zone-redundancy) is different from DR in the paired region — don\'\'t conflate.',
          'Active-passive vs active-active vs backup-based: pick by RTO/RPO and cost.',
          'Cost levers: reservations, spot for interruptible work, scale-to-zero for spiky work.',
        ],
        terminology: [
          { term: 'Autoscale rule', def: 'Metric-based scale-out/in policy (App Service, VMSS)' },
          { term: 'HPA', def: 'Kubernetes horizontal pod autoscaler' },
          { term: 'KEDA', def: 'Event-driven autoscaler (queues, topics, metrics) built into Container Apps' },
          { term: 'Active-passive DR', def: 'Standby region ready for failover with an RTO/RPO target' },
          { term: 'Cool-down', def: 'Time after a scale action before allowing another (prevents flap)' },
          { term: 'PDB', def: 'PodDisruptionBudget — Kubernetes guard on concurrent evictions' },
        ],
        mentalModel:
          'Restaurant: scale waiters by demand (autoscale), keep a spare kitchen (zone redundancy), partner across town (DR).',
        thirtySecondAnswer:
          'Autoscaling choices per service: App Service autoscale rules on CPU/HTTP-queue with cool-down and scheduled pre-warm; Functions/Container Apps scale on triggers to zero; AKS combines HPA for pods, cluster autoscaler for nodes and KEDA for event sources. HA is in-region zone-redundant SKUs; DR is a paired-region plan built on RTO/RPO targets — active-passive with geo-replication, active-active for continuous availability, or backup-based restore when the workload is not critical. Scale-in needs cool-downs, minimums, draining and PDBs; cost levers are reservations, right-sizing, and spot for interruptible work.',
        interview: [
          {
            kind: 'concept',
            question: 'What signal do you scale on for each of app/API, queue consumer, and a batch service?',
            answer: 'App/API: CPU/memory or HTTP-queue length; better, custom metrics like request time if available. Queue consumer: queue depth/arrival rate (KEDA trigger, or Functions scale controller). Batch service: schedule-based pre-warm, or per-job scaling (spot/Container Apps job). Pick the signal that reflects work-to-do, not just compute load — a CPU rule on an IO-bound service scales too late.',
            explanation: 'Autoscale signal design.',
            testing: 'Whether they match signal to workload.',
            commonWrong: 'Defaulting to CPU everywhere.',
          },
          {
            kind: 'concept',
            question: 'Why is scale-in harder than scale-out, and what guards do you set?',
            answer: 'Scale-in removes live capacity mid-request — lost requests on App Service or evicted pods on AKS. Guards: cool-down windows (15–20 min), minimum instance floors, connection draining/PDBs, avoiding aggressive thresholds, schedule-based pre-warm for known peaks, and monitoring flap (too many scale events) as a bug signal.',
            explanation: 'The often-forgotten half of autoscaling.',
            testing: 'Operational depth.',
            commonWrong: 'Treating scale-in as a symmetric operation to scale-out.',
          },
          {
            kind: 'concept',
            question: 'Zone-redundancy vs DR — what exactly does each survive?',
            answer: 'Zone-redundancy survives datacenter/zone loss inside one region (same metro, low latency). DR survives region loss, via paired-region replication and failover runbook. They are different layers of the failure onion; you often use both (zone-redundant primary + DR plan), see the regions lesson for the unit model.',
            explanation: 'Layer separation.',
            testing: 'Whether they link to the fundamentals lesson rather than conflating.',
            commonWrong: 'Calling zone-redundancy "DR", or DR "just more zones".',
          },
          {
            kind: 'scenario',
            question: 'Your traffic doubles every Monday 9–11am. How do you handle it without over-provisioning?',
            answer: 'Schedule-based autoscale pre-warming (increase capacity ahead of 9am, cool back at 11am) plus metric-based rules to catch surprises; Functions/Container Apps scale-to-zero would be ideal if the workload is bursty but stateful compute needs warm capacity. Also cost-manage idle capacity with reservations on the baseline and autoscale for peaks; cache heavily on hot endpoints to keep the peak narrower.',
            explanation: 'Predictive vs reactive scaling.',
            testing: 'Whether they combine schedules and metrics sensibly.',
            commonWrong: 'Reactive-only scaling that arrives after the queue overflows.',
          },
          {
            kind: 'scenario',
            question: 'A regional outage hit; your app ran in one region with zone-redundancy. What happened and what did your DR plan save?',
            answer: 'Zone-redundancy was irrelevant — the whole region failed. DR kicked in: paired-region failover (geo-replicated SQL auto-failover or restore, GRS storage, Bicep redeploy to paired region), RTO measured from detection to serving. What you still lose: in-region-only data (any service not geo-replicated), and DNS/edge routing changes (Front Door origin switch). Post-incident review: which resources were not geo-replicated, and whether RTO/RPO were met.',
            explanation: 'Real incident post-mortem.',
            testing: 'Whether they can narrate a realistic regional outage response.',
            commonWrong: 'Believing zone-redundancy covers a regional failure, or promising no data loss.',
          },
          {
            kind: 'followup',
            question: 'If the app must serve users in two geographical areas with data residency constraints, how do you design?',
            answer: 'Data residency forces separate data stores per geography — design becomes multi-tenant-by-geography: Front Door routes by region to per-region stacks (each with its own data store and DR in a suitable geography), identity federated across tenants, and data-locality rules enforced at the service layer. Latency improves because traffic is localised; cross-region consistency is not achievable across the residency boundary.',
            explanation: 'Residency-aware architecture.',
            testing: 'Whether they know residency constrains replication.',
            commonWrong: 'Assuming geo-replication between arbitrary regions satisfies residency.',
          },
        ],
        sources: [
          { label: 'App Service scaling', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/autoscale/autoscale-overview' },
          { label: 'AKS scaling options', url: 'https://learn.microsoft.com/en-us/azure/aks/concepts-scale' },
          { label: 'Azure reliability (HA/DR)', url: 'https://learn.microsoft.com/en-us/azure/architecture/framework/resiliency/overview' },
          { label: 'Cost Management overview', url: 'https://learn.microsoft.com/en-us/azure/cost-management-billing/cost-management/overview-cost-mgt' },
        ],
      },
      {
        id: 'azure-arch-patterns',
        title: 'Production Patterns & Cost',
        priority: 'good',
        minutes: 12,
        summary:
          'A reference production architecture that strings the whole track together — Front Door, App Service/Functions, Service Bus, Cosmos/SQL, Redis, Key Vault, Monitor — plus the cost levers that keep the bill explainable.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A production architecture is a recipe: each ingredient (service) chosen for a reason, layered so failures localise and costs stay explainable. This lesson is the full recipe — the interview answer to "design a production system on Azure, end to end".',
              },
              {
                type: 'p',
                text: 'Reference pattern for a .NET SaaS API: **Front Door**(WAF/caching) → **App Service or Container Apps** (2+ instances, slots) → **Service Bus** for async work → **Functions** queue consumers → **Azure SQL/Cosmos** data tier with zone redundancy → **Redis** for hot reads → **Key Vault** secrets → **ACR** images → **App Insights/Log Analytics** observability → **Bicep** deploy from CI/CD with OIDC. Each layer answers a design question the whole track drilled: compute choice, private networking, messaging semantics, monitoring, identity, DR.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'A production SaaS architecture',
                props: {
                  root: {
                    name: '🌐 Front Door (WAF, edge cache)',
                    note: 'Global entry, TLS termination, WAF, edge-cached assets. One URL across regions; per-region App Gateways when regional WAF/path routing is needed.',
                    children: [
                      { name: 'App Service / Container Apps (2+ inst, slots)', note: 'API tier. Slots for zero-downtime deploy; autoscale rules on HTTP queue; managed identity for all downstream auth.' },
                      { name: 'Service Bus (topic/queues, sessions)', note: 'Command/event backbone. Idempotent consumers, DLQ monitored by alert, sessions for per-key ordering.' },
                      { name: 'Functions (queue/blob triggers)', note: 'Async workers. Scale controller reacts to backlog; Durable Functions for multi-step workflows.' },
                      { name: 'Data tier',
                        note: 'Azure SQL/Cosmos with zone redundancy; Redis for hot reads; Storage (blob) for files.',
                        children: [
                          { name: 'Azure SQL / Cosmos', note: 'Partition key/index design per access pattern; Entra-only auth; private endpoints.' },
                          { name: 'Redis (Premium)', note: 'Cache-aside with jittered TTL, single-flight locking, volatile-* eviction.' },
                          { name: 'Key Vault + ACR', note: 'Secrets (RBAC, soft delete) and container images with MI-based pull.' },
                        ] },
                      { name: 'Observability & Ops', note: 'App Insights traces + Log Analytics; metric alerts on 5xx/latency/DLQ; Bicep what-if gate; OIDC CI/CD.' },
                    ],
                  },
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The value is not drawing boxes — it is being able to answer "why" for each: why slots (zero-downtime), why service bus (async decoupling + DLQ), why Redis (DB offload), why managed identity (no secrets), why Cosmos maybe (partition/scale-out need). An interviewer probes the weakest "why" in your diagram.',
              },
              {
                type: 'table',
                headers: ['Cost lever', 'What it does', 'Typical saving'],
                rows: [
                  ['Reservations / Savings Plans', 'Commit to 1-3yr on steady compute', 'Up to ~60% on eligible VMs/App Plans'],
                  ['Right-sizing via Azure Advisor', 'Shrink oversized SKUs', '20–50% on over-provisioned tiers'],
                  ['Scale-to-zero for spiky work', 'Functions / Container Apps idle=free', 'Eliminates idle-hours cost'],
                  ['Spot for interruptible jobs', 'Deep discount, evictable nodes/pools', 'Up to ~90% on batch/AI workloads'],
                  ['Autoscale with cool-downs', 'No idle capacity during valleys', 'Matches spend to demand'],
                  ['Storage tiering + lifecycle', 'Archive rarely-read data', 'Hot→Archive saves most of per-GB'],
                  ['Sampling + Log routing', 'Cap App Insights/Log Analytics ingest', 'Prevents runaway monitoring cost'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Cost ownership in practice: monthly Azure Cost Management report per tag, cost alerts at thresholds, a monthly right-sizing review, and cost-aware design reviews for new features (e.g. "does this need a dedicated App Gateway or does Front Door cover it?"). The best engineers can explain the bill and defend each line item when finance asks.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'AWS mapping',
                text: 'Every service here has an AWS twin described across modules; the pattern itself (global LB → regional app tier → async messaging → managed data → secrets → observability → IaC/CI) is cloud-agnostic — which is exactly why it is a strong interview answer.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Architecture sanity picks',
                props: {
                  title: 'What would you change?',
                  options: ['Add Front Door', 'Add Redis', 'Add Service Bus', 'Swap to Cosmos DB'],
                  scenarios: [
                    { scenario: 'Your single-region API is getting global users with 400ms+ latency in Asia; no regional failover need yet.', correct: 0, explanation: 'Front Door: global edge presence, TLS/WAF/cache at edge and future failover capability — cheapest first step before multi-region compute.', wrong: { 2: 'Service Bus decouples work but does not bring users closer.', 1: 'Redis speeds data retrieval inside the region; does nothing for global routing latency.', 3: 'Cosmos is a data-tier choice, not a network latency fix for global users.' } },
                    { scenario: 'Dashboard endpoint hits SQL 40 times per user session for the same rarely-changing data; DB CPU is spiking.', correct: 1, explanation: 'Redis cache-aside collapses repeated reads — the textbook DB-offload fix, cheaper than scaling SQL and lower latency than a second read replica.', wrong: { 0: 'Front Door edge caching helps for static/cacheable responses, not for authenticated dynamic dashboards (and can leak personalised data).', 2: 'Service Bus is for async work; this is a read-latency problem.', 3: 'Cosmos redesign is a larger change; caching solves it with far less risk.' } },
                    { scenario: 'A slow external invoice API (3s occasionally timing out) makes your request handlers hang and timeout to users.', correct: 2, explanation: 'Move the slow external work behind Service Bus: API enqueues, a Function/worker processes, user gets an immediate 202. Standard async decoupling for unreliable downstreams.', wrong: { 0: 'Front Door does not fix a downstream dependency.', 1: 'Caching does not help if the call result changes and is inherently slow.', 3: 'Cosmos is not the tool for a slow external call; the problem is decoupling, not storage.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Decouple = messaging between request path and slow work.',
                  'Async response = 202 Accepted + later callback/webhook, not synchronised response.',
                  'Data-tier offload = caching hot reads (Redis/CDN) to save DB capacity.',
                  'Cost attribution = tags, Cost Management groups reporting per workload.',
                  'Design review = pre-build cost/complexity check on a new service choice.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'One production pattern covers most SaaS: Front Door → app tier → messaging → data → cache → identity → observability.',
          'Be able to justify each box with a "why" an interviewer can probe.',
          'Cost levers: reservations, right-sizing, scale-to-zero, spot, storage tiering, sampling.',
          'Async decoupling (queue + 202) is the standard fix for slow/unreliable downstream calls.',
          'Caching vs messaging are different fixes — recognise which problem you actually have.',
        ],
        terminology: [
          { term: 'Async response', def: 'Return 202 + queue the work; client polls or receives a callback' },
          { term: 'Right-sizing', def: 'Adjusting SKU/capacity to actual utilisation' },
          { term: 'Reservations', def: 'Commit pricing on predictable workloads' },
          { term: 'Spot', def: 'Deep-discount, evictable compute for interruptible work' },
          { term: 'Cost Management', def: 'Azure cost tracking, budgets, and reporting' },
        ],
        mentalModel:
          'Recipe with reasons: every ingredient earns its place by an explicit design question.',
        thirtySecondAnswer:
          'My reference architecture: Front Door for global TLS/WAF/caching, an app tier on App Service or Container Apps with slots and autoscale, Service Bus topics/queues for async work consumed by Functions, data in Azure SQL or Cosmos with zone redundancy, Redis cache-aside in front of hot reads, Key Vault with managed identity for every secret, App Insights for distributed tracing, all deployed by Bicep from OIDC-authenticated CI/CD. Every box earns its place with a specific why — and when someone probes, I can show the trade-off that chose it and the cost lever that makes it affordable.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through your reference production architecture for a .NET SaaS API, and defend each choice.',
            answer: 'Front Door (global TLS/WAF) → App Service/Container Apps (slots, autoscale) with managed identity → Service Bus for async work with idempotent consumers and DLQ alerting → Functions as workers → Azure SQL/Cosmos with zone redundancy and private endpoints → Redis for hot reads (cache-aside, jittered TTL) → Key Vault for secrets (RBAC) → App Insights traces + metric alerts → Bicep + OIDC CI/CD. Each choice answers a specific failure/scale/security need, not fashion.',
            explanation: 'The integrative design question.',
            testing: 'Whether the whole track coheres in one answer.',
            commonWrong: 'Listing services without the reasons; missing the identity or observability layer.',
          },
          {
            kind: 'concept',
            question: 'Where do you choose between doing work synchronously versus via a queue?',
            answer: 'Synchronous when the user must have the result (or it is fast and reliable). Queue when: the work is slow (> ~2–3s), the downstream is unreliable, throughput spikes, or the work can be deferred/retried. Always give an async response contract (202 + status endpoint or callback) and idempotent consumer. The design smell is a request handler whose latency is set by an external API.',
            explanation: 'Design judgement.',
            testing: 'Sync-vs-async boundary.',
            commonWrong: 'Queuing trivial fast work, or keeping slow calls on the request path.',
          },
          {
            kind: 'concept',
            question: 'How would you reduce this architecture\'s monthly bill by 30% without hurting SLOs?',
            answer: 'Right-size per Advisor (SKUs and instance counts), merge under-utilised App Service plans, reservations/savings plans on the steady baseline, spot pools for batch/ML, scale-to-zero for spiky Functions/Container Apps, storage lifecycle to Cool/Archive for old data, sampling and per-category routing in App Insights/Log Analytics, and Front Door cache rules to cut origin egress. Validate per lever with cost data and no SLO regression.',
            explanation: 'Cost-engineering fluency.',
            testing: 'Whether levers are grounded in billing mechanics.',
            commonWrong: 'Only mentioning reservations.',
          },
          {
            kind: 'scenario',
            question: 'You inherit this exact architecture and p99 latency is 2.5s. Where do you look first?',
            answer: 'Start from App Insights traces: identify the dominating span (SQL? Redis miss? External HTTP? Queue wait?). If SQL: check queries plans, indexes, connection pool. If Redis misses: cache key design, TTL, eviction policy. If external: move behind queue with async response. If the app tier is CPU-saturated: autoscale rules may be too conservative. Traces localize precisely — no guessing across the stack.',
            explanation: 'Latency debugging in one architecture.',
            testing: 'Systematic diagnosis.',
            commonWrong: 'Adding capacity without finding the dominant span.',
          },
          {
            kind: 'scenario',
            question: 'Product asks for a file upload with image processing, but the external image service is 3s and sometimes times out. Design the flow.',
            answer: 'Blob upload (direct from client, ideally via SAS short-lived) → Event Grid on blob created → Function that reads the image from blob and calls the image service with retries and a DLQ for repeated failures; API returns 202 with a status endpoint the client can poll, or SignalR/webhook when done. Result saved back to blob with a known naming scheme or metadata. No HTTP handler waits on the external service.',
            explanation: 'Realistic async flow.',
            testing: 'Whether they can assemble the pattern.',
            commonWrong: 'Synchronous upload handler that blocks on the external image call.',
          },
          {
            kind: 'followup',
            question: 'If I told you the customer must be able to self-host this exact architecture on-prem, what changes?',
            answer: 'Azure-managed services (Front Door, Cosmos, Functions, Key Vault) do not travel. Redesign toward portable primitives: containers, Kubernetes (AKS on-prem equivalent), Postgres/SQL Server, RabbitMQ/Service Bus on-prem equivalent, HashiCorp Vault, self-hosted observability stack. The honest answer: you would pick a containerised subset of the architecture that is cloud-agnostic, plus a documented delta for cloud-only services.',
            explanation: 'Portability realism.',
            testing: 'Whether they know which choices are cloud-lock-in.',
            commonWrong: 'Claiming Bicep makes everything portable, or hand-waving managed-service replacement.',
          },
        ],
        sources: [
          { label: 'Azure Architecture Center', url: 'https://learn.microsoft.com/en-us/azure/architecture/browse/' },
          { label: 'Well-Architected Framework', url: 'https://learn.microsoft.com/en-us/azure/well-architected/' },
          { label: 'Cost Management best practices', url: 'https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/cost-mgt-best-practices' },
        ],
      },
    ],
  },
]
