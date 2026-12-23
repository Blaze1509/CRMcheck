// Design preview only: renders the real Navbar + Dashboard with sample data,
// no backend or login needed. Open /preview.html on the Vite dev server.
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '../index.css';
import '../styles/workspace.css';
import '../styles/composition.css';
import '../styles/redesign.css';
import { useState } from 'react';
import useAuthStore from '../store/authStore';
import useCallStore from '../store/callStore';
import useCategoryStore from '../store/categoryStore';
import Navbar from '../components/Navbar';
import Dashboard from '../pages/Dashboard';

const noop = async () => {};
const day = 24 * 60 * 60 * 1000;
const ago = (d, h = 0) => new Date(Date.now() - d * day - h * 3600_000).toISOString();

const names = ['Rahul Sharma', 'Priya Mehta', 'Amit Verma', 'Sneha Patil', 'Vikram Singh', 'Anjali Desai',
  'Rohit Gupta', 'Kavita Nair', 'Suresh Iyer', 'Neha Joshi', 'Arjun Reddy', 'Pooja Kulkarni'];
const categories = ['Laptop', 'Printer', 'Desktop', 'CCTV', 'Networking', 'UPS'];
const problems = ['Not powering on', 'Paper jam, prints blank', 'Slow boot, needs SSD upgrade',
  'Camera 3 offline', 'Wi-Fi drops every hour', 'Battery backup under 5 min'];
const statuses = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED', 'COMPLETED', 'ASSIGNED'];
const engineers = ['ravi', 'sunil', 'deepak'];

const calls = names.map((name, i) => {
  const status = statuses[i % statuses.length];
  return {
    id: i + 1,
    customerName: name,
    phone: `98${String(20000000 + i * 734521).slice(0, 8)}`,
    category: categories[i % categories.length],
    problem: problems[i % problems.length],
    status,
    createdBy: i % 3 ? 'admin' : 'Share Link',
    createdAt: ago(i < 3 ? 0 : i, i),
    assignedTo: status === 'PENDING' ? null : engineers[i % 3],
    assignedBy: status === 'PENDING' ? null : 'admin',
    assignedAt: status === 'PENDING' ? null : ago(i, 1),
    completedBy: status === 'COMPLETED' ? engineers[i % 3] : null,
    completedAt: status === 'COMPLETED' ? ago(Math.max(i - 1, 0)) : null,
    callCount: (i % 4) + 1,
    remark: i % 2 ? 'Customer prefers morning visit' : '',
    engineerRemark: status === 'COMPLETED' ? 'Replaced part, tested OK' : '',
    visitedRemark: status === 'VISITED' ? 'Part ordered' : '',
    dcRequired: i % 5 === 0,
    dcStatus: i % 5 === 0 ? 'PENDING' : null,
  };
});

useAuthStore.setState({
  token: 'preview', isInitialized: true,
  user: { id: 1, username: 'admin', role: 'HOST' },
  users: engineers.map((u, i) => ({ id: i + 2, username: u, role: 'ENGINEER' })),
  fetchUsers: noop, initializeAuth: noop,
});
const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
useCallStore.setState({
  calls,
  total: calls.length,
  scopeTotal: calls.length,
  counters: {
    total: calls.length,
    today: calls.filter(c => new Date(c.createdAt) >= startOfToday).length,
    pending: calls.filter(c => c.status !== 'COMPLETED').length,
    completed: calls.filter(c => c.status === 'COMPLETED').length,
  },
  users: [...new Set(calls.flatMap(c => [c.createdBy, c.assignedTo, c.completedBy]).filter(Boolean))],
  completedIds: calls.filter(c => c.status === 'COMPLETED').map(c => c.id),
  loading: false, loadingMore: false, failed: false,
  fetchCalls: noop, fetchCallPage: noop, refreshCalls: noop,
  fetchAllCalls: async () => calls, fetchCallInsights: async () => calls, attachView: () => () => {},
});
useCategoryStore.setState({
  categories: categories.map((name, i) => ({ id: i + 1, name })),
  fetchCategories: noop,
});

function Preview() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <MemoryRouter>
      <div className="crm-app crm-app--authenticated" data-sidebar-collapsed={collapsed}>
        <Navbar collapsed={collapsed} onToggleCollapsed={() => setCollapsed(v => !v)} />
        <main id="main-content" className="crm-main" tabIndex={-1}>
          <Dashboard />
        </main>
        <Toaster position="top-right" />
      </div>
    </MemoryRouter>
  );
}

createRoot(document.getElementById('root')).render(<Preview />);
