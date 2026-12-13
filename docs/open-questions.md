# Open business questions

The code does not answer these questions. Do not guess at them in new features. Ask the product owner and record the answers here (or in `CLAUDE.md` if they affect engineering constraints).

## Organization and roles
1. What is the company structure? Is this a single company with one or more branches, or is it meant to be multi-tenant? `COMPANY_BASED_ACCESS` scopes by brand name, but nothing else is tenant-scoped.
2. What exactly is each role's job? In particular: `TALLY_CALLER` (is it tied to Tally ERP?), `COMPANY_PAYROLL` (it creates orders but its name suggests payroll), and the difference between `HOST` and `ADMIN`.
3. Should sales and accounts roles see **all** service calls? (Today they can through the API, though the UI hides them.) Should SALES_EXECUTIVEs see each other's sales entries? (Today they can.)
4. Who may cancel an order? Today any order-page role can cancel any order.
5. Should there be more than one HOST? Bulk-delete emails "other HOSTs", which implies yes.

## Domain meaning
6. What does **DC** stand for (`dcRequired`, `dcStatus`, `/dc` page)? Delivery challan? What real-world step does "complete DC" represent?
7. For carry-in services, what do `check`, `warranty` and `repairing` mean operationally? Is there an expected order between them, and should they become real statuses?
8. Orders have only remarks: no line items, quantities, prices or invoice numbers. Is billing done outside the system (e.g. in Tally)? Is that integration planned?
9. What are `dispatchFrom`/`Location` and `BrandProduct` (code + configuration) used for in the business process? The products are imported from Excel but are not linked to orders.
10. What were `SalesEntry.delayCount`, `delayedBy` and `reminderDate` meant for (follow-up reminders?). The backend never sets them.
11. What counts as a duplicate call (today: same phone + category while not completed)? Should customers be deduplicated by anything other than phone?

## Policies and compliance
12. Data retention: is it acceptable that notifications are deleted after 24h, deletion audit is capped at 30 rows and is lost when its user is deleted, and completed calls are hard-deleted?
13. What are the privacy or regulatory requirements for customer PII and GPS locations in sales logs (for example India's DPDP Act, since the data is Gujarat-centric)? How long may they be kept?
14. What is the intended audience and lifetime of share links (24h, one-time)? Who should be able to create them?
15. Are the special admin account and its OTP flow still required, and who holds those credentials?

## Operations
16. Where and how is the backend deployed (host, process manager, how many instances)? Only the frontend's Netlify config is in the repo. This matters for the in-memory OTP and share-token state.
17. Is the production database managed with `prisma db push` or with `migrate deploy`? Which migration state is authoritative?
18. Expected data volume and number of concurrent users (no endpoint paginates)?
19. What is the branch and release flow (`main`, `newui`, `tempui` appear in history)?

## Added 2026-12-12 (raised by the runtime review, see [runtime-behavior.md](runtime-behavior.md))
20. Do any users still have **plaintext** login or secret passwords in the database (the login code falls back to a plaintext comparison, S12)? Can that fallback be removed, and how would existing plaintext passwords be migrated?
21. Is the rate limiter meant to lock a **device** (all accounts on it) or an **account**? Today it is device-wise, keyed on a client-supplied header (S13), so one person's failures can lock out colleagues on a shared PC.
22. Is the "OTP returned in the response when email fails" fallback in the secret-password reset still needed anywhere (S14)? Which mailbox is used for `EMAIL_USER`, and is Gmail delivery reliable enough to remove it?
23. Is the GitHub repository private? This decides whether `CLAUDE.md` and `docs/` (which contain vulnerability details) may be committed.
24. What is the policy for dependency upgrades, including major versions (Prisma 7, nodemailer 10), given the `npm audit` findings?
25. Which database should development and testing use (local Docker, a Neon branch, or another host), and may it ever contain a copy of production data? See [dev-database-plan.md](dev-database-plan.md).
