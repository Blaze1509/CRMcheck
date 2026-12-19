import usePermissions, { pagesByPath, isCustomRole } from '../store/permissionsStore';
import useBrandingStore from '../store/brandingStore';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import NotificationBell from './NotificationBell';

const SALES_DASHBOARD_ROLES = ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'];
const ORDERS_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'];
const HIDE_MAIN_DASHBOARD = ['SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS'];
const ICONS = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  service: 'M4 14v-3a8 8 0 0116 0v3 M4 12H2v6h4v-6z M20 12h2v6h-4v-6z M18 18v2h-6',
  dc: 'M8 3h8l4 4v14H4V3h4 M14 3v5h6 M8 12h8 M8 16h6',
  users: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2 M9 11a4 4 0 100-8 4 4 0 000 8 M17 4a4 4 0 010 8 M22 21v-2a4 4 0 00-3-3.87',
  customers: 'M20 21v-2a5 5 0 00-5-5H9a5 5 0 00-5 5v2 M12 10a4 4 0 100-8 4 4 0 000 8',
  analytics: 'M4 20V10 M10 20V4 M16 20v-8 M22 20H2',
  settings: 'M12 8a4 4 0 100 8 4 4 0 000-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z',
  sales: 'M4 20V4h16v16H4z M8 8h8 M8 12h5 M8 16h8',
  orders: 'M3 7l9-4 9 4v10l-9 4-9-4V7z M3 7l9 4 9-4 M12 11v10 M8 5l9 4',
  logout: 'M9 4H4v16h5 M13 8l4 4-4 4 M8 12h13',
  chevron: 'M9 5l7 7-7 7',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  close: 'M6 6l12 12 M6 18L18 6',
  collapse: 'M9 3H3v18h18V3H9z M9 3v18 M17 8l-4 4 4 4',
};

function Icon({ name, ...props }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={ICONS[name] || ICONS.dc} /></svg>;
}

export default function Navbar({ collapsed, onToggleCollapsed }) {
  const { name, logo } = useBrandingStore();
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(pathname.startsWith('/settings'));
  const sidebarRef = useRef(null);
  const menuRef = useRef(null);
  const active = (path) => path === '/' ? pathname === '/' : pathname.startsWith(path);
  const permissions = usePermissions(state => state.permissions);
  const custom = isCustomRole(user?.role);
  const canView = path => permissions?.[pagesByPath[path]]?.includes('View');
  const items = custom ? [
    { to: '/', label: 'Service calls', icon: 'dashboard' },
    { to: '/carry-in-service', label: 'Workshop', icon: 'service' },
    { to: '/dc', label: 'Challans', icon: 'dc' },
    { to: '/customers', label: 'Customers', icon: 'customers' },
    { to: '/analytics', label: 'Engineer performance', icon: 'analytics' },
    { to: '/sales-dashboard', label: 'Sales activity', icon: 'sales' },
    { to: '/orders', label: 'Orders', icon: 'orders' },
  ].filter(item => canView(item.to)) : [
    ...(!HIDE_MAIN_DASHBOARD.includes(user?.role) ? [{ to: '/', label: 'Service calls', icon: 'dashboard' }, { to: '/carry-in-service', label: 'Workshop', icon: 'service' }] : []),
    ...(['HOST', 'ADMIN'].includes(user?.role) ? [{ to: '/dc', label: 'Challans', icon: 'dc' }] : []),
    ...(user?.role === 'HOST' ? [{ to: '/users', label: 'Team & access', icon: 'users' }, { to: '/customers', label: 'Customers', icon: 'customers' }, { to: '/analytics', label: 'Engineer performance', icon: 'analytics' }] : []),
    ...(SALES_DASHBOARD_ROLES.includes(user?.role) ? [{ to: '/sales-dashboard', label: 'Sales activity', icon: 'sales' }] : []),
    ...(ORDERS_ROLES.includes(user?.role) ? [{ to: '/orders', label: 'Orders', icon: 'orders' }] : []),
  ];
  const allSettings = [{ to: '/settings/configuration', label: 'Configuration' }, { to: '/settings/categories', label: 'Categories' }, { to: '/settings/brands', label: 'Brands' }, { to: '/settings/locations', label: 'Locations' }];
  const settings = custom ? allSettings.filter(item => canView(item.to)) : allSettings;
  const navigationGroups = [
    { label: 'SERVICE OPERATIONS', paths: ['/', '/carry-in-service', '/dc'] },
    { label: 'CUSTOMERS & SALES', paths: ['/customers', '/sales-dashboard', '/orders'] },
    { label: 'ADMINISTRATION', paths: ['/users', '/analytics'] },
  ];
  const title = [...items, ...settings, { to: '/profile', label: 'My Profile' }].find(item => item.to === pathname)?.label || 'CallFlow';

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const sidebar = sidebarRef.current;
    sidebar?.querySelector('a, button')?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') { setMobileOpen(false); menuRef.current?.focus(); }
      if (event.key === 'Tab') {
        const focusable = [...sidebar.querySelectorAll('a[href], button:not([disabled])')].filter(el => el.getClientRects().length);
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onResize = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener('change', onResize);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey); desktop.removeEventListener('change', onResize); };
  }, [mobileOpen]);

  const closeMobile = () => { setMobileOpen(false); menuRef.current?.focus(); };
  const navLink = ({ to, label, icon }) => (
    <Link key={to} to={to} onClick={closeMobile} className={`crm-nav-link ${active(to) ? 'is-active' : ''}`} aria-current={active(to) ? 'page' : undefined} title={collapsed ? label : undefined}>
      <Icon name={icon} /><span className="crm-nav-label">{label}</span>
    </Link>
  );

  return <>
    <a className="crm-skip-link" href="#main-content">Skip to content</a>
    {mobileOpen && <button className="crm-nav-backdrop" onClick={closeMobile} aria-label="Close navigation" tabIndex={-1} />}
    <aside id="app-navigation" ref={sidebarRef} className={`crm-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Main navigation" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined}>
      <Link to="/" onClick={closeMobile} className="crm-brand" aria-label={name + " home"}>
        {logo && <span className="crm-brand-logo"><img src={logo} alt={name} /></span>}
        <span className="crm-brand-copy"><strong>CallFlow</strong><small>{name}</small></span>
      </Link>
      <button className="crm-mobile-close crm-icon-button" onClick={closeMobile} aria-label="Close navigation"><Icon name="close" /></button>
      <nav className="crm-navigation" aria-label="Workspace">
        {navigationGroups.map(group => {
          const destinations = group.paths.flatMap(path => items.filter(item => item.to === path));
          return destinations.length > 0 && <div key={group.label} className="crm-navigation-group">
            <div className="crm-nav-section crm-nav-label">{group.label}</div>
            {destinations.map(navLink)}
          </div>;
        })}
        {(user?.role === 'HOST' || (custom && settings.length > 0)) && <div className="crm-settings-group">
          <button className={`crm-nav-link ${active('/settings') ? 'is-active' : ''}`} onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen} aria-controls="settings-navigation" title={collapsed ? 'Settings' : undefined}>
            <Icon name="settings" /><span className="crm-nav-label">Settings</span><Icon name="chevron" className={`crm-nav-chevron ${settingsOpen ? 'is-expanded' : ''}`} />
          </button>
          {settingsOpen && <div id="settings-navigation" className="crm-subnav">{settings.map(item => <Link key={item.to} to={item.to} onClick={closeMobile} className={active(item.to) ? 'is-active' : ''} aria-current={active(item.to) ? 'page' : undefined} title={item.label}>{item.label}</Link>)}</div>}
        </div>}
      </nav>
      <div className="crm-sidebar-bottom">
        {navLink({ to: '/profile', label: 'My Profile', icon: 'customers' })}

      </div>
    </aside>
    <header className="crm-topbar">
      <div className="crm-topbar-left">
        <button className="crm-collapse-toggle crm-icon-button" onClick={onToggleCollapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><Icon name="collapse" /></button>
        <button ref={menuRef} className="crm-menu-toggle crm-icon-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="app-navigation"><Icon name="menu" /></button>
        <span className="crm-breadcrumb">Workspace<Icon name="chevron" /><strong>{title}</strong></span>
      </div>
      <div className="crm-topbar-actions">
        <NotificationBell />
        <span className="crm-topbar-divider" />
        <Link to="/profile" className="crm-user-link" aria-label={`Profile: ${user?.username}`}>
          <span className="crm-avatar">{user?.username?.slice(0, 2).toUpperCase()}</span>
          <span className="crm-user-copy"><strong>{user?.username}</strong><small>{user?.role?.replaceAll('_', ' ')}</small></span>
        </Link>
        <button className="crm-icon-button crm-logout" onClick={() => { logout(); navigate('/login'); }} aria-label="Logout" title="Logout"><Icon name="logout" /></button>
      </div>
    </header>
  </>;
}
