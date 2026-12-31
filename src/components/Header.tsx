import React, { useState } from 'react';
import { Menu, Share2, ShieldCheck, X } from 'lucide-react';
import { NolakLogo } from './Logo';

export type AppRoute = 'home' | 'sheet' | 'bill' | 'about';

export interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenPrivacy: () => void;
  onShareZalo: (surface: string) => void;
  shareLabel: string;
}

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'home', label: 'Tổng quan' },
  { id: 'sheet', label: 'NOLAK Sheet' },
  { id: 'bill', label: 'NOLAK Bill' },
  { id: 'about', label: 'Giới thiệu' },
];

/**
 * Navigation header kept strictly clean for Endorsed Brand separation:
 * displays ONLY NOLAK logo + active sub-tool badge (Sheet / Bill).
 */
export const Header: React.FC<HeaderProps> = ({
  route,
  onNavigate,
  onOpenPrivacy,
  onShareZalo,
  shareLabel,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand mark (clean — no endorsement label in header) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-2 text-left"
          aria-label="Về trang tổng quan NOLAK"
        >
          <NolakLogo variant="light" size={30} />
          <span className="font-heading text-xl font-extrabold tracking-tight text-[#0F172A]">
            NOLAK
          </span>
          {route === 'sheet' && (
            <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-xs font-bold text-[#065F46] border border-[#A7F3D0]">
              Sheet
            </span>
          )}
          {route === 'bill' && (
            <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-xs font-bold text-[#1E3A8A] border border-[#BFDBFE]">
              Bill
            </span>
          )}
        </button>

        {/* Desktop navigation */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                    : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <ShieldCheck className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <span>Cam kết Bảo mật</span>
          </button>
          <button
            type="button"
            onClick={() => onShareZalo('header')}
            className="btn-navy inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{shareLabel}</span>
          </button>
        </div>

        {/* Mobile actions */}
        <div className="flex items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={() => onShareZalo('header_mobile')}
            className="btn-navy inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
            aria-label={shareLabel}
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zalo</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-[#E2E8F0] bg-white px-4 pb-4 pt-2 md:hidden"
        >
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold ${
                    active ? 'bg-[#EFF6FF] text-[#1E3A8A]' : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenPrivacy();
              }}
              className="mt-1 flex w-full items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-left text-sm font-semibold text-[#0F172A]"
            >
              <ShieldCheck className="h-4 w-4 text-[#047857]" aria-hidden="true" />
              <span>Cam kết Bảo mật</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
};
