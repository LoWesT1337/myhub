import { useCallback, useEffect, useState } from 'react';
import { fetchAuthStatus, logoutSession, type AuthStatus } from './api/auth';
import {
  fetchHealth,
  fetchSolitaireStats,
  type HealthResponse,
  type SolitaireStatsResponse,
} from './api/client';
import { fetchTodayFitnessSummary, type TodayFitnessSummary } from './api/fitness';
import { fetchNotesSummary, type NotesSummary } from './api/notes';
import { fetchProjectsSummary, type ProjectsSummary } from './api/projects';
import { fetchTodosSummary, type TodosSummary } from './api/todos';
import { fetchDropSummary, type DropSummary } from './api/drop';
import { fetchVideosSummary, type VideosSummary } from './api/videos';
import { Layout } from './components/Layout';
import { LoginScreen } from './components/LoginScreen';
import { HomePage } from './pages/HomePage';
import { QuickDropPage } from './pages/drop/QuickDropPage';
import { FitnessPage } from './pages/fitness/FitnessPage';
import { NotesPage } from './pages/notes/NotesPage';
import { ProjectsPage } from './pages/projects/ProjectsPage';
import { AssociationSolitairePage } from './pages/solitaire/AssociationSolitairePage';
import { TodoPage } from './pages/todos/TodoPage';
import { VideoVaultPage } from './pages/videos/VideoVaultPage';
import type { HubTabId } from './registry/apps';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [activeTab, setActiveTab] = useState<HubTabId>('home');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<SolitaireStatsResponse | null>(null);
  const [fitnessSummary, setFitnessSummary] = useState<TodayFitnessSummary | null>(null);
  const [projectsSummary, setProjectsSummary] = useState<ProjectsSummary | null>(null);
  const [notesSummary, setNotesSummary] = useState<NotesSummary | null>(null);
  const [todosSummary, setTodosSummary] = useState<TodosSummary | null>(null);
  const [dropSummary, setDropSummary] = useState<DropSummary | null>(null);
  const [videosSummary, setVideosSummary] = useState<VideosSummary | null>(null);

  const checkAuth = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
      return status;
    } catch {
      const fallback = { authenticated: false, needsSetup: false, envManaged: false };
      setAuthStatus(fallback);
      return fallback;
    }
  }, []);

  const refreshHubData = useCallback(async () => {
    try {
      const h = await fetchHealth();
      setHealth(h);
      const today = getTodayIso();
      const [s, f, p, n, t, d, v] = await Promise.all([
        fetchSolitaireStats(),
        fetchTodayFitnessSummary(today),
        fetchProjectsSummary(),
        fetchNotesSummary(),
        fetchTodosSummary(today),
        fetchDropSummary(),
        fetchVideosSummary(),
      ]);
      setStats(s);
      setFitnessSummary(f);
      setProjectsSummary(p);
      setNotesSummary(n);
      setTodosSummary(t);
      setDropSummary(d);
      setVideosSummary(v);
    } catch {
      await checkAuth();
    }
  }, [checkAuth]);

  useEffect(() => {
    checkAuth().then((status) => {
      if (status.authenticated) {
        refreshHubData();
      }
    });
  }, [checkAuth, refreshHubData]);

  if (!authStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Connecting to My Hub...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <LoginScreen
        authStatus={authStatus}
        onAuthenticated={(next) => {
          setAuthStatus(next);
          refreshHubData();
        }}
      />
    );
  }

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      health={health}
      envManagedAuth={authStatus.envManaged}
      onLogout={async () => {
        await logoutSession();
        setAuthStatus({ ...authStatus, authenticated: false });
      }}
    >
      {activeTab === 'home' ? (
        <HomePage
          onNavigate={setActiveTab}
          stats={stats}
          fitnessSummary={fitnessSummary}
          projectsSummary={projectsSummary}
          notesSummary={notesSummary}
          todosSummary={todosSummary}
          dropSummary={dropSummary}
          videosSummary={videosSummary}
          health={health}
        />
      ) : activeTab === 'fitness' ? (
        <FitnessPage onSummaryUpdated={refreshHubData} />
      ) : activeTab === 'projects' ? (
        <ProjectsPage onSummaryUpdated={refreshHubData} />
      ) : activeTab === 'notes' ? (
        <NotesPage onSummaryUpdated={refreshHubData} />
      ) : activeTab === 'todo' ? (
        <TodoPage onSummaryUpdated={refreshHubData} />
      ) : activeTab === 'drop' ? (
        <QuickDropPage onSummaryUpdated={refreshHubData} />
      ) : activeTab === 'videos' ? (
        <VideoVaultPage onSummaryUpdated={refreshHubData} />
      ) : (
        <AssociationSolitairePage onStatsUpdated={refreshHubData} />
      )}
    </Layout>
  );
}

export default App;
