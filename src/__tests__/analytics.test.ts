import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractUtmFromSearch,
  getAnonymousEventLog,
  initNolakAnalytics,
  resetAnalyticsForTests,
  sanitizeTrackingPayload,
  toExactRatioBucket,
  toRowBucket,
  trackAnonymousEvent,
} from '../lib/analytics';
import { buildZaloShareUrl, emitNolakTrack } from '../lib/analyticsEvents';

describe('NOLAK Privacy-First Analytics Firewall', () => {
  beforeEach(() => {
    resetAnalyticsForTests();
  });

  it('cho phép đủ 6 sự kiện ẩn danh chuẩn và chuyển đổi đúng schema', () => {
    const e1 = trackAnonymousEvent('page_view', {
      page_path: '/sheet',
      utm_source: 'zalo_group',
      utm_medium: 'social_organic',
      utm_campaign: 'nolak_launch',
    });
    const e2 = trackAnonymousEvent('tool_selected', { tool_id: 'sheet' });
    const e3 = trackAnonymousEvent('file_processed_count', {
      tool_id: 'sheet',
      file_count: 2,
      row_bucket: toRowBucket(2450),
    });
    const e4 = trackAnonymousEvent('match_completed_ms', {
      duration_ms: 142.8,
      row_bucket: toRowBucket(5000),
      exact_ratio_bucket: toExactRatioBucket(1980, 2000),
    });
    const e5 = trackAnonymousEvent('pdf_exported', {
      page_count: 2,
      receipt_count: 6,
      grid_mode: '2x2',
    });
    const e6 = trackAnonymousEvent('share_zalo_clicked', { share_surface: 'header' });

    expect(e1?.params).toEqual({
      page_path: '/sheet',
      utm_source: 'zalo_group',
      utm_medium: 'social_organic',
      utm_campaign: 'nolak_launch',
    });
    expect(e2?.params).toEqual({ tool_id: 'sheet' });
    expect(e3?.params).toEqual({ tool_id: 'sheet', file_count: 2, row_bucket: '1001-3000' });
    expect(e4?.params).toEqual({
      duration_ms: 143,
      row_bucket: '3001-5000',
      exact_ratio_bucket: '90-100%',
    });
    expect(e5?.params).toEqual({ page_count: 2, receipt_count: 6, grid_mode: '2x2' });
    expect(e6?.params).toEqual({ share_surface: 'header' });
    expect(getAnonymousEventLog()).toHaveLength(6);
  });

  it('chặn đứng tên file, nội dung ô Excel, số tiền VNĐ, MST và email khỏi tracking payload', () => {
    const injected = sanitizeTrackingPayload('file_processed_count', {
      tool_id: 'bang-luong-thang-12.xlsx',
      file_name: 'sao-ke-ngan-hang.csv',
      excel_cell: 'Công ty TNHH ABC chuyển khoản',
      amount_vnd: '14.250.000 ₫',
      raw_tax_id: '0312345678',
      email: 'ketoan@congty.vn',
      file_count: 2,
      row_bucket: '1-50',
      // Even if injected into an allowed string field:
      utm_source: 'hoa-don-taxi.jpg',
    });

    expect(injected).toEqual({
      file_count: 2,
      row_bucket: '1-50',
    });

    const pageViewPoisoned = sanitizeTrackingPayload('page_view', {
      page_path: '/bill',
      utm_source: '0312345678',
      utm_medium: '14.250.000',
      utm_campaign: 'hoa-don.heic',
      utm_content: 'ketoan@abc.vn',
      utm_term: 'Nguyễn Văn A trả tiền',
    });

    expect(pageViewPoisoned).toEqual({ page_path: '/bill' });
  });

  it('tách và lọc sạch tham số UTM từ query string', () => {
    const utm = extractUtmFromSearch(
      '?utm_source=fb_group_ketoan&utm_medium=social_organic&utm_campaign=nolak_launch&utm_content=post_day03&utm_term=file-bi-lo.xlsx',
    );
    expect(utm).toEqual({
      utm_source: 'fb_group_ketoan',
      utm_medium: 'social_organic',
      utm_campaign: 'nolak_launch',
      utm_content: 'post_day03',
    });
  });

  it('kết nối emitter qua initNolakAnalytics và không tự phát HTTP request', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    initNolakAnalytics();
    emitNolakTrack('tool_selected', { tool_id: 'bill', secretFile: 'mat.pdf' });

    const log = getAnonymousEventLog();
    expect(log).toHaveLength(1);
    expect(log[0].event).toBe('tool_selected');
    expect(log[0].params).toEqual({ tool_id: 'bill' });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('tạo liên kết chia sẻ Zalo gắn đúng UTM viral', () => {
    const shareUrl = buildZaloShareUrl('header_btn', '/#/sheet');
    const parsed = new URL(shareUrl);
    expect(parsed.searchParams.get('utm_source')).toBe('zalo_share_peer');
    expect(parsed.searchParams.get('utm_medium')).toBe('social_viral');
    expect(parsed.searchParams.get('utm_campaign')).toBe('nolak_launch');
    expect(parsed.searchParams.get('utm_content')).toBe('header_btn');
  });

  it('bơm dữ liệu an toàn sang window.dataLayer / gtag / plausible nếu trang đã cấu hình', () => {
    const dataLayer: Array<Record<string, unknown>> = [];
    const gtag = vi.fn();
    const plausible = vi.fn();
    (globalThis as unknown as { window?: unknown }).window = {
      dataLayer,
      gtag,
      plausible,
      location: { search: '', hash: '#/sheet', pathname: '/' },
    };

    try {
      trackAnonymousEvent('pdf_exported', {
        page_count: 1,
        receipt_count: 4,
        grid_mode: '2x2',
        filename: 'bang-ke.pdf',
      });
      expect(dataLayer).toEqual([
        { event: 'pdf_exported', page_count: 1, receipt_count: 4, grid_mode: '2x2' },
      ]);
      expect(gtag).toHaveBeenCalledWith('event', 'pdf_exported', {
        page_count: 1,
        receipt_count: 4,
        grid_mode: '2x2',
      });
      expect(plausible).toHaveBeenCalledWith('pdf_exported', {
        props: { page_count: 1, receipt_count: 4, grid_mode: '2x2' },
      });
    } finally {
      delete (globalThis as unknown as { window?: unknown }).window;
    }
  });
});
