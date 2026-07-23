import { useEffect, useState, useCallback } from 'react';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { apiFetch } from '../lib/api';

interface DashboardStats {
  totalLeads: number;
  byStatus: Record<string, number>;
  byTier: Record<string, number>;
  conversionRate: number;
  fundingRate: number;
  recentLeads: Array<{
    id: string;
    businessName: string;
    equipmentType: string;
    equipmentCost: string;
    approvalTier: string | null;
    status: string;
    createdAt: string;
  }>;
}

export default function Dashboard() {
  const { user, tenant, loading, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
    }
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-card"><p>Loading…</p></div>
      </div>
    );
  }

  if (!user || !tenant) return null;

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>PreQual</h2>
          <div className="tenant-name">{tenant.name}</div>
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/dashboard" end className={({ isActive: a }) => `sidebar-link${a ? ' active' : ''}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/dashboard/leads" className={({ isActive: a }) => `sidebar-link${a ? ' active' : ''}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>Leads</span>
          </NavLink>
          <NavLink to="/dashboard/scoring" className={({ isActive: a }) => `sidebar-link${a ? ' active' : ''}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>Scoring</span>
          </NavLink>
          <NavLink to="/dashboard/settings" className={({ isActive: a }) => `sidebar-link${a ? ' active' : ''}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>Settings</span>
          </NavLink>
          <NavLink to="/dashboard/widget-preview" className={({ isActive: a }) => `sidebar-link${a ? ' active' : ''}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
            <span>Widget Preview</span>
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="user-email">{user.email}</span>
            <button onClick={logout} className="btn-secondary" style={{ width: '100%' }}>
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="main-content">
        <Outlet />
      </div>
    </div>
  );
}

export function DashboardHome() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const res = await apiFetch<DashboardStats>('/stats');
      if (res.success && res.data) {
        setStats(res.data);
      } else {
        setStatsError(res.error || 'Failed to load stats');
      }
    } catch {
      setStatsError('Network error');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const maxBar = stats ? Math.max(
    stats.byStatus.submitted || 0,
    stats.byStatus.contacted || 0,
    stats.byStatus.funded || 0,
    stats.byStatus.declined || 0,
    1
  ) : 1;

  const barHeight = (val: number) => Math.max(4, (val / maxBar) * 140);

  return (
    <>
      <div className="content-header">
        <h1>Dashboard</h1>
      </div>
      <div className="content-body">
        {statsLoading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading stats…</p>
          </div>
        ) : statsError ? (
          <div className="error-state">
            <p>{statsError}</p>
            <button onClick={fetchStats} className="btn-secondary" style={{ marginTop: '1rem' }}>Retry</button>
          </div>
        ) : stats ? (
          <>
            {/* Stats cards */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Total Leads</div>
                <div className="stat-value">{stats.totalLeads}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Submitted</div>
                <div className="stat-value" style={{ color: '#3b82f6' }}>{stats.byStatus.submitted}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Contacted</div>
                <div className="stat-value" style={{ color: '#eab308' }}>{stats.byStatus.contacted}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Funded</div>
                <div className="stat-value" style={{ color: '#22c55e' }}>{stats.byStatus.funded}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Conversion Rate</div>
                <div className="stat-value">{stats.conversionRate}%</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
              {/* Status bar chart */}
              <div className="card">
                <div className="card-header"><h3>Status Breakdown</h3></div>
                <div className="card-body">
                  <div className="bar-chart">
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byStatus.submitted}</div>
                      <div className="bar-chart-bar submitted" style={{ height: `${barHeight(stats.byStatus.submitted)}px` }} />
                      <div className="bar-chart-label">Submitted</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byStatus.contacted}</div>
                      <div className="bar-chart-bar contacted" style={{ height: `${barHeight(stats.byStatus.contacted)}px` }} />
                      <div className="bar-chart-label">Contacted</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byStatus.funded}</div>
                      <div className="bar-chart-bar funded" style={{ height: `${barHeight(stats.byStatus.funded)}px` }} />
                      <div className="bar-chart-label">Funded</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byStatus.declined}</div>
                      <div className="bar-chart-bar declined" style={{ height: `${barHeight(stats.byStatus.declined)}px` }} />
                      <div className="bar-chart-label">Declined</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tier breakdown */}
              <div className="card">
                <div className="card-header"><h3>Approval Tiers</h3></div>
                <div className="card-body">
                  <div className="bar-chart">
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byTier.A}</div>
                      <div className="bar-chart-bar" style={{ height: `${barHeight(stats.byTier.A)}px`, background: '#22c55e' }} />
                      <div className="bar-chart-label">Tier A</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byTier.B}</div>
                      <div className="bar-chart-bar" style={{ height: `${barHeight(stats.byTier.B)}px`, background: '#3b82f6' }} />
                      <div className="bar-chart-label">Tier B</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byTier.C}</div>
                      <div className="bar-chart-bar" style={{ height: `${barHeight(stats.byTier.C)}px`, background: '#eab308' }} />
                      <div className="bar-chart-label">Tier C</div>
                    </div>
                    <div className="bar-chart-item">
                      <div className="bar-chart-value">{stats.byTier.Decline}</div>
                      <div className="bar-chart-bar" style={{ height: `${barHeight(stats.byTier.Decline)}px`, background: '#ef4444' }} />
                      <div className="bar-chart-label">Decline</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent leads */}
            <div className="card">
              <div className="card-header">
                <h3>Recent Leads</h3>
                <NavLink to="/dashboard/leads" className="btn-secondary" style={{ fontSize: '0.8125rem' }}>
                  View all
                </NavLink>
              </div>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Business</th>
                      <th>Equipment</th>
                      <th>Cost</th>
                      <th>Tier</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentLeads.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>
                          No leads yet
                        </td>
                      </tr>
                    ) : (
                      stats.recentLeads.map((lead) => (
                        <tr key={lead.id}>
                          <td style={{ fontWeight: 500 }}>{lead.businessName}</td>
                          <td>{lead.equipmentType}</td>
                          <td>${Number(lead.equipmentCost).toLocaleString()}</td>
                          <td>
                            {lead.approvalTier ? (
                              <span className={`badge badge-tier-${lead.approvalTier.toLowerCase()}`}>
                                Tier {lead.approvalTier}
                              </span>
                            ) : (
                              <span className="badge badge-tier-decline">—</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge badge-${lead.status}`}>{lead.status}</span>
                          </td>
                          <td style={{ color: 'var(--color-text-muted)' }}>
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
