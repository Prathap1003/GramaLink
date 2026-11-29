import { useApp } from '../context/AppContext';

const STATUS_STYLES = {
  PENDING: { bg: '#FEF3C7', color: '#92400E', border: '#FDE68A' },
  ACCEPTED: { bg: '#DBEAFE', color: '#1E40AF', border: '#BFDBFE' },
  READY_FOR_PICKUP: { bg: '#E6F4F1', color: '#0F5E57', border: '#99D5C9' },
  SHOPPING: { bg: '#E0E7FF', color: '#3730A3', border: '#C7D2FE' },
  APPROVAL_NEEDED: { bg: '#FFEDD5', color: '#9A3412', border: '#FDBA74' },
  PURCHASED: { bg: '#E6F4F1', color: '#0F5E57', border: '#99D5C9' },
  PICKED_UP: { bg: '#E0F2FE', color: '#075985', border: '#BAE6FD' },
  IN_TRANSIT: { bg: '#E6F4F1', color: '#147D73', border: '#99D5C9' },
  DELIVERED: { bg: '#DCFCE7', color: '#166534', border: '#BBF7D0' },
  REJECTED: { bg: '#FEE2E2', color: '#B91C1C', border: '#FECACA' },
  CANCELLED: { bg: '#F3F4F6', color: '#4B5563', border: '#E5E7EB' },
};

export default function StatusBadge({ status }) {
  const { t } = useApp();
  const style = STATUS_STYLES[status] || STATUS_STYLES.PENDING;
  const label = t.status[status] || status;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 9px',
        borderRadius: '6px',
        fontSize: '0.76rem',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        flexShrink: 0,
        backgroundColor: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
      }}
    >
      {label}
    </span>
  );
}
