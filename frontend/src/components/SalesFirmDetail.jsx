import { ActionButton } from './AsyncAction';
import { ContentSkeleton } from './LoadingSkeleton';
import { useEffect, useRef, useState } from 'react';
import useSalesStore from '../store/salesStore';
import { useListMotion } from '../hooks/useMotion';
import { SalesIcon, initials } from '../utils/salesUi';

const day = value => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null);
const stamp = value => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const digits = value => String(value || '').replace(/[^0-9]/g, '');
const num = value => (Number(value) || 0).toLocaleString('en-IN');
const firmAddress = entry => [entry.address, entry.landmark, entry.area, entry.city, entry.pincode].filter(Boolean).join(', ');
const mapsSearch = query => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const mapsEmbed = (query, zoom) => `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=${zoom}&output=embed`;
const hasGps = log => log.logType === 'VISIT' && Number.isFinite(log.latitude) && Number.isFinite(log.longitude);

function Person({ role, name, number }) {
  return (
    <div className={`sp-person ${name ? '' : 'is-empty'}`}>
      <span className="sp-person-mark" aria-hidden="true">{name ? initials(name) : role.slice(0, 1)}</span>
      <div>
        <span className="sp-label">{role}</span>
        <b>{name || 'Not provided'}</b>
        {number ? <a href={`tel:${number}`}>{number}</a> : <small>No phone number</small>}
      </div>
    </div>
  );
}

/** Right-hand firm profile: header and actions, numbers, relationship strip, details, and history with a map. */
export default function SalesFirmDetail({ entry, canEdit, onBack, onClose, onEdit, onLogCall, onLogVisit, onShare }) {
  const getEntryDetails = useSalesStore(state => state.getEntryDetails);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [mapLogId, setMapLogId] = useState(null);
  const historyRef = useRef(null);
  const logs = details?.logs || [];
  useListMotion(historyRef, '> li', `${entry.id}-${logs.length}`);

  // The list row carries every firm field; only the activity history is fetched here.
  // lastLoggedAt changes when a call or visit is logged, which reloads the history.
  useEffect(() => {
    let live = true;
    setLoading(true);
    getEntryDetails(entry.id, { logLimit: 20 })
      .then(data => { if (live) setDetails(data); })
      .catch(() => { if (live) setDetails(null); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [entry.id, entry.lastLoggedAt, getEntryDetails]);

  const loadOlder = async () => {
    if (!details?.nextLogCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const older = await getEntryDetails(entry.id, { logLimit: 20, logCursor: details.nextLogCursor });
      setDetails(current => ({ ...current, logs: [...current.logs, ...older.logs.filter(log => !current.logs.some(existing => existing.id === log.id))], nextLogCursor: older.nextLogCursor }));
    } finally {
      setLoadingOlder(false);
    }
  };

  const whatsapp = entry.whatsappNumber || entry.contactPerson1Number;
  const place = [entry.area, entry.city].filter(Boolean).join(' · ');
  const address = firmAddress(entry);
  const mapLog = logs.find(log => log.id === mapLogId && hasGps(log)) || null;
  const mapQuery = mapLog ? `${mapLog.latitude},${mapLog.longitude}` : address;
  const filtered = entry.activity || { visitCount: entry.visitCount, callCount: entry.callCount };

  return (
    <article className="sp" aria-label={`${entry.firmName} profile`}>
      <header className="sp-head">
        {onBack && <button type="button" className="sa-back" onClick={onBack}><SalesIcon name="back" />All firms</button>}
        <div className="sp-head-row">
          <span className="sp-mark" aria-hidden="true">{initials(entry.firmName)}</span>
          <div className="sp-title">
            <span className="cf-eyebrow">Firm profile · #{entry.id}</span>
            <h2>{entry.firmName}</h2>
            {place && <p><SalesIcon name="pin" size={14} />{place}</p>}
            <div className="sp-chips">
              <span>GST {entry.gstNo}</span>
              {entry.pincode && <span>PIN {entry.pincode}</span>}
            </div>
          </div>
          <dl className="sp-added">
            <dt>Added by</dt>
            <dd><b>{entry.createdBy}</b>{day(entry.createdAt)}</dd>
          </dl>
          <button type="button" className="sp-close" onClick={onClose} aria-label="Close firm profile" title="Close firm profile"><SalesIcon name="close" size={17} /></button>
        </div>
        <div className="sp-actions">
          <button type="button" className="cf-btn cf-btn--primary" onClick={() => onLogVisit(entry)}><SalesIcon name="pin" />Log visit</button>
          <button type="button" className="cf-btn cf-btn--ghost" onClick={() => onLogCall(entry)}><SalesIcon name="phone" />Log call</button>
          <button type="button" className="cf-btn cf-btn--ghost" onClick={() => onEdit(entry)} disabled={!canEdit} title={canEdit ? undefined : 'Only HOST and Sales admin can edit firms'}><SalesIcon name="edit" />Edit firm</button>
          {whatsapp && <a className="cf-btn cf-btn--ghost" href={`https://wa.me/${digits(whatsapp)}`} target="_blank" rel="noreferrer"><SalesIcon name="chat" />WhatsApp</a>}
          <button type="button" className="cf-btn cf-btn--ghost" onClick={onShare}><SalesIcon name="share" />Share intake</button>
        </div>
      </header>

      <div className="sp-body">
        <dl className="sp-stats">
          <div><dt><SalesIcon name="pin" size={14} />Total visits</dt><dd>{num(entry.visitCount)}</dd><small>Across all activity</small></div>
          <div><dt><SalesIcon name="phone" size={14} />Total calls</dt><dd>{num(entry.callCount)}</dd><small>Across all activity</small></div>
          <div className="is-filtered"><dt><SalesIcon name="pin" size={14} />Filtered visits</dt><dd>{num(filtered.visitCount)}</dd><small>Current filters</small></div>
          <div className="is-filtered"><dt><SalesIcon name="phone" size={14} />Filtered calls</dt><dd>{num(filtered.callCount)}</dd><small>Current filters</small></div>
        </dl>

        <section className="sp-relation" aria-label="Relationship overview">
          <header><h3>Relationship overview</h3><span>All activity</span></header>
          <dl>
            <div><dt>Last field visit</dt><dd>{day(entry.lastVisitDate) || 'No visits yet'}</dd></div>
            <div><dt>Last phone call</dt><dd>{day(entry.lastCallDate) || 'No calls yet'}</dd></div>
            <div><dt>Next reminder</dt><dd>{day(entry.reminderDate) || 'Not scheduled'}</dd></div>
            <div><dt>Profile updated</dt><dd>{day(entry.updatedAt) || day(entry.createdAt)}</dd></div>
          </dl>
        </section>

        <div className="sp-grid">
          <section className="sp-card" aria-label="Firm information">
            <header><h3>Firm information</h3><span>Business details</span></header>
            <dl className="sp-facts">
              <div><dt>GST number</dt><dd className="is-mono">{entry.gstNo}</dd></div>
              <div><dt>Email address</dt><dd>{entry.email ? <a href={`mailto:${entry.email}`}>{entry.email}</a> : 'Not provided'}</dd></div>
              <div><dt>Added by</dt><dd>{entry.createdBy}</dd></div>
              <div><dt>Added on</dt><dd>{day(entry.createdAt)}</dd></div>
              <div><dt>City / area</dt><dd>{[entry.city, entry.area].filter(Boolean).join(' / ') || '—'}</dd></div>
              <div><dt>Postal code</dt><dd className="is-mono">{entry.pincode || '—'}</dd></div>
              <div className="is-wide"><dt>Address</dt><dd>{entry.address}{entry.landmark ? `, near ${entry.landmark}` : ''}</dd></div>
            </dl>
          </section>
          <section className="sp-card" aria-label="People and contacts">
            <header><h3>People &amp; contacts</h3><span>Quick connect</span></header>
            <div className="sp-people">
              <Person role="Primary contact" name={entry.contactPerson1Name} number={entry.contactPerson1Number} />
              <Person role="Secondary contact" name={entry.contactPerson2Name} number={entry.contactPerson2Number} />
              <Person role="Accounts contact" name={entry.accountContactName} number={entry.accountContactNumber} />
            </div>
          </section>
        </div>

        <section className="sp-card sp-history" aria-label="Activity history">
          <header>
            <div><h3>Activity history</h3><p>Select a field visit to see where it was logged</p></div>
            <span>{num(logs.length)} loaded · Latest first</span>
          </header>
          <div className="sp-history-grid">
            <div>
              {loading && !details ? <ContentSkeleton label="firm activity" />
                : logs.length === 0 ? <p className="sa-empty">No calls or visits logged yet. Log the first one to start the history.</p>
                : <ol className="sp-log-list" ref={historyRef}>
                  {logs.map(log => {
                    const visit = log.logType === 'VISIT';
                    const gps = hasGps(log);
                    const showing = mapLog?.id === log.id;
                    const body = <>
                      <span className={`sp-log-icon ${visit ? 'is-visit' : 'is-call'}`} aria-hidden="true"><SalesIcon name={visit ? 'pin' : 'phone'} size={14} /></span>
                      <span className="sp-log-main">
                        <b>{visit ? 'Field visit' : `Call · ${log.callType === 'RECEIVED' ? 'Received' : 'Outgoing'}`}</b>
                        <span className="sp-log-meta">{log.loggedBy} · {stamp(log.loggedAt)}</span>
                        {log.remark && <span className="sp-log-remark">{log.remark}</span>}
                        {visit && <span className="sp-log-link">{gps ? (showing ? 'Showing on map' : 'View visit on map') : 'No GPS recorded'}</span>}
                      </span>
                    </>;
                    return <li key={log.id}>
                      {gps
                        ? <button type="button" className={`sp-log is-clickable ${showing ? 'is-active' : ''}`} aria-pressed={showing} onClick={() => setMapLogId(showing ? null : log.id)}>{body}</button>
                        : <div className={`sp-log ${visit ? 'is-visit' : ''}`}>{body}</div>}
                    </li>;
                  })}
                </ol>}
              {details?.nextLogCursor && <ActionButton type="button" className="sa-more" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Show older activity'}</ActionButton>}
            </div>
            <aside className="sp-map" aria-label={mapLog ? 'Visit location' : 'Firm location'}>
              <header>
                <h4>{mapLog ? 'Visit location' : 'Firm location'}</h4>
                <a href={mapsSearch(mapQuery)} target="_blank" rel="noreferrer">Open in Maps<SalesIcon name="external" size={13} /></a>
              </header>
              {mapLog ? (
                <p className="sp-map-caption"><b>{mapLog.loggedBy}</b>{stamp(mapLog.loggedAt)}<span>Recorded GPS location{Number.isFinite(mapLog.locationAccuracy) ? ` · Accuracy ±${Math.round(mapLog.locationAccuracy)} m` : ''}</span></p>
              ) : (
                <p className="sp-map-caption"><span>{address}</span></p>
              )}
              <div className="sp-map-frame">
                <iframe key={mapQuery} title={mapLog ? 'Map of the visit location' : 'Map of the firm address'} src={mapsEmbed(mapQuery, mapLog ? 16 : 14)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
              {mapLog && <button type="button" className="sp-map-back" onClick={() => setMapLogId(null)}>Show firm address</button>}
            </aside>
          </div>
        </section>
      </div>
    </article>
  );
}
