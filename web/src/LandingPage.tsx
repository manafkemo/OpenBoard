import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  Layers,
  Monitor,
  Search,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import './landing.css';

interface LandingPageProps {
  onGetStarted: () => void;
}

type WorkflowTab = 'kanban' | 'sprints' | 'list' | 'reports';

const RELEASE_URL = 'https://github.com/manafkemo/OpenBoard/releases/latest';
const RELEASE_API = 'https://api.github.com/repos/manafkemo/OpenBoard/releases/latest';

const OpenBoardLogo = () => (
  <svg width="28" height="28" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="32" cy="32" r="27.5" stroke="#6366F1" strokeWidth="7.5" />
    <rect x="21.5" y="18" width="8.5" height="28" rx="3" fill="#6366F1" />
    <rect x="34" y="18" width="8.5" height="18" rx="3" fill="#6366F1" />
  </svg>
);

export const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted }) => {
  const [activeTab, setActiveTab] = useState<WorkflowTab>('kanban');
  const [latestTag, setLatestTag] = useState<string | null>(null);
  const [latestExeUrl, setLatestExeUrl] = useState<string>(RELEASE_URL);

  useEffect(() => {
    fetch(RELEASE_API)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.tag_name) setLatestTag(String(data.tag_name));
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const setupExe = assets.find(
          (a: { name?: string; browser_download_url?: string }) =>
            typeof a.name === 'string' && a.name.endsWith('-setup.exe')
        );
        if (setupExe?.browser_download_url) {
          setLatestExeUrl(setupExe.browser_download_url);
        } else if (data.html_url) {
          setLatestExeUrl(data.html_url);
        }
      })
      .catch(() => {});
  }, []);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const container = document.querySelector('.landing');
    const target = document.getElementById(id);
    if (!container || !target) return;
    const start = container.scrollTop;
    const navOffset = 66;
    const end = target.getBoundingClientRect().top - container.getBoundingClientRect().top + start - navOffset;
    const duration = 750;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      container.scrollTop = start + (end - start) * eased;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const desktopFeatures = [
    'Native Windows 10 & 11 (.exe & .msi) powered by Tauri v2 + Rust',
    'Offline-first local SQLite database (%APPDATA%\\OpenBoard)',
    'Real-time cloud sync with Web & teammates via Supabase',
    'Kanban Board & List View with drag-and-drop + keyboard shortcuts',
    'Sprints / Cycles, Modules / Epics, Subtasks, Story Points & Issue Links',
    'Project-colored cards, custom lanes, colored labels & Activity History',
    'Built-in Auto-Updater with live progress bar & percentage counter',
    'Bundled openboard.exe MCP Server (33 tools) with per-user isolation',
  ];

  const webFeatures = [
    'Instant browser access — zero installation required',
    'Live Supabase Realtime sync with Windows .exe and team members',
    'Required lowercase unique @username + Email or Google Sign-In',
    'Shared Team Workspaces with OB-XXXXXX invite codes',
    '"Assigned to Me" filter & live collaborator member badges',
    'Full Jira workflow: Kanban, List, Sprints, Subtasks, Comments & Reports',
    'Global Ctrl+K Command Palette & Quick Board Search filter',
    'Export & Import JSON backups anytime, works offline via localStorage',
  ];

  return (
    <div className="landing">
      {/* Top Navbar */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#top" className="lp-brand" onClick={(e) => scrollToSection(e, 'top')}>
            <OpenBoardLogo />
            <span>OpenBoard</span>
          </a>

          <nav className="lp-nav-links" aria-label="Main navigation">
            <a href="#workflows" onClick={(e) => scrollToSection(e, 'workflows')}>Workflows</a>
            <a href="#agents" onClick={(e) => scrollToSection(e, 'agents')}>AI &amp; MCP</a>
            <a href="#features" onClick={(e) => scrollToSection(e, 'features')}>Features</a>
            <a href="#platforms" onClick={(e) => scrollToSection(e, 'platforms')}>Desktop &amp; Web</a>
          </nav>

          <div className="lp-nav-actions">
            <button type="button" className="lp-btn-outline" onClick={onGetStarted}>
              Sign In
            </button>
            <button type="button" className="lp-btn-primary" onClick={onGetStarted}>
              Get Started <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="lp-hero">
        <div className="lp-container">
          <div className="lp-pill">
            <Sparkles size={14} /> Built for Windows 10/11, Web &amp; AI Agents
          </div>
          <h1>Turn plans into agent-ready tasks</h1>
          <p>
            A fast, lightweight Jira-style project manager with Kanban boards, sprints, story points,
            real-time team sync, and a built-in 33-tool MCP server for your AI agents.
          </p>
          <div className="lp-hero-ctas">
            <button type="button" className="lp-btn-primary" onClick={onGetStarted}>
              Open Web App / Sign Up <ArrowRight size={16} />
            </button>
            <a href={latestExeUrl} target="_blank" rel="noreferrer" className="lp-btn-outline">
              <Download size={16} /> Download for Windows {latestTag ? `(${latestTag})` : '(.exe)'}
            </a>
          </div>

          {/* Interactive Board Illustration */}
          <div className="lp-board-frame" aria-label="OpenBoard interface preview">
            <div className="lp-board-chrome">
              <div className="lp-dots">
                <span style={{ background: '#f87171' }} />
                <span style={{ background: '#fbbf24' }} />
                <span style={{ background: '#34d399' }} />
              </div>
              <span>OpenBoard — Core Platform (OB) • Synced with Windows .exe &amp; Web</span>
              <span>@manaf_dev</span>
            </div>
            <div className="lp-mock-grid">
              <div className="lp-mock-sidebar">
                <div className="lp-mock-nav-item">🏠 Home</div>
                <div className="lp-mock-nav-item active">📋 Work items</div>
                <div className="lp-mock-nav-item">📅 Sprints / Cycles</div>
                <div className="lp-mock-nav-item">🧩 Modules / Epics</div>
                <div className="lp-mock-nav-item">📊 Reports</div>
                <div className="lp-mock-nav-item">🤖 MCP Server</div>
              </div>
              <div className="lp-mock-cols">
                <div className="lp-mock-col">
                  <div className="lp-mock-col-head"><span>To Do</span><span>2</span></div>
                  <div className="lp-mock-card">
                    <div className="lp-mock-meta"><span>OB-12</span><span>High • 5 pts</span></div>
                    <strong>Real-time Supabase sync across EXE &amp; Web</strong>
                    <div style={{ marginTop: 6, color: '#6366f1', fontSize: 11 }}>@manaf_dev • 2/3 subtasks</div>
                  </div>
                  <div className="lp-mock-card" style={{ borderLeftColor: '#10b981' }}>
                    <div className="lp-mock-meta"><span>OB-15</span><span>Medium • 3 pts</span></div>
                    <strong>Per-account MCP server config</strong>
                  </div>
                </div>
                <div className="lp-mock-col">
                  <div className="lp-mock-col-head"><span>In Progress</span><span>1</span></div>
                  <div className="lp-mock-card">
                    <div className="lp-mock-meta"><span>OB-14</span><span>Urgent • 8 pts</span></div>
                    <strong>Ship Windows auto-updater with progress bar</strong>
                    <div style={{ marginTop: 6, color: '#1868db', fontSize: 11 }}>Sprint 4 • Feature</div>
                  </div>
                </div>
                <div className="lp-mock-col">
                  <div className="lp-mock-col-head"><span>Done</span><span>1</span></div>
                  <div className="lp-mock-card" style={{ opacity: 0.85 }}>
                    <div className="lp-mock-meta"><span>OB-10</span><span>Done • 3 pts</span></div>
                    <strong>Project-colored task cards &amp; dark mode</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Workflows Section */}
      <section id="workflows" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>Every team works better in OpenBoard</h2>
            <p>
              Plan sprints, track subtasks, filter by priority or assignee, and measure velocity —
              all synced seamlessly between your desktop app and browser.
            </p>
          </div>

          <div className="lp-tabs" role="tablist" aria-label="Workflow views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'kanban'}
              className={`lp-tab-btn ${activeTab === 'kanban' ? 'active' : ''}`}
              onClick={() => setActiveTab('kanban')}
            >
              Kanban Board
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sprints'}
              className={`lp-tab-btn ${activeTab === 'sprints' ? 'active' : ''}`}
              onClick={() => setActiveTab('sprints')}
            >
              Sprints &amp; Cycles
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'list'}
              className={`lp-tab-btn ${activeTab === 'list' ? 'active' : ''}`}
              onClick={() => setActiveTab('list')}
            >
              List &amp; Filters
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reports'}
              className={`lp-tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('reports')}
            >
              Reports &amp; Velocity
            </button>
          </div>

          <div className="lp-board-frame" style={{ padding: 28 }}>
            {activeTab === 'kanban' && (
              <div>
                <h3>Visual Kanban with Project-Colored Cards</h3>
                <p style={{ color: '#4b5563', marginTop: 6 }}>
                  Drag work items across custom columns, rename or add lanes inline, and watch card accents
                  adapt automatically to each project&apos;s theme color.
                </p>
              </div>
            )}
            {activeTab === 'sprints' && (
              <div>
                <h3>2-Week Sprints, Backlog &amp; Progress Bars</h3>
                <p style={{ color: '#4b5563', marginTop: 6 }}>
                  Create sprints with start and end dates, assign tasks out of the backlog, and track
                  live completion percentage per sprint and module.
                </p>
              </div>
            )}
            {activeTab === 'list' && (
              <div>
                <h3>Fast List View, &ldquo;Assigned to Me&rdquo; &amp; Instant Search</h3>
                <p style={{ color: '#4b5563', marginTop: 6 }}>
                  Filter by Priority, Issue Type, Label, Sprint, Assignee, or hit <code>Ctrl+K</code> to
                  jump to any issue across all projects in milliseconds.
                </p>
              </div>
            )}
            {activeTab === 'reports' && (
              <div>
                <h3>Story Points Velocity &amp; Status Breakdown</h3>
                <p style={{ color: '#4b5563', marginTop: 6 }}>
                  Monitor completed vs. total story points, priority distribution, and per-sprint health
                  in real time as tasks move to Done.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* AI Agents & MCP Band */}
      <section id="agents" className="lp-dark-band">
        <div className="lp-container lp-two-col">
          <div>
            <div className="lp-pill" style={{ background: 'rgba(99,102,241,0.2)', color: '#c7d2fe' }}>
              <Bot size={14} /> Built-in Model Context Protocol (MCP)
            </div>
            <h2 style={{ fontSize: 'clamp(26px, 3.5vw, 36px)', fontWeight: 800, marginBottom: 14 }}>
              Ship faster with AI agents in OpenBoard
            </h2>
            <p style={{ color: '#cbd5e1', fontSize: 16, marginBottom: 20 }}>
              Connect Claude, Cursor, Codex, or Antigravity directly to OpenBoard using{' '}
              <code>openboard.exe mcp</code>. Every user account gets its own isolated MCP config and
              database store with 33 tools covering projects, lanes, tasks, subtasks, comments, and sprints.
            </p>
            <button type="button" className="lp-btn-primary" onClick={onGetStarted}>
              Get Your Personal MCP Config <ArrowRight size={15} />
            </button>
          </div>

          <pre className="lp-code-box">
{`{
  "mcpServers": {
    "openboard-manaf_dev": {
      "command": "C:\\\\Tools\\\\openboard.exe",
      "args": ["mcp", "--store", "%APPDATA%\\\\OpenBoard\\\\OpenBoard-manaf_dev.sqlite"],
      "env": {
        "OPENBOARD_USER": "manaf_dev"
      }
    }
  }
}`}
          </pre>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="lp-section tinted">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>More than project management</h2>
            <p>Everything modern software teams need — lightweight, offline-capable, and cloud-synced.</p>
          </div>

          <div className="lp-features-grid">
            <div className="lp-feature-card">
              <Zap size={20} color="#1868db" />
              <h3>Tiny Native Windows .exe</h3>
              <p>Built on Rust + Tauri v2 with native WebView2 and built-in auto-updates with live download progress.</p>
            </div>
            <div className="lp-feature-card">
              <Users size={20} color="#1868db" />
              <h3>Live Team Collaboration</h3>
              <p>Create team workspaces, share OB-XXXXXX invite codes, assign tasks to @teammates, and sync via Realtime.</p>
            </div>
            <div className="lp-feature-card">
              <Layers size={20} color="#1868db" />
              <h3>Full Jira Issue Depth</h3>
              <p>Story points, subtasks, issue links (blocks/relates), comments, due dates, and full audit history.</p>
            </div>
            <div className="lp-feature-card">
              <Search size={20} color="#1868db" />
              <h3>Command Palette (Ctrl+K)</h3>
              <p>Search titles, keys, notes, and modules across every project without touching the mouse.</p>
            </div>
            <div className="lp-feature-card">
              <Monitor size={20} color="#1868db" />
              <h3>Works Offline &amp; Online</h3>
              <p>Local SQLite on Windows and localStorage on Web keep you productive offline and sync when connected.</p>
            </div>
            <div className="lp-feature-card">
              <Bot size={20} color="#1868db" />
              <h3>33-Tool Agent Control</h3>
              <p>Let AI assistants create projects, triage bugs, move cards, log comments, and manage sprints safely.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Desktop vs Web Feature List */}
      <section id="platforms" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-head">
            <h2>Complete Feature List: Windows App &amp; Web</h2>
            <p>One unified OpenBoard experience across your Windows desktop and browser.</p>
          </div>

          <div className="lp-matrix">
            <div className="lp-matrix-box">
              <h3>Windows Desktop App (.exe)</h3>
              <ul>
                {desktopFeatures.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lp-matrix-box">
              <h3>OpenBoard Web App</h3>
              <ul>
                {webFeatures.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={16} color="#1868db" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <span>© {new Date().getFullYear()} OpenBoard — Plan. Organize. Execute.</span>
          <div style={{ display: 'flex', gap: 18 }}>
            <a href={latestExeUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
              Windows Releases {latestTag ? `(${latestTag})` : ''}
            </a>
            <button type="button" onClick={onGetStarted} style={{ color: '#1868db', fontWeight: 600 }}>
              Sign In / Launch Web App
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
