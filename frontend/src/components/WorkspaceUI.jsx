import useBrandingStore from '../store/brandingStore';
/** Presentation primitives: feature state, permissions and actions stay with callers. */
export function PageHeader({ children, className = '', ref, ...props }) {
  return <header {...props} ref={ref} className={`crm-page-header ${className}`}>{children}</header>;
}

export function AuthLayout({ children }) {
  const { name, logo } = useBrandingStore();
  return <div className="crm-auth crm-auth-layout">
    <aside className="crm-auth-identity" aria-label={name}>
      <div className="crm-auth-wordmark">{logo && <img src={logo} alt={name} />}<span>CallFlow<small>{name}</small></span></div>
      <div className="crm-auth-intro">
        <span className="crm-auth-eyebrow">YOUR CONNECTED WORKSPACE</span>
        <p>Service, sales<br />&amp; operations.</p>
        <span>From the first customer call to the final completed order.</span>
        <div className="crm-auth-domains"><span>Field service</span><span>Workshop repairs</span><span>Sales &amp; orders</span></div>
      </div>
      <p className="crm-auth-footer">{name}</p>
    </aside>
    <div className="crm-auth-content">{children}</div>
  </div>;
}
