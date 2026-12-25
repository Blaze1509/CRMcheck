import { readCurrentInsightsOpen } from '../utils/insightsPreference';

const layouts = {
  '/': ['Service calls', 'dashboard'],
  '/sales-dashboard': ['Sales activity', 'sales'],
  '/orders': ['Orders', 'orders'],
  '/carry-in-service': ['Workshop', 'workshop'],
  '/dc': ['Challans', 'challans'],
  '/customers': ['Customers', 'customers'],
  '/users': ['Team and access', 'team'],
  '/analytics': ['Engineer performance', 'analytics'],
  '/profile': ['Profile', 'profile'],
  '/configuration': ['Configuration', 'configuration'],
  '/settings/configuration': ['Configuration', 'configuration'],
  '/settings/categories': ['Categories', 'settings'],
  '/settings/brands': ['Brands', 'settings'],
  '/settings/locations': ['Locations', 'settings'],
  '/login': ['Sign in', 'auth'],
  '/forgot-password': ['Account recovery', 'auth'],
  '/activate': ['Set up your login', 'public-call'],
  '/review-demo': ['Demo request', 'public-call'],
  '/secreturl': ['Admin sign in', 'auth'],
  '/secreturl/manage': ['Admin portal', 'team'],
};

function getLayout(pathname) {
  if (pathname.startsWith('/share/sales/')) return ['Sales form', 'public-sales'];
  if (pathname.startsWith('/share-service/')) return ['Service form', 'public-service'];
  if (pathname.startsWith('/share/')) return ['Call request form', 'public-call'];
  return layouts[pathname.replace(/\/+$/, '') || '/'] || ['page', 'records'];
}

function Bars({ count = 3 }) {
  return Array.from({ length: count }, (_, index) => <span className="crm-skeleton-bar" key={index} />);
}

function Panel({ children, kind = '' }) {
  return <div className={`crm-skeleton-panel ${kind}`}>{children}</div>;
}

function Rows({ count = 5 }) {
  return Array.from({ length: count }, (_, index) => <div className="crm-skeleton-row" key={index}><Bars count={4} /></div>);
}

function Cards({ count = 4 }) {
  return <div className="crm-skeleton-cards">{Array.from({ length: count }, (_, index) => <Panel key={index}><Bars count={3} /></Panel>)}</div>;
}

function Fields({ count }) {
  return <div className="crm-skeleton-fields">{Array.from({ length: count }, (_, index) => <div className="crm-skeleton-field" key={index}><Bars count={2} /></div>)}</div>;
}

function Records() {
  return <Panel kind="crm-skeleton-records"><div className="crm-skeleton-toolbar"><Bars count={3} /></div><Rows /></Panel>;
}

function Skeleton({ label, className = '', children }) {
  return (
    <div className={`crm-skeleton ${className}`}>
      <span role="status" className="sr-only">Loading {label}…</span>
      <div className="crm-skeleton-content" aria-hidden="true" aria-busy="true">{children}</div>
    </div>
  );
}

export function ContentSkeleton({ label, variant = 'rows' }) {
  return <Skeleton label={label} className="crm-skeleton-content-only">
    {variant === 'cards' ? <Cards count={3} /> : variant === 'fields' ? <Fields count={4} /> : <Rows count={3} />}
  </Skeleton>;
}

export default function PageSkeleton({ pathname }) {
  const [label, layout] = getLayout(pathname);
  const intake = layout.startsWith('public-');
  const showInsights = readCurrentInsightsOpen();
  return (
    <Skeleton label={label} className={`crm-page-skeleton crm-page-skeleton--${layout}`}>
      {layout === 'auth' ? (
        <div className="crm-skeleton-auth"><Panel kind="crm-skeleton-dark"><Bars /></Panel><Panel><Bars /><Fields count={2} /><span className="crm-skeleton-bar crm-skeleton-submit" /></Panel></div>
      ) : intake ? (
        <div className="crm-skeleton-intake"><div className="crm-skeleton-intro"><Bars /></div><Panel><Bars count={2} /><Fields count={layout === 'public-sales' ? 8 : layout === 'public-service' ? 6 : 4} /></Panel></div>
      ) : <>
        <div className="crm-skeleton-heading"><div><Bars count={2} /></div><span className="crm-skeleton-bar" /></div>
        {showInsights && layout === 'dashboard' && <><div className="crm-skeleton-overview"><Panel kind="crm-skeleton-dark"><Bars /></Panel><Panel><Bars count={4} /></Panel><Panel><Bars count={4} /></Panel></div><Cards /></>}
        {(layout === 'team' || (showInsights && ['sales', 'orders', 'workshop', 'challans', 'customers'].includes(layout))) && <Cards count={layout === 'orders' ? 5 : layout === 'team' || layout === 'challans' ? 3 : 4} />}
        {layout === 'analytics' && <><Cards /><div className="crm-skeleton-split"><Panel kind="crm-skeleton-chart"><Bars /></Panel><Panel kind="crm-skeleton-chart"><Bars /></Panel></div></>}
        {layout === 'profile' && <div className="crm-skeleton-split"><Panel><i className="crm-skeleton-avatar" /><Bars /><Rows count={2} /></Panel><Panel><Bars /><Fields count={4} /></Panel></div>}
        {layout === 'configuration' && <><div className="crm-skeleton-split"><Panel><Bars /><Fields count={2} /></Panel><Panel><Bars count={2} /><Rows count={2} /></Panel></div><Records /></>}
        {layout === 'settings' && <div className="crm-skeleton-split"><Panel><Bars count={5} /></Panel><Records /></div>}
        {!['profile', 'configuration', 'settings'].includes(layout) && <Records />}
      </>}
    </Skeleton>
  );
}
