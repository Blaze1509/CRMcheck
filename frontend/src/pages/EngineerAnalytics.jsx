import { CleanupChart } from '../components/EngineerCharts';
import EngineerPerformance from '../components/EngineerPerformance';
import { PageHeader } from '../components/WorkspaceUI';
import React, { useState, useEffect, useCallback } from 'react';
import useAuthStore from '../store/authStore';
import apiClient from '../api/apiClient';

const EngineerAnalytics = () => {
  const [report, setReport] = useState(null);
  const [failedPeriod, setFailedPeriod] = useState(null);
  const [retry, setRetry] = useState(0);
  const [deletionHistory, setDeletionHistory] = useState([]);
  const [serviceDeletionHistory, setServiceDeletionHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingServiceHistory, setLoadingServiceHistory] = useState(true);
  const [timeFilter, setTimeFilter] = useState('30');
  const { user } = useAuthStore();

  const timeFilters = [
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
    { value: '90', label: 'Last 3 months' },
    { value: '180', label: 'Last 6 months' },
    { value: 'all', label: 'All time' }
  ];

  const periodLabel = timeFilters.find(f => f.value === timeFilter)?.label || 'Selected period';

  const fetchDeletionHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const response = await apiClient.get('/analytics/deletion-history');
      setDeletionHistory(response.data);
    } catch {
      console.error('Failed to fetch deletion history');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const fetchServiceDeletionHistory = useCallback(async () => {
    try {
      setLoadingServiceHistory(true);
      const response = await apiClient.get('/analytics/service-deletion-history');
      setServiceDeletionHistory(response.data);
    } catch {
      console.error('Failed to fetch service deletion history');
    } finally {
      setLoadingServiceHistory(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'HOST') return;
    const controller = new AbortController();
    apiClient.get('/analytics/engineers', { params: { days: timeFilter }, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setReport({ period: timeFilter, rows: data });
        setFailedPeriod(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedPeriod(timeFilter);
      });
    return () => controller.abort();
  }, [user?.role, timeFilter, retry]);

  useEffect(() => {
    if (user?.role === 'HOST') {
      fetchDeletionHistory();
      fetchServiceDeletionHistory();
    }
  }, [user?.id, user?.role, fetchDeletionHistory, fetchServiceDeletionHistory]);

  if (user?.role !== 'HOST') {
    return (
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="bg-brand-light border border-brand/30 text-brand px-5 py-4 rounded-lg flex items-center gap-3">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span className="font-semibold text-sm">Access denied. Only HOST users can view performance analytics.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="crm-page ">
      {/* Header */}
      <PageHeader className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Performance &amp; metrics</span>
          <h1>Engineer <em>analytics</em></h1>
          <p>Find aging calls and compare how each engineer’s assigned work closes.</p>
        </div>
        <select
          aria-label="Time period"
          value={timeFilter}
          onChange={(e) => { setFailedPeriod(null); setTimeFilter(e.target.value); }}
          className="od-select ea-period"
        >
          {timeFilters.map(filter => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
      </PageHeader>

      <EngineerPerformance queueEngineers={report?.rows} engineers={report?.period === timeFilter ? report.rows : []}
        periodLabel={periodLabel} loading={report?.period !== timeFilter && failedPeriod !== timeFilter} failed={failedPeriod === timeFilter}
        onRetry={() => { setFailedPeriod(null); setRetry(value => value + 1); }} />

      {/* Deletion History Section */}
      <CleanupChart callDeletes={deletionHistory} serviceDeletes={serviceDeletionHistory} />
      <div className="crm-audit-columns"><div className="crm-panel mt-8 bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stroke">
          <h2 className="text-sm font-bold text-charcoal flex items-center gap-2">
            <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Call Deletion History (Audit Trail)
          </h2>
        </div>

        {loadingHistory ? (
          <div className="px-6 py-8 text-center text-charcoal-muted">
            <p className="text-xs font-semibold">Loading deletion logs...</p>
          </div>
        ) : deletionHistory.length === 0 ? (
          <div className="px-6 py-8 text-center text-charcoal-muted">
            <p className="text-xs">No deletion records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="crm-table min-w-full divide-y divide-stroke">
              <thead className="bg-canvas-alt">
                <tr>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Deleted By</th>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Date & Time</th>
                  <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Calls Deleted</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stroke">
                {deletionHistory.map((entry, index) => (
                  <tr key={entry.id} className="hover:bg-canvas transition-colors">
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal-muted">{index + 1}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal">{entry.deletedByName}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{new Date(entry.deletedAt).toLocaleString()}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-light text-brand border border-brand/30">
                        {entry.callCount} calls
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Service Deletion History Section */}
      <div className="crm-panel mt-8 bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stroke">
          <h2 className="text-sm font-bold text-charcoal flex items-center gap-2">
            <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Workshop Deletion History (Audit Trail)
          </h2>
        </div>

        {loadingServiceHistory ? (
          <div className="px-6 py-8 text-center text-charcoal-muted">
            <p className="text-xs font-semibold">Loading service deletion logs...</p>
          </div>
        ) : serviceDeletionHistory.length === 0 ? (
          <div className="px-6 py-8 text-center text-charcoal-muted">
            <p className="text-xs">No service deletion records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="crm-table min-w-full divide-y divide-stroke">
              <thead className="bg-canvas-alt">
                <tr>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Deleted By</th>
                  <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Date & Time</th>
                  <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Services Deleted</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stroke">
                {serviceDeletionHistory.map((entry, index) => (
                  <tr key={entry.id} className="hover:bg-canvas transition-colors">
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal-muted">{index + 1}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal">{entry.deletedByName}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{new Date(entry.deletedAt).toLocaleString()}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-light text-brand border border-brand/30">
                        {entry.serviceCount} services
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div></div>
    </div>
  );
};

export default EngineerAnalytics;
