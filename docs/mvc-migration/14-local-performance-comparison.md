# Exploratory local before/after performance comparison

Status: **measured; performance acceptance remains open**. Query counts and synthetic data are preserved, but these runs do not justify a no-regression claim for latency/CPU.

Two disposable-cluster runs measured 2,880 reads per version per run (11,520 measured requests total), plus warmup. Each uses eight endpoints, concurrency 1/8, three repetitions and 60 samples per endpoint per repetition, with 16 warmup requests per endpoint. Initial run order: before → after. Repeat order: after → before. Each pair used identical state verified by before/after hashes; separate runs have separately generated, equally shaped synthetic fixtures.

The before entry was recovered from the original repository revision and its full source hash checked against the audit. Its imports were rebased to the same compiled preserved helpers/libraries, with an SMTP sink and query-event Prisma subclass. The migrated app receives the same instrumented client and sink. No real email or external frontend request was sent. The benchmark is steady read traffic, not original-vs-new bootstrap timing or full end-to-end production load. All responses were checked for HTTP 200 and fully consumed; raw schema/authorization equivalence is covered separately by characterizations, not inferred from this benchmark.

Platform: win32 10.0.26300, x64; 12th Gen Intel(R) Core(TM) i7-12700H, 20 logical CPUs, 15.63 GiB RAM; Node v22.23.1; PostgreSQL 18.3 on x86_64-windows, compiled by msvc-19.44.35223, 64-bit. No CPU affinity/power mode/OS background load control was enforced. PostgreSQL and the load generator are excluded from backend process CPU/RSS figures. RSS/heap are sampled at batch boundaries, not OS peak or a memory leak test. KEEP_ALIVE_INTERVAL=0 in both variants.

Fixture cardinalities: user=2, customer=51, call=102, carryInService=1, salesEntry=21, salesLog=62, order=42, notification=20, brand=1, brandProduct=1, deletionHistory=2, serviceDeletionHistory=0, orderHold=1, publicAccessToken=0, authAttempt=0. The repeat artifact contains a sanitized synthetic snapshot (password/secret hashes omitted), raw durations, schema/lock/source digests and complete batch metrics. It is not a production data export.

## Reverse-order run detail

Each percentile below is the median of the three per-batch percentiles, in milliseconds, shown before / after. It is not a pooled percentile across all samples. P99 on 60-sample batches is particularly noisy.

| Endpoint | Concurrency | P50 before / after | P95 before / after | P99 before / after | SQL queries/request before / after |
|---|---:|---:|---:|---:|---:|
| /auth/me | 1 | 15.28 / 15.25 | 16.76 / 16.30 | 17.22 / 17.09 | 1 / 1 |
| /auth/me | 8 | 6.26 / 4.21 | 16.40 / 7.79 | 20.85 / 8.12 | 1 / 1 |
| /calls | 1 | 15.36 / 15.37 | 18.94 / 17.05 | 21.44 / 20.89 | 2 / 2 |
| /calls | 8 | 23.38 / 14.51 | 32.36 / 38.98 | 54.87 / 44.43 | 2 / 2 |
| /customers/2/history?limit=10 | 1 | 15.29 / 15.25 | 17.70 / 16.74 | 18.40 / 17.93 | 4 / 4 |
| /customers/2/history?limit=10 | 8 | 12.38 / 8.56 | 17.03 / 18.75 | 19.72 / 64.96 | 4 / 4 |
| /notifications | 1 | 15.26 / 15.22 | 17.12 / 16.61 | 17.86 / 17.01 | 2 / 2 |
| /notifications | 8 | 9.08 / 5.36 | 13.63 / 19.20 | 16.93 / 23.01 | 2 / 2 |
| /sales-entries | 1 | 15.23 / 15.20 | 17.48 / 16.43 | 18.28 / 17.23 | 2 / 2 |
| /sales-entries | 8 | 11.82 / 6.93 | 17.43 / 18.06 | 26.03 / 22.44 | 2 / 2 |
| /analytics/engineers | 1 | 15.34 / 15.28 | 17.02 / 16.49 | 17.83 / 17.18 | 2 / 2 |
| /analytics/engineers | 8 | 6.69 / 4.55 | 11.07 / 12.03 | 11.73 / 13.04 | 2 / 2 |
| /orders | 1 | 15.40 / 15.32 | 18.92 / 17.21 | 22.52 / 18.23 | 4 / 4 |
| /orders | 8 | 14.11 / 9.66 | 23.98 / 23.79 | 33.05 / 26.38 | 4 / 4 |
| /brands/Fixture%20Brand/products | 1 | 15.34 / 15.42 | 16.96 / 16.67 | 17.61 / 16.96 | 2 / 2 |
| /brands/Fixture%20Brand/products | 8 | 8.11 / 8.25 | 20.42 / 23.98 | 24.69 / 24.82 | 2 / 2 |

## CPU and memory, including both orders

| Run order | Before CPU ms | After CPU ms | Before max sampled RSS MiB | After max sampled RSS MiB |
|---|---:|---:|---:|---:|
| before → after | 7720.00 | 10595.00 | 157.61 | 141.63 |
| after → before | 11625.00 | 9438.00 | 160.76 | 161.73 |

The initial CPU result made the migrated process look 37.24% higher; reversing order made it 18.81% lower. This reversal demonstrates strong order sensitivity, not an established improvement or an architecture-caused regression. Some endpoint tail results still differ (including notifications); the cause has not been isolated. Unchanged query counts cannot explain away those measurements.

Query-count deltas are zero in all 48 paired batches in both runs. Fixture state hashes remain unchanged after each variant. This rules out query-count growth and measured state mutations in these specific read workloads; it does not prove constant SQL duration, equal production performance, correct mutation load, or complete memory stability.

Before release: define budgets from representative traffic, increase sample counts/warmup, alternate/interleave run order, control CPU/power/background load where practical, include larger cardinalities and mutation/socket/mail workloads, investigate persistent per-endpoint tails and retain raw data. Fresh-database migration history repair remains an independent release gate.

Artifacts: [initial summary](local-performance-initial-results.json), [reverse-order raw measurements and synthetic fixture](local-performance-results.json).
