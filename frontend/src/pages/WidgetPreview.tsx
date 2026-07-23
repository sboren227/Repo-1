import { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import { apiFetch } from '../lib/api';

export default function WidgetPreview() {
  const { tenant } = useAuth();
  const [primaryColor, setPrimaryColor] = useState('#2563eb');
  const [copied, setCopied] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const tenantSlug = tenant?.slug || '';

  // Load tenant branding
  useEffect(() => {
    if (!tenant?.slug) return;
    apiFetch<{ primaryColor: string }>(`/widget/config/${tenant.slug}`).then((res) => {
      if (res.success && res.data) {
        setPrimaryColor(res.data.primaryColor || '#2563eb');
      }
    }).catch(() => {});
  }, [tenant?.slug]);

  const embedCode = `<script src="${window.location.origin}/widget/prequal.js" data-tenant-slug="${tenantSlug}"></script>`;

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(embedCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [embedCode]);

  // Listen for prequal:complete events from the iframe
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data && event.data.type === 'prequal:complete') {
        setTestResult(JSON.stringify(event.data.result, null, 2));
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const widgetUrl = `/widget/prequal.html?tenantSlug=${encodeURIComponent(tenantSlug)}&primaryColor=${encodeURIComponent(primaryColor)}&tenantName=${encodeURIComponent(tenant?.name || '')}`;

  return (
    <>
      <div className="content-header">
        <h1>Widget Preview</h1>
      </div>
      <div className="content-body">
        {/* Embed code */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-header">
            <h3>Embed Code</h3>
          </div>
          <div className="card-body">
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Add this script tag to any page on your website to show the pre-qualification widget:
            </p>
            <div className="embed-code-box" style={{
              background: '#1e293b',
              color: '#e2e8f0',
              padding: '1rem',
              borderRadius: '8px',
              fontFamily: 'monospace',
              fontSize: '0.8125rem',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
            }}>
              {embedCode}
            </div>
            <button
              className="btn-secondary"
              onClick={handleCopy}
              style={{ marginTop: '0.75rem' }}
            >
              {copied ? '✓ Copied!' : 'Copy to clipboard'}
            </button>
          </div>
        </div>

        {/* Live preview */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
          {/* Desktop preview */}
          <div className="card">
            <div className="card-header">
              <h3>Desktop Preview</h3>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              <div style={{
                background: '#f1f5f9',
                borderRadius: '8px',
                overflow: 'hidden',
                position: 'relative',
                height: '500px',
              }}>
                <iframe
                  src={widgetUrl}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    background: '#fff',
                  }}
                  title="Widget Desktop Preview"
                />
              </div>
            </div>
          </div>

          {/* Mobile preview */}
          <div className="card">
            <div className="card-header">
              <h3>Mobile Preview</h3>
            </div>
            <div className="card-body" style={{ padding: 0, display: 'flex', justifyContent: 'center' }}>
              <div style={{
                width: '375px',
                height: '600px',
                background: '#f1f5f9',
                borderRadius: '12px',
                overflow: 'hidden',
                border: '2px solid #e2e8f0',
              }}>
                <iframe
                  src={widgetUrl}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    background: '#fff',
                  }}
                  title="Widget Mobile Preview"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Test result display */}
        {testResult && (
          <div className="card" style={{ marginTop: '1.5rem' }}>
            <div className="card-header">
              <h3>Test Submission Result</h3>
            </div>
            <div className="card-body">
              <pre style={{
                background: '#1e293b',
                color: '#e2e8f0',
                padding: '1rem',
                borderRadius: '8px',
                fontSize: '0.8125rem',
                overflowX: 'auto',
              }}>
                {testResult}
              </pre>
              <button
                className="btn-secondary"
                onClick={() => setTestResult(null)}
                style={{ marginTop: '0.75rem' }}
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
