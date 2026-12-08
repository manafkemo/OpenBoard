import React, { useState } from 'react';
import { Bot, Check, Copy, Lock, Unlock, X } from 'lucide-react';
import { isTauri } from '../api';

interface McpModalProps {
  open: boolean;
  onClose: () => void;
}

const MCP_PASSCODE = '778005591';

export const McpModal: React.FC<McpModalProps> = ({ open, onClose }) => {
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [exePath, setExePath] = useState(
    () => localStorage.getItem('openboard.mcpExePath') ?? 'C:\\Tools\\openboard.exe'
  );
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const escapedPath = exePath.replace(/\\/g, '\\\\');
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        openboard: {
          command: escapedPath,
          args: ['mcp'],
        },
      },
    },
    null,
    2
  );

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === MCP_PASSCODE) {
      setUnlocked(true);
      setAuthError(null);
      setPassword('');
    } else {
      setAuthError('Incorrect password. Access denied.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(mcpConfigJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="task-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bot size={16} />
            <strong>MCP Server Configuration</strong>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {unlocked && (
              <button
                className="icon-btn"
                onClick={() => {
                  setUnlocked(false);
                  setPassword('');
                  setAuthError(null);
                }}
                title="Lock MCP Config"
              >
                <Lock size={14} /> Lock
              </button>
            )}
            <button className="icon-btn" onClick={onClose} title="Close">
              <X size={15} />
            </button>
          </div>
        </div>

        {!unlocked ? (
          <form className="task-panel-body" onSubmit={handleUnlock}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
              <Lock size={15} />
              <span>Enter password to access MCP server settings:</span>
            </div>
            <input
              autoFocus
              type="password"
              className="field-input"
              placeholder="Enter MCP password..."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (authError) setAuthError(null);
              }}
            />
            {authError && (
              <div style={{ color: 'var(--danger)', fontSize: 12 }}>{authError}</div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <Unlock size={14} /> Unlock
              </button>
            </div>
          </form>
        ) : (
          <div className="task-panel-body">
            <div className="field-row">
              <span className="field-label">Database</span>
              <code style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {isTauri()
                  ? '%APPDATA%\\OpenBoard\\OpenBoard.sqlite'
                  : 'Browser localStorage (use Windows .exe for SQLite MCP)'}
              </code>
            </div>

            <div className="field-row">
              <span className="field-label">Binary path</span>
              <input
                className="field-input"
                value={exePath}
                onChange={(e) => {
                  setExePath(e.target.value);
                  localStorage.setItem('openboard.mcpExePath', e.target.value);
                }}
                placeholder="C:\Tools\openboard.exe"
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="field-label">MCP Client Config (Claude / Cursor / Antigravity)</span>
                <button type="button" className="btn-secondary" onClick={handleCopy}>
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? 'Copied' : 'Copy JSON'}
                </button>
              </div>
              <pre
                style={{
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: 10,
                  fontSize: 12,
                  overflowX: 'auto',
                }}
              >
                {mcpConfigJson}
              </pre>
            </div>

            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>How to Manage & Use MCP</div>
              <ul style={{ paddingLeft: 18, color: 'var(--text-muted)', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <li>Download <code>openboard.exe</code> from your GitHub Release and save it to the binary path above.</li>
                <li>Paste the JSON config into your AI client&apos;s MCP settings file.</li>
                <li>Full MCP control (33 tools): <b>Projects</b> (list, create, rename, update theme/notes, archive, delete), <b>Lanes</b> (create, rename, move, set status, delete), <b>Tasks</b> (list, get, search, create, update, archive, restore, delete), <b>Jira Meta</b> (subtasks, story points, assignee, comments, links), <b>Pins</b>, <b>Labels</b>, <b>Modules</b>, <b>Sprints/Cycles</b>, and <b>JSON Export/Import</b>.</li>
                <li>CLI commands also work directly in PowerShell: <code>openboard help</code>.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
