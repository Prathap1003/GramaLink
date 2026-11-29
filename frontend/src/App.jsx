import ErrorBoundary from './components/ErrorBoundary';
import GlobalVoiceAssistant from './components/GlobalVoiceAssistant';
import Navbar from './components/Navbar';
import { AppProvider, useApp } from './context/AppContext';
import ActivityPage from './pages/ActivityPage';
import DriverPage from './pages/DriverPage';
import HomePage from './pages/HomePage';
import MarketplacePage from './pages/MarketplacePage';
import ProfilePage from './pages/ProfilePage';
import ShoppingAssistancePage from './pages/ShoppingAssistancePage';
import TransportPage from './pages/TransportPage';
import './pages/pages.css';

function GramaLinkShell() {
  const { activePage, toast } = useApp();

  const renderPage = () => {
    switch (activePage) {
      case 'marketplace':
        return <MarketplacePage />;
      case 'shopping':
        return <ShoppingAssistancePage />;
      case 'transport':
        return <TransportPage />;
      case 'driver':
        return <DriverPage />;
      case 'activity':
        return <ActivityPage />;
      case 'profile':
        return <ProfilePage />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <>
      <Navbar />
      <main className="container page-shell">{renderPage()}</main>
      <GlobalVoiceAssistant />
      {toast && (
        <div
          className={`toast-banner ${toast.type === 'error' ? 'error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <GramaLinkShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
