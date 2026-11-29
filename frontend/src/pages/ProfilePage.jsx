import { LogIn, LogOut, MapPin, Plus, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import LocationPicker from '../components/LocationPicker';
import { useApp } from '../context/AppContext';
import { locationToFullLabel } from '../services/locationService';

export default function ProfilePage() {
  const {
    t,
    actorId,
    profiles,
    switchParticipant,
    userProfile,
    profileDraft,
    setProfileDraft,
    saveProfile,
    addAddress,
    firebaseUser,
    signInWithGoogle,
    signOutFirebase,
    showToast,
  } = useApp();

  const name = profileDraft.name ?? userProfile.name ?? '';
  const phone = profileDraft.phone ?? userProfile.phone ?? '';
  const preferredLanguage = profileDraft.preferredLanguage ?? userProfile.preferredLanguage ?? 'en';
  const setName = (val) => setProfileDraft((prev) => ({ ...prev, name: val }));
  const setPhone = (val) => setProfileDraft((prev) => ({ ...prev, phone: val }));
  const setPreferredLanguage = (val) =>
    setProfileDraft((prev) => ({ ...prev, preferredLanguage: val }));

  const [loc, setLoc] = useState({
    state: userProfile.state || 'Andhra Pradesh',
    district: userProfile.district || 'Guntur',
    mandal: userProfile.mandal || 'Tenali',
    village: userProfile.village || 'Tenali',
  });
  const [saving, setSaving] = useState(false);

  const [newAddrLabel, setNewAddrLabel] = useState('');
  const [newAddrLoc, setNewAddrLoc] = useState({
    state: 'Andhra Pradesh',
    district: 'Guntur',
    mandal: 'Tenali',
    village: 'Tenali',
  });

  useEffect(() => {
    setLoc({
      state: userProfile.state || 'Andhra Pradesh',
      district: userProfile.district || 'Guntur',
      mandal: userProfile.mandal || 'Tenali',
      village: userProfile.village || 'Tenali',
    });
  }, [userProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({
        name: name.trim(),
        phone: phone.trim(),
        preferredLanguage,
        village: loc.village || loc.mandal || 'Tenali',
        mandal: loc.mandal || '',
        district: loc.district || '',
        state: loc.state || 'Andhra Pradesh',
      });
    } catch (err) {
      showToast(err.message || 'Could not save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!newAddrLoc.village) {
      showToast('Please select full State, District, Mandal, and Village', 'error');
      return;
    }
    await addAddress({
      label: newAddrLabel.trim() || newAddrLoc.village,
      ...newAddrLoc,
      isDefault: true,
    });
    setNewAddrLabel('');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.profile.title}</h1>
          <p className="page-subtitle">{t.profile.subtitle}</p>
        </div>
      </div>

      {/* Preview Participant Switcher + Google Cloud Sync */}
      <div className="two-col-layout" style={{ marginBottom: '24px' }}>
        <section className="surface-card">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.15rem' }}>
            {t.profile.demoSwitcherTitle}
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Switch between village participants to test buyer, seller, customer, sender, and driver journeys on the same device.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn btn-sm ${actorId === p.id ? 'btn-ink' : 'btn-secondary'}`}
                onClick={() => switchParticipant(p.id)}
              >
                <UserCheck size={14} />
                <span>
                  {p.name} ({p.village})
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="surface-card">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.15rem' }}>
            {t.profile.cloudSyncTitle}
          </h2>
          {firebaseUser ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="meta-line">
                <span>Signed in as <strong>{firebaseUser.displayName || firebaseUser.email}</strong></span>
                <span className="meta-sep">·</span>
                <span className="font-mono">{firebaseUser.email}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: 'fit-content' }}
                onClick={() => signOutFirebase()}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Optional verified Google account sign-in enables private cloud Firestore sync protected by Firestore security rules.
              </p>
              <button
                type="button"
                className="btn btn-teal btn-sm"
                style={{ width: 'fit-content' }}
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                  } catch (err) {
                    showToast(err.message || 'Sign-in cancelled or unavailable in headless browser', 'error');
                  }
                }}
              >
                <LogIn size={14} />
                <span>Sign In with Google</span>
              </button>
            </div>
          )}
        </section>
      </div>

      <div className="two-col-layout">
        {/* Profile Form */}
        <section className="surface-card">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Participant Details</h2>
          <form
            onSubmit={handleSave}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="prof-name" className="field-label">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="prof-phone" className="field-label">
                  Phone Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  required
                  className="input font-mono"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="prof-lang" className="field-label">
                Preferred Language
              </label>
              <select
                id="prof-lang"
                className="select"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
              >
                <option value="en">English (en-IN)</option>
                <option value="te">తెలుగు (te-IN)</option>
              </select>
            </div>

            <div className="field-group">
              <span className="field-label">Home Village / Mandal / District</span>
              <LocationPicker idPrefix="prof-loc" value={loc} onChange={setLoc} />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : t.profile.saveProfile}
            </button>
          </form>
        </section>

        {/* Saved Addresses */}
        <section className="section-column">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
            Saved Addresses ({userProfile.savedAddresses?.length || 0})
          </h2>

          <div className="records-stack" style={{ marginBottom: '18px' }}>
            {(userProfile.savedAddresses || []).length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                No saved addresses yet. Add a primary village or depot address below.
              </p>
            ) : (
              userProfile.savedAddresses.map((addr) => (
                <div key={addr.id} className="record-card">
                  <div className="record-card__top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <MapPin size={16} color="var(--accent-teal)" />
                      <strong>{addr.label}</strong>
                    </div>
                    {addr.isDefault && (
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-teal)' }}>
                        Default
                      </span>
                    )}
                  </div>
                  <div className="meta-line">{locationToFullLabel(addr)}</div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-hairline)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Add New Address</h3>
            <div className="field-group">
              <label htmlFor="addr-label" className="field-label">
                Address Label
              </label>
              <input
                id="addr-label"
                type="text"
                className="input"
                value={newAddrLabel}
                onChange={(e) => setNewAddrLabel(e.target.value)}
                placeholder="e.g. Grain Godown / Home"
              />
            </div>
            <LocationPicker
              idPrefix="new-addr"
              value={newAddrLoc}
              onChange={setNewAddrLoc}
              collapsible={false}
            />
            <button type="submit" className="btn btn-secondary btn-sm" style={{ width: 'fit-content' }}>
              <Plus size={14} />
              <span>Save Address</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
