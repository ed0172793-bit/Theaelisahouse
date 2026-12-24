interface StitchMotifProps {
  variant: 'single' | 'mesh' | 'shell';
  className?: string;
}

export function StitchMotif({ variant, className = 'w-14 h-9' }: StitchMotifProps) {
  if (variant === 'single') {
    return (
      <svg
        viewBox="0 0 64 36"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        {[0, 16, 32, 48].map((x) => (
          <g key={x} stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
            <path d={`M${x + 4} 11L${x + 12} 11`} />
            <path d={`M${x + 8} 7L${x + 8} 15`} />
            <path d={`M${x + 4} 25L${x + 12} 25`} />
            <path d={`M${x + 8} 21L${x + 8} 29`} />
          </g>
        ))}
        <path d="M2 18H62" stroke="currentColor" strokeWidth="0.75" opacity="0.35" />
      </svg>
    );
  }

  if (variant === 'mesh') {
    return (
      <svg
        viewBox="0 0 64 36"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path d="M4 6H60M4 18H60M4 30H60" stroke="currentColor" strokeWidth="1.1" opacity="0.45" />
        {[8, 24, 40, 56].map((x) => (
          <path
            key={x}
            d={`M${x} 6V30`}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        ))}
        {[16, 32, 48].map((x) => (
          <circle key={x} cx={x} cy="12" r="2" stroke="currentColor" strokeWidth="1.1" />
        ))}
        {[16, 32, 48].map((x) => (
          <circle key={x} cx={x} cy="24" r="2" stroke="currentColor" strokeWidth="1.1" />
        ))}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 30C4 18 14 10 32 10C50 10 60 18 60 30"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.4"
      />
      {[12, 22, 32, 42, 52].map((x) => (
        <path
          key={x}
          d={`M32 30L${x} 13`}
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      ))}
      <circle cx="32" cy="30" r="2" fill="currentColor" />
    </svg>
  );
}
