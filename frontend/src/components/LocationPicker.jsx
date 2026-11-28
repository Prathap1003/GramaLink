import { Check, ChevronDown, MapPin, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getDistricts,
  getMandals,
  getVillages,
  locationToFullLabel,
  STATES,
} from '../services/locationService';
import './LocationPicker.css';

function SearchableDropdown({
  id,
  label,
  placeholder,
  value,
  options,
  disabled,
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filtered = options.filter((opt) =>
    opt.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="field-group" ref={wrapRef}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="loc-combo">
        <button
          id={id}
          type="button"
          className="loc-combo__trigger"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            if (!disabled) {
              setQuery('');
              setOpen((prev) => !prev);
            }
          }}
        >
          <span className={value ? '' : 'loc-combo__placeholder'}>
            {value || placeholder}
          </span>
          <ChevronDown size={16} color="var(--color-muted)" />
        </button>

        {open && !disabled && (
          <div className="loc-combo__dropdown" role="listbox" aria-label={label}>
            <div className="loc-combo__search-wrap">
              <Search size={14} color="var(--color-muted)" />
              <input
                type="text"
                className="loc-combo__search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type to search..."
                autoFocus
              />
            </div>
            <ul className="loc-combo__list">
              {filtered.length === 0 ? (
                <li className="loc-combo__empty">No matches found</li>
              ) : (
                filtered.map((opt) => {
                  const isSelected = opt === value;
                  return (
                    <li key={opt}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`loc-combo__option ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          onSelect(opt);
                          setOpen(false);
                          setQuery('');
                        }}
                      >
                        <span>{opt}</span>
                        {isSelected && <Check size={15} color="var(--color-agri)" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * LocationPicker — Dependent Searchable State → District → Mandal → Village selector.
 *
 * Props:
 *   value       : { state, district, mandal, village }
 *   onChange    : (newValue: { state, district, mandal, village }) => void
 *   idPrefix    : string — unique prefix for <label> htmlFor / button id
 *   required    : boolean — if true, shows error when village is not selected
 *   showError   : boolean — set to true externally to trigger validation display
 *   collapsible : boolean — if true (default), collapses to summary when complete
 */
export default function LocationPicker({
  value = { state: '', district: '', mandal: '', village: '' },
  onChange,
  idPrefix = 'loc',
  required = false,
  showError = false,
  collapsible = true,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const { state, district, mandal, village } = value;
  const isComplete = Boolean(state && district && mandal && village);

  const handleStateSelect = (nextState) => {
    onChange({ state: nextState, district: '', mandal: '', village: '' });
    setCollapsed(false);
  };

  const handleDistrictSelect = (nextDistrict) => {
    onChange({ state, district: nextDistrict, mandal: '', village: '' });
  };

  const handleMandalSelect = (nextMandal) => {
    onChange({ state, district, mandal: nextMandal, village: '' });
  };

  const handleVillageSelect = (nextVillage) => {
    onChange({ state, district, mandal, village: nextVillage });
    if (nextVillage && collapsible) setCollapsed(true);
  };

  const districts = getDistricts(state);
  const mandals = getMandals(state, district);
  const villages = getVillages(state, district, mandal);

  const hasError = required && showError && !isComplete;

  if (isComplete && collapsible && collapsed) {
    return (
      <div className="location-picker">
        <div className="location-picker__summary">
          <MapPin size={18} className="location-picker__summary-icon" />
          <div className="location-picker__summary-body">
            <div className="location-picker__summary-label">Selected Location</div>
            <div className="location-picker__summary-value">
              {locationToFullLabel(value)}
            </div>
          </div>
          <button
            type="button"
            className="location-picker__summary-change"
            onClick={() => setCollapsed(false)}
            aria-label="Change location"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="location-picker">
      <div className="location-picker__grid">
        <SearchableDropdown
          id={`${idPrefix}-state`}
          label="State / రాష్ట్రం"
          placeholder="Select State / రాష్ట్రం ఎంచుకోండి"
          value={state}
          options={STATES}
          disabled={false}
          onSelect={handleStateSelect}
        />

        <SearchableDropdown
          id={`${idPrefix}-district`}
          label="District / జిల్లా"
          placeholder="Select District / జిల్లా ఎంచుకోండి"
          value={district}
          options={districts}
          disabled={!state}
          onSelect={handleDistrictSelect}
        />

        <SearchableDropdown
          id={`${idPrefix}-mandal`}
          label="Mandal / మండలం"
          placeholder="Select Mandal / మండలం ఎంచుకోండి"
          value={mandal}
          options={mandals}
          disabled={!district}
          onSelect={handleMandalSelect}
        />

        <SearchableDropdown
          id={`${idPrefix}-village`}
          label="Village / గ్రామం"
          placeholder="Select Village / గ్రామం ఎంచుకోండి"
          value={village}
          options={villages}
          disabled={!mandal}
          onSelect={handleVillageSelect}
        />
      </div>

      {hasError && (
        <p className="location-picker__error">
          Please complete the full location (State → District → Mandal → Village)
          <br />
          <span style={{ fontStyle: 'italic', color: 'inherit', opacity: 0.85 }}>
            దయచేసి పూర్తి స్థానాన్ని ఎంచుకోండి (రాష్ట్రం → జిల్లా → మండలం → గ్రామం)
          </span>
        </p>
      )}

      {isComplete && (!collapsible || !collapsed) && (
        <div className="location-picker__summary">
          <MapPin size={18} className="location-picker__summary-icon" />
          <div className="location-picker__summary-body">
            <div className="location-picker__summary-label">Selected Location</div>
            <div className="location-picker__summary-value">
              {locationToFullLabel(value)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
