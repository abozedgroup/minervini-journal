import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { ToastProvider } from './components/ui/Toast';
import { TradeModalProvider, useTradeModal } from './context/TradeModalContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Watchlist from './pages/Watchlist';
import StockDetail from './pages/StockDetail';
import Strategies from './pages/Strategies';
import Stats from './pages/Stats';
import Sepa from './pages/Sepa';
import NotFound from './pages/NotFound';
import Sidebar from './components/layout/Sidebar';
import PortfolioSetupModal from './components/portfolio/PortfolioSetupModal';
import SmartTradeModal from './components/SmartTradeModal';
import { loadData, saveData, loadWatchlist } from './utils/storage';
import { defaultSettings } from './utils/portfolioUtils';

function BootScreen() {
  return (
    <div className="min-h-[100dvh] bg-canvas" aria-busy="true" aria-label="جاري التحميل">
      <div className="h-8 bg-s2" />
      <div className="h-12 border-b border-border" />
      <div className="p-6 max-w-carbon mx-auto space-y-4">
        <div className="skeleton h-10 w-48" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-24 border border-border" />
          ))}
        </div>
        <div className="skeleton h-48 border border-border" />
      </div>
    </div>
  );
}

function LayoutInner({ children, user, setUser, logout }) {
  const [showOnboarding, setShowOnboarding] = useState(true);
  const username = user?.username || '';
  const settings = username ? (loadData(username, 'settings', defaultSettings()) || defaultSettings()) : defaultSettings();
  const hasPortfolio = (settings.portfolioSize != null && settings.portfolioSize > 0) || (user?.portfolioSize != null && user.portfolioSize > 0);
  const showSetup = user && !hasPortfolio;
  const { open: tradeModalOpen, closeModal: closeTradeModal } = useTradeModal();

  const handleSetupSave = (payload) => {
    const current = loadData(username, 'settings', defaultSettings()) || defaultSettings();
    saveData(username, 'settings', { ...defaultSettings(), ...current, ...payload });
    setUser({ ...user, portfolioSize: payload.portfolioSize });
  };

  const handleSmartTradeSave = (newStock) => {
    const list = loadWatchlist(username);
    saveData(username, 'watchlist', [...list, newStock]);
    closeTradeModal();
  };

  return (
    <div className="flex min-h-[100dvh] bg-canvas">
      <a href="#main-content" className="skip-link">تخطي إلى المحتوى</a>
      <Sidebar user={user} setUser={setUser} logout={logout} />
      <main id="main-content" className="flex-1 pb-20 md:pb-0 md:mr-[220px]">{children}</main>
      {showSetup && (
        <PortfolioSetupModal onSave={handleSetupSave} />
      )}
      <SmartTradeModal
        open={tradeModalOpen}
        onClose={closeTradeModal}
        username={username}
        settings={settings}
        onSave={handleSmartTradeSave}
      />
    </div>
  );
}

function Layout(props) {
  return (
    <TradeModalProvider>
      <LayoutInner {...props} />
    </TradeModalProvider>
  );
}

const ProtectedRoute = ({ children, user }) =>
  user ? children : <Navigate to="/login" replace />;

export default function App() {
  const { user, setUser, logout, loading } = useAuth();
  if (loading) return <BootScreen />;

  return (
    <ToastProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={
          user ? <Navigate to="/dashboard" replace /> 
               : <Login setUser={setUser} />
        } />
        <Route path="/*" element={
          <ProtectedRoute user={user}>
            <Layout user={user} setUser={setUser} logout={logout}>
              <Routes>
                <Route path="/dashboard" element={<Dashboard user={user} setUser={setUser} />} />
                <Route path="/watchlist" element={<Watchlist user={user} />} />
                <Route path="/stock/:id" element={<StockDetail user={user} />} />
                <Route path="/strategies" element={<Strategies user={user} />} />
                <Route path="/stats" element={<Stats user={user} />} />
                <Route path="/sepa" element={<Sepa user={user} />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}
