import React, { useState } from 'react';
import { Bot, Check, Copy, X } from 'lucide-react';
import { isTauri } from '../api';

interface McpModalProps {
  open: boolean;
  username: string;
  workspaceId: string | null;
  onClose: () => void;
}

export const McpModal: React.FC<McpModalProps> = ({ open, username, workspaceId, onClose }) => {
  const cleanUser = (username || 'default').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const [exePath, setExePath] = useState(
    () => localStorage.getItem(`openboard.mcpExePath.${cleanUser}`) ?? 'C:\\Tools\\openboard.exe'
  );
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const escapedPath = exePath.replace(/\\/g, '\\\\');
  const storePath = `%APPDATA%\\\\OpenBoard\\\\OpenBoard-${cleanUser}.sqlite`;
  const serverKey = `openboard-${cleanUser}`;

  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        [serverKey]: {
          command: escapedPath,
          args: ['mcp', '--store', storePath],
          env: {
            OPENBOARD_USER: cleanUser,
            ...(workspaceId ? { OPENBOARD_WORKSPACE: workspaceId } : {}),
          },
        },
      },
    },
    null,
    2
  );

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
            <strong>MCP Server — @{cleanUser}</strong>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={15} />
          </button>
        </div>

        <div className="task-panel-body">
          <div className="field-row">
            <span className="field-label">Account</span>
            <span className="badge">@{cleanUser} (Dedicated MCP Config)</span>
          </div>

          <div className="field-row">
            <span className="field-label">Store path</span>
            <code style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {isTauri() ? `OpenBoard-${cleanUser}.sqlite` : `Cloud Sync (${cleanUser}) / localStorage`}
            </code>
          </div>

          <div className="field-row">
            <span className="field-label">Binary path</span>
            <input
              className="field-input"
              value={exePath}
              onChange={(e) => {
                setExePath(e.target.value);
                localStorage.setItem(`openboard.mcpExePath.${cleanUser}`, e.target.value);
              }}
              placeholder="C:\Tools\openboard.exe"
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="field-label">Your Unique MCP Client Config ({serverKey})</span>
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
            <div className="field-label" style={{ marginBottom: 6 }}>How to Manage &amp; Use MCP</div>
            <ul style={{ paddingLeft: 18, color: 'var(--text-muted)', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <li>Each OpenBoard account (<code>@{cleanUser}</code>) gets its own isolated MCP server config and store path.</li>
              <li>Download <code>openboard.exe</code> from your GitHub Release and save it to the binary path above.</li>
              <li>Paste the JSON config into Claude Desktop, Cursor, or Antigravity MCP settings.</li>
              <li>Full MCP control (33 tools): Projects, Lanes, Tasks, Jira Meta, Pins, Labels, Modules, Sprints, and Export/Import.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
