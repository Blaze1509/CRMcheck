// Fills the LOCAL database with realistic demo service calls (about 30 days of history).
// Local only: talks to http://localhost:4000 and postgres on localhost:5433. Never point it at production.
// Run with the backend running:  node localdb/seed-demo.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'http://localhost:4000';
const LOCAL_DB = 'postgresql://callflow:callflow_local@localhost:5433/callflow?schema=public';
const dir = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(dir, '..', 'backend', 'package.json'));
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: LOCAL_DB } } });

const HOST = { username: 'host', password: 'host123' }; // default local seed login (backend/scripts/seedHost.js)
const ENGINEERS = ['jay.patel', 'neel.shah', 'meera.joshi'];
const ENGINEER_PASSWORD = 'engineer123'; // local test value
const CATEGORIES = ['Laptop', 'Printer', 'Desktop', 'CCTV', 'Networking', 'UPS'];
const PROBLEMS = {
  Laptop: ['Not powering on', 'Screen flickering', 'Keyboard not working', 'Battery drains fast'],
  Printer: ['Paper jam', 'Prints blank pages', 'Cartridge not detected'],
  Desktop: ['Slow boot, needs SSD upgrade', 'Blue screen on startup', 'No display'],
  CCTV: ['Camera 3 offline', 'DVR not recording', 'Night vision blurry'],
  Networking: ['Wi-Fi drops every hour', 'Router configuration', 'LAN port dead'],
  UPS: ['Battery backup under 5 min', 'Beeping continuously', 'Not charging'],
};
const CUSTOMERS = [
  ['Silverline IT Hub', 'Ahmedabad'], ['Raj Infosys', 'Ghodasar'], ['Netlogix Global', 'Mehsana'], ['Anything Computer', 'Mehsana'],
  ['Maven Enterprise', 'Unjha'], ['Shree Traders', 'Visnagar'], ['Aarav Electronics', 'Ahmedabad'], ['Krishna Stores', 'Unjha'],
  ['Dev Enterprise', 'Mehsana'], ['Mira Shah', 'Ahmedabad'], ['Rohan Mehta', 'Unjha'], ['Aditi Desai', 'Visnagar'],
  ['Harsh Patel', 'Mehsana'], ['Nisha Joshi', 'Ahmedabad'], ['Tejas Shah', 'Unjha'], ['Patel Hospital', 'Mehsana'],
];
// [daysAgo, plan] where plan: U=unassigned, A=assigned, V=visited, C=completed, D=completed with challan pending
const PLAN = [
  [0, 'U'], [0, 'U'], [0, 'A'], [0, 'C'], [1, 'A'], [1, 'V'], [1, 'C'], [2, 'A'], [2, 'C'], [2, 'C'],
  [3, 'A'], [3, 'U'], [4, 'V'], [4, 'C'], [5, 'A'], [5, 'D'], [6, 'C'], [6, 'C'], [7, 'C'], [8, 'C'],
  [9, 'A'], [10, 'C'], [11, 'D'], [12, 'C'], [13, 'C'], [15, 'C'], [17, 'C'], [19, 'C'], [22, 'C'], [24, 'C'],
  [26, 'C'], [29, 'C'],
];

let token;
async function api(method, url, body, auth = true) {
  const res = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${data.error || ''}`);
  return data;
}

const login = await api('POST', '/auth/login', HOST, false);
token = login.token;
if (!token) throw new Error('Login failed: is the backend running and the host user seeded?');

const existing = await prisma.call.count();
if (existing > 0) { console.log(`Local database already has ${existing} calls; nothing added.`); process.exit(0); }

for (const name of CATEGORIES) await api('POST', '/categories', { name }).catch(() => {});
for (const [n, username] of ENGINEERS.entries()) {
  await api('POST', '/users', { username, password: ENGINEER_PASSWORD, email: `${username}@callflow.test`, phone: `90000000${n + 1}0`, role: 'ENGINEER' }).catch(err => console.log('engineer:', err.message));
}

const DAY = 86400000;
const now = Date.now();
for (const [i, [daysAgo, plan]] of PLAN.entries()) {
  const [customer, city] = CUSTOMERS[i % CUSTOMERS.length];
  const category = CATEGORIES[(i * 5) % CATEGORIES.length];
  const problems = PROBLEMS[category];
  const call = await api('POST', '/calls', {
    customerName: customer, phone: `98250${String(10000 + (i % CUSTOMERS.length) * 731).padStart(5, '0')}`,
    address: `${10 + i}, Station Road, ${city}`, category, problem: problems[i % problems.length],
  });
  const engineer = ENGINEERS[i % ENGINEERS.length];
  const created = new Date(now - daysAgo * DAY - ((i * 37) % 9) * 3600000);
  const times = { createdAt: created };
  if (plan !== 'U') {
    await api('POST', `/calls/${call.id}/assign`, { assignee: engineer, engineerRemark: i % 3 === 0 ? 'Carry spare adapter' : '' });
    times.assignedAt = new Date(created.getTime() + 2 * 3600000);
  }
  if (plan === 'V') {
    await api('POST', `/calls/${call.id}/visited`, { visitedRemark: 'Part ordered, revisit needed' });
  }
  if (plan === 'C' || plan === 'D') {
    await api('POST', `/calls/${call.id}/complete`, { remark: 'Repaired and tested OK', dcRequired: plan === 'D', dcRemark: plan === 'D' ? 'Replaced adapter' : '' });
    const done = new Date(Math.min(now - 60000, created.getTime() + ((i % 3) + 0.3) * DAY));
    times.completedAt = done;
  }
  await prisma.call.update({ where: { id: call.id }, data: times });
}
console.log(`Added ${PLAN.length} demo calls, ${ENGINEERS.length} engineers and ${CATEGORIES.length} categories to the LOCAL database.`);
await prisma.$disconnect();
