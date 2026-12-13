import { useState } from 'react';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import Footer from './components/Footer';
import { useWallet } from './hooks/useWallet';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const wallet = useWallet();

  return (
    <div className="app-shell">
      {/* Subtle Animated Dark Web3 Ambient Backdrop */}
      <div className="ambient-backdrop" aria-hidden="true">
        <div className="ambient-grid" />
        <div className="ambient-orb ambient-orb--one" />
        <div className="ambient-orb ambient-orb--two" />
        <div className="ambient-orb ambient-orb--three" />
      </div>

      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        wallet={wallet}
      />

      <main className="main-content">
        <Dashboard
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          wallet={wallet}
        />
      </main>

      <Footer onSelectTab={setActiveTab} />
    </div>
  );
}
