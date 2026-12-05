import React from 'react';
import { Download, Upload, X } from 'lucide-react';
import type { ImportMode, ThemeMode } from '../types';

interface SettingsModalProps {
  open: boolean;
  theme: ThemeMode;
  density: 'comfortable' | 'compact';
  onChangeTheme: (t: ThemeMode) => void;
  onChangeDensity: (d: 'comfortable' | 'compact') => void;
  onExportAll: () => Promise<void>;
  onImport: (mode: ImportMode) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  theme,
  density,
  onChangeTheme,
  onChangeDensity,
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
              <option value="System">System</option>
              <option value="Light">Light</option>
              <option value="Dark">Dark</option>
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
