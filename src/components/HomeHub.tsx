import React from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileSpreadsheet,
  Receipt,
  ShieldCheck,
  Sparkles,
  Type,
  FileCode2,
} from 'lucide-react';
import type { FaqItem, NolakCopyBundle, NolakProductId, ProductCardCopy } from '../content/nolakCopy.types';
import type { AppRoute } from './Header';

export interface HomeHubProps {
  copy: NolakCopyBundle;
  onNavigate: (route: AppRoute) => void;
  onOpenPrivacy: () => void;
}

const FALLBACK_PRODUCTS: ProductCardCopy[] = [
  {
    id: 'sheet',
    name: 'NOLAK Sheet',
    shortName: 'Sheet',
    tagline: 'Đối chiếu 2 bảng tính Excel lệch chuẩn',
    description:
      'Tự bắt dòng lệch dấu tiếng Việt, đảo thứ tự họ tên, phát hiện ô tiền bất thường và giữ nguyên độ chính xác VNĐ.',
    accentHex: '#10B981',
    badgeTextHex: '#065F46',
    badgeBgHex: '#ECFDF5',
    status: 'active',
    ctaLabel: 'Mở NOLAK Sheet',
    highlights: ['Khớp 5.000 × 5.000 dòng nhanh chóng', 'Không nhầm tên khác nhau như Hùng/Dũng', 'Xuất Excel 2 sheet rõ ràng'],
  },
  {
    id: 'bill',
    name: 'NOLAK Bill',
    shortName: 'Bill',
    tagline: 'Gom ảnh hóa đơn lên A4 trình ký',
    description:
      'Tự xếp lưới 2×2 hoặc 2×3, chừa lề trái 20mm đóng gáy, khối chữ ký 3 cột chuẩn kế toán và không đè dấu chéo lên ảnh.',
    accentHex: '#2563EB',
    badgeTextHex: '#1E3A8A',
    badgeBgHex: '#EFF6FF',
    status: 'active',
    ctaLabel: 'Mở NOLAK Bill',
    highlights: ['Chuẩn dấu tiếng Việt và ký hiệu ₫', 'Tự báo khi chọn nhầm ảnh HEIC', 'Chân trang đơn sắc gọn gàng'],
  },
  {
    id: 'text',
    name: 'NOLAK Text',
    shortName: 'Text',
    tagline: 'Chuẩn hóa văn bản & tách cột họ tên',
    description:
      'Làm sạch danh sách khách hàng, sửa lỗi viết hoa/thường và tách nhanh họ, tên đệm, địa chỉ từ chuỗi lộn xộn.',
    accentHex: '#7C3AED',
    badgeTextHex: '#4C1D95',
    badgeBgHex: '#F5F3FF',
    status: 'coming_soon',
    ctaLabel: 'Sắp ra mắt',
    highlights: ['Hỗ trợ đầy đủ dấu tiếng Việt', 'Tách cột linh hoạt không công thức'],
  },
  {
    id: 'tax',
    name: 'NOLAK Tax',
    shortName: 'Tax',
    tagline: 'Đọc nhanh hóa đơn điện tử XML',
    description:
      'Mở và gom tổng hợp bảng kê từ nhiều file hóa đơn điện tử XML mà không cần cài thêm phần mềm kế toán nặng nề.',
    accentHex: '#D97706',
    badgeTextHex: '#78350F',
    badgeBgHex: '#FFFBEB',
    status: 'coming_soon',
    ctaLabel: 'Sắp ra mắt',
    highlights: ['Hiển thị dễ đọc như bản thể hiện', 'Xuất bảng tổng hợp tiền thuế'],
  },
];

const FALLBACK_FAQ: FaqItem[] = [
  {
    id: 'privacy',
    question: 'Dữ liệu bảng tính và ảnh hóa đơn có được gửi đi đâu không?',
    answer:
      'Không. Mọi thao tác đọc Excel, so khớp tên và xếp ảnh hóa đơn ra PDF đều chạy ngay trong trình duyệt trên máy của bạn. Đóng tab là bộ nhớ tạm được giải phóng.',
  },
  {
    id: 'vietnamese-names',
    question: 'NOLAK Sheet có tự ghép nhầm "Nguyễn Văn A" với "Nguyễn Văn B" không?',
    answer:
      'Không. Hệ thống được thiết kế quy tắc bảo vệ tên tiếng Việt: khi hai tên chỉ khác nhau ở tên gọi chính cuối cùng, công cụ sẽ giữ trạng thái cần rà soát thay vì tự ghép sai.',
  },
  {
    id: 'heic',
    question: 'Ảnh hóa đơn chụp từ iPhone (HEIC) thì xử lý thế nào?',
    answer:
      'NOLAK Bill sẽ nhận diện sớm định dạng HEIC và báo lại bằng thông điệp dễ hiểu để bạn đổi sang JPG hoặc PNG trước khi xếp trang A4.',
  },
];

function getProductIcon(id: NolakProductId) {
  switch (id) {
    case 'sheet':
      return FileSpreadsheet;
    case 'bill':
      return Receipt;
    case 'text':
      return Type;
    case 'tax':
      return FileCode2;
  }
}

export const HomeHub: React.FC<HomeHubProps> = ({ copy, onNavigate, onOpenPrivacy }) => {
  const products = copy.productCards.length > 0 ? copy.productCards : FALLBACK_PRODUCTS;
  const faqItems = copy.faqItems.length > 0 ? copy.faqItems : FALLBACK_FAQ;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Hero section */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-10 shadow-xs sm:px-12 sm:py-14">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-semibold text-[#065F46]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.brand.zeroUploadBadge}</span>
          </div>

          <h1 className="mt-5 text-balance font-heading text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl">
            {copy.hero.headline}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#334155] sm:text-lg">
            {copy.hero.subheadline}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sheet')}
              className="btn-emerald-safe inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{copy.hero.primaryCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bill')}
              className="btn-navy inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs"
            >
              <Receipt className="h-4 w-4" aria-hidden="true" />
              <span>{copy.hero.secondaryCta}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              Xem cơ chế bảo mật
            </button>
          </div>
        </div>

        {copy.hero.trustPillars.length > 0 && (
          <div className="mt-9 grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-7 sm:grid-cols-3">
            {copy.hero.trustPillars.map((pillar) => (
              <div key={pillar.title} className="rounded-xl bg-[#F8FAFC] p-4 border border-[#E2E8F0]">
                <h2 className="font-heading text-sm font-bold text-[#0F172A]">{pillar.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#475569]">{pillar.desc}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Product cards */}
      <section className="mt-12" aria-labelledby="products-heading">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="products-heading" className="font-heading text-2xl font-bold text-[#0F172A]">
              Chọn công cụ cho việc cần làm ngay
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Mỗi công cụ xử lý gọn một đầu việc văn phòng, không cần cài đặt hay đăng nhập.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {products.map((product) => {
            const Icon = getProductIcon(product.id);
            const isActive = product.status === 'active';
            const targetRoute: AppRoute | null =
              product.id === 'sheet' ? 'sheet' : product.id === 'bill' ? 'bill' : null;

            return (
              <article
                key={product.id}
                className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-shadow hover:shadow-sm"
                style={{ borderTop: `4px solid ${product.accentHex}` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: product.badgeBgHex,
                        color: product.badgeTextHex,
                      }}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                        {product.name}
                      </h3>
                      <p className="text-sm font-medium text-[#475569]">{product.tagline}</p>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap"
                    style={{
                      backgroundColor: product.badgeBgHex,
                      color: product.badgeTextHex,
                    }}
                  >
                    {isActive ? 'Dùng ngay' : 'Sắp ra mắt'}
                  </span>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#334155]">{product.description}</p>

                {product.highlights.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-[#475569]">
                    {product.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Sparkles
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: product.badgeTextHex }}
                          aria-hidden="true"
                        />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-6 pt-2">
                  {isActive && targetRoute ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(targetRoute)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${
                        product.id === 'sheet' ? 'btn-emerald-safe' : 'btn-navy'
                      }`}
                    >
                      <span>{product.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-2.5 text-sm font-semibold text-[#475569]">
                      {product.ctaLabel || 'Sắp ra mắt'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Visual workflow guides */}
      <section className="mt-14" aria-labelledby="guides-heading">
        <h2 id="guides-heading" className="font-heading text-2xl font-bold text-[#0F172A]">
          Cách hoạt động ngắn gọn
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Sheet guide */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <h3 className="font-heading text-lg font-bold text-[#065F46]">
              {copy.guides.sheetTitle}
            </h3>
            <p className="mt-1 text-sm text-[#475569]">{copy.guides.sheetCaption}</p>
            <div className="mt-4 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <img
                src="./visuals/guide-nolak-sheet.svg"
                alt="Sơ đồ 3 bước đối chiếu hai bảng tính Excel với NOLAK Sheet"
                className="h-auto w-full object-contain"
                loading="lazy"
              />
            </div>
            {copy.guides.sheetSteps.length > 0 && (
              <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {copy.guides.sheetSteps.map((s) => (
                  <li key={s.step} className="rounded-lg bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                    <span className="font-bold">
                      {s.step}. {s.title}
                    </span>
                    <p className="mt-1 leading-relaxed text-[#334155]">{s.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Bill guide */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <h3 className="font-heading text-lg font-bold text-[#1E3A8A]">
              {copy.guides.billTitle}
            </h3>
            <p className="mt-1 text-sm text-[#475569]">{copy.guides.billCaption}</p>
            <div className="mt-4 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <img
                src="./visuals/guide-nolak-bill.svg"
                alt="Sơ đồ 3 bước xếp ảnh hóa đơn lên khổ A4 trình ký với NOLAK Bill"
                className="h-auto w-full object-contain"
                loading="lazy"
              />
            </div>
            {copy.guides.billSteps.length > 0 && (
              <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {copy.guides.billSteps.map((s) => (
                  <li key={s.step} className="rounded-lg bg-[#EFF6FF] p-3 text-xs text-[#1E3A8A]">
                    <span className="font-bold">
                      {s.step}. {s.title}
                    </span>
                    <p className="mt-1 leading-relaxed text-[#334155]">{s.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      {/* FAQ accordion */}
      <section className="mt-14" aria-labelledby="faq-heading">
        <div className="max-w-3xl">
          <h2 id="faq-heading" className="font-heading text-2xl font-bold text-[#0F172A]">
            Câu hỏi thường gặp
          </h2>
          <div className="mt-5 space-y-3">
            {faqItems.map((item) => (
              <details key={item.id} className="nolak-faq">
                <summary>
                  <span>{item.question}</span>
                  <ChevronDown className="faq-chevron h-5 w-5" aria-hidden="true" />
                </summary>
                <div className="faq-body text-sm">{item.answer}</div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
