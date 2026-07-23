import { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import { apiFetch } from '../lib/api';

interface TenantData {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
  webhookUrl: string | null;
}

export default function Settings() {
  const { tenant } = useAuth();
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#2563eb');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copied, setCopied] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookTestResult, setWebhookTestResult] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [webhookTestError, setWebhookTestError] = useState('');

  const slug = tenant?.slug || 'your-slug';

  useEffect(() => {
    if (tenant) {
      setLogoUrl(tenant.logoUrl || '');
      setPrimaryColor(tenant.primaryColor || '#2563eb');
      setWebhookUrl(tenant.webhookUrl || '');
    }
  }, [tenant]);

  const handleSave = async () => {
    if (!tenant) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      // Validate color
      if (!/^#[0-9a-fA-F]{6}$/.test(primaryColor)) {
        setError('Primary color must be a valid hex color (e.g., #2563eb).');
        setSaving(false);
        return;
      }

      const res = await apiFetch<TenantData>(`/tenants/${tenant.id}`, {
        method: 'PUT',
        body: JSON.stringify({ logoUrl: logoUrl || null, primaryColor, webhookUrl: webhookUrl || null }),
      });
      if (res.success) {
        setSuccess('Settings saved successfully.');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(res.error || 'Failed to save');
      }
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  const embedCode = `<script>
  (function(w,d,s,o,f,js,fjs){
    w['PrequalWidget']=o;w[o]=w[o]||function(){
    (w[o].q=w[o].q||[]).push(arguments)};
    js=d.createElement(s),fjs=d.getElementsByTagName(s)[0];
    js.id=o;js.src=f;js.async=1;fjs.parentNode.insertBefore(js,fjs);
  }(window,document,'script','prequal','https://cdn.prequal.app/widget.js'));
  prequal('init', { tenant: '${slug}' });
</script>
<div id="prequal-widget"></div>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = embedCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleTestWebhook = async () => {
    const url = webhookUrl.trim();
    if (!url) {
      setWebhookTestResult('error');
      setWebhookTestError('Enter a webhook URL first');
      return;
    }
    if (!/^https?:\/\/.+/.test(url)) {
      setWebhookTestResult('error');
      setWebhookTestError('Invalid URL — must start with http:// or https://');
      return;
    }

    setWebhookTestResult('testing');
    setWebhookTestError('');

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'lead.created',
          tenantId: tenant?.id ?? 'test-tenant',
          lead: {
            id: 'test-lead-00000000-0000-0000-0000-000000000000',
            businessName: 'Test Business',
            timeInBusiness: '3-5 years',
            monthlyRevenue: '100k-250k',
            creditRange: 'good',
            equipmentType: 'Excavator',
            equipmentCost: 75000,
            approvalTier: 'A',
            rateRangeLow: 5.5,
            rateRangeHigh: 8.5,
            status: 'submitted',
            contactEmail: 'test@example.com',
            contactPhone: '555-0100',
            createdAt: new Date().toISOString(),
          },
        }),
      });

      if (res.ok) {
        setWebhookTestResult('success');
        setTimeout(() => setWebhookTestResult('idle'), 4000);
      } else {
        setWebhookTestResult('error');
        setWebhookTestError(`HTTP ${res.status}: ${res.statusText}`);
      }
    } catch (err) {
      setWebhookTestResult('error');
      setWebhookTestError(err instanceof Error ? err.message : 'Network error');
    }
  };

  return (
    <>
      <div className="content-header"><h1>Settings</h1></div>
      <div className="content-body">
        {error && <div className="form-error" style={{ marginBottom: '1rem' }}>{error}</div>}
        {success && <div className="form-success" style={{ marginBottom: '1rem' }}>{success}</div>}

        <div className="settings-grid">
          {/* Branding */}
          <div className="card settings-section">
            <div className="card-header"><h3>Branding</h3></div>
            <div className="card-body">
              <div className="form-field">
                <label htmlFor="logoUrl">Logo URL</label>
                <input
                  id="logoUrl"
                  type="url"
                  placeholder="https://example.com/logo.png"
                  value={logoUrl}
                  onChange={(e) => { setLogoUrl(e.target.value); setLogoError(false); }}
                />
              </div>
              <div className="logo-preview">
                {logoUrl && !logoError ? (
                  <img
                    src={logoUrl}
                    alt="Logo preview"
                    onError={() => setLogoError(true)}
                  />
                ) : (
                  <div className="no-logo">
                    {logoError ? 'Failed to load logo image' : 'No logo set'}
                  </div>
                )}
              </div>

              <div className="form-field" style={{ marginTop: '1.25rem' }}>
                <label htmlFor="primaryColor">Primary Color</label>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input
                    id="primaryColor"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    style={{ width: '48px', height: '36px', padding: '2px', cursor: 'pointer' }}
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    placeholder="#2563eb"
                    style={{ flex: 1 }}
                  />
                </div>
              </div>
              <div className="color-preview">
                <div className="color-swatch" style={{ background: primaryColor }} />
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>Widget primary color</span>
              </div>

              <button
                onClick={handleSave}
                className="btn-primary btn-primary-sm"
                disabled={saving}
                style={{ marginTop: '1.25rem' }}
              >
                {saving ? 'Saving…' : 'Save Settings'}
              </button>
            </div>
          </div>

          {/* Widget Embed */}
          <div className="card settings-section">
            <div className="card-header">
              <h3>Widget Embed Code</h3>
            </div>
            <div className="card-body">
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                Add this snippet to your website where you want the pre-qualification widget to appear.
              </p>
              <div className="embed-code-block">
                <button className="copy-btn" onClick={handleCopy}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <pre>{embedCode}</pre>
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="card settings-section">
            <div className="card-header">
              <h3>Notifications</h3>
            </div>
            <div className="card-body">
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                Receive real-time JSON notifications when new leads are submitted.
              </p>

              <div className="form-field">
                <label htmlFor="webhookUrl">Webhook URL</label>
                <input
                  id="webhookUrl"
                  type="url"
                  placeholder="https://your-server.com/webhook"
                  value={webhookUrl}
                  onChange={(e) => {
                    setWebhookUrl(e.target.value);
                    setWebhookTestResult('idle');
                    setWebhookTestError('');
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', alignItems: 'center' }}>
                <button
                  onClick={handleTestWebhook}
                  className="btn-secondary btn-secondary-sm"
                  disabled={webhookTestResult === 'testing'}
                  style={{ fontSize: '0.8125rem' }}
                >
                  {webhookTestResult === 'testing' ? 'Testing…' : 'Test Webhook'}
                </button>

                {webhookTestResult === 'success' && (
                  <span style={{ color: 'var(--color-success, #16a34a)', fontSize: '0.8125rem', fontWeight: 500 }}>
                    ✓ Test payload delivered successfully
                  </span>
                )}
                {webhookTestResult === 'error' && webhookTestError && (
                  <span style={{ color: 'var(--color-danger, #dc2626)', fontSize: '0.8125rem' }}>
                    {webhookTestError}
                  </span>
                )}
              </div>

              <button
                onClick={handleSave}
                className="btn-primary btn-primary-sm"
                disabled={saving}
                style={{ marginTop: '1.25rem' }}
              >
                {saving ? 'Saving…' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
