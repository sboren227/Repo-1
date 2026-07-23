import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/api';

interface Lead {
  id: string;
  businessName: string;
  timeInBusiness: string;
  monthlyRevenue: string;
  creditRange: string;
  equipmentType: string;
  equipmentCost: string;
  approvalTier: string | null;
  rateRangeLow: string | null;
  rateRangeHigh: string | null;
  status: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LeadsResponse {
  leads: Lead[];
  total: number;
  page: number;
  totalPages: number;
}

const STATUS_OPTIONS = ['', 'submitted', 'contacted', 'funded', 'declined'] as const;

export default function Leads() {
  const [leadsData, setLeadsData] = useState<LeadsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (status) params.set('status', status);
      if (search) params.set('search', search);

      const res = await apiFetch<LeadsResponse>(`/leads?${params.toString()}`);
      if (res.success && res.data) {
        setLeadsData(res.data);
      } else {
        setError(res.error || 'Failed to load leads');
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleSearch = () => {
    setPage(1);
    setSearch(searchInput);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    setPage(1);
  };

  const handleStatusAction = async (leadId: string, newStatus: string) => {
    setActionLoading(leadId);
    try {
      const res = await apiFetch(`/leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.success) {
        fetchLeads();
        if (expandedId === leadId) setExpandedId(null);
      }
    } catch {
      // ignore
    } finally {
      setActionLoading(null);
    }
  };

  const handleExport = () => {
    const token = localStorage.getItem('prequal_token');
    if (!token) return;
    // Direct fetch to get the CSV blob
    fetch('/api/leads/export', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `prequal-leads-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const formatCost = (cost: string) => `$${Number(cost).toLocaleString()}`;
  const formatDate = (date: string) => new Date(date).toLocaleDateString();

  return (
    <>
      <div className="content-header">
        <h1>Leads</h1>
        <button onClick={handleExport} className="btn-secondary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export CSV
        </button>
      </div>
      <div className="content-body">
        {/* Filters */}
        <div className="filters-bar">
          <input
            className="search-input"
            type="text"
            placeholder="Search business or equipment…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button onClick={handleSearch} className="btn-secondary">Search</button>
          <select value={status} onChange={(e) => handleStatusChange(e.target.value)}>
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.filter(Boolean).map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Content */}
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading leads…</p>
          </div>
        ) : error ? (
          <div className="error-state">
            <p>{error}</p>
            <button onClick={fetchLeads} className="btn-secondary" style={{ marginTop: '1rem' }}>Retry</button>
          </div>
        ) : !leadsData || leadsData.leads.length === 0 ? (
          <div className="empty-state">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            <p>No leads found</p>
            <p style={{ fontSize: '0.8125rem', marginTop: '0.5rem' }}>
              {search || status ? 'Try adjusting your filters.' : 'Leads will appear here when buyers complete your pre-qualification widget.'}
            </p>
          </div>
        ) : (
          <div className="card">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Business Name</th>
                    <th>Equipment</th>
                    <th>Cost</th>
                    <th>Tier</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {leadsData.leads.map((lead) => (
                    <>
                      <tr
                        key={lead.id}
                        className={expandedId === lead.id ? 'expanded' : ''}
                        onClick={() => toggleExpand(lead.id)}
                      >
                        <td style={{ fontWeight: 500 }}>{lead.businessName}</td>
                        <td>{lead.equipmentType}</td>
                        <td>{formatCost(lead.equipmentCost)}</td>
                        <td>
                          {lead.approvalTier ? (
                            <span className={`badge badge-tier-${lead.approvalTier.toLowerCase()}`}>
                              Tier {lead.approvalTier}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-${lead.status}`}>{lead.status}</span>
                        </td>
                        <td style={{ color: 'var(--color-text-muted)', fontSize: '0.8125rem' }}>
                          {formatDate(lead.createdAt)}
                        </td>
                      </tr>
                      {expandedId === lead.id && (
                        <tr key={`${lead.id}-detail`}>
                          <td colSpan={6} style={{ padding: 0 }}>
                            <div className="lead-detail">
                              <div className="lead-detail-grid">
                                <div className="lead-detail-item">
                                  <label>Business Name</label>
                                  <span>{lead.businessName}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Time in Business</label>
                                  <span>{lead.timeInBusiness}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Monthly Revenue</label>
                                  <span>{lead.monthlyRevenue}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Credit Range</label>
                                  <span>{lead.creditRange}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Equipment Type</label>
                                  <span>{lead.equipmentType}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Equipment Cost</label>
                                  <span>{formatCost(lead.equipmentCost)}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Approval Tier</label>
                                  <span>{lead.approvalTier ? `Tier ${lead.approvalTier}` : '—'}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Rate Range</label>
                                  <span>
                                    {lead.rateRangeLow && lead.rateRangeHigh
                                      ? `${Number(lead.rateRangeLow).toFixed(1)}% – ${Number(lead.rateRangeHigh).toFixed(1)}%`
                                      : '—'}
                                  </span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Email</label>
                                  <span>{lead.contactEmail || '—'}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Phone</label>
                                  <span>{lead.contactPhone || '—'}</span>
                                </div>
                                <div className="lead-detail-item">
                                  <label>Submitted</label>
                                  <span>{formatDate(lead.createdAt)}</span>
                                </div>
                              </div>
                              <div className="lead-detail-actions">
                                {lead.status !== 'contacted' && (
                                  <button
                                    className="btn-secondary btn-warning"
                                    onClick={(e) => { e.stopPropagation(); handleStatusAction(lead.id, 'contacted'); }}
                                    disabled={actionLoading === lead.id}
                                  >
                                    {actionLoading === lead.id ? '…' : 'Mark Contacted'}
                                  </button>
                                )}
                                {lead.status !== 'funded' && (
                                  <button
                                    className="btn-secondary btn-success"
                                    onClick={(e) => { e.stopPropagation(); handleStatusAction(lead.id, 'funded'); }}
                                    disabled={actionLoading === lead.id}
                                  >
                                    {actionLoading === lead.id ? '…' : 'Mark Funded'}
                                  </button>
                                )}
                                {lead.status !== 'declined' && (
                                  <button
                                    className="btn-secondary btn-danger"
                                    onClick={(e) => { e.stopPropagation(); handleStatusAction(lead.id, 'declined'); }}
                                    disabled={actionLoading === lead.id}
                                  >
                                    {actionLoading === lead.id ? '…' : 'Mark Declined'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div style={{ padding: '1rem 1.5rem' }}>
              <div className="pagination">
                <div className="pagination-info">
                  Showing {((leadsData.page - 1) * 20) + 1}–{Math.min(leadsData.page * 20, leadsData.total)} of {leadsData.total} leads
                </div>
                <div className="pagination-buttons">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Prev
                  </button>
                  {Array.from({ length: Math.min(leadsData.totalPages, 7) }, (_, i) => {
                    const start = Math.max(1, Math.min(page - 3, leadsData.totalPages - 6));
                    const p = start + i;
                    if (p > leadsData.totalPages) return null;
                    return (
                      <button
                        key={p}
                        className={p === page ? 'active' : ''}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    disabled={page >= leadsData.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
