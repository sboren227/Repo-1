import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleTenantNameChange(value: string) {
    setTenantName(value);
    // Auto-generate slug if user hasn't manually edited it
    if (!tenantSlug || tenantSlug === slugFromName(tenantName)) {
      setTenantSlug(slugFromName(value));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!email || !password || !tenantName || !tenantSlug) {
      setError('Please fill in all fields.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    if (!slugRegex.test(tenantSlug)) {
      setError(
        'Slug must contain only lowercase letters, numbers, and hyphens.',
      );
      return;
    }

    setSubmitting(true);
    const result = await signup(email, password, tenantName, tenantSlug);
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      navigate('/dashboard');
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1>PreQual</h1>
          <p className="auth-subtitle">Create your account</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <div className="form-error">{error}</div>}

          <div className="form-field">
            <label htmlFor="tenantName">Company name</label>
            <input
              id="tenantName"
              type="text"
              value={tenantName}
              onChange={(e) => handleTenantNameChange(e.target.value)}
              placeholder="Acme Equipment Co."
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="tenantSlug">
              URL slug{' '}
              <span className="field-hint">
                — used for your widget URL
              </span>
            </label>
            <input
              id="tenantSlug"
              type="text"
              value={tenantSlug}
              onChange={(e) =>
                setTenantSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, ''),
                )
              }
              placeholder="acme-equipment"
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{' '}
          <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
