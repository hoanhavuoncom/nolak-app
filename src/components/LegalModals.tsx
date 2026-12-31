import React, { useEffect, useId, useRef } from 'react';
import { ExternalLink, FileText, ShieldCheck, X } from 'lucide-react';
import type { LegalSection } from '../content/nolakCopy.types';
import { EndorsedBrandLockup } from './Logo';

interface BaseDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  updatedAt: string;
  children: React.ReactNode;
  icon: React.ReactNode;
}

/**
 * Native <dialog closedby="any"> wrapper following Modern Web Guidance.
 * Includes pointer backdrop click fallback for browsers lacking closedBy.
 */
const NativeModalDialog: React.FC<BaseDialogProps> = ({
  open,
  onClose,
  title,
  updatedAt,
  children,
  icon,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };

    const handleBackdropClick = (event: MouseEvent) => {
      // Fallback light-dismiss when native closedBy isn't implemented
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) {
        dialog.close();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="nolak-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1E3A8A]">
            {icon}
          </div>
          <div>
            <h1 id={titleId} className="font-heading text-xl font-bold text-[#0F172A]">
              {title}
            </h1>
            <p className="text-xs text-[#475569]">Cập nhật lần cuối: {updatedAt}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Đóng hộp thoại"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-[#334155]">
        {children}
      </div>

      <div className="flex justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5 rounded-b-[18px]">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="btn-navy rounded-lg px-4 py-2 text-sm font-semibold"
        >
          Đã hiểu, đóng lại
        </button>
      </div>
    </dialog>
  );
};

function renderSections(sections: LegalSection[], fallback: LegalSection[]) {
  const list = sections.length > 0 ? sections : fallback;
  return (
    <div className="mt-5 space-y-5">
      {list.map((sec, idx) => (
        <section key={`${sec.heading}-${idx}`} className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[#0F172A]">{sec.heading}</h2>
          {sec.paragraphs.map((p, pIdx) => (
            <p key={pIdx} className="text-[#334155]">
              {p}
            </p>
          ))}
          {sec.bullets && sec.bullets.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-[#334155]">
              {sec.bullets.map((b, bIdx) => (
                <li key={bIdx}>{b}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  updatedAt: string;
  summary: string;
  endorsedByLabel: string;
  legalEntityFullName: string;
  legalEntityUrl: string;
  legalEntityDomainLabel: string;
  sections: LegalSection[];
}

const FALLBACK_PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: '1. Nguyên tắc xử lý cục bộ 100%',
    paragraphs: [
      'Toàn bộ file Excel, CSV, ảnh hóa đơn và số liệu tài chính bạn đưa vào NOLAK đều được xử lý trực tiếp bên trong trình duyệt trên máy của bạn. Không có bất kỳ file hay con số nào được gửi lên máy chủ bên ngoài.',
    ],
  },
  {
    heading: '2. Không lưu trữ sau khi đóng tab',
    paragraphs: [
      'Khi bạn xóa chứng từ hoặc đóng trình duyệt, dữ liệu trong bộ nhớ tạm sẽ được giải phóng và thu hồi đường dẫn xem trước ngay lập tức.',
    ],
  },
];

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  onClose,
  title,
  updatedAt,
  summary,
  endorsedByLabel,
  legalEntityFullName,
  legalEntityUrl,
  legalEntityDomainLabel,
  sections,
}) => {
  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      title={title}
      updatedAt={updatedAt}
      icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
    >
      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
        <EndorsedBrandLockup endorsedByLabel={endorsedByLabel} />
        <p className="mt-3 text-sm text-[#1E3A8A]">
          Đơn vị chủ quản và bảo chứng pháp nhân:{' '}
          <strong className="font-semibold">{legalEntityFullName}</strong>{' '}
          <a
            href={legalEntityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
          >
            <span>{legalEntityDomainLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          .
        </p>
      </div>

      <p className="mt-4 text-sm font-medium text-[#0F172A]">
        {summary ||
          'NOLAK cam kết xử lý 100% cục bộ trên trình duyệt của bạn, không tải file Excel hay ảnh hóa đơn lên bất kỳ máy chủ nào.'}
      </p>

      {renderSections(sections, FALLBACK_PRIVACY_SECTIONS)}
    </NativeModalDialog>
  );
};

export interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  updatedAt: string;
  summary: string;
  legalEntityFullName: string;
  sections: LegalSection[];
}

const FALLBACK_TERMS_SECTIONS: LegalSection[] = [
  {
    heading: '1. Phạm vi sử dụng',
    paragraphs: [
      'NOLAK hỗ trợ nhân sự văn phòng, kế toán, hành chính và kinh doanh đối chiếu bảng tính cũng như sắp xếp hóa đơn trình ký nhanh hơn ngay trên thiết bị cá nhân.',
    ],
  },
  {
    heading: '2. Trách nhiệm rà soát số liệu',
    paragraphs: [
      'Các gợi ý khớp gần đúng và tổng hợp tiền được thực hiện tự động để tiết kiệm thời gian. Trước khi ký duyệt chính thức hoặc hạch toán, người dùng cần rà soát lại các dòng cảnh báo.',
    ],
  },
];

export const TermsModal: React.FC<TermsModalProps> = ({
  open,
  onClose,
  title,
  updatedAt,
  summary,
  legalEntityFullName,
  sections,
}) => {
  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      title={title}
      updatedAt={updatedAt}
      icon={<FileText className="h-5 w-5" aria-hidden="true" />}
    >
      <p className="text-sm font-medium text-[#0F172A]">
        {summary ||
          `Điều khoản này áp dụng cho việc sử dụng các công cụ thuộc hệ sinh thái NOLAK do ${legalEntityFullName} phát triển.`}
      </p>
      {renderSections(sections, FALLBACK_TERMS_SECTIONS)}
    </NativeModalDialog>
  );
};
