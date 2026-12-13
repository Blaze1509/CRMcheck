// A08: shown above a list while it refreshes or after a refresh failed, so rows from the previous request are never
// presented as the result of the filters now selected. Rows themselves are cleared on any session change.
const ListRefreshStatus = ({ refreshing, failed, onRetry }) => {
  if (!refreshing && !failed) return null;
  return (
    <div role="status" aria-live="polite"
      className={`mb-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs font-medium ${failed ? 'border-red-200 bg-red-50 text-red-700' : 'border-[#E0E2E5] bg-[#F8F9FA] text-[#666666]'}`}>
      {failed ? (
        <>
          <span>Couldn&apos;t update the list. The rows below are from the previous request.</span>
          {onRetry && (
            <button type="button" onClick={onRetry} className="shrink-0 rounded-md border border-red-200 bg-white px-2 py-1 font-semibold text-red-700 hover:bg-red-100">
              Retry
            </button>
          )}
        </>
      ) : (
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#E0E2E5] border-t-[#FF2E46]" aria-hidden="true" />
          Updating results…
        </span>
      )}
    </div>
  );
};

export default ListRefreshStatus;
