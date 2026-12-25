import useBrandingStore from '../store/brandingStore';
/** Presentation primitives: feature state, permissions and actions stay with callers. */
export function PageHeader({ children, className = '', ref, ...props }) {
  return <header {...props} ref={ref} className={`crm-page-header ${className}`}>{children}</header>;
}

/** Lets styles tell a full logo from a square icon where the shape is not known beforehand (Configuration). */
function markShape({ currentTarget: image }) {
  image.parentElement.dataset.shape = Math.abs(image.naturalWidth / image.naturalHeight - 1) > 0.05 ? 'full' : 'square';
}

/** The organisation's mark: its logo, or its initial on a tile when no logo is set. */
export function BrandMark({ name, logo, className = '' }) {
  return <span className={`crm-brand-mark ${logo ? 'has-logo' : ''} ${className}`} aria-hidden="true">
    {logo ? <img src={logo} alt="" onLoad={markShape} /> : <b>{(name || '?').trim().charAt(0).toUpperCase()}</b>}
  </span>;
}

/** Sign-in shell. The organisation is named once (wordmark); the product name only as a quiet credit. */
export function AuthLayout({ children }) {
  const { name, logo, logoShape } = useBrandingStore();
  return <div className="crm-auth crm-auth-layout">
    <aside className="crm-auth-identity" aria-label={name}>
      {/* A full logo is made for a light background, so it appears in the sign-in card instead of this dark panel. */}
      <div className="crm-auth-wordmark">{logoShape !== 'full' && <BrandMark name={name} logo={logo} />}<span>{name}</span></div>
      <div className="crm-auth-intro">
        <span className="crm-auth-eyebrow">YOUR CONNECTED WORKSPACE</span>
        <p>Service, sales<br />&amp; operations.</p>
        <span>From the first customer call to the final completed order.</span>
        <div className="crm-auth-domains"><span>Field service</span><span>Workshop repairs</span><span>Sales &amp; orders</span></div>
      </div>
      <p className="crm-auth-footer">Powered by CallFlow</p>
    </aside>
    <div className="crm-auth-content">{children}</div>
  </div>;
}
