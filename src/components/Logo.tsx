import React from 'react';

export type NolakLogoVariant = 'light' | 'dark' | 'mono';

export interface NolakLogoProps {
  variant?: NolakLogoVariant;
  size?: number;
  className?: string;
}

/**
 * Official NOLAK N+K vector mark (32x32 grid, exact 3 paths).
 * Never stretch, rotate, add drop shadows/gradients, or alter branch colors.
 */
export const NolakLogo: React.FC<NolakLogoProps> = ({
  variant = 'light',
  size = 32,
  className,
}) => {
  const nFill = variant === 'dark' ? '#FFFFFF' : variant === 'mono' ? 'currentColor' : '#1E3A8A';
  const kFill = variant === 'dark' ? '#34D399' : variant === 'mono' ? 'currentColor' : '#10B981';
  const kOpacity = variant === 'mono' ? 0.6 : 1;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role="img"
      aria-label="NOLAK"
      className={className}
    >
      <path d="M4 4 H10 V17 L18 4 H24 V28 H18 V15 L10 28 H4 Z" fill={nFill} />
      <path d="M21 16 L28 6 H22.5 L17.5 13.5 Z" fill={kFill} opacity={kOpacity} />
      <path d="M21 16 L28 26 H22.5 L17.5 18.5 Z" fill={kFill} opacity={kOpacity} />
    </svg>
  );
};

export interface EndorsedBrandLockupProps {
  endorsedByLabel?: string;
  className?: string;
}

/**
 * Endorsed brand lockup used ONLY in Footer, Privacy Modal, and About page.
 * Keeps "by Nông Lạc" <= 28% of NOLAK wordmark height (11px / 40px = 27.5%) in neutral #475569.
 * Never displays plant/leaf icons or agricultural green styling.
 */
export const EndorsedBrandLockup: React.FC<EndorsedBrandLockupProps> = ({
  endorsedByLabel = 'by Nông Lạc',
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <NolakLogo variant="light" size={40} className="shrink-0" />
      <div className="flex flex-col leading-none">
        <span
          className="font-heading font-extrabold tracking-tight text-[#0F172A]"
          style={{ fontSize: '40px', lineHeight: 1 }}
        >
          NOLAK
        </span>
        <span
          className="mt-1 font-medium text-[#475569]"
          style={{ fontSize: '11px', lineHeight: 1.2 }}
        >
          {endorsedByLabel}
        </span>
      </div>
    </div>
  );
};
