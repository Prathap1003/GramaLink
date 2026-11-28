import Navbar from './components/Navbar';
import { AppProvider, useApp } from './context/AppContext';
import ActivityPage from './pages/ActivityPage';
import BuyerPage from './pages/BuyerPage';
import DriverPage from './pages/DriverPage';
import HomePage from './pages/HomePage';
import ProfilePage from './pages/ProfilePage';
import SellerPage from './pages/SellerPage';
import './pages/pages.css';

function GramaLinkShell() {
  const { activePage, toast } = useApp();

  const renderPage = () => {
    switch (activePage) {
      case 'buyer':
        return <BuyerPage />;
      case 'seller':
        return <SellerPage />;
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
      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <GramaLinkShell />
    </AppProvider>
  );
}
