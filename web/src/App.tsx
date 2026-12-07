import { useCallback, useEffect, useState } from 'react';
import {
  fetchHealth,
  fetchSolitaireStats,
  type HealthResponse,
  type SolitaireStatsResponse,
} from './api/client';
import { fetchTodayFitnessSummary, type TodayFitnessSummary } from './api/fitness';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { FitnessPage } from './pages/fitness/FitnessPage';
import { AssociationSolitairePage } from './pages/solitaire/AssociationSolitairePage';
import type { HubTabId } from './registry/apps';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<HubTabId>('home');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<SolitaireStatsResponse | null>(null);
  const [fitnessSummary, setFitnessSummary] = useState<TodayFitnessSummary | null>(null);

  const refreshHubData = useCallback(async () => {
    try {
      const [h, s, f] = await Promise.all([
        fetchHealth(),
        fetchSolitaireStats(),
        fetchTodayFitnessSummary(getTodayIso()),
      ]);
      setHealth(h);
      setStats(s);
      setFitnessSummary(f);
    } catch {
      setHealth({ status: 'error', database: 'disconnected' });
    }
  }, []);

  useEffect(() => {
    refreshHubData();
  }, [refreshHubData]);

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab} health={health}>
      {activeTab === 'home' ? (
        <HomePage
          onNavigate={setActiveTab}
          stats={stats}
          fitnessSummary={fitnessSummary}
          health={health}
        />
      ) : activeTab === 'fitness' ? (
        <FitnessPage onSummaryUpdated={refreshHubData} />
      ) : (
        <AssociationSolitairePage onStatsUpdated={refreshHubData} />
      )}
    </Layout>
  );
}

export default App;
