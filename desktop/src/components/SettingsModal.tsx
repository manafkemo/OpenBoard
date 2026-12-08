import React from 'react';
import { Download, RefreshCw, Upload, X } from 'lucide-react';
import type { ImportMode, ThemeMode } from '../types';

interface SettingsModalProps {
  open: boolean;
  theme: ThemeMode;
  density: 'comfortable' | 'compact';
  autoUpdate: boolean;
  updateStatus: string | null;
  updateProgress: number | null;
  updateReadyToRestart: boolean;
  onChangeTheme: (t: ThemeMode) => void;
  onChangeDensity: (d: 'comfortable' | 'compact') => void;
  onChangeAutoUpdate: (enabled: boolean) => void;
  onCheckForUpdates: () => Promise<void>;
  onRestartNow: () => Promise<void>;
  onExportAll: () => Promise<void>;
  onImport: (mode: ImportMode) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  theme,
  density,
  autoUpdate,
  updateStatus,
  updateProgress,
  updateReadyToRestart,
  onChangeTheme,
  onChangeDensity,
  onChangeAutoUpdate,
  onCheckForUpdates,
  onRestartNow,
  onExportAll,
  onImport,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="task-panel-header">
          <strong>Settings & Data</strong>
          <button className="icon-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="task-panel-body">
          <div className="field-row">
            <span className="field-label">Appearance</span>
            <select
              className="field-select"
              value={theme}
              onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
            >
              <option value="auto">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Card density</span>
            <select
              className="field-select"
              value={density}
              onChange={(e) =>
                onChangeDensity(e.target.value as 'comfortable' | 'compact')
              }
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>

          <div className="field-row">
            <span className="field-label">Auto-updates</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoUpdate}
                onChange={(e) => onChangeAutoUpdate(e.target.checked)}
              />
              <span>Automatically check for updates on startup</span>
            </label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn-secondary" onClick={onCheckForUpdates}>
                <RefreshCw size={14} /> Check for Updates
              </button>
              {updateReadyToRestart && (
                <button className="btn-primary" onClick={onRestartNow}>
                  Restart Now
                </button>
              )}
              {updateStatus && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{updateStatus}</span>
              )}
            </div>

            {updateProgress !== null && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                  <span>Downloading update...</span>
                  <strong>{updateProgress}%</strong>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${updateProgress}%`, transition: 'width 0.15s ease' }}
                  />
                </div>
              </div>
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={onExportAll}>
              <Download size={14} /> Export All JSON
            </button>
            <button className="btn-secondary" onClick={() => onImport('Merge')}>
              <Upload size={14} /> Import (Merge)
            </button>
            <button className="btn-secondary" onClick={() => onImport('Replace')}>
              <Upload size={14} /> Import (Replace)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
