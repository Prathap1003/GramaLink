import { Check } from 'lucide-react';
import { useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import { useApp } from '../context/AppContext';
import './pages.css';

export default function ProfilePage() {
  const { language, toggleLanguage, t, userProfile, setUserProfile, navigateTo, showToast } =
    useApp();

  const [name, setName] = useState(userProfile.name);
  const [phone, setPhone] = useState(userProfile.phone);
  const [locationDetails, setLocationDetails] = useState(
    userProfile.locationDetails || {
      state: 'Andhra Pradesh',
      district: 'Guntur',
      mandal: 'Guntur',
      village: userProfile.location || 'Guntur',
    }
  );
  const [showLocError, setShowLocError] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    if (!locationDetails.village) {
      setShowLocError(true);
      return;
    }
    setShowLocError(false);
    setUserProfile((prev) => ({
      ...prev,
      name: name.trim(),
      phone: phone.trim(),
      location: locationDetails.village,
      locationDetails,
    }));
    showToast(t.profile.savedSuccess);
  };

  return (
    <div className="page-stack">
      <div>
        <h1 className="page-title">{t.profile.title}</h1>
        <p className="page-subtitle">{t.profile.subtitle}</p>
      </div>

      <section className="card" style={{ padding: '22px', maxWidth: '680px' }}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="field-group">
            <label htmlFor="prof-name" className="field-label">
              {t.profile.nameLabel}
            </label>
            <input
              id="prof-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid-2">
            <div className="field-group">
              <label htmlFor="prof-phone" className="field-label">
                {t.profile.phoneLabel}
              </label>
              <input
                id="prof-phone"
                type="tel"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          {/* Hierarchical location picker */}
          <div
            style={{
              borderTop: '1px solid var(--color-border)',
              paddingTop: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <span className="field-label" style={{ display: 'block' }}>
              {t.profile.villageLabel}
            </span>
            <LocationPicker
              value={locationDetails}
              onChange={(loc) => { setLocationDetails(loc); setShowLocError(false); }}
              idPrefix="profile-loc"
              required
              showError={showLocError}
            />
          </div>

          <div className="field-group">
            <span className="field-label">{t.profile.languageLabel}</span>
            <div className="category-row">
              <button
                type="button"
                className={`category-pill ${language === 'te' ? 'active' : ''}`}
                onClick={() => toggleLanguage('te')}
              >
                తెలుగు (te-IN)
              </button>
              <button
                type="button"
                className={`category-pill ${language === 'en' ? 'active' : ''}`}
                onClick={() => toggleLanguage('en')}
              >
                English (en-IN)
              </button>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">{t.profile.activeRoleLabel}</span>
            <div className="category-row">
              {['buyer', 'seller', 'driver'].map((role) => (
                <button
                  key={role}
                  type="button"
                  className={`category-pill ${userProfile.activeRole === role ? 'active' : ''}`}
                  onClick={() => navigateTo(role)}
                >
                  {t.nav[role]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-lg">
              <Check size={18} />
              <span>{t.profile.saveProfile}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
