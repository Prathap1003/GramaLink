import { FileText, Plus, ShoppingBag, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import {
  extractShoppingItemsFromFile,
  parseShoppingListText,
} from '../services/ocrParserService';

export default function ShoppingAssistancePage() {
  const {
    t,
    actorId,
    shoppingTab,
    setShoppingTab,
    shoppingRequests,
    shoppingDraftItems: items,
    setShoppingDraftItems: setItems,
    shoppingFormDraft,
    setShoppingFormDraft,
    submitShoppingRequest,
    logShoppingItems,
    respondShoppingApproval,
    changeShoppingStatus,
    claimDriverRequest,
  } = useApp();

  // Customer OCR & Editable List State synchronized with AppContext
  const {
    rawListText,
    title,
    shoppingLocation,
    deliveryLocation,
    budgetCeiling,
    instructions,
    allowSubstitutions,
    showConfirmModal,
  } = shoppingFormDraft;
  const setDraftField = (key, val) =>
    setShoppingFormDraft((prev) => ({ ...prev, [key]: val }));
  const setRawListText = (val) => setDraftField('rawListText', val);
  const setShowConfirmModal = (val) => setDraftField('showConfirmModal', val);

  const [sourceType, setSourceType] = useState('text');
  const [ocrNotice, setOcrNotice] = useState('');
  const [ocrProgress, setOcrProgress] = useState(null);
  const [ocrError, setOcrError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Driver Fulfilment edits keyed by `${reqId}_${itemId}`
  const [itemEdits, setItemEdits] = useState({});

  const myCustomerRequests = shoppingRequests.filter((r) => r.customerId === actorId);
  const openShoppingForDrivers = shoppingRequests.filter(
    (r) => r.status === 'PENDING' && !r.driverId
  );
  const myDriverShoppingJobs = shoppingRequests.filter((r) => r.driverId === actorId);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError('');
    setOcrNotice('');
    setOcrProgress({ stage: 'starting', progress: 0.05 });
    try {
      const result = await extractShoppingItemsFromFile(file, (p) => setOcrProgress(p));
      setSourceType(result.sourceType);
      setRawListText(result.rawText);
      if (result.sourceType === 'image_gemini') {
        setOcrNotice(
          result.unclear
            ? 'Image handwriting was unclear — please review and add items manually below.'
            : `Extracted ${result.items.length} item(s) via Gemini Vision OCR. Review and confirm before submitting.`
        );
      } else if (result.sourceType === 'image_tesseract_fallback') {
        setOcrNotice(
          `Used offline Tesseract OCR fallback (${result.fallbackReason || 'Gemini unavailable'}). Please verify item spelling and quantities below.`
        );
      }
      if (result.items.length > 0) {
        setItems(result.items);
      } else {
        setOcrError(
          'No clear items were detected in the uploaded image. Please add or edit item rows manually below.'
        );
      }
    } catch (err) {
      setOcrError(err.message || 'Could not extract items from file.');
    } finally {
      setOcrProgress(null);
    }
  };

  const handleParseText = () => {
    setOcrError('');
    setOcrNotice('');
    const parsed = parseShoppingListText(rawListText);
    if (parsed.length === 0) {
      setOcrError('Please enter at least one item line (e.g., "Rice 5 kg").');
      return;
    }
    setItems(parsed);
    setSourceType('text');
  };

  const updateItemRow = (idx, field, val) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const handleOpenConfirmation = (e) => {
    e.preventDefault();
    setSubmitError('');
    const validItems = items.filter((it) => it.name.trim() && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      setSubmitError('Add at least one valid item with a name and positive quantity.');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmedCreateShopping = async () => {
    setSubmitError('');
    const validItems = items.filter((it) => it.name.trim() && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      setSubmitError('Add at least one valid item with a name and positive quantity.');
      setShowConfirmModal(false);
      return;
    }
    setSubmitting(true);
    try {
      await submitShoppingRequest({
        title: title.trim(),
        shoppingLocation: shoppingLocation.trim(),
        deliveryLocation: deliveryLocation.trim(),
        budgetCeiling: Number(budgetCeiling || 0),
        instructions: instructions.trim(),
        allowSubstitutions,
        sourceType,
        items: validItems.map((it) => ({
          name: it.name.trim(),
          quantity: Number(it.quantity),
          unit: it.unit.trim() || 'unit',
          note: it.note || '',
        })),
      });
      setDraftField('instructions', '');
      setShowConfirmModal(false);
    } catch (err) {
      setSubmitError(err.message || 'Could not submit shopping request.');
    } finally {
      setSubmitting(false);
    }
  };

  const saveDriverItemUpdates = async (req) => {
    const patch = req.items.map((it) => {
      const key = `${req.id}_${it.id}`;
      const local = itemEdits[key] || {};
      return {
        id: it.id,
        status: local.status ?? it.status,
        actualPrice: local.actualPrice !== undefined ? Number(local.actualPrice) : it.actualPrice,
        note: local.note !== undefined ? local.note : it.note,
      };
    });
    await logShoppingItems(req.id, patch);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.shopping.title}</h1>
          <p className="page-subtitle">{t.shopping.subtitle}</p>
        </div>

        <div className="segmented-bar" role="tablist" aria-label="Shopping Assistance Mode">
          <button
            type="button"
            role="tab"
            aria-selected={shoppingTab === 'customer'}
            className={`segmented-btn ${shoppingTab === 'customer' ? 'active' : ''}`}
            onClick={() => setShoppingTab('customer')}
          >
            {t.shopping.customerTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={shoppingTab === 'driver'}
            className={`segmented-btn ${shoppingTab === 'driver' ? 'active' : ''}`}
            onClick={() => setShoppingTab('driver')}
          >
            {t.shopping.driverTab}
          </button>
        </div>
      </div>

      <div className="info-banner">
        Independent Personal Shopping Service: Drivers purchase your complete list from local stores in{' '}
        <strong>{shoppingLocation || 'your chosen market'}</strong> — completely separate from Marketplace seller listings.
      </div>

      {shoppingTab === 'customer' ? (
        <div className="two-col-layout">
          {/* Left: Upload / OCR + Editable List Form */}
          <section className="surface-card" aria-labelledby="shopping-form-heading">
            <h2 id="shopping-form-heading" style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>
              Upload &amp; Confirm Your Shopping List
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="field-group">
                <label htmlFor="shop-file-upload" className="field-label">
                  {t.shopping.uploadLabel}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                  <label htmlFor="shop-file-upload" className="btn btn-secondary btn-sm">
                    <Upload size={15} />
                    <span>Choose Photo / PDF / TXT</span>
                  </label>
                  <input
                    id="shop-file-upload"
                    type="file"
                    accept="image/*,.pdf,.txt,.csv"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                  {ocrProgress && (
                    <span className="font-mono" style={{ fontSize: '0.84rem', color: 'var(--accent-teal)' }}>
                      Extracting text ({Math.round(ocrProgress.progress * 100)}%)…
                    </span>
                  )}
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="shop-raw-text" className="field-label">
                  {t.shopping.pasteLabel}
                </label>
                <textarea
                  id="shop-raw-text"
                  className="textarea"
                  value={rawListText}
                  onChange={(e) => setRawListText(e.target.value)}
                  placeholder="2 kg Toor Dal&#10;బియ్యం 5 కిలోలు&#10;4 piece LED Bulb"
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-ink btn-sm"
                    onClick={handleParseText}
                  >
                    <FileText size={14} />
                    <span>{t.shopping.parseBtn}</span>
                  </button>
                </div>
              </div>

              {ocrNotice && <div className="info-banner" style={{ marginBottom: 0 }}>{ocrNotice}</div>}
              {ocrError && <p className="error-text">{ocrError}</p>}

              <form
                onSubmit={handleOpenConfirmation}
                style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-hairline)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>
                    {t.shopping.itemsTitle} ({items.length})
                  </h3>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { id: `manual_${Date.now()}`, name: '', quantity: 1, unit: 'unit', note: '' },
                      ])
                    }
                  >
                    <Plus size={14} />
                    <span>{t.shopping.addItemBtn}</span>
                  </button>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="shopping-items-table">
                    <thead>
                      <tr>
                        <th>Item Name</th>
                        <th style={{ width: '82px' }}>Qty</th>
                        <th style={{ width: '100px' }}>Unit</th>
                        <th style={{ width: '44px' }}>
                          <span className="sr-only">Remove</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td>
                            <input
                              type="text"
                              className="input"
                              aria-label={`Item ${idx + 1} name`}
                              value={item.name}
                              onChange={(e) => updateItemRow(idx, 'name', e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0.1"
                              step="any"
                              className="input font-mono"
                              aria-label={`Item ${idx + 1} quantity`}
                              value={item.quantity}
                              onChange={(e) => updateItemRow(idx, 'quantity', e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              className="input"
                              aria-label={`Item ${idx + 1} unit`}
                              value={item.unit}
                              onChange={(e) => updateItemRow(idx, 'unit', e.target.value)}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              style={{ padding: '6px 8px' }}
                              aria-label={`Remove ${item.name || `item ${idx + 1}`}`}
                              onClick={() =>
                                setItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="field-group">
                  <label htmlFor="shop-title" className="field-label">
                    {t.shopping.titleLabel}
                  </label>
                  <input
                    id="shop-title"
                    type="text"
                    required
                    className="input"
                    value={title}
                    onChange={(e) => setDraftField('title', e.target.value)}
                  />
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="shop-loc" className="field-label">
                      {t.shopping.shoppingLocLabel}
                    </label>
                    <input
                      id="shop-loc"
                      type="text"
                      required
                      className="input"
                      value={shoppingLocation}
                      onChange={(e) => setDraftField('shoppingLocation', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="shop-delivery" className="field-label">
                      {t.shopping.deliveryLocLabel}
                    </label>
                    <input
                      id="shop-delivery"
                      type="text"
                      required
                      className="input"
                      value={deliveryLocation}
                      onChange={(e) => setDraftField('deliveryLocation', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="shop-budget" className="field-label">
                      {t.shopping.budgetLabel}
                    </label>
                    <input
                      id="shop-budget"
                      type="number"
                      min="0"
                      className="input font-mono"
                      value={budgetCeiling}
                      onChange={(e) => setDraftField('budgetCeiling', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="shop-inst" className="field-label">
                      {t.shopping.instructionsLabel}
                    </label>
                    <input
                      id="shop-inst"
                      type="text"
                      className="input"
                      value={instructions}
                      onChange={(e) => setDraftField('instructions', e.target.value)}
                      placeholder="Call if brand differs"
                    />
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={allowSubstitutions}
                    onChange={(e) => setDraftField('allowSubstitutions', e.target.checked)}
                  />
                  <span>{t.shopping.allowSubLabel}</span>
                </label>

                {submitError && <p className="error-text">{submitError}</p>}

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <ShoppingBag size={16} />
                  <span>{submitting ? 'Submitting…' : t.shopping.submitBtn}</span>
                </button>
              </form>
            </div>
          </section>

          {/* Right: Customer Requests Tracking & Approval */}
          <section className="section-column" aria-labelledby="my-shop-reqs-heading">
            <h2 id="my-shop-reqs-heading" style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
              {t.shopping.myRequestsTitle} ({myCustomerRequests.length})
            </h2>

            {myCustomerRequests.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{t.shopping.noRequests}</p>
            ) : (
              <div className="records-stack">
                {myCustomerRequests.map((req) => (
                  <article key={req.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <h3 className="record-card__title">{req.title}</h3>
                        <div className="meta-line" style={{ marginTop: '4px' }}>
                          <span className="font-mono">{req.id}</span>
                          <span className="meta-sep">·</span>
                          <span>Shop at: {req.shoppingLocation}</span>
                          <span className="meta-sep">→</span>
                          <span>Deliver: {req.deliveryLocation}</span>
                        </div>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    <div className="meta-line">
                      <span className="font-mono">{req.items.length} items</span>
                      {req.budgetCeiling > 0 && (
                        <>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">Budget cap: ₹{req.budgetCeiling}</span>
                        </>
                      )}
                      {req.actualTotal > 0 && (
                        <>
                          <span className="meta-sep">·</span>
                          <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                            Actual logged: ₹{req.actualTotal}
                          </span>
                        </>
                      )}
                      {req.driverName && (
                        <>
                          <span className="meta-sep">·</span>
                          <span>Driver: {req.driverName}</span>
                        </>
                      )}
                    </div>

                    <ul style={{ margin: '4px 0', paddingLeft: '18px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                      {req.items.map((it) => (
                        <li key={it.id}>
                          <strong>{it.name}</strong> — <span className="font-mono">{it.quantity} {it.unit}</span>
                          {it.status !== 'PENDING' && (
                            <span style={{ marginLeft: '8px', color: 'var(--accent-teal)', fontWeight: 600 }}>
                              [{it.status}{it.actualPrice ? ` · ₹${it.actualPrice}` : ''}]
                            </span>
                          )}
                          {it.note && <span> ({it.note})</span>}
                        </li>
                      ))}
                    </ul>

                    {req.status === 'APPROVAL_NEEDED' && (
                      <div className="warn-banner">
                        <p style={{ margin: '0 0 10px', fontWeight: 600 }}>
                          Your driver flagged an unavailable item or price above your ₹{req.budgetCeiling} cap. Approve to continue?
                        </p>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={() => respondShoppingApproval(req.id, 'APPROVED')}
                          >
                            {t.shopping.approveChanges}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => respondShoppingApproval(req.id, 'DECLINED')}
                          >
                            {t.shopping.declineChanges}
                          </button>
                        </div>
                      </div>
                    )}

                    {req.status === 'PENDING' && (
                      <div className="record-card__actions">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => changeShoppingStatus(req.id, 'CANCELLED')}
                        >
                          Cancel Request
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* DRIVER SHOPPING FULFILMENT DESK (NO MARKETPLACE LOOKUP) */
        <div className="two-col-layout">
          <section className="section-column">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
              Available Shopping Errands ({openShoppingForDrivers.length})
            </h2>
            {openShoppingForDrivers.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                No pending shopping lists available to claim right now.
              </p>
            ) : (
              <div className="records-stack">
                {openShoppingForDrivers.map((req) => (
                  <article key={req.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <h3 className="record-card__title">{req.title}</h3>
                        <div className="meta-line" style={{ marginTop: '4px' }}>
                          <span>Customer: {req.customerName}</span>
                          <span className="meta-sep">·</span>
                          <span className="font-mono">{req.items.length} items</span>
                          {req.budgetCeiling > 0 && (
                            <>
                              <span className="meta-sep">·</span>
                              <span className="font-mono">Cap: ₹{req.budgetCeiling}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                    <div className="meta-line">
                      <span>Shop at: {req.shoppingLocation}</span>
                      <span className="meta-sep">→</span>
                      <span>Deliver to: {req.deliveryLocation}</span>
                    </div>
                    <div className="record-card__actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => claimDriverRequest('SHOPPING', req.id)}
                      >
                        Accept Shopping Request
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="section-column">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
              My Assigned Shopping Fulfilments ({myDriverShoppingJobs.length})
            </h2>
            {myDriverShoppingJobs.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Accept a shopping list on the left to start purchasing from local stores.
              </p>
            ) : (
              <div className="records-stack">
                {myDriverShoppingJobs.map((req) => (
                  <article key={req.id} className="record-card">
                    <div className="record-card__top">
                      <div>
                        <h3 className="record-card__title">{req.title}</h3>
                        <div className="meta-line">
                          <span className="font-mono">{req.id}</span>
                          <span className="meta-sep">·</span>
                          <span>Deliver: {req.deliveryLocation}</span>
                        </div>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    {req.items.map((it) => {
                      const key = `${req.id}_${it.id}`;
                      const cur = itemEdits[key] || {};
                      return (
                        <div
                          key={it.id}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1.2fr 0.9fr 0.7fr',
                            gap: '8px',
                            alignItems: 'center',
                            padding: '6px 0',
                            borderBottom: '1px solid var(--border-hairline)',
                          }}
                        >
                          <div style={{ fontSize: '0.86rem' }}>
                            <strong>{it.name}</strong> ({it.quantity} {it.unit})
                          </div>
                          <select
                            className="select"
                            style={{ minHeight: '34px', padding: '4px 8px', fontSize: '0.82rem' }}
                            aria-label={`Status for ${it.name}`}
                            value={cur.status ?? it.status}
                            onChange={(e) =>
                              setItemEdits((prev) => ({
                                ...prev,
                                [key]: { ...cur, status: e.target.value },
                              }))
                            }
                          >
                            <option value="PENDING">Pending</option>
                            <option value="FOUND">Found</option>
                            <option value="UNAVAILABLE">Unavailable</option>
                            <option value="SUBSTITUTE_PROPOSED">Substitute</option>
                          </select>
                          <input
                            type="number"
                            min="0"
                            className="input font-mono"
                            style={{ minHeight: '34px', padding: '4px 8px', fontSize: '0.82rem' }}
                            aria-label={`Actual price for ${it.name}`}
                            placeholder="₹"
                            value={cur.actualPrice ?? (it.actualPrice || '')}
                            onChange={(e) =>
                              setItemEdits((prev) => ({
                                ...prev,
                                [key]: { ...cur, actualPrice: e.target.value },
                              }))
                            }
                          />
                        </div>
                      );
                    })}

                    <div className="record-card__actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => saveDriverItemUpdates(req)}
                      >
                        Save Store Prices / Flags
                      </button>
                      {(req.status === 'ACCEPTED' || req.status === 'SHOPPING') && (
                        <button
                          type="button"
                          className="btn btn-teal btn-sm"
                          onClick={() => changeShoppingStatus(req.id, 'PURCHASED')}
                        >
                          Mark Purchased
                        </button>
                      )}
                      {req.status === 'PURCHASED' && (
                        <button
                          type="button"
                          className="btn btn-ink btn-sm"
                          onClick={() => changeShoppingStatus(req.id, 'IN_TRANSIT')}
                        >
                          In Transit
                        </button>
                      )}
                      {req.status === 'IN_TRANSIT' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => changeShoppingStatus(req.id, 'DELIVERED')}
                        >
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={showConfirmModal}
        title="Confirm Shopping List Submission"
        onClose={() => setShowConfirmModal(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="meta-line">
            <strong>{title}</strong>
            <span className="meta-sep">·</span>
            <span>{shoppingLocation} → {deliveryLocation}</span>
            {Number(budgetCeiling) > 0 && (
              <>
                <span className="meta-sep">·</span>
                <span className="font-mono">Cap: ₹{budgetCeiling}</span>
              </>
            )}
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
            {items
              .filter((it) => it.name.trim() && Number(it.quantity) > 0)
              .map((it, idx) => (
                <li key={it.id || idx}>
                  <strong>{it.name}</strong> — <span className="font-mono">{it.quantity} {it.unit}</span>
                </li>
              ))}
          </ul>
          {submitError && <p className="error-text">{submitError}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowConfirmModal(false)}
            >
              Edit Items
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={handleConfirmedCreateShopping}
            >
              {submitting ? 'Submitting…' : 'Confirm & Submit'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
