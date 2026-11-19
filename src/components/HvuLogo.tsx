import React from 'react';

export const OFFICIAL_HVU_LOGO_PATH = '/assets/aistudio/Logo_85c6da62.png';

interface HvuLogoProps {
  logoSrc?: string | null;
  className?: string;
  alt?: string;
}

export function getDefaultHvuLogoDataUrl(): string {
  return OFFICIAL_HVU_LOGO_PATH;
}

export const HvuLogo: React.FC<HvuLogoProps> = ({
  logoSrc,
  className = 'w-9 h-9',
  alt = 'Logo Trường Đại học Hùng Vương',
}) => {
  const src = logoSrc || OFFICIAL_HVU_LOGO_PATH;
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`${className} object-contain shrink-0`}
    />
  );
};
