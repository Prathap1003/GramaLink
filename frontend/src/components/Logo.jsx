export default function Logo({ showTagline = false, size = 38 }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#1B4332" />
        <path
          d="M14 31L32 16L50 31"
          stroke="#FAF7F2"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 28V46C20 47.1046 20.8954 48 22 48H42C43.1046 48 44 47.1046 44 46V28"
          stroke="#FAF7F2"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M32 42C32 35 36.5 30 42 30C42 36 37.5 42 32 42Z" fill="#74C69D" />
        <path d="M32 42C32 36.5 28 32.5 23 32.5C23 37.5 27 42 32 42Z" fill="#52B788" />
        <circle cx="32" cy="16" r="3.2" fill="#D8F3DC" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
        <span
          style={{
            fontWeight: 800,
            fontSize: '1.15rem',
            letterSpacing: '-0.02em',
            color: 'var(--color-forest)',
          }}
        >
          GramaLink
        </span>
        {showTagline && (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 600,
              color: 'var(--color-brown)',
            }}
          >
            Your Village. Your Market. Your Voice.
          </span>
        )}
      </div>
    </div>
  );
}
