import React from 'react';
import { Cpu, ExternalLink, FileSpreadsheet, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import type { NolakCopyBundle } from '../content/nolakCopy.types';
import { EndorsedBrandLockup } from './Logo';

export interface AboutViewProps {
  copy: NolakCopyBundle;
  onOpenPrivacy: () => void;
  onNavigateSheet: () => void;
  onNavigateBill: () => void;
}

const DEFAULT_PRINCIPLES = [
  {
    title: 'Xử lý ngay trên trình duyệt',
    detail: 'Bảng tính Excel, CSV và ảnh hóa đơn được tính toán trực tiếp trên máy bạn bằng bộ nhớ cục bộ.',
  },
  {
    title: 'Không gửi dữ liệu tài chính đi đâu',
    detail: 'Tuyệt đối không gửi tên file, số tiền, mã chứng từ hay hình ảnh hóa đơn lên máy chủ bên thứ ba.',
  },
  {
    title: 'Phông chữ đóng gói sẵn nội bộ',
    detail: 'Toàn bộ phông chữ giao diện và phông chữ tiếng Việt trong bản PDF đều được lưu sẵn trong ứng dụng.',
  },
  {
    title: 'Đóng tab là sạch bộ nhớ',
    detail: 'Đường dẫn xem trước ảnh được thu hồi chủ động khi xóa chứng từ hoặc khi bạn đóng trang.',
  },
];

const PRINCIPLE_ICONS = [Cpu, Lock, FileSpreadsheet, Trash2];

export const AboutView: React.FC<AboutViewProps> = ({
  copy,
  onOpenPrivacy,
  onNavigateSheet,
  onNavigateBill,
}) => {
  const principles =
    copy.aboutContent.principles.length > 0 ? copy.aboutContent.principles : DEFAULT_PRINCIPLES;

  const mission =
    copy.aboutContent.missionParagraphs.length > 0
      ? copy.aboutContent.missionParagraphs
      : [
          'NOLAK ra đời để giảm bớt áp lực lặp đi lặp lại mỗi kỳ chốt sổ cho kế toán, hành chính, nhân sự và đội ngũ kinh doanh tại Việt Nam.',
          'Thay vì phải gửi bảng công nợ hay ảnh hóa đơn qua những trang web không rõ nguồn gốc, bạn có thể hoàn tất việc đối chiếu Excel và gom hóa đơn A4 trình ký ngay trên máy tính của mình.',
        ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-10 shadow-xs">
        <EndorsedBrandLockup endorsedByLabel={copy.brand.endorsedByLabel} />

        <h1 className="mt-6 font-heading text-3xl font-extrabold text-[#0F172A] sm:text-4xl">
          {copy.aboutContent.title || 'Giới thiệu NOLAK'}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#334155]">
          {copy.aboutContent.subtitle ||
            'Bộ công cụ văn phòng – tài chính xử lý cục bộ, bảo chứng pháp nhân bởi Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc.'}
        </p>

        <div className="mt-6 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
            <div className="space-y-1.5 text-sm leading-relaxed text-[#1E3A8A]">
              <p className="font-semibold">
                {copy.aboutContent.endorsementStatement ||
                  `${copy.brand.endorsedByLabel} — ${copy.brand.legalEntityFullName}`}
              </p>
              <p>
                Trang chủ đơn vị bảo chứng:{' '}
                <a
                  href={copy.brand.legalEntityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#172554]"
                >
                  <span>{copy.brand.legalEntityDomainLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-4 text-base leading-relaxed text-[#334155]">
          {mission.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        <div className="mt-10">
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            Bốn nguyên tắc xử lý dữ liệu tại chỗ
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {principles.map((item, idx) => {
              const Icon = PRINCIPLE_ICONS[idx % PRINCIPLE_ICONS.length];
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#065F46]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-heading text-base font-bold text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{item.detail}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-[#E2E8F0] pt-6">
          <button
            type="button"
            onClick={onNavigateSheet}
            className="btn-emerald-safe rounded-lg px-5 py-2.5 text-sm font-semibold"
          >
            Mở NOLAK Sheet
          </button>
          <button
            type="button"
            onClick={onNavigateBill}
            className="btn-navy rounded-lg px-5 py-2.5 text-sm font-semibold"
          >
            Mở NOLAK Bill
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="rounded-lg border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            Đọc Cam kết Bảo mật
          </button>
        </div>
      </div>
    </div>
  );
};
