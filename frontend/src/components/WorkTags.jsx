import { ticketWork } from '../utils/ticketWork';

/** Ticked work on a workshop ticket: checked, warranty, repairing, each in its own colour. */
export default function WorkTags({ service }) {
  return ticketWork(service).map(({ tone, label }) => <span key={tone} className={`ws-tag ws-${tone}`}>
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7" /></svg>{label}
  </span>);
}
