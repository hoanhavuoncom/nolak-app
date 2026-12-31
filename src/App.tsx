import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { NOLAK_COPY } from './content/nolakCopy';
import { buildZaloShareUrl, emitNolakTrack } from './lib/analyticsEvents';
import { AboutView } from './components/AboutView';
import { Footer } from './components/Footer';
import { Header, type AppRoute } from './components/Header';
import { HomeHub } from './components/HomeHub';
import { PrivacyModal, TermsModal } from './components/LegalModals';
import { NolakBillTool } from './components/NolakBillTool';
import { NolakSheetTool } from './components/NolakSheetTool';

function parseHashRoute(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (hash === 'sheet') return 'sheet';
  if (hash === 'bill') return 'bill';
  if (hash === 'about') return 'about';
  return 'home';
}

function routeToHash(route: AppRoute): string {
  switch (route) {
    case 'sheet':
      return '#/sheet';
    case 'bill':
      return '#/bill';
    case 'about':
      return '#/about';
    default:
      return '#/';
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setRoute(next);
      window.scrollTo({ top: 0 });
      emitNolakTrack('page_view', { route: next });
    };
    window.addEventListener('hashchange', onHashChange);
    emitNolakTrack('page_view', { route: parseHashRoute() });
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const navigate = useCallback((target: AppRoute) => {
    setRoute(target);
    const desired = routeToHash(target);
    if (window.location.hash !== desired) {
      window.location.hash = desired;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (target === 'sheet' || target === 'bill') {
      emitNolakTrack('tool_selected', { tool: target });
    }
    emitNolakTrack('page_view', { route: target });
  }, []);

  const handleShareZalo = useCallback(async (shareSurface: string) => {
    const sharePath = route === 'home' ? '/' : `/#/${route}`;
    const shareUrl = buildZaloShareUrl(shareSurface, sharePath);

    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const temp = document.createElement('textarea');
      temp.value = shareUrl;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore clipboard denial cleanly
      }
      document.body.removeChild(temp);
    }

    emitNolakTrack('share_zalo_clicked', { share_surface: shareSurface });
    setToastMessage(NOLAK_COPY.brand.shareCopiedToast || 'Đã chép liên kết chia sẻ.');
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, [route]);

  return (
    <div className="flex min-h-[100svh] flex-col bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1E3A8A] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Chuyển tới nội dung chính
      </a>

      <Header
        route={route}
        onNavigate={navigate}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onShareZalo={(surface) => void handleShareZalo(surface)}
        shareLabel={NOLAK_COPY.brand.shareZaloLabel}
      />

      <main id="main-content" className="flex-1">
        {route === 'home' && (
          <HomeHub
            copy={NOLAK_COPY}
            onNavigate={navigate}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
        )}
        {route === 'sheet' && <NolakSheetTool copy={NOLAK_COPY} />}
        {route === 'bill' && <NolakBillTool copy={NOLAK_COPY} />}
        {route === 'about' && (
          <AboutView
            copy={NOLAK_COPY}
            onOpenPrivacy={() => setPrivacyOpen(true)}
            onNavigateSheet={() => navigate('sheet')}
            onNavigateBill={() => navigate('bill')}
          />
        )}
      </main>

      <Footer
        endorsedByLabel={NOLAK_COPY.brand.endorsedByLabel}
        legalEntityFullName={NOLAK_COPY.brand.legalEntityFullName}
        legalEntityUrl={NOLAK_COPY.brand.legalEntityUrl}
        legalEntityDomainLabel={NOLAK_COPY.brand.legalEntityDomainLabel}
        zeroUploadBadge={NOLAK_COPY.brand.zeroUploadBadge}
        onNavigate={navigate}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
      />

      <PrivacyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title={NOLAK_COPY.privacyPolicy.title}
        updatedAt={NOLAK_COPY.privacyPolicy.updatedAt}
        summary={NOLAK_COPY.privacyPolicy.summary}
        endorsedByLabel={NOLAK_COPY.brand.endorsedByLabel}
        legalEntityFullName={NOLAK_COPY.brand.legalEntityFullName}
        legalEntityUrl={NOLAK_COPY.brand.legalEntityUrl}
        legalEntityDomainLabel={NOLAK_COPY.brand.legalEntityDomainLabel}
        sections={NOLAK_COPY.privacyPolicy.sections}
      />

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        title={NOLAK_COPY.termsOfUse.title}
        updatedAt={NOLAK_COPY.termsOfUse.updatedAt}
        summary={NOLAK_COPY.termsOfUse.summary}
        legalEntityFullName={NOLAK_COPY.brand.legalEntityFullName}
        sections={NOLAK_COPY.termsOfUse.sections}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#1E3A8A] bg-[#172554] px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default App;
