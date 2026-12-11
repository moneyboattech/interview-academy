import type { Module } from '@/types'

export const dataModules: Module[] = [
  {
    id: 'data-m1',
    title: 'Data Engineering Fundamentals',
    blurb: 'OLTP vs OLAP, warehouse vs lake vs lakehouse, ETL vs ELT, batch vs streaming — the vocabulary every DE interview opens with.',
    lessons: [
      {
        id: 'data-oltp-olap',
        title: 'OLTP vs OLAP Workloads',
        priority: 'must',
        minutes: 12,
        summary:
          'OLTP is a filing clerk answering thousands of small questions per second; OLAP is an analyst reading every filing cabinet at once. Same data, opposite access patterns — opposite storage designs.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A restaurant till (OLTP) does thousands of 1-second transactions: add one order, charge one card. The head office analyst (OLAP) reads every receipt from the last year to find patterns. If you used the till room for analysis, service would stop; if you stored receipts in a way optimised only for analysis, you could not take orders. Different jobs, different designs.',
              },
              {
                type: 'table',
                headers: ['Dimension', 'OLTP', 'OLAP'],
                rows: [
                  ['Purpose', 'Run the business (transactions)', 'Analyse the business (decisions)'],
                  ['Read pattern', 'Point reads by key, few rows', 'Aggregate scans over millions of rows'],
                  ['Write pattern', 'Many small inserts/updates, concurrent', 'Bulk loads, append-mostly'],
                  ['Normalisation', 'Highly normalised (3NF) to avoid anomalies', 'Denormalised (star schema) for readable joins'],
                  ['Latency', 'Milliseconds', 'Seconds to minutes'],
                  ['Consistency', 'ACID per transaction', 'Eventual/batch freshness is fine'],
                  ['Typical store', 'Postgres, MySQL, SQL Server, Cosmos DB', 'Snowflake, BigQuery, Redshift, Synapse'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'One database cannot serve both well. A B-tree index tuned for point lookups is nearly useless for scanning 2 billion rows; a columnar scan engine lacks the row-level locking and write amplification control OLTP needs. This mismatch — plus uncontrolled analyst queries hammering production — is the original reason data warehouses exist.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'App request', packet: 'UPDATE order SET status', narration: 'OLTP: mutate one row', detail: 'Row-level locking, ACID commit, sub-10ms. Many such ops per second across thousands of concurrent users.' },
                    { node: 'OLTP DB (row store)', packet: 'WAL/binlog', narration: 'Changes captured from the log', detail: 'Log-based CDC reads committed changes without loading the production DB.' },
                    { node: 'CDC / pipeline', packet: 'events batch', narration: 'Loaded into the analytical store', detail: 'ELT pattern: land raw, transform in the warehouse.' },
                    { node: 'OLAP warehouse', packet: 'SELECT ... GROUP BY', narration: 'Columnar scans, aggregates', detail: 'Column pruned, only needed columns read; billions of rows per query.' },
                    { node: 'Dashboards & models', narration: 'Business decisions', detail: 'Freshness is minutes-to-hours — acceptable for analysis, fatal for order status.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Why the engines differ internally',
            blocks: [
              {
                type: 'steps',
                title: 'Reading one order status (OLTP path)',
                steps: [
                  { title: 'Index seek', detail: 'B-tree on order_id jumps 3–4 levels to the exact row. Cost is O(log n) — reads one page.' },
                  { title: 'Row fetch', detail: 'The page holds all columns of that row contiguously; one memory/disk read returns everything the API needs.' },
                  { title: 'Transaction & lock', detail: 'The change is written to the log, row locked until commit; concurrent orders on other rows proceed unaffected.' },
                ],
              },
              {
                type: 'steps',
                title: 'Computing revenue by month (OLAP path)',
                steps: [
                  { title: 'Column pruning', detail: 'Columnar layout means reading only `amount` and `order_date` — a 100-column table scans 2 columns. This is where most of the win lives.' },
                  { title: 'Zone-map/predicate pruning', detail: 'Min/max statistics per file/segment skip data blocks that cannot match the filter — e.g. Snowflake micro-partitions, BigQuery blocks, Redshift zone maps.' },
                  { title: 'Vectorised scan + aggregate', detail: 'Values are processed in batches (vectors), CPU-cache-friendly, often compressed so decompression is cheaper than raw reads.' },
                  { title: 'Parallel reduce', detail: 'Every node computes a partial SUM, one final merge. No locks — the snapshot is a consistent point-in-time copy.' },
                ],
              },
              {
                type: 'qa',
                question: 'Can an OLAP warehouse answer "what is the status of order 12345" instantly?',
                answer: 'Usually well but not optimally: it can scan a pruned partition, but without a row-oriented key index the point-read is more expensive than in an OLTP engine — which is why apps keep reading from the OLTP store, not the warehouse.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical e-commerce stack: orders live in Postgres (OLTP); Debezium CDC streams the `orders` tables into a lake; a nightly/incremental job models them in Snowflake (OLAP); dashboards read Snowflake, never Postgres. The classic failure is someone pointing Looker at the Postgres replica "just for one report" — six months later the replica is 40 TB and lagging.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which store should serve this?',
                  options: ['OLTP database', 'OLAP warehouse', 'Both via CDC', 'Data lake only'],
                  scenarios: [
                    { scenario: 'Checkout must read a customer’s saved card and decrement stock within 50ms.', correct: 0, explanation: 'Transactional point reads with ACID semantics — the OLTP engine’s home turf.', wrong: { 1: 'Warehouse point reads are seconds-scale and there is no transactional write path.', 2: 'CDC makes analysis possible, it does not make the warehouse serve transactional reads.', 3: 'A lake of files has no ACID or point-index story.' } },
                    { scenario: 'Finance needs 14 months of revenue by region, refreshed daily at 6am.', correct: 1, explanation: 'Large historical aggregate scans on a schedule — exactly what a columnar warehouse is built for.', wrong: { 0: 'A full-history GROUP BY on OLTP would degrade the production system for real customers.', 3: 'Raw files without an engine means every query re-parses Parquet by hand — a warehouse adds the query layer.' } },
                    { scenario: 'Data scientists want to explore every raw event, including events with no schema yet.', correct: 3, explanation: 'Schema-on-read exploration of raw heterogeneous data is the lake’s job — before modelling in the warehouse.', wrong: { 1: 'A warehouse demands schema and contracts; unknown-shape events cannot land cleanly.', 0: 'OLTP stores are the wrong shape entirely for event dumps.' } },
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
                  'OLTP = online transaction processing; OLAP = online analytical processing.',
                  'HTAP = hybrid transaction/analytical processing — one engine claiming both (e.g. TiDB, Snowflake Unistore).',
                  'Row store vs column store — the physical layout that drives both workload families.',
                  'Zone map / micro-partition — per-block min/max metadata enabling scan pruning.',
                  'ACID = atomicity, consistency, isolation, durability — the OLTP contract.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'OLTP optimises for many small concurrent transactions; OLAP for large scans over history.',
          'Physical layout is the root cause: row-oriented per-record access vs column-oriented aggregate scans.',
          'Star schemas in OLAP sacrifice write efficiency for readable, fast analytical joins.',
          'Never point analysts or BI at the production OLTP store — CDC pipelines exist to prevent that.',
          'HTAP systems exist but are niche; the default architecture remains OLTP + pipeline + OLAP.',
        ],
        terminology: [
          { term: 'OLTP', def: 'Online transaction processing — many small ACID transactions, millisecond latency' },
          { term: 'OLAP', def: 'Online analytical processing — large aggregate scans over historical data' },
          { term: 'Columnar storage', def: 'Column values stored contiguously for cheap scanning and pruning' },
          { term: 'CDC', def: 'Change data capture — streaming committed DB changes from the transaction log' },
          { term: 'HTAP', def: 'Hybrid transaction/analytical platform attempting both workloads in one system' },
        ],
        mentalModel: 'Two buildings, same company: the shop floor (OLTP) and the archive room (OLAP). Never let the analysts into the shop.',
        thirtySecondAnswer:
          'OLTP is the transactional system of record: row-oriented, normalised, millisecond point reads and ACID writes. OLAP is the analytical system: columnar, denormalised, built to scan history for aggregates. The physical layouts explain everything — a B-tree index is worthless for scanning 2 billion rows, and a columnar scan engine can’t protect concurrent 1-row updates the way OLTP locking does. So we keep transactions in Postgres, capture changes with CDC, and land them in Snowflake or BigQuery for analysis. Any answer proposing analysts query production directly is the classic red flag.',
        interview: [
          {
            kind: 'concept',
            question: 'Why can’t one storage engine serve OLTP and OLAP well?',
            answer: 'The access patterns are opposites. OLTP needs row-contiguous storage, key indexes, row locks, and fast small commits. OLAP needs column pruning, compression, zone-map skipping, and full-table parallel scans. Each physical design actively hurts the other workload — B-trees blow up write throughput for bulk loads, and row storage makes an aggregate read 100x more bytes than columnar.',
            explanation: 'This is the root-cause version of the question, not a table-recall version.',
            testing: 'Whether you can reason from physical layout to workload fit.',
            commonWrong: 'Reciting the comparison table without explaining the storage-layout cause.',
          },
          {
            kind: 'concept',
            question: 'What is CDC and why is it the standard bridge between OLTP and OLAP?',
            answer: 'CDC reads committed changes from the database transaction log (e.g. Debezium reading Postgres WAL or MySQL binlog) and streams them downstream. It avoids hammering production with SELECT polls, gets deletes and updates (which naive timestamp-diff loads miss), and keeps the analytical copy near-real-time.',
            explanation: 'Links the two workloads to the standard integration pattern.',
            testing: 'Whether you know how data actually leaves an OLTP store.',
            commonWrong: 'Polling with `WHERE updated_at > last_run` — misses hard deletes and races with in-flight transactions.',
          },
          {
            kind: 'concept',
            question: 'What does ACID give OLTP that a warehouse snapshot does not?',
            answer: 'ACID guarantees per-transaction atomic commit, consistent constraints, isolated concurrent writes, and durability. A warehouse reads at snapshot isolation for queries but does not accept many concurrent small writes with constraints — it is append/bulk-load oriented with eventual pipeline freshness.',
            explanation: 'Distinguishes consistency guarantees from analytical freshness.',
            testing: 'Precision on isolation and consistency semantics.',
            commonWrong: 'Saying warehouses are "not consistent" — they are consistent at snapshot level; what they lack is the OLTP write contract.',
          },
          {
            kind: 'scenario',
            question: 'Product wants a live feature: show each user their top 5 purchased items. Where does the data come from?',
            answer: 'From OLTP (or a serving store derived from OLTP), not the warehouse. If ranking needs aggregation over history, precompute per-user aggregates in a serving store (Redis/dedicated store) updated by CDC or streaming, keeping p99 latency in milliseconds. The warehouse is batch-fresh and its point-read latency is wrong for a user-facing API.',
            explanation: 'Tests workload-fit reasoning over tool reflexes.',
            testing: 'Whether you default to the warehouse for everything.',
            commonWrong: 'Querying Snowflake per page load — second-scale latency and cost per call.',
          },
          {
            kind: 'scenario',
            question: 'Analysts keep firing heavy ad-hoc queries against the production database replica. Replication lag is climbing to 40 minutes. Options?',
            answer: 'Get analysis off the replica entirely: replicate to a warehouse or lakehouse and serve ad-hoc there (this is the real fix). Short-term mitigations: statement timeout / workload management on the replica, read-only user, query tagging, kill long scans. Never "optimise the replica hardware" — the workload simply belongs elsewhere.',
            explanation: 'Recognises the workload mismatch rather than tuning around it.',
            testing: 'Operational judgement and the OLTP/OLAP boundary.',
            commonWrong: 'Proposing bigger replica hardware or aggressive indexing to make analysis cheaper.',
          },
          {
            kind: 'followup',
            question: 'If we move to a lakehouse with ACID (Delta/Iceberg), does the OLTP/OLAP distinction disappear?',
            answer: 'No — the workloads remain distinct even if one platform can do both weakly. Lakehouse ACID is snapshot-based table-level concurrency, not row-locking transactional throughput; it still cannot absorb thousands of concurrent small updates the way Postgres does. You typically still run OLTP separately and stream into the lakehouse.',
            explanation: 'Nuance on what "ACID" means in different engines.',
            testing: 'Depth beyond buzzword-level knowledge of lakehouses.',
            commonWrong: 'Claiming Delta Lake makes a lake a transactional OLTP database.',
          },
        ],
        sources: [
          { label: 'PostgreSQL docs — transactions', url: 'https://www.postgresql.org/docs/current/tutorial-transactions.html' },
          { label: 'Snowflake — micro-partitions', url: 'https://docs.snowflake.com/en/user-guide/tables-clustering-micro-partitions' },
        ],
      },
      {
        id: 'data-warehouse-lake-lakehouse',
        title: 'Warehouse vs Data Lake vs Lakehouse',
        priority: 'must',
        minutes: 14,
        summary:
          'A warehouse is a library with a card catalog (schema first, expensive, curated); a lake is a shipping container yard (everything goes in, schema on read); a lakehouse puts a card catalog and librarian on top of the container yard so you get both.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Warehouse = library: books are catalogued before shelving, borrowing is easy, but every donation must be reviewed first. Lake = container yard: any container lands anywhere, cheap and fast, but finding things and keeping them safe is on you. Lakehouse = the yard with a proper catalog and a checkout desk bolted on — the medallion architecture plus ACID table formats is exactly that.',
              },
              {
                type: 'table',
                headers: ['', 'Data Warehouse', 'Data Lake', 'Lakehouse'],
                rows: [
                  ['Data types', 'Structured, relational', 'Any: CSV, JSON, images, logs, events', 'Any, but tabled via open formats'],
                  ['Schema', 'Schema-on-write', 'Schema-on-read', 'Schema-on-write at the table layer (Iceberg/Delta)'],
                  ['Cost', 'Highest per TB stored', 'Cheapest (object storage)', 'Near-lake cost, warehouse-like features'],
                  ['Engine', 'Proprietary (Snowflake, BigQuery)', 'Spark, Presto/Trino, anything', 'Same open engines + ACID'],
                  ['Best at', 'BI, governed reporting', 'Raw staging, ML, unbounded exploration', 'Unified: BI + ML on one copy'],
                  ['Weakness', 'Cost & rigid schema', 'No ACID, "data swamp" risk', 'Operational maturity of table formats'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Each model arose from a real failure. Warehouses failed at unstructured data and 1000x data growth cost. Lakes failed at reliability — no transactions, no schema enforcement, corrupted tables nobody could query. The lakehouse exists to fix the lake’s failure (ACID + schema via Delta/Iceberg/Hudi) while keeping its cost profile.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What actually makes each one work',
            blocks: [
              {
                type: 'steps',
                title: 'Warehouse internals (e.g. Snowflake-style)',
                steps: [
                  { title: 'Load through the schema gate', detail: 'Data must conform to typed columns; COPY with validation rejects bad rows. This gate is why downstream queries are trustworthy.' },
                  { title: 'Storage layer writes micro-partitions', detail: 'Compressed columnar blocks with min/max zone maps (Snowflake) or columnar chunks (BigQuery). Storage is decoupled from compute in all modern warehouses.' },
                  { title: 'Query engine prunes and scans', detail: 'Predicate pushdown uses zone maps and clustering metadata to scan only relevant partitions/columns.' },
                  { title: 'Compute warehouse (virtual cluster) runs it', detail: 'In Snowflake, virtual warehouses are independent compute clusters billed per second — one team’s 4XL query does not slow another team’s XS one.' },
                ],
              },
              {
                type: 'steps',
                title: 'Lake internals and where it breaks',
                steps: [
                  { title: 'Land files into object storage', detail: 'S3/ADLS/GCS directories by convention: `/raw/source/table/date=.../part-0001.parquet`. The "schema" is your directory layout and file naming.' },
                  { title: 'Engines read files directly', detail: 'Spark/Trino list the paths, prune by partition, read Parquet. No central catalogue owns the truth — until one (Glue, Unity, HMS) is added.' },
                  { title: 'Failure mode: concurrent overwrite', detail: 'Two jobs writing the same partition means last-writer-wins corruption: files from job A and B interleave, a partial write is visible to readers. Object storage has no transactions.' },
                  { title: 'Failure mode: the swamp', detail: 'No schema enforcement means CSV with drift, duplicate datasets, dead partitions and no lineage — nobody daurs delete, nobody trusts it.' },
                ],
              },
              {
                type: 'steps',
                title: 'Lakehouse fixes (Delta Lake / Iceberg)',
                steps: [
                  { title: 'Table format as metadata layer', detail: 'A transaction log (Delta `_delta_log`, Iceberg snapshot metadata) maps table → set of files atomically. Writers commit by adding a log entry; readers see either the old file set or the new one, never a mix.' },
                  { title: 'Schema enforcement & evolution', detail: 'Types and required columns are declared per table (schema-on-write at table level); adding a column is a metadata operation, not a rewrite.' },
                  { title: 'Warehouse-grade features on files', detail: 'Time travel, snapshot isolation, MVCC concurrent writers, incremental reads, Z-order/clustered files, compaction (OPTIMIZE / rewrite_data_files).' },
                ],
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '📊 Lakehouse platform',
                    note: 'One object-storage estate, one catalogue, multiple consumers — BI and ML read the same tabled data.',
                    children: [
                      { name: 'Bronze (raw)', note: 'Landed as-received: append-only, minimal parsing, partitioned by ingestion date. Replayable source of truth. Bad data is quarantined here, never silently dropped.',
                        children: [
                          { name: 'Silver (cleaned & conformed)', note: 'Typed, deduplicated, joins applied, CDC merged. Schema-enforced Delta/Iceberg tables. This layer owns data contracts with producing systems.' },
                          { name: 'Gold (business-level)', note: 'Star schemas, aggregates, feature tables, metrics consumed by BI and ML. Dimensional modelling lives here.' },
                        ] },
                      { name: 'Governance layer', note: 'Catalogue (Unity Catalog / Glue / HMS), lineage, access control, PII tagging. Sits over all zones so bronze discovery does not mean ungoverned raw access.' },
                      { name: 'Compute engines', note: 'Spark, Trino, warehouse engines (Databricks SQL, Snowflake reading external tables). Decoupled from storage — swap engines without moving data.' },
                    ],
                  },
                },
              },
              {
                type: 'qa',
                question: 'Do you still need a warehouse if you have a lakehouse?',
                answer: 'Not necessarily for BI — Databricks SQL, Trino or Snowflake-over-iceberg-external-tables cover it. But extremely regulated or latency-critical BI sometimes still runs on a dedicated warehouse; the honest answer is "depends on governance and workload, not fashion".',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Pick the platform layer',
                  options: ['Warehouse', 'Lake only', 'Lakehouse (Delta/Iceberg)', 'OLTP store'],
                  scenarios: [
                    { scenario: 'Mobile app events arrive with new fields every release; DS wants raw access, finance wants daily revenue dashboards.', correct: 2, explanation: 'Mixed consumers (ML + BI) over evolving semi-structured data on cheap storage — the lakehouse’s exact design brief.', wrong: { 0: 'Warehouse would force full schema-on-write for events with no stable shape and cost more at TB scale.', 1: 'Raw lake alone has no ACID or BI-grade SQL performance guarantee.', 3: 'The OLTP store isn’t an analytical platform; app events at scale don’t belong in Postgres.' } },
                    { scenario: 'Regulated financial reporting: strict schema, audited numbers, thousands of concurrent dashboard users.', correct: 0, explanation: 'Governed schema-on-write, mature access control and concurrent BI serving is classic warehouse territory (Snowflake/BigQuery).', wrong: { 2: 'Defensible in 2024+ with Unity/Gravitino-style governance, but if the org already runs a warehouse with the audit estate, moving is cost/risk with little gain.', 1: 'No ACID or governance on a raw lake — not acceptable for audited reporting.', 3: 'Wrong workload entirely.' } },
                    { scenario: 'One-off dataset: 3 TB of vendor CSV dumps to explore once, never queried again.', correct: 1, explanation: 'Cheapest possible landing zone; paying warehouse modelling and storage for one exploration wastes money.', wrong: { 0: 'Overkill — schema gates and warehouse storage for a single-use dataset.', 2: 'Setting up ACID tables and a catalogue for a never-again dataset is ceremony with no payoff.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Where companies actually land: keep the OLTP estate; land everything in the lake/lakehouse with medallion zones; either retire the warehouse (Databricks-only shops) or keep Snowflake/BigQuery as the serving layer reading governed silver/gold tables for BI. The 2024-era default architecture is lakehouse for engineering + warehouse as the serving/tuning layer, connected by open table formats — not either/or.',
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
                  'Medallion architecture: bronze (raw) → silver (cleaned) → gold (business).',
                  'Table format: Delta Lake, Iceberg or Hudi — the log/metadata layer giving files ACID and schema.',
                  'Zone map / clustering metadata: min-max stats enabling partition/pruning.',
                  'Data swamp: a lake without governance, schema enforcement or lineage.',
                  'Time travel: reading a past snapshot via the table format log.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Warehouse = schema-on-write, governed, costly; lake = schema-on-read, cheap, chaos-prone.',
          'Lakes fail at concurrency and trust — object storage has no transactions; two overwriting jobs corrupt a table.',
          'Lakehouse = open table format (Delta/Iceberg/Hudi) on object storage: ACID, schema enforcement, time travel.',
          'Medallion zones (bronze/silver/gold) are process contracts, not folders to be decorated.',
          'Modern warehouses already separate storage and compute — the differentiator is open formats and cost, not "coupling".',
        ],
        terminology: [
          { term: 'Data lake', def: 'Object-store repository holding raw data in native formats' },
          { term: 'Lakehouse', def: 'Lake architecture with warehouse features via table formats like Delta/Iceberg' },
          { term: 'Table format', def: 'Metadata/transaction-log protocol (Delta, Iceberg, Hudi) over files' },
          { term: 'Medallion', def: 'Bronze→silver→gold layered refinement pattern on the lake' },
          { term: 'Schema-on-read / write', def: 'Where structure is enforced: at ingest (warehouse) vs at query (lake)' },
          { term: 'Data swamp', def: 'Unmanaged lake with drift, duplicates and no trusted lineage' },
        ],
        mentalModel: 'Library (warehouse), container yard (lake), yard with a catalog desk (lakehouse). Ask which layer of process the data needs, not which buzzword sounds modern.',
        thirtySecondAnswer:
          'A warehouse imposes schema-on-write with strong governance and columnar query performance, at the highest storage cost. A data lake is object storage with schema-on-read — it takes any format cheaply, but without ACID a concurrent overwrite corrupts tables and drift turns it into a swamp. A lakehouse adds a table format like Delta or Iceberg on top of the lake: a transaction log gives you atomic commits, schema enforcement, time travel and incremental reads at near-lake cost. My default is medallion zones on the lakehouse, keeping a warehouse as the governed serving layer only where regulated BI or concurrency-heavy dashboards justify it.',
        interview: [
          {
            kind: 'concept',
            question: 'What specific problems does Delta Lake or Iceberg solve that a raw Parquet lake cannot?',
            answer: 'Atomic multi-file commits (readers never see half-written tables), schema enforcement and evolution, snapshot isolation for concurrent writers, time travel for debugging and audit, and incremental reads via change/version metadata. Without the format, writes are uncoordinated file drops and "table" is just a directory convention.',
            explanation: 'The answer hinges on atomicity and consistent views, not "fancy features".',
            testing: 'Whether you know what a table format actually is.',
            commonWrong: 'Listing features without naming the failure they fix — e.g. never mentioning last-writer-wins corruption.',
          },
          {
            kind: 'concept',
            question: 'If Snowflake already separates storage and compute, why do lakehouses claim that as an advantage?',
            answer: 'Because Snowflake’s storage is proprietary and its compute speaks SnowQL inside its platform. Lakehouse separation is open: object-storage files in Delta/Iceberg readable by Spark, Trino, Flink, or even Snowflake external tables — engines are swappable and data never leaves your format. The advantage is freedom, not the decoupling itself.',
            explanation: 'Separates the genuinely different claims.',
            testing: 'Architectural precision over marketing recall.',
            commonWrong: 'Saying warehouses "have coupled storage and compute" — that has not been true of Snowflake/BigQuery for years.',
          },
          {
            kind: 'concept',
            question: 'What is the medallion architecture for, beyond folder naming?',
            answer: 'It encodes contracts per zone: bronze is append-only as-received (replayable, quarantine for bad data), silver is typed/deduped/conformed with enforced schema, gold is business-modelled for consumption. Consumers attach expectations per layer, and a bug in silver never silently corrupts gold because each layer is a separate versioned table set with lineage.',
            explanation: 'Tests whether they understand the zones as engineering discipline.',
            testing: 'Process understanding of layered refinement.',
            commonWrong: 'Describing zones as "bronze = bronze files", or skipping the quarantine/replay purpose.',
          },
          {
            kind: 'scenario',
            question: 'A startup with 3 data engineers, 40 dashboards and 2 product DBs is choosing its platform. What do you recommend and why?',
            answer: 'Default to the simplest governed option: a managed warehouse (Snowflake/BigQuery) fed by a simple ELT tool and dbt. At that scale, lakehouse overhead (table formats, catalogue ops, spark clusters) buys little; the warehouse handles all 40 dashboards and schema. Revisit when ML/raw workloads or 10TB+ growth change the cost/function calculus.',
            explanation: 'Right-sizing beats resume-driven architecture.',
            testing: 'Pragmatic architectural judgement.',
            commonWrong: 'Designing a Databricks/Iceberg/unity-catalog estate for a 3-person team.',
          },
          {
            kind: 'scenario',
            question: 'Two streaming jobs write to the same lake table concurrently and users sometimes read mixed versions. Diagnose and fix.',
            answer: 'The table is unmanaged Parquet files: last-writer-wins with no snapshot isolation. Fix by adopting an ACID table format (Delta with writeSerializable, or Iceberg with optimistic concurrency and snapshot commits). With Delta, enable concurrent overwrite semantics; with Iceberg, commits become atomic metadata swaps.',
            explanation: 'The specific failure mode of schema-on-read at scale.',
            testing: 'Recognition of the exact lake failure and the correct structural fix.',
            commonWrong: 'Adding a file lock/retry hack rather than fixing the missing transaction layer.',
          },
          {
            kind: 'followup',
            question: 'How do time travel and vacuum interact in a lakehouse table?',
            answer: 'Readers can query any retained snapshot; VACUUM (Delta) / expireSnapshots+removeOrphanFiles (Iceberg) physically delete data files older than retention, so time-travel windows are bounded. Set retention before vacuuming or you destroy the ability to recover from a bad write.',
            explanation: 'Operational nuance beyond "time travel is cool".',
            testing: 'Day-to-day operational knowledge of table formats.',
            commonWrong: 'Assuming time travel is free forever, or vacuuming aggressively and losing the recovery window.',
          },
        ],
        sources: [
          { label: 'Delta Lake docs', url: 'https://docs.delta.io/latest/index.html' },
          { label: 'Apache Iceberg docs', url: 'https://iceberg.apache.org/docs/latest/' },
          { label: 'Snowflake — key architecture', url: 'https://docs.snowflake.com/en/user-guide/intro-key-concepts' },
        ],
      },
      {
        id: 'data-etl-elt',
        title: 'ETL vs ELT, Batch vs Streaming',
        priority: 'must',
        minutes: 13,
        summary:
          'ETL transforms in a separate tool before loading; ELT loads raw and lets the warehouse do the transform — ELT won because modern warehouses are powerful and raw loading is cheap. Batch vs streaming is about latency tolerance, not tool preference.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'ETL = a restaurant chef transforms every ingredient in a prep room before plating. ELT = farm-to-table: raw ingredients arrive in the dining room and the kitchen inside it (the warehouse) does the prep. Same ingredients, different place of work, dramatically different cost/flexibility trade-offs.',
              },
              {
                type: 'table',
                headers: ['', 'ETL', 'ELT'],
                rows: [
                  ['Transform step', 'Middle-tier engine (Spark, SSIS) before loading', 'Inside warehouse/dbt after loading'],
                  ['Warehouse load', 'Clean, typed, conformed data', 'Raw or lightly-parsed data'],
                  ['Compute cost', 'Separate cluster (Spark etc.)', 'Warehouse compute'],
                  ['Debugging', 'Transform errors stop the load', 'Raw copy available for replay in warehouse'],
                  ['Best when', 'Pre-warehouse dest (API, streaming, SaaS), heavy ML feature work', 'Warehouse-first modern stacks (dbt is the poster child)'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The modern default is "EL, then T". Raw land first: you get replayability, late requirements survive, and you never lose data by transforming it badly in a pipeline before anyone saw it. Transform only when a downstream contract demands it (streaming joins in Flink, ML feature pipelines, SaaS API sync).',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Source (Postgres/SaaS)', packet: 'CDC events', narration: 'Raw change stream', detail: 'Log-based CDC or API extract; no transformation yet.' },
                    { node: 'Landing (bronze)', packet: 'raw copy', narration: 'Land as-received', detail: 'Append-only, partitioned by ingestion time; the replayable source of truth.' },
                    { node: 'Transform', packet: 'silver', narration: 'Clean/conform in-warehouse (ELT)', detail: 'dbt models: type-cast, dedupe, join, apply contracts. Failures leave bronze untouched.' },
                    { node: 'Serve (gold)', packet: 'marts', narration: 'Business models for consumers', detail: 'BI, ML features, metrics. Each change in silver triggers incremental gold rebuild.' },
                    { node: 'Serving store', packet: 'feature/materialised', narration: 'Optional serving copy', detail: 'Only if the consumer cannot query the warehouse directly (low-latency app, Redis/feature store).' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Batch vs streaming: the real axes',
            blocks: [
              {
                type: 'table',
                headers: ['', 'Batch', 'Streaming'],
                rows: [
                  ['Latency', 'Minutes to hours', 'Milliseconds to seconds'],
                  ['Data size per unit of work', 'Whole datasets, reprocessed', 'Per-event or micro-batch'],
                  ['Cost model', 'Cheap per GB (burst compute)', 'Always-on compute, higher fixed cost'],
                  ['Correctness', 'Simple: one batch is one snapshot', 'Hard: exactly-once, event-time, late data'],
                  ['Backfill', 'Natural', 'Painful (dual-path or unified engine)'],
                  ['When to choose', 'Reporting, modelling, feature prep', 'Alerting, fraud, personalisation, ops monitoring'],
                ],
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'Micro-batch in between',
                text: 'Structured Streaming’s default is micro-batch — Spark treats a stream as tiny batches every N seconds, giving batch-style correctness with seconds of latency. Flink is true event-at-a-time. "Batch vs streaming" is really continuous low latency vs cost-efficient periodic; micro-batch is the pragmatic middle, and the Lambda architecture (two parallel paths merged) is mostly obsolete because it does exactly what unified engines (Spark, Flink, Kafka Streams with RocksDB state) now do in one codebase.',
              },
              {
                type: 'qa',
                question: 'When is streaming actually justified over a nightly batch?',
                answer: 'Only when the value of the event decays within minutes-hours: fraud within seconds, alerting within minutes, personalisation within a session. If a daily snapshot answers the business question, streaming is cost without value — say that in the interview.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Typical production stack: Fivetran/Airbyte ELs 30+ SaaS sources into bronze; dbt does silver/gold in Snowflake; Airflow orchestrates. A separate Kafka+Flink path handles fraud and operational alerting. Data scientists land modelling inputs in the lakehouse. The "one platform for this" instinct is usually wrong — different latency and trust requirements genuinely want different paths, and a Lambda-free dual-path is normal in 2024.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which pattern fits?',
                  options: ['ELT batch', 'ETL to serving store', 'Streaming', 'Micro-batch'],
                  scenarios: [
                    { scenario: 'Finance needs daily revenue by 7am; dashboards refresh on schedule.', correct: 0, explanation: 'Scheduled batch ELT is the default: cheap, debuggable, fully testable in dbt.', wrong: { 2: 'Streaming compute costs 24/7 to deliver at 6am a number only refreshed daily — value decay does not justify it.', 3: 'Micro-batch (seconds) buys nothing here when a 6-hour cadence is fine.' } },
                    { scenario: 'Card-present transactions must be declined within 200ms if flagged.', correct: 2, explanation: 'Sub-second decisioning requires a true streaming path with stateful processing (Flink/Kafka Streams) — not a batch replay.', wrong: { 0: 'A batch job cannot gate an API call that must respond in milliseconds.', 3: 'Even Spark micro-batch is seconds-scale, not the 200ms decision window.' } },
                    { scenario: 'Feature store refresh for ML model serving: 5-minute staleness acceptable, features computed over 7-day windows on clickstream.', correct: 3, explanation: 'Structured Streaming micro-batch recomputes 7-day sliding aggregates every few minutes — batch code, stream inputs, tolerable staleness.', wrong: { 2: 'True streaming state (Flink) would also work but pays complexity for nothing at 5-min tolerance.', 0: 'A nightly batch leaves up to 24h staleness — outside the requirement.' } },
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
                  'ELT = extract, load, then transform in the destination (modern default).',
                  'Lambda architecture: separate batch and speed layers merged on read — mostly superseded by unified engines.',
                  'Kappa architecture: single streaming path, batch replayed from the log as needed.',
                  'Micro-batch: stream broken into small batch intervals (Spark Structured Streaming default).',
                  'Backfill: reprocessing historical data through the same pipeline.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'ELT is the modern default: raw landing preserves replay, debugging and late requirements.',
          'Choose streaming only when event value decays faster than batch latency permits.',
          'Micro-batch bridges the gap: Spark Structured Streaming treats streams as small batches.',
          'Lambda’s dual-path is mostly retired by unified engines; Kappa still works for pure event processing.',
          'The "which layer transforms" question is where interviews open — be ready to explain the trade-offs.',
        ],
        terminology: [
          { term: 'ELT', def: 'Load raw then transform in-warehouse (dbt-style modern stack)' },
          { term: 'Micro-batch', def: 'Continuous stream broken into periodic small batch intervals' },
          { term: 'Kappa architecture', def: 'One streaming path; batch jobs reprocess the log as a stream' },
          { term: 'Backfill', def: 'Re-running the pipeline over historical data' },
          { term: 'Value decay', def: 'Rate at which an event’s usefulness drops over time — decides streaming vs batch' },
        ],
        mentalModel: 'ELT is farm-to-table cooking; batch vs streaming is whether the meal matters in 10 seconds or tomorrow morning.',
        thirtySecondAnswer:
          'ELT loads raw data into the destination and lets the warehouse/transform layer do cleaning and modelling — the modern default because raw landing is cheap, replayable, and you never destroy data before requirements are known. ETL is right when the destination cannot transform (streaming joins, SaaS API sync, ML feature pipelines). Batch vs streaming is a latency-tolerance question: I pick streaming when event value decays within minutes (fraud, alerting), micro-batch when seconds-level latency is needed with batch-style code, and nightly or hourly batch for reporting. Unified engines have largely killed the dual Lambda path.',
        interview: [
          {
            kind: 'concept',
            question: 'Why has the industry moved from ETL to ELT for warehouse destinations?',
            answer: 'Modern warehouses are powerful columnar MPP engines — they transform efficiently, so a middle-tier Spark-like transform before load is redundant for relational destinations. ELT keeps raw data queryable (replay and debugging benefits), lets transformations be written in SQL (dbt) with tests and docs, and reduces infrastructure by using warehouse compute that scales automatically.',
            explanation: 'Tests understanding of why a default is a default, not just that it is.',
            testing: 'Root-cause reasoning about the ELT shift.',
            commonWrong: 'Saying "ELT is just newer" or "ELT is always right" — neither holds.',
          },
          {
            kind: 'concept',
            question: 'What does Lambda architecture try to solve and why has it largely been replaced?',
            answer: 'Lambda solved "batch is slow, streaming is hard to get right" by running a batch layer (accuracy/replay) and a speed layer (low latency) merged on read. It was replaced because it duplicated logic in two codebases (Java+Spark, Scala+Flink...), which rots. Unified engines (Spark Structured Streaming, Flink batch/stream, Kafka Streams with reprocessing) deliver both correctness and latency in one path.',
            explanation: 'Tests architectural evolution knowledge, not just definitions.',
            testing: 'Whether you can explain why an architecture fell out of fashion.',
            commonWrong: 'Not knowing what Lambda/Kappa are — they still appear in interviews.',
          },
          {
            kind: 'concept',
            question: 'What are the main costs of streaming beyond the obvious compute?',
            answer: 'Always-on infrastructure (even idle), state management (Flink RocksDB / Kafka Streams local stores), operational complexity (exactly-once config, checkpoint tuning, rebalances), delayed error visibility (errors surface hours later in the stream), and harder schema evolution (downstream consumers read continuously, so producers can’t just break shape).',
            explanation: 'Tests honest cost accounting.',
            testing: 'Operational maturity.',
            commonWrong: 'Listing only the compute cost and not the correctness/ops costs.',
          },
          {
            kind: 'scenario',
            question: 'A stakeholder insists on streaming ingestion for a dataset consumed only by a nightly Power BI dashboard. How do you respond?',
            answer: 'Ask what decision depends on event value decaying within hours-batch-window. If none, propose batch ELT on schedule, show the current freshness and the cost/complexity delta. If they insist, land the stream into bronze (Kafka → Delta) but run silver/gold as scheduled batch — streaming ingest is cheap; streaming transform is the expensive part.',
            explanation: 'The negotiation skill matters more than the tech.',
            testing: 'Whether you push back constructively with latency-value reasoning.',
            commonWrong: 'Complying silently and burning budget, or refuting without proposing a workable compromise.',
          },
          {
            kind: 'scenario',
            question: 'You have a streaming pipeline with exactly-once semantics, but the sink is a non-transactional S3 file write. Is anything actually guaranteed?',
            answer: 'No end-to-end: Spark/Kafka can replay source offsets, but if the sink write succeeds and the commit/checkpoint fails (or vice versa), you get duplicates or lost data. Fix with an idempotent sink (write to temp and atomic rename/partition overwrite), or use a transactional sink (Delta via Optimistic Transaction protocol, Iceberg commit), or dedupe downstream by key+event token.',
            explanation: 'End-to-end guarantees require every stage to participate.',
            testing: 'Precise understanding of where exactly-once actually holds.',
            commonWrong: 'Citing the engine’s "exactly-once" config as an end-to-end guarantee.',
          },
          {
            kind: 'followup',
            question: 'How would you backfill three weeks of data with a streaming pipeline that has no batch path?',
            answer: 'Kappa style: replay history from the Kafka log as a stream, or spin a separate batch job over the archived bronze copy, writing output with a different snapshot/partition and then swapping/committing it atomically into the table. Never backfill by mutating the live pipeline in-place — you will double-count or stall the stream.',
            explanation: 'Practical operational depth.',
            testing: 'Whether they know how streaming actually handles history.',
            commonWrong: 'Rewinding the live pipeline, duplicating production data in gold tables.',
          },
        ],
        sources: [
          { label: 'Spark Structured Streaming', url: 'https://spark.apache.org/docs/latest/structured-streaming-programming-guide.html' },
          { label: 'dbt — ELT', url: 'https://docs.getdbt.com/docs/introduction' },
          { label: 'Flink docs', url: 'https://nightlies.apache.org/flink/flink-docs-stable/' },
        ],
      },
      {
        id: 'data-semi-structured',
        title: 'Structured, Semi-Structured & Schema',
        priority: 'must',
        minutes: 11,
        summary:
          'Structured data has a fixed typed schema; semi-structured carries its schema inside the payload; unstructured has none. The interview question beneath: where do you enforce and evolve the schema?',
        sections: [
          {
            id: 'simple',
            title: 'The three shapes',
            blocks: [
              {
                type: 'analogy',
                text: 'Structured = a passport: every field is a defined, typed, non-negotiable cell. Semi-structured = a CV in JSON: same idea, but everyone writes it differently and one more section doesn’t break the reader. Unstructured = a drawer of photographs and voice notes.',
              },
              {
                type: 'table',
                headers: ['', 'Structured', 'Semi-structured', 'Unstructured'],
                rows: [
                  ['Schema', 'Fixed, typed, enforced on write', 'Self-describing (JSON, XML, Avro)', 'None (images, PDFs, audio)'],
                  ['Example', 'orders (id int, total decimal)', 'Kafka events, API responses', 'Call recordings, scans'],
                  ['Storage', 'Warehouse, OLTP DB', 'Parquet/Avro on lake, JSON columns', 'Object storage / blob'],
                  ['Query model', 'SQL', 'SQL with nested access / dot paths', 'Search, ML, manual review'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Modern event pipelines live almost entirely in semi-structured: events gain fields with every release, and you cannot block every app team on a central schema gate. The real engineering question is where to enforce, where to tolerate, and what to do when a producer breaks the contract — which is why data contracts (module 9) and schema registries exist.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How modern engines handle semi-structured data',
            blocks: [
              {
                type: 'code',
                lang: 'sql',
                caption: 'BigQuery: query nested JSON directly, no conversion',
                code: `SELECT
  body.user.id AS user_id,
  JSON_VALUE(body.event, '$.properties.plan') AS plan,
  COUNT(*) AS event_count
FROM analytics.raw.app_events,
  UNNEST([PARSE_JSON(payload)]) AS body
WHERE _PARTITIONDATE = CURRENT_DATE() - 1
GROUP BY 1, 2;`,
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Snowflake VARIANT: semi-structured column alongside typed ones',
                code: `CREATE TABLE raw_events (
  ingested_at TIMESTAMP_NTZ,
  payload      VARIANT          -- self-describing, compressed columnar
);

-- Cast into a typed silver model only once the shape is stable
SELECT
  payload:id::STRING            AS event_id,
  payload:user.id::NUMBER       AS user_id,
  payload:ts::TIMESTAMP_NTZ     AS event_ts
FROM raw_events
WHERE ingested_at >= DATEADD(day, -1, CURRENT_TIMESTAMP());`,
              },
              {
                type: 'steps',
                title: 'Schema decisions across a pipeline',
                steps: [
                  { title: 'Bronze: tolerate (schema-on-read)', detail: 'Land as-received (JSON/Avro/Parquet). Store unexpected fields — never drop silently. Partition by ingestion time for replay.' },
                  { title: 'Silver: enforce (schema-on-write)', detail: 'Typed Delta/Iceberg model with a declared schema. Unknown fields go to a quarantine column or a `_raw` struct for audit.' },
                  { title: 'Gold: contract (schema-on-publish)', detail: 'Consumers are promised a shape; adding a column is backwards-compatible, removing/renaming one is a versioned breaking change with a notice window.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Producer app', packet: 'JSON/Avro event', narration: 'Emits loosely-typed event', detail: 'Producer owns its payload; a registry (Confluent Schema Registry / Glue) holds the declared schema and compatibility mode.' },
                    { node: 'Schema registry', packet: 'schema id + version', narration: 'Validate before publish', detail: 'BACKWARD compatibility = new schema can read old data. Rejects breaking changes at publish time, not consumer time.' },
                    { node: 'Bronze lake', packet: 'as-received', narration: 'Store raw, tolerate', detail: 'Partitioned by ingestion hour. Every event preserved — including any that violate the contract.' },
                    { node: 'Silver enforce', packet: 'typed table', narration: 'Cast to contracted schema', detail: 'Type-cast errors go to a quarantine table for review, never dropped silently.' },
                    { node: 'Gold serve', packet: 'contract', narration: 'Published, promised shape', detail: 'BI/ML consume; changes are versioned with a notice window.' },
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
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Producer changed shape — what do you do?',
                  options: ['Backward-compatible add', 'Breaking change with version bump', 'Silent ignore', 'Reject pipeline'],
                  scenarios: [
                    { scenario: 'Mobile team adds a `device_class` field to the clickstream event. Existing consumers unaffected.', correct: 0, explanation: 'Additive columns are the safe default: new field lands in bronze, silver picks it up when wanted, old consumers still read their contracted columns.', wrong: { 1: 'Version bump is for breaking changes; over-versioning for additions creates churn.', 2: 'Silent drop of new fields loses data permanently — bronze should retain it.', 3: 'Rejecting an additive change blocks the producer for no consumer harm.' } },
                    { scenario: 'Payments renames `currency` to `currency_code` AND changes its meaning from ISO-4217 to a display symbol. Downstream reporting breaks.', correct: 1, explanation: 'This is semantically breaking: schema version bump, deprecation window, dual-write if needed, coordinated consumer migration. Never just "ignore it".', wrong: { 0: 'Treating it as additive is exactly how silent data corruption happens.', 2: 'Silent ignore hides the semantic change — reporting keeps reading a symbol as if it were a code.', 3: 'You reject the change at publish time via the registry, but the pipeline answer is a versioned migration, not a permanent rejection.' } },
                    { scenario: 'A nightly vendor file sometimes adds a surprise trailing column and now the bronze copy fails parsing.', correct: 2, explanation: 'Bronze should be tolerant — store raw lines as-received (string payload / VACUUM-style raw column) and do enforcement downstream, so unknown columns never break ingestion.', wrong: { 0: 'Compatibility modes help declared producers, not a rogue vendor file.', 1: 'A version bump for every vendor surprise is unmaintainable.', 3: 'Rejecting the file loses the day’s data entirely — quarantine, don’t abort.' } },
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
                  'Schema registry: service holding schemas and compatibility modes (Confluent, AWS Glue).',
                  'Compatibility modes: BACKWARD, FORWARD, FULL — govern what changes can be published.',
                  'VARIANT/JSONB: semi-structured column type (Snowflake VARIANT, Postgres JSONB).',
                  'Quarantine table: holding pen for rows that fail silver enforcement, never silently dropped.',
                  'Avro: binary row format with embedded schema — native to Kafka via Schema Registry.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Structured = typed schema on write; semi-structured = self-describing payloads; unstructured = no schema.',
          'Bronze tolerates, silver enforces, gold contracts — three different schema postures in one pipeline.',
          'Schema registries with compatibility modes move validation to publish time, not consumer time.',
          'Avro is a row format with embedded schema — designed for streaming; Parquet for analytics.',
          'Every breaking change is a versioned migration, not a "just ignore new fields" situation.',
        ],
        terminology: [
          { term: 'VARIANT', def: 'Snowflake column type storing self-describing semi-structured data' },
          { term: 'Schema Registry', def: 'Service holding event schemas with compatibility enforcement' },
          { term: 'Quarantine', def: 'Table where contract-violating rows are isolated for review' },
          { term: 'Avro', def: 'Row-oriented binary format with embedded writer schema' },
          { term: 'Schema drift', def: 'Producer-side shape change not captured in the contract' },
        ],
        mentalModel: 'One schema, three doors: tolerate at the door, enforce inside, publish a signed promise at the exit.',
        thirtySecondAnswer:
          'Structured data has its schema enforced on write in the database; semi-structured (JSON, Avro) carries its schema in the payload and is where most modern events live; unstructured has no schema at all. The engineering discipline I use is layered: bronze tolerates and stores as-received with unexpected fields never dropped, silver enforces typed contracts with quarantine rows, and gold publishes a versioned contractual shape. Schema evolves via a registry with compatibility modes so breaking changes are caught at publish time, plus additive vs versioned-migration rules for gold tables.',
        interview: [
          {
            kind: 'concept',
            question: 'How do modern warehouses handle semi-structured data without forcing schema-on-write?',
            answer: 'Via column types that hold self-describing payloads and compress columnar: Snowflake VARIANT, BigQuery JSON/struct types, Databricks map/array structs. They parse and project on query, often storing extracted columns implicitly or via accelerated JSON parsing, so you only pay modelling cost once the shape stabilises.',
            explanation: 'Engine-level sophistication, not just "store JSON".',
            testing: 'Knowledge of how the big engines actually treat JSON.',
            commonWrong: 'Claiming warehouses require full normalisation of JSON before querying.',
          },
          {
            kind: 'concept',
            question: 'What’s the difference between BACKWARD and FORWARD compatibility in a schema registry?',
            answer: 'BACKWARD: new schema can read data written with the old schema — the usual consumer-protection mode (e.g. new optional field). FORWARD: old schema can read new data — the producer protects consumers not yet upgraded. FULL means both. Modes determine which changes the registry blocks at publish time.',
            explanation: 'Subtle and frequently confused.',
            testing: 'Precision on compatibility semantics.',
            commonWrong: 'Reversing the two, or treating them all as identical.',
          },
          {
            kind: 'concept',
            question: 'Why is Avro the natural Kafka format while Parquet dominates batch analytics?',
            answer: 'Avro is row-oriented with embedded writer schema — per-record read/write suits streaming consumers reading whole events, and Schema Registry pairs natively with its schema-in-file design. Parquet is column-oriented with per-column encoding and min/max stats built for analytical scans; random per-record access in Parquet is poor because columns are scattered.',
            explanation: 'Format choice is driven by access pattern.',
            testing: 'You can choose formats, not just list them.',
            commonWrong: 'Claiming Parquet is "better" universally.',
          },
          {
            kind: 'scenario',
            question: 'Kafka event schema gains a new required field. Producers and consumers both stream continuously. What do you do?',
            answer: 'Treat as a breaking change for strict consumers: publish the schema with BACKWARD compatibility only if new events include a default for old fields; if not, version the topic (or use the format’s union/optional), coordinate a consumer upgrade window, and dual-publish during transition. Never let a consumer crash-loop on unknown shape.',
            explanation: 'Real-world streaming schema migration.',
            testing: 'Live evolution design under continuous consumers.',
            commonWrong: 'Assuming additive = safe when the field is required and consumers are strict.',
          },
          {
            kind: 'scenario',
            question: 'Bronze ingestion breaks because a vendor added a column to their CSV. What is the right architectural fix in addition to unblocking today’s load?',
            answer: 'Make bronze schema-on-read: load raw lines as strings into a wide column (or as-is files on the lake) with ingestion metadata, then do parsing/enforcement in silver where a schema change is a controlled transform, not a load failure. This decouples upstream chaos from downstream contracts permanently.',
            explanation: 'The structural lesson, not the one-day fix.',
            testing: 'Architectural judgement about where fragility lives.',
            commonWrong: 'Adding another CSV parser branch or "fixed" column mapping each time it drifts.',
          },
          {
            kind: 'followup',
            question: 'When would you reject a backward-compatible schema addition anyway?',
            answer: 'When it changes semantics under an existing name (a "unit change" hidden as an add), or when the new field is required by some consumer but you have no way to backfill it for historical rows — the table becomes permanently nullable-by-history and every downstream consumer has to remember that.',
            explanation: 'Shows additive is a tendency, not a law.',
            testing: 'Judgment beyond checkbox compatibility.',
            commonWrong: 'Blanket "always accept additive changes".',
          },
        ],
        sources: [
          { label: 'Confluent Schema Registry', url: 'https://docs.confluent.io/platform/current/schema-registry/index.html' },
          { label: 'Snowflake semi-structured data', url: 'https://docs.snowflake.com/en/user-guide/semistructured-intro' },
          { label: 'BigQuery JSON functions', url: 'https://cloud.google.com/bigquery/docs/reference/standard-sql/json_functions' },
        ],
      },
    ],
  },
  {
    id: 'data-m2',
    title: 'SQL & Data Modelling',
    blurb: 'Window functions, CTEs, indexing, star vs snowflake, facts and dimensions, SCD types 1–3 — the hands-on modelling half of every DE interview.',
    lessons: [
      {
        id: 'data-sql-windows',
        title: 'Window Functions & CTEs',
        priority: 'must',
        minutes: 16,
        summary:
          'A window function computes over a row’s "neighbourhood" without collapsing rows — GROUP BY returns 1 row per group, a window keeps every row and adds a calculation beside it. CTEs are named subqueries; recursive CTEs walk hierarchies.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'GROUP BY is a photo of the whole team merged into one group shot. A window function walks down the line of employees and, for each one, whispers: "your rank, your running total, the person before and after you" — everyone stays in the frame, each gets richer context.',
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'The three uses of a window function',
                code: `SELECT
  customer_id,
  order_ts,
  amount,
  -- 1) Ranking: per-customer order sequence
  ROW_NUMBER() OVER (
    PARTITION BY customer_id
    ORDER BY order_ts ASC
  ) AS order_seq,
  -- 2) Aggregate over a peer set without collapsing
  SUM(amount) OVER (
    PARTITION BY customer_id
    ORDER BY order_ts
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS running_spend,
  -- 3) Value of a neighbour row (LAG)
  LAG(order_ts) OVER (
    PARTITION BY customer_id ORDER BY order_ts
  ) AS prev_order_ts
FROM orders;`,
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'ROW_NUMBER for "latest per group" (dedupe), LAG/LEAD for time-between-events and sessionisation, SUM/AVG OVER for running and moving metrics, RANK vs DENSE_RANK vs ROW_NUMBER for tie behaviour. These are the six patterns behind 90% of analytics SQL interviews.',
              },
              {
                type: 'table',
                headers: ['Function', 'Behaviour on ties', 'Typical use'],
                rows: [
                  ['ROW_NUMBER()', 'Arbitrary but deterministic ordering', 'Dedup: pick one exact row per group'],
                  ['RANK()', 'Same rank, gaps follow (1,1,3)', 'Leaderboards where ties matter'],
                  ['DENSE_RANK()', 'Same rank, no gaps (1,1,2)', 'Tier buckets without holes'],
                  ['LAG()/LEAD()', 'Value of previous/next row', 'Delta, sessionisation'],
                  ['NTILE(n)', 'Bucket into n equal parts', 'Quartiles without manual ranking'],
                ],
              },
            ],
          },
          {
            id: 'internals',
            title: 'How the engine executes a window function',
            blocks: [
              {
                type: 'steps',
                title: 'Logical execution order with windows',
                steps: [
                  { title: 'FROM / JOIN / WHERE first', detail: 'Windows see only surviving rows — WHERE filters before the window computes, so you use a subquery when you need to filter ON the window result (this trips everyone once).' },
                  { title: 'Partition the rows', detail: 'Rows are grouped by PARTITION BY key (ideally aligned with physical distribution/partitioning so no shuffle is needed).' },
                  { title: 'Sort each partition', detail: 'ORDER BY inside OVER sorts within the partition; if it matches an index or pre-sorted input, the sort is free.' },
                  { title: 'Frame computation', detail: 'ROWS/RANGE defines the moving window for aggregate windows; default frame with ORDER BY is UNBOUNDED PRECEDING to CURRENT ROW — know this or running-total reasoning breaks.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'The "latest per customer" dedup — the single most-asked window pattern',
                code: `WITH ranked AS (
  SELECT
    o.*,
    ROW_NUMBER() OVER (
      PARTITION BY customer_id
      ORDER BY updated_at DESC, order_id DESC  -- tie-break!
    ) AS rn
  FROM orders_raw o
  WHERE order_status = 'completed'
)
SELECT * FROM ranked WHERE rn = 1;  -- one row per customer`,
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Recursive CTE: org hierarchy traversal',
                code: `WITH RECURSIVE org AS (
  -- anchor: the top of the tree
  SELECT employee_id, manager_id, name, 1 AS depth
  FROM employees
  WHERE manager_id IS NULL

  UNION ALL

  -- recursive step: children of everything found so far
  SELECT e.employee_id, e.manager_id, e.name, o.depth + 1
  FROM employees e
  JOIN org o ON e.manager_id = o.employee_id
)
SELECT * FROM org ORDER BY depth;`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'CTE vs subquery vs temp table',
                text: 'CTEs are readability, not a performance contract — most engines inline them (or materialise them once if referenced multiple times: Postgres MATERIALIZED keyword, Snowflake result reuse). Deeply chained CTEs that join a downstream CTE to itself can block optimisations: if one is used twice, prefer materialising into a temp table. Also: 20 nested CTEs is a readability smell and a maintenance hazard, not a flex.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Filter (WHERE)', packet: 'surviving rows', narration: 'Rows filtered before window sees them', detail: 'Common trap: filtering ON a window result requires wrapping the windowed query in a subquery/CTE with its own WHERE.' },
                    { node: 'Partition by key', packet: 'per-key groups', narration: 'Rows grouped logically', detail: 'PARTITION BY can be NULL — then the window spans the whole result set.' },
                    { node: 'Sort per partition', packet: 'ordered groups', narration: 'ORDER BY inside OVER', detail: 'This sort is a real cost; good clustering or an index can avoid it.' },
                    { node: 'Frame applied', packet: 'moving subset', narration: 'ROWS/RANGE chosen', detail: 'RANGE uses value-based boundaries and can be O(n) with duplicate sort keys; prefer ROWS for exact control.' },
                    { node: 'Window value per row', packet: 'one extra column', narration: 'Each row keeps its identity', detail: 'Output cardinality equals input — the key contrast with GROUP BY.' },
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
                type: 'code',
                lang: 'sql',
                caption: 'Sessionisation: a new session after 30 minutes of inactivity (the LAG pattern)',
                code: `WITH events AS (
  SELECT
    user_id,
    event_ts,
    LAG(event_ts) OVER (
      PARTITION BY user_id ORDER BY event_ts
    ) AS prev_ts
  FROM clicks
  WHERE event_ts >= DATE '-2024-01-01'
),
flagged AS (
  SELECT
    *,
    CASE
      WHEN prev_ts IS NULL
        OR event_ts - prev_ts > INTERVAL '30' MINUTE
      THEN 1 ELSE 0
    END AS is_new_session
  FROM events
),
numbered AS (
  SELECT
    *,
    SUM(is_new_session) OVER (
      PARTITION BY user_id
      ORDER BY event_ts
      ROWS UNBOUNDED PRECEDING
    ) AS session_number        -- running count of session starts
  FROM flagged
)
SELECT
  user_id,
  session_number,
  MIN(event_ts) AS session_start,
  MAX(event_ts) AS session_end,
  COUNT(*) AS events_in_session
FROM numbered
GROUP BY user_id, session_number;`,
              },
              {
                type: 'p',
                text: 'In a payments pipeline I would keep this as a staged CTE in a dbt model consumed by the fraud team: the session boundary logic lives in exactly one tested place, not copy-pasted across four dashboards. Interviews like this because it combines LAG, running SUM and a final GROUP BY in one readable query.',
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
                  'Window (OVER clause): a peer set of rows a function computes over, without collapsing them.',
                  'PARTITION BY: the grouping inside the window, like a per-key GROUP BY that preserves rows.',
                  'Frame: ROWS/RANGE window for aggregates — default when ORDER BY is present is UNBOUNDED PRECEDING..CURRENT ROW.',
                  'CTE: named, scoped query — readability construct; recursive version walks hierarchies.',
                  'Qualify: Snowflake/Databricks extension letting you filter ON window results inline ( QUALIFY rn = 1 ).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Window functions preserve row count; GROUP BY collapses it — that is the core distinction.',
          'ROW_NUMBER + rn=1 is the standard "latest per key" dedup; always add a deterministic tie-break.',
          'LAG/LEAD power time-between-events and sessionisation — the most common real analytics pattern.',
          'Windows execute after WHERE, so filtering on their results needs a subquery (or QUALIFY).',
          'CTEs are for readability; repeated references or heavy computation belong in a temp table.',
        ],
        terminology: [
          { term: 'Window function', def: 'Aggregate/rank computed over a peer set of rows, preserving row count' },
          { term: 'Frame', def: 'ROWS/RANGE boundary of an aggregate window' },
          { term: 'CTE', def: 'Named subquery with WITH, scoped and optionally recursive' },
          { term: 'Sessionisation', def: 'Grouping events into sessions based on a gap threshold' },
          { term: 'QUALIFY', def: 'Snowflake/Databricks operator for filtering window results inline' },
        ],
        mentalModel: 'GROUP BY is a collage; a window function keeps every face and whispers a rank beside each.',
        thirtySecondAnswer:
          'Window functions compute over a peer set of rows without collapsing them, unlike GROUP BY which aggregates and reduces to one row per group. The patterns I reach for: ROW_NUMBER for latest-per-key deduplication (with a tie-break for determinism), LAG/LEAD for deltas and sessionisation, and running/moving sums via a ROWS frame. Execution-wise, they run after WHERE — so filtering on a window result needs a subquery or QUALIFY. CTEs are readability constructs: most engines inline them, but repeated or heavy CTEs are better materialised into temp tables. Recursive CTEs traverse hierarchies like an employee-manager tree.',
        interview: [
          {
            kind: 'concept',
            question: 'RANK, DENSE_RANK and ROW_NUMBER on a tied score set?',
            answer: 'For scores [100, 100, 90]: ROW_NUMBER gives 1,2,3 (arbitrary but deterministic with your ORDER BY); RANK gives 1,1,3 (gaps because two rows share rank 1); DENSE_RANK gives 1,1,2 (no gaps).',
            explanation: 'Canonical precision question.',
            testing: 'Exact semantics under ties.',
            commonWrong: 'Claiming all three are interchangeable and only naming differs.',
          },
          {
            kind: 'concept',
            question: 'Why can’t you put a window function directly in a WHERE clause?',
            answer: 'The logical execution order runs WHERE before window functions are evaluated — the window value doesn’t exist yet at filter time. Wrap the windowed query in a CTE/subquery with its own WHERE, or use QUALIFY in engines that support it.',
            explanation: 'Execution-order reasoning, a top-three interview probe.',
            testing: 'Do you understand SQL execution phases.',
            commonWrong: 'Reciting "use a subquery" without the execution-order reason.',
          },
          {
            kind: 'concept',
            question: 'What is the default frame of an aggregate window with ORDER BY, and why does it matter?',
            answer: 'RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. It is value-based, so duplicate sort keys are lumped into the same frame — rows sharing a sort key get identical running totals (a deliberate tie semantics), which surprises people who expected a strictly per-row ROWS frame.',
            explanation: 'Frame precision is a strong differentiator.',
            testing: 'Depth beyond the basics.',
            commonWrong: 'Saying "the whole partition" or "one row at a time" without specifying RANGE vs ROWS.',
          },
          {
            kind: 'scenario',
            question: 'Table has duplicate customer rows from a bad re-ingest; you must load the cleanest into silver. Write the logic and pick your dedup rule.',
            answer: 'ROW_NUMBER over the duplicate key ordered by a recency/quality score — e.g. updated_at DESC, then a checksum or ingest timestamp as tie-break — then rn=1. Prefer business-level rules (is the newest row the right one?) over arbitrary dedup; when unsure, dedupe on (key, latest_ts) and log the dropped rows for audit.',
            explanation: 'The dedup judgement call is what they’re really testing.',
            testing: 'Correct pattern plus operational rigour.',
            commonWrong: 'GROUP BY with MAX() per column — mixes columns from different rows, a silent corruption.',
          },
          {
            kind: 'scenario',
            question: 'An analyst asks: "for each user, list their orders and how much bigger each is than their previous biggest order." Sketch the query.',
            answer: 'LAG with a cumulative MAX: window ordered by amount DESC partitioned by user_id, take LAG(cummax) and diff. Concretely: with c AS (SELECT user_id, order_id, amount, MAX(amount) OVER (PARTITION BY user_id ORDER BY order_ts) AS best_so_far FROM orders) SELECT user_id, order_id, amount - LAG(best_so_far) OVER (PARTITION BY user_id ORDER BY order_ts) AS diff_from_prev_best FROM c;',
            explanation: 'Multi-step window reasoning in one query.',
            testing: 'Ability to compose LAG with a second window cleanly.',
            commonWrong: 'Trying to nest LAG(amount) twice on differently-ordered windows in one expression.',
          },
          {
            kind: 'followup',
            question: 'The recursive CTE above runs slowly on a 5M-employee table. What do you look at?',
            answer: 'Check for an index on manager_id (the join key) and that the engine streams rather than materialises the whole tree per level; check the depth cap (some engines need an explicit LIMIT/depth guard to avoid runaway on cyclic data) and whether the recursive term filters — a selective anchor plus filtered children keeps each level small.',
            explanation: 'Real-world tuning of recursive CTEs.',
            testing: 'Practical depth beyond "I know RECURSIVE".',
            commonWrong: 'Not knowing cycles require a depth guard, or missing the join index.',
          },
        ],
        sources: [
          { label: 'PostgreSQL window functions', url: 'https://www.postgresql.org/docs/current/tutorial-window.html' },
          { label: 'Snowflake window functions', url: 'https://docs.snowflake.com/en/sql-reference/functions-analytic' },
        ],
      },
      {
        id: 'data-modelling',
        title: 'Star Schema, Facts & Dimensions',
        priority: 'must',
        minutes: 14,
        summary:
          'A star schema puts one wide fact table (events, with keys and measures) in the centre, surrounded by narrow dimension tables (who, what, where, when). Snowflake normalises dimensions into extra tables — fewer rows, more joins; the choice is usually "star unless storage really matters".',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A fact table is a bank of receipts: one line per measurable event, mostly numbers and IDs. Dimensions are the lookup posters on the wall: customer, product, date, store. BI joins the receipt book to the posters — the schema looks like a star because each receipt only touches posters through simple keys.',
              },
              {
                type: 'table',
                headers: ['', 'Fact table', 'Dimension table'],
                rows: [
                  ['Content', 'Measures (quantity, revenue) + foreign keys', 'Descriptive attributes (name, category, region)'],
                  ['Shape', 'Narrow, wide key set, millions–billions of rows', 'Wide, few hundred–thousand rows'],
                  ['Updates', 'Append-mostly', 'Updated/slowly changing over time'],
                  ['Grain', 'Explicitly defined (one row per what?)', 'One row per entity instance (or per SCD version)'],
                  ['Example', 'fact_orders', 'dim_customer, dim_product, dim_date, dim_store'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The grain question — "what is one row" — is the interview’s real test. If the grain is vague, every number downstream is ambiguous. Grain lets you answer "one row per order-line, cancelled orders included" and then every downstream metric means something exact.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🛒 fact_sales',
                    note: 'Grain: one row per order line per day. Columns: date_key, customer_key, product_key, store_key, quantity, revenue, discount. No descriptive names here — only keys and numbers, which is what makes joins fast and BI-friendly.',
                    children: [
                      { name: 'dim_customer', note: 'customer_key (SK), natural id, name, segment, region. SCD Type 2 to preserve history of segment changes.' },
                      { name: 'dim_product', note: 'product_key, sku, category, brand, price_band. Often snowflaked into dim_category if the category table is huge.' },
                      { name: 'dim_date', note: 'date_key, fiscal_quarter, is_weekend, holiday_flag. Precomputed date attributes remove every runtime computation in BI.' },
                      { name: 'dim_store', note: 'store_key, store_name, region_id, manager. Degenerate dimension candidate: the order_number itself can live on the fact row, no dim needed.' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Design decisions and how engines execute it',
            blocks: [
              {
                type: 'table',
                headers: ['', 'Star', 'Snowflake'],
                rows: [
                  ['Dimension shape', 'Fully denormalised, wide rows', 'Normalised into sub-dimension tables'],
                  ['Joins per query', 'Few, wide tables', 'More, small tables'],
                  ['Storage', 'Higher (attribute repetition)', 'Lower (no attribute duplication)'],
                  ['BI friendliness', 'Best (single-level joins)', 'Slightly worse, more join paths'],
                  ['When to pick', 'Default for warehouses', 'Huge attribute sets, storage-constrained, strong hierarchy reuse'],
                ],
              },
              {
                type: 'steps',
                title: 'How a warehouse executes a star join',
                steps: [
                  { title: 'Scan fact with pruning', detail: 'Columnar scan on fact_sales reads only the needed measure + key columns, filtered by partition/zone-map on the date range.' },
                  { title: 'Broadcast join to dimensions', detail: 'Small dimension tables are read once and broadcast (hash-joined) to every scanning node — this is why dimensions must stay small (thousands of rows, not millions).' },
                  { title: 'Aggregate + reduce', detail: 'SUM per region per quarter is computed locally per partition then merged. All three phases parallelise trivially — the star shape is what makes BI queries scale.' },
                  { title: 'Result materialised in the serving layer', detail: 'Materialised views or pre-aggregated gold tables serve the same hot queries without re-scanning the fact on every dashboard refresh.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Typical star-schema query — the shape BI tools generate',
                code: `SELECT
  d.fiscal_quarter,
  c.segment,
  SUM(f.revenue)                              AS revenue,
  SUM(f.revenue - f.discount)                 AS net_revenue,
  COUNT(DISTINCT f.customer_key)              AS active_customers
FROM fact_sales f
JOIN dim_date     d ON d.date_key     = f.date_key
JOIN dim_customer c ON c.customer_key = f.customer_key
WHERE d.fiscal_year = 2024
  AND d.is_weekend = FALSE
GROUP BY 1, 2
ORDER BY 1, 2;`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Common modelling traps',
                text: 'Mixing grains in one table (order rows AND order-line rows) — split or pick. Degenerate dimension: order_number is an attribute, not a measure, but it belongs on the fact row since no dim table would only hold it. Junk dimensions bundle low-cardinality flags (is_gift, channel, source) into one tiny dim so the fact doesn’t widen endlessly.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Modelling decision',
                  options: ['Wide star dim', 'Snowflake dim', 'Junk dimension', 'Degenerate dim (on fact)'],
                  scenarios: [
                    { scenario: 'Five yes/no flags (is_gift, is_returns, channel) appearing on every row of a massive fact table.', correct: 2, explanation: 'Junk dimension: one small table of 32 flag combinations, one FK on the fact. Keeps the fact narrow, saves storage, simplifies semantics.', wrong: { 0: 'Wide star dim is for rich descriptive attributes, not binary flags.', 1: 'Normalising five flags is over-engineering with no storage win.', 3: 'Flags are queryable attributes, not an event identifier like order_number.' } },
                    { scenario: 'Product attributes include a long free-text description (2KB) per SKU, 2M SKUs, and BI only filters on category and brand.', correct: 1, explanation: 'Snowflake it: dim_product holds keys plus category/brand, dim_product_text holds descriptions in a separate normalised table — the hot BI path stays narrow and cached.', wrong: { 0: 'Carrying 2KB per SKU in the hot dimension bloats broadcasts and cache.', 2: 'Free text is not a flag; junk dims are for low-cardinality attributes.', 3: 'Product attributes are descriptive, not an event identifier.' } },
                    { scenario: 'The order_id is the analyst’s grouping key but has no descriptive attributes.', correct: 3, explanation: 'Degenerate dimension: the order number lives on the fact row as an attribute with no dimension table behind it.', wrong: { 0: 'A dim with one column is a wasteful join hop.', 1: 'No attributes to normalise.', 2: 'Junk dim is for combining flags, not identity columns.' } },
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
                  'Grain: the exact meaning of one fact row — the first question in any dimensional design.',
                  'Surrogate key: warehouse-assigned key joining fact to dimension (avoids natural-key churn).',
                  'Degenerate dimension: an identifier kept on the fact with no dim table.',
                  'Junk dimension: one dim bundling low-cardinality flags.',
                  'Bus matrix: Kimball table mapping business processes to conformed dimensions.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Facts = measures + FKs at a defined grain; dimensions = descriptive attributes; BI joins them 1-level deep.',
          'Star is the default; snowflake when attribute volume or hierarchy reuse justifies the extra joins.',
          'Dimension tables must stay small enough to broadcast-join efficiently.',
          'Degenerate dimensions (order numbers) sit on the fact; junk dimensions bundle flag columns.',
          'Grain is the single most important statement in the model — write it before any column.',
        ],
        terminology: [
          { term: 'Fact table', def: 'Measures + FKs at an explicit grain (events, transactions)' },
          { term: 'Dimension', def: 'Descriptive attributes, wide, relatively small' },
          { term: 'Grain', def: 'Precise definition of one fact row' },
          { term: 'Surrogate key', def: 'Warehouse-assigned key, independent of source natural keys' },
          { term: 'Bus matrix', def: 'Kimball map of processes ↔ conforming dimensions' },
          { term: 'Degenerate dimension', def: 'Identifier kept on the fact without a dimension table' },
        ],
        mentalModel: 'One receipt book (facts) surrounded by lookup posters on the wall (dims). Snowflake just puts a poster on a poster.',
        thirtySecondAnswer:
          'A star schema is a central fact table at an explicit grain holding measures and foreign keys, surrounded by wide denormalised dimensions for who/what/where/when. Snowflake normalises dimensions into sub-tables — lower storage, more joins — and I pick it only when attribute volume or hierarchy reuse justifies it. Grain is the design decision I write first: it defines what every number means. Engines love stars because small dimensions broadcast-join while the fact scans in parallel with column and partition pruning. Degenerate dimensions keep identifiers on the fact, junk dimensions bundle low-cardinality flags.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does a star schema work well for BI queries, mechanically?',
            answer: 'BI queries almost always filter on dimension attributes and aggregate fact measures. The star means every dimension join is one hop on a small wide-dimension table, so engines broadcast-hash-join the facts in parallel, and the fact side only reads the needed columns thanks to columnar storage plus partition pruning. Fewer join levels than a snowflake or a 3NF model means fewer optimisation choices and predictable plans.',
            explanation: 'Root cause, not dogma.',
            testing: 'Can you tie schema shape to engine cost model.',
            commonWrong: 'Saying "it just is easier for BI tools" without the broadcast/columnar mechanism.',
          },
          {
            kind: 'concept',
            question: 'When is snowflaking actually the right call?',
            answer: 'When a dimension carries a lot of rarely-analysed text (free-text descriptions, large BLOBs) you don’t want in the broadcast path; when the same hierarchy is reused by many dimensions (a shared dim_geography referenced by customer, store and supplier); or when storage is a real constraint — rare in 2024 cloud warehouses, which is why the default is "don’t snowflake".',
            explanation: 'The rare-case exception is what seniority looks like.',
            testing: 'Nuance beyond "star is better".',
            commonWrong: 'Claiming snowflake is always wasteful, or always right.',
          },
          {
            kind: 'concept',
            question: 'What is a conformed dimension and why does Kimball care?',
            answer: 'A dimension shared identically across multiple fact tables (same columns, same keys, the same values meaning the same thing). Conformance is what lets a date dim serve sales, inventory and returns facts in one query — cross-process drill-across. Without it, each fact table would need its own customer dim and joins across marts become impossible.',
            explanation: 'Kimball vocabulary check.',
            testing: 'Depth of modelling methodology.',
            commonWrong: 'Not knowing conformance vs "any dim table".',
          },
          {
            kind: 'scenario',
            question: 'Product wants "revenue by customer’s segment at time of purchase", not their current segment. What does the model need?',
            answer: 'SCD Type 2 on dim_customer so the fact joins to the version of the customer record that was current at the event time — you join fact_sales on customer_key and on event_date between customer effective dates. Type 1 would silently rewrite history; you’d get today’s segments for all historical purchases.',
            explanation: 'Bridges modelling to SCD logic.',
            testing: 'Whether they know which SCD type the requirement implies.',
            commonWrong: 'Joining the fact to the current customer row and calling it "as-at analysis".',
          },
          {
            kind: 'scenario',
            question: 'The marketing fact table (clicks) and the sales fact table (orders) need to be analysed together by campaign. Design the model.',
            answer: 'Conform dim_campaign, dim_date and dim_customer across both facts. Each fact keeps its own grain (one click, one order line). Use a common bridge or surrogate mapping from click_id to order_id when the join semantics are defined; otherwise drill-across (aggregate each fact separately to a common grain, then combine) — never naively join two facts with different grains, you will multiply rows.',
            explanation: 'Grain awareness under combined-fact pressure.',
            testing: 'Real modelling judgement, not just naming.',
            commonWrong: 'Joining fact to fact directly — classic row-multiplication bug.',
          },
          {
            kind: 'followup',
            question: 'How do you decide whether to model snapshots (balancing inventory) as factless facts, snapshots or accumulating snapshots?',
            answer: 'Factless fact: events with measures but no numeric facts (e.g. attendance). Periodic snapshot: one row per entity per period (inventory balance per day, simple and BI-friendly). Accumulating snapshot: one row per business process lifecycle (order pipeline) updated as it progresses with milestone dates. Choose by whether you measure a moment in time (periodic), a journey (accumulating), or an event with no measure (factless).',
            explanation: 'Full fact-type taxonomy, senior level.',
            testing: 'Breadth of Kimball modelling.',
            commonWrong: 'Only knowing transaction-grain facts.',
          },
        ],
        sources: [
          { label: 'Kimball dimensional modelling techniques', url: 'https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/' },
          { label: 'Snowflake — pruning & statistics', url: 'https://docs.snowflake.com/en/user-guide/querying-persisted-statistics' },
        ],
      },
      {
        id: 'data-scd-types',
        title: 'Slowly Changing Dimensions, Types 1–3 (and beyond)',
        priority: 'must',
        minutes: 14,
        summary:
          'Type 1 overwrites history ("what is the address now?"); Type 2 adds a new row with effective dates ("what was the customer’s segment back then?"); Type 3 keeps one previous value in extra columns ("previous and current only"). Most real projects choose a mix per attribute.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A dimension attribute is a price tag on a museum exhibit. Type 1: repaint the sign — visitors only ever see today’s label. Type 2: mount a new plaque next to the old one, each with "valid from – to" — the museum remembers every label that ever existed. Type 3: keep just one previous plaque stacked behind the current one.',
              },
              {
                type: 'table',
                headers: ['Type', 'Mechanism', 'History kept?', 'When to use'],
                rows: [
                  ['Type 1', 'UPDATE in place', 'No', 'Corrections, non-Analytical attributes (typos, emails)'],
                  ['Type 2', 'New row, effective_from/to + is_current', 'Full', 'Analytical attributes: segment, region, pricing band'],
                  ['Type 3', 'Extra column prev_(attr)', 'One step', 'When only "previous vs current" matters (org restructure)'],
                  ['Type 4 / 6', 'Separate history table / hybrid', 'Full', 'When Type 2 would explode row counts on a huge dim'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The question is always: which analytical questions must this dimension support? "Revenue by customer’s segment at purchase time" needs Type 2; "current email for CRM outreach" is fine Type 1. Modelling the wrong type silently destroys history (T1) or bloats storage (T2 on volatile attributes).',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Implementation — the MERGE pattern',
            blocks: [
              {
                type: 'code',
                lang: 'sql',
                caption: 'Type 2 SCD merge — the canonical warehouse pattern',
                code: `MERGE INTO dim_customer AS d
USING stg_customer_delta AS s
  ON d.customer_nk = s.customer_nk AND d.is_current = TRUE
WHEN MATCHED AND (                     -- attribute that requires Type 2:
       d.segment    IS DISTINCT FROM s.segment
    OR d.region     IS DISTINCT FROM s.region
  )
  THEN UPDATE SET                      -- close out the old version
       d.is_current      = FALSE,
       d.effective_to    = s.effective_from (INTERVAL '-1' DAY),
       d.last_updated_at = CURRENT_TIMESTAMP()
WHEN NOT MATCHED
  THEN INSERT (                       -- brand-new customer
       customer_nk, segment, region,
       effective_from, effective_to, is_current
     )
     VALUES (s.customer_nk, s.segment, s.region,
             s.effective_from, DATE '9999-12-31', TRUE)
WHEN NOT MATCHED BY SOURCE AND d.is_current
  THEN UPDATE SET                     -- source no longer has it (soft-delete)
       d.is_current      = FALSE,
       d.effective_to    = CURRENT_DATE();`,
              },
              {
                type: 'steps',
                title: 'What the MERGE does, step by step',
                steps: [
                  { title: 'Match on natural key + is_current', detail: 'Only the active version of the entity is considered for updates — historical versions stay frozen.' },
                  { title: 'Compare Type-2 attributes', detail: 'IS DISTINCT FROM treats NULL = NULL as equal (standard SQL = would miss a NULL→value or value→NULL change). Miss this and you get duplicate versions with identical values.' },
                  { title: 'Close the old version', detail: 'Set is_current=FALSE, effective_to = day before the new start so rows never overlap or gap.' },
                  { title: 'Insert the new version', detail: 'effective_from = change date, effective_to = 9999-12-31 sentinel (never a NULL; queries filter is_current anyway, but the sentinel documents intent).' },
                  { title: 'Handle the not-matched-by-source', detail: 'Entity deleted upstream: soft-close with is_current=FALSE so historical facts still join to it. Deleting rows outright would orphan old facts — the classic Type 1 bug.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Querying a Type 2 dim: “revenue by segment at purchase time”',
                code: `SELECT
  c.segment,                                 -- segment AS-AT purchase
  d.fiscal_month,
  SUM(f.revenue) AS revenue
FROM fact_sales f
JOIN dim_customer c
  ON  c.customer_key = f.customer_key
  AND f.order_ts >= c.effective_from
  AND f.order_ts <  c.effective_to
JOIN dim_date d ON d.date_key = f.date_key
GROUP BY 1, 2;`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Type 3 is rarely the right answer',
                text: 'Type 3 (one prev_ column) only makes sense for a single known past value — e.g. "current and previous manager" after a reorg. It cannot answer open-ended historical questions and doubles in width per additional tracked value; almost always you actually need Type 2 or a Type 4 hybrid.',
              },
              {
                type: 'qa',
                question: 'When is Type 1 better than Type 2?',
                answer: 'When history has no analytical value for that attribute — corrections (typos in name), PII hygiene (GDPR erasure), or attributes like `email` where only the current value matters. Mixing per-attribute (Type 2 on segment, Type 1 on email) is the pragmatic real-world pattern.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Staging delta', packet: 'customer_nk, new attrs', narration: 'Today’s changes', detail: 'One row per current upstream entity; deduped by natural key with change detection upstream or in the merge predicate.' },
                    { node: 'Merge match', packet: 'is_current = TRUE', narration: 'Find the active version', detail: 'Historical versions (is_current = FALSE) are never touched — they are the point of the pattern.' },
                    { node: 'Type-2 attribute changed?', packet: 'IS DISTINCT FROM', narration: 'Detect via null-safe compare', detail: 'Standard = misses NULL; IS DISTINCT FROM is the correct predicate.' },
                    { node: 'Close old row', packet: 'is_current=FALSE, eff_to = today-1', narration: 'Effective dating', detail: 'Non-overlapping, no gaps: queries can pick one row per (customer, point-in-time) deterministically.' },
                    { node: 'Insert new row', packet: 'eff_from = today, eff_to = 9999', narration: 'New active version', detail: 'Sentinel date rather than NULL keeps date arithmetic and BI-friendly filters clean.' },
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
                text: 'Real projects end up choosing per attribute: customer segment is Type 2 (drives historical revenue analysis), email is Type 1 (only current value matters), address is Type 2 in a regulated market (KYC audit needs past addresses), tier is Type 2 with a hard business rule. A single "we do Type 2 everywhere" answer in an interview usually means the engineer hasn’t actually worked on a real dimensional system — mixing is normal and correct.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which SCD type?',
                  options: ['Type 1', 'Type 2', 'Type 3', 'Type 4 / hybrid'],
                  scenarios: [
                    { scenario: 'Customer `email` field has a typo; CRM should show the corrected one but history needn’t remember the wrong one.', correct: 0, explanation: 'Type 1 (overwrite) — attribute is a lookup value, not an analytics dimension; overwriting is correct.', wrong: { 1: 'Type 2 would preserve typo history nobody wants and bloat the dim.', 2: 'Type 3 keeps only one previous value — still unnecessary complexity for a typo.', 3: 'Type 4 history table is overkill for a single-field typo.' } },
                    { scenario: 'Finance asks: revenue by customer segment AS-AT the transaction date, segment changes frequently.', correct: 1, explanation: 'Type 2: new row per segment version with effective dates, fact joined on time-window — this is the textbook use case.', wrong: { 0: 'Overwriting segments rewrites history; historical revenue re-attributes to today’s segments, silently wrong.', 2: 'Type 3 keeps only the immediately previous segment — older historical questions fail.', 3: 'Type 4 stores events separately; it does not give the point-in-time join semantics you need.' } },
                    { scenario: 'Product line changed SKU taxonomy 3 years ago; you need both old and new taxonomy queries for 6 months.', correct: 2, explanation: 'Type 3 fits a known, bounded transition: current_taxonomy + previous_taxonomy columns make both views trivially available without full Type 2 history.', wrong: { 1: 'Type 2 would work but is heavier than a one-column previous value when only two snapshots matter.', 0: 'Type 1 would destroy the old taxonomy before the migration window ends.', 3: 'Type 4 would archive change events — more machinery than a single-transition question warrants.' } },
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
                  'SCD Type 1: overwrite; no history.',
                  'SCD Type 2: new row per change with effective_from/to and is_current.',
                  'SCD Type 3: one or more previous_ columns for a bounded change set.',
                  'SCD Type 4: history kept in a separate table, dim is current-only.',
                  'SCD Type 6 (1+2+3): current column, versioned row, previous column.',
                  'Effective dating: non-overlapping effective_from / effective_to ranges.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Type 1 = overwrite; Type 2 = versioned rows with effective dating; Type 3 = one previous value.',
          'IS DISTINCT FROM is the correct change-detection predicate (NULL-safe).',
          'Never effective_to a Type 2 row with a NULL — use the 9999-12-31 sentinel.',
          'Type 2 on volatile or junk attributes bloats the dimension; mix types per attribute.',
          'Not-matched-by-source handling (soft-delete) preserves historical fact joins.',
        ],
        terminology: [
          { term: 'SCD', def: 'Slowly Changing Dimension — pattern for handling attribute changes over time' },
          { term: 'Effective dating', def: 'from/to window making each version non-overlapping' },
          { term: 'is_current', def: 'Boolean flag selecting the active Type 2 version' },
          { term: 'IS DISTINCT FROM', def: 'NULL-safe inequality (ANSI SQL), essential for change detection' },
          { term: 'Type 6', def: 'Hybrid of Types 1, 2 and 3 on one dimension' },
          { term: 'Soft delete', def: 'Marking an entity inactive rather than deleting, to preserve joins' },
        ],
        mentalModel: 'Type 1 repaints the sign, Type 2 mounts a new plaque, Type 3 keeps one plaque stacked behind.',
        thirtySecondAnswer:
          'SCD types decide what history a dimension must preserve. Type 1 overwrites — right for corrections and non-analytical attributes. Type 2 adds a new row with effective_from/to and is_current, so facts join to the attribute as it was at event time — right for segment, region, tier. Type 3 keeps only one previous value in an extra column, useful for bounded migrations. In practice I mix types per attribute: Type 2 on analytics-relevant ones, Type 1 on volatile contact fields. The implementation is a MERGE matching on natural key + is_current, with NULL-safe IS DISTINCT FROM change detection, close-then-insert on the changed rows, and a soft-delete path for not-matched-by-source.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is IS DISTINCT FROM required in an SCD merge rather than the usual != ?',
            answer: 'Standard SQL treats NULL asymmetrically in comparisons — NULL != NULL is NULL (not true), and a value != NULL is also NULL. So a segment changing from NULL to "VIP" (or vice versa) would not register as a change. IS DISTINCT FROM is NULL-safe and returns a real boolean, so every semantic change is caught.',
            explanation: 'A specific, frequently-missed correctness detail.',
            testing: 'Do you know SQL corner cases or only the pattern.',
            commonWrong: 'Using != and silently dropping NULL→value changes as "no change".',
          },
          {
            kind: 'concept',
            question: 'What breaks if you implement Type 2 with overlapping effective dates?',
            answer: 'A point-in-time join matches two rows — revenue gets double-counted, and one fact row can fan out. Correctness fixes: exclusive upper bound (effective_to = version starts - 1 day, or half-open [from, to) intervals), a unique constraint on (nk, effective_from), and a nightly check that at most one is_current row exists per natural key.',
            explanation: 'Fan-out is the classic silent data corruption.',
            testing: 'Consequences of schema carelessness.',
            commonWrong: 'Listing the bug as "duplicates" without the double-count consequence.',
          },
          {
            kind: 'concept',
            question: 'What exactly does Type 4 solve that plain Type 2 doesn’t?',
            answer: 'It keeps the dimension current-only (small, fast, broadcast-friendly) while pushing full history into a separate table. Useful when Type 2 would explode row count on a huge or volatile dim (e.g. 100M customers with frequently-changing attributes), and Type 2 history is only queried occasionally by analysts, not the hot BI path.',
            explanation: 'A performance-driven hybrid choice.',
            testing: 'Beyond the canonical textbook types.',
            commonWrong: 'Treating Type 4 as a rare footnote — it is the practical answer for huge dims.',
          },
          {
            kind: 'scenario',
            question: 'A nightly SCD merge failed halfway: half the dimension has yesterday’s changes, half has none. What now?',
            answer: 'The MERGE is meant to be transactional — if the engine wrapped it in one transaction, ROLLBACK restores consistency; if it ran in a non-ACID store or as separate statements, you have partial state. Fix by re-running the MERGE idempotently: it matches and updates whatever is stale, and leaves already-updated rows untouched. Never "hand-fix" specific rows.',
            explanation: 'Recovery in the real world with idempotency, the actual skill.',
            testing: 'Operational correctness under failure.',
            commonWrong: 'Proposing ad-hoc UPDATE statements that bake inconsistencies in.',
          },
          {
            kind: 'scenario',
            question: 'A Type 2 dimension has 500M rows and 30M version-rows created per month. Query performance is dying. What are your options?',
            answer: 'Move current-only to a narrow materialised view or a Type 4 design with history in a partitioned archive table; cluster/partition the Type 2 table by natural key and effective_from so historical joins prune; keep the hot columns (segment, tier) in a separate denormalised column on the fact (Type 6) if BI reads mostly current+recent; and consider a bridge table that pre-resolves fact→version joins. Never cluster by is_current — it has terrible selectivity.',
            explanation: 'A senior-level design trade-off.',
            testing: 'Practical performance thinking on a real-scale table.',
            commonWrong: 'Adding more indexes without addressing the fundamental fan-out and partition-pruning problem.',
          },
          {
            kind: 'followup',
            question: 'How would you test an SCD Type 2 implementation?',
            answer: 'Two things: correctness of ranges — no overlaps, no gaps, exactly one is_current per natural key, effective_from monotonic; and point-in-time reproducibility — pick an event, join to the dim as-of that date, and verify against a manually-computed expected result. Plus a regression: change an attribute twice on the same day, verify both versions appear (a classic race).',
            explanation: 'Testing is the unglamorous skill interviews love.',
            testing: 'Whether they can validate their own modelling work.',
            commonWrong: 'Trusting MERGE success as the test, or only counting rows.',
          },
        ],
        sources: [
          { label: 'Kimball SCD techniques', url: 'https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/slowly-changing-dimension/' },
          { label: 'Snowflake MERGE', url: 'https://docs.snowflake.com/en/sql-reference/sql/merge' },
        ],
      },
      {
        id: 'data-indexing',
        title: 'Indexing Basics for Data Engineers',
        priority: 'good',
        minutes: 11,
        summary:
          'An index is a pre-sorted side structure letting the database jump to rows instead of scanning them — B-tree for range/point lookups, hash for equality, and clustering/partitioning for warehouses. Cost: every write must update every index.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Reading a book without an index means walking every page to find "chapters about Kafka". The index is the back-of-book index: sorted keywords with page numbers, so you jump straight there. Every new paragraph must also update the index — that’s the write cost.',
              },
              {
                type: 'table',
                headers: ['', 'B-tree index', 'Hash index', 'Clustered/Partitioned'],
                rows: [
                  ['Queries served', 'Equality + range (<, >, BETWEEN, LIKE-prefix)', 'Equality only', 'Partition pruning; zone-map range pruning'],
                  ['Order preserved', 'Yes', 'No', 'By storage layout'],
                  ['Typical engine', 'Postgres/MySQL/SQL Server', 'In-memory engines, Postgres hash', 'Snowflake/BigQuery/Spark files'],
                  ['Write cost', 'Per-INSERT index maintenance', 'Cheap', 'Cheap, but re-clustering is expensive'],
                  ['Real DE use', 'Serving store, OLTP CDC keys, airflow DB', 'Cache/key-value stores', 'Lake partitions, clustering keys'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'As a data engineer you spend most of your time in columnar warehouses, where "indexing" is really partitioning + clustering + zone maps. But you still touch B-trees in the OLTP source (CDC replica lag), in the orchestrator’s metadata DB, and in serving stores — so both mindsets matter.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'How a B-tree lookup and a warehouse prune differ',
            blocks: [
              {
                type: 'steps',
                title: 'B-tree point lookup (OLTP path)',
                steps: [
                  { title: 'Parse & plan', detail: 'Optimiser sees the predicate matches index on (customer_id, order_ts) — a composite key.' },
                  { title: 'Descend 3–4 levels', detail: 'Each node is one readable page; branching factor ~hundreds means 5 levels support millions of rows.' },
                  { title: 'Range scan within the tree', detail: 'Leaves are a doubly-linked list, so a BETWEEN range is a sequential walk over relevant leaves only.' },
                  { title: 'Heap/table fetch', detail: 'Non-clustered indexes store row pointers; each match may incur a random table read (which is why covering indexes matter for hot OLTP queries).' },
                ],
              },
              {
                type: 'steps',
                title: 'Warehouse scan pruning (OLAP path)',
                steps: [
                  { title: 'Partition elimination', detail: 'Query on date = 2024-05-12 hits one partition directory / one micro-partition set — the whole rest of the table is never opened.' },
                  { title: 'Zone-map / segment pruning', detail: 'Per-block min-max stats let the engine skip blocks whose ranges cannot match (Snowflake micro-partitions, Parquet row-group stats, Iceberg manifest statistics).' },
                  { title: 'Columnar scan', detail: 'Only required columns are read, in vectorised form, compressed if possible.' },
                  { title: 'Clustering as a service', detail: 'Snowflake clustering keys / BigQuery partitioning+clustering keep pruning effective as data grows; they are managed for you but billed.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Warehouse side: partition + cluster instead of an index',
                code: `-- BigQuery: partition by day, cluster by the frequent join/filter keys
CREATE TABLE analytics.fact_sales
PARTITION BY DATE(order_ts)
CLUSTER BY customer_id, store_id
AS SELECT * FROM staging.fact_sales;

-- Snowflake: clustering key on the column in most filters
ALTER TABLE analytics.fact_sales
  CLUSTER BY (DATE_TRUNC('month', order_ts), customer_id);`,
              },
              {
                type: 'qa',
                question: 'When NOT to build an index?',
                answer: 'When the query pattern is unpredictable ad-hoc analytics (indexes would multiply maintenance cost with no prune benefit over columnar scans), when the table is write-heavy and reads are rare, or when the same predicate is better served by partition pruning or clustering.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which access structure?',
                  options: ['B-tree index', 'Hash index', 'Partition + clustering', 'No index — just more compute'],
                  scenarios: [
                    { scenario: 'Order-service must look up an order in 2ms by order_id, 50k writes/sec.', correct: 0, explanation: 'B-tree on order_id: O(log n) with row-pointer, ideal for hot point lookups on a serving/OLTP store.', wrong: { 1: 'Hash only supports equality — fine here, but range queries and pagination break; B-tree is the safer default.', 2: 'A warehouse partition is not a lookup service; the workload is not analytical.', 3: 'More compute does not fix a missing access path for a 2ms SLA.' } },
                    { scenario: 'Fact table has 10 years of data; 95% of queries filter the last 90 days by customer_id.', correct: 2, explanation: 'Partition by date + cluster by customer_id — range-based partition pruning plus clustered layout delivers the pruning without any index maintenance.', wrong: { 0: 'B-tree does not exist the same way in columnar warehouses; and 10-year index maintenance is wasteful.', 1: 'Hash partitioning cannot prune by date range.', 3: 'Simply scanning 10 years of data on every query is a cost explosion.' } },
                    { scenario: 'One-off migration job reads a 2TB table once; queries are ad-hoc.', correct: 3, explanation: 'For a single-touch job, index setup costs more than the scan itself — a straight parallel scan is the right answer.', wrong: { 0: 'Building a B-tree on 2TB for one run is wasted cost and time.', 2: 'Clustering 2TB for a single pass is paid compute with no return.' } },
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
                  'B-tree: sorted tree index with high branching factor; supports equality and ranges.',
                  'Composite / covering index: multi-column index that also "covers" selected columns, avoiding heap reads.',
                  'Clustered index: index order = table physical order (one per table).',
                  'Clustering key (warehouse): Snowflake/BigQuery column order for zone-map effectiveness.',
                  'Partition pruning / zone maps: skipping whole blocks by metadata, the columnar engine’s "index".',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'B-tree serves point + range lookups at O(log n); hash serves equality only.',
          'Every index is paid for on every write — indexes are not free.',
          'In columnar warehouses, "indexing" is partitioning + clustering + zone maps, managed by the engine.',
          'Cluster on high-selectivity, frequently-filtered columns; never cluster on low-selectivity booleans.',
          'One-off jobs rarely justify indexes or clustering — cost the maintenance, not the instinct.',
        ],
        terminology: [
          { term: 'B-tree', def: 'Sorted multi-level index for point/range lookups' },
          { term: 'Covering index', def: 'Index containing all query-needed columns, avoiding heap fetch' },
          { term: 'Clustered index', def: 'Index whose order defines the table’s physical order' },
          { term: 'Zone map', def: 'Per-block min/max metadata enabling scan pruning' },
          { term: 'Clustering key', def: 'Warehouse-defined column order for prune effectiveness' },
        ],
        mentalModel: 'Index = the book’s back-of-book index; warehouse pruning = knowing which shelf a topic sits on. Different levels of skip.',
        thirtySecondAnswer:
          'An index is a pre-sorted side structure trading write cost for faster reads. B-trees are the default: they serve equality and range lookups in log-time, and composite or covering indexes avoid heap fetches on hot paths. Hash indexes handle only equality, but cheaply. In columnar warehouses like Snowflake or BigQuery you typically don’t build B-tree indexes — you get point lookups through partitioning and clustering keys with zone-map pruning. My rule: index for known, frequent, latency-sensitive access patterns; cluster and partition for analytical scan pruning; and never build either for a one-off job where a straight parallel scan is cheaper.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does a composite index order matter?',
            answer: 'A B-tree on (a, b) is sorted by a first, then b: it can serve predicates on a alone or both a and b, but not a predicate on b alone — that becomes a full index scan. Column order should put the most-selective, most-frequently-filtered column first, with range predicates last (a range on the first column makes the second unusable for pruning).',
            explanation: 'Concrete mechanics of a widely-misunderstood rule.',
            testing: 'Do you know how indexes actually work.',
            commonWrong: 'Assuming any column order works as long as all columns are present.',
          },
          {
            kind: 'concept',
            question: 'Snowflake doesn’t have user-defined indexes. Why, and what replaces them?',
            answer: 'Snowflake is columnar and micro-partitioned: every partition stores per-column min/max zone maps automatically, and the query optimiser prunes at query time using those stats. Clustering keys let you re-shape micro-partitions around hot columns for better pruning. So pruning is automatic + optional reorganisation, not per-query index maintenance.',
            explanation: 'Architecture-level understanding, not rote.',
            testing: 'How columns-as-indexes thinking actually works.',
            commonWrong: 'Saying "Snowflake is just slow for point lookups" — it does point lookups via partition+zone-map pruning very effectively.',
          },
          {
            kind: 'concept',
            question: 'What does an index cost on a write path?',
            answer: 'Every INSERT/UPDATE/DELETE must update every index on the affected keys and maintain B-tree balancing — in hot OLTP, indexes can add 30–50% write overhead and lock contention. In warehouses, heavy index/clustering maintenance is why bulk loads prefer sorted-by-partition write patterns (e.g. write clustered Parquet once, avoid constant re-clustering).',
            explanation: 'The trade-off behind every index decision.',
            testing: 'Balanced engineering judgement.',
            commonWrong: 'Treating indexes as pure win.',
          },
          {
            kind: 'scenario',
            question: 'Your Airflow metadata DB (Postgres) grew to 200GB and scheduler queries are slow. What do you do?',
            answer: 'Diagnose with EXPLAIN on the slow query. Standard wins: clear old `dag_run`/`task_instance` rows (Airflow has a DB Cleanup API), vacuum/analyze, ensure indexes on run_id / dag_id / state, and consider table partitioning by execution_date on task_instance. In 2.x+ check `schedule_interval` indexes and the `serialized_dag` bloat.',
            explanation: 'Hands-on operational indexing.',
            testing: 'Have you actually tuned a Postgres-based system.',
            commonWrong: 'Suggesting "add a RAM disk" or "reindex everything" without diagnosis.',
          },
          {
            kind: 'scenario',
            question: 'A fact table has a single huge customer dimension join and no partitioning. Ad-hoc queries always filter to a small time range. Two options: index the join key, or partition by date. Pick and justify.',
            answer: 'Partition by date. Time-range pruning removes 99% of the scan, is free at query time, costs only storage layout rather than an index maintenance tax across years, and stays effective for new data forever. An index on the join key would help any single customer lookup but not time-range pruning — and in a columnar warehouse, partition pruning plus a hash join on a small dim is almost always cheaper for BI-style queries.',
            explanation: 'The "which access structure" decision under real constraints.',
            testing: 'Can you reason about access path economics.',
            commonWrong: 'Defaulting to an index because "indexes make queries faster".',
          },
          {
            kind: 'followup',
            question: 'When would you still build a B-tree in a warehouse context?',
            answer: 'In the serving or metadata layers: Airflow’s Postgres DB, a serving cache or Redis-like store, a lookup microservice, or a CDC replica you query interactively. Snowflake/BigQuery tables themselves rarely need one — but the surrounding OLTP and serving estate absolutely does.',
            explanation: 'Full-architecture view, not tool isolation.',
            testing: 'Whether they know where each tool belongs.',
            commonWrong: "Claiming 'warehouses have no indexes at all'.",
          },
        ],
        sources: [
          { label: 'PostgreSQL indexes', url: 'https://www.postgresql.org/docs/current/indexes.html' },
          { label: 'BigQuery partitioned & clustered tables', url: 'https://cloud.google.com/bigquery/docs/partitioned-tables' },
          { label: 'Snowflake clustering keys', url: 'https://docs.snowflake.com/en/user-guide/tables-clustering-keys' },
        ],
      },
    ],
  },
  {
    id: 'data-m3',
    title: 'Data Pipelines',
    blurb: 'Full vs incremental loads, CDC, schema evolution, validation, lineage, retries & idempotency — the moving parts of every pipeline.',
    lessons: [
      {
        id: 'data-full-incremental',
        title: 'Full vs Incremental Loads',
        priority: 'must',
        minutes: 12,
        summary:
          'Full load re-reads and replaces everything (simple, safe, expensive); incremental load moves only what changed since the last run (cheap, complex, must be idempotent). Production systems usually start full and only go incremental when data size forces it.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Full load = photocopying the whole book every morning. Incremental = you keep a bookmark and only photocopy pages added since yesterday. Incremental is efficient until someone removes a page without telling you — then you never notice, because you only read new pages.',
              },
              {
                type: 'table',
                headers: ['', 'Full load', 'Incremental load'],
                rows: [
                  ['What moves', 'Entire source every run', 'Only changed rows (append/merge)'],
                  ['Cost', 'Proportional to total size', 'Proportional to change rate'],
                  ['Complexity', 'Low', 'High — watermarking, dedupe on re-run'],
                  ['Correctness', 'Idempotent by construction', 'Must be designed for retries'],
                  ['Detects deletes', 'Yes implicitly', 'No (needs CDC or soft-delete signal)'],
                  ['Typical use', 'Small dims, resets, backfills', 'Large facts, events, high-volume sources'],
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Run 1 (full)', packet: 'all rows', narration: 'Baseline full load', detail: 'Load the complete table once, with a high-watermark logged (max updated_at, or LSN from the log).' },
                    { node: 'Store watermark', packet: 'WM = 2024-05-12T14:03:22', narration: 'Persist the checkpoint', detail: 'A watermark (or LSN / offset) is durable pipeline state — without it, incremental has no anchor.' },
                    { node: 'Run 2 (increment)', packet: 'WHERE updated_at > WM', narration: 'Fetch changes only', detail: 'Use > with overlap margin (or >= with dedupe) so in-flight writes at WM are not lost.' },
                    { node: 'Merge to target', packet: 'upsert', narration: 'Insert-or-update at target', detail: 'MERGE / INSERT ON CONFLICT so re-runs are idempotent.' },
                    { node: 'Advance watermark', packet: 'WM = new max', narration: 'Commit checkpoint', detail: 'Advance only after the merge commits, and log the old value for replay.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The overlap problem',
                text: 'A row committed at exactly the watermark boundary may have `updated_at` equal to WM but not have existed in your previous read. Standard fix: read with `> WM - overlap` (or `>=`) and dedupe on MERGE — duplicates are cheap to handle, lost rows are not.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Incremental design details',
            blocks: [
              {
                type: 'code',
                lang: 'sql',
                caption: 'Incremental MERGE with a 1-day overlap margin',
                code: `MERGE INTO fact_orders AS f
USING (
  SELECT *
  FROM src.orders
  WHERE updated_at > :last_watermark - INTERVAL '1' DAY   -- overlap margin
) AS s
  ON f.order_id = s.order_id
WHEN MATCHED
  AND f.updated_at <= s.updated_at                        -- only apply newer versions
  THEN UPDATE SET
       order_status = s.order_status,
       updated_at   = s.updated_at
WHEN NOT MATCHED
  THEN INSERT (order_id, order_status, updated_at)
       VALUES (s.order_id, s.order_status, s.updated_at);`,
              },
              {
                type: 'steps',
                title: 'How to choose a change-detection mechanism',
                steps: [
                  { title: 'Updated_at column available?', detail: 'Cheapest: timestamp watermark. Risks: timezone drift, values backdated in updates, missing hard deletes.' },
                  { title: 'Monotonic ID / LSN available?', detail: 'Auto-increment ID or WAL LSN is more reliable than timestamps (no clock skew, immune to backdating). CDC tools like Debezium key on LSN.' },
                  { title: 'Source supports the log?', detail: 'Real CDC (Debezium, Fivetran, DMS) reads the transaction log — gets inserts, updates and deletes with low source impact. Prefer it when the source exposes WAL/binlog.' },
                  { title: 'Append-only events?', detail: 'No incremental needed at all: events are naturally incremental; your job is dedupe/idempotency at the sink, not change detection.' },
                  { title: 'None of the above?', detail: 'Full reload nightly, or hash-comparison over snapshots (expensive). This is the honest fallback when the source is a poorly-behaved SaaS API.' },
                ],
              },
              {
                type: 'qa',
                question: 'Why does an incremental load that "just appends" still need idempotency?',
                answer: 'Because retries are the normal case, not the exception: a job that fails after partially landing a batch will run again, and a re-run must not duplicate rows. Exactly-once in a distributed world is really "at-least-once + idempotent sink".',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Production pattern: small reference tables (dim_region, dim_product) reload fully each night — cheap and always consistent. The 2-billion-row fact_orders table runs CDC via Debezium into Kafka, then MERGEs hourly into warehouse fact. A scheduled weekly "consistency audit" compares row counts and checksums (per-partition) to catch drift that incremental loads slowly accumulate.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Pick the load pattern',
                  options: ['Full load', 'Timestamp watermark', 'CDC from WAL', 'Append-only + dedupe'],
                  scenarios: [
                    { scenario: 'dim_store: 400 rows, updated a few times a year by one analyst.', correct: 0, explanation: 'Full load a tiny slowly-changing table each run — cheap, always correct, zero change-detection machinery.', wrong: { 1: 'For 400 rows the watermark machinery costs more complexity than the savings.', 2: 'CDC tooling for a 400-row table is an operational elephant.', 3: 'Store dimensions get updated in place, not appended.' } },
                    { scenario: 'Postgres `orders` table gets UPDATEs and DELETEs; business needs deletions reflected within an hour.', correct: 2, explanation: 'Log-based CDC sees deletes directly — timestamp watermarks cannot, and polling for deletes means comparing full snapshots each run.', wrong: { 1: 'Timestamp watermarks cannot see hard deletes — they would persist forever as stale rows.', 0: 'A full reload of a large orders table hourly is too expensive.', 3: 'Orders are updated in place, not append-only.' } },
                    { scenario: 'Clickstream events arrive from a mobile SDK with possible network retries (duplicates).', correct: 3, explanation: 'Append-only ingestion plus dedupe at the sink (by event_id or key-time-window) is the standard path; the producer retries are expected.', wrong: { 2: 'There is no WAL to CDC — events are their own log stream.', 1: 'No updated_at to watermark; dedupe is the mechanism, not watermarking.', 0: 'Full reload of an append-only event log is a category error.' } },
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
                  'Watermark: durable checkpoint (timestamp/LSN/offset) anchoring an incremental run.',
                  'MERGE / upsert: insert-or-update so re-runs are idempotent.',
                  'Truncate-and-reload: a full load pattern that empties the target before writing.',
                  'Soft-delete flag: source-side marker so incremental loads can see deletions.',
                  'Consistency audit: scheduled reconciliation comparing source and warehouse counts/checksums.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Full loads are idempotent by construction; incremental loads only work if MERGEs and retries are designed for.',
          'A watermark must be durable and advanced only after the target write commits.',
          'Timestamp watermarks miss hard deletes and race with in-flight commits — use overlap margin, prefer CDC when the source exposes a log.',
          'Append-only data needs dedupe at the sink, not change detection at the source.',
          'Schedule reconciliation audits — incremental load drift is slow and silent.',
        ],
        terminology: [
          { term: 'Watermark', def: 'Persisted high-water mark anchoring what has been processed' },
          { term: 'Idempotency', def: 'Re-running produces the same result as the first run' },
          { term: 'Truncate-and-reload', def: 'Full-load pattern: DROP/TRUNCATE + insert' },
          { term: 'Soft delete', def: 'Flagging rows inactive rather than deleting them' },
          { term: 'Consistency audit', def: 'Scheduled count/checksum reconciliation between source and target' },
        ],
        mentalModel: 'Incremental load = a bookmark in a book; if a page is removed before your bookmark, you never notice it.',
        thirtySecondAnswer:
          'Full load re-reads and replaces the entire source: simple, idempotent by construction, catching deletes implicitly, but cost scales with total size. Incremental loads move only changes since a durable watermark — much cheaper at scale, but they must handle retries idempotently (MERGE + overlap margin), cannot see hard deletes, and can slowly drift from the source. My defaults: full-load small dims and any time cost is irrelevant, use log-based CDC for mutable large tables with deletes, use append-plus-dedupe for event streams, and always run a scheduled reconciliation audit to catch drift.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is full load still worth using sometimes, despite the cost?',
            answer: 'It is idempotent by construction, catches deletes and drift implicitly, and has no failure-mode complexity around watermarks and retries. For small dims, resets, backfills, and untrustworthy APIs, the simplicity is worth the scan — and it is the honest fallback when change detection is not available.',
            explanation: 'Correctness and simplicity, not just laziness.',
            testing: 'Engineering judgement, not tool reflex.',
            commonWrong: 'Blanket "full load is always wasteful", or not realising it is the fallback when change detection is absent.',
          },
          {
            kind: 'concept',
            question: 'What exactly is a watermark (as opposed to a timestamp)?',
            answer: 'A watermark is the durable, transactionally-advanced checkpoint that marks what a pipeline has processed — it may be a timestamp, an LSN, or a Kafka offset, but the key is it is persisted pipeline state advanced only after the downstream commit. A timestamp is just a column value; the watermark is the mechanism built on top.',
            explanation: 'Precision on pipeline state, not a buzzword.',
            testing: 'Whether they understand the state pipeline.',
            commonWrong: 'Treating "updated_at" as the watermark without describing durable checkpointing.',
          },
          {
            kind: 'concept',
            question: 'Why do incremental loads need an overlap margin, and what do duplicates cost?',
            answer: 'Two reasons: writes committed in a narrow window near the watermark may not appear in that read but will in the next (overlap catches them), and re-runs after a partial failure will re-read the same window (idempotency absorbs them). Duplicates are cheap to dedupe at MERGE; misreading an in-flight update (row not yet visible, or committed just after WM) is the real cost the margin exists to prevent.',
            explanation: 'The core correctness reasoning of incremental loads.',
            testing: 'Do you understand the actual failure modes.',
            commonWrong: 'Assuming `WHERE updated_at > WM` catches all rows; it misses in-flight and boundary commits.',
          },
          {
            kind: 'scenario',
            question: 'An incremental load is running behind by 6 hours and the stakeholder wants "now". Options?',
            answer: 'Options: increase the incremental frequency (if the source allows), run a mini backfill of the lagging window on top of the normal schedule (never skip watermarks), or temporarily parallelise the affected date range with a partitioned write. What NOT to do: truncate-and-reload the whole warehouse for an hour of fresher data, or restart the pipeline without checkpointing.',
            explanation: 'Trade-off reasoning under operational pressure.',
            testing: 'Whether they can unblock stakeholders without risking correctness.',
            commonWrong: 'Running a full reload to "catch up" — overkill and expensive.',
          },
          {
            kind: 'scenario',
            question: 'Production detects 0.4% row mismatch between source and warehouse fact table. How do you investigate?',
            answer: 'First localise: compare per-partition/per-day counts (or checksums) to find the drift window. Common causes for that window: overlap margin too small (boundary rows missed), a source backfill that rewrote older rows with your watermark already past them, timezone skew between source and pipeline, or hard deletes not handled. Fix by targeted re-load of the affected windows, then tighten the watermark / CDC to prevent recurrence.',
            explanation: 'Diagnosis-first engineering, not random retries.',
            testing: 'Debug methodology and incremental-load failure modes.',
            commonWrong: 'Rerunning the whole pipeline or "fixing it with more compute".',
          },
          {
            kind: 'followup',
            question: 'When would you use a snapshot-delta load instead of either pattern?',
            answer: 'When the source only gives you a full snapshot with no change marker (a daily CSV drop). You compare snapshot N+1 against snapshot N (hash over key columns / MERGE on diff) and emit only the changes. Costly but unavoidable — and the reason a data contract that requires updated_at is worth negotiating.',
            explanation: 'The pragmatic pattern for uncooperative sources.',
            testing: 'Breadth of load patterns.',
            commonWrong: 'Not knowing this pattern, or saying "it is impossible" without it.',
          },
        ],
        sources: [
          { label: 'PostgreSQL MERGE', url: 'https://www.postgresql.org/docs/current/sql-merge.html' },
          { label: 'Snowflake MERGE', url: 'https://docs.snowflake.com/en/sql-reference/sql/merge' },
        ],
      },
      {
        id: 'data-cdc',
        title: 'Change Data Capture (CDC)',
        priority: 'must',
        minutes: 13,
        summary:
          'CDC reads committed changes from the database transaction log (WAL/binlog) and streams them downstream — the reliable bridge between OLTP and analytics, capable of seeing inserts, updates and deletes with minimal source impact.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Instead of asking the chef what he cooked today (SELECT polling), you stand behind him reading the recipe log as he writes it (CDC from WAL). You see every dish as it is finished, including discarded ones (deletes), without interrupting the kitchen.',
              },
              {
                type: 'table',
                headers: ['Method', 'How it works', 'Pros', 'Cons'],
                rows: [
                  ['Log-based CDC (Debezium, Fivetran, DMS)', 'Watches WAL/binlog', 'Sees all ops incl DELETE; low source impact; ordered', 'Needs log access; some DDL ops need handling'],
                  ['Query-based / watermark', 'Polls WHERE updated_at > :wm', 'Simple, no log access', 'Misses deletes; races with in-flight commits; source load'],
                  ['Trigger-based', 'DB triggers write a change table', 'App-agnostic', 'High write overhead; brittle under DDL'],
                  ['Snapshot diff', 'Hash two full snapshots', 'Works on any source', 'Expensive O(N) per run'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'CDC is standard because timestamp-watermark replication is structurally incomplete: it cannot see hard deletes and gets confused by backdated updates and in-flight commits. Log-based replication is what the database itself uses for replicas — reusing it is not heroics, it is the correct architecture.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Postgres WAL', packet: 'change records', narration: 'Source of truth for committed changes', detail: 'Every committed transaction appends WAL entries; the database itself uses them for replicas, so they are guaranteed-ordered and complete.' },
                    { node: 'Decoding / logical slot', packet: 'row events', narration: 'Logical decoding exposes rows', detail: 'PG logical replication slots (or MySQL binlog with ROW format) turn log bytes into per-row insert/update/delete records with LSN ordering.' },
                    { node: 'Debezium connector', packet: 'Kafka messages', narration: 'Wrapped with keys & metadata', detail: 'Messages carry `op` (c/u/d), `before`/`after` images, source LSN and table — enough for any downstream consumer to merge correctly.' },
                    { node: 'Kafka topic per table', packet: 'key = PK, ordered', narration: 'Per-table ordered stream', detail: 'Partitioning by primary key guarantees per-row order — updates of the same row never arrive out of sequence across partitions.' },
                    { node: 'Sink (Delta/Iceberg MERGE)', packet: 'apply changes', narration: 'Upsert into analytics table', detail: 'Sink uses op and after-image to merge; deletes are applied as delete-key operations.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Getting CDC right operationally',
            blocks: [
              {
                type: 'steps',
                title: 'Initial snapshot + streaming',
                steps: [
                  { title: 'Snapshot phase', detail: 'Debezium takes a consistent snapshot (typically REPEATABLE READ / explicit transaction) of existing rows and writes them as synthetic "read" events. Without this, streaming-only misses the current state of pre-existing rows.' },
                  { title: 'Handoff to WAL offset', detail: 'The snapshot is tagged with the LSN/binlog position it was taken at; streaming resumes from that exact offset so no change between snapshot and stream is lost.' },
                  { title: 'Continuous streaming', detail: 'The connector tracks a replication slot with a committed LSN. Slot liveness matters: an abandoned slot holds WAL on the source and eventually fills the disk — monitor and drop dead slots.' },
                  { title: 'Schema changes', detail: 'ADD COLUMN is additive and safe (new field in event). Type changes or renames are breaking: coordinate with a schema migration or restart-with-snapshot (expensive).' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Reading a Debezium-style event in a sink model (the "flatten" pattern)',
                code: `-- Kafka topic 'postgres.public.orders' → sink model
SELECT
  CASE op WHEN 'c' THEN 'insert'
          WHEN 'u' THEN 'update'
          WHEN 'd' THEN 'delete'
          ELSE 'snapshot' END        AS change_op,
  after.order_id,
  after.order_status,
  after.updated_at,
  source.lsn,                        -- ordering within source
  source.ts_ms                       -- change timestamp, not processing time
FROM (
  SELECT
    value:op::STRING                 AS op,
    value:after:order_id::NUMBER     AS order_id,
    value:after:order_status::STRING AS order_status,
    value:after:updated_at::TIMESTAMP_NTZ AS updated_at,
    value:source:lsn::STRING         AS lsn,
    value:source:ts_ms::NUMBER       AS ts_ms
  FROM bronze_dbz.public_orders
);`,
              },
              {
                type: 'qa',
                question: 'Why partition a CDC topic by primary key?',
                answer: 'To guarantee per-row ordering. Two partitions could receive an update and its subsequent delete in the wrong sequence; partitioning by key keeps all changes of one entity ordered, which is what any MERGE sink relies on.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The tombstone message',
                text: 'Kafka log compaction removes old values of a key but keeps an empty "tombstone" message, so the key’s existence persists. When a row is deleted and you expect a delete event downstream, the tombstone is how it arrives — a sink that silently ignores empty messages will miss deletes. Also note: retention-based cleanup on a non-compacted topic will expire old events, so a long-unread CDC topic can lose history.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Replication challenge',
                  options: ['CDC from log', 'Timestamp watermark', 'Snapshot diff', 'Trigger-based change table'],
                  scenarios: [
                    { scenario: 'Production MySQL with deletes nightly; business needs deletes within an hour and low source load.', correct: 0, explanation: 'Log-based CDC captures DELETE ops from the binlog, gives ordered row events, and reads the log rather than the table — exactly the requirement.', wrong: { 1: 'Watermarking cannot observe deletes at all.', 2: 'Snapshot diffing works but costs a full table read per run — expensive at a per-hour cadence.', 3: 'Triggers on every write add overhead to a hot production DB.' } },
                    { scenario: 'Source is an old Postgres instance where you cannot enable logical replication or add extensions.', correct: 1, explanation: 'Without log access, a timestamp watermark (with updated_at discipline and a soft-delete flag) is the honest fallback; state the limitations explicitly.', wrong: { 0: 'CDC requires the log mechanism; you cannot do "CDC-like" without it.', 2: 'Diffing a large Postgres table every run is expensive and still misses in-flight races.', 3: 'Triggers require DDL privileges you don’t have.' } },
                    { scenario: 'Source is a legacy REST API with no change markers, updated daily, dataset about 500k rows.', correct: 2, explanation: 'Snapshot diff with an entity hash is the only reliable mechanism — no log, no updated_at, moderate size makes a daily full-pull tolerable.', wrong: { 0: 'No transaction log to read.', 1: 'No change marker in the API response.', 3: 'Triggers are a DB-side pattern, not applicable to REST.' } },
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
                  'Replication slot (Postgres): the log position a consumer holds — abandoned slots grow WAL.',
                  'LSN (log sequence number): monotonically increasing log offset, the CDC ordering key.',
                  'Debezium: the open-source CDC connector family (MySQL/PG/MongoDB etc.).',
                  'Tombstone: Kafka compaction marker for a deleted key.',
                  'Snapshot phase: initial consistent full read before streaming begins.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Log-based CDC is the reliable mechanism — it sees deletes, is ordered, and has low source impact.',
          'Timestamp watermarking is the fallback when the log is unavailable; state its limitations explicitly.',
          'Partition CDC topics by primary key to guarantee per-row ordering.',
          'Monitor replication slots — an abandoned slot holds WAL and can fill the source disk.',
          'Tombstones exist because delete events still need to travel through log compaction.',
        ],
        terminology: [
          { term: 'CDC', def: 'Change Data Capture — reading committed change events from the transaction log' },
          { term: 'LSN', def: 'Log sequence number, the order key within a CDC stream' },
          { term: 'Debezium', def: 'OSS CDC connector family reading Postgres/MySQL/MongoDB logs' },
          { term: 'Tombstone', def: 'Kafka key-deletion marker retained by log compaction' },
          { term: 'Replication slot', def: 'Postgres mechanism tracking a consumer’s WAL position' },
        ],
        mentalModel: 'Stand behind the chef and read the recipe log as it is written, rather than asking him what he cooked.',
        thirtySecondAnswer:
          'CDC reads committed changes from the database transaction log via logical decoding (Debezium for Postgres WAL / MySQL binlog) and streams them to Kafka or a sink as ordered per-key row events with op (insert/update/delete) and before/after images. It beats timestamp watermarking because it sees hard deletes, avoids in-flight commit races, and keeps ordering by LSN partitioned by primary key — while applying minimal load on the source. Operationally: snapshot-then-stream with an LSN handoff, watch replication slots so an abandoned one doesn’t fill the WAL, treat schema changes as either additive-safe or breaking, and model the tombstone as a delete in the sink.',
        interview: [
          {
            kind: 'concept',
            question: 'How does log-based CDC differ from timestamp-based polling, mechanically?',
            answer: 'Log-based reads the WAL/binlog — the same log the database uses for its own replicas — which is ordered, complete (including deletes and DDL-affected changes) and read without touching tables. Timestamp polling SELECTs with a watermark: it hits the tables, misses deletes, races with in-flight commits, and confuses on backdated updates or clock skew.',
            explanation: 'Mechanism-level, not feature-list, comparison.',
            testing: 'Depth on the two families.',
            commonWrong: 'Listing features without explaining why the log is a better source of truth.',
          },
          {
            kind: 'concept',
            question: 'What happens to a Postgres source if you configure a Debezium connector and then the consumer stops for three weeks?',
            answer: 'The replication slot the connector holds prevents WAL cleanup — the disk fills up with retained WAL until either the connector resumes (catchup) or the slot is dropped. Operationally: monitor slot lag, set a max_slot_wal_keep_size (PG 13+), and know the recovery path is resync-from-snapshot rather than reapplying three weeks of WAL.',
            explanation: 'Real-world operational pain.',
            testing: 'Practical failure-mode awareness.',
            commonWrong: 'Thinking CDC is only a producer-side concern, not realising slot semantics affect the source.',
          },
          {
            kind: 'concept',
            question: 'What is a tombstone in Kafka and why does it matter for CDC sinks?',
            answer: 'When a key is deleted and log compaction is on, Kafka retains a final control record (the tombstone) with no value — preserving the key’s deletion across compaction. A CDC sink must translate tombstones (and Debezium’s explicit delete events) into DELETE operations; one that ignores nulls will leave stale rows in the analytical table.',
            explanation: 'Precise on Kafka semantics under compaction.',
            testing: 'Kafka + CDC integration knowledge.',
            commonWrong: 'Not knowing tombstones exist, or treating them as "no event".',
          },
          {
            kind: 'scenario',
            question: 'You must migrate a 1TB production MySQL table to a warehouse with < 1 min of downtime. How do you do it?',
            answer: 'Snapshot-then-stream: start the Debezium MySQL connector with an initial consistent snapshot and let it resume streaming from the binlog position captured at snapshot time. The snapshot lands bulk (fast), and streaming covers the delta continuously once the lag drops below your cutover threshold. Cutover is a metadata flip, not a data copy.',
            explanation: 'CDC as a migration mechanism, not just an analytics tool.',
            testing: 'Applied CDC knowledge under a real constraint.',
            commonWrong: 'Not knowing the snapshot-handoff mechanism, or planning a bulk copy with a long lock.',
          },
          {
            kind: 'scenario',
            question: 'Your CDC topic is fine but the sink sees updates arrive before the corresponding insert (out of order). Diagnose.',
            answer: 'Either the topic is not partitioned by primary key (so per-row order is broken across partitions), or your sink is merging on multiple keys (e.g. an updated natural key) that don’t share a partition, or a parallel sink writer is processing partitions out of order. Fix: partition by a stable row key and make the sink respect per-key ordering (or buffer per key).',
            explanation: 'Order-semantics debugging.',
            testing: 'The ordering guarantees consumers actually need.',
            commonWrong: 'Blaming the producer or CDC tool without checking topic partitioning.',
          },
          {
            kind: 'followup',
            question: 'Why can’t you just run Flink/Kafka Streams CDC-style against a non-transactional NoSQL store?',
            answer: 'Because the change stream must be ordered, durable and complete — most NoSQL stores offer only eventual consistency without a globally-ordered change log, so "CDC" there is usually a snapshot diff or a vendor-specific change feed (DynamoDB Streams, Cosmos DB change feed). Those feeds have their own semantics (retention window, delivery guarantee) you must design for.',
            explanation: 'Breadth beyond relational CDC.',
            testing: 'Understanding what makes something CDC-capable.',
            commonWrong: 'Assuming CDC is a universal pattern available on every store.',
          },
        ],
        sources: [
          { label: 'Debezium documentation', url: 'https://debezium.io/documentation/reference/stable/' },
          { label: 'Postgres logical replication', url: 'https://www.postgresql.org/docs/current/logical-replication.html' },
          { label: 'Confluent CDC', url: 'https://docs.confluent.io/platform/current/connect/index.html' },
        ],
      },
      {
        id: 'data-schema-evolution',
        title: 'Schema Evolution & Data Contracts in Flight',
        priority: 'must',
        minutes: 12,
        summary:
          'Producers change schemas because products evolve; pipelines survive that only with explicit compatibility rules. Additive changes are safe; type changes, renames and required-field additions are breaking and need versioned migrations, not silent tolerance.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A schema is a promise between two rooms in a factory. Additive changes are a new optional tool on the bench — old workers ignore it. Renaming the bench or changing what a tool does is a renegotiation: you don’t just swap it overnight, you schedule the swap with all downstream rooms.',
              },
              {
                type: 'table',
                headers: ['Change', 'Compatibility', 'Action'],
                rows: [
                  ['Add optional field', 'Backward compatible', 'Land in bronze; silver picks up when needed'],
                  ['Remove field', 'Forward compatible (for old readers)', 'Deprecation window, then remove in versioned model'],
                  ['Rename field', 'Breaking (semantic is same, name is not)', 'Treat as alias or versioned migration'],
                  ['Widen int → long', 'Backward compat (usually)', 'Safe with most engines; be careful with strict typing'],
                  ['int → string', 'Breaking', 'New column + migration, never an in-place cast'],
                  ['Add required field', 'Breaking for producers/consumers', 'Version bump + coordinated migration window'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'A pipeline that silently tolerates everything eventually feeds garbage downstream (a schema "evolved" into untyped strings everywhere). One that rejects everything blocks product velocity. The resolution is a contract: which changes are safe, which require a version bump, and who is told about the breaking ones — a formal data contract, not an implicit hope.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Producer commits', packet: 'schema v7', narration: 'Publishes new version', detail: 'Schema Registry checks compatibility mode (e.g. BACKWARD): v7 must read data written by v6.' },
                    { node: 'Registry validates', packet: 'ALLOW/REJECT', narration: 'CI-time gate', detail: 'The compatible-change rule is enforced at publish time — before anything breaks downstream.' },
                    { node: 'Bronze absorbs', packet: 'raw + v7 tag', narration: 'Land with version tag', detail: 'Both versions coexist in bronze for historical replay; the version tag preserves which-shape-was-what.' },
                    { node: 'Silver models v7', packet: 'typed table v7', narration: 'Controlled evolution', detail: 'A dbt/Spark change adds the new column into a typed model, with a quarantine for bad rows.' },
                    { node: 'Gold consumers', packet: 'contract', narration: 'Versioned breaking migration', detail: 'Contracts specify: additive = automatic, breaking = version bump with a consumer migration notice window.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Compatibility modes, registry, and contract enforcement',
            blocks: [
              {
                type: 'code',
                lang: 'json',
                caption: 'Schema Registry compatibility settings (Confluent / Glue equivalent)',
                code: `{
  "compatibility": "BACKWARD",
  "compatibilityLevel": 7,
  "subject": "orders-value",
  "schema": {
    "type": "record",
    "name": "OrderEvent",
    "fields": [
      { "name": "order_id", "type": "long" },
      { "name": "order_ts", "type": "long",   "logicalType": "timestamp-millis" },
      { "name": "amount",   "type": "double" },
      { "name": "device_class", "type": "string", "default": "unknown" }
    ]
  }
}
/* BACKWARD: new schema (v7) can read old data (v6), because new field
   carries a default. FORWARD would let old readers consume new data.
   FULL: both directions enforced. */`,
              },
              {
                type: 'steps',
                title: 'Rolling out a breaking change in a 5-step window',
                steps: [
                  { title: 'Announce', detail: 'Post to a data-contract changelog with effective dates, migration instructions, and a named owner. Consumers subscribe to that changelog, not to vibes.' },
                  { title: 'Dual-publish', detail: 'Producer writes both the old and new shape (or the registry emits a schema-version tag) for the deprecation window.' },
                  { title: 'Migrate consumers', detail: 'Each consumer switches to the new version on its own schedule; dashboard and job owners confirm at their pace.' },
                  { title: 'Retire old shape', detail: 'Post-window deprecation: the old schema version is removed from the registry as a published contract (history in bronze preserved).' },
                  { title: 'Audit', detail: 'Verify no consumer reads the old version; if one does, you learn who is really using your data.' },
                ],
              },
              {
                type: 'qa',
                question: 'Why is a rename a breaking change when it’s the same data?',
                answer: 'Because schemas are contracts about names and types, not just semantics — a rename can break every SELECT, every consumer’s mapping and every downstream model, even though the values did not change. If you must expose a rename, do it as an additive field (new name kept, old name kept as an alias column) for a migration window.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A payments team has a formal contract on `payment_events`: additive fields allowed automatically, a rename or type change requires a version bump with a two-sprint notice, any change affecting the null contract (new required field with no default) requires an approval from downstream owners. The producer app cannot merge a PR that violates the registry mode — enforcement is at publish time, not detection time.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Classify the change',
                  options: ['Safe: additive', 'Breaking: rename', 'Breaking: type change', 'Breaking: required field'],
                  scenarios: [
                    { scenario: 'Event gains an optional `device_class` field; consumers don’t need it today.', correct: 0, explanation: 'Additive optional: land in bronze, pick up later, no consumer breakage. This is the default cheap path.', wrong: { 1: 'No name changed.', 2: 'No type changed.', 3: 'The field is optional, not required, so no consumer can be forced to handle it.' } },
                    { scenario: 'Producer renames `user_id` to `customer_id` but semantics are identical.', correct: 1, explanation: 'It’s a rename: add `customer_id` as a new optional field (or keep `user_id` as a deprecated alias) for a migration window, then retire the old name — a versioned breaking change either way, not a silent swap.', wrong: { 0: 'It is not an additive change; the name is a contract, not a detail.', 2: 'Types did not change — the issue is the identifier, not the type.', 3: 'The field was already optional in the contract sense; the break is the name, not requiredness.' } },
                    { scenario: 'Producer changes `amount` from integer cents to decimal dollars and updates producers to send dollars.', correct: 2, explanation: 'This is a type AND unit change hidden in one PR: the old consumer reading an integer as cents now reads dollars as if they were cents — a 100x silent data error. Versioned migration with a notice window, never an in-place cast.', wrong: { 0: 'It is not additive — the same field name now carries a different unit and type.', 1: 'The field is not renamed; the damage is the silent unit/type change.', 3: 'Requiredness did not change; required-field breakage is a different class.' } },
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
                  'BACKWARD / FORWARD / FULL compatibility modes: what the registry enforces at publish.',
                  'Schema Registry (Confluent / Glue): the publish-time gate for event schemas.',
                  'Dual-publish: writing old + new shape during a deprecation window.',
                  'Data contract: explicit published promise of shape, semantics and quality SLAs.',
                  'Breaking vs additive: the classification driving whether a version bump is needed.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Compatibility is a publish-time check, not a downstream hope.',
          'Additive optional fields are the safe default; renames, type changes and required-field additions are breaking.',
          'Breaking changes need a versioned migration: announce → dual-publish → migrate → retire → audit.',
          'A rename is a contract violation even when the data is identical — treat it as breaking.',
          'Type + unit changes hide in innocent PRs — "integer cents to decimal dollars" is a silent 100x error.',
        ],
        terminology: [
          { term: 'Schema Registry', def: 'Service enforcing compatibility at publish time' },
          { term: 'BACKWARD compat', def: 'New schema can read old data' },
          { term: 'Dual-publish', def: 'Writing old and new shape simultaneously during migration' },
          { term: 'Contract', def: 'Explicit published promise of schema, semantics and SLAs' },
          { term: 'Versioned migration', def: 'Coordinated breaking change with notice and migration window' },
        ],
        mentalModel: 'Schema is a promise between teams — additive changes are bonus gifts, anything else is a renegotiation with a calendar.',
        thirtySecondAnswer:
          'Compatibility is enforced at publish time via a schema registry (Confluent, Glue) with modes like BACKWARD, FORWARD and FULL. Additive optional fields are safe: they land in bronze, silver picks them up later, consumers see nothing. Renames, type changes and new required fields are breaking: they need a version bump with announce → dual-publish → migrate → retire → audit. I never do in-place type casts or silent renames because a rename breaks every SELECT even if the data is the same, and a type+unit change like integer-cents-to-decimal-dollars produces silent 100x errors. Enforcement belongs in CI and the registry, not in an email.',
        interview: [
          {
            kind: 'concept',
            question: 'What’s the difference between BACKWARD and FORWARD compatibility, and when do you want each?',
            answer: 'BACKWARD: new consumers/producers can read old data — the usual requirement, since you upgrade readers over time (e.g. new optional field with a default). FORWARD: old schemas can consume new data — valuable when consumers are slow to upgrade and you don’t want to block producers. FULL means both, giving the most flexibility for mixed-deployment worlds.',
            explanation: 'Reversal is the most common wrong answer.',
            testing: 'Precision on registry modes.',
            commonWrong: 'Swapping the meanings or treating all three as interchangeable.',
          },
          {
            kind: 'concept',
            question: 'Why is enforcing at publish time (registry/CI) better than downstream validation?',
            answer: 'Because the failure you want is "producer CI rejected the PR", not "three dashboards broke on Tuesday". Publish-time enforcement means the producer owns the error, the fix lands before data flows, and downstream keeps its SLA; downstream validation is detection, not prevention, and by then data is already dirty.',
            explanation: 'Shift-left reasoning.',
            testing: 'Whether they know where enforcement belongs.',
            commonWrong: 'Suggesting consumers "should just be defensive" instead of publishing enforcement.',
          },
          {
            kind: 'concept',
            question: 'What are the trade-offs of tolerating unknown fields in bronze vs rejecting at ingest?',
            answer: 'Tolerating preserves the original data (replay, audit, late schema use), at the cost of schema drift being invisible and storage growing with junk columns. Rejecting keeps the pipeline strict but loses data and makes producers hate you. The pragmatic answer is tolerate-in-bronze-with-quarantine-and-alerts: store everything, flag drift events, never silently drop.',
            explanation: 'Balanced pipeline policy.',
            testing: 'Policy thinking rather than binary instinct.',
            commonWrong: 'Picking one extreme without the trade-off.',
          },
          {
            kind: 'scenario',
            question: 'Five dashboards depend on a table; the producing app team wants to change a column’s type tomorrow. What do you do?',
            answer: 'Treat as a breaking change: block the change via the registry mode / data contract, propose a migration plan — new column with new type alongside the old, dual-publish for the deprecation window, migrate the 5 dashboards across sprints, then retire the old column. If they insist on a hard cutover, get explicit sign-off from each dashboard owner before the drop.',
            explanation: 'The stakeholder and enforcement skills matter more than the data.',
            testing: 'Operational diplomacy plus a coherent migration.',
            commonWrong: 'Saying yes and hoping dashboards don’t break, or refusing without offering a plan.',
          },
          {
            kind: 'scenario',
            question: 'Bronze is receiving events with a field the silver model treats as required, but it is null 20% of the time. What now?',
            answer: 'Never block the stream (you would lose 80% of good data); quarantine the violating rows and alert the producer via the contract. In silver, model the field as nullable until the contract is either fixed upstream (default value or required) or a backfill arrives. Track the rate — a sudden jump from 20% to 60% is a signal, not noise.',
            explanation: 'Pragmatic enforcement with observability.',
            testing: 'Handling real-world incompleteness while keeping contracts meaningful.',
            commonWrong: 'Hard-failing the pipeline, or silently nulling everything without alerts.',
          },
          {
            kind: 'followup',
            question: 'How do you evolve a schema under a table format like Delta/Iceberg, mechanically?',
            answer: 'Delta: `ALTER TABLE … ADD COLUMN` or, in Spark SQL, writing with mergeSchema=true for new columns — both are metadata-only operations. Iceberg: add or promote columns in the schema evolution API; dropping a column is supported but data files retain the old data until compaction; renames are metadata-only (no rewrite). Both keep history via snapshots: old files retain old schema, new writes carry the new one.',
            explanation: 'Concrete tool knowledge.',
            testing: 'Do you know what the table formats actually support.',
            commonWrong: 'Assuming any schema change forces a full data rewrite.',
          },
        ],
        sources: [
          { label: 'Confluent Schema Registry', url: 'https://docs.confluent.io/platform/current/schema-registry/index.html' },
          { label: 'Delta Lake schema evolution', url: 'https://docs.delta.io/latest/delta-batch.html#schema-evolution' },
          { label: 'Iceberg schema evolution', url: 'https://iceberg.apache.org/docs/latest/schema-evolution/' },
        ],
      },
      {
        id: 'data-retires-idempotency',
        title: 'Retries, Idempotency & Recovery',
        priority: 'must',
        minutes: 13,
        summary:
          'Distributed pipelines fail all the time — the engineering question is whether a re-run makes things better or duplicates everything. Idempotency means a retry leaves the same final state as a single run; design every pipeline stage so retries are boring.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A barista who takes a card payment then spills coffee can re-do the order because the terminal is idempotent — one transaction per idempotency key, a second attempt with the same key just returns the same receipt. A pipeline stage should be that terminal: re-running the same window with the same key can’t double-charge.',
              },
              {
                type: 'table',
                headers: ['Failure', 'What goes wrong', 'Design defence'],
                rows: [
                  ['Task timeout mid-write', 'Partial data landed', 'Atomic partition overwrite, or MERGE keyed rows'],
                  ['Transient network/API 500', 'Job marked failed', 'Retry with exponential backoff, max attempts'],
                  ['Downstream sink unavailable', 'Job failed post-extract', 'Persist extracted data (bronze) then retry sink'],
                  ['Duplicate retry', 'Rows land twice', 'Idempotent key + MERGE / event_id dedupe'],
                  ['Poison record', 'Job fails repeatedly', 'Quarantine with error, alert, continue batch'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Retries alone are not the answer — a blind retry of a non-idempotent write corrupts data. Idempotency is what makes retries safe. Production pipelines are built on the pairing: at-least-once delivery (cheap to get) + idempotent sinks (cheap to write) = end-to-end "effectively exactly-once". Chasing actual exactly-once everywhere is often expensive and unnecessary.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Designing for safe retries',
            blocks: [
              {
                type: 'steps',
                title: 'Making a Spark/Delta write idempotent',
                steps: [
                  { title: 'Define a unit of work', detail: 'One partition / one date window / one Kafka offset range — the retry operates on exactly that unit, never on the whole job.' },
                  { title: 'Deterministic output', detail: 'Same input + same unit = same output bytes (or same row set). Avoids non-determinism like random UUIDs per retry — use event_id derived from the data, not from the run.' },
                  { title: 'Atomic commit', detail: `Delta: use partition overwrite — spark.write.format("delta").mode("overwrite").option("replaceWhere", "dt = '2024-05-12'") — one atomic commit, retry-safe.` },
                  { title: 'Advance the checkpoint after commit', detail: 'The watermark/offset advances only after the commit succeeds; never before. A crash between commit and checkpoint means one harmless re-run of the unit.' },
                  { title: 'Poison records get quarantined', detail: 'Schema/type errors land in a quarantine table (with error detail) — the batch completes, the alert fires, the bad records are auditable, and retries don’t loop forever on one bad row.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Idempotent Spark write with Delta replaceWhere',
                code: `(spark.read
    .parquet(f"s3://lake/bronze/orders/dt={run_date}/")
    .write
    .format("delta")
    .mode("overwrite")
    .option("replaceWhere", f"dt = '{run_date}'")   # atomic, retry-safe
    .saveAsTable("analytics.silver_orders")
)
# Run this twice for the same run_date and you get the same table state:
# replaceWhere commits a new snapshot for exactly that partition; a
# re-run produces an equivalent snapshot (no duplicates).`,
              },
              {
                type: 'code',
                lang: 'yaml',
                caption: 'Airflow retry policy — production defaults',
                code: `default_args:
  owner: data-eng
  retries: 3
  retry_delay: timedelta(seconds=300)   # first retry after 5m
  retry_exponential_backoff: true       # then 10m, 20m, ...
  max_retry_delay: timedelta(hours=2)
  execution_timeout: timedelta(hours=1) # hard stop per task

with DAG(
  dag_id="orders_incremental",
  schedule="0 6 * * *",
  start_date=datetime(2024, 5, 1),
  catchup=True,                         # backfill missed runs
  max_active_runs=1,                    # serialize to avoid race on watermark
  default_args=default_args,
) as dag:
    ...`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The checkpoint-before-commit trap',
                text: 'If a pipeline advances its Kafka offset or watermark before the sink commits, a crash afterwards loses that window permanently. The correct ordering is: do work → commit sink → advance checkpoint. A re-run after the crash re-does harmless work; the alternative is silent data loss.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Task starts', packet: 'unit = run_date', narration: 'Scoped unit of work', detail: 'The retry re-executes exactly this window, never the whole pipeline — blast radius is one partition.' },
                    { node: 'Extract', packet: 'rows in memory', narration: 'Read from bronze (already landed)', detail: 'Bronze is append-only raw; if extraction itself is upstream, land it first, then retry downstream independently.' },
                    { node: 'Transform', packet: 'deterministic rows', narration: 'Same input → same output', detail: 'No random UUIDs or now() baked into the data — any retry produces the same rows, making duplicate commits harmless.' },
                    { node: 'Atomic commit', packet: 'Delta snapshot', narration: 'One commit, one truth state', detail: 'replaceWhere partition overwrite or MERGE keyed rows — the sink transitions atomically to the new state.' },
                    { node: 'Checkpoint advances', packet: 'watermark += 1', narration: 'Persist after commit', detail: 'Crash order matters: sink-then-checkpoint means a crash costs a boring re-run, never a lost window.' },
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
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Design the retry safely',
                  options: ['MERGE by event_id', 'Append blindly', 'Truncate + insert', 'Partition overwrite'],
                  scenarios: [
                    { scenario: 'Streaming ingest with possible Kafka duplicates; rows have an event_id.', correct: 0, explanation: 'MERGE/upsert keyed on event_id absorbs duplicates — the classic at-least-once + idempotent-sink pattern.', wrong: { 1: 'Blind append duplicates every retry.', 2: 'Truncate+insert on a Delta/Parquet lake table is not atomic without an ACID format and nukes history.', 3: 'Partition overwrite is for batch windows where the whole partition is recomputed; not the pattern for streaming event dedupe.' } },
                    { scenario: 'Nightly silver table: each partition is fully recomputed from bronze.', correct: 3, explanation: 'Delta/Iceberg partition overwrite via replaceWhere is atomic and retry-safe — the re-run commits an equivalent snapshot.', wrong: { 0: 'A MERGE per row on a fully-recomputed table is unnecessary machinery.', 2: 'Truncate+insert leaves a window where the table is empty and is not atomic.' } },
                    { scenario: 'One bad record with a corrupted JSON field keeps failing the whole batch.', correct: 2, explanation: 'Quarantine mode: persist the bad record (error + raw payload), alert the owner, let the rest of the batch commit — retries must not be held hostage by one poison row.', wrong: { 1: 'Re-running will fail again on the same record — retry loops are not the fix for poison data.', 0: 'Truncating to force a clean run loses the good records.', 3: 'Partition overwrite does not help if the same record fails every attempt in that partition.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'A production standard is: Airflow task retries with exponential backoff, idempotent Spark/Delta writes via replaceWhere or MERGE, Kafka offsets advancing only after sink commit, and a quarantine table per pipeline with alerting on quarantine rate. The result: reruns are boring, on-call engineers are calm, and "run it twice to be safe" is always a safe statement.',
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
                  'Idempotency key: deterministic value identifying a unit of work across retries.',
                  'replaceWhere / overwrite-partition: atomic overwrite of a specific window in Delta.',
                  'Checkpoint-after-commit: the ordering rule that makes re-runs harmless.',
                  'Quarantine: holding pen for poison records, never silently dropped.',
                  'Exponential backoff: retry delay growing per attempt, with a max.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Retries are only safe when the operation is idempotent — never "just retry" a non-idempotent write.',
          'Commit the sink first, then advance the checkpoint; the reverse ordering loses data silently.',
          'Anchor idempotency on data-derived keys (event_id, order_id), never on run-time randomness.',
          'Partition overwrite (replaceWhere) and MERGE are the two core idempotent sink patterns.',
          'Quarantine poison records with alerts — don’t let one bad row block a batch forever.',
        ],
        terminology: [
          { term: 'Idempotency', def: 'Property that re-running a unit yields the same final state' },
          { term: 'replaceWhere', def: 'Delta Lake option for atomic partition overwrite' },
          { term: 'Backoff', def: 'Increasing delay between retries with a max' },
          { term: 'Poison record', def: 'Bad data that fails a unit every time it is retried' },
          { term: 'Checkpoint', def: 'Durable marker of what has been processed (offset, watermark)' },
        ],
        mentalModel: 'Idempotency is the terminal that can re-run a card charge with the same receipt — retries then stop being scary.',
        thirtySecondAnswer:
          'Pipelines that fail are normal; whether a retry corrupts or corrects is an idempotency question. I scope each run to a small unit (date window or Kafka offset range), anchor idempotency on a data-derived key (event_id or MERGE on primary key), and commit the sink before advancing the checkpoint — so a crash either lands the work or triggers a boring equivalent re-run. In Spark/Delta that means replaceWhere partition overwrite or MERGE by key, never blind append. Poison records go to a quarantine table with alerts rather than looping the batch. At-least-once delivery plus idempotent sinks gives you effectively exactly-once without chasing expensive global guarantees.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is an idempotency key derived from the data rather than generated per-run?',
            answer: 'Because a re-run would generate a different key if it were run-based (UUID, now(), random), so retries would land as distinct "new" work — duplicates. A data-derived key (event_id, order_id) is identical across re-runs, which is what makes the MERGE or dedupe recognise the second attempt as the same work.',
            explanation: 'Precision on the mechanism that makes retries safe.',
            testing: 'Do they understand what idempotency really rests on.',
            commonWrong: 'Using a run_id or UUID and calling it "idempotent".',
          },
          {
            kind: 'concept',
            question: 'What’s the difference between at-least-once, at-most-once and exactly-once, in practical terms?',
            answer: 'At-least-once: safe against loss, may duplicate — the common delivery guarantee of Kafka/SQS. At-most-once: no duplicates but can lose work. Exactly-once: no loss, no duplicates — requires every stage (source, processing, sink) to participate transactionally, which is expensive. Practical systems pair at-least-once delivery with idempotent sinks to get effectively exactly-once.',
            explanation: 'Semantics clarity.',
            testing: 'Do they know end-to-end vs per-stage guarantees.',
            commonWrong: 'Citing Spark’s "exactly-once" config as an end-to-end reality.',
          },
          {
            kind: 'concept',
            question: 'Why can a crash between "sink commit" and "checkpoint advance" be tolerated, while the reverse ordering cannot?',
            answer: 'In the correct order (commit, then checkpoint), that crash means the next run re-processes a unit that was already committed — harmless because idempotent. In the reverse order (checkpointer ahead of the sink), a crash after checkpoint but before commit means no run will ever re-process that window — silent data loss that no amount of idempotency can fix.',
            explanation: 'The core ordering rule.',
            testing: 'The exact failure sequence.',
            commonWrong: 'Not being able to state which order loses data and why.',
          },
          {
            kind: 'scenario',
            question: 'Your DAG is running every hour; a 3-hour outage at 02:00 means three missed runs. How does recovery work, and what configures it?',
            answer: 'With catchup=True (and a defined schedule), Airflow backfills the missed intervals automatically when the scheduler comes back, running them in order (max_active_runs=1 to avoid watermark races). Each run is idempotent over its own window, so overlapping executions don’t corrupt. Add a freshness SLA/monitor to detect and alert rather than discover this manually.',
            explanation: 'Airflow plus pipeline design in one scenario.',
            testing: 'Whether they’ve actually configured and reason about backfills.',
            commonWrong: 'Not knowing catchup, or running max_active_runs high and racing watermarks.',
          },
          {
            kind: 'scenario',
            question: 'A Spark job fails mid-write to a Delta table (partition partially written). What is actually on disk, and what do you do?',
            answer: 'Delta writes are staged and committed atomically via the transaction log — an uncommitted attempt leaves orphaned staged files (visible in _delta_log pending or untracked), but readers see the previous consistent snapshot. Cleanup: run VACUUM after retention, and simply re-run the job; because replaceWhere partitions atomically, the retry produces a clean state without manual file cleanup.',
            explanation: 'ACID table format semantics.',
            testing: 'Real-world familiarity with table formats.',
            commonWrong: 'Manually deleting files, or assuming the table is now corrupt.',
          },
          {
            kind: 'followup',
            question: 'If a pipeline is genuinely non-idempotent (e.g. inserts events with run-timestamps), what is the fix in priority order?',
            answer: 'First: change the event_id to be data-derived (natural key + event time + content hash). Second: change the write to MERGE/upsert on that key. Third, if neither is possible: dedupe downstream on (key, event_ts) as a compensating step and accept the extra compute. Fourth: add a reconciliation audit as the safety net. "Detect and reconcile after the fact" is the cheapest fallback, not the first.',
            explanation: 'Prioritised remediation.',
            testing: 'Practical engineering judgement under constraint.',
            commonWrong: 'Starting at "just add a dedupe step" when a data-derived key is a one-line fix.',
          },
        ],
        sources: [
          { label: 'Delta Lake transactional guarantees', url: 'https://docs.delta.io/latest/delta-intro.html' },
          { label: 'Airflow retries', url: 'https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/tasks.html#retries' },
          { label: 'Kafka delivery semantics', url: 'https://kafka.apache.org/documentation/#semantics' },
        ],
      },
    ],
  },
  {
    id: 'data-m4',
    title: 'Apache Spark',
    blurb: 'The single most-interviewed DE topic: driver/executors, jobs/stages/tasks, lazy evaluation, shuffles, partitioning, skew, caching and fault tolerance.',
    lessons: [
      {
        id: 'data-spark-arch',
        title: 'Architecture: Driver, Executors, Cluster Manager',
        priority: 'must',
        minutes: 14,
        summary:
          'The driver holds your program and builds the plan; executors run the tasks on data partitions; the cluster manager (YARN/K8s/Standalone) just finds machines. Most conceptual Spark interview questions reduce to "who does what".',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The driver is a general contractor: it has the blueprint (your DAG), hands out task cards to subcontractors (executors), and collects their results. The cluster manager is a labour agency that merely supplies crews. Executors never talk to your code directly — only the driver interprets it.',
              },
              {
                type: 'table',
                headers: ['Component', 'Role', 'Fails like'],
                rows: [
                  ['Driver', 'Runs main(), builds DAG, schedules tasks, collects results', 'Job dies (no executors can continue without it)'],
                  ['Executor', 'Runs tasks on its partitions, caches blocks, reports to driver via BlockManager', 'Loses its cached blocks and running tasks (shuffle outputs too)'],
                  ['Cluster manager', 'YARN / Kubernetes / Standalone — allocates resources', 'Spark can’t launch; jobs are queued'],
                  ['DAG scheduler / Task scheduler', 'Splits jobs → stages → tasks inside the driver', 'Stage failure cascades to its tasks'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Two things follow directly from this shape. (1) The driver is a single point of failure and a potential bottleneck: anything that pulls data to it (collect, toPandas, UDF state) is dangerous. (2) Executors are replaceable: their cached/shuffle data can be recomputed from lineage — that is Spark’s fault-tolerance story, and it changes how you tune (spill > OOM, recompute > fragile caching).',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🚀 Spark Application',
                    note: 'One SparkContext/SparkSession per application; driver + N executors live for the app lifetime (unless dynamic allocation).',
                    children: [
                      { name: 'Driver (JVM process)', note: 'Runs main(), builds RDD lineage, DAGScheduler splits into stages, TaskScheduler assigns tasks to executors. Holds the Spark UI’s metadata and accumulators. A driver OOM is not fixed by adding executors.',
                        children: [
                          { name: 'DAG scheduler', note: 'Transforms the action into a logical DAG, then into stages separated at shuffle boundaries.' },
                          { name: 'Task scheduler', note: 'Pushes tasks to executors preferring data locality (process-local > node-local > RACK_LOCAL > ANY).' },
                        ] },
                      { name: 'Executor 1..N (JVM process)', note: 'Runs tasks in a thread pool; hosts BlockManager (cache + shuffle files) and the metrics reporter. Executor loss loses its cache and unfinished task results.',
                        children: [
                          { name: 'Task thread pool', note: 'Default one thread per task; parallelism is tasks-per-executor, influenced by cores config.' },
                          { name: 'BlockManager', note: 'Holds cached RDD/DataFrame blocks and shuffle output files on local disk (plus off-heap options).' },
                        ] },
                      { name: 'Cluster manager', note: 'YARN, Kubernetes, or Standalone — hands out containers/pods. Spark does not care which; config is via master/deploy-mode. Client vs cluster deploy-mode decides whether the driver runs on your laptop or in the cluster.' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Jobs, stages, tasks — what actually splits',
            blocks: [
              {
                type: 'steps',
                title: 'From code to execution',
                steps: [
                  { title: 'Transformations build lineage lazily', detail: 'df.filter().select() etc. only build the DAG — no data moves yet.' },
                  { title: 'Action triggers the driver', detail: 'count/write/show forces a job: the DAGScheduler walks the lineage.' },
                  { title: 'Shuffle boundaries split stages', detail: 'A wide dependency (groupBy, join, repartition, distinct) forces a shuffle — the DAG is cut there, each side becomes a stage.' },
                  { title: 'Each stage becomes tasks per partition', detail: 'A stage with 200 input partitions spawns up to 200 tasks (subject to locality and scheduling).' },
                  { title: 'Executors report back', detail: 'Task status, shuffle map output location and accumulators return to the driver; lost tasks retried up to spark.task.maxFailures (default 4) and lost shuffle data re-computed from lineage.' },
                ],
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Driver OOM ≠ executor OOM',
                text: 'Driver OOM usually means you called collect()/toPandas() on a huge result, or built an unbounded broadcast (whole-table broadcast exceeds driver memory). Executor OOM is per-task memory pressure — fix with more partitions, smaller partition size, memory fraction or spilling. Two different diseases, two different cures.',
              },
              {
                type: 'code',
                lang: 'bash',
                caption: 'Launch flags that shape the picture',
                code: `spark-submit \\
  --master yarn \\
  --deploy-mode cluster \\          # driver runs in the cluster, not your laptop
  --num-executors 10 \\             # total executors (or dynamic allocation)
  --executor-cores 4 \\             # tasks in parallel per executor
  --executor-memory 8g \\           # heap per executor
  --conf spark.dynamicAllocation.enabled=true \\
  --conf spark.shuffle.service.enabled=true \\   # required for dynamic allocation
  my_job.py`,
              },
              {
                type: 'qa',
                question: 'What is data locality and why do executors care?',
                answer: 'Scheduling tasks as close to their input data as possible: PROCESS_LOCAL (data in the same executor memory/shuffle dir) > NODE_LOCAL (same node, different process) > RACK_LOCAL > ANY. Locality affects network I/O; when executors are too small/fast the scheduler may wait (spark.locality.wait) for a closer slot.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Diagnose the symptom',
                  options: ['Driver OOM', 'Executor OOM', 'Executor lost', 'Insufficient partitions'],
                  scenarios: [
                    { scenario: 'Job succeeds on 10% of data, OOMs on full; Spark UI shows one stage running a single long task.', correct: 3, explanation: 'Too few partitions: tasks process too much data each. Fix by raising spark.sql.shuffle.partitions / repartitioning on a sensible key.', wrong: { 1: 'Executor memory would show many parallel tasks failing, not one slow one.', 0: 'Driver OOM would appear in the driver, not as a single slow task in a stage.', 2: 'Executor loss shows as task retries in the UI with lost blocks, not one long task.' } },
                    { scenario: 'Job fails with "Container killed"; YARN log shows memory exceeded; only 1 of 200 tasks fails per retry.', correct: 1, explanation: 'A few tasks have more data than one executor can hold — a skewed partition. Fix by salting/skew join handling or AQE skew join, not by more memory.', wrong: { 3: 'A general partition-count issue would fail many tasks, not one.', 0: 'Driver issues would not cause per-container kill.', 2: 'Executor loss is a different UI signature (block loss, retries).' } },
                    { scenario: 'toPandas() on a 500M-row DataFrame throws JVM OutOfMemory on the driver.', correct: 0, explanation: 'toPandas pulls all rows to the driver. Use write to Parquet/Delta, or compute an aggregate in Spark and pull only the small result.', wrong: { 1: 'Raising executor memory does not enlarge the driver.', 2: 'Executor loss is unrelated; the driver is the bottleneck.', 3: 'Partitions help parallelism, not the driver-side materialisation.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Production defaults I reach for: Databricks/EMR/YARN cluster deploy-mode for jobs (never client on a laptop for heavy work), 4–8 cores per executor (less GC contention), spark.sql.shuffle.partitions tuned roughly ≥ 2× total executor cores, and AQE (spark.sql.adaptive.enabled=true, default on in Spark 3.x) — it coalesces small shuffle partitions and handles skew joins automatically in most cases.',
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
                  'Driver: runs your program, builds DAG, schedules tasks, collects results.',
                  'Executor: worker process running tasks, holding cache and shuffle files.',
                  'Deploy mode: client (driver on submit machine) vs cluster (driver in cluster).',
                  'BlockManager: executor-local cache + shuffle file store.',
                  'Data locality: task placement preference from process-local to ANY.',
                  'DAG scheduler / Task scheduler: the two driver-side schedulers.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Driver builds the DAG and schedules tasks; executors run them; cluster managers just allocate machines.',
          'Jobs split into stages at shuffle boundaries; stages split into tasks per partition.',
          'Driver is a single point of failure and a bottleneck for collect/toPandas and oversized broadcasts.',
          'Executor loss is survivable via lineage; cached/shuffle blocks are recomputed.',
          'AQE (Spark 3.x) auto-coalesces shuffle partitions and handles skew joins — know what it saves you from.',
        ],
        terminology: [
          { term: 'Driver', def: 'JVM process running user code and orchestrating execution' },
          { term: 'Executor', def: 'Worker JVM running tasks, caching blocks, storing shuffle output' },
          { term: 'Cluster manager', def: 'YARN / Kubernetes / Standalone resource allocator' },
          { term: 'Deploy mode', def: 'Where the driver runs: client vs cluster' },
          { term: 'BlockManager', def: 'Executor component managing cached and shuffle data' },
          { term: 'Data locality', def: 'Task placement preference: process-local > node > rack > any' },
          { term: 'AQE', def: 'Adaptive Query Execution — runtime repartition, join strategy, skew handling (Spark 3.x)' },
        ],
        mentalModel: 'Driver = general contractor with the blueprint; executors = subcontractors who only see task cards; cluster manager = the labour agency.',
        thirtySecondAnswer:
          'Spark runs as a driver process plus N executors. The driver runs your main(), builds the RDD/DataFrame lineage lazily, and on an action splits the DAG into stages at shuffle boundaries, scheduling one task per partition to executors, preferring data locality. Executors run tasks, hold cached blocks and shuffle output in their BlockManager; the cluster manager (YARN/K8s) just allocates machines. Two failure modes follow: a driver OOM means too much data was pulled to the driver (collect, oversized broadcast), while an executor OOM or skew failure is per-task memory pressure fixed by partitioning, AQE skew joins or salting — not by more memory. In Spark 3.x AQE coalesces partitions and handles most skew automatically.',
        interview: [
          {
            kind: 'concept',
            question: 'What does the driver actually do, and why can’t it be scaled horizontally?',
            answer: 'It runs user code, builds the logical/physical plan, schedules stages and tasks, tracks shuffle output locations and accumulators, and returns results. It is a single JVM process — there is one per application, so horizontal scaling is not a concept here. You scale it vertically, or avoid giving it work by keeping transformations distributed and pushing results through writes, not collects.',
            explanation: 'Tests understanding of the single-point-of-failure structure.',
            testing: 'Do you understand the actual role, or a hand-wave?',
            commonWrong: 'Adding executors to fix a driver OOM, or claiming the driver can scale out.',
          },
          {
            kind: 'concept',
            question: 'How does Spark decide when a stage boundary exists?',
            answer: 'At wide dependencies: a shuffle (groupBy, join on different keys, distinct, repartition) requires data exchange across the cluster, so the DAG is cut there. Within a stage, narrow transformations (map, filter) run pipelined on each partition without network I/O. This is the single most useful thing you can point at in a Spark UI screenshot.',
            explanation: 'The heart of Spark execution.',
            testing: 'Stage-boundary reasoning.',
            commonWrong: 'Saying stages split at "actions" or at every transformation.',
          },
          {
            kind: 'concept',
            question: 'Client vs cluster deploy-mode — where does the driver run, and why is cluster usually preferred in production?',
            answer: 'Client: driver runs on the machine that submitted (your laptop/notebook) — convenient dev, bad production because the driver is off-cluster and can vanish with your terminal. Cluster: driver runs inside the cluster as a container/pod, managed by Spark/cluster manager with retry, and the submitting machine can disconnect. Production almost always runs cluster.',
            explanation: 'Operational knowledge.',
            testing: 'Real-world production habits.',
            commonWrong: 'Knowing the terms but not the driver-location consequence.',
          },
          {
            kind: 'scenario',
            question: 'You see in the Spark UI: 1 stage with 200 partitions, 1 task at 45 minutes, all others 4 seconds. What is happening and how do you fix it?',
            answer: 'Skew: one key (or un-keyed aggregation) has far more data than the rest. Fix in priority order: enable/verify AQE skew join (spark.sql.adaptive.skewJoin.enabled), then salting (explode a random suffix on the hot key in both tables for a temporary join), or a broadcast join if the small side fits in memory, or increase shuffle partitions if it is just granularity. Adding executors alone does nothing — the skew is in the data.',
            explanation: 'Classic interview probe; real fix is structural.',
            testing: 'Realistic tuning under skew.',
            commonWrong: 'Throwing more executors at it or "more memory".',
          },
          {
            kind: 'scenario',
            question: 'Batch job OOMs on full dataset but succeeds on the smaller test set. Walk through your diagnosis.',
            answer: 'First check whether it is a driver or executor error and which stage. If driver: look for toPandas/collect/oversized broadcast. If executor: check the Spark UI for a few long-tail tasks (skew) or uniformly many slow tasks (too-large partitions). Fix accordingly: broadcast hints, AQE skew joins, higher shuffle partitions, or repartition on join key before writing. Also check if any UDF leaks memory or a cached DataFrame holds a stale oversized lineage.',
            explanation: 'Structured debugging, not random tuning.',
            testing: 'Methodology over guessing.',
            commonWrong: 'Randomly bumping executor memory.',
          },
          {
            kind: 'followup',
            question: 'Why can’t executors talk to each other directly to coordinate their work?',
            answer: 'Because in Spark the driver owns all scheduling and shuffle-metadata — executors are stateless workers relative to orchestration. Peer-to-peer coordination (like in Kafka Streams or Flink task managers) would require a different architecture; Spark’s driver-centric design simplifies scheduling and fault recovery, and shuffle data is the only direct executor↔executor transfer (via the shuffle service / blocks).',
            explanation: 'Architectural comparison check.',
            testing: 'Depth beyond memorised roles.',
            commonWrong: 'Claiming executors do talk to each other for coordination.',
          },
        ],
        sources: [
          { label: 'Spark cluster mode overview', url: 'https://spark.apache.org/docs/latest/cluster-overview.html' },
          { label: 'Spark configuration', url: 'https://spark.apache.org/docs/latest/configuration.html' },
        ],
      },
      {
        id: 'data-spark-lazy',
        title: 'Transformations, Actions & Lazy Evaluation',
        priority: 'must',
        minutes: 13,
        summary:
          'Transformations (map/filter/select) only record intent on the DAG; actions (count, write, collect) trigger execution. Laziness lets the optimiser see the whole query, collapse operations, prune partitions and push down predicates — never run a Spark job in the dark.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Transformations are a to-do list on a whiteboard; actions are when you actually go and do them. Laziness is the optimiser’s superpower: before sending you off, it can cross things off (filter earlier), merge chores, and skip rooms (partition pruning). If you "go and do it" after each line, the optimiser sees only one chore at a time.',
              },
              {
                type: 'table',
                headers: ['', 'Transformation (lazy)', 'Action (eager)'],
                rows: [
                  ['What happens', 'Adds to the DAG; no data moves', 'Triggers the job; data flows'],
                  ['Examples', 'select, filter, join, groupBy, withColumn, map', 'count, collect, show, write, foreach, first'],
                  ['Return value', 'New DataFrame/RDD (lineage grows)', 'Value or output on storage'],
                  ['Optimiser sees it', 'Yes — as part of the whole plan', 'Triggers optimisation of the whole plan'],
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'read()', packet: 'nothing runs', narration: 'Plan reference only', detail: 'A lazily-resolved handle — Spark will read those paths only when an action demands it.' },
                    { node: 'filter()', packet: '+ to DAG', narration: 'Add predicate to lineage', detail: 'No task runs; Catalyst will later push this filter to the scan (predicate pushdown).' },
                    { node: 'select()', packet: '+ to DAG', narration: 'Project columns', detail: 'Column pruning is recorded; only needed columns will be read from Parquet/ORC.' },
                    { node: 'join()', packet: '+ to DAG', narration: 'Logical plan grows', detail: 'Join strategy chosen at physical planning time — Catalyst may or may not broadcast based on stats.' },
                    { node: 'count()', packet: 'job starts', narration: 'Eager action fires the plan', detail: 'Whole DAG executes: pruned scan → filters → shuffle → reduce → return a number. The action is when data actually moves.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Because Spark is lazy, Spark does NOT run line by line the way Pandas/Python does. A filter defined after a sort can be reordered; a small broadcast can replace a shuffle. Every interview answer about "Spark runs this in this order" is really "Spark runs this in this order after Catalyst has optimised it" — and Catalyst can surprise you.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Catalyst and the optimisations laziness buys',
            blocks: [
              {
                type: 'steps',
                title: 'What Catalyst does before running your plan',
                steps: [
                  { title: 'Parse → unresolved logical plan', detail: 'SQL/DataFrame API both produce the same logical plan; the API layer is sugar.' },
                  { title: 'Analyse / resolve', detail: 'Schema and column references resolved against the catalogue.' },
                  { title: 'Rule-based optimisation', detail: 'Predicate pushdown into the scan, column pruning, constant folding, join reordering, cartesian product elimination, subquery flattening.' },
                  { title: 'Physical planning', detail: 'Cost-based choices: broadcast hash join vs sort-merge shuffle-join; whole-stage codegen fuses operations into JVM bytecode for a single tight loop.' },
                  { title: 'Runtime adaptivity (AQE)', detail: 'Spark 3.x can re-plan after stage completion: coalesce small partitions, switch join strategy if one side turned out to be small, split skewed partitions.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Laziness lets you reorder operations painlessly',
                code: `df = spark.read.parquet("s3://lake/sales/")   # nothing runs

# Even though this reads "sort then filter", Catalyst rewrites it as
# "filter then sort" because the filter is cheap and pushed down.
hot = (df
       .orderBy("amount", ascending=False)      # transformation
       .filter("amount > 1000")                 # transformation — pushed down
       .select("order_id", "amount", "customer_id"))

hot.explain(True)          # see the plan, no execution
hot.count()                # action — one tight, pruned job`
              },
              {
                type: 'callout',
                tone: 'tip',
                title: 'Explain is your first diagnostic tool',
                text: 'df.explain(True) shows the parsed, analysed, optimised and physical plans. If a filter is not pushed into the FileScan node, your predicate may sit on a non-partition path or inside a UDF — investigate. If a join that should be a broadcast hash join shows up as sort-merge, you may need to hint it (/*+ BROADCAST(t) */).',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'code',
                lang: 'python',
                caption: 'A join that changes strategy because of laziness + stats',
                code: `# Two tables: fact_sales (large), dim_customer (small)
# Without hints, Catalyst may guess — verify with EXPLAIN.
from pyspark.sql import functions as F, broadcast

res = (fact_sales
       .join(broadcast(dim_customer), "customer_id", "left")  # explicit broadcast: shuffle avoided
       .groupBy("segment")
       .agg(F.sum("revenue").alias("revenue")))

res.write.mode("overwrite").saveAsTable("analytics.revenue_by_segment")  # action`
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which optimisation is Catalyst applying?',
                  options: ['Predicate pushdown', 'Column pruning', 'Broadcast join', 'Partition pruning'],
                  scenarios: [
                    { scenario: 'EXPLAIN shows `PushedFilters: [IsNotNull(customer_id)]` inside the FileScan node.', correct: 0, explanation: 'The filter has been pushed into the data scan: only candidates that could be non-null are read — a filter no longer runs as a separate stage.', wrong: { 1: 'Column pruning would appear as `ReadSchema: only customer_id, ...` in the scan, not as PushedFilters.', 2: 'Broadcast join is a physical join strategy, not a scan property.', 3: 'Partition pruning shows up as `PartitionFilters: [...]` — a different line in the plan.' } },
                    { scenario: 'A 100-column Parquet table is queried with only customer_id and amount; scan reads 2 columns.', correct: 1, explanation: 'Column pruning: the scan node lists only the columns needed — a direct benefit of laziness plus columnar storage.', wrong: { 0: 'PushedFilters are row predicates, not column selection.', 2: 'No join here.', 3: 'Partition pruning is about directory-level skipping, not column level.' } },
                    { scenario: 'A 500MB dim table is joined against a 10TB fact; the plan shows BroadcastHashJoin.', correct: 2, explanation: 'Catalyst/AQE promoted the small side to a broadcast hash join after statistics said it fits — avoids shuffle entirely.', wrong: { 0: 'Unrelated to filtering.', 1: 'Column pruning is a scan optimisation, not a join strategy.', 3: 'Partition pruning would show up only if you filtered a partitioned column.' } },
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
                  'Transformation: adds to the DAG, does not execute.',
                  'Action: triggers execution and returns a value or writes output.',
                  'Lineage: the chain of transformations Spark can replay during fault recovery.',
                  'Catalyst: Spark SQL’s optimiser (rule-based + cost-based + codegen).',
                  'Tungsten: memory/CPU layer (off-heap, codegen, cache-friendly layouts).',
                  'AQE: Adaptive Query Execution, runtime re-optimisation (Spark 3.x).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Transformations are lazy (build lineage); actions trigger the job.',
          'Laziness enables whole-plan optimisation: predicate pushdown, column and partition pruning, join reordering.',
          'The API you use (SQL vs DataFrame) produces the same Catalyst plans — the API is sugar.',
          'df.explain(True) is your first diagnostic: if pushdown/pruning is missing in the plan, something is off.',
          'AQE adds runtime re-optimisation on Spark 3.x — joins can change strategy mid-flight based on real sizes.',
        ],
        terminology: [
          { term: 'Catalyst', def: 'Spark SQL’s optimiser (rules, cost model, codegen)' },
          { term: 'Lineage', def: 'Chain of transformations enabling fault-tolerant recomputation' },
          { term: 'Predicate pushdown', def: 'Applying filters inside the data source read' },
          { term: 'Column pruning', def: 'Reading only needed columns from a columnar source' },
          { term: 'AQE', def: 'Adaptive Query Execution; runtime re-optimisation of the plan' },
          { term: 'Whole-stage codegen', def: 'Tungsten feature fusing operations into one JVM loop' },
        ],
        mentalModel: 'Spark builds the whole to-do list before doing anything — this window is where all its speed comes from.',
        thirtySecondAnswer:
          'Transformations like select, filter, groupBy and join build the DAG lazily — no data moves; actions like count, show, collect, write, foreach trigger the job. Laziness is what makes Spark fast: Catalyst sees the entire query and applies predicate pushdown (filters read inside the file scan), column and partition pruning, join reordering, and cost-based decisions like broadcast vs sort-merge. Spark 3.x adds AQE, which can re-plan after a stage finishes (coalescing small partitions, splitting skewed ones). I always verify with df.explain(True): if a filter is not pushed into the FileScan or a broadcast does not happen, I investigate statistics or add an explicit hint rather than trust intuition.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is laziness not an inconvenience but Spark’s key optimisation opportunity?',
            answer: 'Because the optimiser sees the entire logical plan before executing anything, it can reorder (push filters below projections), eliminate work (constant folding, cartesian elimination), pick a join strategy from statistics, fuse operations into one codegen loop — none of that is possible if execution started eagerly. It also enables lineage-based fault recovery: a lost executor’s work can be replayed from the DAG.',
            explanation: 'Root-cause understanding.',
            testing: 'Why laziness is a feature, not a quirk.',
            commonWrong: 'Saying "it just saves memory" or framing laziness as a bug.',
          },
          {
            kind: 'concept',
            question: 'Give two things an optimisation can do that would surprise someone who reads the code top-down.',
            answer: '(1) A filter written after a sort can move before it; the sort then sees fewer rows. (2) A join Spark might not have enough stats for can be turned into BroadcastHashJoin at physical planning (or mid-flight by AQE), eliminating the shuffle entirely. Also predicates on partition columns are pruned at the file-scan level, so whole directories are skipped.',
            explanation: 'Surprises are how you find real understanding.',
            testing: 'Do you understand what Catalyst can actually change.',
            commonWrong: 'Only naming "predicate pushdown" without examples of surprising rewrites.',
          },
          {
            kind: 'concept',
            question: 'When can you NOT rely on Catalyst to optimise a plan?',
            answer: 'When logic lives in Python UDFs (opaque: no pushdown, serialisation overhead, per-row Python round-trip — use builtin functions or pandas UDFs/Pandas UDF with Arrow). Also across DataFrame boundary operations Spark cannot see (e.g. write + reread in the same job creates two plans, breaking whole-plan optimisation), and RDD code entirely bypasses Catalyst (only the DAG scheduler remains).',
            explanation: 'Limits of the optimiser.',
            testing: 'Whether they know where the magic stops.',
            commonWrong: 'Believing UDFs are optimised like built-in expressions.',
          },
          {
            kind: 'scenario',
            question: 'EXPLAIN shows a sort-merge join on two tables, but you know the right side is 200MB. What are your options?',
            answer: 'Force a broadcast: spark.sql.autoBroadcastJoinThreshold (with care — 10MB default means it never auto-broadcasts due to stats) or an explicit hint `/*+ BROADCAST(right) */` or broadcast(df) in API. Broadcast avoids the shuffle entirely; 200MB per executor is fine, above a few GB it bloats every executor and can OOM. Verify with EXPLAIN that BroadcastHashJoin is now chosen.',
            explanation: 'Real join strategy tuning.',
            testing: 'Broadcast vs sort-merge economics.',
            commonWrong: "Raising autoBroadcastJoinThreshold globally without checking every query's small-side size.",
          },
          {
            kind: 'scenario',
            question: 'Your team runs 20 separate Spark jobs daily. You notice each starts with the same 30-second scan of the same 2TB table. What do you recommend?',
            answer: 'Options in preference order: (1) prune the scan — partition the table so each job’s date range hits few partitions; (2) cache/materialise an intermediate silver table all jobs share; (3) for a few minutes of repeated work, a Delta/Iceberg OPTIMIZE + compaction schedule reduces reads over many small files. Running 20 jobs reading the same 2TB is wasteful — the fix is pruning before caching, not caching first.',
            explanation: 'Architectural answer beyond "cache it".',
            testing: 'Design and cost awareness.',
            commonWrong: 'Suggesting .cache() as the first answer.',
          },
          {
            kind: 'followup',
            question: 'Why can’t Spark optimise a DataFrame you persist and then re-read within the same job?',
            answer: 'Because persist() materialises at execution time; downstream plans reading from the in-memory cache no longer see the raw source (pushdown/pruning already happened once for what was written). Spark can keep lineage but the pushdown/pruning benefit is bounded by what was cached — caching a wide unfiltered table wastes memory and loses the pruned scan.',
            explanation: 'Subtle but important for production hygiene.',
            testing: 'Depth on laziness boundaries.',
            commonWrong: 'Assuming cache preserves optimisation for downstream consumers.',
          },
        ],
        sources: [
          { label: 'Spark SQL & DataFrames guide', url: 'https://spark.apache.org/docs/latest/sql-programming-guide.html' },
          { label: 'Tuning guide', url: 'https://spark.apache.org/docs/latest/tuning.html' },
        ],
      },
      {
        id: 'data-spark-shuffle',
        title: 'Shuffles, Partitioning & Skew',
        priority: 'must',
        minutes: 16,
        summary:
          'A shuffle is Spark repartitioning data across the cluster to satisfy a wide dependency — the most expensive operation in Spark. Almost all Spark tuning and most "why is my job slow" questions reduce to: how many shuffles, how big, how skewed.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Every desk in an office holds documents; a shuffle is "everyone walk the corridors and hand the right documents to the correct new desk". Narrow operations are colleagues chatting with their own folder (no walking). Shuffle = the corridor traffic jam, and skew = one guy getting a thousand documents while everyone else gets five.',
              },
              {
                type: 'table',
                headers: ['', 'Narrow transformation', 'Wide (shuffle) transformation'],
                rows: [
                  ['Data movement', 'Within a partition', 'Across partitions/executors'],
                  ['Examples', 'map, filter, select, where, union, withColumn', 'groupBy, join (non-broadcast), distinct, repartition, orderBy, sample'],
                  ['Cost', 'Cheap; pipelined in one stage', 'Disk I/O + network + serialisation; stage boundary'],
                  ['Skew risk', 'None', 'Hot keys create huge single partitions'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Every shuffle writes map output to local disk, the reduce side reads it across the network, and everything is serialised. That’s why "avoid shuffle" is the first rule: use broadcast joins when one side is small, repartition once (not repeatedly), avoid repeated groupBy on different keys in sequence, and let AQE coalesce rather than pre-tuning partition counts by hand.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Map stage (n tasks)', packet: 'map output', narration: 'Each task partitions its output', detail: 'Each map task writes, per reduce partition, a file (or part of one) to its local disk — the ShuffleMap output.' },
                    { node: 'Local disk write', packet: 'shuffle files', narration: 'Serialised, compressed', detail: 'Output is sorted by partition id and compressed; these files outlive the task because reduce tasks on other executors still need them.' },
                    { node: 'Fetch (reduce stage)', packet: 'blocks over network', narration: 'Reduce tasks pull their partition', detail: 'Each reduce task reads the portion of every map output belonging to its partition — this is the network-heavy phase.' },
                    { node: 'Merge / aggregate', packet: 'final data', narration: 'Reduce side computes', detail: 'HashAggregate, sort-merge join, or window processing happens here, on the fetched partition.' },
                    { node: 'Next stage tasks', packet: 'n tasks', narration: 'Downstream continues', detail: 'The number of output partitions is spark.sql.shuffle.partitions (default 200) unless AQE coalesces them.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Shuffle in practice: count, skew, fixes',
            blocks: [
              {
                type: 'steps',
                title: 'How to count and tame shuffles',
                steps: [
                  { title: 'Count them in the plan', detail: 'df.explain(): each Exchange node is one shuffle. Multiple exchanges often means the same data is repartitioned on different keys in sequence, which you can collapse by repartitioning once on a shared key.' },
                  { title: 'Set shuffle partitions deliberately', detail: 'spark.sql.shuffle.partitions (default 200) — target roughly 2–3× total executor cores, and remember AQE coalesces automatically in 3.x. Too few → OOM/long tasks; too many → small-file/task scheduling overhead.' },
                  { title: 'Avoid a shuffle when you can', detail: 'Broadcast join for a small side, avoiding distinct-by-then-group-by patterns, and pre-partitioning input by the join key.' },
                  { title: 'Fix skew structurally', detail: 'Salting the hot key (explode a random suffix on the key in both tables, join, then combine), or letting AQE skew-join split the large partition (spark.sql.adaptive.skewJoin.*).' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Salting to defuse a hot key',
                code: `from pyspark.sql import functions as F

# Hot key: "UNKNOWN" customer_id has 40% of rows.
# Give every key N salt versions, join on key+salt, then final groupBy.
N = 16
salted = (df
          .withColumn("salt", (F.rand() * N).cast("int"))
          .withColumn("join_key", F.concat(F.col("customer_id"), F.lit("_"), F.col("salt"))))

# (small side needs to also be expanded to N salted rows per key)
small_salted = (small_df
                .withColumn("salt_seq", F.explode(F.sequence(F.lit(0), F.lit(N - 1))))
                .withColumn("join_key", F.concat(F.col("customer_id"), F.lit("_"), F.col("salt_seq"))))

joined = salted.join(small_salted, "join_key", "left") \\
               .groupBy("customer_id") \\
               .agg(F.sum("revenue").alias("revenue"))  # salt re-collapsed here`
              },
              {
                type: 'callout',
                tone: 'tip',
                title: 'repartition vs coalesce',
                text: 'repartition(n) does a full shuffle (can increase or decrease partitions, even hash distribution). coalesce(n) only merges existing partitions — cheap, no shuffle, but skew-prone (a coalesce to 1 means one task reads everything downstream). Use coalesce when merging small files before a write; use repartition when you need a better distribution or to align with a join key.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Shuffle & partitioning decision',
                  options: ['Increase shuffle partitions', 'Repartition on join key', 'Broadcast join', 'Salting / AQE skew join'],
                  scenarios: [
                    { scenario: 'Two 5TB tables joined on a common key; no side is small; tasks uniformly ~4 minutes.', correct: 1, explanation: 'Pre-repartition both sides on the join key so the join itself needs no shuffle — data lands co-located on the same executor hash bucket. Pure sort-merge on unaligned inputs costs 2 shuffles; aligning to one costs 0 beyond the repartition.', wrong: { 0: 'More partitions with unaligned sources just makes more, smaller shuffle tasks — same network.' , 2: '5TB cannot fit in executor memory to broadcast — broadcast is for small sides only.', 3: 'Skew fix, not needed when tasks are uniform.' } },
                    { scenario: 'Large table joined to a 300MB dim table; Spark chose sort-merge because stats are missing.', correct: 2, explanation: 'Broadcast the small side: avoids the entire shuffle; 300MB per executor is cheap. Either an explicit hint or fix statistics so AQE/optimizer broadcasts automatically.', wrong: { 1: 'Repartitioning would still shuffle the 5TB side — broadcast eliminates that shuffle entirely.', 0: 'More partitions do not help; the whole 5TB is being shuffled needlessly.', 3: 'No skew here — this is a join strategy problem, not a data-imbalance problem.' } },
                    { scenario: 'After a groupBy, one partition is 80% of all data (a key with 40% share).', correct: 3, explanation: 'Skew. AQE skew join, or manual salting, splits the heavy key across many tasks — the standard fix for a hot key.', wrong: { 0: 'More partitions spreads more keys across tasks but the single hot key stays together as one partition.', 1: 'Repartitioning on the same key does not break up the hot key itself.', 2: 'A broadcast does not help a groupBy — there is no join to broadcast here.' } },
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
                text: 'A 20-minute job reads 3TB and aggregates by 5 different keys; the DAG has 6 Exchange nodes because each groupBy repartitions on a different key. Restructure: repartition once on the most-used key if you can, or use window functions over that shared key instead of separate groupBys, and let AQE coalesce the smaller outputs. Time drop: 20 → 6 minutes, purely from removing redundant shuffles — a better ROI than any cluster resize.',
              },
              {
                type: 'qa',
                question: 'What is the single most useful Spark configuration to know by heart?',
                answer: 'spark.sql.shuffle.partitions (plus AQE). It decides how many partitions each shuffle produces, which decides task size, spill risk and scheduling overhead — and it interacts directly with executor count and AQE coalescing.',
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
                  'Shuffle: data re-partitioned across executors for a wide dependency.',
                  'spark.sql.shuffle.partitions: partitions per shuffle (default 200).',
                  'AQE skew join: automatic splitting of a skewed shuffle partition.',
                  'Salting: adding a random suffix to a hot key to parallelise it.',
                  'repartition vs coalesce: full shuffle vs local merge of existing partitions.',
                  'Exchange: the plan node representing a shuffle, the key thing to count in EXPLAIN output.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Every shuffle = disk write + network read + serialization; it is the dominant Spark cost.',
          'Count Exchange nodes in EXPLAIN — most perf wins are from removing redundant shuffles.',
          'Target ~2–3× executor cores per shuffle partition; AQE can auto-coalesce on Spark 3.x.',
          'Broadcast joins eliminate shuffle when one side is small enough (tens to low hundreds of MB).',
          'Skew has structural fixes (AQE skew join, salting, broadcast, repartition-on-key) — throwing memory at it does not.',
        ],
        terminology: [
          { term: 'Shuffle', def: 'Data redistribution across the cluster for wide transformations' },
          { term: 'Wide vs narrow dependency', def: 'Needs partition exchange vs pipelined within partition' },
          { term: 'Skew', def: 'Data imbalance creating one huge partition and a slow task' },
          { term: 'Salting', def: 'Randomised key suffix to parallelise a hot key' },
          { term: 'AQE skew join', def: 'Runtime splitting of uneven shuffle partitions in joins' },
          { term: 'Coalesce', def: 'Local merge of partitions without a shuffle — cheap, but skew-prone' },
        ],
        mentalModel: 'Shuffle = corridor traffic jam; skew = one person getting a thousand documents while everyone else gets five.',
        thirtySecondAnswer:
          'A shuffle re-partitions data across the cluster for a wide dependency — it writes map output to local disk, reduce tasks fetch it over the network, and it serialises and deserialises on the way. Everything on Spark performance reduces to how many shuffles, how big, and how skewed: I count Exchange nodes in EXPLAIN, target ~2–3× executor cores shuffle partitions (with AQE coalescing in Spark 3.x), broadcast small sides to eliminate joins’ shuffles, and pre-repartition on a shared join key when no side is broadcastable. For skew, AQE skew join or salting splits the hot key structurally — adding executors or memory fixes nothing because the problem is data distribution, not capacity.',
        interview: [
          {
            kind: 'concept',
            question: 'What actually happens on disk and network during a shuffle?',
            answer: 'Each map task writes, per reduce partition, a serialised and compressed block to its local disk. Reduce tasks on other executors fetch those blocks over the network, assemble their partition, then compute (aggregate, sort-merge, window). If an executor dies mid-shuffle, Spark recomputes its map output from lineage — this is why shuffle files live on local disk and why the external shuffle service must be enabled for dynamic allocation.',
            explanation: 'Internals-level precision.',
            testing: 'Do they actually know the mechanism or just that it is slow.',
            commonWrong: 'Vague "data moves across the network" with no detail on map/reduce sides or local disk.',
          },
          {
            kind: 'concept',
            question: 'Why is a broadcast join faster than a shuffle join, and where does it break down?',
            answer: 'It eliminates the shuffle entirely: the small side is shipped once to every executor and hash-joined in memory against its local partition. It breaks down when the small side is too big (every executor holds a copy — hundreds of MB is fine, GBs is dangerous), when stats are stale (won’t auto-broadcast), or when the join is skewed on the small side anyway. Broadcast is a strategy, not a universal win.',
            explanation: 'Cost-model understanding.',
            testing: 'When a broadcast is a bad idea.',
            commonWrong: 'Broadcasting without size awareness, or not checking that BroadcastHashJoin actually got chosen.',
          },
          {
            kind: 'concept',
            question: 'How does AQE change the shuffle-partition tuning question?',
            answer: 'AQE lets the engine decide at runtime: it coalesces small shuffle partitions, splits skewed ones in joins, and can switch a sort-merge join to broadcast mid-query when the real sizes differ from estimates. So pre-tuned static partition counts matter less; you set coarse bounds ( AQE + a sensible initial partition count ) and let runtime adapt based on real data.',
            explanation: 'Spark 3.x evolution.',
            testing: 'Whether they know what modern Spark actually does.',
            commonWrong: 'Hand-tuning shuffle partitions as if AQE didn’t exist.',
          },
          {
            kind: 'scenario',
            question: 'A join job takes 40 minutes, 1 task at 38 minutes, others at 30 seconds. Diagnose and fix precisely.',
            answer: 'Skew on one key. Confirm in the Spark UI (that task’s shuffle read dwarfs others). Fix: enable AQE skew join (spark.sql.adaptive.skewJoin.enabled=true, with skewedPartitionFactor/skewedPartitionThresholdInBytes tuned if defaults miss it); if the plan is a broadcastable small side vs skewed large side, broadcast instead. For non-AQE: salt the hot key in both sides, join on key+salt, then collapse the salt in a final groupBy. Do not just add executors — the hot key is one partition regardless.',
            explanation: 'Precise structural fix.',
            testing: 'The classic interview skew question.',
            commonWrong: 'More executors/memory, or ignoring the UI signature.',
          },
          {
            kind: 'scenario',
            question: 'Your ETL writes 200 tiny parquet files per partition and downstream jobs have slowed. What happened and what do you fix?',
            answer: 'Too many shuffle partitions (or repartition with a bad n) created tiny files; the small-file problem kills later scans with file-open overhead and metadata explosion. Fix: repartition/coalesce to a sensible number before write (target file sizes in the 128MB–1GB range), and schedule a compaction/OPTIMIZE job for existing data. Going forward, set AQE target sizes (spark.sql.adaptive.advisoryPartitionSizeInBytes) instead of hard-coding partitions.',
            explanation: 'Small-files problem, a real production issue.',
            testing: 'End-to-end lifecycle awareness of file counts.',
            commonWrong: 'Just adding more executors — that makes more and smaller files worse.',
          },
          {
            kind: 'followup',
            question: 'Why does coalesce(1) sometimes cause OOM while repartition(1) does not?',
            answer: 'coalesce(1) merges existing partitions without a shuffle, so all upstream partition data ends up in one task (the merged one) and one executor must hold/process it all — OOM-prone. repartition(1) performs a shuffle, so the data flows through shuffl-ed partitions and the reduce side still sees one big partition at the end, but the aggregation/sort can handle it with shuffle spill rather than a single unbounded in-memory task.',
            explanation: 'Subtle difference that many engineers get wrong.',
            testing: 'Do they understand the shuffle boundary.',
            commonWrong: 'Assuming they are interchangeable.',
          },
        ],
        sources: [
          { label: 'Spark tuning guide — shuffle', url: 'https://spark.apache.org/docs/latest/tuning.html' },
          { label: 'AQE (Spark 3.x)', url: 'https://spark.apache.org/docs/latest/sql-performance-tuning.html' },
        ],
      },
      {
        id: 'data-spark-caching',
        title: 'Caching, Persistence & Fault Tolerance',
        priority: 'must',
        minutes: 13,
        summary:
          'cache()/persist() stores a DataFrame’s partitions so later actions don’t recompute lineage — but it costs memory and can become stale. Fault tolerance in Spark is by lineage: any lost partition can be recomputed, so shuffle and cache are accelerators, not correctness requirements.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Caching is prepping ingredients for tomorrow’s dinner: saves time if you actually cook them again today, wastes fridge space (and goes off) if you don’t. Fault tolerance is the recipe book: even if an ingredient is destroyed, you can cook it again from the recipe, because the recipe is lineage.',
              },
              {
                type: 'table',
                headers: ['Storage level', 'Memory', 'Disk', 'Use case'],
                rows: [
                  ['MEMORY_AND_DISK (DataFrame cache default)', 'Yes, spill to disk', 'Yes', 'General caching of DataFrames'],
                  ['MEMORY_ONLY', 'Yes', 'No', 'Small hot data, fully in memory'],
                  ['MEMORY_AND_DISK_SER', 'Serialised, compact', 'Yes', 'Default for RDDs; smaller footprint, costlier read'],
                  ['DISK_ONLY', 'No', 'Yes', 'Very large data, low re-read latency needs'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Caching is powerful and easy to mis-use: cached DataFrames keep partitions in executor memory until evicted (LRU) or unpersist(), and can go stale if the underlying source changes (though Spark does not proactively invalidate). A cache on an unfiltered wide table just wastes memory; a cache on a hot narrow filtered set is a big win. Caching is a tuning knob, never a correctness mechanism.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'cache() called', packet: 'plan unchanged', narration: 'Persistence requested, not executed', detail: 'cache marks the DataFrame to be materialised on the next action; nothing is stored yet.' },
                    { node: 'First action', packet: 'blocks cached', narration: 'Actual materialisation', detail: 'Partitions are computed as normal and stored in executor BlockManagers as they are produced.' },
                    { node: 'Second action', packet: 'blocks reused', narration: 'Lineage skipped for cached parts', detail: 'The plan still contains the lineage but the scheduler sees a "cached" node and skips recomputation.' },
                    { node: 'Executor loss', packet: 'blocks gone', narration: 'Recomputation from lineage', detail: 'Lost cache is a performance hit, not a correctness hit — Spark recomputes from the source if the data is still available.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Fault tolerance: how lineage actually saves you',
            blocks: [
              {
                type: 'steps',
                title: 'When an executor dies mid-job',
                steps: [
                  { title: 'Task loss detected', detail: 'Driver notices a task heartbeat timeout / failure and marks the partition as failed.' },
                  { title: 'Retry within the stage', detail: 'The same partition is scheduled (up to spark.task.maxFailures = 4 by default), possibly on another executor, preferring data-local nodes.' },
                  { title: 'Shuffle map output loss', detail: 'If the map stage’s output is gone, its tasks recompute; if only reduce-side tasks are lost, they refetch existing map outputs.' },
                  { title: 'Cached blocks loss', detail: 'Blocks are recomputed from lineage on the next access — a slowdown, not data loss.' },
                  { title: 'Whole stage/executor failure', detail: 'Stage retries; after repeated failures the job fails. Checkpointing cuts long lineages by materialising to reliable storage (HDFS/S3) so recomputation is bounded.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Checkpointing to cut deep lineage (a correctness + perf tool)',
                code: `spark.sparkContext.setCheckpointDir("s3://checkpoints/")

long_lineage_df = raw.join(fct).join(dim_a).join(dim_b).filter(...)

# Persist to a real FS so lineage does not extend unboundedly;
# downstream failures recompute from here, not from raw.
long_lineage_df.checkpoint()   # materialises to the checkpoint dir`,
              },
              {
                type: 'qa',
                question: 'Is caching a fault-tolerance mechanism?',
                answer: 'No. Caching accelerates repeated access within one job; fault tolerance comes from lineage replay. Cache loss is a slowdown, cache presence never fixes a correctness issue — the two are orthogonal. Checkpointing to a reliable store is the only mechanism that shortens lineage durably.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Choose the Spark feature',
                  options: ['cache()', 'checkpoint()', 'repartition', 'Broadcast hint'],
                  scenarios: [
                    { scenario: 'Same filtered DataFrame is aggregated 5 different ways in one job.', correct: 0, explanation: 'cache() materialises once; the 5 downstream actions reuse the blocks without re-scanning source.', wrong: { 1: 'Checkpointing to disk for a small hot set within one job is overkill and slower to read than memory.', 2: 'Repartitioning changes layout, not reuse.', 3: 'No join involved.' } },
                    { scenario: 'A 40-step lineage keeps re-executing upstream on every stage failure.', correct: 1, explanation: 'Checkpoint to a reliable store (HDFS/S3) breaks the lineage so recovery re-executes from the checkpoint, not from the raw source.', wrong: { 0: 'Caching is per-job, lost on executor death; it does not shorten durable lineage.', 2: 'Repartitioning does not change lineage depth.', 3: 'Unrelated to the failure pattern.' } },
                    { scenario: 'A 300MB dim table is joined to a 5TB fact repeatedly across stages. You want to avoid 5 shuffles.', correct: 3, explanation: 'Broadcast hint puts the small side on every executor, eliminating the shuffle — the classic right answer when one side is small.', wrong: { 0: 'Caching helps repeated scans of the same data, not cross-stage join strategy.', 1: 'Checkpointing does not change join strategy.', 2: 'Repartitioning both sides on the join key would also work but costs shuffles once; broadcast is cheaper for a 300MB side.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Production habits I follow: never cache unless you can name the second access; cache narrow, filtered, reused DataFrames; always unpersist in a finally block. Use checkpointing on very long lineages before Spark 3.x lineage optimisations (Spark 3.4+ has better lineage truncation). Keep default MEMORY_AND_DISK_SER for DataFrames and remember cache is per-partition, so partial executor loss still lets other partitions stay cached.',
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
                  'cache()/persist(): materialise a DataFrame in executor memory/disk for reuse.',
                  'Storage level: MEMORY_ONLY, MEMORY_AND_DISK, MEMORY_AND_DISK_SER, DISK_ONLY.',
                  'BlockManager: executor component holding cached blocks and shuffle files.',
                  'Lineage: chain of transformations enabling recomputation.',
                  'Checkpoint: materialisation to a reliable store, cutting lineage.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'cache()/persist() is a performance accelerator for repeated access within a job — never a correctness mechanism.',
          'Fault tolerance comes from lineage re-execution, not from caching.',
          'Cache loss is a slowdown; shuffle loss triggers recomputation from upstream.',
          'Checkpointing to reliable storage shortens long lineages durably.',
          'Always unpersist cached DataFrames; never cache a wide unfiltered table.',
        ],
        terminology: [
          { term: 'cache()', def: 'Persist a DataFrame’s partitions for in-process reuse' },
          { term: 'Storage level', def: 'Memory vs disk, serialised or not' },
          { term: 'Lineage', def: 'The DAG of transformations enabling fault-tolerant recomputation' },
          { term: 'Checkpoint', def: 'Materialisation to reliable storage, cutting lineage' },
          { term: 'BlockManager', def: 'Executor-side store for cached and shuffle data' },
        ],
        mentalModel: 'Cache = prepped ingredients; lineage = recipe. One saves time, the other keeps the meal possible.',
        thirtySecondAnswer:
          'cache()/persist() stores a plan result in executor BlockManagers, so subsequent actions reuse blocks instead of recomputing lineage. Default storage level for DataFrames is MEMORY_AND_DISK (with serialised RDD variant MEMORY_AND_DISK_SER). It is a performance optimisation, not fault tolerance — fault tolerance comes from lineage re-execution: Spark can re-run any lost partition’s transformations from source, while cache loss is just a recomputation cost. Long lineages that re-execute everything on failure get checkpointed to a reliable store, which truncates lineage durably. My rules: cache only when you can name the second access, keep the data narrow and filtered, always unpersist, and use checkpoint() for very long lineages.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the default storage level for DataFrame cache() and why?',
            answer: 'MEMORY_AND_DISK (DataFrames are stored in a serialised columnar in-memory format, with spill to disk if an executor cannot hold the partitions). Choosing this default means a cache never silently OOMs the executor — it spills, and re-reads from disk when memory-blocked. MEMORY_ONLY risks evicting to nothing (and re-computing on access).',
            explanation: 'Defaulting with a reason.',
            testing: 'Do you know the defaults, and why.',
            commonWrong: 'Saying MEMORY_ONLY, or not knowing spilling exists.',
          },
          {
            kind: 'concept',
            question: 'How does Spark tolerate a lost executor without a checkpoint?',
            answer: 'Lineage: the scheduler re-runs the lost partitions through their transformations on remaining executors, from source if necessary — including re-computing shuffle map output. Cost: recomputation time; the trade-off is accepted because recomputation is usually cheaper than managing durable replication for every intermediate.',
            explanation: 'Root-cause of Spark’s fault tolerance.',
            testing: 'Whether they can name lineage as the mechanism.',
            commonWrong: 'Saying it "retries tasks" without explaining lineage.',
          },
          {
            kind: 'concept',
            question: 'When is checkpointing genuinely necessary rather than cache?',
            answer: 'When lineage is long enough that recomputation after failure is expensive (e.g. 20+ stages of expensive joins); when the source is unrepeatable (e.g. a streaming offset, or a one-time API pull); and when Spark’s automatic lineage truncation is not enough. Checkpointing to HDFS/S3 gives a durable intermediate so recovery restarts from there.',
            explanation: 'Distinguish performance from durability.',
            testing: 'Precision on what checkpoint buys.',
            commonWrong: 'Using the words interchangeably.',
          },
          {
            kind: 'scenario',
            question: 'You have a job that caches a 6TB DataFrame and takes 50 minutes, using 90% cluster memory, but you only call cache for one downstream count that takes 2 minutes. Worth it?',
            answer: 'No — remove the cache. A single downstream access means there is no reuse: the cache is a 6TB memory hoard for one action, and the job runs slower because of memory pressure and GC on other tasks. Caching pays off only with real reuse; the rule is "name the second access before you cache".',
            explanation: 'Practical cost-benefit judgement.',
            testing: 'Whether they cache reflexively.',
            commonWrong: 'Cache by default or "just in case".',
          },
          {
            kind: 'scenario',
            question: 'Your cached DataFrame results seem wrong after the source table was refreshed mid-job. What happened?',
            answer: 'Cache is a snapshot: once materialised, it is not invalidated because the source changed. Within a job you should either read the source fresh for each stage (letting lineage handle consistency) or recompute intentionally with unpersist() before the refresh point. This is one reason long-lived cached DataFrames across jobs are dangerous — a cross-job cache assumes the underlying table is stable.',
            explanation: 'Staleness edge case, a real interview probe.',
            testing: 'Whether they know caching doesn’t invalidate.',
            commonWrong: 'Assuming cache auto-invalidates on source change.',
          },
          {
            kind: 'followup',
            question: 'Does caching help fault tolerance or just speed?',
            answer: 'Just speed — and in some cases it actually makes recovery cheaper in a specific way (a cached partition of a long lineage does not need to re-run everything upstream), but the correct mental model is: lineage is the fault tolerance, cache is the accelerator. Checkpoint to real storage if you want durability across job restarts.',
            explanation: 'Sharp distinction.',
            testing: 'Whether they conflate the two.',
            commonWrong: 'Listing caching as a fault-tolerance mechanism.',
          },
        ],
        sources: [
          { label: 'RDD persistence', url: 'https://spark.apache.org/docs/latest/rdd-programming-guide.html#RDD-Persistence' },
          { label: 'Checkpointing in Spark', url: 'https://spark.apache.org/docs/latest/streaming-programming-guide.html#checkpointing' },
        ],
      },
      {
        id: 'data-spark-jobs',
        title: 'Reading, Writing & the Small-Files Problem',
        priority: 'must',
        minutes: 12,
        summary:
          'Reads and writes in Spark are where real-world pain lives: file formats, partition schemes, concurrent writers, and the small-files problem that quietly kills downstream performance.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A warehouse full of tiny boxes is a nightmare to move — the small-files problem. A warehouse with a few well-labelled pallets moves fast. Whether Spark reads or writes, you are managing pallets of Parquet files (and their metadata), not just bytes.',
              },
              {
                type: 'table',
                headers: ['', 'Read', 'Write'],
                rows: [
                  ['Main knobs', 'Partition filters, projection, schema inference', 'Repartition/coalesce, write mode, partitionBy, target file size'],
                  ['Cost', 'File open + footer + column reads', 'Serialisation + # of files written'],
                  ['Risk', 'Schema inference surprises, many small files', 'Too many small files; overwrite races'],
                  ['Good practice', 'Explicit schema, pruned partitions, columnar format', 'Repartition to target sizes; partitionBy on low-cardinality key'],
                ],
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The small-files problem',
                text: 'Thousands of 5MB Parquet files are slower to read than a few 1GB files: every file open costs metadata lookup and footer parsing, and manifests explode. Causes: over-repartitioning, streaming micro-batches with tiny intervals, high-cardinality partitionBy. Fix: coalesce/repartition to a target file size (128MB–1GB), Delta/Iceberg OPTIMIZE / rewrite_data_files on a schedule, and AQE advisory partition sizes instead of hard-coded partition numbers.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'read.parquet(path)', packet: 'plan only', narration: 'Lazily resolve a source', detail: 'Nothing is read until an action; the plan records the path and any pushed predicates.' },
                    { node: 'Catalyst prunes', packet: 'PartitionFilters + columns', narration: 'Skip unneeded dirs/columns', detail: 'Partition pruning on partition columns; column pruning via Parquet footer; zone-map skipping via stats.' },
                    { node: 'Task scans files', packet: 'part files', narration: 'One task per split, not per file', detail: 'Parquet files are split internally at row-group boundaries — one 1GB file can be scanned by multiple tasks efficiently.' },
                    { node: 'Compute', packet: 'in-memory partitions', narration: 'Pipelined transformations', detail: 'Narrow transformations flow without materialising intermediates between stages.' },
                    { node: 'Action', packet: 'return / write', narration: 'Results emitted', detail: 'Actions materialise the plan into output — writes are what actually hit storage.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Write patterns in practice',
            blocks: [
              {
                type: 'code',
                lang: 'python',
                caption: 'Three writes: raw file write, partitioned write, Delta upsert',
                code: `# 1) Plain partitioned Parquet write — be deliberate about file count
(df
 .repartition(64, "customer_id")             # pick a sensible size, not a guess
 .write
 .partitionBy("dt")                          # low-cardinality partition column
 .mode("overwrite")
 .parquet("s3://lake/sales/"))

# 2) Delta upsert from a stream (idempotent, ACID)
from delta.tables import DeltaTable

delta_table = DeltaTable.forName(spark, "analytics.silver_orders")
delta_table.alias("t").merge(
    batch_df.alias("s"),
    "t.order_id = s.order_id"
).whenMatchedUpdateAll() \\
 .whenNotMatchedInsertAll() \\
 .execute()

# 3) Dynamic partition overwrite (Spark 2.3+)
spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")
df.write.mode("overwrite").partitionBy("dt").parquet("s3://lake/sales/")
# Only the partition values present in df are overwritten — the rest preserved.`,
              },
              {
                type: 'steps',
                title: 'Writing safely to a lake table',
                steps: [
                  { title: 'Choose the write mode deliberately', detail: 'append (safe), overwrite (careful — full-table replace unless partitionOverwriteMode=dynamic), errorifexists (default, prevents accidents).' },
                  { title: 'Size the files', detail: 'repartition to a target (e.g. `df.repartition(ceil(est_bytes / 512MB))`) or let AQE advisoryPartitionSizeInBytes do it on Spark 3.x.' },
                  { title: 'Partition by a low-cardinality column', detail: 'Date, region, hour — not customer_id (millions of values → small-file explosion).' },
                  { title: 'Make re-runs idempotent', detail: 'Partition overwrite or Delta MERGE keyed by a business key — never blind append to a table that may be retried.' },
                  { title: 'Concurrent writers', detail: 'Without a table format, two jobs overwriting the same partition last-writer-wins. Delta/Iceberg give optimistic concurrency: one commit wins, the other retries or fails cleanly.' },
                ],
              },
              {
                type: 'qa',
                question: 'Why is a Parquet file internally splittable while a gzip CSV is not?',
                answer: 'Parquet has row groups and a footer with offsets — Spark reads row groups in parallel across tasks. Gzip is a single compressed stream with no random-access markers, so one task must read the whole file — making it unsplittable and a skew hazard on large gzipped files.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Read/write decision',
                  options: ['partitionBy dt', 'partitionBy customer_id', 'coalesce before write', 'overwrite whole table'],
                  scenarios: [
                    { scenario: 'Writing 100M rows/day partitioned by date; downstream queries always filter a date range.', correct: 0, explanation: 'partitionBy the date column: queries prune to one date partition, and each partition has hundreds of files (not millions) — a healthy size.', wrong: { 1: 'customer_id is high-cardinality; each value gets its own directory, creating millions of tiny files.', 2: 'coalesce helps file size but does not give you partition-level pruning at read time.', 3: 'Whole-table overwrite destroys history and is not safe for concurrent writers.' } },
                    { scenario: 'Streaming produces 200 files per 10-second micro-batch; scans are slowing down daily.', correct: 2, explanation: 'Coalesce (or AQE target size) to a few larger files per batch, and schedule compaction/OPTIMIZE on the existing data to merge historical small files.', wrong: { 0: 'A date partition does not fix the per-batch file count.', 1: 'More partitions makes the problem worse.', 3: 'Overwriting is unrelated to file-size hygiene.' } },
                    { scenario: 'Daily ETL reloads one day’s data into a large existing table; other partitions must survive.', correct: 2, explanation: 'Dynamic partition overwrite (or Delta replaceWhere on dt) touches only the partition being reloaded — other partitions and their history stay intact.', wrong: { 0: 'Partitioning is already presumably there; the question is what to overwrite.', 1: 'Repartitioning is irrelevant to the concurrent-writer / selective-update problem.', 3: 'Full-table overwrite would erase every other partition — a destructive mistake.' } },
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
                  'Small-files problem: many tiny files killing read performance and metadata.',
                  'partitionBy: Hive-style directory partitioning on write.',
                  'partitionOverwriteMode=dynamic: overwrite only partitions present in the DataFrame.',
                  'replaceWhere: Delta option to atomically overwrite a filtered subset.',
                  'Row group: Parquet’s internal splittable block.',
                  'OPTIMIZE / rewrite_data_files: compaction commands in Delta/Iceberg.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Parquet is splittable (row groups); gzip CSV is not — format choice affects parallelism.',
          'Repartition to target file sizes on write; partitionBy low-cardinality columns only.',
          'partitionOverwriteMode=dynamic / Delta replaceWhere makes targeted re-runs safe.',
          'Small-files problem is caused by over-repartitioning, aggressive partitions and high-frequency micro-batches.',
          'Delta/Iceberg compaction (OPTIMIZE) is the scheduled hygiene job nobody forgets twice.',
        ],
        terminology: [
          { term: 'partitionBy', def: 'Directory-based partitioning on write' },
          { term: 'Dynamic partition overwrite', def: 'Overwrite only partitions present in the DataFrame' },
          { term: 'replaceWhere', def: 'Delta predicate-based atomic overwrite' },
          { term: 'Row group', def: 'Parquet internal splittable block of rows' },
          { term: 'OPTIMIZE', def: 'Delta command compacting small files into larger ones' },
        ],
        mentalModel: 'A lake is a warehouse of pallets — write big, well-labelled pallets, not thousands of shoeboxes.',
        thirtySecondAnswer:
          'Spark reads are plan-driven: Catalyst prunes partitions and columns, and Parquet row groups can be split across tasks for parallel scans — unlike gzip CSV, which is unsplittable and a skew hazard. Writes are where the real work is: size your files deliberately (repartition or AQE advisory sizes targeting ~128MB–1GB), partitionBy only low-cardinality columns like date (customer_id creates millions of tiny directories), and make re-runs idempotent with partition overwrite or Delta MERGE. The small-files problem is the most common performance killer I see: fix it by coalescing on write and scheduling DELTA OPTIMIZE or Iceberg rewrite_data_files compaction.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is gzip CSV problematic for large files in Spark?',
            answer: 'Gzip produces one compressed stream with no random-access boundaries, so Spark cannot split it — one task must read the entire file. A 5GB gzipped CSV becomes one slow, skewed task; Parquet/ORC split internally by row groups so one file can be processed by many tasks in parallel.',
            explanation: 'Format-level mechanics.',
            testing: 'Know why splittability matters.',
            commonWrong: 'Saying "CSV is bad" without the compression/split reason.',
          },
          {
            kind: 'concept',
            question: 'What are the real costs of the small-files problem, beyond "it is slow"?',
            answer: 'Per-file footer/open overhead on reads, exploding metadata (huge manifests in Iceberg, growing _delta_log, listing costs on S3), more tasks to schedule, more object-store API calls, more compaction work later, and eventual write contention. It also hurts concurrency: many jobs re-listing and reading the same millions of files.',
            explanation: 'Ecosystem-level impact.',
            testing: 'Depth beyond performance intuition.',
            commonWrong: 'Just saying "slow reads".',
          },
          {
            kind: 'concept',
            question: 'When would you choose coalesce over repartition before a write?',
            answer: 'When you only want to reduce the number of files and the input partitions are reasonably balanced — coalesce merges without a shuffle, which is cheap and usually fine for a write. Prefer repartition when you need better distribution (e.g. a shuffle to fix skew or to align to a partition scheme) — coalesce would produce one giant task if the input was skewed.',
            explanation: 'Subtle but consequential.',
            testing: 'Do they know the trade-offs.',
            commonWrong: 'Always using repartition (wasted shuffle), or coalesce with skewed inputs.',
          },
          {
            kind: 'scenario',
            question: 'A Delta table has grown to 500k tiny files; queries are slowing down. What is your plan?',
            answer: 'Schedule OPTIMIZE on high-traffic partitions first (OPTIMIZE table WHERE dt >= current_date - 7), with Z-ORDER on the common filter columns, then extend to older partitions gradually. Enable auto-optimize / optimizeWrite on Delta, and set up the VACUUM retention to clean orphaned files. Never blast the whole table at once — compaction of 500k files is a long operation.',
            explanation: 'Operational plan, not a one-line command.',
            testing: 'Real production hygiene.',
            commonWrong: 'Running OPTIMIZE with no WHERE and hoping it finishes tonight.',
          },
          {
            kind: 'scenario',
            question: 'Two jobs write the same Delta table concurrently: one appends, one rewrites a partition. What happens?',
            answer: 'Delta/Iceberg give snapshot isolation and optimistic concurrency: both proceed, and at commit the conflicting writer fails or retries (depending on isolation level). Without a table format it would be last-writer-wins at the file level. With Delta, use MERGE for appends that conflict with rewrites, or partition writes so they target disjoint predicates.',
            explanation: 'Real concurrency handling.',
            testing: 'Table format semantics under contention.',
            commonWrong: 'Expecting silent interleaving or automatic conflict-free appends.',
          },
          {
            kind: 'followup',
            question: 'Why is streaming to a partition-by-date table a small-files factory, and what is the fix?',
            answer: 'Every micro-batch (often seconds apart) writes new files per partition, giving thousands of small files per hour when your cadence is much faster than your file target. Fix: batch writes into rolling windows (write every 5–15 min), use Delta/Iceberg in streaming mode with OPTIMIZE on a schedule, or land stream into a delta-staging table and compact into the main table periodically.',
            explanation: 'The exact production pattern interviews probe.',
            testing: 'Real operational knowledge.',
            commonWrong: 'Not knowing compaction/OPTIMIZE is scheduled work, not automatic.',
          },
        ],
        sources: [
          { label: 'Delta Lake OPTIMIZE', url: 'https://docs.delta.io/latest/delta-utility.html#optimize' },
          { label: 'Spark partition overwrite', url: 'https://spark.apache.org/docs/latest/sql-data-sources-load-save-functions.html' },
          { label: 'Parquet format', url: 'https://parquet.apache.org/docs/' },
        ],
      },
      {
        id: 'data-spark-streaming',
        title: 'Structured Streaming Essentials',
        priority: 'must',
        minutes: 14,
        summary:
          'Structured Streaming treats a stream as an unbounded table: you write batch-like DataFrame code, Spark handles offsets, state and checks — the micro-batch or continuous mode is a config, not a rewrite.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Think of the stream as a table that keeps growing. Your query is written as if it were batch SQL — Spark’s job is to keep it up-to-date on the latest rows. Offsets are the bookmark of what has been read; checkpoints are the saved game.',
              },
              {
                type: 'table',
                headers: ['', 'Micro-batch mode', 'Continuous mode'],
                rows: [
                  ['Latency', '~100ms–seconds', 'Single-digit ms (experimental)'],
                  ['Programming', 'Same DataFrame API', 'Same API, different trigger'],
                  ['State & sinks', 'Full support', 'Limited (no aggregations on stateful ops)'],
                  ['Trigger', 'processingTime="1 minute", Once, AvailableNow', 'continuous="1 second"'],
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'readStream from Kafka', packet: 'offset ranges', narration: 'Source knows its offsets', detail: 'Kafka source tracks per-topic-partition offsets; the engine reads only up to the last committed offset.' },
                    { node: 'Engine batch', packet: 'micro-batch', narration: 'Batch of new offsets processed', detail: 'Spark pulls the new range as a batch, transforms it just like a static DataFrame.' },
                    { node: 'State store', packet: 'keyed state (RocksDB/HDFS-backed)', narration: 'Aggregation/window state persisted', detail: 'Stateful ops (groupBy, streaming joins, windows) keep incremental state in a per-partition state store, checkpointed to a reliable store.' },
                    { node: 'Watermark applied', packet: 'watermark delay', narration: 'Limits late-data state', detail: 'Watermark tells the engine how long to wait for late events before evicting state — a trade-off between completeness and memory.' },
                    { node: 'Sink commit', packet: 'atomic', narration: 'Idempotent write + checkpoint', detail: 'The sink uses the batch ID to be idempotent (Delta uses txn appends); the checkpoint records offsets + state.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'State, watermarks, windows and joining streams',
            blocks: [
              {
                type: 'code',
                lang: 'python',
                caption: 'A 5-minute tumbling window with a 10-minute watermark',
                code: `from pyspark.sql import functions as F

clicks = (spark.readStream
          .format("kafka")
          .option("kafka.bootstrap.servers", "broker:9092")
          .option("subscribe", "clicks")
          .load()
          .select(
              F.col("value").cast("string").alias("json"),
              F.from_json(F.col("value").cast("string"), schema).alias("ev"),
              F.col("timestamp")              # event-time column
          )
          .select("ev.*")
          .withWatermark("event_ts", "10 minutes")   # how long we accept late events
       )

agg = (clicks
       .groupBy(F.window("event_ts", "5 minutes"), F.col("page_id"))
       .count())

query = (agg.writeStream
         .outputMode("update")        # or append/complete
         .format("delta")             # transactional sink for end-to-end exactly-once
         .option("checkpointLocation", "s3://checkpoints/clicks_agg/")
         .trigger(processingTime="1 minute")
         .start())`,
              },
              {
                type: 'steps',
                title: 'What each line is actually doing',
                steps: [
                  { title: 'withWatermark', detail: 'Tells the engine: keep state for 10 minutes past the max event time. After that, late events for an already-finalised window are dropped (append mode) or update the previous result (update mode).' },
                  { title: 'window()', detail: 'Session/tumble on event time; windows are event-time intervals, not processing intervals. Output is keyed on (window_start, window_end).' },
                  { title: 'outputMode', detail: 'append: only finalised results (lowest cost, waits for watermark). update: emits changed aggregates each micro-batch. complete: entire result table each time (expensive, only for small results).' },
                  { title: 'checkpointLocation', detail: 'Offsets per source partition, plus state-store data and sink commits. Losing this means restarting from an arbitrary offset — you lose exactly-once.' },
                  { title: 'trigger', detail: 'processingTime for micro-batch cadence, Once/AvailableNow for a one-shot batch-style backfill over the current offsets.' },
                ],
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'State store growth',
                text: 'Unbounded state (a streaming join with no watermark, a groupBy with no window, a sessionization with no expiry) grows forever and eventually fails a job. Every stateful streaming op needs a bounded lifetime: watermark, session window with a gap duration, or an explicit dropDuplicates with watermark.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Streaming design choice',
                  options: ['append + watermark', 'update mode', 'complete mode', 'streaming join without watermark'],
                  scenarios: [
                    { scenario: 'Hourly revenue aggregates written to a dashboard table; you only need final numbers per window.', correct: 0, explanation: 'append + watermark: cheapest, finalises each window once the watermark passes, and keeps state bounded.', wrong: { 2: 'complete mode re-emits the entire result table every micro-batch — wasteful, only viable for very small results.', 1: 'update mode gives per-batch intermediate results — good if dashboards can handle partial, but costs more state and emits churn.', 3: 'A join is not required here.' } },
                    { scenario: 'Real-time alert needs current click count per page, updated every micro-batch.', correct: 1, explanation: 'update mode emits the changed aggregates each batch, so alerting sees fresh (possibly finalised-later) numbers immediately.', wrong: { 0: 'Append waits for the watermark to finalise — delays would break alerting.', 2: 'Complete mode is far more expensive than update for large cardinality.', 3: 'No join semantics needed for a simple counter.' } },
                    { scenario: 'Join clickstream to an ads dim that updates continuously; clicks are 20 minutes late.', correct: 0, explanation: 'append + a 20-minute watermark keeps the join state bounded and lets the engine handle lateness; the join completes once the watermark passes.', wrong: { 1: 'An unbounded streaming join without watermark grows state forever and eventually fails.', 2: 'Complete mode re-emits the whole joined table every micro-batch — unworkable at stream scale.', 3: 'The same unbounded-state risk applies; a watermark is mandatory.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'In production I favour Delta as the sink (transactional, allows incremental downstream reads), a checkpoint location per query (never shared across queries), state store on RocksDB for large cardinality (spark.sql.streaming.stateStore.providerClass=RocksDBStateStoreProvider, Spark 3.2+), and a backfill trigger using AvailableNow for a bounded catch-up rather than a manual restart from scratch.',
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
                  'withWatermark: bounded window of lateness the engine tolerates.',
                  'Windowing: event-time-based aggregation buckets.',
                  'State store: per-partition keyed state (HDFS-backed or RocksDB) for stateful ops.',
                  'Checkpoint location: offsets + state + sink commit records.',
                  'Output modes: append, update, complete.',
                  'AvailableNow: process everything available now, then stop (Spark 3.3+).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Structured Streaming is written like batch SQL; the engine handles offsets, state and checkpoints.',
          'Watermarks bound late-arriving events and keep state from growing forever.',
          'Output mode changes what you get per batch — append is cheapest, complete is most expensive.',
          'Checkpoint location must be per query and never lost, or you lose exactly-once.',
          'Streaming joins and aggregations need explicit bounded state, no exceptions.',
        ],
        terminology: [
          { term: 'Watermark', def: 'Max tolerated lateness, bounding state retention' },
          { term: 'State store', def: 'Keyed per-partition state backing stateful streaming ops' },
          { term: 'Output mode', def: 'append / update / complete — what the sink receives' },
          { term: 'Trigger', def: 'When a micro-batch runs (processingTime, Once, AvailableNow)' },
          { term: 'Checkpoint', def: 'Durable stream state (offsets, state, sink commits)' },
        ],
        mentalModel: 'An unbounded table you keep re-querying, with a bookmark for what you have already read.',
        thirtySecondAnswer:
          'Structured Streaming models a stream as an unbounded table: I write batch-like DataFrame code and Spark handles offsets, incremental state and checkpoints in either micro-batch (seconds) or continuous (ms) modes. The engine tracks per-partition Kafka offsets, keeps stateful aggregation/window state in the state store (RocksDB for high cardinality), applies watermarks to bound lateness and state lifetime, and commits to a transactional sink (Delta, Kafka with unique batch id) for effective exactly-once. The things that go wrong in production are unbounded state — a join with no watermark, a groupBy with no window — and lost checkpoint directories, which break exactly-once.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain watermarks — what do they actually bound?',
            answer: 'A watermark is the maximum event-time lateness the engine tolerates: state (windows, joins, dedupe) is retained until max(event_time) - watermark. Events later than that are dropped in append mode, or update an already-emitted result in update mode. Watermarks bound both correctness (how late you accept) and memory (how much state you keep).',
            explanation: 'Correct precision on what the watermark bounds.',
            testing: 'Real depth on one of the trickiest streaming concepts.',
            commonWrong: 'Calling it "a delay for late data" without the state-retention implication.',
          },
          {
            kind: 'concept',
            question: 'What is stored in a Structured Streaming checkpoint, and what breaks if you lose it?',
            answer: 'Per-source offsets (which Kafka partitions/offsets are read), the state store data for stateful operations, and the sink commit log (batch IDs for idempotent writes). Losing it means restarted runs cannot know their position or resume state, breaking exactly-once — you’d resync from a chosen offset, accepting duplicates or loss depending on the sink.',
            explanation: 'Concrete internals.',
            testing: 'Do they know what the checkpoint actually holds.',
            commonWrong: 'Saying "checkpoint stores state" without offsets and the sink commit records.',
          },
          {
            kind: 'concept',
            question: 'Why is a streaming join without a watermark problematic?',
            answer: 'It is unbounded state: the engine cannot know when to evict buffered rows for keys that may still match, so buffered state grows indefinitely and throughput degrades until OOM. A watermark bounds join state: rows older than the watermark cannot match anything new and are evicted.',
            explanation: 'The classic state-bound issue.',
            testing: 'Does the candidate reason about state lifetime.',
            commonWrong: 'Treating streaming joins as the same as batch joins for state.',
          },
          {
            kind: 'scenario',
            question: 'Your streaming job restarts and emits duplicates for the last hour. Diagnose.',
            answer: 'Likely the sink is not transactional (or the sink does not track batch IDs) and the source offsets were re-read after the restart, re-emitting already-processed results. Fix: use a transactional sink (Delta: idempotent via batch ID, Kafka: write with a per-batch unique key, or dedupe downstream by key+event_ts). Also verify the checkpoint location was not wiped — restoring it resumes correctly.',
            explanation: 'Real debugging, plus the right sink choice.',
            testing: 'Whether they can actually make exactly-once work.',
            commonWrong: 'Saying "just add a dedupe" without identifying the missing transactional sink or checkpoint loss.',
          },
          {
            kind: 'scenario',
            question: 'A stream has 5% late events up to 3 hours. What watermark should you pick, and what are the trade-offs?',
            answer: 'A 3-hour watermark (or slightly more, e.g. 3h15, to cover tail) captures all late events, but keeps state — windows, joins, dedupe — for 3 hours longer, so state store size and memory grow accordingly. Pick the smallest watermark your business needs: e.g. a 90-day retention analytics may only tolerate 10 minutes of lateness, while a fraud system needs more. Also consider the sink mode: append mode with a 3-hour watermark means dashboards see results 3+ hours late.',
            explanation: 'The trade-off is not "just use a bigger watermark".',
            testing: 'Cost-benefit of watermark size.',
            commonWrong: 'Assuming a larger watermark is always safer.',
          },
          {
            kind: 'followup',
            question: 'How do you backfill a streaming job that only processes new offsets?',
            answer: 'Two patterns: (1) AvailableNow trigger reads the backlog in one bounded run using the same code. (2) Run a separate batch job over historical offsets (e.g. read from a beginning offset / date range), then start the streaming job after — but ensure the batch is idempotent and does not race the stream (e.g. write into the same Delta table with careful partitioning / MERGE on key).',
            explanation: 'Practical streaming recovery.',
            testing: 'Real-life operational maturity.',
            commonWrong: 'Restarting the streaming job from an old offset, which mixes live stream and backfill and double-emits.',
          },
        ],
        sources: [
          { label: 'Structured Streaming guide', url: 'https://spark.apache.org/docs/latest/structured-streaming-programming-guide.html' },
          { label: 'Delta Lake streaming', url: 'https://docs.delta.io/latest/delta-streaming.html' },
        ],
      },
    ],
  },
  {
    id: 'data-m5',
    title: 'Kafka & Streaming',
    blurb: 'Topics, partitions, consumer groups, offsets, replication, ordering, delivery guarantees, event-time, watermarks — the deepest streaming module.',
    lessons: [
      {
        id: 'data-kafka-core',
        title: 'Kafka Fundamentals: Topics, Partitions, Brokers',
        priority: 'must',
        minutes: 15,
        summary:
          'Kafka is a distributed append-only log: topics are split into partitions that are the unit of parallelism and ordering; brokers store replicated segments; producers write key-hashed, consumers pull at their own pace.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Kafka is a huge ring of conveyor belts. Each belt (partition) is ordered and only ever appended. A postman (producer) decides which belt each package goes on — same recipient always onto the same belt, so their packages stay in order. Couriers (consumers) walk along at their own pace, and multiple couriers can cover different belts without stepping on each other.',
              },
              {
                type: 'table',
                headers: ['Concept', 'What it is', 'Why it matters'],
                rows: [
                  ['Topic', 'A named log category (e.g. orders)', 'The unit of config (retention, replication)'],
                  ['Partition', 'An append-only, ordered log within a topic', 'Unit of parallelism AND per-key ordering'],
                  ['Broker', 'A Kafka server storing partitions', 'Cluster node; one broker is leader for a partition'],
                  ['Producer', 'Writes records, chooses partition by key', 'Key choice controls ordering and distribution'],
                  ['Consumer group', 'Set of consumers sharing a subscription', 'Each partition is read by exactly one consumer in the group'],
                  ['Offset', 'Monotonic per-partition sequence number', 'Consumer bookmark; retention is offset-based'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Kafka guarantees ordering only within a partition. So the question "is Kafka ordered?" has a precise answer: per-key, if you partition by that key. Any claim of global ordering is wrong unless you use one partition, which defeats parallelism. Understanding that single sentence prevents 80% of Kafka design mistakes.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '📨 Topic orders-events',
                    note: 'Distributed across 3 brokers with replication factor 3: one leader per partition, plus ISR followers. Retention by time/size, not consumption.',
                    children: [
                      { name: 'Partition 0 (leader: broker 1)', note: 'Append-only log of records with monotonically increasing offsets. Leader handles all reads/writes for this partition; followers replicate.' },
                      { name: 'Partition 1 (leader: broker 2)', note: 'Same key → same partition (default murmur2 hash). Two updates of the same order_id always land here in producer order.' },
                      { name: 'Partition 2 (leader: broker 3)', note: 'No key → record assigned round-robin/sticky across partitions for load balancing (but per-record ordering across partitions is lost).' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'How brokers store and serve data',
            blocks: [
              {
                type: 'steps',
                title: 'Write path and read path',
                steps: [
                  { title: 'Producer sends to the partition leader', detail: 'acks=0 (fire & forget), acks=1 (leader only), acks=all (leader + all ISR). acks=all with min.insync.replicas=2 is the durability default for critical streams.' },
                  { title: 'Leader appends to its local log segment', detail: 'Sequential disk writes, plus page cache — Kafka achieves high throughput precisely because it does sequential I/O and does not "index into" data like a database.' },
                  { title: 'Followers in ISR replicate', detail: 'In-Sync Replicas pull from the leader. A follower that falls behind (replica.lag.time.max.ms) leaves the ISR; unreplicated partitions risk data loss on leader loss.' },
                  { title: 'Consumer polls a fetched offset range', detail: 'Pull-based (consumers ask), each record carries topic/partition/offset. Consumers commit offsets (auto or manual) as their bookmark — reading is independent of retention.' },
                  { title: 'Retention is time/size-based, not consumption-based', detail: 'A slow consumer is not "left behind by" retention unless it is idle beyond retention (then data is gone). Log compaction (per-key) is the alternative for keyed update-style topics.' },
                ],
              },
              {
                type: 'code',
                lang: 'yaml',
                caption: 'Typical Kafka client config — the lines every DE should know',
                code: `# Producer — durability first
acks: all                      # leader + all in-sync replicas
enable.idempotence: true       # exactly-once per partition, no dup from retries
compression.type: lz4
linger.ms: 10                  # batch for throughput vs latency
max.in.flight.requests.per.connection: 5  # ≤5 required with idempotence

# Consumer — manual control for exactly-once pipelines
enable.auto.commit: false      # you commit when the sink commit succeeds
auto.offset.reset: earliest    # or latest for an "only new stuff" semantics
isolation.level: read_committed  # skip transactional-marker-pending records

# Broker (server.properties) — durability
default.replication.factor: 3
min.insync.replicas: 2
unclean.leader.election.enable: false  # never promote an out-of-sync replica`,
              },
              {
                type: 'qa',
                question: 'What is the difference between replication factor 3 and min.insync.replicas 2?',
                answer: 'Replication factor 3 means 3 copies exist. min.insync.replicas=2 (with acks=all) means a write is only acknowledged when at least 2 copies acknowledge. Together they let you survive one broker failure without pausing writes, while still guaranteeing at least 2 copies of every acknowledged record.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Kafka design decision',
                  options: ['Partition by key (order_id)', 'No key (round-robin)', 'Single partition', 'Partition by random/salt'],
                  scenarios: [
                    { scenario: 'A payments stream must produce per-account statement updates in strict order, but you also want 12 consumers in parallel.', correct: 0, explanation: 'Partition by account ID: each account’s updates go to one partition in producer order, while different accounts are spread across 12 partitions — per-key ordering plus parallelism.', wrong: { 2: 'A single partition gives global ordering but serialises all writes and consumers — a classic throughput bottleneck.', 1: 'Round-robin breaks per-account ordering across partitions.', 3: 'Salting keys deliberately scatters the same account across partitions — the opposite of what you need.' } },
                    { scenario: 'Clickstream events are independent; no cross-event ordering required, and you want max throughput.', correct: 1, explanation: 'No key means round-robin/sticky partitioning spreads load evenly — maximum parallelism, no ordering guarantees to preserve.', wrong: { 0: 'Partitioning by event_id would create per-key ordering you don’t need, plus key-skew risk.', 2: 'One partition would become a bottleneck for a high-volume stream.', 3: 'Salting adds complexity without benefit when no ordering matters.' } },
                    { scenario: 'A single massive customer generates 60% of events; per-customer ordering must be preserved.', correct: 3, explanation: 'Salt/sub-partition the hot customer (customer_id:sub) to spread across partitions while keeping sub-order, because one partition would be a hotspot under a 60% skew.', wrong: { 0: 'Partitioning by customer_id would create one huge hot partition, serialising that customer with one consumer.', 2: 'Single partition serialises everything — worse.', 1: 'No key breaks per-customer order entirely.' } },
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
                text: 'A production Kafka deployment: 3–5 brokers, RF=3, min.insync.replicas=2, unclean leader election off. Topics sized 6–48 partitions based on consumer throughput. Consumers use enable.auto.commit=false with a manual commit after a sink commit, so a crash before commit means a harmless re-read. Schema in Confluent Registry (Avro/Protobuf) with BACKWARD compatibility. Monitoring: under-replicated partitions, consumer lag, ISR shrink rate, request latency.',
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
                  'ISR: in-sync replicas — followers caught up with the partition leader.',
                  'acks: producer durability level (0/1/all).',
                  'min.insync.replicas: minimum ISR required for producers with acks=all.',
                  'Unclean leader election: allowing an out-of-sync replica to become leader (data loss risk).',
                  'Log compaction: keeping only the latest record per key.',
                  'Consumer lag: difference between consumer offset and log end offset.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Kafka is an append-only log; partitions are the unit of parallelism AND ordering.',
          'Ordering is per-partition only; partition by the key whose order matters.',
          'Durability = replication factor + min.insync.replicas + acks=all (and unclean leader election off).',
          'Retention is time/size-based, not consumption-based — slow consumers must be monitored via lag.',
          'Kafka’s throughput comes from sequential I/O, batching and zero-copy sends, not from complex indexes.',
        ],
        terminology: [
          { term: 'Partition', def: 'Ordered append-only log inside a topic' },
          { term: 'ISR', def: 'In-sync replicas matching the leader’s log' },
          { term: 'acks=all', def: 'Producer waits for leader + all ISR acknowledgement' },
          { term: 'Log compaction', def: 'Keep only latest record per key' },
          { term: 'Consumer lag', def: 'Backlog between log end offset and consumer’s position' },
          { term: 'murmur2', def: 'Default Kafka key-partitioning hash' },
        ],
        mentalModel: 'Rings of conveyor belts; the postman’s choice of belt decides which guarantees you get.',
        thirtySecondAnswer:
          'Kafka is a distributed append-only log. Topics split into partitions, each an ordered log with monotonically increasing offsets — the unit of both parallelism and (per-key) ordering. Producers choose partition by key hash; brokers store replicated segments with one leader and ISR followers, and write durability is acks=all with min.insync.replicas=2 plus unclean leader election disabled. Consumers poll at their own pace with offset bookmarks; retention is time/size-based, not consumption-based. The key insight: ordering exists only within a partition, so you design keys for the order you need and pay partitions for parallelism.',
        interview: [
          {
            kind: 'concept',
            question: 'How does Kafka guarantee ordering, and when is that guarantee lost?',
            answer: 'Per-partition: records in one partition are appended in producer order (with idempotent producer + max.in.flight ≤ 5, in-order batch retries), and consumers read sequentially. It is lost if you use no key (round-robin) or a key that changes across related events, or if the producer uses multiple partitions via an inconsistent custom Partitioner.',
            explanation: 'Precision on per-partition semantics.',
            testing: 'The most common Kafka misunderstanding.',
            commonWrong: 'Saying "Kafka is ordered" globally, or forgetting the key requirement.',
          },
          {
            kind: 'concept',
            question: 'Walk through what happens when a broker hosting the leader for partition 7 dies.',
            answer: 'The controller detects the failure (via ZooKeeper/KRaft heartbeat), promotes the highest-ISR follower to leader, producers with acks=all and min.insync.replicas=2 may briefly fail writes until ISR recovers, and consumers reconnect to the new leader. If unclean.leader.election.enable=true and no in-sync follower remains, an out-of-sync replica could be promoted — losing acknowledged data.',
            explanation: 'Leadership election mechanics.',
            testing: 'Real failure-path knowledge.',
            commonWrong: 'Not knowing ISR and unclean election consequences.',
          },
          {
            kind: 'concept',
            question: 'Why does Kafka achieve such high throughput without heavy indexing?',
            answer: 'Sequential appends to log segments, page cache reads, zero-copy sends (sendfile), batching/compression as producer knobs, and partition-level parallelism. It is log-structured by design: no random I/O, no B-tree maintenance per record — the same reason LSM vs B-tree is a fair analogy for Kafka vs a transactional DB.',
            explanation: 'Storage-engine intuition.',
            testing: 'Design-level understanding.',
            commonWrong: 'Crediting "distributed systems magic" rather than sequential I/O and batching.',
          },
          {
            kind: 'scenario',
            question: 'Your consumers keep falling behind by 2M messages; the lag alert is ringing. What do you do?',
            answer: 'Diagnose first: is it one partition lagging (hot key or slow consumer) or all? If all: scale consumers up to the partition count (a group cannot use more parallelism than partitions), increase max.poll.records, shorten processing per record, or increase partitions for long-term throughput (requires downtime/repartitioning). If one partition: rebalance the key distribution or salt. Commit only once the sink can keep up — never "reduce lag" by committing offsets you haven’t processed.',
            explanation: 'Real operational diagnosis.',
            testing: 'Practical Kafka ops skill.',
            commonWrong: 'Blindly adding consumers beyond the partition count — they idle.',
          },
          {
            kind: 'scenario',
            question: 'You need to consume from a topic for analytics, but the events are JSON with no schema registry. How do you handle a mid-stream shape change?',
            answer: 'Tolerant consumer: parse defensively into a map, drop unknown fields to a raw payload column, and quarantine parse failures with offset recorded so you can replay. Long-term fix: introduce a schema registry with BACKWARD compatibility so producers can’t break consumers silently — this is exactly the contract problem module 3 covers.',
            explanation: 'Schema evolution in a streaming setting.',
            testing: 'Real streaming pain and the structural fix.',
            commonWrong: 'Hard-failing the consumer, or silently discarding unknown fields without quarantine.',
          },
          {
            kind: 'followup',
            question: 'When would you choose Kafka vs a cloud-native messaging primitive (Kinesis, Pub/Sub, Event Hubs)?',
            answer: 'Kafka wins on ecosystem (Streams, Connect, Schema Registry), multi-protocol clients, and self-managed control; Kinesis/Pub-Sub/Event Hubs reduce ops burden at the cost of partition-count/throughput ceilings and less flexible retention/compaction. For a small team with cloud-managed infra, managed services are often correct; for heavy stream processing with Kafka Streams/Connect already in use, Kafka itself is the default.',
            explanation: 'Ecosystem-level judgement.',
            testing: 'Breadth beyond Kafka-only thinking.',
            commonWrong: 'Treating Kafka as the default answer or the services as interchangeable.',
          },
        ],
        sources: [
          { label: 'Apache Kafka documentation', url: 'https://kafka.apache.org/documentation/' },
          { label: 'Kafka design (impl)', url: 'https://kafka.apache.org/documentation/#design' },
        ],
      },
      {
        id: 'data-kafka-cg',
        title: 'Consumer Groups, Offsets & Rebalancing',
        priority: 'must',
        minutes: 14,
        summary:
          'A consumer group shares a topic subscription: partitions are handed out so each partition is consumed by exactly one member. Offsets are the durable bookmark; rebalancing redistributes partitions when membership changes — the most common source of surprises.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A consumer group is a team of couriers covering a set of belts. The group coordinator hands out belts so each belt has exactly one courier (so work isn’t duplicated). When a new courier joins or one leaves, belts are reshuffled — that’s rebalancing, and everyone briefly stops to re-hand-out.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Consumer joins group', packet: 'JoinGroup', narration: 'Handshake with the group coordinator', detail: 'The coordinator (a broker) collects members and assigns one member as the leader to propose assignments.' },
                    { node: 'Rebalance protocol', packet: 'SyncGroup', narration: 'Partitions assigned', detail: 'Default: round-robin / range/ cooperative-sticky assignors. Cooperative rebalancing (Kafka 2.4+) avoids stopping everything at once.' },
                    { node: 'Consumer polls', packet: 'records from its partitions', narration: 'Steady state', detail: 'Each partition is owned by exactly one group member; one consumer reading all partitions if the group has only 1 member.' },
                    { node: 'Commit offsets', packet: 'OffsetCommit', narration: 'Bookmark per partition', detail: 'Committed per (group, topic, partition). If you commit after a sink commit, you get effectively-once semantics per partition.' },
                    { node: 'Member leaves / heartbeats lapse', packet: 'LeaveGroup/heartbeat timeout', narration: 'Rebalance triggered', detail: 'session.timeout.ms (heartbeat) and max.poll.interval.ms (poll cadence) decide how quickly the group notices; a long processing pause beyond max.poll.interval triggers a rebalance too.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Rebalancing is the top source of Kafka surprises: unexpected stop-the-world pauses when a consumer is slow or restarts, plus duplicate processing when offsets are behind. Tuning levers: session.timeout.ms, max.poll.interval.ms, max.poll.records, and cooperative-sticky assignment to limit blast radius.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Offsets and exactly-once sinks',
            blocks: [
              {
                type: 'steps',
                title: 'Getting an "exactly-once" pipeline out of at-least-once Kafka',
                steps: [
                  { title: 'Disable auto-commit', detail: 'enable.auto.commit=false; you commit manually AFTER the downstream sink commit succeeds. Auto-commit can advance offsets before the work is done (losing data) or lag behind (duplicates).' },
                  { title: 'Make the sink idempotent or transactional', detail: 'Delta MERGE by key, or Kafka Streams / transactions (KIP-447-style: transactional producer + read_committed consumer) so re-runs don’t double-write.' },
                  { title: 'Idempotency key in the payload', detail: 'Even with Kafka’s idempotent producer, at-least-once applies between consumer and sink — one record + a downstream key (event_id/order_id) makes retry safe.' },
                  { title: 'Handle rebalance gracefully', detail: 'OnPartitionsRevoked lets you commit what is currently processed before losing partitions, so a rebalance does not strand offsets.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Manual offset commit after a successful sink write',
                code: `consumer = KafkaConsumer(
    "orders",
    bootstrap_servers="broker:9092",
    group_id="orders-silver",
    enable_auto_commit=False,           # commit only when work is durably done
    auto_offset_reset="earliest",
    isolation_level="read_committed",    # skip uncommitted-transactional messages
)

batch = consumer.poll(timeout_ms=1000, max_records=500)
rows = [flatten(m.value) for m in batch]  # parse batch into typed rows
sink.write(rows)                          # atomic upsert into Delta / warehouse

tp = next(iter(batch))                     # commit per partition AFTER sink
consumer.commit({
    TopicPartition(tp.topic, tp.partition): OffsetAndMetadata(max(m.offset for m in batch[tp]) + 1, ""),
})`,
              },
              {
                type: 'qa',
                question: 'What does auto.offset.reset=earliest vs latest control?',
                answer: 'Only what a consumer with NO committed offset starts from (or after offsets are deleted). It does not affect normal consumption; with a committed offset you resume from there.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Consumer group puzzle',
                  options: ['Max consumers = partition count', 'More consumers than partitions', 'Manual commit after sink', 'Auto-commit with rebalance'],
                  scenarios: [
                    { scenario: '24 partitions, you run 30 consumers in one group.', correct: 0, explanation: 'Only 24 can be active; 6 idle. This is the partition-count ceiling, not a config bug — the correct answer is "reduce consumer count or add partitions".', wrong: { 1: 'Extra consumers just idle (or trigger rebalances) — they do not help.', 2: 'Commit pattern does not change the idle-consumer fact.', 3: 'Unrelated to the count problem and a risk for exactly-once.' } },
                    { scenario: 'Consumers occasionally process the same event twice after a deploy.', correct: 2, explanation: 'Deploy → rebalance → consumers re-read from their committed offsets, re-processing what was in flight. Fix with manual commit after sink commit (or idempotent sinks), not by disabling rebalances.', wrong: { 1: 'Auto-commit can be part of the problem, not the fix, in this case.', 0: 'Consumer count does not determine duplicates.', 3: 'Auto-commit plus rebalance is exactly the duplicate generator.' } },
                    { scenario: 'Your sink is a transactional Kafka topic and you want end-to-end exactly-once across read→process→write.', correct: 3, explanation: 'Kafka Transactions (exactly-once semantics) combine a transactional producer with a read_committed consumer — KIP-447 makes it work across consumer-group rebalances.', wrong: { 3: 'This IS the pattern.', 0: 'Correct for throughput, orthogonal to the exactly-once guarantee.', 1: 'Not the mechanism for exactly-once.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Production habits: one consumer group per downstream application (analytics group separate from the alerting group — each consumes independently, with their own offsets); cooperative-sticky assignor for less disruptive rebalances; monitoring on rebalance frequency, poll interval violations and consumer lag, and a max.poll.records tuned so a single poll fits comfortably inside max.poll.interval.ms.',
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
                  'Group coordinator: broker managing group membership and assignment.',
                  'Rebalance: redistributing partitions when group membership changes.',
                  'Cooperative sticky assignor: incremental rebalancing, less disruptive (Kafka 2.4+).',
                  'Offset commit: durable per-partition bookmark for a group.',
                  'session.timeout.ms / max.poll.interval.ms: heartbeat and poll-cadence rebalance triggers.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Within a group, each partition is consumed by exactly one consumer; max parallelism = partition count.',
          'Manual commit after the sink commit is the standard exactly-once recipe.',
          'Rebalancing is triggered by membership or poll-interval violations — tune session.timeout and max.poll.records.',
          'Cooperative-sticky assignment reduces the blast radius of a rebalance.',
          'auto.offset.reset only applies when no committed offset exists.',
        ],
        terminology: [
          { term: 'Group coordinator', def: 'Broker managing consumer-group membership' },
          { term: 'Rebalance', def: 'Partition reassignment following membership change' },
          { term: 'Cooperative sticky', def: 'Incremental assignment protocol reducing rebalance disruption' },
          { term: 'Manual commit', def: 'Consumer committing offsets itself, aligned with sink commits' },
          { term: 'Consumer lag', def: 'Offsets behind the current log end position' },
        ],
        mentalModel: 'A relay race where the coordinator hands partitions to runners; everyone re-shuffles if one joins or leaves.',
        thirtySecondAnswer:
          'A consumer group is a set of consumers sharing a subscription: the group coordinator assigns partitions so each is read by exactly one member, meaning max parallelism equals the partition count. Consumers poll within max.poll.interval.ms and heartbeat within session.timeout.ms, or they are evicted and a rebalance fires. Offsets are per-(group, topic, partition) bookmarks; the production pattern is enable.auto.commit=false and manual commit after the sink commit, giving end-to-end exactly-once when paired with an idempotent or transactional sink. Cooperative-sticky assignment makes rebalances incremental rather than stop-the-world. auto.offset.reset only matters when no committed offset exists.',
        interview: [
          {
            kind: 'concept',
            question: 'Why can’t more consumers in a group than partitions help?',
            answer: 'Because Kafka guarantees each partition has exactly one consumer in a group. Extra consumers just idle (and generate rebalances at membership change). To add parallelism, increase partitions — a heavier operation but the only way to add within-group parallelism.',
            explanation: 'A foundational but frequently-confused point.',
            testing: 'Do you understand assignment semantics.',
            commonWrong: 'Believing more consumers = more throughput indefinitely.',
          },
          {
            kind: 'concept',
            question: 'What triggers a rebalance besides a member join/leave?',
            answer: 'max.poll.interval.ms violation (processing is too slow between polls), session.timeout.ms heartbeat lapse, topic partition count changes, and subscription pattern changes (regex-subscribed topics appearing/disappearing). Also consumer group metadata (offsets) changes under cooperative rebalances.',
            explanation: 'Beyond the obvious triggers.',
            testing: 'Real operational awareness.',
            commonWrong: 'Only knowing "when members change".',
          },
          {
            kind: 'concept',
            question: 'Explain the difference between at-least-once and at-most-once in terms of when offsets are committed.',
            answer: 'Commit BEFORE processing → at-most-once (a crash after commit but before work loses that record). Commit AFTER processing → at-least-once (a crash before commit means re-processing, hence duplicates possible). Exactly-once additionally requires transactional/idempotent sinks and coordinated commit.',
            explanation: 'The commit-timing rule that decides the guarantee.',
            testing: 'The single most useful Kafka consumer fact.',
            commonWrong: 'Reversing the two, or not tying the guarantee to commit order.',
          },
          {
            kind: 'scenario',
            question: 'Your consumers hit max.poll.interval.ms and constantly rebalance. Diagnose.',
            answer: 'Processing between polls is too slow (or poll batches too big). Fixes: reduce max.poll.records so each poll is processed comfortably inside the interval, speed up processing (parallelism inside the consumer, batching sink writes), increase max.poll.interval.ms as a last resort, and switch to the cooperative-sticky assignor so a rebalance isn’t stop-the-world. Also check for a downstream sink slowing down (DB latency).',
            explanation: 'Classic real-world tuning.',
            testing: 'Practical familiarity with tuning knobs.',
            commonWrong: 'Only increasing session.timeout without fixing processing speed.',
          },
          {
            kind: 'scenario',
            question: 'Two teams want to read the same topic independently without affecting each other. How do you set it up?',
            answer: 'Two separate consumer groups: each has its own committed offsets and can consume at its own pace from the same partitions. Partitions are assigned per-group, not globally. If one team needs to see all messages, that is exactly what the second group provides — no need to duplicate the topic.',
            explanation: 'Multi-consumer design.',
            testing: 'Do you know group isolation.',
            commonWrong: 'Duplicating the topic or thinking groups share offsets.',
          },
          {
            kind: 'followup',
            question: 'How do you replay a specific hour of a Kafka topic for a consumer group?',
            answer: 'Find hourly offset boundaries (broker-side listing, or timestamp-based offset lookup via AdminClient), then reset the group offsets (AdminClient alterConsumerGroupOffsets) to that boundary for each partition and restart consumers. Note: does not work while the group is actively consuming those partitions (must stop or empty group).',
            explanation: 'Real recovery skill.',
            testing: 'Practical reprocessing knowledge.',
            commonWrong: 'Believing you can rewind the group while it is live, or trying to "delete" messages.',
          },
        ],
        sources: [
          { label: 'Kafka consumer groups', url: 'https://kafka.apache.org/documentation/#theconsumer' },
          { label: 'KIP-447 scalableresilient consumer rebalance', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-447%3A+Scalable+Resilient+Consumption+for+the+Consumer+Rebalance+Protocol' },
        ],
      },
      {
        id: 'data-kafka-exactly-once',
        title: 'Delivery Guarantees & Exactly-Once',
        priority: 'must',
        minutes: 13,
        summary:
          'Kafka itself gives at-least-once between producers/consumers; idempotent producers and transactions narrow that to exactly-once within Kafka, but end-to-end exactly-once requires every stage (including the sink) to participate.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A restaurant order-taking by phone can promise "I will tell the kitchen at least once" (easy) or "exactly once" (hard: a network drop mid-order could mean the kitchen hears it twice). "Exactly once" only works if the kitchen itself keeps a ledger of order numbers it has already cooked.',
              },
              {
                type: 'table',
                headers: ['Guarantee', 'Mechanism', 'Boundary'],
                rows: [
                  ['At-least-once', 'Retries with acks, consumer offsets committed after processing', 'Duplicates on retry'],
                  ['At-most-once', 'Commit offsets before processing, no retries', 'Can lose data on crash'],
                  ['Effectively-once', 'At-least-once + idempotent sink (MERGE by event_id)', 'End-to-end, robust, common in production'],
                  ['Kafka-native exactly-once', 'Idempotent producer + transactions + read_committed', 'Within Kafka (per source-to-Kafka and Kafka-to-Kafka)'],
                  ['Streams exactly-once (KIP-447)', 'Transactional producer + consumer-group coordination', 'Kafka Streams / Kafka-to-Kafka'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The trap is claiming exactly-once because you configured enable.idempotence=true. That prevents producer-retry duplicates. It does nothing about consumer→sink duplicates, or crashes between Kafka transaction commit and your sink update. End-to-end exactly-once means every stage commits atomically — which is why most production systems settle for "effectively once" with idempotent sinks.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Producer', packet: 'acks=all, idempotence', narration: 'Safe writes into Kafka', detail: 'Idempotent producer dedups broker-side on (PID, epoch, sequence) — retry of a written batch does not duplicate.' },
                    { node: 'Transactional write', packet: 'txn begin/commit', narration: 'Multi-partition atomic batch', detail: 'KIP-129 transactions: writes to multiple partitions commit atomically via a transaction coordinator; abandoned txns have their markers visible to read_committed consumers.' },
                    { node: 'Consumer (read_committed)', packet: 'filtered stream', narration: 'Only committed txn messages', detail: 'Aborted messages skipped — that is how transactional semantics reach the consumer.' },
                    { node: 'Sink commit', packet: 'Delta MERGE / DB TXN', narration: 'Idempotent external commit', detail: 'The point where Kafka-native guarantees stop. Idempotent sink keys on payload (event_id) to absorb consumer-side at-least-once.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Idempotent producer, transactions, and downstream sinks',
            blocks: [
              {
                type: 'steps',
                title: 'Kafka native exactly-once components',
                steps: [
                  { title: 'Idempotent producer', detail: 'A producer session gets a PID + epoch; each batch carries a sequence number. If a retry sends the same batch, the broker recognises it and does not duplicate. Only valid within a session (per partition).' },
                  { title: 'Transactions', detail: 'A transactional producer wraps records across partitions in a transaction. The transaction coordinator writes control markers; a read_committed consumer skips aborted records. This gives atomic multi-partition writes.' },
                  { title: 'KIP-447 (Streams/consumer-group integration)', detail: 'Pre-KIP-447, a rebalance could break the transaction fence. KIP-447 makes consumer group membership fence on transaction, so Streams can recover exactly-once across rebalances.' },
                  { title: 'The limits', detail: 'None of this covers a non-Kafka sink. Writing from Kafka to Postgres/Delta/S3 requires the sink to commit atomically against the offsets — that is a two-phase commit problem, usually replaced with idempotent sinks in practice.' },
                ],
              },
              {
                type: 'code',
                lang: 'yaml',
                caption: 'Kafka exactly-once-ish producer config (idiomatic modern setup)',
                code: `acks: all
enable.idempotence: true        # dedup on broker for within-session retries
transactional.id: orders-producer-v1   # stable across restarts
transaction.timeout.ms: 60000

# Consumer side (for a Kafka-to-Kafka pipeline)
isolation.level: read_committed
enable.auto.commit: false        # offsets are sent transactionally too

# Streams config
processing.guarantee: exactly_once_v2     # uses KIP-447 semantics; v2 is the KIP-447 mode
replication.factor: 3
min.insync.replicas: 2`,
              },
              {
                type: 'qa',
                question: 'Why don’t we just use exactly-once everywhere?',
                answer: 'Because exactly-once needs two-phase commit across all systems: expensive, brittle, and often overkill. "At-least-once + idempotent sink" is cheaper and equally correct in practice for most business semantics.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which guarantee do you pick?',
                  options: ['At-least-once + idempotent sink', 'Kafka native exactly-once', 'Auto-commit offsets', 'KIP-447 Streams'],
                  scenarios: [
                    { scenario: 'Kafka → Postgres order-service; order_id is unique; a retried message must not create a duplicate order.', correct: 0, explanation: 'Standard production answer: at-least-once delivery + upsert/insert-on-conflict on order_id gives effectively-once without any two-phase-commit machinery.', wrong: { 1: 'Kafka native transactions don’t cover a non-Kafka sink.', 2: 'Auto-commit before processing risks data loss, not duplicates.', 3: 'KIP-447 is a Streams/Kafka-internal mechanism, irrelevant here.' } },
                    { scenario: 'Kafka → Kafka aggregation in Kafka Streams (input topic to output topic), restarts and rebalances must not double-count.', correct: 3, explanation: 'KIP-447 exactly_once_v2 gives Streams end-to-end exactly-once across rebalances — this is the native intended mechanism.', wrong: { 0: 'Idempotent sink is unnecessary when Kafka itself can be transactional end-to-end within the pipeline.', 1: 'Native exactly-once is close but the Streams-specific KIP-447 mode is the modern, correct answer for Streams pipelines.', 2: 'Auto-commit undermines the guarantee.' } },
                    { scenario: 'Sensor readings into a dashboard where occasional duplicates are visible but harmless.', correct: 2, explanation: 'At-most-once semantics: auto-commit offsets, cheapest mode, no transactional complexity; duplicates don’t matter here anyway.', wrong: { 0: 'Idempotent sink is extra complexity for data where duplicates are harmless.', 1: 'Full exactly-once for a dashboard is a waste of latency & complexity.', 3: 'Streams machinery is unnecessary for a simple dashboard tap.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Real production pattern: enable.idempotence=true and transactional.id on every producer by default; enable.auto.commit=false everywhere; sinks are Delta MERGE or insert-on-conflict on a natural key. Kafka-native exactly-once reserved for Kafka-to-Kafka pipelines (Streams apps), and Spark/Flink pipelines use their own checkpoint + idempotent sink recipe instead of Kafka transactions.',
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
                  'Idempotent producer: broker-side dedup on retry within a session.',
                  'Transactional producer + read_committed: Kafka-native exactly-once building blocks.',
                  'KIP-447 / exactly_once_v2: Streams exactly-once across rebalances.',
                  'Effectively-once: at-least-once delivery + idempotent downstream sink.',
                  'Isolation level: read_committed vs read_uncommitted for consumers.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'at-least-once and at-most-once come from commit timing; exactly-once needs every stage to participate.',
          'Idempotent producer prevents broker-side retry duplicates, not downstream duplicates.',
          'Kafka-native exactly-once = transactions + read_committed, Kafka↔Kafka (KIP-447 for Streams).',
          'Effectively-once via at-least-once + idempotent sink is the common production answer.',
          'End-to-end exactly-once to a non-Kafka sink is a two-phase-commit problem — most teams avoid it.',
        ],
        terminology: [
          { term: 'exactly_once_v2', def: 'Kafka Streams processing guarantee using KIP-447 semantics' },
          { term: 'Transactional producer', def: 'Batches across partitions committed atomically' },
          { term: 'read_committed', def: 'Consumer isolation level skipping aborted transaction records' },
          { term: 'Effectively-once', def: 'at-least-once delivery + idempotent downstream sink' },
          { term: 'Two-phase commit', def: 'The full exactly-once coordination cost' },
        ],
        mentalModel: 'Exactly-once is not a setting — it’s a contract every stage must sign.',
        thirtySecondAnswer:
          'Delivery guarantees come from two dials: commit timing (before or after work) and retry semantics. Kafka native exactly-once is idempotent producer + transactions + read_committed consumers, and KIP-447 / exactly_once_v2 extends it across rebalances for Streams — but it stops at the Kafka boundary. For Kafka → Postgres/Delta, the sane answer is at-least-once with an idempotent sink (MERGE by event_id or upsert on a natural key), which is effectively-once without two-phase commit. I always disable auto-commit and commit offsets after the sink commit; end-to-end exactly-once is only justified when business semantics actually require atomicity across non-Kafka systems.',
        interview: [
          {
            kind: 'concept',
            question: 'What exactly does enable.idempotence=true solve, and what doesn’t it solve?',
            answer: 'It gives broker-side deduplication of producer retries within a session: a retried batch is recognised via (PID, epoch, sequence) and not re-appended. It does NOT solve: consumer→sink duplicates, crashes after Kafka commit but before a downstream sink write, or multiple producer sessions (restarted producers get a new PID).',
            explanation: 'Precise scope of a commonly-misunderstood config.',
            testing: 'Do they know what the flag actually does.',
            commonWrong: 'Claiming idempotence=true gives end-to-end exactly-once.',
          },
          {
            kind: 'concept',
            question: 'Why do we settle for effectively-once instead of true exactly-once with external sinks?',
            answer: 'External sinks require two-phase commit between Kafka and that sink (or transactional outbox patterns), which adds latency, brittle state, and operational complexity. Idempotent sinks give the same observable result with much simpler machinery — retries naturally converge. Most business semantics do not need atomicity across systems, only that the final state is correct.',
            explanation: 'Engineering pragmatism, not laziness.',
            testing: 'Do they understand the cost model of end-to-end exactly-once.',
            commonWrong: 'Treating the two-phase alternative as a trivial add-on.',
          },
          {
            kind: 'concept',
            question: 'Explain how the consumer commit timing creates the different delivery guarantees.',
            answer: 'Commit BEFORE processing: crash after commit means that record is never processed → at-most-once. Commit AFTER processing: crash before commit means it is processed again → at-least-once. Auto-commit typically commits on a timer, giving either; manual commit after the sink write is the standard recipe to get at-least-once.',
            explanation: 'The fundamental mechanism.',
            testing: 'The one-sentence question that separates real understanding.',
            commonWrong: 'Reversing the two cases.',
          },
          {
            kind: 'scenario',
            question: 'A Kafka → Kafka pipeline in Streams is double-counting after a rebalance. What went wrong and how do you fix it?',
            answer: 'The Streams app is probably not using exactly_once_v2 (or was on exactly_once without KIP-447 semantics), or offsets/state was committed outside the transactional window. Fix: set processing.guarantee=exactly_once_v2, ensure stable broker and transactional settings, verify read_committed on consumers, and check that state checkpoints align with transactions. Also check isolation.level and read_committed on any external consumers of the output topic.',
            explanation: 'Specific modern Streams configuration.',
            testing: 'Familiarity with KIP-447 semantics.',
            commonWrong: 'Not knowing exactly_once_v2 / KIP-447 exists.',
          },
          {
            kind: 'scenario',
            question: 'You are building a fraud alerting service: a duplicate alert is mildly annoying, a missed alert is a real problem. Which guarantee and why?',
            answer: 'At-least-once delivery (commit after processing, retries enabled) plus an idempotent sink keyed on (event_id, alert_type) so duplicates collapse. Prioritising availability/completeness over strict exactly-once; the idempotent sink prevents duplicate alerts, and the at-least-once path never risks a missed event.',
            explanation: 'Business-driven guarantee selection.',
            testing: 'Do they design from requirements.',
            commonWrong: 'Defaulting to Kafka-native exactly-once even for a non-Kafka sink.',
          },
          {
            kind: 'followup',
            question: 'When IS true end-to-end exactly-once genuinely necessary?',
            answer: 'When the downstream is not idempotent and its semantics cannot be modelled as upsert — e.g. a financial ledger that increments counters, or an external system without a natural key to dedupe on. Then you reach for Kafka transactions with an idempotent sink that participates in the txn, an outbox pattern, or a redesign of the downstream to make it idempotent — usually the last option is right.',
            explanation: 'Edge-case honesty.',
            testing: 'Do they avoid over-engineering and know the exception.',
            commonWrong: 'Reaching for two-phase commit reflexively, or never considering it.',
          },
        ],
        sources: [
          { label: 'Kafka delivery semantics', url: 'https://kafka.apache.org/documentation/#semantics' },
          { label: 'KIP-447', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-447%3A+Scalable+Resilient+Consumption+for+the+Consumer+Rebalance+Protocol' },
        ],
      },
      {
        id: 'data-event-time',
        title: 'Event Time, Windowing & Watermarks',
        priority: 'must',
        minutes: 15,
        summary:
          'Event time is when the event happened; processing time is when your system saw it. Streaming correctness lives at that gap: watermarks bound lateness, windows group by event-time intervals, and each choice trades memory and latency against completeness.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Postcards from holiday: the postmark is when they were written (event time), the day they hit your doormat is when you read them (processing time). A watermarked album is "I will stop collecting for this page after 10 minutes of seeing later postmarks", not "I will wait forever".',
              },
              {
                type: 'table',
                headers: ['', 'Event time', 'Processing time'],
                rows: [
                  ['Meaning', 'Timestamp on the event (device/business clock)', 'Time Spark/Flink/Kafka Streams saw it'],
                  ['What it matches', 'Business reality (order placed at 23:59)', 'Engineering reality (batch started 00:05)'],
                  ['Why it matters', 'Correct historical reporting, reproducible', 'Easier, no lateness handling needed'],
                  ['Cost', 'Needs watermarks and state management', 'Wrong answers under reordering/catch-up'],
                  ['Typical use', 'All analytics-grade streaming pipelines', 'Alerting on "now", health checks'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Event time is correct but costly: it requires watermarks (to bound state lifetimes), a clock-skew story, and reprocessing strategies for very late events. Processing time is cheap but incorrect when events arrive out of order. Real systems mostly pick event time with a carefully-chosen watermark and a late-arriving-data path (reprocessing or an "accepted late" bucket).',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Events with event_ts', packet: 'per-event timestamps', narration: 'Event-time column present', detail: 'The timestamps the pipeline will reason on; ideally from the producing device, not the ingest hop.' },
                    { node: 'Watermark computed', packet: 'maxEv - delay', narration: 'Bounded lateness', detail: 'max event time seen, minus the watermark delay, becomes the threshold below which events are considered "late".' },
                    { node: 'Window assigned', packet: '[10:00, 10:05)', narration: 'Grouped by event time', detail: 'Each event lands in the window whose event-time interval contains its timestamp — independent of arrival order.' },
                    { node: 'Window finalises', packet: 'when watermark > end', narration: 'Result emitted', detail: 'In append mode, the window only finalises once the watermark has passed its end; update mode can emit interim counts earlier.' },
                    { node: 'Late event path', packet: 'quarantine/late bucket', narration: 'Explicit handling choice', detail: 'Events that arrive after finalisation go to a late-data side output (Flink sideOutputLateData, Spark update mode, or a quarantine topic) — never dropped silently.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'What a watermark is and when windows finalise',
            blocks: [
              {
                type: 'steps',
                title: 'The watermark lifecycle',
                steps: [
                  { title: 'Track max event time seen', detail: 'The engine maintains max(event_ts) — a monotonic progress marker (or a lower bound if you choose to allow some out-of-order slippage).' },
                  { title: 'Watermark = max - delay', detail: 'watermark delay (e.g. 10 min) means "any event more than 10 min behind the max is treated as late". This delay IS your lateness tolerance.' },
                  { title: 'Emit / finalise windows', detail: 'Windows whose end <= watermark are considered complete; append mode finalises them, update mode can revise them as more events arrive.' },
                  { title: 'Bound state lifetime', detail: 'After the watermark passes a window\'s end (plus a small safety margin), the engine drops its aggregated state — this is the memory bound. Without it, state grows forever.' },
                  { title: 'Handle what slips past', detail: 'The late-data path: a side output (Flink), a quarantine topic (Kafka Streams), or an update-mode correction to an already-published number (Spark). The business rule defines whether late events update or expire.' },
                ],
              },
              {
                type: 'qa',
                question: 'How does a watermark interact with an idle source (e.g. a partition with no data for an hour)?',
                answer: 'The watermark can stall on an idle partition. Solutions: idle partition detection (Flink idleness timeout; Spark idleness support in newer versions), or periodically emit synthetic heartbeats from the source. If not handled, windows never finalise and downstream staleness grows.',
              },
              {
                type: 'qa',
                question: 'Why is "process everything exactly once" not the same as "process every event exactly in event-time order"?',
                answer: 'Exactly-once is about not duplicating/losing work; event-time order is about semantics relative to business clocks. You can have exactly-once with out-of-order arrival — the watermark system is there precisely because arrival is not ordered by event time.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'code',
                lang: 'java',
                caption: 'Flink: window assigner + watermark strategy (the canonical pattern)',
                code: `DataStream<Event> events = src
    // 10-min sliding window on event time, 10-min watermark delay
    .assignTimestampsAndWatermarks(
        WatermarkStrategy.<Event>forBoundedOutOfOrderness(Duration.ofMinutes(10))
            .withTimestampAssigner((ev, ts) -> ev.getEventTsMillis())
            .withIdleness(Duration.ofMinutes(1))   // handle idle partitions
    );

events
    .keyBy(Event::getUserId)
    .window(TumblingEventTimeWindows.of(Time.minutes(5)))
    .allowedLateness(Time.minutes(30))            // update results for late stragglers
    .sideOutputLateData(lateTag)                   // quarantine anything beyond that
    .aggregate(new CountAgg(), new WindowResultFn())
    .print();`,
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Streaming window design',
                  options: ['Tumbling', 'Sliding', 'Session', 'Global'],
                  scenarios: [
                    { scenario: 'Traffic metrics reported every 5 minutes, non-overlapping.', correct: 0, explanation: 'Tumbling windows: fixed 5-minute buckets, each event in exactly one window — the natural choice for scheduled reporting.', wrong: { 1: 'Sliding would produce overlapping buckets (e.g. 1-min slide over 5-min window) — extra output you don’t need.', 2: 'Session windows are activity-based, not calendar-based.', 3: 'Global windows need a custom trigger and generally aren’t what you want for event-time analytics.' } },
                    { scenario: 'Moving-average dashboard updating with each new event over a 10-minute lookback.', correct: 1, explanation: 'Sliding windows: 10-min window with a short slide produces overlapping aggregates, matching a moving average.', wrong: { 0: 'Tumbling would produce non-overlapping buckets — not a moving average.', 2: 'Session windows are activity-based and don’t give a fixed lookback.', 3: 'A global window would require custom triggering for anything useful.' } },
                    { scenario: 'Track each user’s continuous activity burst with a 30-min inactivity gap ending the session.', correct: 2, explanation: 'Session windows: gap-based, each active burst becomes one window, with dynamic start/end per user.', wrong: { 1: 'Sliding is a fixed cadence, not activity-based.', 0: 'Tumbling would split an active burst at arbitrary boundary times.', 3: 'Global windows would merge everything unless you trigger manually.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'In production, the watermark delay is a business decision, not a technical default: fraud might tolerate 5 minutes, marketing dashboards 30 minutes, billing must be exact — hence a hybrid: fast path with a short watermark plus a nightly batch reconciliation that reads a longer-tail source for stragglers. The hybrid is normal and is how exactly-once correctness and low latency coexist.',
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
                  'Watermark: a lower bound on completeness — "everything with event_ts < watermark should have arrived".',
                  'Allowed lateness: extra window beyond the watermark to still update a finalised window (Flink).',
                  'Idle source handling: idleness timeout / heartbeats so watermark does not stall.',
                  'Side output: channel for events beyond the watermark.',
                  'Tumbling / sliding / session windows: fixed, overlapping, gap-based bucketing.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Event time is business-correct; processing time is engineering-convenient.',
          'A watermark = max event time − a chosen delay; that delay is your lateness tolerance.',
          'Windows finalise when the watermark passes their end; append mode waits, update mode revises.',
          'Watermarks bound state lifetime as much as they ensure completeness.',
          'Idle sources stall the watermark — idleness timeout or heartbeats handle it.',
        ],
        terminology: [
          { term: 'Watermark', def: 'Lower bound on event-time completeness' },
          { term: 'Allowed lateness', def: 'Extra window to update already-emitted results (Flink)' },
          { term: 'Side output', def: 'Sink for events past the watermark' },
          { term: 'Session window', def: 'Gap-based bucketing ending after N minutes of inactivity' },
          { term: 'Sliding window', def: 'Overlapping windows of a fixed length step' },
        ],
        mentalModel: 'Postcard postmarks (event time) vs doormat day (processing time); the watermark is when you stop waiting for strays.',
        thirtySecondAnswer:
          'Event time is the timestamp on the event; processing time is when the engine saw it. A watermark is max event time seen minus a chosen delay — it is a lower bound on completeness and simultaneously a bound on how long state is retained. Windows group events by event-time intervals (tumbling, sliding, session); a window in append mode finalises when the watermark passes its end, while update mode emits interim results. Operationally you must handle idle sources (idleness timeout or heartbeats) and have an explicit late-data side output — never silently drop events; the late-data path is a business decision, not a technical detail.',
        interview: [
          {
            kind: 'concept',
            question: 'What exactly is a watermark, and what does it promise?',
            answer: 'A lower bound on event-time completeness: the engine asserts "all events with event_ts < this value have arrived" (or are considered late). It is a heuristic driven by the max event time seen minus a delay. It simultaneously bounds state retention, since a window whose end is behind the watermark can be finalised and its state dropped.',
            explanation: 'Precise framing.',
            testing: 'Do they understand what a watermark guarantees vs assumes.',
            commonWrong: 'Calling it a "delay for late data" without the completeness assertion.',
          },
          {
            kind: 'concept',
            question: 'How do tumbling, sliding and session windows differ in output volume and semantics?',
            answer: 'Tumbling: fixed non-overlapping buckets, each event in exactly one. Sliding: overlapping buckets, each event in multiple (e.g. 10-min window sliding every 1 min → each event in 10 windows), so output/churn is higher and state is larger. Session: dynamic windows ended by an inactivity gap; window boundaries are data-driven, so state is less predictable per key.',
            explanation: 'Semantics + cost comparison.',
            testing: 'Do they see the trade-offs between windowing styles.',
            commonWrong: 'Treating sliding as merely "smaller tumbling".',
          },
          {
            kind: 'concept',
            question: 'How does an idle Kafka partition affect a watermark, and how do you handle it?',
            answer: 'If one partition stops producing, the watermark (which is the min watermark across partitions) stalls, and downstream windows never finalise. Handling: mark the partition idle after a timeout (Flink withIdleness, Spark idleness support) so its watermark is ignored; or emit periodic heartbeats from producers. Forgetting this is one of the most common "our dashboards stopped updating" causes.',
            explanation: 'Real streaming pitfalls.',
            testing: 'Practical streaming ops.',
            commonWrong: 'Not realising idle partitions stall watermarks.',
          },
          {
            kind: 'scenario',
            question: 'Billing requires exact counts; dashboards need updates every minute; late events exist up to 3 hours. Design the pipeline.',
            answer: 'Hybrid: streaming path with a short watermark (e.g. 1–5 min) serving the dashboard in update/append mode, plus a nightly (or hourly) batch reconciliation stage that re-reads a longer-tail window (e.g. 4 hours) and issues corrections or final numbers to the billing table. Alternatively a long watermark with allowedLateness updates if the sink supports revisable results (Delta upserts, Flink retract streams).',
            explanation: 'Designing for two different latency/correctness needs.',
            testing: 'Architectural trade-off reasoning.',
            commonWrong: 'One size (only a huge watermark, or only a short one) with no reconciliation path.',
          },
          {
            kind: 'scenario',
            question: 'A producer’s device clock is 4 minutes ahead. What breaks and how do you fix it?',
            answer: 'Event timestamps skew forward: windows assigned as "future" relative to other data, watermark progress confused, and late-data classification distorted. Fix at intake: clamp or normalise incoming event_ts against server time (a bounded tolerance, e.g. ±2 min), or use a device-specific clock-skew correction, or choose the business-time column rather than device clock. Document the tolerance.',
            explanation: 'The practical clock-skew problem.',
            testing: 'Real world data hygiene.',
            commonWrong: 'Not recognising the source of skew or blindly trusting device clocks.',
          },
          {
            kind: 'followup',
            question: 'Why can you not "just replay from the beginning" to compute historical windows with late events?',
            answer: 'You can, but event order and arrival order differ: a replay of a log is still in arrival order, so a naive replay computes the same watermark dynamics as the original, not "all events with full knowledge". Correct historical aggregates come from a windowed re-computation over the full range (Flink batch/bounded mode, Spark batch job, or Iceberg/Delta time-range scan) rather than replaying a streaming topology as-is.',
            explanation: 'Subtle streaming-correctness insight.',
            testing: 'Whether they truly get what replay means.',
            commonWrong: 'Assuming streaming replay computes "the right" historical answers.',
          },
        ],
        sources: [
          { label: 'Flink event time & watermarks', url: 'https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/' },
          { label: 'Spark Structured Streaming windows', url: 'https://spark.apache.org/docs/latest/structured-streaming-programming-guide.html#window-operations-on-event-time' },
        ],
      },
    ],
  },
  {
    id: 'data-m6',
    title: 'Storage & File Formats',
    blurb: 'Row vs columnar, compression, Parquet internals, partitioned lake layouts, and Delta Lake vs Iceberg table formats.',
    lessons: [
      {
        id: 'data-file-formats',
        title: 'Row vs Columnar & the Big Three Formats',
        priority: 'must',
        minutes: 13,
        summary:
          'Row formats (CSV, JSON, Avro) store one record contiguously — great for writing whole events, terrible for scanning one column of 2 billion rows. Columnar formats (Parquet, ORC) store column values together, enabling cheap scans and heavy compression.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A row file is a stack of index cards: you read a whole card for a whole person. A column file is a stack of ledgers: one page for all "ages", another for all "cities" — scan one page, ignore the rest, and compress because similar values repeat.',
              },
              {
                type: 'table',
                headers: ['Format', 'Type', 'Schema', 'Splittable', 'Best for'],
                rows: [
                  ['CSV', 'Row, text', 'None (in-header)', 'No (gzip) / yes (uncompressed)', 'Small exports, human-readable handoffs'],
                  ['JSON', 'Row, text, self-describing', 'Embedded per record', 'No (whole-file)', 'Ingest payloads, APIs, small files'],
                  ['Avro', 'Row, binary', 'Embedded writer schema', 'Yes', 'Kafka streams, schema-registry workflows'],
                  ['Parquet', 'Columnar, binary', 'Footer metadata', 'Yes (row groups)', 'Analytical lake tables (default)'],
                  ['ORC', 'Columnar, binary', 'Stripes + footer', 'Yes', 'Hive/Hadoop-era analytics'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Format choice is an access-pattern decision, not a preference. Streaming writes whole events quickly → Avro (row + embedded schema). Analytical scans over wide tables → Parquet (columnar + footer stats + splittable row groups). CSV/JSON are I/O and CPU overhead for analytics: every row has to be parsed, no column pruning, no compression on repeated values.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which format?',
                  options: ['Parquet', 'Avro', 'CSV', 'JSON'],
                  scenarios: [
                    { scenario: 'You analyse a 4TB table by scanning 3 of 80 columns with range filters.', correct: 0, explanation: 'Parquet: columnar means you read ~3 columns of bytes, with min/max row-group stats skipping blocks. Massive cost/latency win vs any row format.', wrong: { 1: 'Avro is row-oriented — scanning 3 columns means reading every row’s full record.', 2: 'CSV requires full parse of every row and has no column pruning.', 3: 'JSON is even worse than CSV for analytics: self-describing, verbose, no compression on columnar patterns.' } },
                    { scenario: 'Kafka topic streaming ~10k events/sec, each with changing schema, consumed by a Flink job.', correct: 1, explanation: 'Avro with Schema Registry: row-oriented = whole-event read is natural, and embedded schema + registry compatibility rules handle producer evolution safely.', wrong: { 0: 'Parquet is analytics-oriented; writing one event at a time to Parquet and reading it back in stream is awkward.', 2: 'CSV has no schema, no compactness for high-volume streams.', 3: 'JSON works but lacks a registry-native schema evolution story and is verbose.' } },
                    { scenario: 'A one-off vendor export with 2M rows that you will read once in a Spark job to extract a few columns.', correct: 2, explanation: 'CSV is fine for a single touch with no downstream reuse; converting to Parquet only pays off with repeated analytical scans.', wrong: { 0: 'Overkill for a single read.', 1: 'Avro does not buy you anything for a one-shot read.', 3: 'Only if the export is JSON already; otherwise CSV is more universal and simpler here.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'How Parquet is physically laid out',
            blocks: [
              {
                type: 'steps',
                title: 'Inside a Parquet file',
                steps: [
                  { title: 'Row groups', detail: 'Horizontal chunks (typically 128MB–1GB) — the splittable unit Spark reads in parallel. Each group holds one or more column chunks.' },
                  { title: 'Column chunks & pages', detail: 'Within a row group, each column is stored contiguously in pages — this is why column-scans are cheap, and why min/max per page enables predicate skipping.' },
                  { title: 'Encodings & compression', detail: 'Dictionary encoding (repeated strings become ints into a lookup), run-length encoding, delta encoding, then block compression (snappy/zstd/gzip). Columnar layout makes these encodings dramatically more effective than on row data.' },
                  { title: 'Footer with metadata', detail: 'File-level schema, row-group boundaries, per-column min/max statistics, encoding info. This is what Spark/Athena/Trino read first to plan a scan.' },
                  { title: 'Splittability', detail: 'Spark reads one Parquet file with multiple tasks (per row group) in parallel — row-group boundaries are the split points, unlike gzip CSV which is one unsplittable stream.' },
                ],
              },
              {
                type: 'qa',
                question: 'Why does columnar storage compress so much better than row storage?',
                answer: 'Similar values sit adjacent — repeated strings collapse with dictionary/RLE encoding, numbers have narrow ranges (cheap varint/delta), and NULL-runs compress almost free. Row storage has heterogeneous values side by side, so encoders have less to exploit.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Scan request', packet: 'filter + projection', narration: 'Predicate + columns needed', detail: 'E.g. `WHERE country = "IN"` projecting `user_id, spend`.' },
                    { node: 'Footer read', packet: 'schema + stats', narration: 'Read metadata first', detail: 'Spark reads footers of candidate files (small read) to find row-group stats — the plan is data-driven, not hard-coded.' },
                    { node: 'Row-group prune', packet: 'candidate row groups', narration: 'Skip by min/max', detail: 'A row group whose `country` min/max does not contain "IN" is skipped without any data read.' },
                    { node: 'Column chunk read', packet: 'only needed columns', narration: 'Read specific chunks', detail: 'From surviving row groups, only `user_id` and `spend` column chunks are read; the other columns are never touched.' },
                    { node: 'Decode + filter', packet: 'vectorised results', narration: 'Decode pages, apply filter', detail: 'Dictionary and RLE decode, vectorised CPU processing, output as Arrow rows to the next stage.' },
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
                text: 'A typical lake layout: raw Kafka events land as Avro in bronze (schema-registry governed); an hourly/daily Spark or Flink job converts to Parquet (or Delta/Iceberg) in silver, partitioned by date; gold tables are Delta with Z-ORDER/clustered Parquet for BI. Compression: zstd (or snappy) per column; gzip mostly avoided for its lack of splittability, except for archival exports.',
              },
              {
                type: 'qa',
                question: 'Which compression codec do you pick for analytical lake tables?',
                answer: 'zstd (good ratio + fast decode) or snappy (fast, slightly worse ratio). Never gzip for files a query engine will scan unsplittably; bzip2 is obsolete for hot paths. Compression matters more on the write-once/scan-many side, and CPU-vs-IO is the real trade-off — measure, don’t pick by folklore.',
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
                  'Row group: horizontal chunk, the splittable unit inside Parquet.',
                  'Column chunk / page: contiguous column data inside a row group.',
                  'Dictionary encoding: repeated strings → int ids into a per-column dictionary.',
                  'Snappy / zstd / gzip: common compression codecs (fast / fast+good / slow-strong).',
                  'Footer: Parquet metadata (schema, row-group stats) read before scanning.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Row formats fit write-heavy streaming of whole events; columnar formats fit analytical scans.',
          'Parquet is the default for lake tables: splittable row groups, footer stats, dictionary/compression efficiency.',
          'Avro is row-oriented with embedded schema — the natural Kafka format paired with Schema Registry.',
          'Columnar layout makes compression dramatically more effective than the same data in row order.',
          'zstd or snappy for hot tables; gzip mostly for cold archival exports.',
        ],
        terminology: [
          { term: 'Parquet', def: 'Columnar binary file format with footer metadata and splittable row groups' },
          { term: 'Avro', def: 'Row-oriented binary format with embedded writer schema' },
          { term: 'ORC', def: 'Columnar format (stripes) common in Hive/Hadoop stacks' },
          { term: 'Row group', def: 'Horizontal splittable chunk within a Parquet file' },
          { term: 'Dictionary encoding', def: 'Column encoding maping repeated values to int ids' },
        ],
        mentalModel: 'Row = index cards (read whole card); columnar = ledgers (read one column’s page across all records).',
        thirtySecondAnswer:
          'Row-oriented formats (CSV, JSON, Avro) store whole records contiguously — natural for writing entire events, bad for analytical scans because reading one column means reading every record. Columnar formats (Parquet, ORC) store column values together with per-row-group min/max stats in the footer: the engine prunes by statistics, reads only the needed column chunks, and exploits dictionary/RLE encoding plus zstd/snappy compression on the homogeneous values. Parquet is the standard for lake tables (splittable, columnar, metadata-rich); Avro with Schema Registry is the standard for Kafka streams. Gzip is unsplittable and avoided on hot paths.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is a columnar format dramatically faster for a 3-of-80-column analytical query?',
            answer: 'Three mechanisms: (1) I/O — only the 3 column chunks are read, ~96% less I/O; (2) skipping — row-group min/max stats in the footer prune most row groups without reading their data; (3) encoding/compression — columnar layout makes dictionary/RLE and zstd very effective, so the bytes that are read are small and decode fast.',
            explanation: 'Mechanistic depth, not just "columnar is faster".',
            testing: 'Do they know why, not just that.',
            commonWrong: 'Saying "columnar is faster for analytics" with no mechanism.',
          },
          {
            kind: 'concept',
            question: 'Explain splittability and why it matters for parallelism.',
            answer: 'A splittable format lets a reader start at any byte offset and interpret content independently — Parquet has row-group boundaries and a footer with offsets, so Spark can assign row groups to many tasks. Gzip CSV has one continuous stream, so one task must read the whole file — causing skew and lost parallelism at scale.',
            explanation: 'Concrete mechanics with a common failure case.',
            testing: 'Do they get the physical-format consequence.',
            commonWrong: 'Listing "gzip is slower" without stating it cannot be split.',
          },
          {
            kind: 'concept',
            question: 'When would you choose Avro over Parquet for the same data?',
            answer: 'When the access pattern is per-record write/read in a streaming context, or when schema evolution with a registry is required at write time (Avro’s schema is in the file and pairs natively with Confluent/Glue). Parquet is worse at row-level write; Avro is worse at column-level scan — so it depends on workload.',
            explanation: 'Workload-driven choice.',
            testing: 'Not just "Parquet is modern".',
            commonWrong: 'Claiming Avro is obsolete.',
          },
          {
            kind: 'scenario',
            question: 'Your 5TB Parquet table has 200k files averaging 25MB and scans have slowed to a crawl. What is happening and how do you fix it?',
            answer: 'Small-files problem: too many tiny files, every task spends more time opening footers and listing than reading data. Fix: schedule compaction — Delta OPTIMIZE, Iceberg rewrite_data_files, or a Spark job that repartitions to target ~128MB–1GB per file, writing into a new partition set and swapping atomically. Going forward, size partitions and batches to produce ~128MB–1GB files.',
            explanation: 'Real production hygiene.',
            testing: 'Do they know the small-files problem and its fix.',
            commonWrong: 'Just adding more executors to compensate.',
          },
          {
            kind: 'scenario',
            question: 'A Parquet file has 10x more columns than your query needs. What does the engine actually skip?',
            answer: 'Everything except the projected column chunks (and their footers/encodings). Spark only reads the needed column chunks per row group; the other columns’ bytes stay on disk. If predicates align with row-group min/max stats, entire row groups are skipped too — you can end up reading 1–5% of the file.',
            explanation: 'Concrete optimiser understanding.',
            testing: 'Do they know what column pruning really means.',
            commonWrong: 'Assuming Spark "somehow" reads all columns and filters.',
          },
          {
            kind: 'followup',
            question: 'When might ORC actually be a better choice than Parquet?',
            answer: 'In Hive/Hadoop-heavy estates or Hive ACID transactional tables, ORC’s ACID support and Hive-native tooling made it the historical default; its predicate pushdown and indexing (bloom filters, stripe stats) can beat Parquet in some Hive workloads. In Spark-centric or lakehouse estates, Parquet/Delta/Iceberg is the norm — ORC remains a niche fit, not the answer "because it sounds better".',
            explanation: 'Balanced knowledge beyond the trendy answer.',
            testing: 'Do they know the legacy ecosystem.',
            commonWrong: 'Rejecting ORC categorically, or picking it "just to be different".',
          },
        ],
        sources: [
          { label: 'Parquet format docs', url: 'https://parquet.apache.org/docs/' },
          { label: 'ORC format', url: 'https://orc.apache.org/docs/' },
          { label: 'Avro spec', url: 'https://avro.apache.org/docs/current/spec.html' },
        ],
      },
      {
        id: 'data-parquet-delta',
        title: 'Delta Lake & Iceberg: Table Formats on the Lake',
        priority: 'must',
        minutes: 15,
        summary:
          'Parquet files alone have no transactions: two concurrent writers can corrupt a table, and history is invisible. Delta Lake and Iceberg add a transaction log/metadata layer on top of your files giving you ACID, schema evolution, time travel, and incremental reads.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A directory of Parquet files is a shoebox of receipts with no ledger — anyone can drop in or shuffle the pile, and past states are gone. Delta/Iceberg are the ledger: every change is an entry ("we replaced these 5 files with these 7"), readers atomically see either the old state or the new one.',
              },
              {
                type: 'table',
                headers: ['', 'Delta Lake', 'Apache Iceberg'],
                rows: [
                  ['Metadata layer', 'Delta transaction log (_delta_log JSON/parquet)', 'Snapshot metadata: manifest lists + manifest files (Avro)'],
                  ['Ecosystem origin', 'Databricks-native, OSS', 'Netflix-origin, OSS, engine-agnostic'],
                  ['Time travel', 'Version/snapshot based', 'Snapshot + branch/tag support'],
                  ['File layout', 'Parquet only', 'Parquet, ORC, Avro'],
                  ['Engine support', 'Spark, Trino, Flink; Snowflake via Delta', 'Spark, Trino, Flink, Hive, Snowflake, BigQuery (via external tables)'],
                  ['Hidden partitioning', 'Partition by column paths', 'Partition transforms (day(ts), bucket(id)) with metadata pruning'],
                  ['Compaction', 'OPTIMIZE', 'rewrite_data_files / rewrite_manifests'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The core mechanism is the same: a table is a set of files plus a metadata/log indicating which files make up a snapshot. Writers append a new log entry atomically (via optimistic concurrency); readers read a consistent snapshot. Everything else — time travel, incremental reads, schema evolution, CDC-friendly MERGE, MVCC — follows from that model.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Table at snapshot N', packet: 'files {a,b,c}', narration: 'Current committed state', detail: 'Readers see files a, b, c. The transaction log’s entry N points to exactly this set.' },
                    { node: 'Writer starts', packet: 'new files d,e', narration: 'Staged write', detail: 'New Parquet files are written to storage (uncommitted); the log is not yet updated.' },
                    { node: 'Commit attempt', packet: 'log entry N+1', narration: 'Optimistic concurrency', detail: 'The writer tries to append log entry N+1 claiming {a,b,c,d,e}. If another writer won, it retries or fails cleanly — never interleaves.' },
                    { node: 'Readers on snapshot N still', packet: 'files {a,b,c}', narration: 'Consistent reads', detail: 'Readers mid-scan are unaffected; they finish reading the old snapshot (snapshot isolation).' },
                    { node: 'New readers', packet: 'files {a,b,c,d,e}', narration: 'New snapshot visible', detail: 'Subsequent scans atomically see {a,b,c,d,e} — no half-written mix. Time travel to N remains possible until VACUUM/expired snapshots.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'How the format features actually work',
            blocks: [
              {
                type: 'steps',
                title: 'Time travel and vacuum (Delta)',
                steps: [
                  { title: 'Read a past snapshot', detail: 'SELECT * FROM t VERSION AS OF 42 or TIMESTAMP AS OF "2024-05-12" reads the log entry from that point — perfect for debugging a bad write.' },
                  { title: 'Restore', detail: 'RESTORE TABLE TO VERSION 42 creates a new commit pointing to the old file set — a metadata-only undo, no data rewrite.' },
                  { title: 'VACUUM', detail: 'Physically deletes files not referenced by any retained snapshot after retention (default 7 days). Until then, time travel is free; after vacuum, history is gone.' },
                  { title: 'Iceberg equivalents', detail: 'Snapshot reference by ID, tags/branches, expire_snapshots + remove_orphan_files. Iceberg also supports table-level rollback via create/replace metadata pointers.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Delta Lake: MERGE + time travel + OPTIMIZE in practice',
                code: `-- Upsert from a stream of changes (idempotent re-runs)
MERGE INTO analytics.silver_orders AS t
USING staged_orders AS s
  ON t.order_id = s.order_id
WHEN MATCHED AND t.updated_at <= s.updated_at
  THEN UPDATE SET *
WHEN NOT MATCHED
  THEN INSERT *;

-- Debug a bad write using time travel
SELECT * FROM analytics.silver_orders VERSION AS OF 42
WHERE order_id = 'ABC';
RESTORE TABLE analytics.silver_orders TO VERSION 42;

-- Hygiene: compact small files and cluster on hot columns
OPTIMIZE analytics.silver_orders
WHERE dt >= current_date - 7
ZORDER BY (customer_id, order_ts);

VACUUM analytics.silver_orders RETAIN 168 HOURS;  -- 7 days`,
              },
              {
                type: 'callout',
                tone: 'tip',
                title: 'Iceberg vs Delta in 2024+',
                text: 'The real differentiators today are ecosystem breadth (Iceberg: multi-engine, partition transforms, hidden partitioning, branching) vs Databricks-native tightness (Delta: Unity Catalog integration, DLT, liquid clustering). Both have ACID, schema evolution, time travel. Choosing is more about your warehouse/engine mix and vendor commitments than technical features.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🧊 Iceberg table',
                    note: 'Metadata files (Avro) form a tree: every snapshot lists manifest files; each manifest lists data files with per-file stats, enabling pruning without listing directories.',
                    children: [
                      { name: 'Snapshot S1 (latest)', note: 'The current table state: a list of manifest files whose data files together form the table.' },
                      { name: 'Manifest list', note: 'For each manifest: partition range summary so whole manifests can be pruned by partition predicates without reading them.' },
                      { name: 'Manifest files', note: 'Per-file records: path, partition tuple, column-level min/max, null counts, record counts — the per-file statistics that powers file skipping.' },
                      { name: 'Data files (Parquet/ORC/Avro)', note: 'Actual columnar data. Deleting a file is a metadata operation (removed from a manifest); physical deletion happens at garbage collection.' },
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
                text: 'A streaming pipeline writes bronze as Delta (append-only), then merges into Delta silver hourly (MERGE keyed by event_id), then builds Delta gold star-schema tables with OPTIMIZE + ZORDER on the hot filter columns. Iceberg appears where multiple engines (Spark, Trino, Flink, Snowflake external tables) all need to read the same governed tables — that engine-agnostic property is its biggest real-world draw.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which table format / feature?',
                  options: ['Delta Lake', 'Apache Iceberg', 'Plain Parquet + Spark', 'Hive ACID / ORC'],
                  scenarios: [
                    { scenario: 'Two Spark jobs concurrently MERGE into a large lake table; users occasionally see partial results.', correct: 1, explanation: 'Iceberg gives snapshot isolation and atomic multi-file commits — no partial reads, no interleaved files. Delta equally solves this; the point is a table format, not plain Parquet.', wrong: { 2: 'Plain Parquet has no transaction protocol: last-writer-wins, partial reads, no atomic commit.', 0: 'Also correct (Delta provides the same ACID semantics) — but Iceberg is the engine-agnostic choice when multiple engines read the same table.', 3: 'Hive ACID is a Hadoop/Hive-centric pattern, not today’s default for multi-engine lakes.' } },
                    { scenario: 'Streaming writers and batch compaction both target the same table; you also want multiple engines to read it (Spark, Trino, Snowflake, Flink).', correct: 1, explanation: 'Iceberg: broad engine support, snapshot isolation, and a neutral metadata (Avro) layer with hidden partitioning and manifest pruning — ideal for multi-engine lake tables.', wrong: { 0: 'Delta works, but is mostly tied to Spark/Databricks tooling; multi-engine access to Delta tables (e.g. Snowflake) is narrower.', 3: 'Hive ACID is a niche and not the go-to for streaming + multi-engine access today.', 2: 'Plain Parquet has no transaction protocol; concurrent stream and batch writes will corrupt the table.' } },
                    { scenario: 'A Databricks-centric team wants streaming MERGE, OPTIMIZE, Unity Catalog and liquid clustering in one integrated stack.', correct: 0, explanation: 'Delta is Databricks-first and OSS: transaction log, MERGE, OPTIMIZE, Z-order/liquid clustering, and Unity Catalog integration all work natively and are well-trodden in that stack.', wrong: { 1: 'Iceberg would need more glue tooling on Databricks; the integrated Delta path is already there.', 2: 'No transaction protocol; concurrent MERGE and compaction are unsafe.', 3: 'Hive ACID does not fit a Databricks streaming MERGE + Unity Catalog pattern.' } },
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
                  'Transaction log / snapshot: the metadata record of the current file set.',
                  'Optimistic concurrency: writers proceed, conflicts resolved at commit.',
                  'VACUUM / expire_snapshots: garbage-collect unreferenced files after retention.',
                  'Hidden partitioning (Iceberg): partition transforms kept in metadata so users never specify paths.',
                  'Liquid clustering (Delta): the successor to Z-order, applied at write time.',
                  'OPTIMIZE / rewrite_data_files: compaction of small files.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'A table format = files + metadata log; the log atomically points to a consistent file set.',
          'Optimistic concurrency: writers commit by appending a log entry; readers see a consistent snapshot.',
          'Time travel and VACUUM are the same mechanism: snapshots retained until garbage-collected.',
          'Iceberg wins on multi-engine breadth and hidden partitioning; Delta wins on Databricks-native integration.',
          'Compaction (OPTIMIZE / rewrite_data_files) is scheduled hygiene, not something the format does automatically.',
        ],
        terminology: [
          { term: 'Table format', def: 'Metadata/transaction protocol over files (Delta, Iceberg, Hudi)' },
          { term: 'Snapshot isolation', def: 'Readers see a consistent point-in-time file set' },
          { term: 'Optimistic concurrency', def: 'Writers commit and resolve conflicts at log append' },
          { term: 'Time travel', def: 'Querying any retained snapshot' },
          { term: 'VACUUM', def: 'Delta garbage-collect of files not referenced by retained snapshots' },
          { term: 'Hidden partitioning', def: 'Iceberg partition transforms that need no user-specified paths' },
        ],
        mentalModel: 'Parquet files = shoebox of receipts; Delta/Iceberg = a ledger telling you which receipts are currently valid.',
        thirtySecondAnswer:
          'A table format adds a metadata/transaction layer over Parquet files: Delta keeps a transaction log (_delta_log), Iceberg uses Avro snapshot metadata with manifest lists and files. Writers commit by appending a log entry claiming a new file set with optimistic concurrency; readers always see a consistent snapshot — no partial reads, no interleaved writers. That single mechanism gives time travel, safe MERGE/upsert for streaming, incremental reads, and schema evolution as metadata operations. Iceberg’s edge is multi-engine breadth (Spark, Trino, Flink, Snowflake, BigQuery external) and hidden partitioning; Delta’s edge is Databricks-native integration (Unity Catalog, DLT, liquid clustering). Compaction via OPTIMIZE or rewrite_data_files is a scheduled hygiene job.',
        interview: [
          {
            kind: 'concept',
            question: 'What specific problem does a table format solve that raw Parquet files cannot?',
            answer: 'Atomic multi-file commits with snapshot isolation: without it, concurrent writes in the same directory interleave and readers can see a half-written table. Beyond that: time travel, incremental reads, schema evolution as a metadata operation, and MVCC for safe MERGE/updates.',
            explanation: 'The mechanism, not the feature list.',
            testing: 'Whether they understand what a table format actually is.',
            commonWrong: 'Listing features without the atomic commit/snapshot mechanism behind them.',
          },
          {
            kind: 'concept',
            question: 'How does a time-travel query work mechanically, and what limits it?',
            answer: 'It reads the transaction log entry (or snapshot metadata) for the requested version/timestamp and scans only the file set it references. Limits: VACUUM/expire_snapshots removes old files after a retention period; VACUUM with too-short retention destroys recoverability. Also storage costs grow with each snapshot until cleanup.',
            explanation: 'Time travel from the mechanism, bounded by VACUUM.',
            testing: 'Do they know the retention mechanism.',
            commonWrong: 'Thinking time travel is permanent, or that VACUUM is harmless to run aggressively.',
          },
          {
            kind: 'concept',
            question: 'Compare Iceberg’s hidden partitioning with Hive-style partitioning.',
            answer: 'Hive: the user literally encodes partition values in directory paths (dt=2024-05-12) and the engine relies on listing and path conventions. Iceberg: partition transforms like days(ts) or bucket(id) are stored in metadata; the engine derives partition tuples from row values without you writing partitions, and manifests are pruned by partition ranges. The user never "manages directory paths", and evolving partitioning is possible.',
            explanation: 'Mechanism and user-experience difference.',
            testing: 'Depth on what "hidden" means.',
            commonWrong: 'Thinking hidden partitioning is a marketing term rather than a metadata mechanism.',
          },
          {
            kind: 'scenario',
            question: 'A streaming pipeline merges into a Delta table every 5 minutes; the table is slow to scan, with many small files. What do you do?',
            answer: 'Operational plan: (1) enable optimizeWrite/auto-compaction so writes are larger; (2) schedule OPTIMIZE on the actively-written partitions (a WHERE on recent dates), Z-ORDER on hot columns; (3) VACUUM with reasonable retention to clean unreferenced files; (4) monitor file counts and file sizes via delta history/metrics. Also consider a cadence change: write bronze streaming, and let silver MERGE in a coarser 15–30 min batch if latency allows.',
            explanation: 'Real-world delta hygiene.',
            testing: 'Practical Delta/Iceberg operational skill.',
            commonWrong: 'One-off OPTIMIZE with no schedule, or not VACUUMing.',
          },
          {
            kind: 'scenario',
            question: 'A team wants BI, ML and stream processing to read the same lake tables, with three engines. What do you recommend and why?',
            answer: 'Iceberg. Broad engine support (Spark, Trino, Flink, Presto, Snowflake, BigQuery external tables) and neutral metadata mean all three engines read the same governed tables; Databricks/Delta would work too but is Databricks-centric, and some engines access Delta via connectors. Iceberg is also the more neutral choice with branching/tagging for audit snapshots.',
            explanation: 'Recommendation driven by requirements.',
            testing: 'Do they recommend based on requirements or tool loyalty.',
            commonWrong: 'Recommend Delta/Databricks reflexively without the "three engines" consideration.',
          },
          {
            kind: 'followup',
            question: 'How do you evolve the partitioning scheme of a large Iceberg table without rewriting all data?',
            answer: 'Iceberg supports partition evolution: you change the partition spec on the table; new writes use the new spec, old files keep their original spec. Metadata maps each data file to its partition tuple, so the engine prunes across mixed specs without a full rewrite. A background compaction can gradually consolidate if you want, but evolution itself is a metadata-only operation.',
            explanation: 'Specific table-format capability.',
            testing: 'Real depth on Iceberg features.',
            commonWrong: 'Assuming partition changes require a full rewrite, or not knowing this feature exists.',
          },
        ],
        sources: [
          { label: 'Delta Lake docs', url: 'https://docs.delta.io/latest/index.html' },
          { label: 'Apache Iceberg docs', url: 'https://iceberg.apache.org/docs/latest/' },
          { label: 'Delta Lake spec', url: 'https://github.com/delta-io/delta/blob/master/PROTOCOL.md' },
        ],
      },
      {
        id: 'data-lake-layout',
        title: 'Lake Layout, Partitioning & Compression',
        priority: 'good',
        minutes: 12,
        summary:
          'Physical layout on the lake — directory structure, partition keys, file sizing, and compression codec — is the difference between a query that prunes 99% of data and one that scans everything.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The lake is a giant filing cabinet; partitions are drawers, files are folders. A drawer per day, folders of sensible thickness. Bad layout (thousands of tiny folders, or one giant folder) is why your queries are slow before any tuning.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🗂️ Lake: zone-partitioned layout',
                    note: 'Bronze/silver/gold zones, each partitioned by low-cardinality columns most queries filter on, with sensible file sizes per zone.',
                    children: [
                      { name: 'bronze/orders/', note: 'Avro/JSON, partitioned by ingest dt. Retains raw shape; quarantine subfolder for schema violations. Replayable — never rewritten, only appended.',
                        children: [
                          { name: 'dt=2024-05-12/', note: 'Partition by ingestion date, not by business date — a replayed backfill lands on the current day rather than rewriting history.' },
                        ] },
                      { name: 'silver/orders/', note: 'Delta/Iceberg, partitioned by order_dt (business time). MERGE/upsert keyed on order_id; compacted weekly.',
                        children: [
                          { name: 'dt=2024-05-12/', note: 'Queries that filter a date range prune instantly. Avoid partitioning by customer_id — millions of tiny directories.' },
                        ] },
                      { name: 'gold/revenue_mart/', note: 'Delta with liquid clustering or Z-ORDER on (region, product_id) — no physical partitions, clustered by hot filter columns for BI.' },
                    ],
                  },
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Partitioning is a physical decision with measurable consequences: one partition per 10 values is ideal for pruning without file explosion; one partition per customer_id produces millions of tiny folders that kill metadata performance. Clustering (Z-ORDER/liquid clustering) is the complement — it shapes file contents, not directory trees.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Designing partition schemes and file sizes',
            blocks: [
              {
                type: 'steps',
                title: 'Choosing partition columns',
                steps: [
                  { title: 'Ask what every query filters on', detail: 'Date/hour is the overwhelming default. Region or country can be secondary, but only if actually filtered in most queries.' },
                  { title: 'Check cardinality', detail: 'A partition value should appear in many rows (thousands+). Low-cardinality columns like "is_active" are terrible partition keys; high-cardinality like customer_id worse still.' },
                  { title: 'Choose depth deliberately', detail: 'dt=2024-05-12 is usually enough; year/month/day chains only if retention or compliance demands it. Multi-level partitions add listing cost at every level.' },
                  { title: 'Compaction', detail: 'Delta OPTIMIZE / Iceberg rewrite_data_files / Hive-style ALTER TABLE CONCATENATE on a schedule — without it, streaming ingestion slowly degrades any layout.' },
                  { title: 'Verify with EXPLAIN', detail: 'On Spark, confirm `PartitionFilters` appear in the scan node and that file counts per partition are sensible (the query plan shows file counts and bytes read).' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Sizing a write deliberately in Spark',
                code: `# Aim ~512MB–1GB output file sizes, using a rough row estimate
target_mb = 512
est_rows_per_mb = 20000                      # measured on a sample
n_partitions = max(1, int(df.count() / (target_mb * est_rows_per_mb)))

(df
 .repartition(n_partitions, "order_dt")      # align to partition col, sized
 .write
 .mode("overwrite")
 .option("parquet.block.size", 512 * 1024 * 1024)   # row group size
 .partitionBy("order_dt")
 .parquet("s3://lake/silver/orders/")
)

# Spark 3.x alternative: let AQE pick sizes
spark.conf.set("spark.sql.adaptive.advisoryPartitionSizeInBytes", "512MB")`,
              },
              {
                type: 'qa',
                question: 'When should you NOT partition at all, and just cluster?',
                answer: 'When queries filter on high-cardinality or multi-column predicates that do not align with any low-cardinality column — then clustering (Z-ORDER/liquid clustering, Iceberg sort orders) gives better file-level pruning without directory explosion.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Pick the partition scheme',
                  options: ['partitionBy dt', 'partitionBy customer_id', 'No partitions, cluster by (region, ts)', 'partitionBy is_active'],
                  scenarios: [
                    { scenario: 'Daily 10M-row batch; queries almost always filter a date range.', correct: 0, explanation: 'Partition by date: few partitions, each with well-sized files, and range filters prune instantly.', wrong: { 1: 'Millions of tiny directories, tiny files, metadata explosion.', 2: 'No partition means every date query scans data outside the range — clustering helps but does not avoid the partition-based prune.', 3: 'A boolean has 2 values — partitioning by it gives 2 giant partitions, terrible granularity.' } },
                    { scenario: '50B rows, 30M customers, queries typically filter by region and a time range, no dominant single column.', correct: 2, explanation: 'No partition: clustering by (region, ts) via Z-ORDER/liquid clustering/Iceberg sort order handles multi-column predicates without exploding directories.', wrong: { 0: 'Only one of the columns gets pruned — clustering serves both.', 1: 'Customer_id partitioning creates millions of directories; catastrophic at 50B rows.', 3: 'Boolean partitioning is too coarse to be useful.' } },
                    { scenario: 'Hourly IoT sensor data, 1GB/hour, queries usually filter a device ID and last-week range.', correct: 2, explanation: 'Cluster on (device_id, ts) without partitioning by either — device and time ranges are high-cardinality; clustering gives file-level pruning without directory explosion.', wrong: { 1: 'Device ID partitioning would create 100k+ tiny partitions.', 0: 'Date partition alone won’t prune for device-specific queries efficiently.', 3: 'A single boolean is useless granularity.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Practical layout rules I follow: bronze partitioned by ingest date to keep backfills non-destructive, silver partitioned by business date with Delta MERGE and scheduled compaction, gold clustered for BI hot columns. Compression: zstd or snappy, zstd when I/O-bound and CPU is cheaper than network, snappy when latency matters most. Never gzip on anything a query engine scans.',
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
                  'Partition column: physical directory key, must be low-cardinality and frequently filtered.',
                  'Clustering: ordering rows within files by hot columns (Z-ORDER, liquid clustering, Iceberg sort order).',
                  'Z-ORDER: multi-dimensional clustering to prune multiple columns without one winning.',
                  'parquet.block.size / row-group size: internal Parquet splittable chunk.',
                  'Small-files problem: too many tiny files, killing metadata and I/O efficiency.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Partition on low-cardinality, frequently-filtered columns; date is the default.',
          'High-cardinality partitioning (customer_id) is a small-file factory — cluster instead.',
          'Multi-column predicates favour clustering (Z-ORDER/liquid clustering / Iceberg sort) over partitions.',
          'Size files deliberately to ~128MB–1GB; schedule compaction (OPTIMIZE / rewrite_data_files).',
          'zstd or snappy on hot paths; gzip avoided for its lack of splittability.',
        ],
        terminology: [
          { term: 'partitionBy', def: 'Directory-based partitioning on write' },
          { term: 'Z-ORDER', def: 'Multi-dimensional clustering for multi-column pruning' },
          { term: 'Liquid clustering', def: 'Delta’s successor to Z-order, applied at write time' },
          { term: 'parquet.block.size', def: 'Row-group size inside a Parquet file' },
          { term: 'Bronze/silver/gold', def: 'Zone layout of raw / cleaned / business-ready data' },
        ],
        mentalModel: 'Lake = filing cabinet; partitions = drawers, files = folders, clustering = shuffling papers within a drawer.',
        thirtySecondAnswer:
          'Layout decisions are physical and measurable: partition by low-cardinality columns that queries actually filter on (date/hour is the default), keep depth shallow (one or two levels), and target 128MB–1GB files with scheduled compaction (Delta OPTIMIZE, Iceberg rewrite_data_files). Avoid high-cardinality partitioning — millions of directories kill metadata and listing performance; use clustering instead (Delta liquid clustering/ Z-ORDER, Iceberg sort orders) to handle multi-column predicates. Bronze is partitioned by ingestion date so backfills don’t rewrite history; silver by business date; gold clustered on BI hot columns. Compression: zstd or snappy on hot paths, gzip reserved for cold archival because it is unsplittable.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does partitioning by a high-cardinality column like customer_id destroy performance?',
            answer: 'Millions of partitions mean millions of tiny files (and directories): every query must list many directories, metadata (Iceberg manifests, Delta log) explodes, and file-level I/O overhead dominates. You get almost no pruning benefit — the same customer_id would land in one partition, but each partition is 5 rows big.',
            explanation: 'The exact failure mechanism of a common mistake.',
            testing: 'Do they understand the physical impact.',
            commonWrong: 'Not realising "more partitions" is not always better.',
          },
          {
            kind: 'concept',
            question: 'When is clustering better than partitioning, and how do they differ?',
            answer: 'Partitioning prunes by directory path — cheap, but only works for low-cardinality single-column predicates that match the layout. Clustering orders rows inside files by hot columns, enabling file-level statistical skipping for multi-column predicates that don’t fit any one partition scheme; it is implemented in Delta liquid clustering, Iceberg sort orders, and Hive-style bucketing. Use clustering when queries have multi-column or high-cardinality predicates.',
            explanation: 'Distinguishes directory-based vs statistical pruning.',
            testing: 'Do they know what clustering buys over partitions.',
            commonWrong: 'Treating them as alternatives with no trade-off.',
          },
          {
            kind: 'concept',
            question: 'How do you choose between zstd, snappy and gzip?',
            answer: 'zstd for the best compression ratio at reasonable speed on hot tables; snappy when decode latency matters most and ratio does not; gzip for cold archival exports because it is widely portable but unsplittable and slow. Never gzip on anything a query engine scans.',
            explanation: 'Concrete codec guidance.',
            testing: 'Practical codec knowledge.',
            commonWrong: 'Defaulting to gzip on hot tables (slow, unsplittable) or not knowing the trade-off.',
          },
          {
            kind: 'scenario',
            question: 'You ingest hourly from a stream that writes directly into a partitioned table. Each hour ends with 500 files of 2MB. Diagnose and propose a fix.',
            answer: 'Streaming cadence mismatch: micro-batches much smaller than the file target. Fix by batching the writes (accumulate 5–15 min), then write one well-sized set per window, or land stream into a staging Delta table and MERGE into the main table periodically with OPTIMIZE on the actively written partitions. Enable optimizeWrite/auto-compaction if available.',
            explanation: 'The real small-file production issue.',
            testing: 'Practical streaming layout hygiene.',
            commonWrong: 'Suggesting "just partition finer" which makes it worse.',
          },
          {
            kind: 'scenario',
            question: 'A legacy table is partitioned by year/month/day; every query filters a date range. Queries are fine but backfills rewrite whole months. What is the problem and options?',
            answer: 'Directory depth (year/month/day) is fine for reads but painful for backfills that re-run only a day (you must rewrite all files in that partition). Options: switch to a single dt partition (flatter listing, targeted rewrites), or Delta/Iceberg so the backfill MERGEs selectively rather than overwriting. Never keep a partition scheme that makes your backfill destructive.',
            explanation: 'Practical trade-off between depth and rewrite safety.',
            testing: 'Design awareness of lifecycle not just read performance.',
            commonWrong: 'Only optimising for read pruning and ignoring backfill cost.',
          },
          {
            kind: 'followup',
            question: 'How do you verify your layout is actually being pruned effectively?',
            answer: 'Two tools: (1) query plan / EXPLAIN — check PartitionFilters/PartitionRanges appear in the scan node and bytes read are a small fraction of the table; (2) engine metrics — Spark UI shows files read and bytes read per stage; Iceberg exposes manifest pruning counts in metrics tables. A simple test: query one date partition and confirm bytes read ~= a partition’s size, not the whole table.',
            explanation: 'Verification skill.',
            testing: 'Whether they measure instead of assume.',
            commonWrong: 'Assuming partitioning "just works" without checking pruning in the plan.',
          },
        ],
        sources: [
          { label: 'Delta Lake liquid clustering', url: 'https://docs.delta.io/latest/delta-clustering.html' },
          { label: 'Iceberg partitioning', url: 'https://iceberg.apache.org/docs/latest/partitioning/' },
        ],
      },
    ],
  },
  {
    id: 'data-m7',
    title: 'Data Warehousing',
    blurb: 'Snowflake vs BigQuery vs Redshift vs Synapse at the architectural level — compute/storage separation, concurrency model, materialised views and query optimisation.',
    lessons: [

      {
        id: 'data-warehouse-arch',
        title: 'MPP Warehouses: Snowflake, BigQuery, Redshift, Synapse',
        priority: 'good',
        minutes: 14,
        summary:
          'All four are MPP analytical engines, but their compute/storage separation and concurrency models differ materially — that difference decides cost, concurrency and operational model.',
        sections: [
          {
            id: 'simple',
            title: 'The four architectures',
            blocks: [
              {
                type: 'table',
                headers: ['Engine', 'Compute/Storage', 'Concurrency / pricing model', 'Notes'],
                rows: [
                  ['Snowflake', 'Fully separated (S3-backed storage, virtual warehouses)', 'Per-second virtual warehouse sizing; XS–6XL; independent warehouses', 'Micro-partitions + zone maps; no user indexes; time travel built-in'],
                  ['BigQuery', 'Fully separated (Colossus storage, slots)', 'Slot model (on-demand per TB scanned vs capacity slots)', 'Columnar, serverless — no cluster to size; streaming buffer'],
                  ['Redshift', 'Coupled by default (Redshift Serverless decouples)', 'Nodes (RA3 decouples storage at the block level)', 'Columnar, distribution/sort keys matter; Spectrum for external'],
                  ['Synapse', 'Dedicated SQL pools (separate DWU sizes) + serverless pool', 'Per-DWU dedicated pools; serverless per-TB-scan', 'Azure integration; Polaris/new warehouse evolving'],
                ],
              },
              {
                type: 'analogy',
                text: 'Snowflake: you rent private kitchens (virtual warehouses) in a shared building — each team can have their own, sized from XS to 6XL, billed per second. BigQuery: a shared industrial kitchen with a "slots" concept, no kitchen to reserve, pay per what you consume. Redshift: you own and run a specific kitchen, but can rent storage separately (RA3).',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'Real differences, not slogans',
                text: 'Snowflake: virtual warehouses are ephemeral per-second compute clusters — concurrency is solved by adding warehouses, not by queueing. BigQuery: no cluster to manage, slots are the resource unit, and on-demand pricing is per-TB-scanned (columnarity is your cost lever). Redshift: node-based, so you resize clusters — heavier ops, but Spectrum decouples some storage. Synapse: dedicated SQL pools sized in DWUs; serverless pool is a separate service.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What actually drives performance in each',
            blocks: [
              {
                type: 'steps',
                title: 'The columnar + MPP recipe (all of them)',
                steps: [
                  { title: 'Columnar storage with per-block statistics', detail: 'Min/max pruning per micro-partition (Snowflake), block metadata (BigQuery), zone maps (Redshift), rowgroups (Synapse columnstore).' },
                  { title: 'MPP execution', detail: 'Data distributed across nodes/slots; joins partitioned and executed in parallel, with shuffle avoidance where possible (co-located data).' },
                  { title: 'Caching layers', detail: 'Snowflake: result cache (24h) + SSD local cache; BigQuery: temp/table results + BI Engine materialised; Redshift: result caching.' },
                  { title: 'Materialised views as a first-class feature', detail: 'Snowflake/BigQuery/Redshift/Synapse all support MVs; costs and refresh model differ (automatic vs manual, storage billed or query-time recompute).' },
                ],
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🏬 Warehouse anatomy (Snowflake-style)',
                    note: 'Storage layer decoupled from compute. Each virtual warehouse is an independent ephemeral compute cluster billed per second.',
                    children: [
                      { name: 'Central storage (S3/GCS/ADLS)', note: 'Compressed columnar micro-partitions with zone-map statistics. Costs scale with data volume, not queries.' },
                      { name: 'Virtual warehouse (compute)', note: 'XS–6XL, per-second billing, independent per team. Concurrency solved by parallel warehouses, not queues; auto-suspend/resume.' },
                      { name: 'Services layer', note: 'Query optimiser, metadata, security, transaction management, time travel, materialised views — the part that is "a database", not just a file store.' },
                      { name: 'Cloud-specific optimisations', note: 'Clustering keys, result cache, caching SSD layers, semi-structured VARIANT columns, streaming ingest, external tables over lake data.' },
                    ],
                  },
                },
              },
              {
                type: 'qa',
                question: 'Why does concurrency come so differently across these engines?',
                answer: 'Because compute is abstracted differently: Snowflake spins up an independent virtual warehouse per workload (you add capacity, not queue); BigQuery shares a global slot pool with on-demand or capacity reservations; Redshift/Synapse are sized clusters where you add nodes or use queue/workload management.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which warehouse?',
                  options: ['Snowflake', 'BigQuery', 'Redshift', 'Synapse'],
                  scenarios: [
                    { scenario: '40 ad-hoc analyst queries per day, 3 heavy ETL windows daily, cost predictability matters more than per-query price.', correct: 0, explanation: 'Snowflake virtual warehouses: isolate the analyst workload in its own small warehouse (no resource contention with ETL), per-second billing with auto-suspend — the cost model directly matches this pattern.', wrong: { 1: 'BigQuery capacity slots work, but you need to commit to slot reservations to get predictability, adding ops overhead.', 2: 'Redshift requires node resizing to change capacity — heavier ops for variable workloads.', 3: 'Synapse dedicated pools face similar sizing friction.' } },
                    { scenario: 'Serverless exploration of 500TB of Parquet on GCS; team wants to query without cluster administration.', correct: 1, explanation: 'BigQuery serverless over external tables: no cluster to size, columns-only scans keep on-demand TB costs down, mature columnar pruning.', wrong: { 3: 'Synapse serverless is similar but you are on Azure here — the GCS data is on GCP.', 2: 'Redshift needs a cluster; Spectrum helps but you still size/reside a cluster.', 0: 'Snowflake can read external tables but it is not serverless-per-TB in the BigQuery sense.' } },
                    { scenario: 'Existing AWS estate, large S3 data, deep AWS IAM/integration; team comfortable running a database.', correct: 2, explanation: 'Redshift: native fit in the AWS estate, Spectrum to query S3 directly, mature tooling — you accept the node-sized cluster for the integration ecosystem.', wrong: { 0: 'Snowflake is portable but non-AWS-native tooling; you pay for less integration.', 1: 'BigQuery requires leaving AWS for analytics — a bigger migration for marginal benefit.', 3: 'Synapse is Azure-native, not AWS.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'In practice: pick based on cloud estate (Redshift/AWS, BigQuery/GCP, Synapse/Azure) when costs and tooling fit, and Snowflake when multi-cloud portability or elastic virtual warehouses are the differentiator. For a small team, BigQuery/Snowflake’s serverless model costs less ops time; for a large existing DBA team, Redshift/Synapse are fine.',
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
                  'Virtual warehouse (Snowflake): ephemeral compute cluster per workload.',
                  'Slot (BigQuery): unit of query capacity; on-demand (TB scanned) vs capacity reservations.',
                  'RA3 (Redshift): managed-storage node type, decoupling storage from compute.',
                  'DWU (Synapse): Data Warehouse Unit — sizing unit for dedicated SQL pools.',
                  'Materialised view: precomputed result stored, with refresh model per engine.',
                  'Result cache: engine-level caching of identical query results.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'All four are columnar MPP warehouses; the differences are compute/storage separation and concurrency model.',
          'Snowflake: independent virtual warehouses, per-second billing, micro-partitions + zone maps, no user indexes.',
          'BigQuery: serverless with a slot model; on-demand per-TB-scan makes column pruning the cost lever.',
          'Redshift/Synapse are sized clusters (RA3 decouples storage on AWS); heavier ops, better cloud-native integration.',
          'Materialised views and result caches are standard across all four; refresh model is the differentiator.',
        ],
        terminology: [
          { term: 'Virtual warehouse', def: 'Snowflake ephemeral compute cluster' },
          { term: 'Slot', def: 'BigQuery unit of query capacity' },
          { term: 'DWU', def: 'Synapse dedicated SQL pool sizing unit' },
          { term: 'Micro-partition', def: 'Snowflake storage unit with zone maps' },
          { term: 'RA3', def: 'Redshift node type with managed, decoupled storage' },
        ],
        mentalModel: 'Four MPP kitchens: one rents private kitchens (Snowflake), one is a shared slot kitchen (BigQuery), two are owned kitchens (Redshift, Synapse).',
        thirtySecondAnswer:
          'All four are columnar MPP warehouses with micro-partition/zone-map pruning and materialised views; the meaningful differences are compute/storage separation and concurrency. Snowflake gives independent virtual warehouses billed per second — concurrency solved by parallel warehouses, with XS to 6XL sizing. BigQuery is serverless with a slot model, and on-demand per-TB-scanned pricing makes column pruning the direct cost lever. Redshift and Synapse are sized clusters (Redshift RA3 decouples storage; Synapse uses dedicated SQL pools in DWUs) — heavier ops, better native cloud integration. I choose by cloud estate and cost model: serverless for variable workloads and small teams, sized warehouses for steady heavy workloads with existing cloud tooling.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is Snowflake’s compute/storage separation a bigger deal than a "separated" label suggests?',
            answer: 'Because storage (object-based micro-partitions) and compute (ephemeral virtual warehouses) bill and scale independently: you can spin a 6XL for an ETL hour, an XS for analysts, tear both down, pay per second. Concurrency is solved by parallel warehouses, not by queues. Same separation was later adopted by most modern systems, but Snowflake made it operationally trivial.',
            explanation: 'Architectural consequence, not marketing.',
            testing: 'Do they understand the economic and concurrency impact.',
            commonWrong: 'Saying "Snowflake decouples, others don’t" without noting Redshift RA3 and BigQuery also decouple.',
          },
          {
            kind: 'concept',
            question: 'Explain BigQuery’s slot model and why it decides your cost strategy.',
            answer: 'A slot is a unit of query capacity. On-demand: you pay per TB scanned per query, and concurrency is managed by a global slot pool (per-project quotas). Capacity: you reserve slots (flat-rate), enabling predictable cost at scale. Your columnar pruning (via views/materialised views and partitioning/clustering) directly changes the on-demand bill — hence it is the cost lever.',
            explanation: 'Real economic reasoning.',
            testing: 'Do they think about cost model, not just features.',
            commonWrong: 'Treating BigQuery as "always cheap" or knowing nothing about slot vs on-demand.',
          },
          {
            kind: 'concept',
            question: 'When does a materialised view actually pay for itself?',
            answer: 'When a small set of hot aggregates (revenue by day/region, top-N) is queried far more often than it changes, and the underlying data is huge — the cost of storing and refreshing the MV is much less than repeated full scans. It does not pay on volatile source data with frequent writes, or when the MV covers most of the source table.',
            explanation: 'Cost-benefit judgement.',
            testing: 'Do they reason about when to precompute.',
            commonWrong: 'Treating MVs as a performance universal.',
          },
          {
            kind: 'scenario',
            question: 'A warehouse bill is growing 30% per quarter; stakeholders complain. What are the top 5 levers?',
            answer: 'In rough order of impact: (1) prune — partition/cluster hot tables so scans touch less data; (2) materialised views for hot aggregates; (3) warehouse sizing discipline — downsize small workloads, auto-suspend, use separate warehouses to prevent thrashing; (4) cache-friendly patterns — result cache / BI engine reuse, avoid re-running identical queries; (5) move cold data to cheaper tiers/object storage (external tables, time-travel retention tuning, VACUUM/VACUUM-equivalent).',
            explanation: 'Multi-lever cost reasoning.',
            testing: 'Cost-aware engineering.',
            commonWrong: 'A single answer like "add a bigger warehouse".',
          },
          {
            kind: 'scenario',
            question: 'A heavy nightly ETL is starving dashboards on Redshift/Synapse. Options?',
            answer: 'WLM / workload management queues (Redshift WLM or Synapse workload management) to isolate the dashboard workload with memory slices; move the heavy ETL window (or run it on a separate cluster / a secondary read replica) ; or if it is chronic, consider a decoupled architecture — e.g. Redshift RA3 multi-cluster, Snowflake virtual warehouses, or a separate serving warehouse. Tuning one cluster is the short-term answer, decoupling is the real answer.',
            explanation: 'Concurrency isolation reasoning.',
            testing: 'Practical warehouse ops.',
            commonWrong: 'Only "add nodes", or blaming the dashboard tooling.',
          },
          {
            kind: 'followup',
            question: 'Why don’t Snowflake or BigQuery let you create B-tree indexes?',
            answer: 'Because columnar micro-partition storage with automatic zone-map/min-max stats makes a user index redundant for analytical scans: pruning is metadata-driven and automatic. A B-tree would also hurt bulk MPP insert performance. If you need very selective point lookups, you are on the wrong workload — Snowflake has clustering keys as the tuning lever, BigQuery has partitioning + clustering, Redshift has sort keys and distkeys.',
            explanation: 'Architectural reasoning behind the design choice.',
            testing: 'Depth beyond "they just don\'t".',
            commonWrong: 'Thinking it is a product limitation rather than a design decision.',
          },
        ],
        sources: [
          { label: 'Snowflake architecture', url: 'https://docs.snowflake.com/en/user-guide/intro-key-concepts' },
          { label: 'BigQuery slots', url: 'https://cloud.google.com/bigquery/docs/slots' },
          { label: 'Redshift RA3', url: 'https://docs.aws.amazon.com/redshift/latest/mgmt/managing-cluster-configuration.html' },
          { label: 'Synapse dedicated SQL pools', url: 'https://learn.microsoft.com/en-us/azure/synapse-analytics/sql-data-warehouse/sql-data-warehouse-overview-what-is' },
        ],
      },
      {
        id: 'data-mv-optimisation',
        title: 'Materialised Views & Query Optimisation',
        priority: 'good',
        minutes: 12,
        summary:
          'Most warehouse performance problems are precomputation and pruning problems: materialised views remove repeated aggregation work, and partitioning/clustering/statistics let the engine skip data. Measure with the query profile, never guess.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A materialised view is a pre-cooked batch of lasagna in the freezer: expensive to make once, instant to serve fifty times. Regular view = the recipe. Query profile = seeing where the kitchen actually spends time rather than guessing.',
              },
              {
                type: 'table',
                headers: ['Lever', 'What it does', 'Cost', 'When it pays'],
                rows: [
                  ['Materialised view', 'Stores a query result, incrementally maintainable', 'Storage + refresh compute', 'Hot aggregate, queried often, changes rarely'],
                  ['Clustering / sort keys', 'Orders rows so pruning is effective', 'Re-clustering compute', 'Multi-column or range filters dominate'],
                  ['Partitioning', 'Directory-level pruning', 'Write-time layout', 'Date/region filters dominate'],
                  ['Result cache', 'Returns identical query results instantly', 'Memory, 24h TTL (Snowflake)', 'Repeated dashboards hitting the same query'],
                  ['Query rewrite to MV', 'Engine uses MV to rewrite matching queries', 'Automatic (BigQuery/Snowflake)', 'BI patterns the MV covers'],
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Snowflake: materialised view + clustering for a hot dashboard',
                code: `-- Hot aggregate: revenue by date and region, queried 500x/day
CREATE MATERIALIZED VIEW mv_revenue_daily
  AS SELECT
       DATE_TRUNC('day', f.order_ts) AS order_day,
       c.region,
       SUM(f.revenue)     AS revenue,
       COUNT(DISTINCT f.customer_key) AS customers
     FROM fact_sales f
     JOIN dim_customer c ON c.customer_key = f.customer_key
     GROUP BY 1, 2;

-- Engine rewrites queries against fact_sales+dim_customer to use the MV.
-- Keep the base table clustered so MV refresh scans are also pruned:
ALTER TABLE fact_sales CLUSTER BY (DATE_TRUNC('day', order_ts), region);`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Dashboard fires', packet: 'SELECT ... GROUP BY', narration: 'Same shape every time', detail: 'The aggregate is stable across refreshes — the classic MV candidate signature.' },
                    { node: 'Optimiser rewrite', packet: 'matches MV', narration: 'Query rewritten to hit the MV', detail: 'Snowflake and BigQuery auto-rewrite to a matching MV; the dashboard code never changes.' },
                    { node: 'MV refresh', packet: 'delta rows', narration: 'Incremental upkeep', detail: 'Refresh is incremental in Snowflake (on change) and scheduled/incremental in BigQuery (MAX_STALENESS). Expensive refreshes on volatile tables are the classic MV anti-pattern.' },
                    { node: 'Profile check', packet: 'bytes read', narration: 'Verify with the query profile', detail: 'A dashboard that got fast but scans the whole base table for the refresh is a cost transfer, not a win — measure total, not just the query.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The query profile is the ground truth: Snowflake Query Profile, BigQuery Execution Details, Redshift/Synapse query plans. Read it before tuning — most wrong answers in interviews come from tuning the wrong node. The profile tells you whether time went to scanning, joining, shuffling, or spill.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Reading a query profile like a DE',
            blocks: [
              {
                type: 'steps',
                title: 'Tuning from the profile, in order',
                steps: [
                  { title: 'Bytes scanned vs table size', detail: 'If a dashboard query scans the whole 1TB table, you have a pruning problem: partition/cluster before anything else.' },
                  { title: 'Join strategy', detail: 'A big-table join on a dim that is not pruning well — check if the small side got broadcast/hash-distributed or caused a shuffle. Co-locate or broadcast.' },
                  { title: 'Spill / disk usage', detail: 'Snowflake shows spill to remote storage — a sign the warehouse size is too small for the query, or an unbounded window/ORDER BY per row. Fix the query shape before the warehouse size.' },
                  { title: 'Aggregation volume', detail: 'A COUNT(DISTINCT) over 500M rows costs more than you think; precompute at gold-table layer or use HyperLogLog approximations where the business allows.' },
                  { title: 'Then repeat offenders', detail: 'The top-10 cost-queries list in a warehouse tells you which MVs to create — drive it from measured cost, not from the loudest stakeholder.' },
                ],
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Pick the optimisation',
                  options: ['Materialised view', 'Clustering / partitioning', 'Bigger warehouse', 'Result cache'],
                  scenarios: [
                    { scenario: 'The same 8 dashboards run revenue-by-region hourly against a 1TB fact; query scans 1TB every time.', correct: 0, explanation: 'A hot, stable aggregate reused hundreds of times is the text-book MV case — the 8-hour refresh cost buys 500 cheaper queries a day.', wrong: { 2: 'A bigger warehouse scans faster but still scans 1TB — you pay proportionally more with a linear speedup.', 1: 'Clustering helps but still scans a full month for a "revenue by region" that has been computed 500x.', 3: 'Result cache only serves the exact same query text repeatedly — dashboards vary by filter, so hit rate collapses.' } },
                    { scenario: 'A range query on 12 months of data scans all 10 years; filters are almost always on one date column.', correct: 1, explanation: 'Pruning problem, not a precomputation one: partition/cluster on the date so the engine skips 90% of data on every query — cheaper than any MV refresh regime.', wrong: { 0: 'You would need one MV per filter pattern — unbounded refresh cost for a problem clustering solves once.', 2: 'Bigger warehouse speeds the scan and increases the bill proportionally.', 3: 'Only helps repeated identical queries; the scan cost remains.' } },
                    { scenario: 'A single analyst query on 50M rows takes 40 seconds; every other workload is fine.', correct: 3, explanation: 'One-off heavy queries are a sizing/concurrency question, not a modelling problem — on Snowflake, temporarily upsize the warehouse for that query (per-second billing means a big-but-brief run is cheap).', wrong: { 1: 'Clustering 50M rows for one query is a rebuild you will never amortise.', 0: 'One ad-hoc query does not justify maintaining an MV.', 2: 'Wrong lever for a single query pattern.' } },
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
                  'Materialised view: stored query result, engine-rewritable.',
                  'MAX_STALENESS / refresh mode (BigQuery): staleness tolerance per MV.',
                  'Query profile: the per-node breakdown of scan, join, shuffle, spill costs.',
                  'Spill: query running out of memory and writing to local/remote disk (a slow path).',
                  'HyperLogLog: cardinality approximation for cheap distinct counts.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'MVs pay when a stable hot aggregate is queried far more often than it changes.',
          'Pruning (partitioning/clustering) is the first lever; measure bytes scanned before anything else.',
          'Read the query profile: it shows scan, join, shuffle, spill — tune the dominant node, not the loudest symptom.',
          'Result cache only serves exact repeated query text; dashboards with varying filters rarely benefit.',
          'Bigger warehouses are a per-second cost knob for ad-hoc heavy queries, not a design for hot workloads.',
        ],
        terminology: [
          { term: 'Query profile', def: 'Per-node cost breakdown of a warehouse query' },
          { term: 'MAX_STALENESS', def: 'BigQuery materialised-view staleness tolerance' },
          { term: 'Spill', def: 'Engine writing intermediate data to disk under memory pressure' },
          { term: 'Rewrite', def: 'Optimiser rerouting a query to a matching materialised view' },
          { term: 'Result cache', def: 'Engine-level cache of identical prior query results' },
        ],
        mentalModel: 'Pre-cooked lasagna (MVs) vs a sharper knife (clustering) — choose by whether the demand repeats or the scan is the problem.',
        thirtySecondAnswer:
          'Warehouse optimisation follows a cost ladder, driven by the query profile: first prune (partition on date ranges, cluster on hot columns, verified by bytes scanned), then precompute hot aggregates into materialised views with a refresh SLA, then adjust warehouse sizing or workload queues for concurrency. MVs pay when a stable aggregate is queried far more often than it changes and the optimiser can rewrite to it automatically; they are waste on volatile sources or full-table aggregates. I read the query profile first — bytes scanned, join strategy, spill — and never tune by intuition; and I measure total cost including refresh, not just the dashboard query.',
        interview: [
          {
            kind: 'concept',
            question: 'When does a materialised view pay for itself, precisely?',
            answer: 'When the cost of maintaining it (storage + incremental refresh compute) is smaller than the cost of the scans it eliminates, over a reasonable period. Concretely: a hot aggregate queried hundreds of times daily against a large table, changing slowly, with a shape the optimiser can rewrite to. It fails when the source changes as fast as it is read, when the MV covers most of the table (little aggregation win), or when refresh triggers full recompute.',
            explanation: 'Precision on the cost equation.',
            testing: 'Do they reason about maintenance cost, not just speed.',
            commonWrong: 'Saying "MVs always make queries faster".',
          },
          {
            kind: 'concept',
            question: 'Why does Snowflake not offer B-tree indexes, and how is the same effect achieved?',
            answer: 'Columnar micro-partitions with automatic zone-map statistics give pruning from metadata, which covers the analytical scan patterns indexes would help with; a user-maintained B-tree would slow bulk MPP loads and be rarely used. Clustering keys replace index-like tuning by re-shaping micro-partitions around hot columns, and materialised views cover aggregate access patterns.',
            explanation: 'Design rationale, not just absence.',
            testing: 'Do they get the architectural reason.',
            commonWrong: 'Calling it a missing feature or a "modern" quirk.',
          },
          {
            kind: 'concept',
            question: 'A query shows heavy spill to remote storage. What is happening and what are the real fixes?',
            answer: 'The query cannot hold its intermediate state in the warehouse memory, so it spills to local/remote disk — a large latency and cost penalty. Real fixes in order: reshape the query (unbounded ORDER BY per row, huge COUNT(DISTINCT), cartesian joins are the usual causes), increase parallelism via more partitions/reduce per-partition volume, and only then resize the warehouse. Spill is a symptom, not a capacity quota to fill.',
            explanation: 'Symptom-to-cause reasoning.',
            testing: 'Do they fix shape or reflexively size up.',
            commonWrong: 'Going straight to a bigger warehouse.',
          },
          {
            kind: 'scenario',
            question: 'A dashboard is "fast" but the warehouse bill doubled after you added the MV. What went wrong and the fix?',
            answer: 'The MV is probably refreshing far more often than needed, on a volatile base, or the dashboard query does not match the MV (so full refreshes do real work while reads still scan the base). Fix: reduce refresh frequency or use a staleness-tolerant MV (MAX_STALENESS), verify the optimiser is rewriting to it (check the plan/explain), and narrow the MV to a true hot subset.',
            explanation: 'Cost-transfer diagnosis.',
            testing: 'Do they measure total MV cost, not query latency.',
            commonWrong: 'Deleting the MV without diagnosing the refresh pattern.',
          },
          {
            kind: 'scenario',
            question: 'BI queries and nightly ETL fight for resources on Synapse/Snowflake. Options at each engine?',
            answer: 'Snowflake: isolate the workloads in separate virtual warehouses (small/long-running for ETL, small/bursty for BI) — the concurrency problem is solved by parallel warehouses, and auto-suspend controls cost. Synapse: workload management/queues with memory and concurrency cap classes on the dedicated pool, or separate pools. Redshift: WLM queues + concurrency scaling. The pattern is the same: isolate, cap, and monitor per-workload cost.',
            explanation: 'Cross-engine concurrency knowledge.',
            testing: 'Do they know each engines\' mechanism.',
            commonWrong: 'Describing generic WLM only, or not knowing Snowflake\'s warehouse model.',
          },
          {
            kind: 'followup',
            question: 'Why can COUNT(DISTINCT) on 500M rows be so expensive, and what do you do?',
            answer: 'It requires an exact dedupe: shuffle/hash every distinct value across the cluster. On Snowflake it is a multi-shuffle aggregate; on BigQuery an exact distinct count is a full pass. Fixes in preference order: precompute at the gold layer (a dbt model), use engine-native approximations (APPROX_COUNT_DISTINCT / HLL) when the business allows the accuracy contract, or build a bitmap/HLL aggregate table updated incrementally.',
            explanation: 'Concrete cost-engineering on a common pattern.',
            testing: 'Realistic tuning with an accuracy trade-off.',
          commonWrong: 'Treating approximation as "wrong" without checking the business-tolerance contract.',
          },
        ],
        sources: [
          { label: 'Snowflake materialized views', url: 'https://docs.snowflake.com/en/user-guide/views-materialized' },
          { label: 'BigQuery materialized views', url: 'https://cloud.google.com/bigquery/docs/materialized-views-intro' },
          { label: 'Redshift materialized views', url: 'https://docs.aws.amazon.com/redshift/latest/dg/materialized-view-overview.html' },
        ],
      },
      {
        id: 'data-warehouse-cost-ops',
        title: 'Concurrency, Workload Isolation & Cost Control',
        priority: 'good',
        minutes: 12,
        summary:
          'Modern warehouses separate compute so workloads don’t queue behind each other — the operational skill is sizing, isolating, autosuspending, and measuring cost per workload.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Compute isolation is giving each team their own set of kitchen stoves (Snowflake virtual warehouse) instead of everyone queuing for the one oven (Redshift/Synapse sized cluster). Autosuspend is switching off the stove when nobody cooks.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'Isolation mechanisms per engine',
                text: 'Snowflake: independent virtual warehouses per workload/team, per-second billing, auto-suspend/resume. BigQuery: slot reservations split into assignments per project/folder, or on-demand with per-query cost caps. Redshift: WLM queues with memory/concurrency slices, plus Concurrency Scaling clusters on demand; RA3 for managed storage. Synapse: workload management with resource classes on dedicated SQL pools.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '💰 Cost-control tree',
                    note: 'Every modern warehouse cost question resolves into storage vs compute vs retention.',
                    children: [
                      { name: 'Storage cost', note: 'Compressed columnar at object-store prices; mostly flat. Driven by retention of historical snapshots (time travel) and cold partitions.',
                        children: [
                          { name: 'Time-travel retention', note: 'Snowflake: DATA_RETENTION_TIME_IN_DAYS; Delta/Iceberg: snapshot expiry + VACUUM. Tuning this is the single biggest cheap storage win.' },
                          { name: 'Cold tiering', note: 'External tables over object storage for rarely-queried history, or archive classes for snapshots.' },
                        ] },
                      { name: 'Compute cost', note: 'The dominant warehouse bill, and the one you can control.',
                        children: [
                          { name: 'Sizing & autosuspend', note: 'Autosuspend at 60s, autoscale where available. Per-second billing means an idle-but-running warehouse is pure waste.' },
                          { name: 'Workload isolation', note: 'Separate warehouses/queues per workload prevents a heavy ETL from starving dashboards — and prevents dashboards from triggering a full-clause warehouse scaling.' },
                          { name: 'Pruning / MVs', note: 'The only lever that reduces bytes scanned rather than paying for the scan faster.' },
                        ] },
                      { name: 'Governance', note: 'Tagging cost by team/workload, cost-per-query dashboards, and a monthly review — without attribution, optimisation never happens.' },
                    ],
                  },
                },
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Snowflake cost-attribution basics',
                code: `-- Per-warehouse usage yesterday (from ACCOUNT_USAGE)
SELECT
  warehouse_name,
  SUM(CREDITS_USED) AS credits
FROM SNOWFLAKE.ACCOUNT_USAGE.WAREHOUSE_METERING_HISTORY
WHERE usage_date >= CURRENT_DATE() - 2
GROUP BY 1
ORDER BY 2 DESC;

-- Per-query cost attribution via tag + query history
SELECT
  q.user_name, q.warehouse_name, q.total_elapsed_time,
  q.query_tag, q.credits_used_cloud_services
FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY q
WHERE q.start_time >= CURRENT_DATE() - 1
  AND q.execution_status = 'SUCCESS'
ORDER BY q.total_elapsed_time DESC
LIMIT 20;`,
              },
              {
                type: 'qa',
                question: 'What is the single biggest warehouse cost lever?',
                answer: 'Pruning plus workload sizing — i.e. scan less data, and run compute only when needed. Everything else is second order.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Designing and operating for cost',
            blocks: [
              {
                type: 'steps',
                title: 'A cost-control playbook',
                steps: [
                  { title: 'Attribute cost', detail: 'Per warehouse / per workload tags + a cost dashboard. Without attribution, no governance is possible and optimisation is guesswork.' },
                  { title: 'Isolate workloads', detail: 'One warehouse/queue per workload class (ETL heavy, BI bursts, ad-hoc exploration). This is a stability feature as much as a cost feature.' },
                  { title: 'Right-size + autosuspend', detail: 'Start small; measure the query profile, not the wait; autosuspend at 60s; autoscale only for concurrency, not for a single slow query.' },
                  { title: 'Prune aggressively', detail: 'Partition/cluster hot tables so the hot queries scan less; monitor bytes scanned per query as a KPI.' },
                  { title: 'Review retention', detail: 'Time-travel/backup/old-snapshot retention is a recurring storage bill — tune to real recovery needs, not the max value.' },
                ],
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which lever?',
                  options: ['Separate warehouses', 'Autosuspend & sizing', 'Pruning / MVs', 'Retention tuning'],
                  scenarios: [
                    { scenario: 'The BI virtual warehouse is running 24/7 at S, with only 3 hours of actual queries per day.', correct: 1, explanation: 'Per-second billing with autosuspend means an idle warehouse is pure waste. Enable autosuspend at 60s (and auto-resume), saving 21 idle hours per day.', wrong: { 2: 'Pruning reduces per-query cost but not the 24/7 idle billing.', 0: 'Isolation is a stability change, not a fix for idle compute.', 3: 'Storage is unrelated to idle warehouse billing.' } },
                    { scenario: 'Analysts and the nightly ETL queue behind each other on one warehouse; both lag.', correct: 0, explanation: 'Isolate: a separate BI warehouse means the 30-minute ETL window no longer blocks ad-hoc queries — concurrency is solved by parallel warehouses, not by resizing one.', wrong: { 1: 'Autosuspend does not fix contention while workloads overlap.', 2: 'Pruning reduces per-query cost but the contention itself stays.', 3: 'Retention is storage, unrelated to compute contention.' } },
                    { scenario: 'Storage is growing 10% per month while compute is flat; nobody knows where data is coming from.', correct: 3, explanation: 'Retention and snapshot growth: time-travel retention, old bronze copies, and never-purged bronze/silver staging drive steady growth. Audit retention and tier/archive cold partitions.', wrong: { 0: 'Isolation is a compute-structure change, not storage.', 1: 'Idle compute is unrelated to a storage growth problem.', 2: 'Pruning saves scan cost, not stored bytes.' } },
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
                text: 'A typical mature setup: 3–5 virtual warehouses (etl-heavy M, bi-small S, ad-hoc S, feature-pipeline M, ml-training temporarily L), all with autosuspend at 60s, per-warehouse tags for cost attribution, a monthly cost review, and a KPI on bytes scanned per hot query. The cost dashboard is a first-class deliverable, not an afterthought — without it, every warehouse bill story ends in "we don\'t know where it went".',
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
                  'Virtual warehouse / SQL pool: the compute unit you size and pay for.',
                  'Autosuspend / auto-resume: spin down idle compute to avoid per-second waste.',
                  'WLM / workload management: Redshift/Synapse queues for concurrency slicing.',
                  'Concurrency scaling (Redshift): on-demand cluster bursts.',
                  'Slot reservation (BigQuery): committed capacity vs on-demand pricing.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Cost has roughly two components to manage: compute (dominant) and storage/retention.',
          'Isolation (separate warehouses/queues) is as much a stability tool as a cost tool.',
          'Autosuspend is the single biggest cheap win on a per-second billing model.',
          'Pruning and MVs are the only levers that reduce bytes scanned; sizing just pays faster.',
          'Attribution (tagging cost per workload) turns warehouse optimisation from folklore into engineering.',
        ],
        terminology: [
          { term: 'Virtual warehouse', def: 'Ephemeral Snowflake compute unit billed per second' },
          { term: 'Autosuspend', def: 'Idle-time shutdown of warehouse compute' },
          { term: 'WLM queue', def: 'Redshift/Synapse workload-management resource slice' },
          { term: 'Slot reservation', def: 'BigQuery committed capacity' },
          { term: 'Bytes scanned', def: 'The KPI that pruning and MVs directly reduce' },
        ],
        mentalModel: 'Three kitchens, each with a stove you turn off when not cooking — the bill follows the flame.',
        thirtySecondAnswer:
          'Cost control splits into compute and storage. Compute is the dominant bill: isolate workloads in separate warehouses/queues (Snowflake virtual warehouses, Synapse WLM, Redshift WLM + concurrency scaling), size conservatively and autosuspend aggressively (per-second billing punishes idle warehouses), and then reduce bytes scanned through partitioning, clustering and MVs — the only levers that reduce cost rather than paying faster. Storage is retention: tune time-travel and snapshot retention to real recovery needs and tier cold history. Attribution via tags and a cost dashboard is what makes all of this engineering rather than folklore.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is compute isolation a stability feature and not just a cost feature?',
            answer: 'Because one workload can exhaust or scale up the whole cluster and starve others — a heavy ETL job can make dashboards stall or trigger automatic cluster scaling you pay for. Isolation (separate warehouses/queues) bounds blast radius: each workload has its own capacity, its own autosuspend, and its own cost line, so failures and overruns are contained and diagnosable.',
            explanation: 'The stability framing.',
            testing: 'Do they see contention as a reliability problem.',
            commonWrong: 'Treating isolation purely as a cost optimisation.',
          },
          {
            kind: 'concept',
            question: 'When would you choose on-demand (per-TB-scanned) vs capacity slots in BigQuery?',
            answer: 'On-demand suits variable, exploratory workloads where per-query columnar pruning keeps scans small and concurrency is modest — you pay for what you use. Capacity slots suit predictable, high-concurrency workloads (large BI estates) where reserved capacity is cheaper than the on-demand bill and provides stable performance. Cost model follows query volume and pruning quality, not preference.',
            explanation: 'Economic modelling.',
            testing: 'Do they model the cost, not just know the pricing tiers.',
            commonWrong: 'Picking one "modern" answer without tying it to workload shape.',
          },
          {
            kind: 'concept',
            question: 'How do you decide warehouse size (XS vs 6XL) for an ETL job?',
            answer: 'Measure, don\'t guess: run the job at a size that fits memory for the largest stage, look at the query profile, and only size up when the profile shows memory/skew-driven wall-clock inefficiency (spill, per-node contention) — not when the job is just "slow". On Snowflake, an XL running for 20 minutes may cost less than an S running for 2 hours; the metric is credits, not wall-clock.',
            explanation: 'The sizing intuition.',
            testing: 'Do they compute cost rather than follow size folklore.',
            commonWrong: 'Sizing up reflexively because the job is slow.',
          },
          {
            kind: 'scenario',
            question: 'The warehouse bill grew 40% after a new dashboard launch. Walk through your investigation.',
            answer: 'Attribute first: which warehouse/workload shows the growth, and which queries (Snowflake ACCOUNT_USAGE, BigQuery Information Schema or Redshift SYS_QUERY_HISTORY). Then inspect those queries in the profile — bytes scanned, join strategy, spill. Typical culprits: a dashboard scanning full unpartitioned facts, repeated distinct counts on large text, or a dashboard trigger loop. The fix is pruning/MVs on those exact hot queries, plus a cost cap/tag going forward.',
            explanation: 'Attribution-first debugging.',
            testing: 'Structured investigation.',
            commonWrong: 'Reactive decisions like downsizing the warehouse.',
          },
          {
            kind: 'scenario',
            question: 'Snowflake: BI workloads and ad-hoc analyst queries share one warehouse and keep hitting concurrency limits. Options?',
            answer: 'Split them into separate virtual warehouses (analyst S, BI S) — concurrency is solved by parallel warehouses. Additionally: monitor concurrency per warehouse (load %), and consider multi-cluster warehouse autoscaling for bursty BI. Each warehouse autosuspends independently so idle cost stays controlled. Also review whether slow queries are the cause — a long scan on one warehouse is often actually a pruning/MV problem, not a concurrency one.',
            explanation: 'Snowflake-specific concurrency knowledge.',
            testing: 'Have they operated Snowflake.',
            commonWrong: 'Only resizing the warehouse bigger, which raises cost without solving contention.',
          },
          {
            kind: 'followup',
            question: 'How do you prevent ad-hoc users from creating surprise cost spikes (the "one analyst ran a 6XL for 4 hours" story)?',
            answer: 'Governance: separate ad-hoc warehouse with a small size and autosuspend (they use it briefly); per-user cost tags and alerting on unusual spend; a warehouse-level query timeout for exploratory work; and a documented process for requesting a larger warehouse for genuine heavy jobs. Governance plus a cost dashboard, not a ban — banning drives work into private spreadsheets.',
            explanation: 'Governance design.',
            testing: 'Do they think about people as well as data.',
            commonWrong: 'Hard restrictions that push work out of governed systems.',
          },
        ],
        sources: [
          { label: 'Snowflake virtual warehouses', url: 'https://docs.snowflake.com/en/user-guide/warehouses-overview' },
          { label: 'Redshift workload management', url: 'https://docs.aws.amazon.com/redshift/latest/dg/cm-c-wlm-queues.html' },
          { label: 'Synapse workload management', url: 'https://learn.microsoft.com/en-us/azure/synapse-analytics/sql-data-warehouse/sql-data-warehouse-workload-management' },
        ],
      },
    ],
  },
  {
    id: 'data-m8',
    title: 'Orchestration (Airflow)',
    blurb: 'DAGs, tasks, scheduling, retries, backfill, sensors vs operators, and Airflow 2.x machinery — Datasets, Deferrable operators, Dynamic Task Mapping.',
    lessons: [

      {
        id: 'data-airflow-core',
        title: 'Airflow: DAGs, Tasks & Scheduling',
        priority: 'good',
        minutes: 13,
        summary:
          'Airflow is a scheduler of small orchestration tasks, not a data processor — DAGs describe dependencies, scheduled runs have a logical date, and each task is retried and monitored by the scheduler.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Airflow is the shift manager, not the kitchen. It decides which dishes get cooked in which order, hands tickets to cooks (Spark jobs, SQL, API calls), retries burnt ones, and shouts when someone is late. It does not cook the food — and it is not a good cook.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Scheduler tick', packet: 'logical_date', narration: 'DAG turn due', detail: 'Airflow creates a DagRun with a logical (execution) date per interval; the scheduler decides which runs are due.' },
                    { node: 'Task resolution', packet: 'task instances', narration: 'DagRun expands into tasks', detail: 'Each task instance gets a specific logical_date; state per task is tracked in the metadata DB.' },
                    { node: 'Executor dispatch', packet: 'task to worker', narration: 'Task sent for execution', detail: 'The executor (Celery/Kubernetes/Local) places a task on a worker; the worker calls your callable/operator.' },
                    { node: 'Task runs', packet: 'operator.execute()', narration: 'Actual work happens', detail: 'This is where Spark submit / SQL / bash / API call happens — Airflow itself does no data processing.' },
                    { node: 'State & retry', packet: 'success/failure', narration: 'State update, retry if needed', detail: 'Failure schedules a retry per retries/retry_delay; XComs pass small metadata, not data.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Airflow is not for streaming or per-event data — it is for scheduled batch orchestration with dependencies and retries. For streaming use Flink/Kafka Streams; for event-driven triggers use Airflow Deferrable operators / event-driven schedulers or a message-driven system. Airflow can coexist: a DAG might trigger on a sensor (file arrival) or watch for a Delta table snapshot.',
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'A realistic DAG with incremental task + sensor + retries',
                code: `from airflow import DAG
from airflow.providers.amazon.aws.sensors.s3 import S3KeySensor
from airflow.providers.apache.spark.operators.spark_submit import SparkSubmitOperator
from datetime import datetime, timedelta

default_args = {
    "owner": "data-eng",
    "retries": 3,
    "retry_delay": timedelta(minutes=5),
    "retry_exponential_backoff": True,
    "execution_timeout": timedelta(hours=1),
}

with DAG(
    dag_id="orders_daily_silver",
    schedule="0 6 * * *",                    # 6am daily
    start_date=datetime(2024, 5, 1),
    catchup=True,                            # backfill missed runs
    max_active_runs=1,                       # serialize; no watermark races
    default_args=default_args,
    tags=["orders", "silver"],
) as dag:

    wait_for_raw = S3KeySensor(
        task_id="wait_for_raw",
        bucket_key="s3://lake/bronze/orders/dt={{ ds }}/_SUCCESS",
        wildcard_match=False,
        timeout=3600, poke_interval=60,
    )

    spark_silver = SparkSubmitOperator(
        task_id="build_silver",
        application="/opt/airflow/dags/jobs/build_silver_orders.py",
        conf={"spark.sql.shuffle.partitions": "200"},
        application_args=["--run-date", "{{ ds }}"],
    )

    wait_for_raw >> spark_silver`,
              },
            ],
          },
          {
            id: 'internals',
            title: 'Scheduling, catchup and sensors',
            blocks: [
              {
                type: 'steps',
                title: 'How a scheduled run is created',
                steps: [
                  { title: 'Schedule + start_date decide', detail: 'A DAG with schedule="0 6 * * *" starting 2024-05-01 creates a run for each interval from start_date onward; the run\'s logical_date is the interval START (a common confusion: `{{ ds }}` is the interval date, not "now").' },
                  { title: 'data_interval_start / end', detail: 'Template variables expose the interval bounds so each run knows exactly which window of data to process — the key to idempotency and backfills.' },
                  { title: 'Catchup', detail: 'catchup=True runs every missed interval since start_date (in sequence). Useful for initial loads and gaps; dangerous if a DAG is paused for weeks (a thundering herd).' },
                  { title: 'Sensors', detail: 'Wait for an external condition (file exists, table updated, API ready) before proceeding. Deferrable sensors release the worker slot — important at scale.' },
                  { title: 'Task vs operator', detail: 'An operator is a template for a kind of task (Spark, SQL, Bash); a task is an instantiated operator within a DAG. Sensors inherit from operators — they are a specific kind that pokes and waits.' },
                ],
              },
              {
                type: 'qa',
                question: 'What is the difference between an operator and a sensor?',
                answer: 'An operator does a unit of work (submit a Spark job, run SQL). A sensor waits for an external condition to be true (file arrived, table updated, task completed elsewhere) and then succeeds; it does no work itself. Deferrable sensors release the worker slot while waiting.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Airflow design choice',
                  options: ['Operator', 'Sensor', 'Deferrable sensor', 'Triggerer + ExternalTaskSensor'],
                  scenarios: [
                    { scenario: 'Run a Spark job every 6am over yesterday’s data.', correct: 0, explanation: 'SparkSubmitOperator with a template `{{ ds - macros.timedelta(days=1) }}` or data_interval_start is the standard scheduled-batch pattern.', wrong: { 1: 'A sensor is for waiting on something, not doing work.', 2: 'Deferrable only matters if the operator itself has to poll/wait.', 3: 'Cross-DAG coordination, not needed for a single scheduled job.' } },
                    { scenario: 'Upstream team drops a Parquet file sometime between 6am and 10am; your job should start as soon as it appears.', correct: 2, explanation: 'A deferrable sensor (or a sensor on the file) polls/releases the worker slot efficiently — it is the right pattern for "wait for external state".', wrong: { 0: 'An operator does not wait; it would fail or need re-scheduling logic.', 1: 'A plain sensor works but holds a worker slot — deferrable is the correct production answer.', 3: 'ExternalTaskSensor is for coordinating with another DAG, not for file arrival.' } },
                    { scenario: 'Your DAG depends on a task in another DAG completing (e.g. bronze load before silver).', correct: 3, explanation: 'ExternalTaskSensor (or Datasets in Airflow 2.4+) waits for another DAG’s task state with a matching logical date, tying cross-DAG dependencies into the schedule.', wrong: { 1: 'A file/table sensor is an indirect proxy; it does not know DAG state directly.', 2: 'Deferrable only changes how the sensor consumes resources, not what it detects.', 0: 'An operator cannot wait on another DAG.' } },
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
                text: 'Real DAG standards: one DAG per logical pipeline (not one task per table unless dependencies demand it), templates with data_interval_start for idempotent incremental loads, max_active_runs=1 on stateful pipelines to avoid watermark races, retries with exponential backoff, deferrable sensors for file/table waits, and a dbt Airflow provider for the SQL modelling DAGs. Datasets (2.4+) for cross-DAG dependencies instead of ExternalTaskSensor where possible.',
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
                  'DAG: directed acyclic graph of tasks with dependencies.',
                  'DagRun & logical_date: one run per schedule interval; logical_date is the interval start.',
                  'data_interval_start/end: template variables giving the run’s window.',
                  'Operator: template for a kind of task; Sensor: operator that waits for a condition.',
                  'Deferrable operator / Triggerer: async sensor, releases worker slots.',
                  'XCom: small metadata passed between tasks, not a data bus.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Airflow orchestrates, it does not process data — the workers call your Spark/SQL/API tasks.',
          'Every run has a logical_date and data_interval; `{{ ds }}` is the interval, not "now".',
          'catchup=True is the mechanism (and hazard) behind backfills.',
          'Sensors wait for external conditions; deferrable sensors free worker slots.',
          'max_active_runs=1 on stateful pipelines prevents watermark races; Datasets (2.4+) replace ExternalTaskSensor for cross-DAG deps.',
        ],
        terminology: [
          { term: 'DAG', def: 'Directed acyclic graph defining task dependencies' },
          { term: 'logical_date', def: 'The schedule interval this run represents' },
          { term: 'Operator', def: 'Template for a type of task' },
          { term: 'Sensor', def: 'Operator that polls for an external condition' },
          { term: 'Deferrable', def: 'Async sensor/execution pattern releasing worker slots via Triggerer' },
          { term: 'Datasets', def: 'Airflow 2.4+ mechanism for cross-DAG data dependencies' },
        ],
        mentalModel: 'Airflow is the shift manager, not the kitchen — it sequences, retries and alerts, but never cooks.',
        thirtySecondAnswer:
          'Airflow is a scheduler for batch orchestration: a DAG declares task dependencies, each schedule interval creates a DagRun with a logical_date, and every task instance has state, retries and an executor (Celery/Kubernetes) placing it on a worker. Tasks call operators — SparkSubmit, SQL, sensors, hooks — and Airflow itself does no data processing. Key mechanics: data_interval_start for idempotent incremental loads, catchup=True for backfills, max_active_runs=1 on stateful pipelines to avoid watermark races, deferrable sensors to free worker slots while waiting on external events, and Datasets (2.4+) for cross-DAG dependencies. For streaming or event-triggered workloads, Airflow is the wrong tool.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain data_interval_start vs execution_date / logical_date and why the distinction matters.',
            answer: 'They refer to the same interval start, but Airflow 2 renamed and clarified the terminology to make it unambiguous: a DagRun represents a schedule interval, and data_interval_start/end tell the task which window of data it should process. Confusing this with "now" is how people write non-idempotent jobs. In Airflow 2 they are the same underlying interval; the API rename is for clarity, and the interval is what your task args should use.',
            explanation: 'Precision on the scheduling primitive.',
            testing: 'Do they know the run semantics.',
            commonWrong: 'Treating execution_date as "now" or as "the data day".',
          },
          {
            kind: 'concept',
            question: 'What is the catchup parameter really doing, and when would you turn it off?',
            answer: 'catchup=True makes the scheduler create DagRuns for every missed interval since start_date, in order — the mechanism behind backfills. You turn it off for pipelines where historical runs are meaningless (e.g. a data-quality audit, or a dashboard freshness DAG) or when a restart after a long pause would overwhelm downstream systems with a burst.',
            explanation: 'Real scheduling reasoning.',
            testing: 'Do they know the operational consequences.',
            commonWrong: 'Not knowing the parameter exists, or thinking it is purely a "retry" flag.',
          },
          {
            kind: 'concept',
            question: 'Why is Airflow (in its normal architecture) wrong for streaming and per-event pipelines?',
            answer: 'Airflow is a scheduler of DAGs at interval granularity, with tasks as processes on workers — polling-based, not event-driven. A Kafka stream does not map to "one task per minute". Streaming pipelines need engines with continuous execution (Flink, Spark Structured Streaming, Kafka Streams). Airflow only helps in a streaming estate to schedule batch jobs, monitor freshness, or trigger periodic batch re-processings.',
            explanation: 'Architecture fit.',
            testing: 'Do they know the boundary of the tool.',
            commonWrong: 'Trying to implement streaming in Airflow using sensors or "run every 30 seconds".',
          },
          {
            kind: 'scenario',
            question: 'Your DAG has a task that fails at 6am with "sensor timeout after 60 min" on a file that usually arrives by 7am. Diagnose.',
            answer: 'The sensor is likely timing out because the file timestamp/regex does not match (a producer-side change or a timezone offset — the file may exist but with a different pattern). Check the exact bucket_key the sensor used, whether `wildcard_match` needs enabling, and whether the producer is late vs absent. Move the sensor to a longer timeout + shorter poke interval, or better use a deferrable sensor and alert when it is late rather than failing the DAG at the wrong point.',
            explanation: 'Real sensor debugging.',
            testing: 'Practical debugging of a common pattern.',
            commonWrong: 'Blindly increasing retries without checking the path pattern or timezone.',
          },
          {
            kind: 'scenario',
            question: 'A paused DAG was restarted after 3 weeks; it is now running 21 catchup runs in parallel and hammering downstream. How do you make it stop, and how do you prevent this?',
            answer: 'Stop the DAG, set max_active_runs=1 on the DAG definition (the immediate fix — it will run one at a time), then decide: let it catch up, or clear the backlog and start fresh from a recent date. Prevent by: max_active_runs=1 by default for stateful DAGs, or set dagrun_timeout/concurrency limits, and monitor for long-paused DAGs.',
            explanation: 'Operational safety knowledge.',
            testing: 'Have you actually encountered this.',
            commonWrong: 'Letting it run and hoping, or deleting runs ad-hoc without understanding.',
          },
          {
            kind: 'followup',
            question: 'How do Spark, dbt and Airflow divvy up responsibilities in a modern stack?',
            answer: 'Airflow is the orchestrator and scheduler; dbt is the transform layer (SQL models with tests and docs, in the warehouse); Spark is the heavy-distribution compute engine (large-scale ETL, streaming, ML pipelines). A common stack: Airflow triggers dbt runs in Snowflake for silver/gold, and separate SparkSubmit tasks for heavy bronze ingestion or ML training — each tool does what it is good at.',
            explanation: 'Tool-boundary clarity in a real stack.',
            testing: 'Whether they can reason about tool responsibilities.',
            commonWrong: 'Trying to do SQL modelling in Airflow tasks, or orchestrating Spark with dbt.',
          },
        ],
        sources: [
          { label: 'Apache Airflow docs', url: 'https://airflow.apache.org/docs/apache-airflow/stable/' },
          { label: 'Airflow best practices', url: 'https://airflow.apache.org/docs/apache-airflow/stable/best-practices.html' },
        ],
      },
      {
        id: 'data-airflow-retries',
        title: 'Retries, Backfill & Cross-DAG Dependencies',
        priority: 'good',
        minutes: 12,
        summary:
          'Airflow’s orchestration value is the machinery around tasks: exponential retries, backfill from a schedule, cross-DAG coordination via Datasets, and dynamic task mapping for fan-out — each with its own pitfalls.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Airflow is a project manager who: tells you where to redo work (retries, backfill), keeps a shared whiteboard of which artefacts exist (Datasets), and writes tickets for whoever actually does the cooking (workers) — never doing the cooking itself.',
              },
              {
                type: 'code',
                lang: 'yaml',
                caption: 'Airflow retry policy in practice (default_args)',
                code: `default_args:
  owner: data-eng
  retries: 3
  retry_delay: td(seconds=300)   # first retry after 5 min
  retry_exponential_backoff: true  # then 10m, 20m, ...
  max_retry_delay: td(hours=2)
  execution_timeout: td(hours=1)  # hard kill for a hung task
with DAG(
  dag_id="orders_silver",
  schedule="0 6 * * *",
  catchup=True,                  # backfill missed runs
  max_active_runs=1,             # serialize to protect watermarks
  default_args=default_args,
) as dag:
  ...`,
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Airflow’s orchestration value is the machinery around tasks: deterministic logical dates, retries with backoff, catchup, and cross-DAG data dependencies via Datasets (Airflow 2.4+). Most real Airflow bugs are about these knobs, not about the tasks themselves.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Scheduled DagRun', packet: 'logical_date', narration: 'Airflow creates a run', detail: 'One DagRun per interval since schedule; catchup=True fills missed intervals in order.' },
                    { node: 'Task failure', packet: 'retry_delay + backoff', narration: 'Scheduler retries', detail: 'Retries happen via the scheduler, not the task process — a hung task is killed at execution_timeout and re-queued.' },
                    { node: 'Dataset produced', packet: 'Dataset event', narration: 'Producer publishes', detail: 'A task that finishes emits a Dataset (e.g. s3://lake/silver/orders/dt=...). This is a producer-side declaration, not a file-watch.' },
                    { node: 'Consumer DAG triggers', packet: 'schedule=[Dataset]', narration: 'Run scheduled by data', detail: 'Any DAG whose schedule includes the Dataset is triggered — data-flow over cron, the Airflow 2.4+ idiomatic pattern.' },
                    { node: 'Downstream tasks', packet: 'consume with own args', narration: 'Normal execution', detail: 'The consumer DAG’s tasks run as normal, using their own data interval.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Backfill, cross-DAG, fan-out',
            blocks: [
              {
                type: 'steps',
                title: 'Backfill without surprises',
                steps: [
                  { title: 'Set catchup from day one', detail: 'Airflow backfills by catching up missed intervals from start_date when the DAG is unpaused — set catchup=True explicitly on data-transform DAGs so the intent is visible.' },
                  { title: 'Blast radius', detail: 'A catchup on a stale DAG can create 30+ concurrent runs. Protect stateful pipelines with max_active_runs=1, and set dagrun_timeout.' },
                  { title: 'Use task-level idempotency', detail: 'Backfill is safe only if each task is idempotent per interval (see the Retries lesson). A non-idempotent MERGE is a backfill bug waiting to happen.' },
                  { title: 'Backfill a historical window deliberately', detail: 'For a one-off re-run of a specific date range, use the CLI/API (e.g. airflow dags backfill -s START -e END) rather than unpausing and letting the scheduler do it ad-hoc.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Dynamic Task Mapping (Airflow 2.3+): fan-out per partition, then rejoin',
                code: `from airflow.decorators import task, dag
from datetime import datetime

@task
def list_partitions() -> list[str]:
    # e.g. discover daily partitions to process
    return ["2024-05-10", "2024-05-11", "2024-05-12"]

@task
def process_partition(dt: str) -> dict:
    return {"dt": dt, "rows": spark_job_rows(dt)}

@task
def publish(results: list[dict]) -> int:
    total = sum(r["rows"] for r in results)
    return total

with dag(dag_id="spark_partition_fanout", schedule=None, start_date=datetime(2024,5,1)):
    dts = list_partitions()
    results = process_partition.expand(dt=dts)   # N parallel mapped tasks
    publish(results)                             # joins after all mapped tasks`,
              },
              {
                type: 'qa',
                question: 'Datasets vs ExternalTaskSensor — when do you pick each?',
                answer: 'Datasets: data-triggered (artefact-driven) dependencies, the modern idiomatic pattern. ExternalTaskSensor: still useful for synchronisation on time-of-day (e.g. wait until the bronze DAG\'s 5am task has succeeded), especially when the upstream has no Dataset surface or when you need to wait on a specific task rather than produce an artefact.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Orchestration pattern',
                  options: ['Dataset-triggered DAG', 'ExternalTaskSensor', 'Dynamic Task Mapping', 'catchup + max_active_runs=1'],
                  scenarios: [
                    { scenario: 'Silver DAG should run whenever a bronze silver-ready Delta table snapshot appears, regardless of clock.', correct: 0, explanation: 'A Dataset produced by the bronze consumer triggers this DAG — data-triggered, not time-triggered. This is the Airflow 2.4+ idiomatic data dependency.', wrong: { 1: 'A sensor is a polling workaround, not the modern data-Driven pattern.', 2: 'Fan-out is orthogonal to the trigger.', 3: 'Catchup governs missed schedule runs, not data triggers.' } },
                    { scenario: 'An ops DAG must know that bronze at 6am has succeeded before it runs a cleanup job.', correct: 1, explanation: 'ExternalTaskSensor (or a Datasets alternative if you have control) explicitly waits for the upstream task\'s state at a matching logical date.', wrong: { 0: 'Datasets are data-driven; this is a time/clock-aligned dependency.', 2: 'Fan-out is unrelated to cross-DAG synchronisation.', 3: 'Catchup is about missing history, not cross-DAG dependencies.' } },
                    { scenario: 'One parent task produces 200 chunk IDs, each chunk gets processed in parallel.', correct: 2, explanation: 'Dynamic Task Mapping (Airflow 2.3+) expands at runtime into N mapped task instances from a task\'s output — no DAG rewrite per chunk count.', wrong: { 0: 'A single-run DAG has no concept of dynamic fan-out.', 1: 'Sensors are waits, not fan-out mechanisms.', 3: 'Catchup schedules missed intervals; it does not map tasks.' } },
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
                text: 'Real standards: default_args centrally with retries=3 + exponential backoff; max_active_runs=1 on stateful pipelines; explicit catchup=True; Datasets for all silver→gold data dependencies (avoiding a zoo of ExternalTaskSensors); Dynamic Task Mapping for partition-level fan-out; and a per-DAG SLA/alerting setup so "DAG X was late" pages a human, rather than being discovered from a stale dashboard.',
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
                  'Catchup: scheduler runs missed intervals; a real backfill mechanism.',
                  'DagRun / logical_date: one run per interval, with the interval as its identity.',
                  'Dataset (Airflow 2.4+): data-driven trigger between DAGs.',
                  'Dynamic Task Mapping (Airflow 2.3+): runtime fan-out per input value.',
                  'SLA: Airflow deadline monitoring on a DagRun, independent of retries.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Retries are scheduler-driven and configurable per task with exponential backoff.',
          'Backfill = catchup from schedule; safe only with per-interval idempotency.',
          'Datasets (2.4+) are the idiomatic data-dependency mechanism; ExternalTaskSensor remains for time/clock-aligned sync.',
          'Dynamic Task Mapping gives runtime fan-out for partition-level parallelism.',
          'max_active_runs=1 + dagrun_timeout protects stateful pipelines from a backfill thundering herd.',
        ],
        terminology: [
          { term: 'Catchup', def: 'Scheduler re-running missed schedule intervals' },
          { term: 'Dataset', def: 'Airflow 2.4+ trigger artefact between DAGs' },
          { term: 'Dynamic Task Mapping', def: 'Runtime fan-out of a task per input item' },
          { term: 'SLA', def: 'Deadline-based monitoring on runs' },
          { term: 'ExternalTaskSensor', def: 'Cross-DAG dependency via task state polling' },
        ],
        mentalModel: 'Airflow is the shift manager: retries, backfills and hand-offs are what the manager does — never the cooking.',
        thirtySecondAnswer:
          'Airflow’s orchestration machinery: per-task retries with exponential backoff (scheduler-driven; execution_timeout as a hard kill for hung tasks), backfill via catchup=True which re-runs every missed interval and requires per-interval idempotency, and Datasets (Airflow 2.4+) as the idiomatic data-driven cross-DAG dependency. Dynamic Task Mapping gives runtime fan-out per input value — e.g. one mapped task per day-partition. Guardrails I always set: max_active_runs=1 on stateful pipelines (prevents watermark races during catchup), dagrun_timeout, and SLA/alerting on each DAG. A backfill should be a deliberate, bounded action, not an unpausing accident.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the precise semantic of catchup=True, and when would you turn it off?',
            answer: 'catchup=True schedules a DagRun for every missed interval between start_date and now, in order — the mechanism behind backfills. Turn it off for DAGs where a historical catch-up is meaningless (freshness-only dashboards, one-off monitoring) or where a restart after a long pause would overwhelm downstream with a burst of concurrent runs.',
            explanation: 'Mechanism + operational judgement.',
            testing: 'Do they have a reason behind the flag value.',
            commonWrong: 'Leaving catchup default and hoping.',
          },
          {
            kind: 'concept',
            question: 'What is Dynamic Task Mapping, and how does it differ from expanding tasks at DagRun-authoring time?',
            answer: 'Dynamic Task Mapping (Airflow 2.3+) expands a task at runtime into N mapped task instances based on another task’s output — no DAG rewrite per input count. It is the idiomatic fan-out for partition-level processing or per-file handling when the count is not known until the run.',
            explanation: 'Correct modern pattern identification.',
            testing: 'Do they know 2.x idioms.',
            commonWrong: 'Rewriting DAGs with N hardcoded tasks, or looping PythonOperator over a list at load time.',
          },
          {
            kind: 'concept',
            question: 'How does Airflow communicate small metadata between tasks, and what are its limits?',
            answer: 'XComs pass small values (task IDs, file paths, small records) between tasks, backed by the metadata DB (or a custom XCom backend). It is not a data bus: the actual data flows outside Airflow (storage, warehouse). Anything > 1MB or so in XComs is an anti-pattern — pass a reference, not the data.',
            explanation: 'Airflow’s data boundary.',
            testing: 'Do they know what Airflow does and does not do.',
            commonWrong: 'Passing large DataFrames through XComs.',
          },
          {
            kind: 'scenario',
            question: 'A DAG with 200 mapped tasks is failing at 150 for a transient API issue. What do you do?',
            answer: 'Let Airflow retry the mapped tasks with their own retries (they are independent instances). If retries exhaust, rerun from the failed mapped task using the TaskInstance retry (Airflow 2.x allows re-running mapped tasks in place) instead of re-running the whole DAG. Check the mapped task’s dependency (each mapped instance runs independently so a partial rerun is safe).',
            explanation: 'Modern 2.x mapped-task recovery.',
            testing: 'Do they know how mapped tasks can be recovered.',
            commonWrong: 'Re-running the whole DAG or starting from scratch.',
          },
          {
            kind: 'scenario',
            question: 'Two DAGs depend on the same upstream artefact; one must run the instant it appears, one needs a 30-minute delay. Design it.',
            answer: 'Both are Dataset-triggered on the same Dataset (each with its own schedule), and the delayed one adds a 30-minute wait (a Timer/DatasetTriggerDelay or a scheduled lag in the DAG) before downstream work — because dataset triggering is per-consumer-DAG, the two consumers can have different latencies without changing the producer.',
            explanation: 'Composable orchestration.',
            testing: 'Do they design dependencies cleanly.',
            commonWrong: 'Coupling them by timing logic in a single DAG or by a hacky sleep.',
          },
          {
            kind: 'followup',
            question: 'When is Airflow the wrong tool for orchestration, and what do you use instead?',
            answer: 'For streaming/continuous workloads (Flink, Kafka Streams), for event-driven microservice orchestration (a proper workflow engine like Temporal or Step Functions is a better fit), and for high-frequency sub-minute trigger patterns. Also for ML pipelines that need lineage/artifact tracking, MLflow/Kubeflow/Prefect/Dagster may fit better. Airflow is best for scheduled batch orchestration with a rich ecosystem of operators.',
            explanation: 'Tool-boundary judgement.',
            testing: 'Do they reach for the right tool.',
            commonWrong: 'Trying to do streaming or event-driven workflows in Airflow.',
          },
        ],
        sources: [
          { label: 'Airflow best practices', url: 'https://airflow.apache.org/docs/apache-airflow/stable/best-practices.html' },
          { label: 'Airflow Datasets', url: 'https://airflow.apache.org/docs/apache-airflow/stable/concepts/datasets.html' },
          { label: 'Dynamic Task Mapping', url: 'https://airflow.apache.org/docs/apache-airflow/stable/concepts/dynamic-task-mapping.html' },
        ],
      },
      {
        id: 'data-airflow-ops',
        title: 'Sensors, Deferrables & Testing DAGs',
        priority: 'good',
        minutes: 11,
        summary:
          'DAG code runs at deploy time, tasks run at schedule time — most classic Airflow bugs come from doing expensive or side-effecting work in top-level code. Sensing, deferrable operators, and testability are the operational craft.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Top-level DAG code is the map pinned on the wall: it is read every time the scheduler looks. Putting expensive calls there is like the wall map phoning the kitchen every 30 seconds — you pay for it on every scheduler tick, even when nothing runs.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Top-level code is parsed constantly',
                text: 'The scheduler parses DAG files every few seconds. Any top-level call to a database, S3 list, or expensive computation is re-executed on every parse — this is the #1 cause of Airflow scheduler death spirals. Keep top-level code declarative: operators, sensors, hooks instantiation only; move I/O into @task callables.',
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Bad vs good top-level code',
                code: `# BAD — every scheduler parse hits S3 and Postgres
if s3_key_exists("s3://lake/orders/"):
    df = get_big_data_from_postgres()   # 2GB at top level!
    ...build tasks from df...

# GOOD — declarative at top level; I/O in tasks
partitions = discover_partitions()      # cheap / cached / parameter-free
with DAG(...) as dag:
    wait = S3KeySensor(task_id="wait", ...)

    @task
    def load_data():
        client = get_postgres_hook()      # hook instantiated inside task
        return list_partitions()
`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Scheduler tick', packet: 'parse DAG file', narration: 'Top-level code runs', detail: 'Every few seconds; cheap and side-effect-free only if you kept it declarative.' },
                    { node: 'Plain sensor', packet: 'poke loop', narration: 'Worker slot held while waiting', detail: 'A classic sensor occupies a worker slot and polls every poke_interval — at scale, hundreds of these starve the worker pool.' },
                    { node: 'Deferrable sensor', packet: 'async trigger', narration: 'Frees the worker', detail: 'The Triggerer process polls on your behalf and resumes the task when the condition fires; only sensible for I/O-bound waits.' },
                    { node: 'Task executes', packet: 'real work', narration: 'I/O and compute here', detail: 'Hooks, connections and secrets resolve inside the task context, not at parse time.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Sensing patterns and testability',
            blocks: [
              {
                type: 'steps',
                title: 'Sensor design in production',
                steps: [
                  { title: 'Prefer event-driven over file-poking', detail: 'Datasets (artifact-driven triggers), Kafka-based triggers or a webhook that advances a state — polling for a file is a symptom of missing event infrastructure, and becomes a stability cost at scale.' },
                  { title: 'Deferrable for long waits', detail: 'timeout in minutes + poke_interval tuned; deferrable=True frees the worker while the Triggerer polls. Use for waits longer than ~1 minute.' },
                  { title: 'Bound waits explicitly', detail: 'timeout (fail loudly) and mode reschedule so a sensor that waits is visible in the UI and does not block forever.' },
                  { title: 'Sensors are tasks too', detail: 'They get retries and SLAs like any operator; a sensor failing is often the earliest signal the upstream broke — make the alert useful (mention the file/pattern, not just "sensor timed out").' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Testing a DAG: parse, structure, and task-level unit tests',
                code: `# DAG integrity test (pytest)
from airflow.models import DagBag

def test_no_import_errors():
    dag_bag = DagBag(include_examples=False)
    assert not dag_bag.import_errors, dag_bag.import_errors

def test_dag_structure():
    dag_bag = DagBag(include_examples=False)
    dag = dag_bag.get_dag("orders_daily_silver")
    assert dag is not None
    assert dag.task_ids == ["wait_for_raw", "build_silver"]
    assert dag.dependencies()["wait_for_raw"] == {"build_silver"}

# Task-level unit test — call the task callable directly, no scheduler
def test_sessionise_gap_rule():
    assert sessionise_gap(prev_ts, event_ts=prev_ts + timedelta(minutes=29)) == 0
    assert sessionise_gap(prev_ts, event_ts=prev_ts + timedelta(minutes=31)) == 1`,
              },
              {
                type: 'qa',
                question: 'What is the difference between mode="poke" and mode="reschedule" for a sensor?',
                answer: 'poke holds a worker slot and continuously polls (fine for short waits); reschedule releases the worker between pokes and is re-queued by the scheduler (better for long waits). Deferrable sensors combine polling efficiency with slot release via the Triggerer.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which pattern?',
                  options: ['Plain sensor', 'Deferrable sensor', 'Dataset trigger', 'Event-driven from webhook'],
                  scenarios: [
                    { scenario: 'Waiting on a file that lands within 5 minutes of schedule, poking every 30s.', correct: 0, explanation: 'A plain poke sensor in reschedule mode is the cheapest correct pattern — short, bounded waits do not deserve deferrable or infrastructure-driven complexity.', wrong: { 2: 'Dataset triggers change the producer contract; unnecessary for a 5-minute wait.', 3: 'Building a webhook path where a simple sensor suffices is over-engineering.', 1: 'Deferrable setup (Triggerer) costs more than a 5-minute reschedule wait at this cadence.' } },
                    { scenario: 'Waiting up to 6 hours for a partner file; 50 such sensors across the estate.', correct: 1, explanation: 'Deferrable sensors: 50 six-hour waits would otherwise occupy 50 worker slots — the Triggerer polls asynchronously, freeing real workers for actual work.', wrong: { 0: '50 worker slots held for 6 hours each starves the pool — a stability incident.', 2: 'Dataset triggers require the partner to be in your Airflow system.', 3: 'Webhook infrastructure for a file-arrival wait is over-build.' } },
                    { scenario: 'A silver table is refresh-ready whenever a Spark job finishes, independent of clock time.', correct: 2, explanation: 'Datasets: the Spark job produces a Dataset (table ref), and this DAG triggers on that Dataset — data-driven rather than cron or polling.', wrong: { 0: 'A sensor would poll for a file; datasets are the idiomatic 2.4+ mechanism.', 1: 'Deferrable still polls; a Dataset trigger is cleaner.', 3: 'Webhooks are an external integration pattern, not needed here.' } },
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
                  'Dag parse: scheduler reading top-level DAG code, frequent.',
                  'mode="poke" / "reschedule": sensor worker-slot behaviour.',
                  'Deferrable operator: async task via Triggerer, frees worker slot.',
                  'Triggerer: process running async deferrable waits.',
                  '@task decorator: TaskFlow API for task callables.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Top-level DAG code runs on every scheduler parse — keep it declarative, no I/O.',
          'Plain sensors hold worker slots; deferrable sensors and Dataset triggers are the scale answer.',
          'Bound sensor waits with timeout and alert on failure with actionable detail.',
          'DAG integrity tests (DagBag import, structure) and @task unit tests are the real test surface.',
          'Hooks, connections and secrets instantiate inside task callables, never at parse time.',
        ],
        terminology: [
          { term: 'Dag parse', def: 'Periodic reading of DAG files by the scheduler' },
          { term: 'Deferrable operator', def: 'Async operator releasing worker slots to the Triggerer' },
          { term: 'Triggerer', def: 'Async event loop process for deferrable waits' },
          { term: 'TaskFlow API', def: '@task-decorated Python callables as tasks' },
          { term: 'DagBag', def: 'Test helper loading DAGs for integrity tests' },
        ],
        mentalModel: 'The wall map is read every few seconds — put no phone calls in it.',
        thirtySecondAnswer:
          'Two operational rules: keep top-level DAG code declarative because the scheduler parses it constantly (any I/O at top level re-executes per parse — the classic scheduler death spiral), and scale sensor waits correctly: plain sensors hold worker slots, deferrable sensors hand the wait to a Triggerer, and Dataset triggers replace polling entirely with data-driven dependencies. For testing, I use DagBag integrity tests (no import errors, structure as expected) plus direct unit tests of @task callables with dependencies mocked. Hooks and secrets resolve inside task callables, never at parse time.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does putting I/O in top-level DAG code break the Airflow scheduler?',
            answer: 'The scheduler re-parses DAG files on a short interval to detect changes; top-level code is therefore executed repeatedly. A DB query or S3 list at top level runs on every parse, multiplying load across the scheduler and, with latency, can cause the parser to fall behind and restart — a scheduler death spiral. Keep it declarative; move I/O into task callables.',
            explanation: 'The most common Airflow production bug.',
            testing: 'Do they know what the scheduler actually does.',
            commonWrong: 'Not knowing that top-level code re-runs per parse.',
          },
          {
            kind: 'concept',
            question: 'Plain sensor vs deferrable sensor — what does each actually cost?',
            answer: 'A plain sensor occupies a full worker slot while polling; a deferrable sensor hands the wait to the Triggerer process, freeing the worker for real work — it costs a bit more machinery (a Triggerer deployment) but pays off whenever waits are long or numerous. Rule of thumb: plain for sub-minute waits at small volume, deferrable for minutes-plus waits or dozens of concurrent sensors.',
            explanation: 'The resource-cost framing.',
            testing: 'Do they know the worker-slot model.',
            commonWrong: 'Treating them as interchangeable.',
          },
          {
            kind: 'concept',
            question: 'How would you test a DAG in CI before it deploys?',
            answer: 'Three layers: (1) integrity test via DagBag — no import errors, all DAGs parse; (2) structure test — expected task ids and dependencies; (3) unit tests of task callables with mocked hooks. Optionally a dry-run (airflow dags test with a known date in a staging environment) for full integration. This catches 90% of real bugs before deploy, particularly import-time top-level code issues.',
            explanation: 'Testing strategy for orchestrators.',
            testing: 'Do they have a testing practice.',
            commonWrong: 'Only testing in staging by running the DAG blind.',
          },
          {
            kind: 'scenario',
            question: '20 sensors are waiting for various files across the estate and the worker pool is starved; jobs are queueing behind waiters. What do you do?',
            answer: 'Move the long-wait sensors to deferrable (or Datasets where the producer can publish) so they release worker slots, and/or set mode="reschedule" with a bounded timeout. Medium-term: prefer event-driven triggers over file polling. Monitor: worker slots in use and the ratio of sensor-holding time to actual work.',
            explanation: 'Worker-starvation remediation.',
            testing: 'Real scale-up skill.',
            commonWrong: 'Adding more workers to accommodate more sensors.',
          },
          {
            kind: 'scenario',
            question: 'A DagRun has been running 6 hours; one task is hung on a stuck DB connection and not failing. What is your fix — short term and structural?',
            answer: 'Short term: kill/mark the task failed (clear it and let retries handle it, or abort the run and restart it). Structural: set execution_timeout per task so Airflow force-fails hung tasks, and add a heartbeat/timeout on the downstream resource (connection pool settings, read timeouts) so failure surfaces at the resource, not at the DAG.',
            explanation: 'Timeout hygiene.',
            testing: 'Operational resilience.',
            commonWrong: 'Only restarting the task without setting execution_timeout.',
          },
          {
            kind: 'followup',
            question: 'When would you choose Prefect/Dagster/Temporal over Airflow?',
            answer: 'Prefect/Dagster when you want strong typing, data-aware orchestration, a cleaner developer experience, or asset-based lineage (Dagster) rather than Airflow’s task-graph model. Temporal when orchestration is about long-running application workflows with human steps and retries inside code, not scheduled batch pipelines. Airflow remains the default for scheduled batch orchestration with an existing rich operator ecosystem.',
            explanation: 'Tool-fit judgement.',
            testing: 'Do they design from requirements.',
            commonWrong: 'Treating orchestrators as interchangeable.',
          },
        ],
        sources: [
          { label: 'Airflow TaskFlow', url: 'https://airflow.apache.org/docs/apache-airflow/stable/tutorial/taskflow.html' },
          { label: 'Airflow deferrable operators', url: 'https://airflow.apache.org/docs/apache-airflow/stable/concepts/deferring.html' },
        ],
      },
    ],
  },
  {
    id: 'data-m9',
    title: 'Data Quality & Reliability',
    blurb: 'Data contracts, validation, nulls/duplicates, late events, freshness metrics, schema change monitoring and recovery.',
    lessons: [
      {
        id: 'data-quality-contracts',
        title: 'Data Contracts & Validation',
        priority: 'must',
        minutes: 13,
        summary:
          'A data contract is an explicit published promise between producer and consumer: schema, semantics, quality SLAs, and ownership. Validation is the enforcement of that contract at pipeline boundaries — not a downstream "clean-up" step.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A data contract is a supplier ISO-9001 spec: "we deliver 2 million units per day, 99.9% within spec, and we will tell you at least 2 sprints before changing the spec". Validation is the receiving-dock inspector who rejects non-conforming goods, not a post-hoc repair shop.',
              },
              {
                type: 'table',
                headers: ['Contract element', 'What it says', 'Enforced by'],
                rows: [
                  ['Schema', 'Field names, types, nullability', 'Schema Registry / Delta/Iceberg schema enforcement'],
                  ['Semantics', 'What each field means, units, timezone', 'Documentation, semantic tests, metadata tags'],
                  ['Quality SLAs', 'Freshness, completeness, uniqueness, validity ranges', 'Great Expectations / dbt tests / custom asserts'],
                  ['Change policy', 'Additive vs breaking, notice window, versioning', 'Registry compatibility modes, CI checks'],
                  ['Ownership', 'Producer team owns the contract; data team publishes', 'Clear RACI and on-call mapping'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'Without a contract, every consumer builds its own defensive checks, silent drift accumulates, and breaking changes surprise downstream at 3am. With a contract, enforcement is at publish time — the producer owns the bug, not the analyst cleaning up on Tuesday.',
              },
              {
                type: 'code',
                lang: 'yaml',
                caption: 'A Great Expectations suite (and the equivalent dbt test block)',
                code: `# Great Expectations suite — bronze/silver boundary
expectations:
  - expectation_type: expect_column_to_exist
    column: order_id
  - expectation_type: expect_column_values_to_not_be_null
    column: order_id
  - expectation_type: expect_column_values_to_be_unique
    column: order_id
  - expectation_type: expect_column_values_to_be_in_set
    column: order_status
    value_set: [created, paid, shipped, delivered, refunded]
  - expectation_type: expect_column_values_to_be_between
    column: amount
    min_value: 0
    max_value: 1000000
  - expectation_type: expect_table_row_count_to_be_between
    min_value: 10000      # completeness: sanity floor for this window
    max_value: 5000000

# Same ideas as dbt tests (contracts on gold tables)
models:
  - name: dim_customer
    columns:
      - name: customer_key
        tests: [unique, not_null]
      - name: email
        tests:
          - not_null:
              config: { severity: warn }   # soft test, alert but don't block`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Producer publishes', packet: 'schema vN + quality SLA', narration: 'Contract published', detail: 'Schema, semantics, quality SLAs, and the change policy are published to a registry/catalogue — the contract is a document anyone can read.' },
                    { node: 'CI gate', packet: 'schema + GE suite', narration: 'Enforcement at publish', detail: 'Producer CI runs the contract suite against a sample/stream; breaking changes fail the PR, not the pipeline at 3am.' },
                    { node: 'Ingest boundary', packet: 'quarantine', narration: 'Validate on arrival', detail: 'Rows violating the contract go to quarantine with error detail; the rest continues and the rate is alertable.' },
                    { node: 'Silver enforce', packet: 'typed model', narration: 'Schema enforced in the table', detail: 'Delta/Iceberg schema enforcement or Airflow/dbt tests before gold consumers see it.' },
                    { node: 'Publish', packet: 'gold + metrics', narration: 'Freshness + SLA published', detail: 'Freshness/completeness metrics are exported to monitoring so SLA breaches alert the owner, not the consumer.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Validating at the right pipeline boundary',
            blocks: [
              {
                type: 'steps',
                title: 'Where validation belongs',
                steps: [
                  { title: 'Bronze: minimal — tolerance is the job here', detail: 'Store as-received; count records, check schema presence, alert on a huge drop in volume. Do not reject at this layer, or you lose replayable data.' },
                  { title: 'Silver: full enforcement', detail: 'Types, nulls on keys, ranges, duplicates, referential sanity. Failures quarantine, not silently drop; quarantine rate is alertable.' },
                  { title: 'Gold: consumer-facing contracts and semantic tests', detail: 'Business rules (e.g. revenue never negative, dates not in the future, referential integrity to dims), plus freshness SLAs.' },
                  { title: 'Observability everywhere', detail: 'Volume, distribution drift, freshness, quarantine rate — metrics and alerting on each, not just a boolean "OK". A silent drift is more dangerous than a loud failure.' },
                ],
              },
              {
                type: 'qa',
                question: 'Should a contract violation fail the pipeline or just alert?',
                answer: 'Depends on severity: key integrity violations (a null order_id, duplicate primary keys) should quarantine/block the affected batch and alert — a silent data corruption risk. Softer drift (a new optional field, small distribution drift) alerts without blocking. Decide by consequence: would downstream be wrong in a way a human can see and fix, or silently wrong?',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Quality decision',
                  options: ['Block & quarantine', 'Alert only', 'Silently drop', 'Silently default'],
                  scenarios: [
                    { scenario: 'order_id (primary key) is null in 0.5% of rows from a producer.', correct: 0, explanation: 'Key integrity violations are blocking: quarantine the rows and alert — you cannot MERGE rows without a key, and silently defaulting would corrupt joins downstream.', wrong: { 1: 'Alerting without quarantine pollutes downstream joins with null keys — a silent corruption risk.', 2: 'Silent drop of key rows loses data and hides the producer bug.', 3: 'Defaulting an ID is semantically meaningless and produces phantom joins.' } },
                    { scenario: 'The `device_class` field, previously always present, is null 30% of the time.', correct: 1, explanation: 'Softer drift: alert on the null-rate increase via the contract, but do not block — the rows are still analytically usable, the owner is told to fix it.', wrong: { 0: 'Blocking the pipeline for a soft field breaks the SLA unnecessarily.', 2: 'Silently dropping 30% of events is a hidden data-loss event.', 3: 'Silently assuming "unknown" hides a real producer regression.' } },
                    { scenario: 'A dashboard table’s row count drops from 5M to 50 (99% vanish) overnight.', correct: 0, explanation: 'A 99% drop is a pipeline or producer failure: block the publish (or mark the table stale), alert on-call, and investigate — publishing a broken table would push bad data downstream.', wrong: { 1: 'Publishing the bad result with an alert quietly misleads consumers.', 2: 'Dropping rows would silently accept the corruption.', 3: 'Defaulting values would be fabricating data.' } },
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
                text: 'A production setup: contracts on gold tables via dbt tests + documentation; Silver via Great Expectations/ custom validators in Spark; Bronze via volume/freshness alerts only. Every contract has an owner, an SLA doc, and a publish-time CI gate. Quarantine rates and freshness metrics go to Datadog/Grafana. Breaking changes go through a versioned migration window per module 3 — never a "sorry, we changed it".',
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
                  'Data contract: explicit schema + semantics + SLA + change policy between teams.',
                  'Great Expectations / dbt tests: validation frameworks at pipeline boundaries.',
                  'Quarantine table: holding pen for contract violations.',
                  'Semantic test: business-rule validation (e.g. revenue non-negative).',
                  'Freshness SLA: max tolerated staleness for published tables.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'A contract has schema, semantics, SLAs and change policy — not just a field list.',
          'Enforcement at publish time (CI, registry) beats downstream cleanup.',
          'Bronze tolerates, silver enforces, gold contracts — validation belongs at each boundary.',
          'Key integrity violations block and quarantine; soft drift alerts without blocking.',
          'Every violation has an owner and a metric; silent drift is the most dangerous failure mode.',
        ],
        terminology: [
          { term: 'Data contract', def: 'Published promise of schema, semantics, SLAs and change policy' },
          { term: 'Great Expectations', def: 'Data validation framework as code' },
          { term: 'Quarantine', def: 'Table holding contract-violating rows for review' },
          { term: 'Semantic test', def: 'Business-rule validation on published models' },
          { term: 'Freshness SLA', def: 'Committed max staleness for a table' },
        ],
        mentalModel: 'A contract is a supplier spec; validation is the receiving-dock inspector at the dock, not a repair shop downstream.',
        thirtySecondAnswer:
          'A data contract is an explicit published promise: schema (names, types, nullability), semantics (units, timezones, meaning), quality SLAs (freshness, completeness, uniqueness), change policy (additive vs breaking with notice window), and a named owner. Enforcement belongs at publish time — producer CI runs the contract suite, and the schema registry blocks breaking changes. At pipeline boundaries: bronze tolerates (replayability) with volume/freshness alerts, silver enforces with quarantine for violations, gold publishes semantic tests and freshness SLAs. Key integrity violations block and quarantine; soft drift alerts without blocking. Metrics go to monitoring with owners, so a silent drift becomes an alert rather than a downstream surprise.',
        interview: [
          {
            kind: 'concept',
            question: 'What makes a data contract different from just having a schema?',
            answer: 'A schema describes structure; a contract also covers semantics (what values mean, units, timezone), quality SLAs (freshness, completeness, uniqueness), a change policy (breaking vs additive, notice window), and ownership (who is accountable when it is violated). A schema is a technical document, a contract is an accountability document.',
            explanation: 'The distinction that shows depth.',
            testing: 'Do they understand the engineering-organisation boundary.',
            commonWrong: 'Treating contracts as "schemas with more fields".',
          },
          {
            kind: 'concept',
            question: 'Where do you draw the line between a blocking validation and an alert-only one?',
            answer: 'By consequence, not by preference. If a violation creates silent downstream corruption or a key-integrity issue (null PKs, duplicates on keys, negative revenue), block and quarantine. If it is a drift that does not corrupt semantics (a new optional field, slightly different distribution), alert without blocking. If in doubt, fail safe: quarantine and alert rather than publish a broken table.',
            explanation: 'The severity policy question.',
            testing: 'Do they have a coherent policy rather than a reflex.',
            commonWrong: 'Everything blocks (fragile) or everything alerts (silent corruption risk).',
          },
          {
            kind: 'concept',
            question: 'How do you make a contract actually meaningful in a big organisation, not just a document?',
            answer: 'Enforce it in CI: a producer PR that violates the registry compatibility mode or the expectation suite is rejected before merge; publish the contract to a central catalogue with owner and SLA; wire the freshness/quality metrics into monitoring with ownership routing so a breach pages the owner; and version breaking changes through the migration window from module 3. A contract without enforcement mechanisms decays.',
            explanation: 'Operational grounding.',
            testing: 'Have they actually implemented contracts or just discussed them.',
            commonWrong: 'Describing contracts as documentation with no enforcement mechanisms.',
          },
          {
            kind: 'scenario',
            question: 'A gold table has 0.1% duplicate customer rows and a key on customer_id. Dashboards are slightly wrong. What is your immediate and structural response?',
            answer: 'Immediate: identify the window (by comparing snapshots/time-travel if available), dedupe with ROW_NUMBER over customer_key, publish a corrected table, and add a UNIQUE + NOT NULL test on customer_id in dbt so this becomes a blocking silver test. Structural: find the source (a re-processed upstream, SCD bug, or a merge race) and fix with idempotent MERGE + a dedupe step at the boundary, plus an alert on the duplicate rate.',
            explanation: 'Recovery plus structural fix.',
            testing: 'Do they respond at both timescales.',
            commonWrong: 'Fixing the data without adding a test that would catch it going forward.',
          },
          {
            kind: 'scenario',
            question: 'A data producer team refuses to sign a contract ("we just push JSON"). What do you do?',
            answer: 'Make the contract the gate, not the negotiation: publish the current observed schema as the contract, add publish-time validation (rejecting/ quarantining anything outside it), and communicate: "as of date X, any change outside this shape is a production incident". Often the conversation moves when enforcement starts, not before — the resistance is usually not objection to contracts, it is objection to the cost of being told.',
            explanation: 'Org-level engineering leadership skill.',
            testing: 'Diplomacy plus enforcement strategy.',
            commonWrong: 'Trying to persuade with essays, or giving up and accepting silent drift.',
          },
          {
            kind: 'followup',
            question: 'How do you contract with a streaming source where you can’t inspect a batch before publishing?',
            answer: 'Enforce on the event level with a schema registry (publish-time validation of each event), and on the stream level with rolling metrics: last-N-minute volume, null rate on keys, and quarantine rate. For sinks, use Delta/Iceberg with schema enforcement so a violating record fails a specific commit. The batch "validate before publish" pattern becomes a streaming gate on events + rolling observability instead.',
            explanation: 'Streaming-specific contract design.',
            testing: 'Do they adapt the pattern to streaming.',
            commonWrong: 'Trying to apply batch validation patterns verbatim to streams.',
          },
        ],
        sources: [
          { label: 'Great Expectations docs', url: 'https://docs.greatexpectations.io/docs/home/' },
          { label: 'dbt tests', url: 'https://docs.getdbt.com/docs/build/tests' },
          { label: 'Delta Lake constraints', url: 'https://docs.delta.io/latest/delta-constraints.html' },
        ],
      },
      {
        id: 'data-nulls-dupes-late',
        title: 'Nulls, Duplicates, Late-Arriving Events',
        priority: 'must',
        minutes: 13,
        summary:
          'Three classic data-quality hazards: nulls (semantic meaning lost), duplicates (row multiplication, silent over-counting), and late-arriving events (business reality arrives after your window closed). Each has a structural pattern, not just a cleanup step.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Nulls are missing pages in a filing cabinet — was it lost, or intentionally blank? Duplicates are photocopied pages — the cabinet now lies about how many pages there are. Late events are pages that arrive after you already closed the ledger.',
              },
              {
                type: 'table',
                headers: ['Hazard', 'What it breaks', 'Structural fix'],
                rows: [
                  ['NULL on a key/measure', 'JOINs silently drop rows; aggregates mislead', 'NOT NULL contract at silver; quarantine + alert'],
                  ['Silent default of a null', 'Semantic meaning faked (0 = "no sales" vs "not yet known")', 'Nullable column + metric-level COALESCE at reporting time'],
                  ['Duplicate rows', 'Double-counted revenue, skew, wrong dedupe logic', 'MERGE on a natural key + event_id at ingest'],
                  ['Late-arriving events', 'Windows finalise too early; dashboards stale', 'Watermark + allowed lateness + reconciliation path'],
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The structural pattern is the same for all three: decide the semantics first ("what does null mean here?", "what makes a row a duplicate?", "how late is acceptable?"), then enforce it at a pipeline boundary, and always keep an explicit path for the edge case (quarantine, allowed-lateness window, or a reconciliation job). A cleanup step in the middle of a pipeline without a declared policy is a bug waiting to happen.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Bronze: raw rows', packet: 'as-received', narration: 'Nothing filtered', detail: 'All rows, including those with null keys and late timestamps, land here — replayable and complete.' },
                    { node: 'Silver: enforce contracts', packet: 'keyed rows', narration: 'Validation at boundary', detail: 'Null/unique checks, duplicates MERGEed by event_id, row-level rules applied. Violations quarantine with error detail.' },
                    { node: 'Event-time watermark', packet: 'maxEv - delay', narration: 'Bounded lateness', detail: 'Late events within the watermark update in-progress windows; beyond it, side-output/quarantine with a business tag.' },
                    { node: 'Reconciliation path', packet: 'batch re-run', narration: 'Catch what slipped', detail: 'A scheduled job re-processes the late-data bucket or a wider time-range with MERGE keyed by event_id — corrections without full recompute.' },
                    { node: 'Gold publish', packet: 'contracts + metrics', narration: 'Clean, with published quality metrics', detail: 'Freshness, completeness, quarantine rate exported with ownership so a breach alerts the owner.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Concrete patterns for each hazard',
            blocks: [
              {
                type: 'code',
                lang: 'sql',
                caption: 'Duplicates with a NULL-safe, semantically-explicit pattern',
                code: `-- The dedupe must be semantically justified, not just "distinct"
WITH ranked AS (
  SELECT
    o.*,
    ROW_NUMBER() OVER (
      PARTITION BY order_id
      ORDER BY updated_at DESC, ingest_ts DESC, event_id DESC
    ) AS rn
  FROM silver_orders
)
-- Quarantine duplicates instead of silently discarding
INSERT INTO quarantine.silver_orders_dupes
SELECT * FROM ranked WHERE rn > 1;

DELETE FROM silver_orders
WHERE event_id NOT IN (
  SELECT event_id FROM (
    SELECT event_id,
           ROW_NUMBER() OVER (PARTITION BY order_id
             ORDER BY updated_at DESC, ingest_ts DESC, event_id DESC) AS rn
    FROM silver_orders
  ) WHERE rn = 1
);`,
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Late-arriving events: window with allowed lateness + correction MERGE',
                code: `-- Streaming side already wrote windows with a 10-min watermark.
-- Late reconciliation job: recompute a wider window, correct the result.
WITH late_window AS (
  SELECT
    DATE_TRUNC('hour', event_ts) AS hour_ts,
    SUM(amount) AS hours_revenue,
    COUNT(*)    AS events
  FROM silver_payments
  WHERE event_ts BETWEEN :start - INTERVAL '2' HOUR AND :start
  GROUP BY 1
)
MERGE INTO gold_revenue_hourly AS t
USING late_window AS s
  ON t.hour_ts = s.hour_ts
WHEN MATCHED AND t.events < s.events THEN   -- only apply if the correction is bigger
  UPDATE SET revenue = s.hours_revenue, events = s.events
WHEN NOT MATCHED
  THEN INSERT (hour_ts, revenue, events) VALUES (s.hour_ts, s.hours_revenue, s.events);`,
              },
              {
                type: 'qa',
                question: 'When should a null become a default (e.g. 0, false), and when must it stay null?',
                answer: 'Default it only when the semantics are genuinely "the fact is known to be zero/no", not when it is "not yet known" or "not applicable" — otherwise you fabricate a value. In silver, keep the column nullable and contract it; do the COALESCE at metric/reporting time if a non-null presentation is needed, so the truth is preserved.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Which handling is correct?',
                  options: ['Quarantine + alert', 'Silently drop', 'Default a value', 'Keep nullable + COALESCE at report time'],
                  scenarios: [
                    { scenario: 'A sensor sends 30% of readings with a null device_id because of a firmware bug.', correct: 0, explanation: 'A key violation blocks joining to the device table — quarantine the rows and alert the producer; do not silently drop them, because you lose auditability of the bug.', wrong: { 1: 'Silently dropping 30% of readings hides a producer bug instead of exposing it.', 2: 'Defaulting a device_id creates fake joins to an unknown device.', 3: 'Keeping nullable is right at silver, but you still need quarantine + alert for key violations — nullability alone does not resolve a broken PK.' } },
                    { scenario: 'A `promo_applied` flag is null on older historical rows (the system did not track it before).', correct: 3, explanation: 'Semantically "not tracked", not "no promo": keep the column nullable in silver, and COALESCE or filter at reporting time so the analyst decides; never fabricate a value in the storage layer.', wrong: { 0: 'Quarantining historical rows would throw away real transactions.', 1: 'Silently dropping them loses history.', 2: 'Assuming "false" would create a fake historical trend.' } },
                    { scenario: 'Payment events arrive up to 6 hours late; your streaming window is 5 minutes.', correct: 2, explanation: 'The watermark alone cannot catch 6-hour stragglers; you need a reconciliation path — a scheduled job over a wider window MERGEs corrected aggregates keyed by event_id. This is the hybrid every serious financial pipeline uses.', wrong: { 1: 'Silently accepting a 6-hour late event into an already-finalised window is a hidden corruption, not a fix.', 3: 'Nullability is irrelevant for a late-arrival problem.', 0: 'Quarantine is part of the pattern, but it does not recover the late event into the right window — reconciliation is.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Practical rules I follow: silver columns for keys and business-required fields carry NOT NULL contracts with quarantine; nullable metrics stay nullable with documented semantics; dedupe is always semantically justified (latest by updated_at + event_id tie-break), with the dropped rows quarantined; late-arriving events have an explicit path (watermark, allowed lateness, then a scheduled reconciliation MERGE). Every policy is visible in monitoring, never just in code.',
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
                  'NULL semantics: missing vs unknown vs not-applicable — they are different.',
                  'Quarantine table: explicit holding pen for contract violations.',
                  'Allowed lateness: extra window a finalised result can still be updated within.',
                  'Reconciliation: scheduled corrections over a wider window (late events).',
                  'Semantic dedupe: dedupe based on business meaning, with the dropped rows retained.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Decide the semantics of null BEFORE choosing a default; "not tracked" is not "no".',
          'Dedupe must be semantically justified, with dropped rows quarantined, not silently discarded.',
          'Late events: watermark bounds the streaming window; a reconciliation MERGE handles what slips past.',
          'Key violations quarantine + alert; soft drift keeps nullable columns with COALESCE at report time.',
          'Every quality policy is a visible metric with an owner — never just code buried in a pipeline.',
        ],
        terminology: [
          { term: 'NULL semantics', def: 'Missing / unknown / not-applicable — distinct meanings' },
          { term: 'Quarantine', def: 'Explicit holding pen for violating rows' },
          { term: 'Allowed lateness', def: 'Extra window a finalised window can still correct within' },
          { term: 'Reconciliation', def: 'Scheduled corrections over a wider window' },
          { term: 'Semantic dedupe', def: 'Dedupe with a business-justified order and retained dropped rows' },
        ],
        mentalModel: 'Nulls are blank pages (with meaning), duplicates are photocopied pages (double-counted), late events are pages arriving after the ledger closed.',
        thirtySecondAnswer:
          'Three patterns: nulls, duplicates, late events. Nulls: decide the semantics (missing vs unknown vs not applicable), contract key fields as NOT NULL with quarantine and alert, keep soft metrics nullable and COALESCE at reporting time so you never fabricate values. Duplicates: dedupe with an explicit business order (ROW_NUMBER over updated_at + event_id tie-break), quarantine what you drop, and enforce uniqueness with a blocking test on keys. Late events: a watermark bounds the streaming window (with allowed lateness if the engine supports it), and a scheduled reconciliation job over a wider window MERGEs corrections keyed by event_id — never silently fold a late event into an already-finalised window.',
        interview: [
          {
            kind: 'concept',
            question: 'What are the three distinct meanings of NULL, and why does the distinction matter?',
            answer: 'Missing (the value was never recorded), unknown (the system tried but could not determine it), and not-applicable (the field makes no sense for this record). Treating them the same leads to wrong analytics: a 0 for "unknown revenue" fabricates data, a NULL for "not applicable" confuses reporting, and a real missing row is a pipeline incident. Model each explicitly (e.g. an is_missing flag, or separate columns) when the distinction matters.',
            explanation: 'Semantic-level rigour.',
            testing: 'Do they think about NULLs as semantic objects, not just absence.',
            commonWrong: 'Treating all nulls as one thing and defaulting them.',
          },
          {
            kind: 'concept',
            question: 'How do you dedupe correctly when the source is an append-only log?',
            answer: 'Key the dedupe on (event_id or the business natural key + version); in SQL, ROW_NUMBER over that key ordered by an explicit business rule (newest updated_at, then a deterministic tie-break like event_id or ingest timestamp) and keep rn=1, with the dropped rows quarantined. For streaming, MERGE by key at the sink so re-runs collapse. Never a plain DISTINCT, which silently loses business semantics.',
            explanation: 'Concrete pattern.',
            testing: 'Practical correctness of a real pattern.',
            commonWrong: 'GROUP BY with MAX per column, or plain DISTINCT.',
          },
          {
            kind: 'concept',
            question: 'Why can a watermark alone not solve a 6-hour late-event problem?',
            answer: 'A watermark is a bounded lateness window: it either keeps state for 6+ hours (huge state and delayed finalisation for all traffic) or drops events beyond it. Correct design: a streaming watermark sized to your SLA, plus a scheduled reconciliation job over a wider window that recomputes and MERGEs corrected aggregates — so the late event reaches the right bucket without blocking the whole stream.',
            explanation: 'Real design reasoning.',
            testing: 'Do they know when watermarks are insufficient.',
            commonWrong: 'Assuming the watermark solves all lateness.',
          },
          {
            kind: 'scenario',
            question: 'Downstream revenue is 3% too high for a specific week. Dupes? Late? Nulls? How do you find out?',
            answer: 'Localise by comparing snapshots: query time-travel on the table (or the bronze/silver staging) for that week, compare source row counts and sums. Check: duplicate rows (COUNT vs COUNT(DISTINCT event_id) per day), late-arriving events (rows whose ingest timestamp is after the window close), and NULLs in amount that a COALESCE may be defaulting to 0 (inflating a percentage). Fix at the boundary and add a test for the pattern.',
            explanation: 'Structured debugging of a real quality incident.',
            testing: 'Methodological diagnosis.',
            commonWrong: 'Manually patching numbers without finding the pattern.',
          },
          {
            kind: 'scenario',
            question: 'An analyst notices a customer has two different addresses for the same day. How do you decide which is correct?',
            answer: 'It depends on the business rule: same-day address changes are legitimate (SCD Type 2 versions within a day), in which case both are true as of different timestamps — enforce effective dating. If the source produced two conflicting rows at the same timestamp, it is a producer bug; dedupe by a deterministic rule and file an issue. Never silently resolve — expose both, contract the semantics, and align with the owner.',
            explanation: 'Semantics, not just one "correct" answer.',
            testing: 'Do they think about business semantics, not just data hygiene.',
            commonWrong: 'Picking one row arbitrarily without a contract or owner.',
          },
          {
            kind: 'followup',
            question: 'How do you monitor quality continuously, not just once at deploy?',
            answer: 'Publish a quality dashboard: per-table freshness (last successful run), volume vs rolling baseline, null rate on key columns, duplicate rate, quarantine rate, and SLA breach counts with owner tags. A scheduled quality job in Airflow (dbt tests, GE checks) produces these metrics; Prometheus/Grafana or cloud monitoring alerts when they degrade. Treat quality metrics like SLOs, not one-off checks.',
            explanation: 'Continuous operations mindset.',
            testing: 'Whether they think in SLOs or one-off tests.',
            commonWrong: 'Writing a one-off validation suite and calling it done.',
          },
        ],
        sources: [
          { label: 'dbt tests', url: 'https://docs.getdbt.com/docs/build/tests' },
          { label: 'Flink allowed lateness', url: 'https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/' },
        ],
      },
      {
        id: 'data-freshness-recovery',
        title: 'Freshness, Observability & Recovery',
        priority: 'must',
        minutes: 13,
        summary:
          'Reliability is measured, not asserted: freshness and completeness metrics as SLOs with owners, an alerting policy that separates staleness-informed from staleness-broken, and a recovery playbook for when the pipeline fails anyway.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A dashboard that lies is worse than no dashboard. Freshness SLAs are the "sell-by" date on a carton; monitoring is the shop that pulls it from the shelf and calls the supplier before a customer complains.',
              },
              {
                type: 'table',
                headers: ['Metric', 'Question', 'Typical SLO pattern'],
                rows: [
                  ['Freshness', 'How far behind reality is this table?', 'p99 staleness < 30 min for dashboards, < 5 min for alerting'],
                  ['Completeness', 'Are expected rows present?', 'Count within N% of rolling baseline; no full-day gaps'],
                  ['Uniqueness', 'Are keys unique?', '0% duplicate on primary keys (blocking)'],
                  ['Validity', 'Are values in expected ranges?', 'Quarantine rate < threshold; semantic rules pass'],
                  ['Lineage freshness', 'Did the producer publish?', 'Last publish timestamp within X of schedule'],
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                props: {
                  steps: [
                    { node: 'Pipeline runs', packet: 'rows written', narration: 'Normal execution', detail: 'Each run exports metrics: rows written, duration, quarantine count, latest event_ts.' },
                    { node: 'Metrics exported', packet: 'Prometheus/Grafana/Datadog', narration: 'Time series with labels', detail: 'Labels: table, zone (bronze/silver/gold), owner team, SLA class. Metrics without labels are un-triageable.' },
                    { node: 'SLA evaluation', packet: 'p99 staleness', narration: 'Compare with committed SLO', detail: 'Two alert classes: "running late, still within SLO" (inform, no page) and "SLO breached" (page owner).' },
                    { node: 'Alert routes to owner', packet: 'on-call routing', narration: 'Ownership routing', detail: 'Producer-side incidents page the producer team; consumer-side (gold/BI) incidents page the data platform team.' },
                    { node: 'Recovery playbook', packet: 'runbook', narration: 'Fix-and-replay', detail: 'Backfill affected windows idempotently; verify with reconciliation; publish a postmortem with a preventive change.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'Monitoring design and the recovery playbook',
            blocks: [
              {
                type: 'steps',
                title: 'Building the monitoring layer',
                steps: [
                  { title: 'Publish per-table metrics from every run', detail: 'rows_written, duration, error_count, quarantine_count, latest_event_ts. Export via a statsd/metrics hook in the pipeline, not ad-hoc shell scripts.' },
                  { title: 'Freshness is a query-time concept', detail: 'Measure max(event_ts) or max(ingested_at) against now — not "last successful Airflow task" which lies when the task runs but produced empty output.' },
                  { title: 'Two-tier alerting', detail: 'Warning at 80% of SLA (Slack, no page), breach at 100% (page owner). An alert that always pages the wrong team becomes ignored — routing matters more than the alert itself.' },
                  { title: 'Runbooks per pipeline', detail: 'A runbook for each critical pipeline: what the SLA is, what the most likely failures are (common patterns with links), and the exact recovery steps with the affected date ranges.' },
                  { title: 'Postmortems with preventive changes', detail: 'A real postmortem names a bug fixed (a missing test, an unbounded state, a skipped quarantine rate) — not "we are more careful now".' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'Freshness check (and its two failure signatures)',
                code: `-- A gold/BI table freshness query — run by monitoring, not by the pipeline
SELECT
  MAX(event_ts) AS latest_event_ts,
  TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), MAX(event_ts), MINUTE) AS staleness_min,
  COUNT(*) AS row_count_today
FROM gold_revenue_hourly
WHERE event_ts >= CURRENT_TIMESTAMP() - INTERVAL 25 HOUR;

-- Signature 1: latest_event_ts is fresh but row_count near 0
--   → producer is publishing empty rows; upstream silent failure
-- Signature 2: staleness_min grows steadily but never "fails"
--   → consumer lag; the alert is on slope, not threshold`,
              },
              {
                type: 'qa',
                question: 'What is the difference between a data-quality metric and a data-reliability metric?',
                answer: 'Quality is about correctness of the values (validity, uniqueness, referential integrity). Reliability is about delivery (freshness, completeness, uptime of the pipeline). Both are SLAs and both need owners — conflating them makes incidents un-triageable ("is this a producer bug or a pipeline bug?").',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🚨 Incident: "dashboard numbers look wrong"',
                    note: 'Triage order: is it stale, wrong, or both? Each answer has a different playbook.',
                    children: [
                      { name: 'Stale (freshness breached)', note: 'No rows for hours. Check: producer publishing? pipeline running? consumer lag? Sink availability. Recovery: after the fix, backfill the missing interval idempotently and verify with a reconciliation count.',
                        children: [
                          { name: 'Producer-side failure', note: 'No events emitted, or the schema broke. Page the producer; the lake holds nothing new to model — the fix is upstream.' },
                          { name: 'Pipeline-side failure', note: 'Producer fine, pipeline stuck (consumer lag stuck, sink unavailable). Fix the pipeline, replay the buffered offsets.' },
                        ] },
                      { name: 'Wrong values', note: 'Fresh rows but wrong aggregates. Check: duplicates, null coalesce, late-event window boundary, dimension-mapping bug, or an MV that drifted from its base table. Fix at the affected layer, add a test, and correct the published table.' },
                      { name: 'A data contract violation', note: 'A new producer shape broke silver. Quarantine + versioned migration: bronze is untouched, so historical replays remain correct.' },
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
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Incident triage',
                  options: ['Freshness breach, page owner', 'Soft drift, alert only', 'Contract violation, quarantine', 'Publish stale as-is'],
                  scenarios: [
                    { scenario: 'gold_revenue_hourly last refreshed 3 hours ago; SLA is 30 min.', correct: 0, explanation: 'SLO breach: page the owner with the table, the breach duration, and a pointer to the runbook; then fix-and-replay the missing window idempotently.', wrong: { 2: 'Contract violations are a specific class; staleness of a gold table is pipeline/producer latency.', 1: 'A 6x SLA miss is a breach, not a soft drift — alerting without a page is the "everyone ignores the alert" failure mode.', 3: 'Publishing stale data silently is worse than a broken freshness SLO — consumers lose trust permanently.' } },
                    { scenario: 'The `device_class` null rate rose from 2% to 25% over 3 days.', correct: 1, explanation: 'Soft drift: alert the producer owner for investigation without blocking the pipeline — the data is analytically usable, the trend matters more than a hard fail.', wrong: { 0: 'Blocking the pipeline for a non-key field breaks the SLA unnecessarily.', 2: 'Quarantining 25% of events would silently drop real analytics value.', 3: 'Ignoring it without an alert is the silent-drift anti-pattern.' } },
                    { scenario: 'silver_orders rejects 800 rows in one hour for a null order_id (previously 0).', correct: 2, explanation: 'A blocking-class contract violation: quarantine with error detail, alert the producer, and treat the null-key PR as a producer bug — silver continues with the good rows, the bad rows are auditable.', wrong: { 3: 'Publishing those rows would corrupt joins downstream.', 1: 'This is a null-rate spike on a key, not a soft drift.', 0: 'Blocking-class is right for key violations — the answer is a quarantine + alert, not a broad page.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'A production reliability standard: every gold table has an SLO (freshness + completeness), a named owner, and a runbook; every pipeline run exports metrics; monitoring evaluates SLOs on a schedule; incidents route to the owner not to a shared channel. The measure of a mature data platform is not "no failures" — it is "failures are visible within minutes and recovered within the SLA, every time".',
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
                  'Staleness: current_time − max(event_ts) in the serving table.',
                  'SLO on freshness: the committed p99 staleness for a table.',
                  'Runbook: the per-pipeline incident playbook with recovery steps.',
                  'Reconciliation: verification that recovery produced the expected row/aggregate counts.',
                  'Attribution: which team owns a failing metric (producer vs platform vs BI).',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Freshness is a query-time metric (max event_ts vs now), not "last successful Airflow task".',
          'Two-tier alerting: warning before SLA, breach at SLA, routed to the owner.',
          'Recovery is idempotent backfill of the affected window plus reconciliation verification.',
          'Runbooks per pipeline are what make incidents routine rather than heroic.',
          'Every incident postmortem names a preventive change, not a good intention.',
        ],
        terminology: [
          { term: 'Staleness', def: 'Gap between now and the latest event in the serving table' },
          { term: 'SLO', def: 'Service level objective per table, measured by monitoring' },
          { term: 'Runbook', def: 'Documented recovery playbook per pipeline' },
          { term: 'Reconciliation', def: 'Verify recovered data matches expected counts/aggregates' },
          { term: 'Owner routing', def: 'Alerts routed to the responsible team' },
        ],
        mentalModel: 'A sell-by date (SLO) on a carton plus a shop that pulls bad cartons and calls the supplier.',
        thirtySecondAnswer:
          'Reliability is a monitoring layer on top of the pipeline: every run exports rows, duration, quarantine count and latest event timestamp; a scheduled job evaluates freshness and completeness SLOs per gold table (p99 staleness against now, counts against a rolling baseline) with two-tier alerting routed to the named owner. "Fresh" means measured from event data, not from a successful Airflow task. Recovery is an idempotent backfill of the affected window followed by reconciliation; runbooks per pipeline make this routine, and every postmortem names a preventive change. Silent drift is a first-class metric — a number that is quietly wrong is worse than a loud failure.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is freshness measured from event data rather than from a "last successful pipeline task" timestamp?',
            answer: 'Because a task can succeed while producing empty output, or be fresh in Airflow but stale in its data (a watermark that stopped advancing, an idle source). Max(event_ts) in the serving table — compared against now — is the only definition that reflects what a dashboard actually sees.',
            explanation: 'Root-cause reasoning.',
            testing: 'Does the candidate understand reliability engineering.',
            commonWrong: 'Measuring freshness from Airflow task state.',
          },
          {
            kind: 'concept',
            question: 'How do you design an alerting layer that people actually trust?',
            answer: 'Metrics with labels (table, zone, owner, SLA class), two-tier alerting (inform at 80% of SLA, page at breach), routing to the owner rather than a shared channel, and every alert linking to a runbook with the most likely causes. Alerts that page the wrong team or that repeat without action become ignored — trust is a routing and ownership problem, not a threshold problem.',
            explanation: 'Operational design.',
            testing: 'Have they been on call or designed SLOs.',
            commonWrong: 'One-size alerts to a shared channel.',
          },
          {
            kind: 'concept',
            question: 'How do you verify a recovery actually worked?',
            answer: 'Reconciliation: compare the recovered window’s row count, key aggregates, and cross-source counts against both the source and a known-good prior run (or the batch truth for hybrid pipelines). If it matches within tolerance, close the incident; if not, the fix was partial — re-run with the corrected window. An unreconciled recovery is an unfixed incident.',
            explanation: 'Verification discipline.',
            testing: 'Do they close incidents properly.',
            commonWrong: 'Declaring fixed because the pipeline ran.',
          },
          {
            kind: 'scenario',
            question: 'A revenue dashboard number has been quietly wrong for two weeks; nobody noticed until finance flagged it. What is the postmortem about?',
            answer: 'Root cause is almost always a missing quality metric: a semantic rule (revenue > 0, referential integrity to the dim, or one-definition-of-revenue) was not in the monitoring layer, so silent drift was invisible. Preventive change: add the semantic test to the dbt suite, add the corresponding monitoring metric with SLO and owner, and review whether other gold metrics have the same gap.',
            explanation: 'Root cause at the monitoring layer.',
            testing: 'Do they postmortem to a preventive mechanism.',
            commonWrong: 'Blaming "upstream data" or "the analyst".',
          },
          {
            kind: 'scenario',
            question: 'A producer team’s pipeline outage means a 4-hour gap in silver_orders. The contract says data may be late, never lost. Design and describe the recovery.',
            answer: 'Bronze is append-only and nothing was lost at the lake; the gap exists in silver. Recovery: once the producer resumes, replay the affected date window (or Kafka offsets) through the same idempotent silver MERGE keyed by event_id, verify with reconciliation against the source counts (the producer confirms what it re-published), update the freshness SLA status, and publish an incident note with the affected windows. The contract promise holds because the lake never lost data — the replay is idempotent.',
            explanation: 'Full recovery design under a contract constraint.',
            testing: 'Do they design for the actual contract.',
            commonWrong: 'Re-running the whole pipeline, or hoping the producer "sends it again" and calling it done.',
          },
          {
            kind: 'followup',
            question: 'How does monitoring differ for a streaming pipeline vs a batch one, in your design?',
            answer: 'Streaming has continuous metrics (consumer lag, quarantine rate, watermark progress) evaluated on the same monitoring layer, but the SLA is about "last processed event within N minutes of now" rather than "the last run succeeded". Batch has a freshness SLA per run window. Both use the same tiered alerting and runbook pattern; the difference is whether you watch state (stream) or a run cadence (batch).',
            explanation: 'Cross-paradigm monitoring design.',
            testing: 'Do they adapt patterns.',
            commonWrong: 'Trying to monitor a stream like a batch job.',
          },
        ],
        sources: [
          { label: 'SRE workbook (SLOs)', url: 'https://sre.google/workbook/implementing-slos/' },
          { label: 'dbt cloud notifications & observability', url: 'https://docs.getdbt.com/docs/deploy/job-notifications' },
        ],
      },
    ],
  },
  {
    id: 'data-m10',
    title: 'System Design (Data)',
    blurb: 'Ingestion at scale, real-time analytics, clickstream, log aggregation and reporting — fuller design-oriented lessons.',
    lessons: [
      {
        id: 'data-sysdesign-ingestion',
        title: 'Design: Ingestion at Scale',
        priority: 'must',
        minutes: 16,
        summary:
          'Scale ingestion from 10 sources through 10,000 events/sec to 1M events/sec without losing data: buffering, partitioning, idempotency, and the medallion lake as the landing zone.',
        sections: [
          {
            id: 'simple',
            title: 'The design brief',
            blocks: [
              {
                type: 'p',
                text: 'Requirements are usually: N sources (mobile SDKs, backend services, vendor APIs), throughput (say 50k events/sec peak, 10x burst capacity), durability (nothing lost), near-real-time availability (silver within 5 min), and cost discipline. The design is a classic pipeline: producers can’t talk to the lake directly; there is always a buffer.',
              },
              {
                type: 'analogy',
                text: 'The buffer is a loading dock: producers drop pallets there and walk away; trucks (stream processors) move them to the warehouse on a schedule. Without a dock, every delivery is a dedicated truck ride — fragile and expensive.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🏛️ Ingestion pipeline at scale',
                    note: 'Producers → buffer (Kafka/Kinesis) → stream processor → lakehouse → consumers. Every stage is horizontal, idempotent and independently scalable.',
                    children: [
                      { name: 'Producers (SDK / services)', note: 'Thin: send to buffer, no local state, retry with idempotency key. Client SDKs buffer locally to survive brief network blips, batch at 1–5s.' },
                      { name: 'Buffer (Kafka / Kinesis / Event Hubs)', note: 'RF=3, key-partitioned for per-entity ordering, retention 24–72h, compaction for keyed topics with state. This is the dock — durability and backpressure live here.' },
                      { name: 'Stream processor (Flink/Spark Structured Streaming)', note: 'Reads offsets from the buffer, applies contracts (quarantine), computes rolling aggregates, or lands to bronze/silver. Exactly-once via a transactional sink.' },
                      { name: 'Lakehouse (bronze/silver/gold)', note: 'Bronze: append-only raw as-received. Silver: typed, contract-enforced, MERGEed. Gold: business models. All Delta/Iceberg for ACID and time travel.' },
                      { name: 'Serving / consumers', note: 'Dashboards (warehouse), ML features, alerting (Kafka Streams), APIs. Each consumer group reads independently; each has its own lag and SLA.' },
                    ],
                  },
                },
              },
            ],
          },
          {
            id: 'internals',
            title: 'How each stage scales',
            blocks: [
              {
                type: 'steps',
                title: 'Stage-by-stage scaling decisions',
                steps: [
                  { title: 'Producers: batch + async + retry', detail: 'Batch 1–5s (linger.ms), async send, retries with idempotence on. Never write per-event synchronously — latency explodes and a transient blip backpropagates.' },
                  { title: 'Buffer: partition count for peak throughput', detail: 'Estimate partitions: peak_throughput / per_partition_sustainable_rate (a few MB/s). Leave headroom for key-skew by partitioning on a hash of a business key, and plan partition expansion (a heavier operation).' },
                  { title: 'Stream processor: parallelise by partition', detail: 'More input partitions = more parallelism (up to a limit). Backpressure from a slow sink propagates — monitor consumer lag and sink latency.' },
                  { title: 'Lakehouse: partition + compaction', detail: 'Target 128MB–1GB files; bronze partitioned by ingest hour, silver by business date. Enable optimizeWrite / compaction schedule to absorb streaming cadence.' },
                  { title: 'Consumers: independent groups', detail: 'Each downstream system has its own group with its own lag monitoring, so one slow consumer does not backpropagate into ingestion.' },
                ],
              },
              {
                type: 'code',
                lang: 'python',
                caption: 'Producer-side idempotent batching for high-throughput ingestion',
                code: `from confluent_kafka import Producer
import json, time

conf = {
    "bootstrap.servers": "broker:9092",
    "acks": "all",                         # durability
    "enable.idempotence": True,            # dedup on broker for retries
    "linger.ms": 5,                        # batch for throughput
    "batch.num.messages": 1000,
    "compression.type": "lz4",
}
p = Producer(conf)

def deliver_cb(err, msg):
    if err is not None:
        # producer-side retry with idempotence + broker dedup is enough
        # for transient failures; log persistent ones
        log.error(f"delivery failed: {err} key={msg.key()}")

def ingest(events):
    # events: list of dicts, each already carrying event_id (idempotency key)
    for ev in events:
        p.produce(
            topic="events",
            key=ev["user_id"].encode(),     # per-user ordering
            value=json.dumps(ev).encode(),
            on_delivery=deliver_cb,
        )
    p.poll(0)   # serve ack callbacks; flush() before process exit
    # (flush once per batch, not per event, for throughput)`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The classic mistake',
                text: 'Writing directly from producers to a lake table (no buffer) — you lose ordering, retries become dangerous (no idempotency anchor), a lake outage backpropagates to producers, and throughput is capped by file-writing overhead. The buffer is not optional at scale.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Ingestion design decision',
                  options: ['Kafka + Spark Structured Streaming', 'Direct lake write', 'Batch polling only', 'Cloud-native (Kinesis + Glue)'],
                  scenarios: [
                    { scenario: '30k events/sec from 200 mobile clients + 10 backend services; per-user ordering needed.', correct: 0, explanation: 'Kafka as durable buffer with per-key partitioning, Spark Structured Streaming for the lake path: this is the canonical high-throughput ingestion design.', wrong: { 1: 'Producer-to-lake loses ordering anchors, retries become dangerous, lake outages backpropagate.', 2: 'Batch polling alone cannot sustain a per-second SLA at 30k events/sec.', 3: 'Cloud-native works but the AWS-estate choice locks you into Kinesis-specific semantics; Kafka is the neutral default at this scale.' } },
                    { scenario: '5 events/sec from 1 internal service, analytics freshness of 1 hour is acceptable.', correct: 2, explanation: 'A simple batch poll (Airflow task every 5-15 min) is far cheaper and simpler than a streaming stack — right-sizing is part of the design skill.', wrong: { 0: 'A Kafka+Spark stack for 5 events/sec is operational overkill and cost.', 3: 'Kinesis adds streaming infra without need.', 1: 'Direct lake write is risky even at small scale (no ordering anchor).' } },
                    { scenario: '500k events/sec peak, 10x burst tolerance, per-customer ordering required.', correct: 3, explanation: 'Kinesis/Kafka cloud-native with partition scaling to burst capacity, managed stream processing — the cloud-native path frees you from broker ops at this scale.', wrong: { 0: 'Self-managed Kafka at 500k events/sec demands real ops capacity; cloud-native is often the better fit.', 2: 'Batch polling cannot absorb a 500k burst.', 1: 'Producer-to-lake would collapse in seconds, no ordering anchor.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'In a design interview I would sketch the pipeline, then call out: (1) partition key choice for ordering, (2) retention and compaction on the buffer, (3) exactly-once sink with MERGE keyed on event_id, (4) partition/file sizing for the lake, (5) monitoring (consumer lag, quarantine rate, freshness) as a first-class deliverable. Those five points cover 80% of the scoring rubric.',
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
                  'Backpressure: slow downstream propagating to upstream — mitigated by buffer capacity.',
                  'Retention: how long the buffer keeps records (time/size based).',
                  'Exactly-once sink: idempotent MERGE keyed on event_id.',
                  'OptimizeWrite / compaction: hygiene that keeps lake files at target size under streaming cadence.',
                  'Consumer group per consumer: independent lag, independent backpressure.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'A buffer (Kafka/Kinesis) between producers and the lake is not optional at real throughput.',
          'Producer-side: batch + async + idempotence, with a business key chosen for the ordering you need.',
          'Stream processing parallelises by partition; monitor consumer lag and sink latency.',
          'Lake side: partition by low-cardinality columns, target file sizes, schedule compaction.',
          'Consumers are independent groups — one slow dashboard does not backpropagate into ingestion.',
        ],
        terminology: [
          { term: 'Backpressure', def: 'Downstream slowness propagating upstream' },
          { term: 'Idempotency key', def: 'Business identifier enabling dedupe on re-runs' },
          { term: 'RF (replication factor)', def: 'Buffer durability level, typically 3' },
          { term: 'Compaction', def: 'Log or file-level consolidation for keyed streams' },
          { term: 'optimizeWrite', def: 'Delta/Spark feature for larger files on streaming writes' },
        ],
        mentalModel: 'Producers drop pallets on a loading dock; trucks move them to the warehouse — no dedicated rides.',
        thirtySecondAnswer:
          'At scale, the design is producers → buffer → stream processor → lakehouse → consumers, each stage horizontally scalable and idempotent. Producers batch, send async, and retry with idempotence; the buffer (Kafka/Kinesis) partition-keys by the business key whose order matters, with RF=3 and compaction for keyed topics. Stream processors read offsets, enforce contracts with a quarantine path, and MERGE into a lakehouse partitioned by low-cardinality columns with target file sizes and scheduled compaction. Consumers are separate groups with their own lag monitoring. Five deliverables in an interview: partition key choice, retention/compaction, exactly-once sink, lake file sizing, and observability (lag, quarantine rate, freshness SLA).',
        interview: [
          {
            kind: 'concept',
            question: 'Why does every high-throughput ingestion design have a buffer, and what specifically breaks without it?',
            answer: 'The buffer decouples producer rate from processor rate, absorbs bursts, enables retries/idempotency anchors and per-key ordering, and lets a lake outage be invisible to producers. Without it: a lake/warehouse outage backpropagates to app servers, retries have no anchor (duplicates or loss), there is no per-key ordering guarantee, and throughput is capped by file-writing overhead per producer.',
            explanation: 'Root-cause reasoning.',
            testing: 'Do they understand what the buffer really buys.',
            commonWrong: 'Treating Kafka as "just middleware" and skipping it for small pipelines.',
          },
          {
            kind: 'concept',
            question: 'How do you pick the partition key, and what is the trade-off?',
            answer: 'Pick the business key whose order you need within an entity (user_id, customer_id) — partition by it and all its updates arrive in order. The trade-off: a hot key creates a hot partition, and partition count decides max consumer parallelism (and rebalance granularity). Salting (key:sub) handles skew at the cost of cross-sub ordering; no key loses ordering entirely.',
            explanation: 'The core partition-key question.',
            testing: 'Do they make this decision consciously.',
            commonWrong: 'Defaulting to no key (round-robin) without realising ordering is lost.',
          },
          {
            kind: 'concept',
            question: 'How do you estimate partition count from throughput, and what happens when you need more later?',
            answer: 'Rough guide: partitions = peak_throughput_per_partition_sustainable_rate, with headroom (e.g. 50 MB/s per partition → 30 MB/s sustainable at 10 MB/s actual). Adding partitions later is heavier: existing keys are re-hashed across partitions (order per key preserved only if re-keying respects it), consumers must rebalance, and key distribution shifts. Many systems size for the load they expect in 12–24 months instead of today’s.',
            explanation: 'Operational sizing wisdom.',
            testing: 'Have they done capacity math.',
            commonWrong: 'Starting with too few partitions and not planning the expansion cost.',
          },
          {
            kind: 'scenario',
            question: 'Consumer lag is growing to 30 minutes; the lake path is 5 minutes behind SLA. Design your response.',
            answer: 'Diagnose: is lag even across partitions (throughput problem) or concentrated on a few (hot key)? Throughput: scale consumer parallelism up to the partition count, batch sink writes more efficiently, or increase partitions (heavier op). Hot key: salting or rebalancing the key. Sink bottleneck: batch MERGE to reduce per-record overhead, or route heavy consumers to a separate group. Fix at the real bottleneck, not by adding executors blindly.',
            explanation: 'Structured response to a real SLA breach.',
            testing: 'Operational diagnosis skill.',
            commonWrong: 'Adding consumers beyond the partition count, or blindly increasing sink concurrency.',
          },
          {
            kind: 'scenario',
            question: 'A mobile SDK producer is dropping events during network blips; 2% are lost. The contract says nothing may be lost. Options?',
            answer: 'Producer-side: local buffer + retry with exponential backoff, batch, and persist pending events to local disk so app kills don\'t lose them (the mobile SDK typically does this). Buffer-side: Kafka retention long enough for catch-up. Consumer-side: offset reset to earliest so nothing is skipped. In practice: the SDK is the place to fix, because a dropped event before it reaches the buffer is invisible to the data platform — the producer owns that loss.',
            explanation: 'Where the fix really belongs in the stack.',
            testing: 'End-to-end loss reasoning.',
            commonWrong: 'Trying to fix it in Kafka or the sink, but the loss is producer-side.',
          },
          {
            kind: 'followup',
            question: 'When would you pick a cloud-native stream (Kinesis/Pub-Sub) over self-managed Kafka at scale?',
            answer: 'When you want managed operations, elastic scaling, and cloud-native security — Kinesis/Pub-Sub/Event Hubs reduce ops burden considerably and give you managed partition scaling for bursts. The trade-offs: partition/throughput limits are less flexible, retention/compaction is usually less rich than Kafka log compaction, and the Kafka ecosystem (Connect, Streams, Schema Registry) is more mature. Small teams and bursty workloads → cloud-native; deep streaming pipelines with Connect/Registry → Kafka.',
            explanation: 'Architecture breadth in a real design.',
            testing: 'Do they design for the org, not just the tech.',
            commonWrong: 'Recommending Kafka reflexively, or not knowing the cloud options at all.',
          },
        ],
        sources: [
          { label: 'Kafka producer design', url: 'https://kafka.apache.org/documentation/#producerapi' },
          { label: 'Delta Lake optimizeWrite', url: 'https://docs.delta.io/latest/delta-streaming.html' },
          { label: 'Structured Streaming', url: 'https://spark.apache.org/docs/latest/structured-streaming-programming-guide.html' },
        ],
      },
      {
        id: 'data-sysdesign-rt-analytics',
        title: 'Design: Real-Time Analytics',
        priority: 'must',
        minutes: 15,
        summary:
          'Real-time analytics is "fresh numbers with sub-second queries": the design is a streaming computation into a serving store — Flink/Spark computing aggregates into a materialised table, plus a reconciliation path for correctness.',
        sections: [
          {
            id: 'simple',
            title: 'The design brief',
            blocks: [
              {
                type: 'p',
                text: 'Requirements are usually: dashboards and/or APIs reading counts/revenues/counts-per-dimension, with 5–60 seconds of freshness, point queries and scans, and correct historical numbers. The design question is: who computes, and who serves?',
              },
              {
                type: 'analogy',
                text: 'Real-time analytics is a stock ticker: the engine keeps computing running totals and pushing them to a board readers can look at instantly. The board (serving store) is small and fast; the engine (stream processor) is the one doing the arithmetic.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '⚡ Real-time analytics stack',
                    note: 'Stream engine computes, serving store serves. Two roles; keep them separate so serving is never blocked by computation.',
                    children: [
                      { name: 'Stream engine (Flink / Spark Structured Streaming)', note: 'Reads Kafka offsets, maintains incremental state with watermarks, writes to the serving store on a trigger cadence. Owns event-time correctness.' },
                      { name: 'Serving store', note: 'Low-latency dimensional aggregates: Druid, ClickHouse, Pinot, Redis, or a warehouse MV. Point queries ms-scale, scans seconds. This is a different store from the lake, for good reasons.' },
                      { name: 'Lakehouse (long-term gold)', note: 'Same data, batch modelled in Delta/Iceberg for historical reports, ML and reconciliation. Corrects any drift between the streaming fast path and the truth.' },
                      { name: 'Reconciliation job', note: 'Scheduled batch over a wider window compares streaming aggregates with batch aggregates; issues corrections to the serving store and lake tables.' },
                    ],
                  },
                },
              },
              {
                type: 'table',
                headers: ['Serving store', 'Strength', 'Weakness', 'Fit'],
                rows: [
                  ['ClickHouse', 'High-throughput dimensional aggregates; columnar', 'Less mature exactly-once/streaming ingest vs Pinot', 'Analytics-grade, fast scans'],
                  ['Apache Pinot', 'Real-time ingestion from Kafka; segment-based', 'Ops complexity', 'High-QPS dashboards, anomaly detection'],
                  ['Apache Druid', 'Stream-native, sub-second scans', 'Smaller ecosystem, more ops', 'Real-time OLAP'],
                  ['Redis (aggregates)', 'Very low latency, simple', 'Only tiny aggregates, limited scans', 'Real-time counters, rate limiting'],
                  ['Warehouse MV (Snowflake/BigQuery)', 'Governed, BI-native', 'Latency is batch-scale (seconds-minutes)', 'When freshness in minutes is fine'],
                ],
              },
            ],
          },
          {
            id: 'internals',
            title: 'How the pieces fit mechanically',
            blocks: [
              {
                type: 'steps',
                title: 'Streaming aggregates into a serving store',
                steps: [
                  { title: 'Read from the buffer, keyed appropriately', detail: 'Partition by the dimension you aggregate over so state is local and watermarks are manageable.' },
                  { title: 'Incremental state with watermarks', detail: 'Flink/Spark Streaming maintain an aggregation state (e.g. sums per key per window). Watermarks finalise windows and bound state memory.' },
                  { title: 'Sink to the serving store', detail: 'Upsert into ClickHouse/Pinot/Redis — these are not ACID, so exactly-once is achieved by idempotent upserts keyed on (dimension, window). Re-runs collapse duplicates.' },
                  { title: 'Keep a Delta/Iceberg gold table', detail: 'The same data, batch modelled in the lake: the source of truth for reporting and reconciliation. Streaming results are an optimisation, not the truth.' },
                  { title: 'Reconcile on a schedule', detail: 'A batch job recomputes a wider window and MERGEs into both the gold table and the serving store, correcting any streaming-side drift or missed late events.' },
                ],
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The reconciliation job is the piece most candidates forget: streaming aggregates drift (late events, rebalances, checkpoint restores), and a real-time product that is quietly wrong is worse than one that admits staleness. The hybrid architecture (streaming fast path + batch truth + reconciliation) is the standard production answer to both freshness and correctness.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Serving store choice',
                  options: ['ClickHouse', 'Pinot', 'Redis', 'Warehouse MV'],
                  scenarios: [
                    { scenario: '100 dashboards, aggregates over 3 dimensions, sub-second latency, 10k events/sec ingest.', correct: 0, explanation: 'ClickHouse: columnar MPP for dimensional aggregates at high ingest throughput and fast scans; well-suited for analytics-grade real-time serving.', wrong: { 2: 'Redis is fast but has limited scan/aggregation ability on multi-dimensional data.', 1: 'Pinot fits but is heavier ops for a simpler ingest pattern; ClickHouse is lighter here.', 3: 'A warehouse MV gives minutes-freshness, not sub-second.' } },
                    { scenario: 'Dashboard needs counts-per-flag per user, updated every 1-2 seconds, only a few counters.', correct: 2, explanation: 'Redis in-memory counters at 1-2 seconds freshness: simplest, lowest latency, tiny footprint. Overkill solutions are a sign of not right-sizing.', wrong: { 0: 'ClickHouse for a handful of counters is an oversized solution.', 1: 'Pinot adds an ops burden for a few counters.', 3: 'Warehouse MV cannot keep up with 1-2 second freshness.' } },
                    { scenario: 'Governed enterprise BI with 10-minute freshness and heavy SQL; team already runs Snowflake.', correct: 3, explanation: 'A warehouse MV in Snowflake: governed, BI-native, and 10-minute freshness is well within MV refresh latency — no new stack to operate.', wrong: { 0: 'ClickHouse would be a new store to operate for a 10-minute SLA the warehouse already delivers.', 1: 'Pinot is over-engineering for minutes-freshness.', 2: 'Redis serves API-grade counters, not governed BI joins.' } },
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
                text: 'A real real-time stack: Flink (Kafka source with watermarks, 1-min tumbling windows, upserts keyed on (region, window)) writes to ClickHouse; Delta/Iceberg gold tables hold the batch truth; an hourly reconciliation reads the lake, computes the same aggregates over the last 4 hours, and MERGEs corrections into ClickHouse with the business key. Dashboards on ClickHouse, weekly/monthly reports on the lake. The two paths converge over time, and the SLA is explicit.',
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
                  'Serving store: low-latency dimensional aggregates (ClickHouse/Pinot/Druid/Redis).',
                  'Incremental state: per-key/window aggregate state maintained by the stream engine.',
                  'Reconciliation: batch correction of streaming aggregates over a wider window.',
                  'Fast path vs slow path: streaming vs batch computation in a hybrid architecture.',
                  'SLA on freshness: the explicit contract between the streaming path and the business.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Real-time analytics = streaming computation + serving store; keep the two roles separate.',
          'Incremental state with watermarks bounds memory and finalises windows.',
          'Serving stores are not ACID — exactly-once is achieved via idempotent upserts keyed on (dimension, window).',
          'Always keep a batch gold table as truth, with a scheduled reconciliation path.',
          'Right-size the serving store: Redis for tiny counters, ClickHouse/Pinot for dashboards, warehouse MV for governed BI.',
        ],
        terminology: [
          { term: 'Serving store', def: 'Query-optimised store for dimensional aggregates' },
          { term: 'Incremental state', def: 'Stream-engine state for running aggregates' },
          { term: 'Reconciliation', def: 'Batch correction to converge streaming and truth' },
          { term: 'Fast path', def: 'Streaming computation path' },
          { term: 'Slow path', def: 'Batch modelling path in the lake' },
        ],
        mentalModel: 'A stock ticker: an engine computes the running figures, a board (serving store) shows them instantly — and a ledger reconciles both.',
        thirtySecondAnswer:
          'Design: a stream engine (Flink, Spark Structured Streaming) reading Kafka offsets, maintaining incremental aggregation state with watermarks, upserting into a serving store (ClickHouse/Pinot/Druid for dashboards, Redis for tiny counters, warehouse MV for governed BI). Serving stores are not ACID, so exactly-once means idempotent upserts keyed on (dimension, window). Always keep a Delta/Iceberg gold table as the batch truth, with a scheduled reconciliation job over a wider window merging corrections into both — the hybrid architecture is what makes the system both fresh and correct. Right-size the store to the query pattern.',
        interview: [
          {
            kind: 'concept',
            question: 'Why does a real-time analytics system need a separate serving store from a warehouse?',
            answer: 'Different workloads: serving needs ms-scale point queries on a small, pre-aggregated, hot dataset with continuous upserts, and is not ACID-reliant; a warehouse is second-to-minute batch-scale scans with governed ACID semantics, costlier per query, and less optimized for continuous upsert. You could serve from a warehouse MV at minutes of freshness — the right answer depends on the SLA, and putting both workloads on one system usually trades freshness and cost inefficiently.',
            explanation: 'Load-aware reasoning.',
            testing: 'Do they design for latency vs governance properly.',
            commonWrong: 'Trying to serve everything from a warehouse, or everything from Redis.',
          },
          {
            kind: 'concept',
            question: 'How do you get "effectively exactly-once" from a serving store that is not transactional?',
            answer: 'Idempotent upserts keyed on the business key + window (e.g. (region, window_start)) so a re-run of the same key/window collapses into a single row. The stream engine retries on failure; a reconciliation job with the same upsert keys corrects any residual drift. This is the standard pattern in ClickHouse/Pinot/Redis pipelines.',
            explanation: 'Concrete pattern.',
            testing: 'Do they know what effectively-once means without ACID.',
            commonWrong: 'Assuming the serving store "can be made transactional" or blindly trusting the streaming engine.',
          },
          {
            kind: 'concept',
            question: 'What does the reconciliation job actually do and why is it essential?',
            answer: 'It recomputes aggregates over a wider window from the batch truth (Delta/Iceberg) for the source of truth, compares with the streaming-path results, and MERGEs corrections into both the gold table and the serving store. It is essential because the streaming path drifts: late events beyond the watermark, checkpoint restores, rebalances, or engine bugs. Real users trust the number because the reconciliation guarantees convergence.',
            explanation: 'Correctness in a hybrid design.',
            testing: 'Do they design for the drift problem.',
            commonWrong: 'Treating the streaming path as truth.',
          },
          {
            kind: 'scenario',
            question: 'A dashboard number disagrees with the weekly batch report by 0.5%. What is your step-by-step diagnosis?',
            answer: 'Check first: is the dashboard reading the streaming store, and the report the gold table? Compare windows — is one including late-arriving events (a 2-hour reconciliation might catch what the 1-min watermark missed)? Compare dimension keys (a "unknown" bucket may absorb nulls differently). Check for duplicates in the streaming path (a rebalance or retry could have double-counted a window). The fix usually reveals which path drifted; the reconciliation job is what should have caught it.',
            explanation: 'Real hybrid-system debugging.',
            testing: 'Debugging of two-source drift.',
            commonWrong: 'Trusting one path as truth without comparing windows and dimensions.',
          },
          {
            kind: 'scenario',
            question: 'Design dashboard freshness SLA from scratch: what do you commit to and how do you measure it?',
            answer: 'Define an explicit metric: "for dimension X, the timestamp of the latest event reflected in the serving store, minus current time, p99 over 24h". Export it with ownership and alert at a threshold. Commit to a p99 SLA (e.g. 60s), not an average; measure in monitoring, not just from the stream engine. Then the reconciliation job is measured separately: "drift between streaming number and batch number over the same window, p99" — this is the metric that tells you the system is actually correct.',
            explanation: 'SLO design.',
            testing: 'Do they define SLOs rigorously.',
            commonWrong: 'Vagueness like "fast" or "real-time".',
          },
          {
            kind: 'followup',
            question: 'When would you NOT build a separate real-time path at all?',
            answer: 'When the serving pattern can be satisfied by minutes-freshness on a warehouse MV (governed BI), or when a batch job plus a small Redis-style cache covers the need. Avoid a full streaming stack for a use case that 10-minute MVs serve perfectly — the hybrid architecture is the answer when you need sub-minute freshness, and the batch path is the answer when you do not.',
            explanation: 'Judgement, not resume-driven architecture.',
            testing: 'Do they design for the actual need.',
            commonWrong: 'Building a real-time path reflexively.',
          },
        ],
        sources: [
          { label: 'ClickHouse docs', url: 'https://clickhouse.com/docs/en/' },
          { label: 'Apache Pinot', url: 'https://docs.pinot.apache.org/' },
          { label: 'Flink event time & watermarks', url: 'https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/' },
        ],
      },
      {
        id: 'data-sysdesign-clickstream',
        title: 'Design: Clickstream & Log Aggregation',
        priority: 'must',
        minutes: 15,
        summary:
          'Clickstream is the high-volume, schema-drifty, semi-structured event stream; logs are the append-only observability stream. Same pipeline shapes, different consumers and correctness needs.',
        sections: [
          {
            id: 'simple',
            title: 'The design brief',
            blocks: [
              {
                type: 'p',
                text: 'Two cousins: clickstream (user events from web/mobile SDKs, schema drifts every release, need sessionisation and funnel analysis) and log aggregation (server logs, mostly append-only, need search and retention). Design differs in how much you care about exactness: clickstream tolerates some dedupe-friendly duplication, log aggregation often accepts at-most-once semantics.',
              },
              {
                type: 'analogy',
                text: 'Clickstream is a shopping mall’s footfall: anonymous visitors, session patterns, funnel analysis. Log aggregation is the mall’s CCTV: append-only recordings, useful for replay and forensic search.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '🛰️ Clickstream pipeline',
                    note: 'SDKs → collector → buffer → bronze → silver → serving. Bronze tolerates, silver enforces, gold models.',
                    children: [
                      { name: 'SDKs (web/mobile)', note: 'Thin client with local buffer + retry; sends batches every 1-5s. Each event carries event_id (idempotency), user_id, session_id, event_ts (device or server time, documented), schema_version.' },
                      { name: 'Collector / edge service', note: 'Accepts batches, adds server_received_at, forwards to the buffer asynchronously. Stateless so it scales horizontally; no heavy processing here.' },
                      { name: 'Buffer (Kafka / Kinesis)', note: 'Partition by (user_id|session_id) for per-user ordering; retention 24-72h. Bronze as Delta/Iceberg to hold as-received rows, partitioned by ingest hour.' },
                      { name: 'Silver (typed events)', note: 'Delta table with schema contract, quarantine for violations, dedupe MERGE by event_id. Sessionisation via window functions: new session when gap > 30 min.' },
                      { name: 'Gold (sessions, funnels)', note: 'Session-grain table, funnel steps, and pre-aggregated metrics. Also a separate event-time keyed topic for real-time alerting.' },
                      { name: 'Serving / consumers', note: 'Dashboards on the warehouse; real-time alerting (abuse detection) via a streams path; ML features via a feature store keyed on user/session.' },
                    ],
                  },
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The clickstream design is dominated by two decisions: which key to partition on (user_id vs session_id — per-user order vs per-session order), and how to handle server_timestamp vs device timestamp (clock skew, device clocks wrong, late uploads from offline sessions). Get those wrong and you get silent mis-attribution or duplicated sessions.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Sessionisation, dedupe and clock skew',
            blocks: [
              {
                type: 'code',
                lang: 'sql',
                caption: 'Sessionisation with explicit gap handling and device-clock skew margin',
                code: `-- Sessionise: new session after 30 min of inactivity, with a skew margin
WITH ordered AS (
  SELECT
    user_id, session_id_client, event_id, event_ts, server_received_at,
    LAG(event_ts) OVER (
      PARTITION BY user_id, session_id_client ORDER BY event_ts
    ) AS prev_ts
  FROM silver_events
  WHERE event_ts BETWEEN :window_start - INTERVAL '2' HOUR
                     AND :window_end
),
flagged AS (
  SELECT *,
    CASE
      WHEN prev_ts IS NULL
        OR event_ts - prev_ts > INTERVAL '30' MINUTE
      THEN 1 ELSE 0
    END AS is_new_session
  FROM ordered
),
numbered AS (
  SELECT *,
    SUM(is_new_session) OVER (
      PARTITION BY user_id, session_id_client
      ORDER BY event_ts
      ROWS UNBOUNDED PRECEDING
    ) AS session_seq
  FROM flagged
)
SELECT
  user_id, session_id_client, session_seq,
  MIN(event_ts) AS session_start,
  MAX(event_ts) AS session_end,
  COUNT(*)      AS events,
  -- flag rows whose device clock is suspicious vs server time
  MAX(ABS(TIMESTAMPDIFF(SECOND, event_ts, server_received_at))) AS max_skew_seconds
FROM numbered
GROUP BY 1, 2, 3;`,
              },
              {
                type: 'steps',
                title: 'Handling clock skew and duplicate SDK retries',
                steps: [
                  { title: 'Trust, but bound, device clocks', detail: 'Event_ts from a device can be minutes off, and offline events uploaded later have big gaps. Capture both device event_ts and server_received_at; document the semantics; flag rows where |event_ts - server_received_at| exceeds a tolerance for review.' },
                  { title: 'Idempotency by event_id', detail: 'The SDK generates a UUID per event and the collector forwards it unchanged; bronze stores it as-is, silver MERGEs on it. Duplicates from a retry collapse at the sink, never at the source.' },
                  { title: 'Offline sessions', detail: 'A device may upload 20 minutes of events in one batch hours later. Sessions are still correct because sessionisation keys on user + session_id, and event_ts is what defines the window — not server_received_at.' },
                  { title: 'Schema drifts per release', detail: 'Contract: additive fields are auto-accepted (bronze tolerates, silver picks up), renames/type changes are breaking and versioned. An event_schema_version column tracks evolution, and old events replay correctly from bronze.' },
                ],
              },
              {
                type: 'qa',
                question: 'Where do you put freshness: on the silver table, gold table, or a serving metric?',
                answer: 'On the serving metric that the business depends on — typically "last event in gold table is within N minutes of now", tracked in monitoring with an owner. A gold table can be "fresh" in the sense of its latest ETL run, but the actual business SLA is about what a dashboard can display.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Log aggregation vs clickstream',
                  options: ['Clickstream with user partitioning', 'Log aggregation with host partitioning', 'Shared buffer for both', 'Direct-to-lake writes'],
                  scenarios: [
                    { scenario: 'Web + mobile clickstream, sessionisation for funnels, real-time abuse alerting on suspicious patterns.', correct: 0, explanation: 'Partition by user_id (or session_id) for per-session order; streaming path for abuse alerting with a separate consumer group; batch path for funnels — a hybrid design.', wrong: { 1: 'Log-partitioning semantics are for host logs, not user sessions.', 2: 'Clickstream and log pipelines have different consumers and fidelity needs; sharing the buffer couples them.', 3: 'Direct writes lose ordering anchors and retry safety.' } },
                    { scenario: 'Server logs from 5k hosts, mostly for forensic search, occasional "last hour" alerting.', correct: 1, explanation: 'Log aggregation: partition by host/app, append-only, tolerate at-most-once semantics (some loss acceptable) — the search store (Elasticsearch/OpenSearch, S3+Parquet, Loki) is the primary consumer, not a real-time path.', wrong: { 0: 'User-partitioned semantics are irrelevant for host logs.', 3: 'Direct-to-lake writes lack an ordering anchor and make retry semantics unclear.' } },
                    { scenario: 'A single topic receives both app events and service logs to "simplify" the stack.', correct: 2, explanation: 'Shared buffer is the wrong cut: different consumers, different retention, different fidelity and different keys. Keep clickstream and logs in separate topics/streams with their own contracts.', wrong: { 0: 'Only one part (clickstream) is served by that answer; logs need host semantics.', 1: 'Host partitioning would not serve the clickstream sessionisation.', 3: 'Direct writes compound the problem.' } },
                  ],
                },
              },
              {
                type: 'p',
                text: 'Log aggregation architecture: hosts ship logs (Filebeat/Fluentd/Vector) to a buffer, a processor (Spark Flink batch or streaming) writes to Parquet in a lake partitioned by (application, day), and a search layer (OpenSearch, Loki) provides fast queries; retention of 30–90 days in the search layer with older data in cheap lake storage for replay. This pattern is everywhere because search-layer cost is what you tune.',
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
                  'Sessionisation: grouping events into sessions by an inactivity gap.',
                  'event_id: per-event idempotency key, generated at the SDK.',
                  'Server_received_at vs event_ts: when the server saw it vs when the device claims it happened.',
                  'Offline session: events batch-uploaded after a connectivity gap.',
                  'Funnel: sequence of steps a user may progress through.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Clickstream: partition by user/session for order; event_id gives you per-event idempotency at the sink.',
          'Capture both device event_ts and server_received_at; clock skew and offline uploads are normal.',
          'Schema drifts are a contract problem, not a pipeline problem — additive vs breaking with a version column.',
          'Log aggregation: host partitioning, search-layer cost tuning, 30–90 days retention vs lake for replay.',
          'Keep clickstream and log pipelines separate: different consumers, fidelity and keys.',
        ],
        terminology: [
          { term: 'Sessionisation', def: 'Grouping events into sessions by gap' },
          { term: 'event_id', def: 'Per-event idempotency key from the SDK' },
          { term: 'Offline session', def: 'Events uploaded in a batch after a connectivity gap' },
          { term: 'Funnel', def: 'Sequential steps in a user journey' },
          { term: 'Clickstream', def: 'User-behaviour event stream from SDKs' },
        ],
        mentalModel: 'Shopping mall footfall vs CCTV — clickstream needs session patterns, logs need forensic replay.',
        thirtySecondAnswer:
          'Clickstream: SDKs batch with retries and event_id, a stateless collector forwards to a buffer partitioned by user/session_id, bronze stores as-received Delta partitioned by ingest hour, silver MERGEs by event_id and sessionises with a 30-min gap rule, gold builds session and funnel tables, and a separate streaming consumer group handles real-time alerting. Capturing both event_ts and server_received_at is essential because of clock skew and offline sessions. Log aggregation: host-partitioned append-only stream to a lake and a search layer (OpenSearch/Loki), 30–90 days of hot retention with cheaper lake replay, at-most-once semantics acceptable. Keep the two pipelines separate — different consumers, contracts, and partitioning semantics.',
        interview: [
          {
            kind: 'concept',
            question: 'How do you handle a user who is offline for 30 minutes and then uploads 200 events in one batch?',
            answer: 'Events keep per-event event_ts from the device; the collector forwards them as one batch into the buffer; bronze stores them all on ingestion time; silver sessionises on event_ts (the gap rule still holds — one session because all events are within 30 min of each other); the dashboard sees this session when it lands. The server_received_at metadata documents when the batch arrived, but the business time is event_ts. No data is lost or mis-ordered because sessionisation keys on user/session_id.',
            explanation: 'Real edge-case design.',
            testing: 'Do they reason about offline sessions.',
            commonWrong: 'Using server_received_at as the session key or dropping "old" events as stale.',
          },
          {
            kind: 'concept',
            question: 'Why is schema change on clickstream harder than on a relational table?',
            answer: 'Producers are SDKs in apps (no coordinated deploy), versions coexist in the wild, and devices may be stale for weeks. Contract-wise, additive fields are auto-accepted (with a schema_version column), renames/type changes are breaking, and bronze tolerates so historical replays still work. A relational table has a tighter control loop; an SDK fleet does not — hence tolerance at bronze plus a contract on silver.',
            explanation: 'Fleet evolution reality.',
            testing: 'Do they understand SDK-driven schema drift.',
            commonWrong: 'Treating clickstream schema changes like internal API changes.',
          },
          {
            kind: 'concept',
            question: 'How does log aggregation differ from clickstream in its correctness requirements?',
            answer: 'Logs are append-only, mostly single-writer (a host), and used for forensic search — occasional loss or duplication is tolerable and rarely detectable; at-most-once semantics can be acceptable. Clickstream is user-journey data where duplicates or lost events corrupt funnels and revenue attribution and need idempotent event_id + reconciliation. Same pipeline shape, different fidelity contract.',
            explanation: 'Requirement-level distinction.',
            testing: 'Do they see the contract difference.',
            commonWrong: 'Applying identical guarantees to both.',
          },
          {
            kind: 'scenario',
            question: 'A marketing dashboard shows 12% more sessions than the previous pipeline. Diagnose.',
            answer: 'Check: (1) did the new pipeline introduce a different session gap rule or a different key (user vs device)? (2) is server_received_at being used as event_ts, collapsing multi-day sessions; (3) are duplicates from SDK retries not being deduped (event_id MERGE missing) — a 12% inflation is a classic duplicate signature; (4) is offline-session batching double-counting (same user/session being split by ingestion time rather than event time)?',
            explanation: 'Real data-attribution debugging.',
            testing: 'Do they debug attribution methodically.',
            commonWrong: 'Assuming one cause without comparing computation definitions side-by-side.',
          },
          {
            kind: 'scenario',
            question: 'Logs and events currently go to separate Kafka clusters; cost pressure says merge. What is your recommendation?',
            answer: 'Recommend against merging at the infrastructure level if the fidelity/key semantics and consumers differ — the "simplification" couples unrelated failure modes and consumers. Migrate to a single broker infrastructure but separate topics with their own configs (retention, compaction, partitions) is the honest cut. If budget pressure is real, the right lever is retention sizing and compaction per topic, not collapsing the pipelines.',
            explanation: 'Cost and architecture reasoning.',
            testing: 'Do they see where not to cut.',
            commonWrong: 'Merging pipelines because "it is cheaper".',
          },
          {
            kind: 'followup',
            question: 'How do you serve real-time fraud detection on clickstream without doubling the pipeline cost?',
            answer: 'Reuse the same Kafka topics: a separate consumer group in the streaming path consumes the same stream for fraud (Kafka Streams/Flink with a keyed state store); dedupe and sessionisation are shared via the silver model. Do not double-ingest; one buffer with multiple consumer groups gives you both consumers without duplicate infrastructure cost.',
            explanation: 'Cost-efficient design reuse.',
            testing: 'Do they design for cost efficiency.',
            commonWrong: 'Building a second ingestion path for the same events.',
          },
        ],
        sources: [
          { label: 'Confluent Kafka Streams', url: 'https://kafka.apache.org/documentation/streams/' },
          { label: 'Vector / log aggregation', url: 'https://vector.dev/docs/' },
          { label: 'OpenSearch docs', url: 'https://docs.opensearch.org/latest/' },
        ],
      },
      {
        id: 'data-sysdesign-reporting',
        title: 'Design: Reporting & BI Architecture',
        priority: 'must',
        minutes: 13,
        summary:
          'Reporting is the last mile: a governed serving layer with star schemas or dbt models, semantic layer, materialised views, and clear SLAs — designed for concurrency and cost, not raw throughput.',
        sections: [
          {
            id: 'simple',
            title: 'The design brief',
            blocks: [
              {
                type: 'p',
                text: 'Requirements: many dashboards (tens to hundreds), some with point queries per user, some with heavy scans, some executive-level weekly, some operational hourly. Governed: one definition of "revenue". Cost-conscious. Reliable: a broken dashboard is a business incident.',
              },
              {
                type: 'analogy',
                text: 'The reporting layer is a public library reading room: fast to access, well catalogued, and never confused with the warehouse itself. People browse comfortably, but no one is doing heavy shelving in the reading room.',
              },
              {
                type: 'diagram',
                id: 'clicktree',
                props: {
                  root: {
                    name: '📈 Reporting stack',
                    note: 'Gold tables → semantic layer → dashboards. Every layer is a contract with a clear owner and SLA.',
                    children: [
                      { name: 'Gold tables (warehouse)', note: 'Star schemas / dbt models at a defined grain: fact_sales, dim_customer, dim_date. Contracted with dbt tests; partitioned/clustered for BI access patterns.' },
                      { name: 'Semantic layer', note: 'A shared metric definition layer (dbt metrics, LookML, Cube) so "revenue" is one definition across every dashboard, not five dialects.' },
                      { name: 'Materialised views / aggregates', note: 'Hot aggregates precomputed for dashboards; MV refresh or incremental dbt models, sized by query frequency and change rate.' },
                      { name: 'Dashboards (BI tool)', note: 'Looker/Tableau/Power BI/Metabase. Each dashboard declares its data freshness SLA and its owner so a broken number is an assignment, not a mystery.' },
                      { name: 'Monitoring / SLOs', note: 'Freshness, volume drift, cost per query, MV refresh success, contract test status — quality metrics as SLOs with paging.' },
                    ],
                  },
                },
              },
              {
                type: 'callout',
                tone: 'why',
                text: 'The reporting layer’s defining constraints are concurrency and cost, not throughput. A dashboard hitting a large raw fact table is the most expensive query in most warehouses; a well-designed gold layer with MVs and a semantic layer turns a 20-second scan into a 1-second hit on a small aggregate table — that is the whole point of the layer.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Designing for concurrency and cost',
            blocks: [
              {
                type: 'steps',
                title: 'From gold to dashboard',
                steps: [
                  { title: 'Define the grain per gold table', detail: 'Every fact has an explicit grain. BI tools generate star-joins; the schema assumes your dims are small and your facts are narrow. Grain is the contract.' },
                  { title: 'Model in dbt with tests and documentation', detail: 'SQL models with unique/not_null/relationship tests and docs become the governed definitions — a contract on every dashboard column.' },
                  { title: 'Semantic layer for shared metrics', detail: 'One dashboard says "revenue" = SUM(revenue) over fact_sales; the semantic layer prevents five dashboards from defining "revenue" differently (with or without coupons, etc.) — this is the single biggest organisational win.' },
                  { title: 'MVs for hot aggregates', detail: 'Daily revenue by region, top-N SKUs, unique visitors: precompute in a materialised view / incremental dbt model, with a refresh SLA; the dashboard reads the MV, not the raw fact.' },
                  { title: 'Concurrency and cost control', detail: 'Separate virtual warehouses / WLM queues for dashboard vs ETL; auto-suspend; cost per query metrics; BI tool caching where it helps.' },
                ],
              },
              {
                type: 'code',
                lang: 'sql',
                caption: 'dbt model: incremental gold fact with tests (a common reporting-layer unit)',
                code: `-- models/marts/fact_sales.sql
{{ config(
    materialized='incremental',
    unique_key='sale_id',
    incremental_strategy='merge',
    partition_by={'field': 'order_ts', 'granularity': 'day'}
) }}

SELECT
  s.sale_id, s.customer_key, s.product_key, s.date_key,
  s.revenue, s.discount,
  c.segment, p.category
FROM {{ ref('stg_sales') }} s
JOIN {{ ref('dim_customer') }} c ON c.customer_key = s.customer_key
JOIN {{ ref('dim_product')  }} p ON p.product_key  = s.product_key
{% if is_incremental() %}
  WHERE s.order_ts >= (SELECT MAX(order_ts) FROM {{ this }}) - INTERVAL '2 hours'
{% endif %}

-- schema.yml (contract on gold)
version: 2
models:
  - name: fact_sales
    columns:
      - name: sale_id
        tests: [unique, not_null]
      - name: revenue
        tests:
          - not_null
          - dbt_utils.accepted_range:
              min_value: 0            # revenue is never negative
      - name: customer_key
        tests:
          - relationships:
              to: ref('dim_customer')
              field: customer_key`,
              },
              {
                type: 'qa',
                question: 'Why is a semantic layer (dbt metrics / LookML / Cube) worth the effort?',
                answer: 'Because one business metric must have one definition across dashboards and analysts — "revenue" without coupons vs with coupons will otherwise silently diverge in two dashboards and become a credibility crisis. A semantic layer makes the definition executable, testable, and reviewed, rather than tribal knowledge.',
              },
              {
                type: 'diagram',
                id: 'picker',
                props: {
                  title: 'Serving decision',
                  options: ['MVs in warehouse', 'Raw fact scans', 'ClickHouse', 'Redis counter'],
                  scenarios: [
                    { scenario: 'Daily revenue by region, 40 dashboards, minutes-freshness SLA.', correct: 0, explanation: 'Warehouse MV (or dbt incremental model) for a hot, governed aggregate: cheap, BI-native, with a refresh SLA tied to the contract.', wrong: { 2: 'ClickHouse adds a serving store when the warehouse already handles a minutes-freshness SLA with governance.', 1: 'Scanning raw facts per dashboard refresh is expensive and slow at this QPS.', 3: 'Redis for governed BI aggregates is the wrong cut.' } },
                    { scenario: 'An ops console shows current active users (updated every 5 seconds).', correct: 3, explanation: 'Redis-style counter: tiny real-time aggregate at API latency; a warehouse is seconds-to-minutes and too expensive for a 5-second refresh loop.', wrong: { 0: 'MV refresh cannot sustain a 5-second update loop.', 2: 'ClickHouse for a single counter is an oversized solution.', 1: 'Scanning a fact table at a 5-second cadence is cost suicide.' } },
                    { scenario: 'A CFO needs a quarterly board pack: 10 metrics, correct and audited, low QPS.', correct: 1, explanation: 'Direct, governed gold-table queries in the warehouse — the semantic layer and dbt tests are the correctness mechanism; QPS is low enough that MVs add complexity without need.', wrong: { 2: 'ClickHouse for 10 quarterly metrics is an absurd over-design.', 3: 'Redis for board metrics is the wrong kind of store entirely.' } },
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
                text: 'In a real reporting stack: gold tables as dbt models with tests, a semantic layer on top (dbt metrics or LookML) so cross-team metrics are shared, MVs/incremental models for the 20 hot aggregates, dashboards in Looker or Metabase each with an owner and a freshness SLA, and a cost dashboard for the warehouse. Every layer has a metric — freshness, cost per query, test status — exported to monitoring. "Broken dashboard" is a paging incident, not a mystery.',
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
                  'Gold table: business-ready model at a defined grain.',
                  'Semantic layer: shared, executable metric definitions (dbt metrics, LookML, Cube).',
                  'MV refresh SLA: the committed cadence for a materialised view.',
                  'SLO on freshness: p99 staleness committed to consumers.',
                  'Cost per query: warehouse-level per-query cost metric exported for tuning.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'The reporting layer is designed for concurrency and cost, not raw throughput.',
          'Grain is the contract on every gold table; dims small, facts narrow, BI optimised.',
          'A semantic layer prevents "revenue" from having five definitions across dashboards.',
          'MVs and incremental models turn 20-second scans into 1-second hits on hot aggregates.',
          'Every dashboard has an owner and a freshness SLA; monitoring makes a broken number an assigned incident.',
        ],
        terminology: [
          { term: 'Gold table', def: 'Business-ready model at an explicit grain' },
          { term: 'Semantic layer', def: 'Shared metric definition layer' },
          { term: 'MV refresh SLA', def: 'Committed cadence for precomputed aggregates' },
          { term: 'Cost per query', def: 'Warehouse metric used to surface dashboard costs' },
          { term: 'SLO on freshness', def: 'p99 staleness committed to consumers' },
        ],
        mentalModel: 'A public reading room: catalogued, fast to access, never confused with the shelving warehouse.',
        thirtySecondAnswer:
          'Reporting architecture: gold tables with explicit grain as dbt models with tests, a semantic layer so one metric has one definition across dashboards, MVs/incremental models for the 20 hot aggregates (turning second-scale scans into ms-scale hits), dashboards with owners and freshness SLAs, and monitoring exporting freshness/cost/test SLOs. Concurrency and cost are the design constraints — separate warehouses/WLM queues for dashboards vs ETL, auto-suspend, and cost-per-query surfaced. The one metric one definition rule (semantic layer) is the biggest organisational win; the MV layer is the biggest performance win; the SLA-with-owner layer is what makes a broken number an assigned incident instead of a mystery.',
        interview: [
          {
            kind: 'concept',
            question: 'Why is a semantic layer worth building, and what is the cost of skipping it?',
            answer: 'It enforces one definition of each business metric across dashboards, analysts and teams — "revenue" computed the same way everywhere, with a reviewed, testable definition. Skip it and you get the classic divergence: two dashboards with different coupon handling, a credibility crisis, and an engineer spending their week reconciling numbers across tools. The semantic layer is cheap relative to the damage it prevents.',
            explanation: 'Organisational design reasoning.',
            testing: 'Do they understand reporting from the business side.',
            commonWrong: 'Treating semantic layers as "another tool to learn" rather than a governance mechanism.',
          },
          {
            kind: 'concept',
            question: 'When do you add materialised views, and when are they a waste?',
            answer: 'Add them when a specific aggregate is queried far more often than it changes (e.g. revenue by day/region refreshed daily, queried hundreds of times) — the MV is a 100x+ win. They are waste when the underlying table changes faster than the dashboard is read, when the MV covers most of the source table, or when the query is already fast enough (cost of maintaining the MV outweighs the scan).',
            explanation: 'Cost-benefit precision.',
            testing: 'Do they reason about precomputation cost.',
            commonWrong: 'Treating MVs as a universal speed knob.',
          },
          {
            kind: 'concept',
            question: 'How does grain discipline make BI dashboards faster and more correct?',
            answer: 'A defined grain means one fact row has one meaning, and every metric is a straightforward SUM/COUNT over the right rows. Without it, an analyst can compute "revenue" as a join that fans out rows (double-counted), and no one can tell. With grain, dimensions join cleanly, metrics are deterministic, and the star schema is optimised by columnar engines for exactly this access pattern.',
            explanation: 'The modelling-to-BI bridge.',
            testing: 'Do they see modelling as a correctness mechanism.',
            commonWrong: 'Thinking grain is an academic modelling detail.',
          },
          {
            kind: 'scenario',
            question: 'Two teams produce conflicting "active users" in two dashboards. What do you do?',
            answer: 'Find the definitions first: the disagreement is almost always a definitional gap (30-day rolling vs calendar month, deduped by user_id vs session, one including anonymised). Propose a semantic layer definition with an owner, migrate both dashboards to it, add a regression test that computes both definitions and fails if they diverge. This is the semantic-layer argument made concrete.',
            explanation: 'Real organisational problem.',
            testing: 'Do they resolve at the definition level.',
            commonWrong: 'Picking a winner by intuition or tweaking one dashboard.',
          },
          {
            kind: 'scenario',
            question: 'A dashboard’s query is 20 seconds and the team asks "can we make it 2 seconds?" What are your options, in order of cost?',
            answer: 'In cost order: (1) prune — partition/cluster the table by the dashboard’s filter columns; (2) projection pushdown — make sure the BI tool is only selecting needed columns; (3) MV / incremental model of the specific aggregate; (4) separate warehouse/WLM queue so it does not fight other workloads; (5) a dedicated serving store (ClickHouse/Pinot) only if the SLA genuinely requires sub-second with a high QPS pattern that a warehouse cannot serve economically.',
            explanation: 'Incremental cost ladder.',
            testing: 'Are they cost-conscious in their tuning.',
            commonWrong: 'Recommending a new serving store as a first response.',
          },
          {
            kind: 'followup',
            question: 'How do you prove a dashboard is correct, not just fast?',
            answer: 'Contracts on gold: dbt tests on keys, ranges, and referential integrity; semantic layer metrics versioned and reviewed; a regression suite comparing the current run to a snapshot of a known-good previous run (row counts + key aggregates); and a lineage view so an analyst can see exactly which tables produce the number. Correctness is a test suite, not a dashboard’s visual appearance.',
            explanation: 'Do they design for correctness or only performance.',
            testing: 'Do they think about verification.',
            commonWrong: 'Only talking about query latency.',
          },
        ],
        sources: [
          { label: 'dbt metrics', url: 'https://docs.getdbt.com/docs/build/metrics' },
          { label: 'Snowflake MVs', url: 'https://docs.snowflake.com/en/user-guide/views-materialized' },
          { label: 'BigQuery MVs', url: 'https://cloud.google.com/bigquery/docs/materialized-views-intro' },
        ],
      },
    ],
  },
]

