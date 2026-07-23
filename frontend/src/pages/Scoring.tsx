import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/api';

interface ScoringConfig {
  weights: {
    timeInBusiness: number;
    monthlyRevenue: number;
    creditRange: number;
    equipmentType: number;
    equipmentCost: number;
  };
  thresholds: {
    tierA: number;
    tierB: number;
    tierC: number;
  };
  rateRanges: {
    tierA: { min: number; max: number };
    tierB: { min: number; max: number };
    tierC: { min: number; max: number };
  };
  creditScoreMapping: Record<string, number>;
  timeInBusinessMapping: Record<string, number>;
  revenueMapping: Record<string, number>;
}

const DEFAULTS: ScoringConfig = {
  weights: {
    timeInBusiness: 25,
    monthlyRevenue: 30,
    creditRange: 25,
    equipmentType: 10,
    equipmentCost: 10,
  },
  thresholds: {
    tierA: 75,
    tierB: 55,
    tierC: 35,
  },
  rateRanges: {
    tierA: { min: 5.5, max: 8.5 },
    tierB: { min: 8.0, max: 12.0 },
    tierC: { min: 11.0, max: 18.0 },
  },
  creditScoreMapping: {
    excellent: 95,
    good: 75,
    fair: 50,
    poor: 25,
  },
  timeInBusinessMapping: {
    '5+ years': 95,
    '3-5 years': 75,
    '1-3 years': 50,
    '<1 year': 20,
  },
  revenueMapping: {
    over500k: 95,
    '250k-500k': 75,
    '100k-250k': 55,
    '50k-100k': 35,
    under50k: 15,
  },
};

type ScoringConfigResponse = {
  id: string | null;
  config: ScoringConfig;
  updatedAt: string | null;
};

export default function Scoring() {
  const [config, setConfig] = useState<ScoringConfig>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<ScoringConfigResponse>('/scoring');
      if (res.success && res.data) {
        setConfig(res.data.config);
      } else {
        setError(res.error || 'Failed to load config');
      }
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const weightSum = Object.values(config.weights).reduce((a, b) => a + b, 0);
  const weightValid = weightSum === 100;

  const updateWeight = (key: keyof ScoringConfig['weights'], value: number) => {
    setConfig((prev) => ({
      ...prev,
      weights: { ...prev.weights, [key]: value },
    }));
  };

  const updateThreshold = (key: keyof ScoringConfig['thresholds'], value: number) => {
    setConfig((prev) => ({
      ...prev,
      thresholds: { ...prev.thresholds, [key]: value },
    }));
  };

  const updateRateRange = (tier: 'tierA' | 'tierB' | 'tierC', field: 'min' | 'max', value: number) => {
    setConfig((prev) => ({
      ...prev,
      rateRanges: {
        ...prev.rateRanges,
        [tier]: { ...prev.rateRanges[tier], [field]: value },
      },
    }));
  };

  const updateMapping = (
    mappingKey: 'creditScoreMapping' | 'timeInBusinessMapping' | 'revenueMapping',
    key: string,
    value: number,
  ) => {
    setConfig((prev) => ({
      ...prev,
      [mappingKey]: { ...prev[mappingKey], [key]: value },
    }));
  };

  const handleSave = async () => {
    if (!weightValid) {
      setError('Weights must sum to 100');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch('/scoring', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      if (res.success) {
        setSuccess('Scoring configuration saved successfully.');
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

  const resetToDefaults = () => {
    setConfig(structuredClone(DEFAULTS));
    setSuccess('Reset to defaults. Click Save to persist.');
    setTimeout(() => setSuccess(''), 3000);
  };

  if (loading) {
    return (
      <>
        <div className="content-header"><h1>Scoring</h1></div>
        <div className="content-body">
          <div className="loading-state"><div className="spinner" /><p>Loading config…</p></div>
        </div>
      </>
    );
  }

  const weightLabels: Array<{ key: keyof ScoringConfig['weights']; label: string; hint: string }> = [
    { key: 'timeInBusiness', label: 'Time in Business', hint: 'How long the business has operated' },
    { key: 'monthlyRevenue', label: 'Monthly Revenue', hint: 'Monthly revenue bracket' },
    { key: 'creditRange', label: 'Credit Score', hint: 'Applicant credit rating' },
    { key: 'equipmentType', label: 'Equipment Type', hint: 'Category of equipment' },
    { key: 'equipmentCost', label: 'Equipment Cost', hint: 'Total equipment price' },
  ];

  const mappingSections: Array<{
    key: 'creditScoreMapping' | 'timeInBusinessMapping' | 'revenueMapping';
    title: string;
  }> = [
    { key: 'creditScoreMapping', title: 'Credit Score → Points' },
    { key: 'timeInBusinessMapping', title: 'Time in Business → Points' },
    { key: 'revenueMapping', title: 'Monthly Revenue → Points' },
  ];

  return (
    <>
      <div className="content-header"><h1>Scoring Configuration</h1></div>
      <div className="content-body">
        {error && <div className="form-error" style={{ marginBottom: '1rem' }}>{error}</div>}
        {success && <div className="form-success" style={{ marginBottom: '1rem' }}>{success}</div>}

        {/* Weights */}
        <div className="card scoring-section">
          <div className="card-header">
            <h3>Factor Weights</h3>
            <span className={`weight-sum ${weightValid ? 'valid' : 'invalid'}`}>
              Sum: {weightSum}/100 {!weightValid && '⚠'}
            </span>
          </div>
          <div className="card-body">
            <div className="weight-slider-group">
              {weightLabels.map(({ key, label, hint }) => (
                <div key={key} className="weight-slider-item">
                  <div className="weight-slider-label">
                    {label}
                    <span>{hint}</span>
                  </div>
                  <div className="weight-slider">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={config.weights[key]}
                      onChange={(e) => updateWeight(key, parseInt(e.target.value))}
                    />
                    <span className="weight-slider-value">{config.weights[key]}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Thresholds */}
        <div className="card scoring-section">
          <div className="card-header"><h3>Approval Tier Thresholds</h3></div>
          <div className="card-body">
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              A lead must score at or above the threshold to qualify for that tier.
            </p>
            <div className="threshold-grid">
              {(['tierA', 'tierB', 'tierC'] as const).map((tier) => (
                <div key={tier} className="form-field">
                  <label>{tier === 'tierA' ? 'Tier A ≥' : tier === 'tierB' ? 'Tier B ≥' : 'Tier C ≥'}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={config.thresholds[tier]}
                    onChange={(e) => updateThreshold(tier, parseInt(e.target.value) || 0)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Rate Ranges */}
        <div className="card scoring-section">
          <div className="card-header"><h3>Rate Ranges (%)</h3></div>
          <div className="card-body">
            <div className="rate-range-grid">
              {(['tierA', 'tierB', 'tierC'] as const).map((tier) => (
                <div key={tier} className="rate-range-card">
                  <label>Tier {tier.slice(-1)}</label>
                  <div className="rate-range-inputs">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="50"
                      value={config.rateRanges[tier].min}
                      onChange={(e) => updateRateRange(tier, 'min', parseFloat(e.target.value) || 0)}
                    />
                    <span>% –</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="50"
                      value={config.rateRanges[tier].max}
                      onChange={(e) => updateRateRange(tier, 'max', parseFloat(e.target.value) || 0)}
                    />
                    <span>%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Mapping Tables */}
        {mappingSections.map(({ key, title }) => (
          <div key={key} className="card scoring-section">
            <div className="card-header"><h3>{title}</h3></div>
            <div className="card-body" style={{ padding: 0 }}>
              <div className="mapping-table">
                <table>
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Points (0–100)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(config[key]).map(([k, v]) => (
                      <tr key={k}>
                        <td style={{ fontWeight: 500 }}>{k}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={v}
                            onChange={(e) => updateMapping(key, k, parseInt(e.target.value) || 0)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}

        {/* Actions */}
        <div className="scoring-actions">
          <button onClick={handleSave} className="btn-primary btn-primary-sm" disabled={saving || !weightValid}>
            {saving ? 'Saving…' : 'Save Configuration'}
          </button>
          <button onClick={resetToDefaults} className="btn-secondary">Reset to Defaults</button>
        </div>
      </div>
    </>
  );
}
