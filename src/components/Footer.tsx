import React from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { EndorsedBrandLockup } from './Logo';
import type { AppRoute } from './Header';

export interface FooterProps {
  endorsedByLabel: string;
  legalEntityFullName: string;
  legalEntityUrl: string;
  legalEntityDomainLabel: string;
  zeroUploadBadge: string;
  onNavigate: (route: AppRoute) => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

/**
 * Global footer displaying mandatory Endorsed Brand lockup ("by Nông Lạc"),
 * full legal entity name, link to nonglac.vn, legal modals, and local-only badge.
 */
export const Footer: React.FC<FooterProps> = ({
  endorsedByLabel,
  legalEntityFullName,
  legalEntityUrl,
  legalEntityDomainLabel,
  zeroUploadBadge,
  onNavigate,
  onOpenPrivacy,
  onOpenTerms,
}) => {
  return (
    <footer className="mt-16 border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Endorsed Brand column */}
          <div className="md:col-span-6">
            <EndorsedBrandLockup endorsedByLabel={endorsedByLabel} />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#334155]">
              Sản phẩm thuộc{' '}
              <strong className="font-semibold text-[#0F172A]">{legalEntityFullName}</strong>.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={legalEntityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#1E3A8A] underline decoration-[#93C5FD] underline-offset-4 hover:text-[#172554]"
              >
                <span>{legalEntityDomainLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{zeroUploadBadge}</span>
              </span>
            </div>
          </div>

          {/* Tools links */}
          <div className="md:col-span-3">
            <h2 className="font-heading text-sm font-bold text-[#0F172A]">Công cụ</h2>
            <ul className="mt-3 space-y-2 text-sm text-[#475569]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[#1E3A8A] hover:underline"
                >
                  Tổng quan hệ sinh thái
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('sheet')}
                  className="hover:text-[#065F46] hover:underline"
                >
                  NOLAK Sheet — Đối chiếu Excel
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('bill')}
                  className="hover:text-[#1E3A8A] hover:underline"
                >
                  NOLAK Bill — Gom hóa đơn A4
                </button>
              </li>
            </ul>
          </div>

          {/* Legal & Info links */}
          <div className="md:col-span-3">
            <h2 className="font-heading text-sm font-bold text-[#0F172A]">Pháp lý &amp; thông tin</h2>
            <ul className="mt-3 space-y-2 text-sm text-[#475569]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-[#1E3A8A] hover:underline"
                >
                  Giới thiệu NOLAK
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="hover:text-[#1E3A8A] hover:underline"
                >
                  Cam kết Bảo mật
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="hover:text-[#1E3A8A] hover:underline"
                >
                  Điều khoản Sử dụng
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[#E2E8F0] pt-5 text-xs text-[#475569] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026 {legalEntityFullName} ({legalEntityDomainLabel}).
          </p>
          <p>Mọi bảng tính và ảnh hóa đơn được xử lý ngay trong trình duyệt của bạn.</p>
        </div>
      </div>
    </footer>
  );
};
