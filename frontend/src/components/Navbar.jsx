import {
  ClipboardList,
  Home,
  Package,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import './Navbar.css';

export default function Navbar() {
  const { activePage, navigateTo, userProfile, t } = useApp();

  const desktopLinks = [
    { id: 'marketplace', label: t.nav.marketplace },
    { id: 'shopping', label: t.nav.shopping },
    { id: 'transport', label: t.nav.transport },
    { id: 'driver', label: t.nav.driver },
    { id: 'activity', label: t.nav.activity },
  ];

  const mobileTabs = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'marketplace', label: t.nav.marketplace, icon: Store },
    { id: 'shopping', label: t.nav.shopping, icon: ShoppingBag },
    { id: 'transport', label: t.nav.transport, icon: Package },
    { id: 'driver', label: t.nav.driver, icon: Truck },
  ];

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          {/* Zone 1: Single text-element brand wordmark */}
          <button
            type="button"
            className="topbar-brand"
            onClick={() => navigateTo('home')}
          >
            GramaLink
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="topbar-nav" aria-label="Primary Navigation">
            {desktopLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-link-btn ${activePage === item.id ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="topbar-action-zone">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-requests-btn"
              onClick={() => navigateTo('activity')}
              aria-label={t.nav.activity}
            >
              <ClipboardList size={15} />
              <span>{t.nav.activity}</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activePage === 'profile' ? 'btn-ink' : 'btn-primary'}`}
              onClick={() => navigateTo('profile')}
            >
              {userProfile?.name ? userProfile.name.split(' ')[0] : t.nav.profile}
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${activePage === item.id ? 'active' : ''}`}
              onClick={() => navigateTo(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
