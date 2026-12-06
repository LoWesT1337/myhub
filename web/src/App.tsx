import { useCallback, useEffect, useState } from 'react';
import {
  fetchHealth,
  fetchSolitaireStats,
  type HealthResponse,
  type SolitaireStatsResponse,
} from './api/client';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { AssociationSolitairePage } from './pages/solitaire/AssociationSolitairePage';
import type { HubTabId } from './registry/apps';

export function App() {
  const [activeTab, setActiveTab] = useState<HubTabId>('home');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<SolitaireStatsResponse | null>(null);

  const refreshHubData = useCallback(async () => {
    try {
      const [h, s] = await Promise.all([fetchHealth(), fetchSolitaireStats()]);
      setHealth(h);
      setStats(s);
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
        <HomePage onNavigate={setActiveTab} stats={stats} health={health} />
      ) : (
        <AssociationSolitairePage onStatsUpdated={refreshHubData} />
      )}
    </Layout>
  );
}

export default App;
