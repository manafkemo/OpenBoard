import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { LandingPage } from '../../web/src/LandingPage';

describe('OpenBoard Full Interactive End-to-End Flow', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('supports full project, sprint, module, label, task, history, filter, search, archive, and settings workflows', async () => {
    const user = userEvent.setup();
    render(<App bypassAuthGate />);

    // 1. Initial load creates default project & 4 lanes
    await waitFor(() => {
      expect(screen.getByText('Backlog')).toBeInTheDocument();
      expect(screen.getByText('Todo')).toBeInTheDocument();
      expect(screen.getByText('In Progress')).toBeInTheDocument();
      expect(screen.getByText('Done')).toBeInTheDocument();
    });

    // 2. Create a new project via New Project modal
    await user.click(screen.getByTitle('New project'));
    await user.type(screen.getByPlaceholderText('Project name...'), 'Web App');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Select project' })).toBeInTheDocument();
      expect(screen.getByText('Web App', { selector: 'strong' })).toBeInTheDocument();
    });

    // 3. Create a Label
    await user.click(screen.getByRole('button', { name: /Labels/i }));
    await user.type(screen.getByPlaceholderText('New label name...'), 'Bug');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.getByText('Bug')).toBeInTheDocument());

    // 4. Create a Module
    await user.click(screen.getByRole('button', { name: /Modules/i }));
    await user.type(screen.getByPlaceholderText('New module name...'), 'Auth');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.getByText('Auth')).toBeInTheDocument());

    // 5. Create a Sprint / Cycle
    await user.click(screen.getByRole('button', { name: /Sprints \/ Cycles/i }));
    await user.type(screen.getByPlaceholderText('New 2-week sprint name...'), 'Sprint 1');
    await user.click(screen.getByRole('button', { name: 'Create Sprint' }));
    await waitFor(() => expect(screen.getByText('Sprint 1')).toBeInTheDocument());

    // 6. Add a work item in Todo lane
    await user.click(screen.getByRole('button', { name: /Work items/i }));
    const addInputs = await screen.findAllByPlaceholderText('+ Add work item');
    await user.type(addInputs[1], 'Fix login bug{enter}');
    await waitFor(() => expect(screen.getByText('Fix login bug')).toBeInTheDocument());

    // 7. Open Task Panel and edit Status, Priority, Type, Module, Sprint, Due Date, Label, Notes
    await user.click(screen.getByText('Fix login bug'));
    const panel = screen.getByRole('complementary', { name: 'Task details' });
    const selects = within(panel).getAllByRole('combobox');
    await user.selectOptions(selects[0], 'doing');
    await user.selectOptions(selects[1], 'high');
    await user.selectOptions(selects[2], 'bug');
    await user.selectOptions(selects[3], within(selects[3]).getByText('Auth').getAttribute('value')!);
    await user.selectOptions(selects[4], within(selects[4]).getByText('Sprint 1').getAttribute('value')!);

    const dateInput = panel.querySelector('input[type="date"]') as HTMLInputElement;
    await user.type(dateInput, '2026-12-20');

    await user.click(within(panel).getByRole('button', { name: 'Bug' }));
    await user.type(within(panel).getByLabelText('Story Points'), '5');
    await user.type(within(panel).getByLabelText('Assignee'), 'alice');
    await user.type(within(panel).getByPlaceholderText('Add subtask...'), 'Check logs{enter}');
    await user.type(within(panel).getByPlaceholderText('WEB-2'), 'WEBA-2{enter}');
    const notesBox = within(panel).getByPlaceholderText('Add notes...');
    await user.type(notesBox, 'Reproduced on Windows');
    await user.tab();

    // 7b. Post a comment and check Comments tab
    await user.click(within(panel).getAllByRole('button')[1]);
    await user.type(within(panel).getByPlaceholderText('Write a comment...'), 'Investigating now');
    await user.click(within(panel).getByRole('button', { name: 'Post Comment' }));
    expect(within(panel).getByText('Investigating now')).toBeInTheDocument();

    // 8. Check History tab records changes
    await user.click(within(panel).getByRole('button', { name: /History/i }));
    await waitFor(() => {
      expect(within(panel).getByText('priority')).toBeInTheDocument();
      expect(within(panel).getByText('status')).toBeInTheDocument();
    });

    // 8b. Check Reports & Velocity view
    await user.click(screen.getByRole('button', { name: /Reports/i }));
    await waitFor(() => {
      expect(screen.getByText(/Story Points Velocity/i)).toBeInTheDocument();
      expect(screen.getByText(/0 \/ 5 pts/i)).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Work items/i }));

    // 8c. Quick Board Search filter
    await user.type(screen.getByLabelText('Filter board'), 'nonexistent');
    expect(screen.queryByText('Fix login bug')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Filter board'));
    expect(screen.getByText('Fix login bug')).toBeInTheDocument();

    // 9. Switch to List view & test Priority filter
    await user.click(screen.getByRole('button', { name: /List/i }));
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'urgent');
    expect(screen.queryByText('Fix login bug')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'high');
    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Kanban/i }));

    // 10. Test Home view shows In progress item
    await user.click(screen.getByRole('button', { name: /Home/i }));
    await waitFor(() => expect(screen.getByText(/In progress \(1\)/i)).toBeInTheDocument());
    await user.click(screen.getByText('Fix login bug'));

    // 11. Test Search (Command Palette)
    await user.click(screen.getByRole('button', { name: /Search/i }));
    await user.type(screen.getByPlaceholderText(/Search work items/i), 'login');
    await waitFor(() => {
      const paletteMatches = screen.getAllByText('Fix login bug');
      expect(paletteMatches.length).toBeGreaterThanOrEqual(1);
    });
    await user.keyboard('{Escape}');
    // Close palette by clicking backdrop if needed
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) await user.click(backdrop);

    // 12. Archive & Restore task
    await user.click(screen.getByTitle('Archive'));
    await waitFor(() => expect(screen.queryByText('Fix login bug')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Archive/i }));
    await waitFor(() => expect(screen.getByText('Fix login bug')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Restore/i }));
    await user.click(screen.getByRole('button', { name: /Work items/i }));
    await waitFor(() => expect(screen.getByText('Fix login bug')).toBeInTheDocument());

    // 13. Settings & Data: Dark mode & Auto-updates toggle
    await user.click(screen.getByRole('button', { name: /Settings & Data/i }));
    const settingsModal = document.querySelector('.modal-card') as HTMLElement;
    const settingsSelects = within(settingsModal).getAllByRole('combobox');
    await user.selectOptions(settingsSelects[0], 'dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const autoUpdateCheckbox = within(settingsModal).getByRole('checkbox');
    expect(autoUpdateCheckbox).toBeChecked();
    await user.click(autoUpdateCheckbox);
    expect(autoUpdateCheckbox).not.toBeChecked();
    expect(localStorage.getItem('openboard.autoUpdate')).toBe('false');
    await user.click(within(settingsModal).getAllByRole('button')[0]);

    // 14. MCP Server Config opens directly without password and shows account-scoped config
    await user.click(screen.getByRole('button', { name: /MCP Server/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Unique MCP Client Config/i)).toBeInTheDocument();
      expect(screen.getByText(/OpenBoard-local\.sqlite/i)).toBeInTheDocument();
    });
  }, 15000);

  it('requires sign in and enforces lowercase usernames on sign up', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText(/Sign in to OpenBoard/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Create Account/i }));
    const unameInput = screen.getByLabelText('Username') as HTMLInputElement;
    await user.type(unameInput, 'Manaf');
    expect(screen.getByText(/Capital letters are not allowed/i)).toBeInTheDocument();
    expect(unameInput.value).toBe('manaf');
  });

  it('renders OpenBoard LandingPage with interactive tabs, feature lists, and Get Started CTA', async () => {
    const user = userEvent.setup();
    const onGetStarted = vi.fn();
    render(<LandingPage onGetStarted={onGetStarted} />);

    expect(screen.getByRole('heading', { name: /Turn plans into agent-ready tasks/i })).toBeInTheDocument();
    expect(screen.getByText(/Windows Desktop App \(\.exe\)/i)).toBeInTheDocument();
    expect(screen.getByText(/OpenBoard Web App/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Sprints & Cycles/i }));
    expect(screen.getByText(/2-Week Sprints, Backlog & Progress Bars/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Reports & Velocity/i }));
    expect(screen.getByText(/Story Points Velocity & Status Breakdown/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Get Started/i }));
    expect(onGetStarted).toHaveBeenCalledTimes(1);
  });
});
