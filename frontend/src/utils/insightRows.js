// Rows of an insight view (GET /calls?view=insights, GET /customers/directory?view=insights). The server sends
// { fields, rows } with one array per record; each becomes an object with exactly those keys. A server without the
// view ignores `view` and returns the legacy full array, which is used as is.
export function insightRows(data) {
  if (Array.isArray(data)) return data;
  const { fields, rows } = data;
  return rows.map(row => Object.fromEntries(fields.map((field, index) => [field, row[index]])));
}

// The three groups the workshop charts use. `range` holds ISO instants, which compare in time order as text.
export function workshopInsights(rows, { from, to }) {
  const within = value => Boolean(value) && value >= from && value <= to;
  return {
    received: rows.filter(row => within(row.createdAt)),
    completed: rows.filter(row => within(row.completedAt)),
    waiting: rows.filter(row => row.status === 'COMPLETED_NOT_COLLECTED'),
  };
}
