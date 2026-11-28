import {
  Activity,
  Home,
  ShoppingBasket,
  Sprout,
  Truck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Logo from './Logo';
import './Navbar.css';

export default function Navbar() {
  const { activePage, navigateTo, language, toggleLanguage, t } = useApp();

  const navItems = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'buyer', label: t.nav.buyer, icon: ShoppingBasket },
    { id: 'seller', label: t.nav.seller, icon: Sprout },
    { id: 'driver', label: t.nav.driver, icon: Truck },
    { id: 'activity', label: t.nav.activity, icon: Activity },
    { id: 'profile', label: t.nav.profile, icon: User },
  ];

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <button
            type="button"
            className="topbar-brand"
            onClick={() => navigateTo('home')}
            aria-label="GramaLink Home"
          >
            <Logo size={36} />
          </button>

          <nav className="topbar-nav" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-pill ${activePage === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-actions">
            <div className="lang-switch" role="group" aria-label="Language Selector">
              <button
                type="button"
                className={`lang-btn ${language === 'te' ? 'active' : ''}`}
                onClick={() => toggleLanguage('te')}
              >
                తెలుగు
              </button>
              <button
                type="button"
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => toggleLanguage('en')}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${activePage === item.id ? 'active' : ''}`}
              onClick={() => navigateTo(item.id)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
