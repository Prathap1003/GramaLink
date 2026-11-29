import { Package, Send } from 'lucide-react';
import { useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import VoiceAssistantBar from '../components/VoiceAssistantBar';
import { useApp } from '../context/AppContext';

export default function TransportPage() {
  const {
    t,
    actorId,
    parcelRequests,
    submitParcelRequest,
    changeParcelStatus,
  } = useApp();

  const [parcelName, setParcelName] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState('MEDIUM');
  const [weightKg, setWeightKg] = useState('3.5');
  const [handlingNotes, setHandlingNotes] = useState('');
  const [pickupLocation, setPickupLocation] = useState('Mangalagiri, Guntur');
  const [destinationLocation, setDestinationLocation] = useState('Tenali, Guntur');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const myParcels = parcelRequests.filter((p) => p.senderId === actorId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!parcelName.trim() || Number(weightKg) <= 0 || !receiverName.trim() || receiverPhone.trim().length < 7) {
      setFormError('Please provide parcel name, positive weight, receiver name, and a valid phone number.');
      return;
    }

    setSubmitting(true);
    try {
      await submitParcelRequest({
        parcelName: parcelName.trim(),
        description: description.trim(),
        size,
        weightKg: Number(weightKg),
        handlingNotes: handlingNotes.trim(),
        pickupLocation: pickupLocation.trim(),
        destinationLocation: destinationLocation.trim(),
        receiverName: receiverName.trim(),
        receiverPhone: receiverPhone.trim(),
      });
      setParcelName('');
      setDescription('');
      setHandlingNotes('');
      setReceiverName('');
      setReceiverPhone('');
    } catch (err) {
      setFormError(err.message || 'Unable to submit parcel request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.transport.title}</h1>
          <p className="page-subtitle">{t.transport.subtitle}</p>
        </div>
      </div>

      <VoiceAssistantBar
        examples={[
          'Show drivers travelling to Tenali',
          'Open marketplace',
          'My active requests',
        ]}
      />

      <div className="info-banner">
        Direct Point-to-Point Parcel Dispatch: No buyer order, seller listing, or shopping list needed. Local drivers along your corridor pick up and deliver directly to your receiver.
      </div>

      <div className="two-col-layout">
        {/* Send Parcel Form */}
        <section className="surface-card" aria-labelledby="parcel-form-heading">
          <h2 id="parcel-form-heading" style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
            {t.transport.formTitle}
          </h2>

          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div className="field-group">
              <label htmlFor="pcl-name" className="field-label">
                {t.transport.parcelName}
              </label>
              <input
                id="pcl-name"
                type="text"
                required
                className="input"
                value={parcelName}
                onChange={(e) => setParcelName(e.target.value)}
                placeholder="e.g. Tractor Hydraulic Hose Kit"
              />
            </div>

            <div className="field-group">
              <label htmlFor="pcl-desc" className="field-label">
                {t.transport.description}
              </label>
              <textarea
                id="pcl-desc"
                className="textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief details of contents inside the parcel"
              />
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="pcl-size" className="field-label">
                  {t.transport.size}
                </label>
                <select
                  id="pcl-size"
                  className="select"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                >
                  <option value="SMALL">Small (Envelope / Box)</option>
                  <option value="MEDIUM">Medium (Carton / Bag)</option>
                  <option value="LARGE">Large (Crate / Sack)</option>
                  <option value="BULK">Bulk (Multi-sack / Equipment)</option>
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="pcl-weight" className="field-label">
                  {t.transport.weight}
                </label>
                <input
                  id="pcl-weight"
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  className="input font-mono"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="pcl-pickup" className="field-label">
                  {t.transport.pickup}
                </label>
                <input
                  id="pcl-pickup"
                  type="text"
                  required
                  className="input"
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="pcl-dest" className="field-label">
                  {t.transport.destination}
                </label>
                <input
                  id="pcl-dest"
                  type="text"
                  required
                  className="input"
                  value={destinationLocation}
                  onChange={(e) => setDestinationLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="pcl-rcvr-name" className="field-label">
                  {t.transport.receiverName}
                </label>
                <input
                  id="pcl-rcvr-name"
                  type="text"
                  required
                  className="input"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="Receiver full name"
                />
              </div>
              <div className="field-group">
                <label htmlFor="pcl-rcvr-phone" className="field-label">
                  {t.transport.receiverPhone}
                </label>
                <input
                  id="pcl-rcvr-phone"
                  type="tel"
                  required
                  className="input font-mono"
                  value={receiverPhone}
                  onChange={(e) => setReceiverPhone(e.target.value)}
                  placeholder="9848011223"
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="pcl-notes" className="field-label">
                {t.transport.handlingNotes}
              </label>
              <input
                id="pcl-notes"
                type="text"
                className="input"
                value={handlingNotes}
                onChange={(e) => setHandlingNotes(e.target.value)}
                placeholder="Fragile, keep upright, keep dry..."
              />
            </div>

            {formError && <p className="error-text">{formError}</p>}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={16} />
              <span>{submitting ? 'Submitting…' : t.transport.submitParcel}</span>
            </button>
          </form>
        </section>

        {/* Sent Parcels Tracker */}
        <section className="section-column" aria-labelledby="sent-parcels-heading">
          <h2 id="sent-parcels-heading" style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
            {t.transport.sentListTitle} ({myParcels.length})
          </h2>

          {myParcels.length === 0 ? (
            <div className="empty-state">
              <Package size={28} color="var(--text-muted)" style={{ margin: '0 auto 8px' }} />
              <p style={{ margin: 0 }}>{t.transport.noParcels}</p>
            </div>
          ) : (
            <div className="records-stack">
              {myParcels.map((pcl) => (
                <article key={pcl.id} className="record-card">
                  <div className="record-card__top">
                    <div>
                      <h3 className="record-card__title">{pcl.parcelName}</h3>
                      <div className="meta-line" style={{ marginTop: '4px' }}>
                        <span className="font-mono">{pcl.id}</span>
                        <span className="meta-sep">·</span>
                        <span>{pcl.size}</span>
                        <span className="meta-sep">·</span>
                        <span className="font-mono">{pcl.weightKg} kg</span>
                      </div>
                    </div>
                    <StatusBadge status={pcl.status} />
                  </div>

                  <div className="meta-line">
                    <span>From: {pcl.pickupLocation}</span>
                    <span className="meta-sep">→</span>
                    <span>To: {pcl.destinationLocation}</span>
                  </div>

                  <div className="meta-line">
                    <span>Receiver: {pcl.receiverName}</span>
                    <span className="meta-sep">·</span>
                    <span className="font-mono">{pcl.receiverPhone}</span>
                    {pcl.driverName && (
                      <>
                        <span className="meta-sep">·</span>
                        <span>Driver: {pcl.driverName}</span>
                      </>
                    )}
                  </div>

                  {pcl.handlingNotes && (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Note: {pcl.handlingNotes}
                    </p>
                  )}

                  {pcl.status === 'PENDING' && (
                    <div className="record-card__actions">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => changeParcelStatus(pcl.id, 'CANCELLED')}
                      >
                        Cancel Parcel
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
