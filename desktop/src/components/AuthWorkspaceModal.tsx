import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, LogOut, Users, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  checkUsernameAvailable,
  claimUserProfile,
  createWorkspace,
  getDisplayName,
  inviteUserByUsername,
  joinWorkspaceByCode,
  respondToInvite,
  supabase,
  validateUsername,
  type Workspace,
  type WorkspaceInvite,
  type WorkspaceMember,
} from '../supabaseClient';

interface AuthWorkspaceModalProps {
  open: boolean;
  required?: boolean;
  user: User | null;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  onSelectWorkspace: (id: string | null) => Promise<void>;
  onRefreshWorkspaces: (user: User) => Promise<void>;
  onClose: () => void;
}

const GoogleIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
  </svg>
);

const OpenBoardMark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="32" cy="32" r="27.5" stroke="#6366F1" strokeWidth="7.5" />
    <rect x="21.5" y="18" width="8.5" height="28" rx="3" fill="#6366F1" />
    <rect x="34" y="18" width="8.5" height="18" rx="3" fill="#6366F1" />
  </svg>
);

export const AuthWorkspaceModal: React.FC<AuthWorkspaceModalProps> = ({
  open,
  required = false,
  user,
  workspaces,
  activeWorkspaceId,
  members,
  pendingInvites,
  onSelectWorkspace,
  onRefreshWorkspaces,
  onClose,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newWsName, setNewWsName] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const handleGoogleAuth = async () => {
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (err) throw err;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('provider') && msg.toLowerCase().includes('not enabled')) {
        setError('Google sign-in is not enabled yet in Supabase (Authentication → Providers → Google).');
      } else {
        setError(msg);
      }
      setBusy(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'signup') {
        const errMsg = validateUsername(username);
        if (errMsg) {
          setError(errMsg);
          setBusy(false);
          return;
        }
        const available = await checkUsernameAvailable(username);
        if (!available) {
          setError(`Username "@${username}" is already taken. Please choose another.`);
          setBusy(false);
          return;
        }
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username, display_name: username } },
        });
        if (err) throw err;
        if (data.user && data.session) {
          await claimUserProfile(data.user, username);
          await onRefreshWorkspaces(data.user);
        } else if (data.user) {
          setError('Account created! Check your email to confirm, then sign in.');
        }
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data.user) await onRefreshWorkspaces(data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const authForm = (
    <form className="auth-card" onSubmit={handleAuth}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <OpenBoardMark size={30} />
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>
            {mode === 'signin' ? 'Sign in to OpenBoard' : 'Create your OpenBoard account'}
          </h2>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {mode === 'signin'
            ? 'Welcome back — sync your boards across Desktop & Web.'
            : 'Choose a unique lowercase username to collaborate and get your personal MCP config.'}
        </p>
      </div>

      <div className="auth-tabs">
        <button
          type="button"
          className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
          onClick={() => { setMode('signin'); setError(null); }}
        >
          Sign In
        </button>
        <button
          type="button"
          className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
          onClick={() => { setMode('signup'); setError(null); }}
        >
          Create Account
        </button>
      </div>

      <button
        type="button"
        className="auth-google-btn"
        disabled={busy}
        onClick={handleGoogleAuth}
      >
        <GoogleIcon /> Continue with Google
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 11.5 }}>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        <span>or with email</span>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      {mode === 'signup' && (
        <div>
          <div className="field-label" style={{ marginBottom: 5, fontWeight: 600 }}>Username</div>
          <input
            required
            className="auth-input"
            placeholder="e.g. manaf_dev"
            aria-label="Username"
            value={username}
            onChange={(e) => {
              const raw = e.target.value;
              if (/[A-Z]/.test(raw)) {
                setError('Capital letters are not allowed in usernames.');
              }
              setUsername(raw.toLowerCase().replace(/[^a-z0-9_]/g, ''));
            }}
          />
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Lowercase only (a–z, 0–9, _), 3–24 chars, unique per user.
          </div>
        </div>
      )}

      <div>
        <div className="field-label" style={{ marginBottom: 5, fontWeight: 600 }}>Email</div>
        <input
          type="email"
          required
          className="auth-input"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div>
        <div className="field-label" style={{ marginBottom: 5, fontWeight: 600 }}>Password</div>
        <input
          type="password"
          required
          minLength={6}
          className="auth-input"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && (
        <div style={{ color: 'var(--danger)', fontSize: 12.5, background: 'rgba(239,68,68,0.1)', padding: '9px 12px', borderRadius: 8 }}>
          {error}
        </div>
      )}

      <button type="submit" className="auth-submit-btn" disabled={busy}>
        {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In & Sync' : 'Create Account & Sync'}
      </button>
    </form>
  );

  // Dedicated modern split screen when auth is required
  if (!user && required) {
    return (
      <div className="auth-screen">
        <div className="auth-hero-pane">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <OpenBoardMark size={32} />
            <strong style={{ fontSize: 18, color: '#fff' }}>OpenBoard</strong>
          </div>

          <div>
            <h1>Turn plans into agent-ready tasks.</h1>
            <p style={{ color: '#94a3b8', fontSize: 15, maxWidth: 420 }}>
              Kanban boards, sprints, story points, real-time team sync, and a dedicated 33-tool MCP server for every account.
            </p>
            <ul className="auth-hero-bullets">
              <li><CheckCircle2 size={16} color="#818cf8" /> Real-time sync between Windows .exe &amp; Web</li>
              <li><CheckCircle2 size={16} color="#818cf8" /> Project-colored cards, sprints &amp; velocity reports</li>
              <li><CheckCircle2 size={16} color="#818cf8" /> Isolated personal MCP config per @username</li>
            </ul>
          </div>

          <div style={{ fontSize: 12, color: '#64748b' }}>
            Plan. Organize. Execute.
          </div>
        </div>

        <div className="auth-form-pane">
          {authForm}
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={() => { if (!required) onClose(); }}>
      <div className="modal-card" style={!user ? { width: 440, padding: 24 } : undefined} onClick={(e) => e.stopPropagation()}>
        {user && (
          <div className="task-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={16} />
              <strong>Account &amp; Team Workspaces</strong>
            </div>
            {!required && (
              <button className="icon-btn" onClick={onClose}>
                <X size={15} />
              </button>
            )}
          </div>
        )}

        {!user ? (
          authForm
        ) : (
          <div className="task-panel-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>@{getDisplayName(user)}</strong>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{user.email}</div>
              </div>
              <button
                className="btn-secondary"
                onClick={async () => {
                  await supabase.auth.signOut();
                  await onSelectWorkspace(null);
                }}
              >
                <LogOut size={13} /> Sign Out
              </button>
            </div>

            <div className="field-row">
              <span className="field-label">Workspace</span>
              <select
                className="field-select"
                value={activeWorkspaceId ?? ''}
                onChange={(e) => onSelectWorkspace(e.target.value || null)}
              >
                <option value="">Offline Local Store</option>
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>

            {activeWs && (
              <>
                <div className="field-row">
                  <span className="field-label">Invite Code</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <code className="badge" style={{ fontSize: 12 }}>{activeWs.invite_code}</code>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={async () => {
                        await navigator.clipboard.writeText(activeWs.invite_code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                      {copied ? 'Copied' : 'Copy Code'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={async () => {
                        const base = typeof window !== 'undefined' && window.location.origin.startsWith('http')
                          ? window.location.origin
                          : 'https://openboard.app';
                        const link = `${base}/?invite=${activeWs.invite_code}`;
                        await navigator.clipboard.writeText(link);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 1800);
                      }}
                    >
                      {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                      {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
                    </button>
                  </div>
                </div>

                <form
                  className="inline-add"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!inviteUsername.trim()) return;
                    setError(null);
                    setNotice(null);
                    try {
                      await inviteUserByUsername(activeWs.id, inviteUsername);
                      setNotice(`Invitation sent to @${inviteUsername.toLowerCase().replace(/^@/, '')}`);
                      setInviteUsername('');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : String(err));
                    }
                  }}
                >
                  <input
                    placeholder="Invite teammate by @username..."
                    value={inviteUsername}
                    onChange={(e) => setInviteUsername(e.target.value.toLowerCase())}
                  />
                  <button type="submit" className="btn-primary">Invite</button>
                </form>
              </>
            )}

            {pendingInvites.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                <strong style={{ fontSize: 12 }}>Pending Invitations ({pendingInvites.length})</strong>
                {pendingInvites.map((inv) => (
                  <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
                    <span>
                      <strong>{inv.workspace_name}</strong> (from @{inv.invited_by_username})
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '4px 9px', fontSize: 11 }}
                        onClick={async () => {
                          const wsId = await respondToInvite(inv.id, true);
                          await onRefreshWorkspaces(user);
                          if (wsId) await onSelectWorkspace(wsId);
                        }}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '4px 9px', fontSize: 11 }}
                        onClick={async () => {
                          await respondToInvite(inv.id, false);
                          await onRefreshWorkspaces(user);
                        }}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {notice && <div style={{ color: 'var(--success)', fontSize: 12 }}>{notice}</div>}

            <form
              className="inline-add"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!inviteInput.trim()) return;
                setError(null);
                try {
                  const wsId = await joinWorkspaceByCode(inviteInput, user);
                  setInviteInput('');
                  await onRefreshWorkspaces(user);
                  await onSelectWorkspace(wsId);
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              <input
                placeholder="Join team with invite code (OB-...)"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
              />
              <button type="submit" className="btn-secondary">Join</button>
            </form>

            <form
              className="inline-add"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newWsName.trim()) return;
                setError(null);
                try {
                  const ws = await createWorkspace(newWsName, user);
                  setNewWsName('');
                  await onRefreshWorkspaces(user);
                  await onSelectWorkspace(ws.id);
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              <input
                placeholder="Create new team workspace..."
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
              />
              <button type="submit" className="btn-primary">Create</button>
            </form>

            {error && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}

            {members.length > 0 && (
              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>
                  Team Members ({members.length})
                </div>
                <div className="task-badges">
                  {members.map((m) => (
                    <span key={m.user_id} className="badge">
                      @{m.display_name || m.email} ({m.role})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
