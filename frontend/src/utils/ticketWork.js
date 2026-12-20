// Work recorded on a workshop ticket. The tone picks the colour used everywhere: queue, board, details and action dialog.
const WORK = [
  { tone: 'check', label: 'Checked', field: 'checkRemark' },
  { tone: 'warranty', label: 'Warranty', field: 'warrantyRemark' },
  { tone: 'repairing', label: 'Repairing', field: 'repairingRemark' },
];

export const ticketWork = service => WORK.filter(({ field }) => service[field]).map(({ tone, label, field }) => {
  const times = tone === 'check' ? service[field].split('\n').length : 1;
  return { tone, label: times > 1 ? `${label} ${times}×` : label };
});

/** Row tint: warranty or repairing (they replace each other) wins over checked. */
export const ticketRowClass = service => {
  const latest = ticketWork(service).at(-1);
  return latest ? `ws-row ws-${latest.tone}` : '';
};
