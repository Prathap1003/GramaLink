import { useApp } from '../context/AppContext';

const STATUS_STYLES = {
  PENDING: { bg: 'var(--color-amber-bg)', color: 'var(--color-amber)' },
  ACCEPTED: { bg: 'var(--color-blue-bg)', color: 'var(--color-blue)' },
  IN_TRANSIT: { bg: 'var(--color-mint-soft)', color: 'var(--color-forest)' },
  DELIVERED: { bg: '#DCFCE7', color: '#166534' },
  REJECTED: { bg: 'var(--color-red-bg)', color: 'var(--color-red)' },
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
        padding: '4px 10px',
        borderRadius: 'var(--radius-pill)',
        fontSize: '0.78rem',
        fontWeight: 700,
        backgroundColor: style.bg,
        color: style.color,
      }}
    >
      {label}
    </span>
  );
}
