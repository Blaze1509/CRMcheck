import apiClient from '../api/apiClient';
import { verifySecret } from '../utils/verifySecret';
import PageSkeleton, { ContentSkeleton } from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import InsightsPanel from '../components/InsightsPanel';
import { PageHeader } from '../components/WorkspaceUI';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import ListRefreshStatus from '../components/ListRefreshStatus';
import useSalesStore from '../store/salesStore';
import useAuthStore from '../store/authStore';
import AddSalesEntryForm from '../components/AddSalesEntryForm';
import EditSalesEntryForm from '../components/EditSalesEntryForm';
import VisitLogModal from '../components/VisitLogModal';
import CallLogModal from '../components/CallLogModal';
import SalesShareModal from '../components/SalesShareModal';
import ExportModal from '../components/ExportModal';
import SalesFirmDetail from '../components/SalesFirmDetail';
import SalesEntryTable from '../components/SalesEntryTable';
import SalesOverview from '../components/SalesOverview';
import { exportSalesEntriesToExcel } from '../utils/excelExport';
import { animatePageHeader } from '../utils/animations';
import { useListMotion, useScrollReveal, useSwapMotion } from '../hooks/useMotion';
import { SalesIcon, initials, sinceLabel } from '../utils/salesUi';
import toast from 'react-hot-toast';
import { filterSalesEntries, salesDateInstants } from '../utils/salesFilters';

const SEARCH_FIELDS = [
  ['firmName', 'Firm name'], ['anyName', 'Any contact name'], ['anyNumber', 'Any contact number'],
  ['gstNo', 'GST number'], ['accountContactName', 'Account name'], ['accountContactNumber', 'Account number'],
];

const VIEW_KEY = 'sales-directory-view';
const savedView = () => { try { return localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'list'; } catch { return 'list'; } };

const SalesDashboard = () => {
  // A05: live events refresh this list only while the page is mounted.
  useEffect(() => useSalesStore.getState().attachView(), []);
  useRealtimeRefresh(() => useSalesStore.getState().refreshEntries());
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [salesExecutiveFilter, setSalesExecutiveFilter] = useState('ALL');
  const [entryFilter, setEntryFilter] = useState('ALL');
  const [filterField, setFilterField] = useState('firmName');
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [dropdownAbove, setDropdownAbove] = useState(false);
  const searchInputRef = React.useRef(null);
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: ''
  });

  const headerRef = useRef(null);
  const pageRef = useRef(null);
  const listRef = useRef(null);
  const detailRef = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [view, setView] = useState(savedView);
  const changeView = (next) => {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* private mode: not remembered */ }
  };


  const { user, users, fetchUsers } = useAuthStore();
  const { entries, total, scopeTotal, stats, cities, areas, creators, options, loaded, loading, loadingMore, failed: listFailed, fetchEntryPage, fetchAllEntries, fetchAllSalesLogs } = useSalesStore();
  const canEdit = user?.role === 'HOST' || user?.role === 'SALES_ADMIN';
  const salesUsernames = useMemo(() => users
    .filter(u => ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes(u.role))
    .map(u => u.username).sort(), [users]);

  useEffect(() => {
    if (user?.role === 'HOST' || user?.role === 'SALES_ADMIN') {
      fetchUsers();
    }
  }, [fetchUsers, user?.role]);

  // Remove the separate date range refetch - all filtering is now client-side

  // Autocomplete values for the chosen field come from the server (all entries, not just loaded rows).
  const uniqueOptions = options;
  const filteredOptions = uniqueOptions.filter(option => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const v = option.toLowerCase();
    // name fields: contains; number/gst/other fields: startsWith
    if (['firmName', 'contactPerson1Name', 'contactPerson2Name', 'accountContactName', 'city', 'createdBy'].includes(filterField)) {
      return v.includes(q);
    }
    return v.startsWith(q);
  });

  // A01/A04: rows, stat cards and salesperson/date activity counts come from the server.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const { from: rangeFrom, to: rangeTo } = salesDateInstants(dateRange);
  const pageQuery = {
    field: filterField, q: debouncedSearch, city: cityFilter, area: areaFilter, entryFilter, exec: salesExecutiveFilter,
    from: rangeFrom ? rangeFrom.toISOString() : '', to: rangeTo ? rangeTo.toISOString() : '',
  };
  useEffect(() => {
    fetchEntryPage(pageQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageQuery is derived from exactly these inputs
  }, [filterField, debouncedSearch, cityFilter, areaFilter, entryFilter, salesExecutiveFilter, dateRange.startDate, dateRange.endDate]);

  const uniqueCities = cities;
  const uniqueAreas = areas;
  const salesExecutives = [...new Set([...salesUsernames, ...creators])].sort();
  const filterCount = [cityFilter !== 'ALL', areaFilter !== 'ALL', salesExecutiveFilter !== 'ALL', entryFilter !== 'ALL', Boolean(dateRange.startDate || dateRange.endDate)].filter(Boolean).length;
  const resetFilters = () => {
    setSearchQuery(''); setCityFilter('ALL'); setAreaFilter('ALL'); setSalesExecutiveFilter('ALL'); setEntryFilter('ALL');
    setDateRange({ startDate: '', endDate: '' });
  };

  // Only show a profile after the user selects a firm.
  const activeEntry = entries.find(e => e.id === activeId) || null;
  useListMotion(listRef, '> li', entries.length);
  useSwapMotion(detailRef, activeEntry?.id);
  const openFirm = (entry) => {
    setActiveId(entry.id);
    setMobileDetail(true);
    if (window.matchMedia('(max-width: 1099px)').matches) pageRef.current?.scrollIntoView({ block: 'start' });
  };
  const closeFirm = () => {
    setActiveId(null);
    setMobileDetail(false);
  };
  const loadMoreButton = entries.length < total && (
    <div className="sa-firms-more">
      <ActionButton type="button" onClick={() => fetchEntryPage(pageQuery, { append: true })} disabled={loadingMore}>
        {loadingMore ? 'Loading…' : `Load more · ${entries.length} of ${total}`}
      </ActionButton>
    </div>
  );

  const handleVisitClick = (entry) => {
    setSelectedEntry(entry);
    setShowVisitModal(true);
  };

  const handleCallClick = (entry) => {
    setSelectedEntry(entry);
    setShowCallModal(true);
  };

  const handleEditClick = (entry) => {
    setSelectedEntry(entry);
    setShowEditForm(true);
  };

  const handleExport = async (exportType, password) => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const secret = await verifySecret(password);

      if (secret.ok) {
        // Complete lists for the export (the page itself only holds the loaded pages).
        const [allEntries, allLogs] = await Promise.all([fetchAllEntries(), fetchAllSalesLogs()]);
        const dataToExport = exportType === 'filtered'
          ? filterSalesEntries(allEntries, allLogs, { filterField, searchQuery, cityFilter, areaFilter, entryFilter, salesExecutiveFilter, dateRange })
          : allEntries;

        if (dataToExport.length === 0) {
          toast.error('No data to export');
          return;
        }

        // Fetch full logs for Sheet 2
        let fullLogs = [];
        let logsMissing = false;
        try {
          fullLogs = (await apiClient.get('/sales-logs/full')).data;
        } catch (error) {
          logsMissing = true; // e.g. a role without access to the full log
          console.error('Full sales log unavailable for export:', error);
        }

        await exportSalesEntriesToExcel(dataToExport, fullLogs);
        toast.success(`Successfully exported ${dataToExport.length} sales entries to Excel`);
        if (logsMissing) toast.error('The visit and call log sheet is empty: the log could not be loaded for your account.');
        setShowExportModal(false);
      } else {
        toast.error(secret.error);
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const loadingPage = !loaded && !listFailed;
  useScrollReveal(pageRef, '.sa-workspace', !loadingPage);
  useEffect(() => {
    if (!loadingPage) animatePageHeader(headerRef.current);
  }, [loadingPage]);

  if (loadingPage) return <PageSkeleton pathname="/sales-dashboard" />;

  return (
    <div ref={pageRef} className="crm-page sa-page">
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Sales &amp; dealer network</span>
          <h1>Sales <em>activity</em></h1>
          <p>Manage your firm directory, track field visits and log client telecalling activity.</p>
        </div>
      </PageHeader>

      <InsightsPanel>
        <SalesOverview scopeTotal={scopeTotal} total={total} stats={stats} loading={loading} />
      </InsightsPanel>

      <section className="sa-panel" aria-label="Firm directory">
      <header className="sa-panel-head">
        <h2>Firm directory <span>{total.toLocaleString('en-IN')} records</span></h2>
        <div className="cf-header-actions">
          {user?.role === 'HOST' && (
            <ActionButton busy={isExporting} type="button" onClick={() => setShowExportModal(true)} disabled={isExporting} className="cf-btn cf-btn--ghost">
              <SalesIcon name="download" />{isExporting ? 'Exporting…' : 'Export Excel'}
            </ActionButton>
          )}
          <button type="button" onClick={() => setShowShareModal(true)} className="cf-btn cf-btn--dark"><SalesIcon name="share" />Share intake</button>
          <button type="button" onClick={() => setShowAddForm(true)} className="cf-btn cf-btn--primary"><SalesIcon name="plus" />Add firm</button>
        </div>
      </header>

      <section className="sa-toolbar" aria-label="Search and filters">
        <div className="sa-search">
          <select aria-label="Search in" value={filterField} onChange={(e) => { setFilterField(e.target.value); setSearchQuery(''); setHighlightedIndex(-1); }}>
            {SEARCH_FIELDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <div className="sa-search-input">
            <SalesIcon name="search" />
            <input aria-label="Search sales directory" type="text" ref={searchInputRef}
              placeholder={`Search ${(SEARCH_FIELDS.find(([value]) => value === filterField)?.[1] || 'firms').toLowerCase()}`}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setHighlightedIndex(-1); }}
              onFocus={() => {
                if (searchInputRef.current) setDropdownAbove(window.innerHeight - searchInputRef.current.getBoundingClientRect().bottom < 220);
                setShowDropdown(true);
              }}
              onBlur={() => setShowDropdown(false)}
              onKeyDown={(e) => {
                if (!showDropdown || filteredOptions.length === 0) return;
                if (e.key === 'ArrowDown') { e.preventDefault(); setHighlightedIndex(i => Math.min(i + 1, filteredOptions.length - 1)); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlightedIndex(i => Math.max(i - 1, 0)); }
                else if (e.key === 'Enter') { e.preventDefault(); const idx = highlightedIndex >= 0 ? highlightedIndex : 0; setSearchQuery(filteredOptions[idx]); setShowDropdown(false); setHighlightedIndex(-1); }
                else if (e.key === 'Tab' && filteredOptions.length === 1) { e.preventDefault(); setSearchQuery(filteredOptions[0]); setShowDropdown(false); setHighlightedIndex(-1); }
                else if (e.key === 'Escape') { setShowDropdown(false); setHighlightedIndex(-1); }
              }} />
            {searchQuery && <button type="button" aria-label="Clear search" className="sa-clear" onClick={() => setSearchQuery('')}>×</button>}
            {showDropdown && filteredOptions.length > 0 && (
              <ul className={`sa-suggest ${dropdownAbove ? 'is-above' : ''}`} role="listbox">
                {filteredOptions.slice(0, 50).map((option, index) => (
                  <li key={option} role="option" aria-selected={index === highlightedIndex}
                    onMouseDown={(e) => { e.preventDefault(); setSearchQuery(option); setShowDropdown(false); setHighlightedIndex(-1); }}
                    onMouseEnter={() => setHighlightedIndex(index)}>{option}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="cf-view-toggle" role="group" aria-label="Sales directory view">
          <button type="button" aria-pressed={view === 'list'} onClick={() => changeView('list')}>☷ List</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => changeView('table')}>▦ Table</button>
        </div>
        <button type="button" className={`sa-filter-toggle ${showFilters ? 'is-open' : ''}`} aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>
          <SalesIcon name="filter" />Location, activity &amp; date{filterCount > 0 && <b>{filterCount}</b>}
        </button>
      </section>

      {showFilters && (
        <section className="sa-filters" aria-label="Filters">
          <label><span>City</span>
            <select value={cityFilter} onChange={(e) => { setCityFilter(e.target.value); if (e.target.value === 'ALL') setAreaFilter('ALL'); }}>
              <option value="ALL">All cities</option>
              {uniqueCities.map(city => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
          <label><span>Area</span>
            <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} disabled={cityFilter === 'ALL'}>
              <option value="ALL">{cityFilter === 'ALL' ? 'Pick a city first' : 'All areas'}</option>
              {uniqueAreas.map(area => <option key={area} value={area}>{area}</option>)}
            </select>
          </label>
          {canEdit && <>
            <label><span>Sales executive</span>
              <select value={salesExecutiveFilter} onChange={(e) => setSalesExecutiveFilter(e.target.value)}>
                <option value="ALL">Everyone</option>
                {salesExecutives.map(ex => <option key={ex} value={ex}>{ex}</option>)}
              </select>
            </label>
            <label><span>Activity</span>
              <select value={entryFilter} onChange={(e) => setEntryFilter(e.target.value)}>
                <option value="ALL">All activity</option>
                <option value="CREATED_BY">Created by</option>
                <option value="VISITED_BY">Visited by</option>
                <option value="CALLED_BY">Called by</option>
              </select>
            </label>
          </>}
          <label><span>From</span><input type="date" value={dateRange.startDate} onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))} /></label>
          <label><span>To</span><input type="date" value={dateRange.endDate} onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))} /></label>
          {(filterCount > 0 || searchQuery) && <button type="button" className="sa-reset" onClick={resetFilters}>Reset filters</button>}
        </section>
      )}

      <ListRefreshStatus refreshing={loading && entries.length > 0} failed={listFailed} onRetry={() => fetchEntryPage(pageQuery)} />

      <div className={`sa-workspace ${mobileDetail ? 'is-detail' : ''} ${view === 'table' ? 'is-table' : ''}`}>
        {/* Table view uses the full width: the directory and an opened profile replace each other. */}
        {!(view === 'table' && activeEntry) && <section className="sa-directory" aria-label="Firm directory">
          <header className="sa-directory-head">
            <h2>Firms <span>{total.toLocaleString('en-IN')}</span></h2>
            <p>Select to view profile</p>
          </header>
          {loading && entries.length === 0 ? (
            <ContentSkeleton label="sales activity" variant="cards" />
          ) : entries.length === 0 ? (
            <div className="sa-empty-state">
              <SalesIcon name="building" size={22} />
              <p><b>No firms match</b>Try another search or reset the filters.</p>
              {(filterCount > 0 || searchQuery) && <button type="button" className="cf-btn cf-btn--ghost" onClick={resetFilters}>Reset filters</button>}
            </div>
          ) : view === 'table' ? (
            <>
              <SalesEntryTable entries={entries} canEdit={canEdit} onOpen={openFirm} onLogVisit={handleVisitClick} onLogCall={handleCallClick} onEdit={handleEditClick}
                filtered={salesExecutiveFilter !== 'ALL' || Boolean(dateRange.startDate || dateRange.endDate)} />
              {loadMoreButton}
            </>
          ) : (
            <ul className="sa-firms" ref={listRef}>
              {entries.map(entry => {
                const active = activeEntry?.id === entry.id;
                const place = [entry.area, entry.city].filter(Boolean).join(' · ');
                const visits = entry.visitCount ?? 0;
                const calls = entry.callCount ?? 0;
                const lastLabel = entry.lastLogType === 'VISIT' ? 'Last visit' : entry.lastLogType === 'CALL' ? 'Last call' : 'Last activity';
                return <li key={entry.id}>
                  <button type="button" className={`sa-firm ${active ? 'is-active' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => openFirm(entry)}>
                    <span className="sa-firm-identity">
                      <span className="sa-firm-mark" aria-hidden="true">{initials(entry.firmName)}</span>
                      <span className="sa-firm-main">
                        <b>{entry.firmName}</b>
                        {entry.contactPerson1Name && <span>{entry.contactPerson1Name}</span>}
                        {place && <span className="sa-firm-place">{place}</span>}
                      </span>
                      <span className="sa-firm-chevron" aria-hidden="true"><SalesIcon name="back" size={16} /></span>
                    </span>
                    <span className="sa-firm-activity">
                      <span className="sa-firm-counts">
                        <span><SalesIcon name="pin" size={13} /><b>{visits.toLocaleString('en-IN')}</b> {visits === 1 ? 'visit' : 'visits'}</span>
                        <span><SalesIcon name="phone" size={13} /><b>{calls.toLocaleString('en-IN')}</b> {calls === 1 ? 'call' : 'calls'}</span>
                      </span>
                      <span className="sa-firm-last">
                        {entry.lastLoggedAt ? <>{lastLabel}<time dateTime={entry.lastLoggedAt}>{sinceLabel(entry.lastLoggedAt)}</time></> : 'No activity yet'}
                      </span>
                    </span>
                  </button>
                </li>;
              })}
              {loadMoreButton && <li>{loadMoreButton}</li>}
            </ul>
          )}
        </section>}

        {(view === 'list' || activeEntry) && <div className="sa-detail-wrap" ref={detailRef}>
          {activeEntry ? (
            <SalesFirmDetail key={activeEntry.id} entry={activeEntry} canEdit={canEdit}
              onBack={closeFirm} onClose={closeFirm} onEdit={handleEditClick} onLogCall={handleCallClick} onLogVisit={handleVisitClick} />
          ) : !loading && (
            <div className="sa-empty-state sa-empty-state--panel"><SalesIcon name="building" size={22} /><p><b>Pick a firm</b>Its contacts and activity history show here.</p></div>
          )}
        </div>}
      </div>
      </section>

      {showAddForm && <AddSalesEntryForm onClose={() => setShowAddForm(false)} />}
      {showEditForm && selectedEntry && (
        <EditSalesEntryForm
          entry={selectedEntry}
          onClose={() => {
            setShowEditForm(false);
            setSelectedEntry(null);
          }}
        />
      )}
      {showVisitModal && selectedEntry && (
        <VisitLogModal
          entry={selectedEntry}
          onClose={() => {
            setShowVisitModal(false);
            setSelectedEntry(null);
          }}
        />
      )}
      {showCallModal && selectedEntry && (
        <CallLogModal
          entry={selectedEntry}
          onClose={() => {
            setShowCallModal(false);
            setSelectedEntry(null);
          }}
        />
      )}
      {showShareModal && (
        <SalesShareModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
        />
      )}
      {showExportModal && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
          totalCount={scopeTotal}
          filteredCount={total}
          title="Export Sales Entries to Excel"
        />
      )}
    </div>
  );
};

export default SalesDashboard;
